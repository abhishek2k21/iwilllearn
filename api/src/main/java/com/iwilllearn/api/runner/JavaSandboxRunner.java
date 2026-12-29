package com.iwilllearn.api.runner;

import com.iwilllearn.api.web.dto.CodeRunResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Compiles and executes single-file Java 21 snippets inside an isolated
 * per-request temp directory with strict timeout, heap/output limits,
 * stripped environment, and no network/process access.
 */
@Service
public class JavaSandboxRunner {

    private static final Logger log = LoggerFactory.getLogger(JavaSandboxRunner.class);

    private static final Pattern PACKAGE_DECL =
            Pattern.compile("(?m)^\\s*package\\s+[^;]+;\\s*\\R?");
    private static final Pattern PUBLIC_TOP_TYPE =
            Pattern.compile("(?m)^(\\s*)public\\s+((?:abstract\\s+|final\\s+|sealed\\s+|non-sealed\\s+|strictfp\\s+)*(?:class|interface|enum|record))\\b");

    private static final List<String> FORBIDDEN_CLASS_TOKENS = List.of(
            "java/net/",
            "javax/net/",
            "jdk/net/",
            "sun/net/",
            "com/sun/net/",
            "java/nio/channels/SocketChannel",
            "java/nio/channels/ServerSocketChannel",
            "java/nio/channels/DatagramChannel",
            "java/nio/channels/AsynchronousSocketChannel",
            "java/nio/channels/AsynchronousServerSocketChannel",
            "java/lang/ProcessBuilder",
            "java/lang/ProcessHandle",
            "java/lang/Runtime",
            "java/lang/ClassLoader",
            "java/lang/reflect/AccessibleObject",
            "javax/tools/",
            "javax/script/",
            "java/lang/instrument/",
            "java/lang/foreign/",
            "sun/misc/Unsafe",
            "jdk/internal/misc/Unsafe"
    );

    private final RunnerProperties properties;
    private final Semaphore concurrencyLimiter;
    private final String javaBinary;
    private final boolean unshareNetAvailable;

    public JavaSandboxRunner(RunnerProperties properties) {
        this.properties = properties;
        this.concurrencyLimiter = new Semaphore(properties.maxConcurrent());
        this.javaBinary = Path.of(System.getProperty("java.home"), "bin", "java").toString();
        this.unshareNetAvailable = probeUnshareNet();
        if (this.unshareNetAvailable) {
            log.info("JavaSandboxRunner: Linux network namespace isolation (unshare -rn) enabled");
        }
    }

    public CodeRunResponse run(String rawCode, String stdin) {
        boolean acquired = false;
        try {
            acquired = concurrencyLimiter.tryAcquire(properties.timeout().toMillis(), TimeUnit.MILLISECONDS);
            if (!acquired) {
                return new CodeRunResponse("", "Runner is busy; please try again in a moment.\n", 1);
            }
            return executeInTempDir(rawCode, stdin);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return new CodeRunResponse("", "Execution interrupted.\n", 1);
        } finally {
            if (acquired) {
                concurrencyLimiter.release();
            }
        }
    }

    private CodeRunResponse executeInTempDir(String rawCode, String stdin) {
        Path tempDir = null;
        try {
            tempDir = Files.createTempDirectory("iwilllearn-run-");
            String normalized = normalizeSource(rawCode);
            Path sourceFile = tempDir.resolve("prog.java");
            Files.writeString(sourceFile, normalized, StandardCharsets.UTF_8);

            String compileErrors = compile(sourceFile, tempDir);
            if (compileErrors != null) {
                return new CodeRunResponse("", compileErrors, 1);
            }

            String securityViolation = scanCompiledClasses(tempDir);
            if (securityViolation != null) {
                return new CodeRunResponse("", securityViolation, 1);
            }

            String mainClass = findMainClass(tempDir, normalized);
            if (mainClass == null) {
                return new CodeRunResponse(
                        "",
                        "Error: Main method not found. Please define: public static void main(String[] args)\n",
                        1);
            }

            return runSubprocess(tempDir, mainClass, stdin);
        } catch (IOException ex) {
            log.error("Sandbox I/O failure", ex);
            return new CodeRunResponse("", "Internal runner I/O error.\n", 1);
        } finally {
            deleteRecursively(tempDir);
        }
    }

    static String normalizeSource(String rawCode) {
        String text = rawCode == null ? "" : rawCode.replace("\uFEFF", "").replace("\r\n", "\n");
        text = PACKAGE_DECL.matcher(text).replaceAll("");
        text = PUBLIC_TOP_TYPE.matcher(text).replaceAll("$1$2");
        return text;
    }

    private String compile(Path sourceFile, Path tempDir) throws IOException {
        JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) {
            return compileViaSubprocess(sourceFile, tempDir);
        }
        DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
        StringWriter compilerOut = new StringWriter();
        try (StandardJavaFileManager fileManager =
                     compiler.getStandardFileManager(diagnostics, Locale.ROOT, StandardCharsets.UTF_8)) {
            Iterable<? extends JavaFileObject> units = fileManager.getJavaFileObjects(sourceFile.toFile());
            List<String> options = List.of(
                    "--release", "21",
                    "-proc:none",
                    "-implicit:none",
                    "-Xlint:none",
                    "-d", tempDir.toString()
            );
            Boolean ok = compiler.getTask(compilerOut, fileManager, diagnostics, options, null, units).call();
            if (Boolean.TRUE.equals(ok)) {
                return null;
            }
        }
        StringBuilder err = new StringBuilder();
        for (Diagnostic<? extends JavaFileObject> d : diagnostics.getDiagnostics()) {
            if (d.getKind() == Diagnostic.Kind.ERROR) {
                long line = d.getLineNumber();
                if (line > 0) {
                    err.append("prog.java:").append(line).append(": error: ")
                            .append(d.getMessage(Locale.ROOT)).append('\n');
                } else {
                    err.append("error: ").append(d.getMessage(Locale.ROOT)).append('\n');
                }
            }
        }
        if (err.isEmpty()) {
            err.append(compilerOut);
        }
        return sanitizePaths(err.toString(), tempDir);
    }

    private String compileViaSubprocess(Path sourceFile, Path tempDir) throws IOException {
        String javacBin = Path.of(System.getProperty("java.home"), "bin", "javac").toString();
        ProcessBuilder pb = new ProcessBuilder(
                javacBin, "--release", "21", "-proc:none", "-implicit:none", "-Xlint:none",
                "-d", tempDir.toString(), sourceFile.toString());
        pb.directory(tempDir.toFile());
        pb.environment().clear();
        pb.redirectErrorStream(true);
        Process p = pb.start();
        try {
            AtomicBoolean truncated = new AtomicBoolean(false);
            byte[] bytes = readBoundedBytes(p.getInputStream(), properties.maxOutputBytes(), p, truncated);
            boolean finished = p.waitFor(properties.timeout().toMillis(), TimeUnit.MILLISECONDS);
            if (!finished) {
                killProcessTree(p);
                return "Compilation timed out.\n";
            }
            if (p.exitValue() == 0) {
                return null;
            }
            return sanitizePaths(new String(bytes, StandardCharsets.UTF_8), tempDir);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            killProcessTree(p);
            return "Compilation interrupted.\n";
        }
    }

    private String scanCompiledClasses(Path tempDir) throws IOException {
        try (Stream<Path> stream = Files.list(tempDir)) {
            List<Path> classFiles = stream.filter(p -> p.getFileName().toString().endsWith(".class")).toList();
            for (Path classFile : classFiles) {
                String latin1 = new String(Files.readAllBytes(classFile), StandardCharsets.ISO_8859_1);
                for (String token : FORBIDDEN_CLASS_TOKENS) {
                    if (latin1.contains(token)) {
                        return "SecurityError: Network and external process APIs are disabled in the sandbox.\n";
                    }
                }
                if (latin1.contains("java/lang/Class") && latin1.contains("\u0000\u0007forName")) {
                    return "SecurityError: Dynamic class loading (Class.forName) is disabled in the sandbox.\n";
                }
            }
        }
        return null;
    }

    private String findMainClass(Path tempDir, String source) throws IOException {
        List<String> candidates = new ArrayList<>();
        try (Stream<Path> stream = Files.list(tempDir)) {
            List<Path> topClasses = stream
                    .filter(p -> {
                        String name = p.getFileName().toString();
                        return name.endsWith(".class") && !name.contains("$");
                    })
                    .toList();
            for (Path classFile : topClasses) {
                String latin1 = new String(Files.readAllBytes(classFile), StandardCharsets.ISO_8859_1);
                if (latin1.contains("\u0000\u0004main")
                        && latin1.contains("\u0000\u0016([Ljava/lang/String;)V")) {
                    String fileName = classFile.getFileName().toString();
                    candidates.add(fileName.substring(0, fileName.length() - ".class".length()));
                }
            }
        }
        if (candidates.isEmpty()) {
            return null;
        }
        candidates.sort(Comparator.comparingInt(name -> {
            int idx = source.indexOf("class " + name);
            return idx >= 0 ? idx : Integer.MAX_VALUE;
        }));
        return candidates.get(0);
    }

    private CodeRunResponse runSubprocess(Path tempDir, String mainClass, String stdin) throws IOException {
        List<String> cmd = new ArrayList<>();
        if (unshareNetAvailable) {
            cmd.add("unshare");
            cmd.add("-rn");
        }
        cmd.add(javaBinary);
        cmd.add("-Xms16m");
        cmd.add("-Xmx" + properties.maxHeapMb() + "m");
        cmd.add("-Xss512k");
        cmd.add("-XX:MaxMetaspaceSize=64m");
        cmd.add("-XX:TieredStopAtLevel=1");
        cmd.add("-XX:+UseSerialGC");
        cmd.add("-XX:+ExitOnOutOfMemoryError");
        cmd.add("-Dfile.encoding=UTF-8");
        cmd.add("-Djava.io.tmpdir=" + tempDir);
        cmd.add("-Duser.home=" + tempDir);
        cmd.add("-cp");
        cmd.add(tempDir.toString());
        cmd.add(mainClass);

        ProcessBuilder pb = new ProcessBuilder(cmd);
        pb.directory(tempDir.toFile());
        pb.environment().clear();

        Process process = pb.start();
        AtomicBoolean outTruncated = new AtomicBoolean(false);
        AtomicBoolean errTruncated = new AtomicBoolean(false);

        try (ExecutorService ioPool = Executors.newVirtualThreadPerTaskExecutor()) {
            ioPool.submit(() -> writeStdin(process, stdin));
            Future<byte[]> stdoutFuture = ioPool.submit(
                    () -> readBoundedBytes(process.getInputStream(), properties.maxOutputBytes(), process, outTruncated));
            Future<byte[]> stderrFuture = ioPool.submit(
                    () -> readBoundedBytes(process.getErrorStream(), properties.maxOutputBytes(), process, errTruncated));

            boolean finished = process.waitFor(properties.timeout().toMillis(), TimeUnit.MILLISECONDS);
            if (!finished) {
                killProcessTree(process);
            }

            String stdout = decodeStream(stdoutFuture, outTruncated);
            String stderr = sanitizePaths(decodeStream(stderrFuture, errTruncated), tempDir);

            if (!finished) {
                String timeoutMsg = "Execution timed out (" + properties.timeout().toSeconds() + "s limit).\n";
                stderr = stderr.isEmpty() ? timeoutMsg
                        : (stderr.endsWith("\n") ? stderr + timeoutMsg : stderr + "\n" + timeoutMsg);
                return new CodeRunResponse(stdout, stderr, 124);
            }

            int exitCode = process.exitValue();
            if ((outTruncated.get() || errTruncated.get()) && exitCode == 0) {
                exitCode = 1;
            }
            return new CodeRunResponse(stdout, stderr, exitCode);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            killProcessTree(process);
            return new CodeRunResponse("", "Execution interrupted.\n", 1);
        }
    }

    private static void writeStdin(Process process, String stdin) {
        try (OutputStream os = process.getOutputStream()) {
            if (stdin != null && !stdin.isEmpty()) {
                String normalized = stdin.replace("\r\n", "\n");
                if (!normalized.endsWith("\n")) {
                    normalized = normalized + "\n";
                }
                os.write(normalized.getBytes(StandardCharsets.UTF_8));
                os.flush();
            }
        } catch (IOException ignored) {
            // Child process may exit before consuming stdin.
        }
    }

    private static byte[] readBoundedBytes(InputStream is, int maxBytes, Process process, AtomicBoolean truncated) {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream(Math.min(maxBytes, 4096));
        byte[] chunk = new byte[4096];
        try (InputStream in = is) {
            int read;
            while ((read = in.read(chunk)) != -1) {
                int remaining = maxBytes - buffer.size();
                if (read <= remaining) {
                    buffer.write(chunk, 0, read);
                } else {
                    if (remaining > 0) {
                        buffer.write(chunk, 0, remaining);
                    }
                    truncated.set(true);
                    killProcessTree(process);
                    break;
                }
            }
        } catch (IOException ignored) {
            // Stream closed when process terminates.
        }
        return buffer.toByteArray();
    }

    private static String decodeStream(Future<byte[]> future, AtomicBoolean truncated) {
        try {
            String text = new String(future.get(1, TimeUnit.SECONDS), StandardCharsets.UTF_8);
            if (truncated.get()) {
                text = text + "\n[output truncated]\n";
            }
            return text;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return "";
        } catch (ExecutionException | TimeoutException ex) {
            return "";
        }
    }

    private static void killProcessTree(Process process) {
        try {
            process.toHandle().descendants().forEach(ProcessHandle::destroyForcibly);
        } catch (Exception ignored) {
            // Best-effort descendant cleanup.
        }
        process.destroyForcibly();
    }

    private static String sanitizePaths(String text, Path tempDir) {
        if (text == null || text.isEmpty() || tempDir == null) {
            return text == null ? "" : text;
        }
        String clean = text.replace(tempDir.toAbsolutePath() + File.separator, "");
        try {
            clean = clean.replace(tempDir.toRealPath() + File.separator, "");
        } catch (IOException ignored) {
            // tempDir may already be gone.
        }
        return clean.replace(tempDir + File.separator, "");
    }

    private static boolean probeUnshareNet() {
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        if (!os.contains("linux")) {
            return false;
        }
        try {
            Process p = new ProcessBuilder("unshare", "-rn", "true")
                    .redirectErrorStream(true)
                    .start();
            boolean done = p.waitFor(2, TimeUnit.SECONDS);
            return done && p.exitValue() == 0;
        } catch (Exception ex) {
            return false;
        }
    }

    private static void deleteRecursively(Path dir) {
        if (dir == null || !Files.exists(dir)) {
            return;
        }
        try (Stream<Path> walk = Files.walk(dir)) {
            walk.sorted(Comparator.reverseOrder()).forEach(path -> {
                try {
                    Files.deleteIfExists(path);
                } catch (IOException ignored) {
                    // Best-effort temp cleanup.
                }
            });
        } catch (IOException ignored) {
            // Best-effort temp cleanup.
        }
    }
}

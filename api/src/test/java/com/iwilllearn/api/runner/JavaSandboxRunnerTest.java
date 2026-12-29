package com.iwilllearn.api.runner;

import com.iwilllearn.api.web.dto.CodeRunResponse;
import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

class JavaSandboxRunnerTest {

    private final JavaSandboxRunner runner =
            new JavaSandboxRunner(new RunnerProperties(Duration.ofSeconds(5), 64, 8192, 2, 30L));

    @Test
    void helloWorldCompilesAndRunsUnderTwoSeconds() {
        long startNanos = System.nanoTime();
        CodeRunResponse res = runner.run("""
                public class Hello {
                    public static void main(String[] args) {
                        System.out.println("Hello, World!");
                    }
                }
                """, "");
        long elapsedMs = (System.nanoTime() - startNanos) / 1_000_000;

        assertThat(res.exitCode()).isZero();
        assertThat(res.stdout()).isEqualTo("Hello, World!\n");
        assertThat(res.stderr()).isEmpty();
        assertThat(elapsedMs).isLessThan(2000L);
    }

    @Test
    void scannerReadsStdin() {
        CodeRunResponse res = runner.run("""
                import java.util.Scanner;

                public class Greet {
                    public static void main(String[] args) {
                        Scanner sc = new Scanner(System.in);
                        int age = sc.nextInt();
                        sc.nextLine();
                        String name = sc.nextLine();
                        System.out.println("Hello " + name + " (" + age + ")");
                    }
                }
                """, "17\nRahul");

        assertThat(res.exitCode()).isZero();
        assertThat(res.stdout()).isEqualTo("Hello Rahul (17)\n");
        assertThat(res.stderr()).isEmpty();
    }

    @Test
    void compileErrorReturnsCleanDiagnosticsWithoutTempPath() {
        CodeRunResponse res = runner.run("""
                public class Broken {
                    public static void main(String[] args) {
                        System.out.println("missing semicolon")
                    }
                }
                """, "");

        assertThat(res.exitCode()).isEqualTo(1);
        assertThat(res.stdout()).isEmpty();
        assertThat(res.stderr()).contains("prog.java:3: error:");
        assertThat(res.stderr()).doesNotContain("iwilllearn-run-");
    }

    @Test
    void infiniteLoopIsKilledOnTimeout() {
        JavaSandboxRunner fastTimeoutRunner =
                new JavaSandboxRunner(new RunnerProperties(Duration.ofSeconds(1), 64, 8192, 2, 30L));

        CodeRunResponse res = fastTimeoutRunner.run("""
                public class Spin {
                    public static void main(String[] args) {
                        while (true) {
                            // spin forever
                        }
                    }
                }
                """, "");

        assertThat(res.exitCode()).isEqualTo(124);
        assertThat(res.stderr()).contains("Execution timed out (1s limit)");
    }

    @Test
    void networkAccessIsBlockedInSandbox() {
        CodeRunResponse res = runner.run("""
                import java.net.Socket;

                public class NetAttempt {
                    public static void main(String[] args) throws Exception {
                        try (Socket s = new Socket("1.1.1.1", 80)) {
                            System.out.println(s.isConnected());
                        }
                    }
                }
                """, "");

        assertThat(res.exitCode()).isEqualTo(1);
        assertThat(res.stdout()).isEmpty();
        assertThat(res.stderr()).contains("SecurityError");
    }

    @Test
    void excessiveOutputIsTruncatedAndProcessKilled() {
        JavaSandboxRunner cappedRunner =
                new JavaSandboxRunner(new RunnerProperties(Duration.ofSeconds(5), 64, 512, 2, 30L));

        CodeRunResponse res = cappedRunner.run("""
                public class Flood {
                    public static void main(String[] args) {
                        while (true) {
                            System.out.println("0123456789abcdef0123456789abcdef");
                        }
                    }
                }
                """, "");

        assertThat(res.exitCode()).isNotZero();
        assertThat(res.stdout()).contains("[output truncated]");
        assertThat(res.stdout().length()).isLessThan(1024);
    }
}

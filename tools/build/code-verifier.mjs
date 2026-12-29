// Extracted mechanically from build.mjs — no behaviour change.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT } from "./config.mjs";
import { parseBlocks } from "./markdown.mjs";
import { argsFromMeta, codeCaption, stdinFromMeta } from "./renderer.mjs";

export function stripForSignature(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/.*$/gm, " ")
    .replace(/"""[\s\S]*?"""/g, '""')
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])'/g, "''");
}

export function publicTypeName(code) {
  const stripped = stripForSignature(code);
  const match = stripped.match(/\bpublic\s+(?:(?:final|abstract|sealed|non-sealed)\s+)*(?:class|interface|enum|record)\s+(\w+)/);
  return match ? match[1] : null;
}

export function packageName(code) {
  const stripped = stripForSignature(code);
  const match = stripped.match(/\bpackage\s+([A-Za-z_][\w.]*)\s*;/);
  return match ? match[1] : null;
}

export function attachedOutput(blocks, index) {
  let cursor = index + 1;
  if (cursor < blocks.length && blocks[cursor].type === "p") cursor += 1;
  const next = blocks[cursor];
  if (next && next.type === "code" && (next.lang === "output" || next.lang === "text")) return next;
  return null;
}

export function javaJobsFrom(blocks) {
  const jobs = [];
  function walk(list) {
    list.forEach((block, index) => {
      if (block.type === "code" && block.lang === "java") {
        const info = codeCaption(block.lang, block.meta);
        if (!info.filename && !info.run) return;
        const output = info.run ? attachedOutput(list, index) : null;
        jobs.push({
          filename: info.filename,
          run: info.run,
          code: block.text,
          expected: output ? output.text : null,
          stdin: stdinFromMeta(block.meta),
          args: argsFromMeta(block.meta),
        });
      }
      if (block.type === "qa" && block.answer) {
        walk(parseBlocks(block.answer));
      }
      if (block.type === "answer" && block.text) {
        walk(parseBlocks(block.text));
      }
    });
  }
  walk(blocks);
  return jobs;
}

export function sectionBlocks(blocks, title) {
  const start = blocks.findIndex(
    (block) => block.type === "heading" && block.level === 2 && block.text.trim().toLowerCase() === title,
  );
  if (start === -1) return null;
  const out = [];
  for (let i = start + 1; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (block.type === "heading" && block.level === 2) break;
    out.push(block);
  }
  return out;
}

export async function checkFoodOrder() {
  const dir = path.join(ROOT, "projects/food-order");
  const ran = await runCmd(path.join(dir, "mvnw"), ["-s", ".mvn/settings.xml", "-q", "test"], dir, 360000);
  if (ran.code !== 0) {
    const tail = `${ran.stdout}\n${ran.stderr}`.trim().split("\n").slice(-40).join("\n");
    return [`food-order Maven test failed\n${tail}`];
  }
  return [];
}

export async function mavenClasspath(dir, label, profiles = []) {
  const out = path.join(dir, "target", profiles.length ? `cp-${profiles.join("-")}.txt` : "cp.txt");
  const args = ["-s", ".mvn/settings.xml", "-q"];
  if (profiles.length) args.push(`-P${profiles.join(",")}`);
  args.push("test", "dependency:build-classpath", "-DincludeScope=runtime", `-Dmdep.outputFile=${out}`);
  const ran = await runCmd(path.join(dir, "mvnw"), args, dir, 360000);
  if (ran.code !== 0) {
    const tail = `${ran.stdout}\n${ran.stderr}`.trim().split("\n").slice(-40).join("\n");
    throw new Error(`${label} Maven test failed\n${tail}`);
  }
  return fs.readFileSync(out, "utf8").trim();
}

export async function springLibraryClasspath() {
  const dir = path.join(ROOT, "projects/spring-library");
  const out = path.join(dir, "target", "cp.txt");
  const ran = await runCmd(
    path.join(dir, "mvnw"),
    ["-s", ".mvn/settings.xml", "-q", "test", "dependency:build-classpath", "-DincludeScope=compile", `-Dmdep.outputFile=${out}`],
    dir,
    360000,
  );
  if (ran.code !== 0) {
    const tail = `${ran.stdout}\n${ran.stderr}`.trim().split("\n").slice(-40).join("\n");
    throw new Error(`spring-library Maven test failed\n${tail}`);
  }
  return fs.readFileSync(out, "utf8").trim();
}

export function needsJpaCode(code) {
  return /jakarta\.persistence|org\.springframework\.data|org\.springframework\.transaction/.test(code);
}

export function needsTestCode(code) {
  return /org\.mockito|org\.junit|org\.testcontainers|org\.springframework\.test|org\.springframework\.boot\.[a-z.]+\.test\.autoconfigure|org\.springframework\.boot\.testcontainers/.test(code);
}

export function needsSecurityCode(code) {
  return /org\.springframework\.security/.test(code);
}

export function needsActuatorCode(code) {
  return /\/actuator\/health|management\.endpoints\.web\.exposure|io\.micrometer/.test(code);
}

export async function springProfileClasspath(profiles, testName) {
  const dir = path.join(ROOT, "projects/spring-library-jpa");
  const out = path.join(dir, "target", `cp-${profiles.join("-")}.txt`);
  const ran = await runCmd(
    path.join(dir, "mvnw"),
    [
      "-s", ".mvn/settings.xml", "-q",
      `-P${profiles.join(",")}`,
      "test",
      `-Dtest=${testName}`,
      "-Dsurefire.failIfNoSpecifiedTests=true",
      "dependency:build-classpath",
      "-DincludeScope=runtime",
      `-Dmdep.outputFile=${out}`,
    ],
    dir,
    360000,
  );
  if (ran.code !== 0) {
    const tail = `${ran.stdout}\n${ran.stderr}`.trim().split("\n").slice(-40).join("\n");
    throw new Error(`spring-library-jpa ${profiles.join(",")} test failed\n${tail}`);
  }
  return fs.readFileSync(out, "utf8").trim();
}

export async function springJpaClasspath() {
  return mavenClasspath(path.join(ROOT, "projects/spring-library-jpa"), "spring-library-jpa");
}

export async function springTestClasspath() {
  const dir = path.join(ROOT, "projects/spring-library-jpa");
  const out = path.join(dir, "target", "cp-test.txt");
  const ran = await runCmd(
    path.join(dir, "mvnw"),
    ["-s", ".mvn/settings.xml", "-q", "-Psecurity", "dependency:build-classpath", "-DincludeScope=test", `-Dmdep.outputFile=${out}`],
    dir,
    180000,
  );
  if (ran.code !== 0) {
    const tail = `${ran.stdout}\n${ran.stderr}`.trim().split("\n").slice(-40).join("\n");
    throw new Error(`spring-library-jpa test classpath failed\n${tail}`);
  }
  return fs.readFileSync(out, "utf8").trim();
}

export function runCmd(command, args, cwd, timeoutMs, stdinText = null) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd });
    if (stdinText != null && child.stdin) {
      let text = String(stdinText).replace(/\r\n/g, "\n");
      if (!text.endsWith("\n")) text += "\n";
      child.stdin.write(text);
      child.stdin.end();
    }
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      stderr += `\nTimed out after ${timeoutMs}ms`;
      child.kill("SIGKILL");
    }, timeoutMs);
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      finish({ code: 1, stdout, stderr: `${stderr}${error.message}` });
    });
    child.on("close", (code) => {
      finish({ code: code ?? 1, stdout, stderr });
    });
  });
}

export async function pool(items, limit, task) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await task(items[index], index);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

export async function ensureJar(fileName, url) {
  const jar = path.join(ROOT, "tools", fileName);
  if (fs.existsSync(jar)) return jar;
  let lastStatus = 0;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const response = await fetch(url);
    if (response.ok) {
      fs.mkdirSync(path.dirname(jar), { recursive: true });
      fs.writeFileSync(jar, Buffer.from(await response.arrayBuffer()));
      return jar;
    }
    lastStatus = response.status;
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
  }
  throw new Error(`could not download ${fileName} from ${url} (${lastStatus})`);
}

export async function ensureH2() {
  await ensureJar("h2-2.3.232.jar", "https://repo1.maven.org/maven2/com/h2database/h2/2.3.232/h2-2.3.232.jar");
}

export async function ensureSlf4j() {
  await ensureJar("slf4j-api-2.0.16.jar", "https://repo1.maven.org/maven2/org/slf4j/slf4j-api/2.0.16/slf4j-api-2.0.16.jar");
  await ensureJar("slf4j-simple-2.0.16.jar", "https://repo1.maven.org/maven2/org/slf4j/slf4j-simple/2.0.16/slf4j-simple-2.0.16.jar");
}

export async function checkJava(jobs, springCp = "", jpaCp = "", testCp = "", securityCp = "", actuatorCp = "", serviceCp = "") {
  if (!jobs.length) return [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "learn-java-"));
  const springJars = springCp ? springCp.split(path.delimiter).filter(Boolean) : [];
  const jpaJars = jpaCp ? jpaCp.split(path.delimiter).filter(Boolean) : [];
  const testJars = testCp ? testCp.split(path.delimiter).filter(Boolean) : [];
  const securityJars = securityCp ? securityCp.split(path.delimiter).filter(Boolean) : [];
  const actuatorJars = actuatorCp ? actuatorCp.split(path.delimiter).filter(Boolean) : [];
  const serviceJars = serviceCp ? serviceCp.split(path.delimiter).filter(Boolean) : [];
  const jpaClasses = path.join(ROOT, "projects/spring-library-jpa/target/classes");
  // A chapter may define shared app types in one fence (e.g. LibraryTypes)
  // and use them in later test fences. Those fences are not standalone:
  // compile referenced companion fences from the same chapter+package
  // alongside the job, exactly as a reader copying both files would.
  const declaredTypes = (code, topLevelOnly = false) => {
    const names = new Set();
    const re = topLevelOnly
      ? /^(?:public\s+)?(?:(?:final|abstract|sealed|non-sealed)\s+)*(?:class|interface|enum|record)\s+([A-Z]\w*)/gm
      : /\b(?:class|interface|enum|record)\s+([A-Z]\w*)/g;
    for (const m of stripForSignature(code).matchAll(re)) names.add(m[1]);
    return names;
  };
  const companionsFor = (job) => {
    const pkg = packageName(job.code);
    const own = declaredTypes(job.code);
    return jobs.filter((other) => {
      if (other === job || other.where !== job.where || packageName(other.code) !== pkg) return false;
      for (const name of declaredTypes(other.code, true)) {
        if (!own.has(name) && new RegExp(`\\b${name}\\b`).test(job.code)) return true;
      }
      return false;
    });
  };
  try {
    const failures = await pool(jobs, 4, async (job) => {
      const dir = fs.mkdtempSync(path.join(tmp, "ex-"));
      const pkg = packageName(job.code);
      const folder = pkg ? path.join(dir, ...pkg.split(".")) : dir;
      fs.mkdirSync(folder, { recursive: true });
      const filePath = path.join(folder, job.filename);
      fs.writeFileSync(filePath, job.code.endsWith("\n") ? job.code : `${job.code}\n`);
      const companions = companionsFor(job);
      const companionPaths = companions.map((other) => {
        const p = path.join(folder, other.filename);
        fs.writeFileSync(p, other.code.endsWith("\n") ? other.code : `${other.code}\n`);
        return p;
      });
      const allCode = [job.code, ...companions.map((o) => o.code)].join("\n");
      const h2 = path.join(ROOT, "tools", "h2-2.3.232.jar");
      const slf4j = [
        path.join(ROOT, "tools", "slf4j-api-2.0.16.jar"),
        path.join(ROOT, "tools", "slf4j-simple-2.0.16.jar"),
      ];
      const needsJpa = needsJpaCode(allCode);
      const needsTest = needsTestCode(allCode);
      const needsSecurity = needsSecurityCode(allCode);
      const needsActuator = needsActuatorCode(allCode);
      const needsH2 = /jdbc:h2|org\.h2/.test(job.code);
      const needsSlf4j = /org\.slf4j/.test(job.code);
      if (needsH2 && !needsJpa && !fs.existsSync(h2)) {
        return `${job.where} :: ${job.filename}\nmissing H2 jar at learn/tools/h2-2.3.232.jar`;
      }
      if (needsSlf4j && slf4j.some((jar) => !fs.existsSync(jar))) {
        return `${job.where} :: ${job.filename}\nmissing SLF4J jars in learn/tools`;
      }
      const needsSpring = /org\.springframework/.test(allCode);
      if (needsSecurity && needsActuator && !serviceJars.length) {
        return `${job.where} :: ${job.filename}\nmissing Spring service classpath from learn/projects/spring-library-jpa`;
      }
      if (needsSecurity && !needsActuator && !securityJars.length) {
        return `${job.where} :: ${job.filename}\nmissing Spring security classpath from learn/projects/spring-library-jpa`;
      }
      if (needsActuator && !needsSecurity && !actuatorJars.length) {
        return `${job.where} :: ${job.filename}\nmissing Spring actuator classpath from learn/projects/spring-library-jpa`;
      }
      if (needsTest && !testJars.length) {
        return `${job.where} :: ${job.filename}\nmissing Spring test classpath from learn/projects/spring-library-jpa`;
      }
      if (needsJpa && !needsTest && !needsSecurity && !needsActuator && !jpaJars.length) {
        return `${job.where} :: ${job.filename}\nmissing Spring JPA classpath from learn/projects/spring-library-jpa`;
      }
      if (needsSpring && !needsJpa && !needsTest && !needsSecurity && !needsActuator && !springJars.length) {
        return `${job.where} :: ${job.filename}\nmissing Spring classpath from learn/projects/spring-library`;
      }
      // Union every stack the snippet actually imports: a security test
      // needs security runtime jars AND test jars, a JPA test needs the
      // data-jpa test starter, Micrometer needs the actuator profile.
      const stackJars = [...new Set([
        ...(needsSecurity && needsActuator ? serviceJars : []),
        ...(needsSecurity && !needsActuator ? securityJars : []),
        ...(needsActuator && !needsSecurity ? actuatorJars : []),
        ...(needsTest ? [jpaClasses, ...testJars] : []),
        ...(needsJpa ? jpaJars : []),
        ...(needsSpring && !needsJpa && !needsTest && !needsSecurity && !needsActuator ? springJars : []),
      ])];
      const extraJars = [
        ...stackJars,
        ...(needsH2 && !needsJpa && !needsSecurity && !needsActuator && !needsTest ? [h2] : []),
        ...(needsSlf4j && !needsSpring && !needsJpa && !needsSecurity && !needsActuator && !needsTest ? slf4j : []),
      ];
      const javacArgs = extraJars.length
        ? ["--release", "21", "-cp", extraJars.join(path.delimiter), filePath, ...companionPaths]
        : ["--release", "21", filePath, ...companionPaths];
      const compiled = await runCmd("javac", javacArgs, dir, 30000);
      if (compiled.code !== 0) {
        return `${job.where} :: ${job.filename}\n${compiled.stderr || compiled.stdout}`;
      }
      if (!job.run) return "";
      const className = job.filename.replace(/\.java$/, "");
      const main = pkg ? `${pkg}.${className}` : className;
      const classpath = [dir, ...extraJars].join(path.delimiter);
      const ran = await runCmd("java", ["-cp", classpath, main, ...(job.args || [])], dir, needsJpa || needsSecurity || needsActuator ? 30000 : 15000, job.stdin);
      if (ran.code !== 0) {
        return `${job.where} :: ${job.filename} exited ${ran.code}\n${ran.stderr}${ran.stdout}`;
      }
      const actual = ran.stdout.replace(/\r\n/g, "\n").trimEnd();
      const expected = job.expected.replace(/\r\n/g, "\n").trimEnd();
      if (actual !== expected) {
        return `${job.where} :: ${job.filename} output mismatch\nexpected: ${JSON.stringify(expected)}\nactual:   ${JSON.stringify(actual)}`;
      }
      return "";
    });
    return failures.filter(Boolean);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

export function isScriptLang(lang) {
  return lang === "js" || lang === "javascript" || lang === "mjs" || lang === "ts";
}

export function jsJobsFrom(blocks) {
  const jobs = [];
  function walk(list) {
    list.forEach((block, index) => {
      if (block.type === "code" && isScriptLang(block.lang)) {
        const info = codeCaption(block.lang, block.meta);
        const output = info.run ? attachedOutput(list, index) : null;
        jobs.push({
          filename: info.filename,
          run: info.run,
          code: block.text,
          expected: output ? output.text : null,
          lang: block.lang,
        });
      }
      if (block.type === "qa" && block.answer) walk(parseBlocks(block.answer));
      if (block.type === "answer" && block.text) walk(parseBlocks(block.text));
    });
  }
  walk(blocks);
  return jobs;
}

export async function checkJs(jobs) {
  if (!jobs.length) return [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "learn-js-"));
  try {
    const failures = await pool(jobs, 4, async (job) => {
      if (!job.run) return "";
      const filePath = path.join(tmp, `${Math.random().toString(16).slice(2)}-${job.filename}`);
      fs.writeFileSync(filePath, job.code.endsWith("\n") ? job.code : `${job.code}\n`);
      const args = job.filename.endsWith(".ts") ? ["--experimental-strip-types", filePath] : [filePath];
      const ran = await runCmd("node", args, tmp, 15000);
      if (ran.code !== 0) {
        return `${job.where} :: ${job.filename} exited ${ran.code}\n${ran.stderr}${ran.stdout}`;
      }
      const actual = ran.stdout.replace(/\r\n/g, "\n").trimEnd();
      const expected = (job.expected || "").replace(/\r\n/g, "\n").trimEnd();
      if (actual !== expected) {
        return `${job.where} :: ${job.filename} output mismatch\nexpected: ${JSON.stringify(expected)}\nactual:   ${JSON.stringify(actual)}`;
      }
      return "";
    });
    return failures.filter(Boolean);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

export function syntaxJobsFrom(blocks) {
  const jobs = [];
  function walk(list) {
    for (const block of list) {
      if (block.type !== "code") {
        if (block.type === "qa" && block.answer) walk(parseBlocks(block.answer));
        if (block.type === "answer" && block.text) walk(parseBlocks(block.text));
        continue;
      }
      if (block.lang === "yaml" || block.lang === "yml") jobs.push({ kind: "yaml", text: block.text });
      else if (block.lang === "json") jobs.push({ kind: "json", text: block.text });
      else if (block.lang === "groovy" || block.lang === "jenkins") jobs.push({ kind: "groovy", text: block.text });
      else if (block.lang === "dockerfile" || block.lang === "docker") jobs.push({ kind: "docker", text: block.text });
    }
  }
  walk(blocks);
  return jobs;
}

export function stripYamlComment(line) {
  let out = "";
  let quote = "";
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      out += ch;
      if (ch === quote && line[i - 1] !== "\\") quote = "";
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      out += ch;
      continue;
    }
    if (ch === "#") break;
    out += ch;
  }
  return out.trimEnd();
}

export function parseSimpleYaml(text) {
  const lines = [];
  text.replace(/\r\n/g, "\n").split("\n").forEach((line, index) => {
    if (line.includes("\t")) throw new Error(`line ${index + 1}: tabs are not allowed`);
    const stripped = stripYamlComment(line);
    if (!stripped.trim()) return;
    const indent = stripped.match(/^ */)[0].length;
    lines.push({ indent, body: stripped.trim(), line: index + 1 });
  });
  if (!lines.length) throw new Error("empty YAML");

  function parseBlock(start, indent) {
    if (lines[start].body.startsWith("- ") || lines[start].body === "-") return parseList(start, indent);
    return parseMap(start, indent);
  }

  function parseMap(start, indent) {
    const obj = {};
    let i = start;
    while (i < lines.length && lines[i].indent === indent && !lines[i].body.startsWith("- ")) {
      const row = lines[i];
      const colon = row.body.indexOf(":");
      if (colon <= 0) throw new Error(`line ${row.line}: expected key:`);
      const key = row.body.slice(0, colon).trim();
      const rest = row.body.slice(colon + 1).trim();
      if (rest === "|" || rest === ">") {
        const buf = [];
        i += 1;
        while (i < lines.length && lines[i].indent > indent) {
          buf.push(lines[i].body);
          i += 1;
        }
        obj[key] = buf.join("\n");
        continue;
      }
      if (rest === "") {
        if (i + 1 >= lines.length || lines[i + 1].indent <= indent) {
          obj[key] = "";
          i += 1;
          continue;
        }
        const parsed = parseBlock(i + 1, lines[i + 1].indent);
        obj[key] = parsed.value;
        i = parsed.next;
        continue;
      }
      obj[key] = rest;
      i += 1;
    }
    return { value: obj, next: i };
  }

  function parseList(start, indent) {
    const arr = [];
    let i = start;
    while (i < lines.length && lines[i].indent === indent && (lines[i].body.startsWith("- ") || lines[i].body === "-")) {
      const row = lines[i];
      const rest = row.body === "-" ? "" : row.body.slice(2).trim();
      if (rest === "") {
        if (i + 1 < lines.length && lines[i + 1].indent > indent) {
          const parsed = parseBlock(i + 1, lines[i + 1].indent);
          arr.push(parsed.value);
          i = parsed.next;
        } else {
          arr.push("");
          i += 1;
        }
        continue;
      }
      const inlineKey = rest.match(/^([A-Za-z0-9_.-]+):\s*(.*)$/);
      if (inlineKey) {
        const obj = {};
        const value = inlineKey[2].trim();
        if (value === "") {
          if (i + 1 < lines.length && lines[i + 1].indent > indent) {
            const parsed = parseBlock(i + 1, lines[i + 1].indent);
            obj[inlineKey[1]] = parsed.value;
            i = parsed.next;
          } else {
            obj[inlineKey[1]] = "";
            i += 1;
          }
        } else {
          obj[inlineKey[1]] = value;
          i += 1;
        }
        while (i < lines.length && lines[i].indent > indent && !(lines[i].body.startsWith("- ") && lines[i].indent === indent)) {
          if (lines[i].indent === indent) break;
          if (lines[i].body.startsWith("- ") && lines[i].indent !== indent) {
            break;
          }
          const child = lines[i];
          const c = child.body.indexOf(":");
          if (c <= 0) throw new Error(`line ${child.line}: expected key`);
          const ck = child.body.slice(0, c).trim();
          const cv = child.body.slice(c + 1).trim();
          if (cv === "") {
            if (i + 1 < lines.length && lines[i + 1].indent > child.indent) {
              const parsed = parseBlock(i + 1, lines[i + 1].indent);
              obj[ck] = parsed.value;
              i = parsed.next;
              continue;
            }
            obj[ck] = "";
            i += 1;
            continue;
          }
          obj[ck] = cv;
          i += 1;
        }
        arr.push(obj);
        continue;
      }
      arr.push(rest);
      i += 1;
    }
    return { value: arr, next: i };
  }

  const parsed = parseBlock(0, lines[0].indent);
  if (parsed.next < lines.length) throw new Error(`line ${lines[parsed.next].line}: could not place this line`);
  return parsed.value;
}

export function checkBraces(text) {
  const cleaned = text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/"(?:\\.|[^"\\])*"/g, "\"\"")
    .replace(/'(?:\\.|[^'\\])'/g, "''");
  const pairs = { "{": "}", "(": ")", "[": "]" };
  const stack = [];
  for (const ch of cleaned) {
    if (pairs[ch]) stack.push(pairs[ch]);
    else if (ch === "}" || ch === ")" || ch === "]") {
      if (stack.pop() !== ch) return "unbalanced bracket";
    }
  }
  if (stack.length) return "unbalanced bracket";
  return "";
}

export function checkSyntax(jobs) {
  const errors = [];
  for (const job of jobs) {
    try {
      if (job.kind === "json") JSON.parse(job.text);
      else if (job.kind === "yaml") parseSimpleYaml(job.text);
      else if (job.kind === "groovy") {
        const problem = checkBraces(job.text);
        if (problem) throw new Error(problem);
      } else if (job.kind === "docker" && !/^FROM\s+\S+/m.test(job.text)) {
        throw new Error("Dockerfile needs a FROM line");
      }
    } catch (error) {
      errors.push(`${job.where} :: ${job.kind} syntax\n${error.message}`);
    }
  }
  return errors;
}

export function sqlJobsFrom(blocks) {
  const jobs = [];
  function walk(list) {
    list.forEach((block, index) => {
      if (block.type === "code" && block.lang === "sql" && !/\billustrative\b/i.test(block.meta || "")) {
        const output = attachedOutput(list, index);
        if (output) jobs.push({ code: block.text, expected: output.text });
      }
      if (block.type === "qa" && block.answer) walk(parseBlocks(block.answer));
      if (block.type === "answer" && block.text) walk(parseBlocks(block.text));
    });
  }
  walk(blocks);
  return jobs;
}

export async function checkSql(jobs) {
  if (!jobs.length) return [];
  const script = path.join(ROOT, "tools", "run_sql.py");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "learn-sql-"));
  try {
    const failures = await pool(jobs, 4, async (job, index) => {
      const file = path.join(tmp, `${index}.sql`);
      fs.writeFileSync(file, job.code.endsWith("\n") ? job.code : `${job.code}\n`);
      const ran = await runCmd("python3", [script, file], tmp, 8000);
      if (ran.code !== 0) {
        return `${job.where} :: SQL failed\n${ran.stderr || ran.stdout}\n${job.code}`;
      }
      const actual = ran.stdout.replace(/\r\n/g, "\n").trimEnd();
      const expected = job.expected.replace(/\r\n/g, "\n").trimEnd();
      if (actual !== expected) {
        return `${job.where} :: SQL output mismatch\nexpected: ${JSON.stringify(expected)}\nactual:   ${JSON.stringify(actual)}`;
      }
      return "";
    });
    return failures.filter(Boolean);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}


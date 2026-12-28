// Extracted mechanically from build.mjs — no behaviour change.
import fs from "node:fs";
import path from "node:path";
import { attachedOutput, javaJobsFrom, jsJobsFrom, publicTypeName, sectionBlocks } from "./code-verifier.mjs";
import { ROOT } from "./config.mjs";
import { parseBlocks, tableShapeErrors } from "./markdown.mjs";
import { plainText, rel, wordCount } from "./renderer.mjs";
import { validateCodeRefs } from "./code-ref.mjs";

export const DIAGRAM_CHAPTERS = new Set([
  "dsa/arrays", "dsa/two-pointers", "dsa/sliding-window", "dsa/binary-search", "dsa/hashing",
  "dsa/linked-list", "dsa/stack", "dsa/queue-deque", "dsa/trees", "dsa/bst",
  "dsa/heap-priority-queue", "dsa/graphs-bfs-dfs", "dsa/shortest-path", "dsa/tries",
  "java-core/jdk-jre-jvm", "java-core/variables", "java-core/arrays",
  "java-core/maps", "java-core/jvm-memory", "java-core/multithreading", "java-core/concurrency",
  "sql/indexes", "sql/transactions-acid", "sql/redis",
  "nosql-kafka/redis-types", "nosql-kafka/redis-patterns",
  "nosql-kafka/kafka-topics", "nosql-kafka/kafka-partitions",
  "nosql-kafka/kafka-consumer-groups", "nosql-kafka/kafka-delivery",
  "spring/transactions", "spring/microservices",
  "system-design/scalability", "system-design/latency-throughput", "system-design/load-balancers",
  "system-design/caching", "system-design/cdn", "system-design/databases-replication",
  "system-design/sharding", "system-design/cap", "system-design/consistency",
  "system-design/queues", "system-design/rate-limiting", "system-design/api-design",
  "system-design/idempotency", "system-design/estimation",
  "system-design/trade-offs", "system-design/url-shortener",
  "system-design/edge-and-gateway", "system-design/rate-limiter-design",
  "system-design/service-discovery", "system-design/chat",
  "system-design/news-feed", "system-design/ride-hailing",
  "system-design/ticket-booking", "system-design/interview-framework",
  "system-design/leader-election", "system-design/api-styles",
  "system-design/pagination", "system-design/schema-design",
  "system-design/cache-patterns", "system-design/sql-vs-nosql",
  "system-design/indexing", "system-design/consistent-hashing",
  "system-design/monolith-and-services", "system-design/acid-base-pacelc",
  "system-design/delivery-guarantees", "system-design/stateless-and-autoscale",
  "system-design/retries-and-backoff", "system-design/circuit-breaker",
  "system-design/bulkheads", "system-design/observability",
  "system-design/two-phase-and-saga", "system-design/id-generation",
  "system-design/bloom-filters", "system-design/crdts",
  "system-design/networking-http-tls", "system-design/realtime-transports",
  "system-design/object-storage", "system-design/authn-authz",
  "system-design/consensus-quorum", "system-design/kafka-streams",
  "system-design/backpressure-dlq", "system-design/event-driven",
  "system-design/cqrs-event-sourcing", "system-design/multi-region",
  "system-design/cicd-rollouts", "system-design/notification-system",
  "system-design/file-storage", "system-design/video-streaming",
  "system-design/search-crawler", "system-design/payment-system",
  "system-design-cases/url-shortener", "system-design-cases/rate-limiter-design",
  "system-design-cases/chat", "system-design-cases/news-feed", "system-design-cases/notifications",
  "system-design-cases/ride-hailing", "system-design-cases/video-streaming",
  "system-design-cases/payments", "system-design-cases/autocomplete",
  "system-design-cases/distributed-cache", "system-design-cases/checkout",
  "system-design-cases/file-storage",
  "cs-fundamentals/process-and-thread", "cs-fundamentals/cpu-scheduling",
  "cs-fundamentals/virtual-memory", "cs-fundamentals/os-deadlock",
  "cs-fundamentals/osi-and-tcpip", "cs-fundamentals/http-and-https",
  "cs-fundamentals/dns", "cs-fundamentals/tcp-vs-udp",
  "cs-fundamentals/typing-a-url", "cs-fundamentals/ports-and-sockets",
]);

export const GENERIC_BOX = /^(start|check|result|edge|shuru|trace|node|step|ok)$/i;

export function chapterKeyFromFile(file) {
  const norm = String(file).replaceAll("\\", "/");
  const match = norm.match(/chapters\/([^/]+)\/([^/]+?)(?:\.en)?\.md$/);
  if (!match) return "";
  return `${match[1]}/${match[2].replace(/^\d+-/, "")}`;
}

export function companySourceOk(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const pathName = parsed.pathname.replace(/\/+$/, "");
    if (!pathName) return false;
    const host = parsed.hostname.replace(/^www\./, "");
    const engineeringHost = /(^engineering\.|techblog|netflixtechblog|developer\.|blog\.)/i.test(host);
    const engineeringPath = /\/(blog|blogs|engineering|eng|developers)\b/i.test(pathName);
    return engineeringHost || engineeringPath;
  } catch {
    return false;
  }
}

export function claimsCompanyInternals(text) {
  return /diagram yahi dikhata hai/i.test(text)
    || /\b(HashMap|hash map)\b/i.test(text)
    || /\b(stores|keeps|rakh\w*|counts)\b[\s\S]{0,60}\b(Redis|Kafka|database)\b/i.test(text);
}

export function validateVisualPolicy(file, blocks, lang) {
  const errors = [];
  const key = chapterKeyFromFile(file);
  const diagrams = blocks.filter((block) => block.type === "diagram");
  const companies = blocks.filter((block) => block.type === "company");
  if (blocks.some((block) => block.type === "steps")) {
    errors.push("circle step diagrams (:::steps) are not allowed");
  }
  if (diagrams.length > 3) errors.push(`has ${diagrams.length} diagrams, the maximum is 3`);
  if (diagrams.length && !DIAGRAM_CHAPTERS.has(key) && !key.startsWith("sde-projects/")) {
    errors.push("a diagram is only allowed where the idea needs a picture (arrays, lists, trees, graphs, stacks, queues, hash buckets, request flow, transactions, Kafka, Redis, microservices, system design)");
  }
  for (const block of diagrams) {
    const labels = [...block.lanes.flat(), ...block.nodes.map((node) => node.label)];
    if (!block.title || block.caption.trim().length < 40) {
      errors.push(`diagram "${block.title || "untitled"}" needs a title and a caption of at least 40 characters`);
    }
    if (labels.length < 2) errors.push(`diagram "${block.title || "untitled"}" needs at least 2 boxes`);
    for (const label of labels) {
      if (GENERIC_BOX.test(label)) errors.push(`diagram "${block.title}" uses a generic box label "${label}"`);
    }
    const genericCaption = /\b(start\s*\|\s*check\s*\|\s*result\s*\|\s*edge|shuru\s*\|\s*check\s*\|\s*result\s*\|\s*edge)\b/i;
    if (genericCaption.test(`${block.caption} ${labels.join(" | ")}`)) {
      errors.push(`diagram "${block.title}" uses a generic start | check | result | edge caption`);
    }
  }
  if (key === "sql/transactions-acid") {
    const blob = diagrams.map((block) => `${block.title} ${block.caption} ${block.lanes.flat().join(" ")}`).join(" ");
    const statesFact = lang === "en"
      ? /READ COMMITTED/i.test(blob) && /dirty read blocked|blocks a dirty read/i.test(blob)
      : /READ COMMITTED/i.test(blob) && /dirty read (rok|blocked)/i.test(blob);
    if (!statesFact) {
      errors.push("transactions-acid diagram must show that READ COMMITTED blocks a dirty read");
    }
  }
  if (companies.length > 1) errors.push(`has ${companies.length} company cards, the maximum is 1`);
  for (const block of companies) {
    if (!companySourceOk(block.url || "")) {
      errors.push(`company card "${block.name}" needs an https link to a public engineering post, not a marketing homepage`);
    }
    const text = `${block.hi} ${block.en}`;
    if (claimsCompanyInternals(text)) {
      errors.push(`company card "${block.name}" states an internal implementation as fact`);
    }
    if ((block.hi || "").trim().length < 40 || (block.en || "").trim().length < 40) {
      errors.push(`company card "${block.name}" needs a Hinglish line and an English line`);
    }
  }
  return errors;
}

export function duplicateCompanyCards(sections) {
  const seen = new Map();
  const errors = [];
  for (const section of sections) {
    for (const chapter of section.chapters) {
      for (const source of [chapter.blocks, chapter.enBlocks]) {
        if (!source) continue;
        for (const block of source) {
          if (block.type !== "company") continue;
          const key = `${block.name}`.trim().toLowerCase() + "\n" + `${block.en}`.trim();
          const where = `${section.id}/${chapter.slug}`;
          if (seen.has(key)) errors.push(`${where}: company card repeats ${seen.get(key)}`);
          else seen.set(key, where);
        }
      }
    }
  }
  return errors;
}

export function glossCompletesSay(say, gloss) {
  if (!gloss) return false;
  const norm = (value) => value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const left = norm(say).split(" ").filter(Boolean);
  const right = norm(gloss).split(" ").filter(Boolean);
  if (left.length < 4) return false;
  for (let drop = 0; drop <= 3; drop += 1) {
    const head = left.slice(0, left.length - drop);
    if (head.length < 4) continue;
    if (head.every((word, index) => word === right[index]) && right.length > head.length) return true;
  }
  return false;
}

export function validateSpeak(blocks, lang) {
  const errors = [];
  const hinglish = /\b(hai|hain|mein|hum|yeh|isliye|kyunki|nahi|nahin|matlab|jaise|chahiye|dekho|yaad|samajh|karo|hota|hoti|hote|wala|wali)\b/i;
  for (const block of blocks) {
    if (block.type !== "speak") continue;
    const seen = new Set();
    block.lines.forEach((line, index) => {
      const say = (line.say || "").trim();
      const gloss = (line.gloss || "").trim();
      const label = `Speak it line ${index + 1}`;
      if (!say) errors.push(`${label} is empty`);
      if (seen.has(say)) errors.push(`${label} is repeated`);
      seen.add(say);
      if (glossCompletesSay(say, gloss)) errors.push(`${label} is cut off and repeated in the note beside it`);
      if (lang === "en" && (hinglish.test(say) || hinglish.test(gloss))) {
        errors.push(`${label} shows Hinglish in an English chapter`);
      }
    });
  }
  return errors;
}

export function summaryItems(blocks) {
  const start = blocks.findIndex(
    (block) => block.type === "heading" && block.level === 2 && block.text.trim().toLowerCase() === "summary",
  );
  if (start < 0) return null;
  const items = [];
  for (let i = start + 1; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (block.type === "heading" && block.level === 2) break;
    if (block.type === "ul") items.push(...block.items);
  }
  return items;
}

export function validateSummary(blocks) {
  const items = summaryItems(blocks);
  if (!items) return ["missing section \"## Summary\""];
  const errors = [];
  if (items.length !== 5) errors.push(`Summary needs 5 key points, found ${items.length}`);
  const seen = new Set();
  items.forEach((item, index) => {
    const body = item.replace(/\*\*[^*]+\*\*/g, "").replace(/\s+/g, " ").trim();
    if (body.length < 20) errors.push(`Summary point ${index + 1} is too short to be a real point`);
    const key = body.toLowerCase();
    if (seen.has(key)) errors.push(`Summary point ${index + 1} repeats an earlier point`);
    seen.add(key);
  });
  return errors;
}

export function hasRunnableCode(blocks) {
  let found = false;
  const walk = (list) => {
    list.forEach((block, index) => {
      if (block.type === "code" && !/\/\/\s*concept-model\b/.test(block.text)) {
        const lang = block.lang;
        if ((lang === "java" || lang === "junit" || lang === "js" || lang === "javascript" || lang === "ts") && /\brun\b/.test(block.meta || "")) {
          found = true;
        }
        if (/project:/.test(block.meta || "")) found = true;
        if (lang === "sql" && !/\billustrative\b/i.test(block.meta || "") && attachedOutput(list, index)) {
          found = true;
        }
      }
      if (block.type === "qa" && block.answer) walk(parseBlocks(block.answer));
      if (block.type === "answer" && block.text) walk(parseBlocks(block.text));
    });
  };
  walk(blocks || []);
  return found;
}

export function codeKindOf(data) {
  if (data && (data.code === "java" || data.code === "js" || data.code === "none")) return data.code;
  if (data && data.kind === "exercises") return "none";
  return "java";
}

export function validateConceptTemplate(file, blocks, lang) {
  const errors = [];
  const course = chapterKeyFromFile(file).split("/")[0] || "chapter";
  const h2 = blocks
    .filter((block) => block.type === "heading" && block.level === 2)
    .map((block) => block.text.trim().toLowerCase());
  const expect = [
    "why it matters",
    "definition",
    "how it works",
    "example",
    "common mistakes",
    "summary",
    "practice",
    "interview q&a",
  ];
  expect.forEach((title, index) => {
    if (h2[index] !== title) errors.push(`${course} concept heading ${index + 1} must be "## ${title}"`);
  });
  if (h2.length !== expect.length) errors.push(`${course} concept chapter must have exactly ${expect.length} level-2 headings`);

  const proseBlocks = blocks.filter((block) => block.type !== "code");
  const words = wordCount(plainText(proseBlocks, { skipCompanyHi: lang === "en" }));
  if (words < 450 || words > 2600) errors.push(`concept chapter is ${words} words; keep it between 450 and 2600`);
  if (!blocks.some((block) => block.type === "table")) {
    errors.push("concept chapter needs a comparison table");
  }

  const definition = sectionBlocks(blocks, "definition");
  const defWords = definition ? wordCount(plainText(definition)) : 0;
  if (defWords < 25 || defWords > 220) {
    errors.push(`Definition must stay on one concept (2 to 4 sentences, an analogy, a tiny example); found ${defWords} words`);
  }

  const why = sectionBlocks(blocks, "why it matters");
  if (!why || wordCount(plainText(why)) < 20) errors.push("Why it matters needs a short hook before the definition");

  const how = sectionBlocks(blocks, "how it works");
  if (!how || wordCount(plainText(how)) < 80) errors.push("How it works needs the reason and the internals");

  const example = sectionBlocks(blocks, "example");
  const exampleText = example ? plainText(example) : "";
  if (/\bbrute\b/i.test(exampleText) && /\bbetter\b/i.test(exampleText) && /\boptimal\b/i.test(exampleText)) {
    errors.push("concept chapters do not use a brute, better, and optimal walk");
  }

  const mistakes = sectionBlocks(blocks, "common mistakes");
  const mistakeCount = mistakes
    ? mistakes.filter((block) => block.type === "ul").reduce((sum, block) => sum + block.items.length, 0)
    : 0;
  if (mistakeCount < 3 || mistakeCount > 6) errors.push(`Common mistakes needs 3 to 6 points, found ${mistakeCount}`);

  const practice = sectionBlocks(blocks, "practice");
  const questions = practice
    ? practice.filter((block) => block.type === "ol").reduce((sum, block) => sum + block.items.length, 0)
    : 0;
  const answers = practice ? practice.filter((block) => block.type === "answer").length : 0;
  if (questions < 1 || questions > 2 || answers !== questions) {
    errors.push("Practice needs 1 or 2 numbered problems, each with an :::answer");
  }

  const qa = sectionBlocks(blocks, "interview q&a");
  const qaCount = qa ? qa.filter((block) => block.type === "qa").length : 0;
  if (qaCount < 3 || qaCount > 5) errors.push(`Interview Q&A needs 3 to 5 :::qa answers, found ${qaCount}`);

  if (blocks.some((block) => block.type === "company")) errors.push("concept chapters do not use company cards");

  return errors;
}

export function validateCourseTemplate(file, blocks) {
  const errors = [];
  const course = chapterKeyFromFile(file).split("/")[0] || "chapter";
  const h2 = blocks
    .filter((block) => block.type === "heading" && block.level === 2)
    .map((block) => block.text.trim().toLowerCase());
  const caseStudy = course === "system-design-cases";
  const expect = caseStudy
    ? [
        "why it matters",
        "requirements",
        "estimates",
        "high-level design",
        "deep dive",
        "trade-offs",
        "summary",
        "practice",
        "interview q&a",
        "problems",
      ]
    : [
        "why it matters",
        "definition",
        "example",
        "dry run",
        "common mistakes",
        "summary",
        "practice",
        "interview q&a",
        "problems",
      ];
  expect.forEach((title, index) => {
    if (h2[index] !== title) errors.push(`${course} heading ${index + 1} must be "## ${title}"`);
  });
  if (h2.length !== expect.length) errors.push(`${course} chapter must have exactly ${expect.length} level-2 headings`);

  const words = wordCount(plainText(blocks.filter((block) => block.type !== "code")));
  if (words < 1200 || words > 2400) errors.push(`${course} chapter is ${words} words; keep it between 1200 and 2400`);

  if (!caseStudy) {
    const example = sectionBlocks(blocks, "example");
    const exampleText = example ? plainText(example) : "";
    if (course === "dsa" && (!/\bbrute\b/i.test(exampleText) || !/\bbetter\b/i.test(exampleText) || !/\boptimal\b/i.test(exampleText))) {
      errors.push("Example must walk brute, then better, then optimal");
    }
    const dry = sectionBlocks(blocks, "dry run");
    if (!dry || wordCount(plainText(dry)) < 40) errors.push("Dry run must walk the sample in at least 40 words");
  } else if (blocks.some((block) => block.type === "code" && block.lang === "java")) {
    errors.push("a case study explains the design in prose and a diagram, not a toy Java loop");
  }

  const practice = sectionBlocks(blocks, "practice");
  const questions = practice
    ? practice.filter((block) => block.type === "ol").reduce((sum, block) => sum + block.items.length, 0)
    : 0;
  const answers = practice ? practice.filter((block) => block.type === "answer").length : 0;
  if (questions < 3 || questions > 5 || answers !== questions) {
    errors.push("Practice needs 3 to 5 numbered questions, each with an :::answer");
  }

  const slug = chapterKeyFromFile(file).split("/")[1] || "";
  const qa = sectionBlocks(blocks, "interview q&a");
  const qaCount = qa ? qa.filter((block) => block.type === "qa").length : 0;
  const capstone = slug === "interview-patterns" || slug === "junit-mockito" || slug === "service-calls" || slug === "redis" || slug === "virtual-threads-and-futures" || slug === "estimation" || slug === "file-storage" || slug === "vending-machine";
  if (capstone) {
    if (qaCount < 15 || qaCount > 20) errors.push(`${slug} needs 15 to 20 :::qa model answers, found ${qaCount}`);
  } else if (qaCount < 5 || qaCount > 8) {
    errors.push(`Interview Q&A needs 5 to 8 :::qa answers, found ${qaCount}`);
  }

  const problems = sectionBlocks(blocks, "problems");
  const problemText = problems
    ? problems
        .map((block) => block.text || (block.items || []).join("\n"))
        .join("\n")
    : "";
  if (course === "dsa") {
    const links = problemText.match(/https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/|https:\/\/www\.geeksforgeeks\.org\/problems\/[a-z0-9-]+\/\d+\/?/gi) || [];
    const tags = problemText.match(/\b(Easy|Medium|Hard)\b/g) || [];
    if (links.length < 5 || links.length > 8) errors.push(`Problems needs 5 to 8 LeetCode or GFG links, found ${links.length}`);
    if (tags.length < links.length) errors.push("every problem link needs an Easy, Medium, or Hard tag");
  } else if (course === "sql") {
    const links = problemText.match(/https:\/\/www\.postgresql\.org\/docs\/\S+|https:\/\/dev\.mysql\.com\/doc\/\S+|https:\/\/www\.sqlite\.org\/\S+/gi) || [];
    if (links.length < 5 || links.length > 8) errors.push(`Problems needs 5 to 8 Postgres, MySQL, or SQLite doc links, found ${links.length}`);
    const tables = blocks.filter((block) => block.type === "table").length;
    const queries = blocks.filter((block) => block.type === "code" && block.lang === "sql" && !/\billustrative\b/i.test(block.meta || "")).length;
    if (queries < 1) errors.push("a SQL chapter needs at least one query the build runs");
    if (tables < queries) errors.push("every SQL query needs an input table before it");
    if (!/\bMySQL\b/.test(problemText + plainText(blocks)) || !/\bPostgres\b/.test(plainText(blocks))) {
      errors.push("a SQL chapter must name MySQL and Postgres where their behavior differs");
    }
  } else if (course === "system-design" || course === "system-design-cases") {
    const links = problemText.match(/https:\/\/docs\.aws\.amazon\.com\/\S+|https:\/\/www\.postgresql\.org\/docs\/\S+|https:\/\/www\.rfc-editor\.org\/\S+|https:\/\/developer\.mozilla\.org\/\S+|https:\/\/redis\.io\/docs\/\S+/gi) || [];
    if (links.length < 5 || links.length > 8) errors.push(`Problems needs 5 to 8 AWS, Postgres, RFC, MDN, or Redis doc links, found ${links.length}`);
  } else if (course === "spring") {
    const links = problemText.match(/https:\/\/docs\.spring\.io\/\S+|https:\/\/spring\.io\/\S+|https:\/\/jakarta\.ee\/\S+|https:\/\/flywaydb\.org\/\S+/gi) || [];
    if (links.length < 5 || links.length > 8) errors.push(`Problems needs 5 to 8 Spring, Jakarta, or Flyway doc links, found ${links.length}`);
    errors.push(...projectFenceErrors(blocks));
  } else {
    const links = problemText.match(/https:\/\/docs\.oracle\.com\/\S+|https:\/\/www\.slf4j\.org\/\S+|https:\/\/junit\.org\/\S+|https:\/\/site\.mockito\.org\/\S+|https:\/\/maven\.apache\.org\/\S+|https:\/\/docs\.gradle\.org\/\S+/gi) || [];
    if (links.length < 5 || links.length > 8) errors.push(`Problems needs 5 to 8 official doc links, found ${links.length}`);
  }
  return errors;
}

export function projectFenceErrors(blocks) {
  const errors = [];
  let found = 0;
  for (const block of blocks) {
    if (block.type !== "code" || !/project:/.test(block.meta || "")) continue;
    const rel = (block.meta.match(/project:(\S+)/) || [])[1];
    if (!rel) {
      errors.push("a project fence needs project:path");
      continue;
    }
    const full = path.join(ROOT, "projects/food-order", rel);
    if (!fs.existsSync(full)) {
      errors.push(`missing food-order file ${rel}`);
      continue;
    }
    const disk = fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n").trim();
    const shown = block.text.replace(/\r\n/g, "\n").trim();
    if (disk !== shown) errors.push(`project fence does not match ${rel}`);
    found += 1;
  }
  if (found < 1) errors.push("a Spring chapter must show at least one file from the food-order project");
  return errors;
}

export function validateGuideTemplate(file, blocks, lang) {
  const errors = [];
  const h2 = blocks
    .filter((block) => block.type === "heading" && block.level === 2)
    .map((block) => block.text.trim().toLowerCase());
  const expect = [
    "why it matters",
    "features",
    "chapters",
    "architecture",
    "data and api",
    "milestones",
    "hints",
    "testing and deployment",
    "resume",
    "interview q&a",
    "pitfalls",
  ];
  expect.forEach((title, index) => {
    if (h2[index] !== title) errors.push(`guide heading ${index + 1} must be "## ${title}"`);
  });
  if (h2.length !== expect.length) errors.push(`a project guide must have exactly ${expect.length} level-2 headings`);
  const words = wordCount(plainText(blocks.filter((block) => block.type !== "code"), { skipCompanyHi: lang === "en" }));
  if (words < 1100 || words > 2800) errors.push(`project guide is ${words} words; keep it between 1100 and 2800`);
  if (!blocks.some((block) => block.type === "table")) errors.push("a project guide needs a comparison table");
  if (!blocks.some((block) => block.type === "diagram")) errors.push("a project guide needs an architecture diagram");
  const chapters = sectionBlocks(blocks, "chapters");
  const chapterText = chapters ? plainText(chapters) : "";
  const links = chapterText.match(/\]\(\.\.\/\.\.\//g) || [];
  if (links.length < 4) errors.push("Chapters needs at least 4 links to earlier courses");
  const milestones = sectionBlocks(blocks, "milestones");
  const mileText = milestones ? plainText(milestones) : "";
  const donePhrase = lang === "en" ? /done when/gi : /ho gaya jab/gi;
  const doneCount = (mileText.match(donePhrase) || []).length;
  if (doneCount < 3) errors.push("Milestones needs at least 3 done-when checks");
  const resume = sectionBlocks(blocks, "resume");
  const resumeText = resume ? plainText(resume) : "";
  if (!resumeText.includes("[")) errors.push("Resume bullets need a [placeholder] the learner fills in");
  if (/\b\d+(\.\d+)?\s*%|\bmillion users\b|\breduced latency by \d+/i.test(resumeText)) {
    errors.push("Resume bullets must not invent a metric");
  }
  const pitfalls = sectionBlocks(blocks, "pitfalls");
  const pitCount = pitfalls
    ? pitfalls.filter((block) => block.type === "ul").reduce((sum, block) => sum + block.items.length, 0)
    : 0;
  if (pitCount < 3 || pitCount > 6) errors.push(`Pitfalls needs 3 to 6 points, found ${pitCount}`);
  const qa = sectionBlocks(blocks, "interview q&a");
  const qaCount = qa ? qa.filter((block) => block.type === "qa").length : 0;
  if (qaCount < 3 || qaCount > 5) errors.push(`Interview Q&A needs 3 to 5 :::qa answers, found ${qaCount}`);
  return errors;
}

export function validateInterviewBlock(interview) {
  if (interview === undefined) return [];
  const errors = [];
  if (!interview || typeof interview !== "object" || Array.isArray(interview)) {
    return ["interview front matter must be a nested block with prompt, junior, senior"];
  }
  const bounds = { prompt: [40, 400], junior: [20, 400], senior: [40, 600] };
  for (const key of Object.keys(interview)) {
    if (!(key in bounds)) errors.push(`interview front matter has unknown field "${key}" (want prompt, junior, senior)`);
  }
  for (const [key, [min, max]] of Object.entries(bounds)) {
    const value = interview[key];
    if (typeof value !== "string" || !value.trim()) {
      errors.push(`interview.${key} is required (non-empty string)`);
    } else if (value.trim().length < min || value.trim().length > max) {
      errors.push(`interview.${key} must be ${min}-${max} characters, found ${value.trim().length}`);
    }
  }
  return errors;
}

export function validateChapter(file, blocks, codeKind, lang = "hi", template = "", frontmatter = {}) {
  const errors = [];
  const courseKey = chapterKeyFromFile(file);
  const usesConcept = template === "concept";
  const usesGuide = template === "guide";
  const usesCourseTemplate = !usesConcept && !usesGuide && (courseKey.startsWith("dsa/") || courseKey.startsWith("java-core/") || courseKey.startsWith("spring/") || courseKey.startsWith("sql/") || courseKey.startsWith("java-concurrency/") || courseKey.startsWith("system-design/") || courseKey.startsWith("system-design-cases/") || courseKey.startsWith("lld/"));
  if (usesGuide) {
    errors.push(...validateGuideTemplate(file, blocks, lang));
  } else if (usesConcept) {
    errors.push(...validateConceptTemplate(file, blocks, lang));
  } else if (usesCourseTemplate) {
    errors.push(...validateCourseTemplate(file, blocks));
  } else {
    const need = ["introduction", "practice questions", "assignment", "q&a"];
    for (const title of need) {
      if (!sectionBlocks(blocks, title)) errors.push(`missing section "## ${title.replace(/\b\w/g, (c) => c.toUpperCase())}"`);
    }
    const intro = sectionBlocks(blocks, "introduction");
    if (intro && plainText(intro).length < 280) errors.push("Introduction is too short");

    const numbered = [];
    let current = null;
    for (const block of blocks) {
      if (block.type === "heading" && block.level === 2) {
        current = { text: block.text.trim(), h3: 0 };
        if (/^\d+\.\s+/.test(current.text)) numbered.push(current);
      } else if (block.type === "heading" && block.level === 3 && current) {
        current.h3 += 1;
      }
    }
    if (numbered.length < 3) errors.push("need at least 3 numbered sections, like '## 1. Title'");
    for (const section of numbered) {
      if (section.h3 < 2) errors.push(`"${section.text}" needs at least 2 subsections (###)`);
    }

    const practice = sectionBlocks(blocks, "practice questions");
    if (practice) {
      const count = practice.filter((block) => block.type === "ol").reduce((sum, block) => sum + block.items.length, 0);
      if (count < 5) errors.push("Practice Questions needs at least 5 numbered questions");
    }
    const assignment = sectionBlocks(blocks, "assignment");
    if (assignment && plainText(assignment).length < 80) errors.push("Assignment is too short");
  }

  const qaBlocks = blocks.filter((block) => block.type === "qa");
  if (!usesConcept && !usesGuide && qaBlocks.length < 5) errors.push("need at least 5 :::qa interview answers");
  qaBlocks.forEach((block, index) => {
    if (!block.question) errors.push(`Q&A ${index + 1} has an empty question`);
    if (block.answer.length < 80) errors.push(`Q&A ${index + 1} answer is too short`);
  });

  const prose = plainText(blocks.filter((block) => block.type !== "code"), { skipCompanyHi: lang === "en" });
  if (!usesCourseTemplate && !usesGuide && wordCount(prose) < 450) errors.push(`chapter is too short (${wordCount(prose)} words, need 450)`);
  errors.push(...validateVisualPolicy(file, blocks, lang));
  errors.push(...validateSpeak(blocks, lang));
  if (!usesGuide) errors.push(...validateSummary(blocks));
  if (/order 12 (?:aur|and) amount 100|order id 12 hai aur amount 100|order id is 12 and the amount is 100/i.test(prose)) {
    errors.push("repeated formula: order 12 and amount 100");
  }
  if (/\bbaant hai\b|\bhle\b|\bja hain\b/i.test(prose)) {
    errors.push("Hinglish typo: use a real verb instead of baant hai, hle, or ja hain");
  }

  blocks.forEach((block, index) => {
    if (block.type !== "code" || block.lang !== "sql") return;
    if (/\billustrative\b/i.test(block.meta || "")) return;
    if (!attachedOutput(blocks, index)) {
      errors.push("a ```sql example needs an output fence, or mark the fence ```sql illustrative");
    }
  });

  const markers = prose.match(/\b(hai|hain|mein|hum|yeh|isliye|kyunki|nahi|nahin|matlab|jaise|chahiye|dekho|yaad|samajh|karo|hota|hoti|hote)\b/gi);
  if (lang === "en") {
    const english = prose.match(/\b(the|and|this|that|with|from|when|each|because|which|into|their)\b/gi);
    if (!english || english.length < 40) errors.push("English chapter does not read as full English");
    if (markers && markers.length > 8) errors.push("English chapter still has too much Hinglish");
  } else if (!markers || markers.length < 20) {
    errors.push("explanations should be simple Hinglish (not enough Hinglish markers)");
  }
  if (codeKind === "java") {
    const jobs = javaJobsFrom(blocks);
    if (jobs.length < 2) errors.push("need at least 2 ```java File.java examples");
    const runnable = jobs.filter((job) => job.run);
    if (runnable.length < 2) errors.push("need at least 2 runnable examples marked ```java File.java run");
    for (const job of jobs) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*\.java$/.test(job.filename || "")) {
        errors.push("every java fence needs a filename, like ```java Hello.java");
        continue;
      }
      if (!/\/\/|\/\*/.test(job.code)) errors.push(`${job.filename} needs a comment`);
      const typeName = publicTypeName(job.code);
      const base = job.filename.replace(/\.java$/, "");
      if (typeName !== base) errors.push(`${job.filename} must declare public class/interface/enum/record ${base}`);
      if (job.run && job.expected == null) errors.push(`${job.filename} is marked run but has no output fence after it`);
    }
  }
  if (codeKind === "js") {
    const jobs = jsJobsFrom(blocks);
    if (jobs.length < 2) errors.push("need at least 2 ```js or ```ts examples");
    const runnable = jobs.filter((job) => job.run);
    if (runnable.length < 2) errors.push("need at least 2 runnable examples marked ```js File.js run");
    for (const job of jobs) {
      if (!/^[A-Za-z_][A-Za-z0-9_-]*\.(js|mjs|ts)$/.test(job.filename || "")) {
        errors.push("every js/ts fence needs a filename, like ```js Order.js");
        continue;
      }
      if (!/\/\/|\/\*/.test(job.code)) errors.push(`${job.filename} needs a comment`);
      if (job.run && job.expected == null) errors.push(`${job.filename} is marked run but has no output fence after it`);
    }
  }
  errors.push(...validateInterviewBlock(frontmatter ? frontmatter.interview : undefined));
  errors.push(...tableShapeErrors(blocks));
  errors.push(...validateCodeRefs(blocks));
  for (const block of blocks) {
    if (block.type === "qa" && block.answer) errors.push(...validateCodeRefs(parseBlocks(block.answer)));
    if (block.type === "answer" && block.text) errors.push(...validateCodeRefs(parseBlocks(block.text)));
  }
  return errors;
}


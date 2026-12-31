// Extracts all :::check blocks from Java Core, DSA, and SQL chapters into
// a clean JSON question bank (tournament-bank.json) with chapter links and difficulty.
import fs from "node:fs";
import path from "node:path";
import { CONTENT, ROOT } from "./config.mjs";
import { parseBlocks, parseFrontMatter } from "./markdown.mjs";

const DIFF_BY_INDEX = (idx, total) => {
  const ratio = total > 1 ? idx / (total - 1) : 0;
  if (ratio < 0.34) return "EASY";
  if (ratio < 0.72) return "MEDIUM";
  return "HARD";
};

function stripMd(text) {
  return String(text || "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildTournamentBank(sections) {
  const targetSections = ["java-core", "dsa", "sql"];
  const bank = [];
  let seq = 1;

  for (const secId of targetSections) {
    const section = sections.find((s) => s.id === secId);
    if (!section) continue;
    const dir = path.join(CONTENT, "chapters", secId);
    if (!fs.existsSync(dir)) continue;

    section.chapters.forEach((spec, chapIdx) => {
      if (!spec.written) return;
      const difficulty = DIFF_BY_INDEX(chapIdx, section.chapters.length);
      const topic = secId === "java-core" ? "JAVA" : secId === "dsa" ? "DSA" : "SQL";
      const chapterLink = `course/${secId}/${spec.slug}/`;

      const hiFile = path.join(dir, spec.where ? path.basename(spec.where) : `${spec.slug}.md`);
      const actualHi = fs.existsSync(hiFile)
        ? hiFile
        : fs.readdirSync(dir)
            .filter((n) => n.endsWith(".md") && !n.endsWith(".en.md") && n.replace(/^\d+-/, "").replace(/\.md$/, "") === spec.slug)
            .map((n) => path.join(dir, n))[0];
      if (!actualHi || !fs.existsSync(actualHi)) return;
      const actualEn = actualHi.replace(/\.md$/, ".en.md");

      const hiBlocks = parseBlocks(parseFrontMatter(fs.readFileSync(actualHi, "utf8")).body).filter((b) => b.type === "check");
      const enBlocks = fs.existsSync(actualEn)
        ? parseBlocks(parseFrontMatter(fs.readFileSync(actualEn, "utf8")).body).filter((b) => b.type === "check")
        : [];

      hiBlocks.forEach((hiBlock, qIdx) => {
        const enBlock = enBlocks[qIdx] || hiBlock;
        const correctIndex = hiBlock.options.findIndex((o) => o.correct);
        if (correctIndex < 0) return;
        bank.push({
          id: `q-${seq++}`,
          topic,
          difficulty,
          chapterLink,
          chapterTitle: spec.enTitle || spec.title,
          questionHi: stripMd(hiBlock.question),
          questionEn: stripMd(enBlock.question),
          optionsHi: hiBlock.options.map((o) => stripMd(o.text)),
          optionsEn: enBlock.options.map((o) => stripMd(o.text)),
          correctIndex,
          whyHi: stripMd(hiBlock.why),
          whyEn: stripMd(enBlock.why),
        });
      });
    });
  }

  fs.writeFileSync(path.join(ROOT, "tournament-bank.json"), `${JSON.stringify(bank)}\n`);
  return bank;
}

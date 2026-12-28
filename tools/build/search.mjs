// Extracted mechanically from build.mjs — no behaviour change.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./config.mjs";
import { rel } from "./renderer.mjs";

export const SEARCH_STOP = new Set(["vs", "and", "the", "a", "an", "of", "or", "to", "in", "for"]);

export function searchTokens(query) {
  return query.toLowerCase().split(/[^a-z0-9+]+/).filter((word) => word && !SEARCH_STOP.has(word));
}

export function searchWords(text) {
  return String(text || "").toLowerCase().split(/[^a-z0-9+]+/).filter(Boolean);
}

export function searchHits(token, text) {
  return searchWords(text).some((word) => word.includes(token));
}

export function searchScore(item, tokens) {
  const title = item.titleEn || item.title || "";
  const headings = item.headingsEn || item.headings || "";
  const body = `${item.summaryEn || item.summary || ""}\n${item.textEn || item.text || ""}`;
  let matched = 0;
  let points = 0;
  for (const token of tokens) {
    if (searchHits(token, title)) {
      matched += 1;
      points += 100;
    } else if (searchHits(token, headings)) {
      matched += 1;
      points += 40;
    } else if (searchHits(token, body)) {
      matched += 1;
      points += 10;
    }
  }
  if (!matched) return -1;
  return matched * 1000 + points;
}

export function checkSearchRanking(items) {
  const expect = [
    ["primary key vs foreign", "keys-constraints"],
    ["gosling", "what-is-java"],
    ["binary sea", "binary-search"],
  ];
  const errors = [];
  for (const [query, slug] of expect) {
    const tokens = searchTokens(query);
    const ranked = items
      .map((item) => ({ item, score: searchScore(item, tokens) }))
      .filter((row) => row.score >= 0)
      .sort((a, b) => b.score - a.score || String(a.item.title).localeCompare(String(b.item.title)));
    const top = ranked[0];
    if (!top || !String(top.item.url || "").includes(slug)) {
      errors.push(`search ${JSON.stringify(query)} top is ${top ? top.item.url : "nothing"}, expected ${slug}`);
    }
  }
  return errors;
}

export function localLinkErrors() {
  const errors = [];
  const files = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      if (name === "node_modules" || name === "tools") continue;
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".html")) files.push(full);
    }
  };
  walk(ROOT);
  const attr = /(?:href|src)="([^"]*)"/g;
  for (const file of files) {
    const html = fs.readFileSync(file, "utf8");
    for (const match of html.matchAll(attr)) {
      const raw = match[1].trim();
      if (!raw || raw.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(raw)) continue;
      const pathOnly = raw.split("#")[0].split("?")[0];
      if (!pathOnly) continue;
      const target = path.normalize(path.resolve(path.dirname(file), pathOnly));
      const rel = path.relative(ROOT, target);
      if (rel.startsWith("..") || path.isAbsolute(rel)) continue;
      const asDir = pathOnly.endsWith("/") || (fs.existsSync(target) && fs.statSync(target).isDirectory());
      const check = asDir ? path.join(target, "index.html") : target;
      if (!fs.existsSync(check)) {
        errors.push(`${path.relative(ROOT, file)}: broken link ${raw}`);
      }
    }
  }
  return errors;
}

export function generatedVisualErrors() {
  const errors = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      if (name === "node_modules" || name === "tools" || name === "content" || name === "src") continue;
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".html")) {
        const html = fs.readFileSync(full, "utf8");
        const rel = path.relative(ROOT, full);
        if (/data-steps|node__orb|data-step="play"|class="diagram"/.test(html)) {
          errors.push(`${rel}: old circle step diagram is still on the page`);
        }
        const cards = html.match(/class="company"/g);
        if (cards && cards.length > 2) errors.push(`${rel}: ${cards.length} company cards, maximum is one per language`);
        const figs = html.match(/class="fig"/g);
        if (figs && figs.length > 6) errors.push(`${rel}: ${figs.length} diagrams, maximum is 3 per language`);
        if (rel.startsWith("course/") && rel.split("/").length === 4) {
          const kinds = new Set();
          if (/class="code/.test(html)) kinds.add("code");
          if (/class="fig"/.test(html)) kinds.add("diagram");
          if (/class="note /.test(html) || /class="note"/.test(html)) kinds.add("note");
          if (/<table\b/.test(html)) kinds.add("table");
          if (/class="company"/.test(html)) kinds.add("company");
          if (/data-steps|class="diagram"/.test(html)) kinds.add("step-player");
          if (kinds.size > 4) errors.push(`${rel}: ${kinds.size} block kinds (${[...kinds].join(", ")}), maximum is 4`);
        }
        if (rel.endsWith("course/sql/transactions-acid/index.html") && !/dirty read blocked/.test(html)) {
          errors.push(`${rel}: isolation diagram must say READ COMMITTED blocks a dirty read`);
        }
      }
    }
  };
  walk(ROOT);
  return errors;
}


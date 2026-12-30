#!/usr/bin/env node
// Create a new bilingual daily blog post pair (.md Hinglish + .en.md English).
// Usage:
//   node tools/new-post.mjs <slug> ["Post title"] [--date YYYY-MM-DD] [--tags java,spring] [--force]

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BLOG_DIR = path.join(ROOT, "content", "blog");

const args = process.argv.slice(2);
let date = new Date().toISOString().slice(0, 10);
let tags = ["java", "backend"];
let force = false;
const positional = [];

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === "--date" && args[i + 1]) {
    date = args[i + 1].trim();
    i += 1;
  } else if (arg === "--tags" && args[i + 1]) {
    tags = args[i + 1].split(",").map((t) => t.trim()).filter(Boolean);
    i += 1;
  } else if (arg === "--force") {
    force = true;
  } else if (arg === "--help" || arg === "-h") {
    console.log('Usage: node tools/new-post.mjs <slug> ["Title"] [--date YYYY-MM-DD] [--tags java,spring] [--force]');
    process.exit(0);
  } else if (!arg.startsWith("--")) {
    positional.push(arg);
  }
}

const rawSlug = (positional[0] || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
if (!rawSlug) {
  console.error('Error: missing slug.\nUsage: node tools/new-post.mjs <slug> ["Title"] [--date YYYY-MM-DD] [--tags java,spring]');
  process.exit(1);
}
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error(`Error: --date must be YYYY-MM-DD (got "${date}")`);
  process.exit(1);
}

const humanTitle = positional[1]
  ? positional[1].trim()
  : rawSlug.split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

const baseName = `${date}-${rawSlug}`;
const hiPath = path.join(BLOG_DIR, `${baseName}.md`);
const enPath = path.join(BLOG_DIR, `${baseName}.en.md`);

if (!force && (fs.existsSync(hiPath) || fs.existsSync(enPath))) {
  console.error(`Error: post already exists (${baseName}). Pass --force to overwrite.`);
  process.exit(1);
}

fs.mkdirSync(BLOG_DIR, { recursive: true });
const tagList = `[${tags.join(", ")}]`;

const hiTemplate = `---
title: "${humanTitle.replace(/"/g, '\\"')}"
date: ${date}
tags: ${tagList}
description: "Ek line mein aaj ka core backend lesson aur trade-off likho (max 160 chars)."
---

Aaj ka note [Java Core](../../course/java-core/) se juda hai. Yahan seedhi bhasha mein problem likho.

Andar kya hota hai aur galti kahan hoti hai, use ek chhote example se samjhao.

Rule yaad rakhne layak ek line mein khatam karo.
`;

const enTemplate = `---
title: "${humanTitle.replace(/"/g, '\\"')}"
date: ${date}
tags: ${tagList}
description: "One-line summary of today's core backend lesson and trade-off (max 160 chars)."
---

Today's note connects to [Java Core](../../course/java-core/). State the concrete problem in plain English.

Explain the mechanism and where the bug hides with one tight example.

Close with the single rule worth remembering in production.
`;

fs.writeFileSync(hiPath, hiTemplate, "utf8");
fs.writeFileSync(enPath, enTemplate, "utf8");

console.log(`Created:\n  - ${path.relative(ROOT, hiPath)}\n  - ${path.relative(ROOT, enPath)}\nNext: edit both files, then run: node build.mjs --no-java`);

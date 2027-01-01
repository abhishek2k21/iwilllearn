// Extracted mechanically from build.mjs — no behaviour change.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ANALYTICS_CONFIG, COMMUNITY_URL, CONTENT, JAVA_KEYWORDS, MONTHS, ROOT, SITE_URL, SRC } from "./config.mjs";
import { esc, parseBlocks, parseFrontMatter } from "./markdown.mjs";
import { resolveCodeRef } from "./code-ref.mjs";
import { VISUALS } from "./visuals.mjs";
import { CHAPTER_VISUALS_A } from "./chapter-visuals-a.mjs";
import { CHAPTER_VISUALS_B } from "./chapter-visuals-b.mjs";
import { CHAPTER_VISUALS_C } from "./chapter-visuals-c.mjs";
import { CHAPTER_VISUALS_D } from "./chapter-visuals-d.mjs";
import { CHAPTER_VISUALS_E } from "./chapter-visuals-e.mjs";
import { CHAPTER_VISUALS_F } from "./chapter-visuals-f.mjs";
export const CHAPTER_VISUALS = [...CHAPTER_VISUALS_A, ...CHAPTER_VISUALS_B, ...CHAPTER_VISUALS_C, ...CHAPTER_VISUALS_D, ...CHAPTER_VISUALS_E, ...CHAPTER_VISUALS_F];
import { GD_TOPICS } from "./gd-topics.mjs";

export function safeHref(href) {
  const value = href.trim();
  if (value.startsWith("#")) return true;
  if (/^(https?:|mailto:)/i.test(value)) return !/^javascript:/i.test(value);
  return !/^[a-z]+:/i.test(value);
}

export function renderInline(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "`") {
      const end = text.indexOf("`", i + 1);
      if (end !== -1) {
        out += `<code>${esc(text.slice(i + 1, end))}</code>`;
        i = end + 1;
        continue;
      }
    }
    if (text.startsWith("**", i)) {
      const end = text.indexOf("**", i + 2);
      if (end !== -1) {
        out += `<strong>${renderInline(text.slice(i + 2, end))}</strong>`;
        i = end + 2;
        continue;
      }
    }
    if (text[i] === "*" && text[i + 1] && text[i + 1] !== " " && text[i + 1] !== "*") {
      const end = text.indexOf("*", i + 1);
      if (end !== -1) {
        out += `<em>${renderInline(text.slice(i + 1, end))}</em>`;
        i = end + 1;
        continue;
      }
    }
    if (text[i] === "!" && text[i + 1] === "[") {
      const close = text.indexOf("]", i + 2);
      if (close !== -1 && text[close + 1] === "(") {
        const end = text.indexOf(")", close + 2);
        if (end !== -1) {
          const src = text.slice(close + 2, end).trim();
          const alt = text.slice(i + 2, close);
          if (safeHref(src)) {
            out += `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
            i = end + 1;
            continue;
          }
        }
      }
    }
    if (text[i] === "[") {
      const close = text.indexOf("]", i + 1);
      if (close !== -1 && text[close + 1] === "(") {
        const end = text.indexOf(")", close + 2);
        if (end !== -1) {
          const href = text.slice(close + 2, end).trim();
          if (safeHref(href)) {
            const external = /^https?:/i.test(href);
            const attrs = external ? ' rel="noopener noreferrer" target="_blank"' : "";
            out += `<a href="${esc(href)}"${attrs}>${renderInline(text.slice(i + 1, close))}</a>`;
            i = end + 1;
            continue;
          }
        }
      }
    }
    out += esc(text[i]);
    i += 1;
  }
  return out;
}

export function slugify(text) {
  const plain = text
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[*_]/g, "")
    .toLowerCase();
  const slug = plain
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return slug || "section";
}

export function assignIds(blocks, prefix = "") {
  const used = new Set();
  for (const block of blocks) {
    if (block.type !== "heading") continue;
    const base = slugify(block.text);
    let id = base;
    let n = 2;
    while (used.has(id)) {
      id = `${base}-${n}`;
      n += 1;
    }
    used.add(id);
    block.id = prefix ? `${prefix}-${id}` : id;
  }
}

export function buildToc(blocks) {
  const items = [];
  let current = null;
  for (const block of blocks) {
    if (block.type !== "heading" || block.level > 3) continue;
    if (block.level <= 2) {
      current = { id: block.id, text: block.text, children: [] };
      items.push(current);
    } else if (!current) {
      current = { id: block.id, text: block.text, children: [] };
      items.push(current);
    } else {
      current.children.push({ id: block.id, text: block.text });
    }
  }
  return items;
}

export function renderToc(items, lang = "hi") {
  if (!items.length) return "";
  const lis = items
    .map((item) => {
      const children = item.children.length
        ? `<ol>${item.children
            .map((child) => `<li><a href="#${child.id}">${renderInline(child.text)}</a></li>`)
            .join("")}</ol>`
        : "";
      return `<li><a href="#${item.id}">${renderInline(item.text)}</a>${children}</li>`;
    })
    .join("");
  const label = lang === "en" ? "Contents" : "Is page mein";
  return `<nav class="toc" aria-label="Table of contents"><p class="toc__label">${label}</p><ol>${lis}</ol></nav>`;
}

export function highlightJava(code) {
  let i = 0;
  let out = "";
  const n = code.length;
  while (i < n) {
    if (/\s/.test(code[i])) {
      let j = i + 1;
      while (j < n && /\s/.test(code[j])) j += 1;
      out += esc(code.slice(i, j));
      i = j;
      continue;
    }
    if (code.startsWith("//", i)) {
      const j = code.indexOf("\n", i);
      const end = j === -1 ? n : j;
      out += `<span class="tok-c">${esc(code.slice(i, end))}</span>`;
      i = end;
      continue;
    }
    if (code.startsWith("/*", i)) {
      const j = code.indexOf("*/", i + 2);
      const end = j === -1 ? n : j + 2;
      out += `<span class="tok-c">${esc(code.slice(i, end))}</span>`;
      i = end;
      continue;
    }
    if (code[i] === '"') {
      let end;
      if (code.startsWith('"""', i)) {
        const j = code.indexOf('"""', i + 3);
        end = j === -1 ? n : j + 3;
      } else {
        end = i + 1;
        while (end < n) {
          if (code[end] === "\\") {
            end += 2;
            continue;
          }
          if (code[end] === '"' || code[end] === "\n") {
            if (code[end] === '"') end += 1;
            break;
          }
          end += 1;
        }
      }
      out += `<span class="tok-s">${esc(code.slice(i, end))}</span>`;
      i = end;
      continue;
    }
    if (code[i] === "'") {
      let end = i + 1;
      while (end < n) {
        if (code[end] === "\\") {
          end += 2;
          continue;
        }
        if (code[end] === "'" || code[end] === "\n") {
          if (code[end] === "'") end += 1;
          break;
        }
        end += 1;
      }
      out += `<span class="tok-s">${esc(code.slice(i, end))}</span>`;
      i = end;
      continue;
    }
    if (/[A-Za-z_$]/.test(code[i]) || code[i] === "@") {
      const start = i;
      if (code[i] === "@") i += 1;
      while (i < n && /[\w$]/.test(code[i])) i += 1;
      const word = code.slice(start, i);
      const bare = word.startsWith("@") ? word.slice(1) : word;
      let cls = "";
      if (word.startsWith("@")) cls = "tok-a";
      else if (JAVA_KEYWORDS.has(bare)) cls = "tok-k";
      else if (bare === "true" || bare === "false" || bare === "null") cls = "tok-l";
      out += cls ? `<span class="${cls}">${esc(word)}</span>` : esc(word);
      continue;
    }
    if (/[0-9]/.test(code[i])) {
      let j = i + 1;
      while (j < n && /[0-9a-fA-FxX._]/.test(code[j])) j += 1;
      out += `<span class="tok-n">${esc(code.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    out += esc(code[i]);
    i += 1;
  }
  return out;
}

export function stdinFromMeta(meta) {
  const parts = String(meta || "").split(/\s+/).filter(Boolean);
  const raw = parts.find((part) => part.startsWith("stdin:"));
  if (!raw) return null;
  return raw.slice("stdin:".length).replaceAll("|", "\n");
}

export function argsFromMeta(meta) {
  const parts = String(meta || "").split(/\s+/).filter(Boolean);
  const raw = parts.find((part) => part.startsWith("args:"));
  if (!raw) return [];
  return raw.slice("args:".length).split("|").filter((part) => part.length > 0);
}

export function codeCaption(lang, meta) {
  const parts = meta.split(/\s+/).filter(Boolean);
  const filename = parts.find((part) => part !== "run" && !part.startsWith("stdin:") && !part.startsWith("args:")) || "";
  const labels = {
    java: "Java",
    junit: "Java",
    sql: "SQL",
    xml: "XML",
    gradle: "Gradle",
    bash: "Shell",
    sh: "Shell",
    js: "JavaScript",
    javascript: "JavaScript",
    ts: "TypeScript",
    tsx: "TSX (Next.js)",
    yaml: "YAML",
    yml: "YAML",
    json: "JSON",
    groovy: "Groovy",
    jenkins: "Jenkinsfile",
    dockerfile: "Dockerfile",
    output: "Output",
    text: "Text",
  };
  return {
    filename,
    run: parts.includes("run"),
    label: labels[lang] || (lang ? lang : "Code"),
  };
}

export function isRunnableJava(block) {
  if (block.lang !== "java") return false;
  if (!codeCaption(block.lang, block.meta).run) return false;
  if (/\/\/\s*concept-model\b/.test(block.text)) return false;
  if (!/\bstatic\s+void\s+main\b|\bvoid\s+main\s*\(/.test(block.text)) return false;
  if (/org\.springframework|org\.junit|org\.mockito|org\.slf4j|org\.hibernate|org\.testcontainers|org\.h2|jdbc:h2|jakarta\.(persistence|validation|servlet|transaction)|com\.nimbusds|com\.fasterxml\.jackson|io\.micrometer|io\.jsonwebtoken/.test(block.text)) {
    return false;
  }
  return true;
}

export function renderCode(block, lang = "hi", options = {}) {
  const { filename, label } = codeCaption(block.lang, block.meta);
  const highlighted = block.lang === "java" || block.lang === "junit"
    ? highlightJava(block.text)
    : esc(block.text);
  const klass = block.lang === "output" || block.lang === "text" ? "code code--out" : "code";
  // tsx fences are real Next.js code that CI never executes (no Next runtime
  // in the build), so they always carry the concept-model honesty chip.
  const concept = block.lang === "tsx"
    || ((block.lang === "java" || block.lang === "junit" || block.lang === "js" || block.lang === "javascript" || block.lang === "ts") && /\/\/\s*concept-model\b/.test(block.text));
  const conceptLabel = concept ? `<span class="code__concept">Concept model</span>` : "";
  const title = filename
    ? `<span>${esc(filename)}</span><span class="code__lang">${esc(label)}</span>${conceptLabel}`
    : `<span>${esc(label)}</span>${conceptLabel}`;
  const runnable = options.forceRunnable || isRunnableJava(block);
  if (!runnable) {
    return `<figure class="${klass}"><figcaption>${title}<button type="button" data-copy>Copy</button></figcaption><pre><code>${highlighted}</code></pre></figure>`;
  }
  const runLabel = lang === "en" ? "Run" : "Chalao";
  const editLabel = lang === "en" ? "Edit" : "Badlo";
  const stdin = stdinFromMeta(block.meta);
  const needsStdin = stdin !== null || /\bScanner\b/.test(block.text);
  const stdinRows = stdin ? Math.min(6, Math.max(2, stdin.split("\n").length)) : 2;
  const stdinHtml = needsStdin
    ? `<div class="code__stdin"><label class="code__stdin-label">Input (stdin)<textarea class="code__stdin-input" data-stdin rows="${stdinRows}" spellcheck="false" placeholder="${lang === "en" ? "Enter input lines..." : "Input lines likho..."}">${esc(stdin || "")}</textarea></label></div>`
    : "";
  const actions = `<div class="code__actions"><button type="button" class="code__btn code__run" data-run>${runLabel}</button><button type="button" class="code__btn code__edit" data-edit aria-pressed="false">${editLabel}</button><button type="button" data-copy>Copy</button></div>`;
  return `<figure class="${klass} code--runnable"><figcaption>${title}${actions}</figcaption><pre><code>${highlighted}</code></pre>${stdinHtml}<div class="code__result" data-run-output hidden aria-live="polite"></div></figure>`;
}

export function renderCodeRef(block) {
  const resolved = resolveCodeRef(block);
  if (resolved.error) throw new Error(resolved.error);
  const { label } = codeCaption(resolved.lang, "");
  const highlighted = resolved.lang === "java" ? highlightJava(resolved.text) : esc(resolved.text);
  const range = resolved.start === resolved.end ? `L${resolved.start}` : `L${resolved.start}–L${resolved.end}`;
  const title = `<a class="code__ref" href="${esc(resolved.url)}">${esc(block.path)}:${range}</a><span class="code__lang">${esc(label)}</span><span class="code__concept">Live code</span>`;
  return `<figure class="code code--ref"><figcaption>${title}<button type="button" data-copy>Copy</button></figcaption><pre><code>${highlighted}</code></pre></figure>`;
}

export function renderFix(block, lang = "hi") {
  const kicker = lang === "en" ? "Fix the broken code" : "Toota code theek karo";
  const expectedLabel = lang === "en" ? "Expected output" : "Sahi output";
  const hintLabel = lang === "en" ? "Show hint" : "Hint dikhao";
  const meta = block.stdin ? `run stdin:${block.stdin}` : "run";
  const codeHtml = renderCode({ type: "code", lang: "java", meta, text: block.code }, lang, { forceRunnable: true });
  return `<aside class="fix" data-fix data-expected="${esc(block.expected.trim())}" data-why="${esc(block.why)}"><p class="fix__kicker">${kicker}</p><p class="fix__task">${renderInline(block.task)}</p><div class="fix__expected"><span class="fix__expected-label">${expectedLabel}</span><code>${esc(block.expected)}</code></div><div class="fix__hint-wrap"><button type="button" class="fix__hint-btn" data-fix-hint aria-expanded="false">${hintLabel}</button><p class="fix__hint" data-fix-hint-body hidden>${renderInline(block.hint)}</p></div>${codeHtml}<div class="fix__verdict" data-fix-verdict hidden aria-live="polite"></div></aside>`;
}

export function renderCheck(block, lang = "hi") {
  const kicker = lang === "en" ? "Quick check" : "Turant check";
  const opts = block.options
    .map((opt) => `<button type="button" class="check__opt" data-check-opt${opt.correct ? ' data-correct="1"' : ""}>${renderInline(opt.text)}</button>`)
    .join("");
  return `<aside class="check" data-check><p class="check__kicker">${kicker}</p><p class="check__q">${renderInline(block.question)}</p><div class="check__opts">${opts}</div><p class="check__fb" data-check-fb hidden aria-live="polite"><strong class="check__verdict" data-check-verdict></strong> <span class="check__why">${renderInline(block.why)}</span></p></aside>`;
}

export function renderCompany(block) {
  const url = /^https:\/\/[^\s]+$/.test(block.url || "")
    ? `<p class="company__link"><a href="${esc(block.url)}">${esc(block.url)}</a></p>`
    : "";
  return `<aside class="company"><p class="company__kicker"><span class="lang-hi">Asli company ka example</span><span class="lang-en">Real company example</span></p><p class="company__name">${esc(block.name)}</p><p class="company__line lang-hi">${esc(block.hi)}</p><p class="company__line lang-en">${esc(block.en)}</p>${url}</aside>`;
}

export function renderSpeak(block) {
  const voice = block.voice || "en-US";
  const items = block.lines
    .map((row) => {
      const gloss = row.gloss ? `<span class="speak__gloss">${esc(row.gloss)}</span>` : "";
      return `<li><button type="button" class="speak__btn" data-speak data-voice="${esc(voice)}" data-text="${esc(row.say)}" aria-label="Play: ${esc(row.say)}"><span aria-hidden="true">🔊</span></button><span class="speak__say">${esc(row.say)}</span>${gloss}</li>`;
    })
    .join("");
  return `<div class="note speak" data-speak-box>
    <div class="speak__bar">
      <span class="speak__label"><span class="lang-hi">Suno</span><span class="lang-en">Listen</span></span>
      <button type="button" class="speak__rate" data-speak-rate="0.75" aria-pressed="false">0.75×</button>
      <button type="button" class="speak__rate" data-speak-rate="1" aria-pressed="true">1×</button>
      <span class="speak__note" data-speak-note hidden><span class="lang-hi">Is browser mein awaaz nahi hai. Line padh kar khud bolo.</span><span class="lang-en">This browser has no speech voice. Read the line and say it yourself.</span></span>
    </div>
    <ul class="speak__list">${items}</ul>
  </div>`;
}

export function diagramLines(label) {
  const text = String(label);
  if (text.length <= 22) return [text];
  const mid = Math.floor(text.length / 2);
  let cut = text.lastIndexOf(" ", mid + 8);
  if (cut < 6) cut = text.indexOf(" ", 6);
  if (cut <= 0) return [text];
  return [text.slice(0, cut), text.slice(cut + 1)];
}

export function diagramBoxWidth(label) {
  const longest = diagramLines(label).reduce((max, line) => Math.max(max, line.length), 0);
  return Math.min(188, Math.max(72, Math.round(longest * 7.2 + 22)));
}

export function renderDiagram(block) {
  const gapX = 36;
  const gapY = 48;
  const pad = 8;
  let rows = [];
  if (block.nodes.length) {
    const byId = new Map(block.nodes.map((node) => [node.id, node]));
    const depthOf = new Map();
    const depth = (id, guard = 0) => {
      if (depthOf.has(id)) return depthOf.get(id);
      if (guard > 24) return 0;
      const node = byId.get(id);
      const value = node && node.parent && byId.has(node.parent) ? depth(node.parent, guard + 1) + 1 : 0;
      depthOf.set(id, value);
      return value;
    };
    for (const node of block.nodes) depth(node.id);
    const maxDepth = Math.max(0, ...depthOf.values());
    rows = Array.from({ length: maxDepth + 1 }, (_, level) =>
      block.nodes.filter((node) => depthOf.get(node.id) === level).map((node) => ({ ...node })),
    );
  } else {
    rows = block.lanes.map((lane) => lane.map((label, index) => ({ id: "", label, parent: "", key: index })));
  }

  const boxH = 42;
  const rowWidths = rows.map((row) =>
    row.reduce((sum, node, index) => sum + diagramBoxWidth(node.label) + (index ? gapX : 0), 0),
  );
  const contentW = Math.max(160, ...rowWidths, 0);
  const contentH = rows.length * boxH + Math.max(0, rows.length - 1) * gapY;
  const placed = [];
  rows.forEach((row, rowIndex) => {
    const rowW = rowWidths[rowIndex] || 0;
    let x = (contentW - rowW) / 2;
    const y = rowIndex * (boxH + gapY);
    for (const node of row) {
      const w = diagramBoxWidth(node.label);
      placed.push({ ...node, x, y, w, h: boxH });
      if (node.id) node._box = placed[placed.length - 1];
      x += w + gapX;
    }
  });
  const byId = new Map();
  if (block.nodes.length) {
    let cursor = 0;
    for (const row of rows) {
      for (const node of row) {
        byId.set(node.id, placed[cursor]);
        cursor += 1;
      }
    }
  }

  const edges = block.nodes.length
    ? (block.links.length
      ? block.links
      : block.nodes.filter((node) => node.parent).map((node) => ({ from: node.parent, to: node.id, label: "" })))
    : [];

  const drawings = [];
  const arrow = (x1, y1, x2, y2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const head = 7;
    const hx = x2 - ux * head;
    const hy = y2 - uy * head;
    const px = -uy;
    const py = ux;
    drawings.push(`<line class="fig__edge" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" />`);
    drawings.push(`<polygon class="fig__head" points="${x2.toFixed(1)},${y2.toFixed(1)} ${(hx + px * 4).toFixed(1)},${(hy + py * 4).toFixed(1)} ${(hx - px * 4).toFixed(1)},${(hy - py * 4).toFixed(1)}" />`);
  };

  if (!block.nodes.length) {
    placed.forEach((box, index) => {
      const next = placed[index + 1];
      if (!next || next.y !== box.y) return;
      arrow(box.x + box.w + 2, box.y + box.h / 2, next.x - 2, next.y + next.h / 2);
    });
  } else {
    for (const edge of edges) {
      const from = byId.get(edge.from);
      const to = byId.get(edge.to);
      if (!from || !to) continue;
      const x1 = from.x + from.w / 2;
      const y1 = from.y + from.h;
      const x2 = to.x + to.w / 2;
      const y2 = to.y;
      arrow(x1, y1 + 2, x2, y2 - 2);
      if (edge.label) {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        drawings.push(`<text class="fig__note" x="${mx.toFixed(1)}" y="${(my - 4).toFixed(1)}" text-anchor="middle">${esc(edge.label)}</text>`);
      }
    }
  }

  for (const box of placed) {
    const lines = diagramLines(box.label);
    const text = lines
      .map((line, index) => {
        const dy = lines.length === 1 ? 0 : index === 0 ? -8 : 9;
        return `<tspan x="${(box.x + box.w / 2).toFixed(1)}" y="${(box.y + box.h / 2 + dy).toFixed(1)}">${esc(line)}</tspan>`;
      })
      .join("");
    drawings.push(`<rect class="fig__box" x="${box.x.toFixed(1)}" y="${box.y.toFixed(1)}" width="${box.w.toFixed(1)}" height="${box.h}" rx="8" />`);
    drawings.push(`<text class="fig__label" text-anchor="middle" dominant-baseline="middle">${text}</text>`);
  }

  const svgW = Math.ceil(contentW + pad * 2);
  const svgH = Math.ceil(contentH + pad * 2);
  const shifted = drawings.join("");
  return `<figure class="fig"><figcaption><strong>${esc(block.title)}</strong><span>${esc(block.caption)}</span></figcaption><svg class="fig__svg" viewBox="${-pad} ${-pad} ${svgW} ${svgH}" role="img" aria-label="${esc(block.title)}"><title>${esc(block.title)}</title>${shifted}</svg></figure>`;
}

export function renderBlocks(blocks, options = {}) {
  const lang = options.lang || "hi";
  let qa = options.qaStart || 1;
  let inSummary = false;
  const nextPointerHtml = () => {
    const next = options.nextChapter;
    if (!next) return "";
    const nTitle = lang === "en" ? (next.enTitle || next.title) : next.title;
    const nDesc = lang === "en" ? (next.enDescription || next.summaryEn || next.description || "") : (next.description || next.summary || "");
    const prefix = lang === "en" ? "Next chapter" : "Agla chapter";
    const dash = nDesc ? ` — ${esc(nDesc)}` : "";
    return `\n<p class="next-pointer">${prefix}: <a href="../${esc(next.slug)}/"><strong>${esc(nTitle)}</strong></a>${dash}</p>`;
  };
  const out = blocks
    .map((block) => {
      if (block.type === "heading") {
        const level = block.level === 1 ? 2 : Math.min(block.level, 4);
        const tag = `h${level}`;
        let before = "";
        if (level === 2 && inSummary) {
          before = nextPointerHtml();
          inSummary = false;
        }
        if (level === 2 && block.text.trim().toLowerCase() === "summary") {
          inSummary = true;
        }
        return `${before}<${tag} id="${block.id}"><a href="#${block.id}" tabindex="-1">${renderInline(block.text)}</a></${tag}>`;
      }
      if (block.type === "p") return `<p>${renderInline(block.text)}</p>`;
      if (block.type === "quote") {
        const paras = block.text.split(/\n\s*\n/).map((part) => `<p>${renderInline(part.replace(/\n/g, " "))}</p>`).join("");
        return `<blockquote class="note">${paras}</blockquote>`;
      }
      if (block.type === "ul") {
        return `<ul>${block.items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`;
      }
      if (block.type === "ol") {
        const start = block.start === 1 ? "" : ` start="${block.start}"`;
        return `<ol${start}>${block.items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ol>`;
      }
      if (block.type === "hr") return "<hr>";
      if (block.type === "code") return renderCode(block, lang);
      if (block.type === "code-ref") return renderCodeRef(block);
      if (block.type === "table") {
        const head = block.header
          .map((cell) =>
            cell.trim()
              ? `<th scope="col">${renderInline(cell)}</th>`
              : `<td aria-hidden="true"></td>`
          )
          .join("");
        const body = block.rows
          .map((row) => {
            const cells = row
              .map((cell, idx) =>
                idx === 0
                  ? `<th scope="row">${renderInline(cell)}</th>`
                  : `<td>${renderInline(cell)}</td>`
              )
              .join("");
            return `<tr>${cells}</tr>`;
          })
          .join("");
        return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
      }
      if (block.type === "answer") {
        const label = lang === "en" ? "Show answer" : "Jawab dikhao";
        const answerBlocks = parseBlocks(block.text);
        assignIds(answerBlocks);
        const answer = renderBlocks(answerBlocks, { lang });
        return `<details class="note answer"><summary>${label}</summary><div class="answer__body prose">${answer}</div></details>`;
      }
      if (block.type === "qa") {
        const id = `q${qa}`;
        qa += 1;
        const answerBlocks = parseBlocks(block.answer);
        assignIds(answerBlocks);
        for (const child of answerBlocks) {
          if (child.id) child.id = `${id}-${child.id}`;
        }
        const answer = renderBlocks(answerBlocks, { lang });
        return `<details class="note qa" id="${lang}-${id}"><summary>${renderInline(block.question)}</summary><div class="qa__a prose">${answer}</div></details>`;
      }
      if (block.type === "company") return renderCompany(block);
      if (block.type === "check") return renderCheck(block, lang);
      if (block.type === "fix") return renderFix(block, lang);
      if (block.type === "speak") return renderSpeak(block);
      if (block.type === "diagram") return renderDiagram(block);
      if (block.type === "steps") return "";
      return "";
    })
    .join("\n");
  return inSummary ? `${out}${nextPointerHtml()}` : out;
}

export function headingsOf(blocks) {
  if (!blocks) return "";
  return blocks.filter((block) => block.type === "heading").map((block) => block.text).join("\n");
}

export function plainText(blocks, options = {}) {
  const parts = [];
  for (const block of blocks) {
    if (block.type === "heading" || block.type === "p" || block.type === "quote") parts.push(block.text);
    else if (block.type === "ul" || block.type === "ol") parts.push(block.items.join(" "));
    else if (block.type === "qa") parts.push(`${block.question} ${block.answer}`);
    else if (block.type === "check") parts.push(`${block.question} ${block.options.map((o) => o.text).join(" ")} ${block.why}`);
    else if (block.type === "fix") parts.push(`${block.task} ${block.hint} ${block.why}`);
    else if (block.type === "answer") parts.push(block.text);
    else if (block.type === "steps") parts.push([block.title, block.subtitle, ...block.steps.map((step) => `${step.title} ${step.line}`)].join(" "));
    else if (block.type === "diagram") {
      const labels = [
        ...block.lanes.flat(),
        ...block.nodes.map((node) => node.label),
        ...block.links.map((link) => link.label),
      ];
      parts.push(`${block.title} ${block.caption} ${labels.join(" ")}`);
    }
    else if (block.type === "company") parts.push(options.skipCompanyHi ? `${block.name} ${block.en}` : `${block.name} ${block.hi} ${block.en}`);
    else if (block.type === "speak") parts.push(block.lines.map((row) => `${row.say} ${row.gloss}`).join(" "));
    else if (block.type === "table") parts.push([...block.header, ...block.rows.flat()].join(" "));
    else if (block.type === "code" && block.lang !== "java" && block.lang !== "junit") parts.push(block.text);
  }
  return parts.join("\n");
}

export function wordCount(text) {
  const words = text.trim().match(/\S+/g);
  return words ? words.length : 0;
}

export function formatDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

export function readingTime(words) {
  return Math.max(1, Math.round(words / 200));
}

export function rel(depth, urlPath) {
  const prefix = "../".repeat(depth);
  if (!urlPath) return prefix || "./";
  return `${prefix || "./"}${urlPath}`;
}

export function fileSlug(file) {
  return path.basename(file, ".md").replace(/^\d+-/, "");
}

export function loadChapter(section, spec) {
  const dir = path.join(CONTENT, "chapters", section.id);
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((name) => name.endsWith(".md") && !name.endsWith(".en.md"));
  const hits = [];
  for (const name of files) {
    const full = path.join(dir, name);
    let parsed;
    try {
      parsed = parseFrontMatter(fs.readFileSync(full, "utf8"));
    } catch (error) {
      throw new Error(`${path.relative(ROOT, full)}: ${error.message}`);
    }
    const fromName = fileSlug(name);
    const fromMatter = parsed.data.slug || fromName;
    if (fromMatter === spec.slug || fromName === spec.slug) {
      hits.push({ full, name, ...parsed, fromName });
    }
  }
  if (hits.length > 1) {
    throw new Error(`${section.id}/${spec.slug} matches more than one file`);
  }
  return hits[0] || null;
}

export function loadPosts() {
  const dir = path.join(CONTENT, "blog");
  if (!fs.existsSync(dir)) return [];
  const posts = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".md") || name.endsWith(".en.md") || name.toLowerCase() === "readme.md") continue;
    const full = path.join(dir, name);
    let parsed;
    try {
      parsed = parseFrontMatter(fs.readFileSync(full, "utf8"));
    } catch (error) {
      throw new Error(`${path.relative(ROOT, full)}: ${error.message}`);
    }
    const slug = name.replace(/\.md$/, "");
    const date = String(parsed.data.date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
      throw new Error(`${name}: date must be YYYY-MM-DD`);
    }
    const today = new Date().toISOString().slice(0, 10);
    if (date > today) throw new Error(`${name}: dated ${date}, which is after today (${today})`);
    if (!parsed.data.title) throw new Error(`${name}: title is required`);
    if (!parsed.data.description) throw new Error(`${name}: description is required`);
    const blocks = parseBlocks(parsed.body);
    assignIds(blocks);
    let enTitle = "";
    let enDescription = "";
    let enBlocks = null;
    let enWords = 0;
    const enFull = full.replace(/\.md$/, ".en.md");
    if (fs.existsSync(enFull)) {
      const enParsed = parseFrontMatter(fs.readFileSync(enFull, "utf8"));
      enBlocks = parseBlocks(enParsed.body);
      assignIds(enBlocks, "en");
      enTitle = String(enParsed.data.title || "");
      enDescription = String(enParsed.data.description || "");
      enWords = wordCount(plainText(enBlocks.filter((block) => block.type !== "code"), { skipCompanyHi: true }));
      const claim = /\bI ran\b|Maine [^\n.]{0,40}chala/i;
      if (claim.test(parsed.body) || claim.test(enParsed.body || "")) {
        throw new Error(`${name}: blog post claims the author ran something; describe the result without that claim`);
      }
    }
    posts.push({
      slug,
      date,
      title: String(parsed.data.title),
      description: String(parsed.data.description),
      enTitle,
      enDescription,
      tags: parsed.data.tags,
      blocks,
      enBlocks,
      words: wordCount(plainText(blocks.filter((block) => block.type !== "code"))),
      enWords,
      where: path.relative(ROOT, full),
    });
  }
  posts.sort((a, b) => (a.date === b.date ? b.slug.localeCompare(a.slug) : b.date.localeCompare(a.date)));
  return posts;
}

export function pager(prev, next) {
  const left = prev
    ? `<a class="pager__prev" href="${esc(prev.href)}"><span>${esc(prev.label)}</span><strong>${esc(prev.title)}</strong></a>`
    : "<span></span>";
  const right = next
    ? `<a class="pager__next" href="${esc(next.href)}"><span>${esc(next.label)}</span><strong>${esc(next.title)}</strong></a>`
    : "<span></span>";
  return `<nav class="pager" aria-label="Adjacent pages">${left}${right}</nav>`;
}

export function tagsHtml(tags, depth) {
  return tags
    .map((tag) => `<a class="tag" href="${esc(rel(depth, `search/?tag=${encodeURIComponent(tag)}`))}">${esc(tag)}</a>`)
    .join(" ");
}

export const ASSET_VERSION = (() => {
  const map = {};
  for (const file of ["site.css", "site.js"]) {
    const p = path.join(SRC, file);
    if (fs.existsSync(p)) {
      map[file] = crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex").slice(0, 8);
    }
  }
  return map;
})();

// Meta/OG descriptions are capped at a word boundary so search snippets
// are not cut mid-word; the on-page lede keeps the full text.
export function metaDescription(text, max = 160) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const boundary = cut.lastIndexOf(" ");
  return `${(boundary > 80 ? cut.slice(0, boundary) : cut).trimEnd()}…`;
}

export function socialTags({ title, description, path, ogType, noindex, breadcrumbs = [] }) {
  const url = `${SITE_URL}${path}`;
  const ogImage = `${SITE_URL}og-image.png`;
  const robots = noindex ? `\n  <meta name="robots" content="noindex, follow">` : "";
  // One URL serves both languages (JS toggle), so there are no alternate
  // URLs for hreflang; inLanguage/og:locale declare both honestly instead.
  const graph = [];
  if (ogType === "article") {
    graph.push({
      "@type": "Article",
      headline: title,
      description,
      url,
      mainEntityOfPage: url,
      inLanguage: ["hi-Latn", "en"],
      author: { "@type": "Person", name: "Abhishek Kumar" },
    });
  } else if (/^course\/[^/]+\/$/.test(path)) {
    graph.push({
      "@type": "Course",
      name: title,
      description,
      url,
      inLanguage: ["hi-Latn", "en"],
      provider: { "@type": "Person", name: "Abhishek Kumar" },
    });
  }
  if (breadcrumbs.length > 1) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbs.map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: `${SITE_URL}${crumb.path}`,
      })),
    });
  }
  const ldJson = graph.length
    ? `\n  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script>`
    : "";
  return `<link rel="canonical" href="${esc(url)}">
  <meta name="theme-color" content="#fafafa" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#09090b" media="(prefers-color-scheme: dark)">
  <meta property="og:locale" content="hi_IN">
  <meta property="og:locale:alternate" content="en_IN">
  <meta property="og:type" content="${esc(ogType)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(url)}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:site_name" content="Learn · Abhishek Kumar">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${ogImage}">${robots}${ldJson}${analyticsTags()}`;
}

export function layout({ title, description: rawDescription, titleEn, descriptionEn, depth, active, main, extraHead = "", reading = false, path = "", ogType = "website", noindex = false, breadcrumbs = [] }) {
  const enTitle = titleEn || title;
  const description = metaDescription(rawDescription);
  const enDescription = metaDescription(descriptionEn || rawDescription);
  const home = rel(depth, "");
  const portfolio = "../".repeat(depth + 1);
  const asset = (file) => `${"../".repeat(depth)}assets/${file}${ASSET_VERSION[file] ? `?v=${ASSET_VERSION[file]}` : ""}`;
  const nav = [
    ["home", "Home", ""],
    ["blog", "Blog", "blog/"],
    ["course", "Course", "course/"],
    ["visual", "Visual", "visual/"],
    ["tournament", "Tournament", "tournament/"],
    ["gd", "GD", "gd/"],
    ["labs", "Labs", "labs/"],
    ["cram", "Cram", "cram/"],
    ["search", "Search", "search/"],
  ];
  const topLinks = nav
    .map(([id, label, href]) => {
      const current = id === active ? ' aria-current="page"' : "";
      return `<a href="${esc(rel(depth, href))}"${current}>${label}</a>`;
    })
    .join("");
  const sideLinks = nav
    .map(([id, label, href]) => {
      const current = id === active ? ' aria-current="page"' : "";
      return `<li><a href="${esc(rel(depth, href))}"${current}>${label}</a></li>`;
    })
    .join("");
  return `<!doctype html>
<html lang="hi-Latn" data-title-hi="${esc(title)}" data-title-en="${esc(enTitle)}" data-desc-hi="${esc(description)}" data-desc-en="${esc(enDescription)}"${reading ? ' data-chapter="true"' : ""}${noindex ? ' data-noindex="true"' : ""}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script>
    (function () {
      var saved = null;
      try { saved = localStorage.getItem("learn-theme"); } catch (error) { saved = null; }
      if (saved === "dark") document.documentElement.setAttribute("data-theme", "dark");
      else if (saved !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        document.documentElement.setAttribute("data-theme", "dark");
      }
      var lang = null;
      try { lang = localStorage.getItem("learn-lang"); } catch (error) { lang = null; }
      var english = lang === "en";
      if (english) document.documentElement.setAttribute("data-lang", "en");
      document.documentElement.lang = english ? "en" : "hi-Latn";
      if (document.documentElement.getAttribute("data-chapter") === "true") {
        var side = null;
        try { side = localStorage.getItem("learn-sidebar"); } catch (error) { side = null; }
        if (side === "hidden") document.documentElement.classList.add("sidebar-hidden");
      }
    })();
  </script>
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  ${socialTags({ title, description, path, ogType, noindex, breadcrumbs })}
  <script>
    (function () {
      var english = document.documentElement.getAttribute("data-lang") === "en";
      var title = document.documentElement.getAttribute(english ? "data-title-en" : "data-title-hi");
      if (title) document.title = title;
      var desc = document.querySelector('meta[name="description"]');
      var descText = document.documentElement.getAttribute(english ? "data-desc-en" : "data-desc-hi");
      if (desc && descText) desc.setAttribute("content", descText);
      function setMeta(selector, value) {
        var node = document.querySelector(selector);
        if (node && value) node.setAttribute("content", value);
      }
      setMeta('meta[property="og:title"]', title);
      setMeta('meta[property="og:description"]', descText);
      setMeta('meta[name="twitter:title"]', title);
      setMeta('meta[name="twitter:description"]', descText);
    })();
  </script>
  <link rel="icon" href="${esc(asset("favicon.svg"))}" type="image/svg+xml">
  <link rel="preload" href="${esc(asset("fonts/plus-jakarta-sans-latin-400.woff2"))}" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${esc(asset("fonts/plus-jakarta-sans-latin-700.woff2"))}" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${esc(asset("site.css"))}">
  ${extraHead}
</head>
<body>
  <a class="skip" href="#main"><span class="lang-hi">Seedha content pe</span><span class="lang-en">Skip to content</span></a>
  <div class="backdrop" data-backdrop hidden></div>
  <header class="top">
    <div class="top__inner">
      <a class="brand" href="${esc(home)}">
        <span class="brand__mark">AK</span>
        <span>
          <span class="brand__name">Learn</span>
          <span class="brand__sub">Abhishek Kumar</span>
        </span>
      </a>
      <nav class="topnav" aria-label="Learn">${topLinks}</nav>
      <div class="top__tools">
        <form class="header-search" data-header-search data-index="${esc(rel(depth, "search-index.json"))}" data-root="${esc(rel(depth, ""))}" role="search">
          <button type="button" class="header-search__toggle" data-header-search-toggle aria-expanded="false" aria-label="Open search"><span aria-hidden="true">🔍</span></button>
          <span class="header-search__field">
            <input type="search" data-header-q aria-label="Search notes" placeholder="Search" autocomplete="off" aria-expanded="false" aria-controls="header-results">
            <button type="button" class="header-search__clear" data-header-clear aria-label="Clear search" hidden>×</button>
          </span>
          <div class="header-results" id="header-results" data-header-results role="region" aria-label="Search results" aria-live="polite" hidden></div>
        </form>
        <a class="tool portfolio-link" href="${esc(portfolio)}">Portfolio</a>
        <div class="lang-switch" role="group" aria-label="Language">
          <button type="button" data-lang-set="hi" aria-pressed="true">Hinglish</button>
          <button type="button" data-lang-set="en" aria-pressed="false">English</button>
        </div>
        <button class="tool" type="button" data-theme-toggle data-hi-off="Andhera" data-en-off="Dark mode" data-hi-on="Roshni" data-en-on="Light mode" aria-label="Switch to dark mode">Dark mode</button>
        <button class="menu-btn" type="button" data-nav-toggle aria-expanded="false" aria-controls="sidebar"><span class="lang-hi">Menu</span><span class="lang-en">Menu</span></button>
      </div>
    </div>
  </header>
  <div class="shell${active === "home" || active === "visual" || active === "tournament" || active === "gd" || active === "labs" || active === "cram" || active === "blog" ? " shell--home" : ""}">
    <aside class="sidebar" id="sidebar" aria-label="Course navigation">
      <p class="side-label">Site</p>
      <ul class="side-links">${sideLinks}</ul>
      @@SIDEBAR@@
    </aside>
    <main id="main" tabindex="-1">
      <noscript><p class="note">JavaScript off hai — Hinglish notes poori tarah padhe ja sakte hain; search, quiz aur language toggle ke liye JS chalu karein.</p></noscript>
      ${main}
    </main>
  </div>
  <footer class="foot">
    <div class="foot__inner">
      <div>
        <p>Abhishek Kumar · Learn</p>
        <p><span class="lang-hi">Roz ka blog aur Java backend notes simple Hinglish mein.</span><span class="lang-en">Daily blog and Java backend notes in plain English.</span></p>
      </div>
      <p><a href="${esc(portfolio)}">Portfolio</a> · <a href="${esc(rel(depth, "blog/feed.xml"))}">RSS</a></p>
    </div>
  </footer>
  <script src="${esc(asset("site.js"))}" defer></script>
</body>
</html>
`.replace("@@SIDEBAR@@", "<!--sidebar-->");
}

export function withSidebar(html, sidebar) {
  return html.replace("<!--sidebar-->", sidebar);
}

export function writePage(relPath, html) {
  const full = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, html.endsWith("\n") ? html : `${html}\n`);
}

export function sitemapPaths(sections, posts) {
  const paths = ["", "course/", "blog/", "cram/", "labs/", "visual/", "tournament/", "gd/"];
  for (const v of VISUALS) paths.push(`visual/${v.slug}/`);
  for (const post of posts) paths.push(`blog/${post.slug}/`);
  for (const section of sections) {
    if (courseStatus(section) === "soon") continue;
    paths.push(`course/${section.id}/`);
    for (const chapter of section.chapters) {
      if (!chapterIsReady(chapter)) continue;
      paths.push(`course/${section.id}/${chapter.slug}/`);
    }
  }
  return [...new Set(paths)].sort((a, b) => a.localeCompare(b));
}

export function renderSitemap(paths) {
  const urls = paths
    .map((item) => `  <url><loc>${SITE_URL}${item}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function missingSitemapFiles(paths) {
  const missing = [];
  for (const item of paths) {
    const file = path.join(ROOT, item, "index.html");
    if (!fs.existsSync(file)) missing.push(item || "/");
  }
  return missing;
}

export function expectedNoindexFiles(sections) {
  // Utility pages stay out of the index on purpose: the search shell is
  // thin/JS-driven and 404.html must never be indexed.
  const set = new Set(["search/index.html", "404.html"]);
  for (const section of sections) {
    const soon = courseStatus(section) === "soon";
    if (soon) set.add(`course/${section.id}/index.html`);
    for (const chapter of section.chapters) {
      if (!chapter.written) continue;
      if (soon || !chapterIsReady(chapter)) set.add(`course/${section.id}/${chapter.slug}/index.html`);
    }
  }
  return set;
}

export function walkHtml(dir, files = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === "node_modules" || name === "content" || name === "src" || name === "tools" || name === "projects" || name === "syllabus" || name === "audits") continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walkHtml(full, files);
    else if (name.endsWith(".html")) files.push(full);
  }
  return files;
}

export function seoReport(sections, publicPaths) {
  const errors = [];
  const noindex = expectedNoindexFiles(sections);
  const htmlFiles = walkHtml(ROOT);
  const seen = new Set();
  const seenTitles = new Map();
  const seenDescriptions = new Map();
  for (const full of htmlFiles) {
    const rel = path.relative(ROOT, full).split(path.sep).join("/");
    seen.add(rel);
    const html = fs.readFileSync(full, "utf8");
    const canonical = (html.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];
    const ogUrl = (html.match(/<meta property="og:url" content="([^"]+)">/) || [])[1];
    const expected = rel === "index.html" ? SITE_URL : `${SITE_URL}${rel.replace(/index\.html$/, "")}`;
    if (!canonical) errors.push(`${rel}: missing canonical`);
    else if (canonical !== expected) errors.push(`${rel}: canonical is ${canonical}, expected ${expected}`);
    if (!/<meta property="og:title" content="[^"]+">/.test(html)) errors.push(`${rel}: missing og:title`);
    if (!/<meta property="og:description" content="[^"]+">/.test(html)) errors.push(`${rel}: missing og:description`);
    if (!ogUrl) errors.push(`${rel}: missing og:url`);
    else if (ogUrl !== expected) errors.push(`${rel}: og:url is ${ogUrl}, expected ${expected}`);
    const hasNoindex = /<meta name="robots" content="noindex, follow">/.test(html);
    if (noindex.has(rel) && !hasNoindex) errors.push(`${rel}: Coming soon page is missing noindex`);
    if (!noindex.has(rel) && hasNoindex) errors.push(`${rel}: open page has noindex`);
    const pageTitle = (html.match(/<title>([^<]+)<\/title>/) || [])[1];
    const pageDesc = ((html.match(/<meta name="description" content="([^"]*)">/) || [])[1] || "")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&") || undefined;
    if (!pageTitle) errors.push(`${rel}: missing title`);
    else if (seenTitles.has(pageTitle)) errors.push(`${rel}: duplicate title with ${seenTitles.get(pageTitle)}`);
    else seenTitles.set(pageTitle, rel);
    if (!pageDesc) errors.push(`${rel}: missing meta description`);
    else {
      if (pageDesc.length > 160) errors.push(`${rel}: meta description is ${pageDesc.length} chars (max 160)`);
      if (seenDescriptions.has(pageDesc)) errors.push(`${rel}: duplicate meta description with ${seenDescriptions.get(pageDesc)}`);
      else seenDescriptions.set(pageDesc, rel);
    }
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { JSON.parse(match[1]); } catch { errors.push(`${rel}: invalid JSON-LD`); }
    }
  }
  for (const rel of noindex) {
    if (!seen.has(rel)) errors.push(`${rel}: Coming soon page was not generated`);
  }
  for (const item of publicPaths) {
    const rel = `${item}index.html`;
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const html = fs.readFileSync(full, "utf8");
    if (/<meta name="robots" content="noindex/.test(html)) errors.push(`sitemap URL ${item} has noindex`);
  }
  return { errors, htmlCount: htmlFiles.length, noindexCount: noindex.size };
}

export const TRACK_SHORT = {
  sde: "SDE",
  sdet: "SDET",
  frontend: "Frontend",
  devops: "DevOps",
  career: "Career",
};

export function trackLabel(track) {
  return TRACK_SHORT[track.id] || track.title;
}

export function courseStatus(section) {
  if (section.status === "featured" || section.status === "secondary" || section.status === "soon") return section.status;
  return "soon";
}

export function chapterIsReady(chapter) {
  return chapter.status === "ready" && chapter.written;
}

export function trackNav(sections, depth) {
  const items = groupByTrack(sections)
    .map((track) => `<li><a href="${esc(`${rel(depth, "")}#track-${track.id}`)}">${esc(trackLabel(track))}</a></li>`)
    .join("");
  return `<p class="side-label">${bi("Path", "Tracks")}</p><ul class="chapter-nav">${items}</ul>`;
}

export function oneTrackSidebar(sections, depth, trackId, currentSectionId, currentSlug) {
  const track = groupByTrack(sections).find((item) => item.id === trackId);
  if (!track) return trackNav(sections, depth);
  const courses = track.sections
    .map((section) => {
      const open = section.id === currentSectionId;
      const courseCurrent = open && !currentSlug ? ' aria-current="page"' : "";
      if (courseStatus(section) === "soon") {
        return `<li><span class="soon"><span class="nav-title">${esc(section.title)}</span><span class="badge">${bi("Abhi nahi", "Coming soon")}</span></span></li>`;
      }
      const sideProg = open ? compactProgressBar(section) : "";
      const chapters = open
        ? `${sideProg}<ol class="chapter-nav">${section.chapters
            .map((chapter, index) => {
              const num = String(index + 1).padStart(2, "0");
              const label = `<span class="nav-title">${bi(chapter.title, chapter.enTitle || chapter.title)}</span>`;
              if (!chapter.written) return `<li><span class="soon"><span class="num">${num}</span>${label}<span class="badge">${bi("Abhi nahi", "Coming soon")}</span></span></li>`;
              const here = currentSlug === chapter.slug ? ' aria-current="page"' : "";
              const mark = ` data-chapter-link="${esc(`${section.id}/${chapter.slug}`)}"`;
              const tick = `<span class="tick" aria-hidden="true"></span>`;
              return `<li><a href="${esc(rel(depth, chapter.url))}"${here}${mark}><span class="num">${num}</span>${label}${tick}</a></li>`;
            })
            .join("")}</ol>`
        : "";
      return `<li><a href="${esc(rel(depth, `course/${section.id}/`))}"${courseCurrent}>${esc(section.title)}</a>${chapters}</li>`;
    })
    .join("");
  return `<p class="side-label">${esc(trackLabel(track))}</p><ol class="chapter-nav">${courses}</ol>`;
}

export function bi(hi, en) {
  return `<span class="lang-hi">${esc(hi)}</span><span class="lang-en">${esc(en || hi)}</span>`;
}

export function chapterSidebar(sections, depth, current) {
  const blocks = sections
    .map((section) => {
      const items = section.chapters
        .map((chapter, index) => {
          const num = String(index + 1).padStart(2, "0");
          const here = current && current.section === section.id && current.slug === chapter.slug;
          const label = `<span class="nav-title">${bi(chapter.title, chapter.enTitle || chapter.title)}</span>`;
          if (!chapter.written) {
            return `<li><span class="soon"><span class="num">${num}</span>${label}<span class="badge">${bi("Abhi nahi", "Coming soon")}</span></span></li>`;
          }
          const currentAttr = here ? ' aria-current="page"' : "";
          const mark = ` data-chapter-link="${esc(`${section.id}/${chapter.slug}`)}"`;
          const tick = `<span class="tick" aria-hidden="true"></span>`;
          return `<li><a href="${esc(rel(depth, chapter.url))}"${currentAttr}${mark}><span class="num">${num}</span>${label}${tick}</a></li>`;
        })
        .join("");
      return `<p class="side-label">${esc(section.title)}</p><ol class="chapter-nav">${items}</ol>`;
    })
    .join("");
  return blocks;
}

export function writtenPath(section, hrefFor) {
  return section.chapters.filter((chapter) => chapter.written).map((chapter) => ({
    id: `${section.id}/${chapter.slug}`,
    href: hrefFor(chapter),
    title: chapter.title,
    titleEn: chapter.enTitle || chapter.title,
  }));
}

export function progressBarMarkup(ids, total) {
  return `<span class="course-prog"><span class="progress-row" data-course-progress data-chapters="${esc(ids)}"><span class="progress-count">${bi(`0 / ${total} ho gaye`, `0 / ${total} done`)}</span><strong class="progress-pct" data-course-pct>0%</strong></span><span class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="0" aria-label="Chapters you marked done"><span class="meter__fill" data-course-meter style="width:0%"></span></span></span>`;
}

export function compactProgressBar(section) {
  const written = section.chapters.filter((chapter) => chapter.written);
  if (!written.length) return "";
  const ids = written.map((chapter) => `${section.id}/${chapter.slug}`).join(",");
  return progressBarMarkup(ids, written.length);
}

export function progressWidgets(section, hrefFor) {
  const path = writtenPath(section, hrefFor);
  if (!path.length) return "";
  const ids = path.map((item) => item.id).join(",");
  return `${progressBarMarkup(ids, path.length)}<p class="continue-row"><a class="btn btn--ghost" data-continue-course="${esc(section.id)}" href="${esc(path[0].href)}">${bi("Aage", "Continue")}</a></p><script type="application/json" data-course-path="${esc(section.id)}">${JSON.stringify(path)}</script>`;
}

export function analyticsTags() {
  const parts = [];
  if (ANALYTICS_CONFIG.goatCounterUrl) {
    parts.push(`<script data-goatcounter="${esc(ANALYTICS_CONFIG.goatCounterUrl)}" async src="https://gc.zgo.at/count.js"></script>`);
  }
  if (ANALYTICS_CONFIG.plausibleDomain) {
    parts.push(`<script defer data-domain="${esc(ANALYTICS_CONFIG.plausibleDomain)}" src="https://plausible.io/js/script.js"></script>`);
  }
  if (ANALYTICS_CONFIG.cfBeaconToken) {
    parts.push(`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${esc(JSON.stringify({ token: ANALYTICS_CONFIG.cfBeaconToken }))}'></script>`);
  }
  if (ANALYTICS_CONFIG.gaMeasurementId) {
    const id = esc(ANALYTICS_CONFIG.gaMeasurementId);
    parts.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","${id}",{anonymize_ip:true});</script>`);
  }
  return parts.length ? `\n  ${parts.join("\n  ")}` : "";
}

export function doubtIssueUrl({ pagePath = "", titleHint = "" } = {}) {
  const pageUrl = `${SITE_URL}${pagePath}`;
  const issueTitle = titleHint ? `Doubt: ${titleHint}` : "Doubt: ";
  const issueBody = `Chapter link: ${pageUrl}\n\nMy doubt:\n\n\nWhat I tried:\n\n`;
  return `${COMMUNITY_URL}/new?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`;
}

export function captureBanner(compact = false, context = {}) {
  const issueHref = doubtIssueUrl(context);
  return `<aside class="capture-box${compact ? " capture-box--compact" : ""}" data-capture-box>
      <div class="capture-box__copy">
        <p class="kicker"><span class="lang-hi">Doubts &amp; Discussion</span><span class="lang-en">Doubts &amp; Discussion</span></p>
        <h3><span class="lang-hi">Kahin atak gaye? Seedha doubt poochho</span><span class="lang-en">Stuck on a concept or code snippet? Ask a doubt</span></h3>
        <p class="muted"><span class="lang-hi">Prefilled form khulega jisme chapter link, tumhara doubt, aur tumne kya try kiya pehle se tayyar milega.</span><span class="lang-en">Opens a prefilled form with the page link, your doubt, and what you tried.</span></p>
      </div>
      <div class="capture-box__actions">
        <a class="btn" data-doubt-link href="${esc(issueHref)}" target="_blank" rel="noopener"><span class="lang-hi">Doubt poochho</span><span class="lang-en">Ask a doubt</span></a>
        <p class="capture-box__note muted"><span class="lang-hi">GitHub issue form khulega — GitHub login zaroori hai.</span><span class="lang-en">Opens GitHub issue form — GitHub login needed.</span></p>
      </div>
    </aside>`;
}

export function goalPickerBlock() {
  return `<section class="goal-picker" data-goal-picker aria-label="Goal picker">
      <div class="goal-picker__head">
        <h2><span class="lang-hi">Apna goal chuno</span><span class="lang-en">Pick your goal</span></h2>
        <button type="button" class="goal-reset" data-goal-set="all" aria-pressed="true"><span class="lang-hi">Sab dikhao</span><span class="lang-en">Show all</span></button>
      </div>
      <div class="goal-pills" role="group" aria-label="Learning tracks">
        <button type="button" class="goal-pill" data-goal-set="sde" data-goal-href="course/java-core/" data-hi="Java Core → DSA → SQL → Spring Boot → System Design" data-en="Java Core → DSA → SQL → Spring Boot → System Design" aria-pressed="false"><span class="lang-hi">Java Backend / SDE</span><span class="lang-en">Java Backend / SDE</span></button>
        <button type="button" class="goal-pill" data-goal-set="sdet" data-goal-href="course/testing-basics/" data-hi="Testing Basics → UI Automation → API → Test Frameworks → Desk Suite" data-en="Testing Basics → UI Automation → API → Test Frameworks → Desk Suite" aria-pressed="false"><span class="lang-hi">SDET / QA Automation</span><span class="lang-en">SDET / QA Automation</span></button>
        <button type="button" class="goal-pill" data-goal-set="devops" data-goal-href="course/git-devops/" data-hi="Git & Linux → Docker → Kubernetes → CI/CD → AWS" data-en="Git & Linux → Docker → Kubernetes → CI/CD → AWS" aria-pressed="false"><span class="lang-hi">DevOps & Cloud</span><span class="lang-en">DevOps & Cloud</span></button>
        <button type="button" class="goal-pill" data-goal-set="career" data-goal-href="course/agile/" data-hi="Agile → CS Fundamentals → DSA → System Design Cases" data-en="Agile → CS Fundamentals → DSA → System Design Cases" aria-pressed="false"><span class="lang-hi">Placement & Agile</span><span class="lang-en">Placement & Agile</span></button>
      </div>
      <div class="goal-picker__foot" data-goal-foot hidden>
        <p class="muted" data-goal-summary></p>
        <a class="btn" data-goal-start href="course/java-core/"><span class="lang-hi">Is path se shuru karo</span><span class="lang-en">Start this path</span></a>
      </div>
    </section>`;
}

export function courseListItem(section, index) {
  const num = `<span class="num">${index + 1}</span>`;
  const name = esc(section.title);
  if (courseStatus(section) === "soon") {
    return `<li><span class="soon-course">${num}${name}<span class="badge">${bi("Abhi nahi", "Coming soon")}</span></span></li>`;
  }
  const note = courseStatus(section) === "featured"
    ? `<span class="badge badge--ready">${bi("Shuru yahin se", "Start here")}</span>`
    : `<span class="badge">${bi("Khola hai", "Also open")}</span>`;
  const progress = progressWidgets(section, (chapter) => `course/${section.id}/${chapter.slug}/`);
  return `<li class="home-course" data-glow data-course-id="${esc(section.id)}" data-track="${esc(section.track || "sde")}"><a href="course/${esc(section.id)}/">${num}<span class="home-course__title">${name}</span>${note}</a>${progress}</li>`;
}

export function renderHome(sections, posts, stats = {}) {
  const totalChapters = stats.chapters ?? sections.reduce((sum, section) => sum + section.chapters.length, 0);
  const totalCodeFiles = stats.codeFiles ?? 0;
  const totalCourses = stats.courses ?? sections.length;
  const tracks = groupByTrack(sections);
  const featured = sections.find((section) => courseStatus(section) === "featured");
  const firstChapter = featured && featured.chapters.find((chapter) => chapter.written);
  const startHref = featured && firstChapter ? `course/${featured.id}/${firstChapter.slug}/` : (featured ? `course/${featured.id}/` : "course/");
  const readyCount = featured ? featured.chapters.filter((chapter) => chapterIsReady(chapter)).length : 0;

  const heroJavaCode = [
    "public class Hello {",
    "  public static void main(String[] args) {",
    '    String stack = "Java 21 · Spring Boot · SQL";',
    `    int chapters = ${totalChapters};`,
    '    System.out.println("Namaste! " + stack);',
    '    System.out.println(chapters + " chapters ready");',
    "  }",
    "}",
  ].join("\n");

  const heroDemoWindow = `<div class="hero-demo-stage">
      <div class="hero-demo" data-hero-demo data-tilt>
        <div class="hero-demo__chrome" aria-hidden="true">
          <span class="hero-demo__dots"><i></i><i></i><i></i></span>
          <span class="hero-demo__tab">Hello.java — JDK 21 Sandbox</span>
          <span class="hero-demo__live"><span class="hero-demo__pulse"></span>Live</span>
        </div>
        <figure class="code code--runnable hero-demo__figure">
          <figcaption>
            <span>Hello.java</span><span class="code__lang">Java 21</span>
            <div class="code__actions">
              <button type="button" class="code__btn code__run" data-run data-hi-label="Chalao" data-en-label="Run">Chalao</button>
              <button type="button" class="code__btn code__edit" data-edit aria-pressed="false" data-hi-label="Badlo" data-en-label="Edit">Badlo</button>
              <button type="button" data-copy>Copy</button>
            </div>
          </figcaption>
          <pre><code data-hero-code>${highlightJava(heroJavaCode)}</code></pre>
          <div class="code__result" data-run-output hidden aria-live="polite"></div>
        </figure>
      </div>
    </div>`;

  const statsRow = `<ul class="hero-stats" aria-label="Platform stats">
      <li data-glow>
        <strong data-count-to="${esc(totalChapters)}">${esc(totalChapters)}</strong>
        <span>${bi("chapters", "chapters")}</span>
      </li>
      <li data-glow>
        <strong data-count-to="${esc(totalCodeFiles)}">${esc(totalCodeFiles)}</strong>
        <span>${bi("run-checked code files", "run-checked code files")}</span>
      </li>
      <li data-glow>
        <strong data-count-to="${esc(totalCourses)}">${esc(totalCourses)}</strong>
        <span>${bi("courses", "courses")}</span>
      </li>
    </ul>`;

  const marqueeTopics = [
    { label: "Java 21 & Virtual Threads", href: "course/java-core/virtual-threads/" },
    { label: "DSA Patterns", href: "course/dsa/" },
    { label: "Spring Boot 3", href: "course/spring/" },
    { label: "JWT Rotation", href: "course/spring/security-jwt/" },
    { label: "System Design", href: "course/system-design/" },
    { label: "Redis Rate Limiter", href: "course/system-design/rate-limiter-design/" },
    { label: "PostgreSQL & SQL", href: "course/sql/" },
    { label: "Visual Algorithm", href: "visual/" },
    { label: "1-to-1 Tournament", href: "tournament/" },
    { label: "AI Group Discussion", href: "gd/" },
    { label: "Break & Fix Docker Labs", href: "labs/" },
    { label: "30-Min Interview Cram", href: "cram/" },
    { label: "Docker & Compose", href: "course/docker/" },
    { label: "Kubernetes", href: "course/kubernetes/" },
    { label: "Playwright & API Testing", href: "course/ui-automation/" },
    { label: "CI/CD & AWS", href: "course/aws/" },
  ];
  const renderMarqueeList = (ariaHidden) => `<ul class="topics-marquee__list"${ariaHidden ? ' aria-hidden="true"' : ""}>${marqueeTopics
    .map((item) => {
      const extAttrs = item.ext ? ' target="_blank" rel="noopener"' : "";
      const tabAttr = ariaHidden ? ' tabindex="-1"' : "";
      return `<li><a class="topics-marquee__chip" href="${esc(item.href)}"${extAttrs}${tabAttr}><span class="topics-marquee__dot" aria-hidden="true"></span>${esc(item.label)}</a></li>`;
    })
    .join("")}</ul>`;
  const marqueeSection = `<section class="topics-marquee" aria-label="Topics covered">
      <div class="topics-marquee__inner">
        ${renderMarqueeList(false)}
        ${renderMarqueeList(true)}
      </div>
    </section>`;

  const featuredBlock = featured
    ? `<article class="section-card section-card--featured" data-glow data-reveal>
        <div class="featured-card__top">
          <div>
            <p class="kicker">${bi("Featured Flagship Course · Ab yahi course", "Featured Flagship Course · Start here")}</p>
            <h2>${esc(featured.title)}</h2>
          </div>
          <span class="featured-card__pill">${bi(`${readyCount} / ${featured.chapters.length} chapters tayyar`, `${readyCount} / ${featured.chapters.length} chapters ready`)}</span>
        </div>
        <p class="featured-card__blurb"><span class="lang-hi">${esc(featured.blurb)}</span><span class="lang-en">${esc(featured.blurbEn || featured.blurb)}</span></p>
        <ul class="featured-card__chips" aria-label="Java Core interactive features">
          <li>${bi("▶ Browser me Java 21 Run", "▶ In-browser Java 21 Run")}</li>
          <li>${bi("⚡ Mid-chapter Instant Checks", "⚡ Mid-chapter Instant Checks")}</li>
          <li>${bi("🛠 Toota Code Theek Karo", "🛠 Fix-the-Broken-Code Labs")}</li>
        </ul>
        <p class="muted">${bi(`${readyCount} / ${featured.chapters.length} chapters poori tayyari ke saath.`, `${readyCount} / ${featured.chapters.length} chapters meet the full standard.`)}</p>
        <div class="actions">
          <a class="btn" href="${esc(startHref)}">${bi("Pehla chapter", "First chapter")}</a>
          <a class="btn btn--ghost" href="course/${esc(featured.id)}/">${bi("Poori list", "Full list")}</a>
        </div>
        ${progressWidgets(featured, (chapter) => `course/${featured.id}/${chapter.slug}/`)}
      </article>
      <p class="continue-row"><a class="btn btn--ghost" data-continue href="${esc(startHref)}">${bi("Jahan chhoda tha, wahan se", "Continue where you left off")}</a></p>`
    : "";

  const trackJumpChips = `<nav class="track-jumps" aria-label="Jump to track">${tracks
    .map((track) => `<a class="track-jump" href="#track-${esc(track.id)}">${esc(trackLabel(track))}</a>`)
    .join("")}</nav>`;

  const openTrackBlocks = tracks
    .map((track) => {
      const open = track.sections.filter((section) => courseStatus(section) !== "soon");
      if (!open.length) return "";
      const cards = open.map((section, index) => courseListItem(section, index)).join("");
      return `<section class="track-block" id="track-${esc(track.id)}" data-track-block="${esc(track.id)}" data-reveal>
        <div class="track-block__head">
          <h2>${esc(trackLabel(track))} <span class="badge">${open.length}</span></h2>
        </div>
        <ol class="track-courses track-courses--grid">${cards}</ol>
      </section>`;
    })
    .join("");
  const roadmap = tracks
    .map((track) => {
      const soon = track.sections.filter((section) => courseStatus(section) === "soon");
      if (!soon.length) return "";
      const hasOpen = track.sections.some((section) => courseStatus(section) !== "soon");
      const idAttr = hasOpen ? "" : ` id="track-${esc(track.id)}"`;
      const items = soon.map((section) => `<li><span class="soon-course">${esc(section.title)}<span class="badge">${bi("Abhi nahi", "Coming soon")}</span></span></li>`).join("");
      return `<section${idAttr}><h3>${esc(trackLabel(track))}</h3><ul class="track-courses">${items}</ul></section>`;
    })
    .join("");
  const latestPosts = posts.slice(0, 3);
  const latest = latestPosts.length
    ? `<section class="home-blog-section" data-reveal aria-label="Latest blog posts">
        <div class="home-blog-head">
          <div>
            <p class="kicker">Blog</p>
            <h2><span class="lang-hi">Blog ke naye posts</span><span class="lang-en">Latest from the blog</span></h2>
          </div>
          <a class="btn btn--ghost" href="blog/"><span class="lang-hi">Saare posts →</span><span class="lang-en">All posts →</span></a>
        </div>
        <div class="blog-grid">${latestPosts.map((post) => blogCardHtml(post, 0, "blog/")).join("")}</div>
      </section>`
    : "";
  const diffCards = `<section class="diff-section" aria-label="Platform differentiators" data-reveal>
      <div class="diff-grid">
        <a class="diff-card" data-glow href="course/spring/security-jwt/">
          <span class="diff-card__eyebrow">01 · Architecture</span>
          <strong>Live <code>code-ref</code></strong>
          <span>${bi("Chapters seedha api/ ke real code se jude hain.", "Chapters embed live files from api/ with drift checks.")}</span>
        </a>
        <a class="diff-card" data-glow href="course/spring/h2-and-postgres/">
          <span class="diff-card__eyebrow">02 · Zero Drift</span>
          <strong>Run-checked code</strong>
          <span>${bi("Har runnable code aur SQL build-time par verify hota hai.", "Every runnable Java & SQL snippet is run-checked at build time.")}</span>
        </a>
        <a class="diff-card" data-glow href="course/system-design/caching/">
          <span class="diff-card__eyebrow">03 · 90s Drill</span>
          <strong>Interview Mode</strong>
          <span>${bi("90-second timer + Junior vs Senior phrasing.", "90-second senior prompt + Junior vs Senior reveal.")}</span>
        </a>
        <a class="diff-card" data-glow href="labs/">
          <span class="diff-card__eyebrow">04 · Production Bugs</span>
          <strong>Break &amp; Fix Labs</strong>
          <span>${bi("8 real production bugs Docker me reproduce aur fix karo.", "Reproduce & fix 8 real production bugs in Docker.")}</span>
        </a>
        <a class="diff-card" data-glow href="cram/">
          <span class="diff-card__eyebrow">05 · Personalized</span>
          <strong>30-Min Cram</strong>
          <span>${bi("Weak spots se 30-min personal revision plan.", "30-minute revision plan from quiz & progress gaps.")}</span>
        </a>
      </div>
    </section>`;
  const main = `<section class="hero hero--award">
      <div class="hero__bg" aria-hidden="true">
        <div class="hero__grid-bg"></div>
        <div class="hero__orb hero__orb--1"></div>
        <div class="hero__orb hero__orb--2"></div>
      </div>
      <div class="hero__layout">
        <div class="hero__copy">
          <p class="hero__pill"><span class="hero__pill-dot" aria-hidden="true"></span>${bi("iwilllearn · Open Backend Engineering Platform", "iwilllearn · Open Backend Engineering Platform")}</p>
          <h1 class="hero__title">
            <span class="lang-hi">
              <span class="hero__line">Code padho.</span>
              <span class="hero__line hero__grad">Yahin chalao.</span>
              <span class="hero__line">Samajh jao.</span>
            </span>
            <span class="lang-en">
              <span class="hero__line">Read the code.</span>
              <span class="hero__line hero__grad">Run it right here.</span>
              <span class="hero__line">Own the concept.</span>
            </span>
          </h1>
          <p class="lede hero__lede"><span class="lang-hi">Backend engineering simple Hinglish aur English me — har runnable code check hua. Java Core, DSA, SQL, Spring Boot, System Design, SDE Projects, SDET aur DevOps khule hain. Jo card Coming soon kahe, use Ready mat samajhna.</span><span class="lang-en">Backend engineering in plain Hinglish &amp; English — every code snippet run-checked. Java Core, DSA, SQL, Spring Boot, System Design, SDE Projects, SDET, and DevOps tracks are open. A card marked Coming soon is not Ready.</span></p>
          <div class="actions hero__actions">
            <a class="btn btn--hero" href="${esc(startHref)}"><span class="lang-hi">Yahin se shuru karo →</span><span class="lang-en">Start learning free →</span></a>
            <a class="btn btn--ghost" href="cram/"><span class="lang-hi">30-Min Cram</span><span class="lang-en">30-Min Cram</span></a>
            <a class="btn btn--ghost" href="blog/"><span class="lang-hi">Blog kholo</span><span class="lang-en">Open the blog</span></a>
          </div>
          ${statsRow}
        </div>
        ${heroDemoWindow}
      </div>
    </section>
    ${marqueeSection}
    ${diffCards}
    <div data-reveal>${goalPickerBlock()}</div>
    ${featuredBlock}
    ${trackJumpChips}
    ${openTrackBlocks}
    <details class="roadmap" data-reveal>
      <summary><span class="lang-hi">Roadmap: baaki courses</span><span class="lang-en">Roadmap: the other courses</span></summary>
      ${roadmap}
    </details>
    ${latest}
    <div data-reveal>${captureBanner(false, { pagePath: "", titleHint: "" })}</div>`;
  const sidebar = trackNav(sections, 0);
  return withSidebar(
    layout({
      title: "Learn — Abhishek Kumar",
      description: "Roz ka blog aur Java backend notes, simple Hinglish mein, Abhishek Kumar ke liye.",
      titleEn: "Learn — Abhishek Kumar",
      descriptionEn: "Daily blog and Java backend notes in plain English for Abhishek Kumar.",
      depth: 0,
      active: "home",
      path: "",
      ogType: "website",
      main,
    }),
    sidebar,
  );
}

export function blogCardHtml(post, depth, hrefPrefix = "") {
  const mins = readingTime(post.enWords || post.words);
  const postHref = `${hrefPrefix}${post.slug}/`;
  return `<article class="blog-card" data-glow>
      <div class="blog-card__meta">
        <time datetime="${esc(post.date)}">${esc(formatDate(post.date))}</time>
        <span aria-hidden="true">·</span>
        <span>${bi(`${mins} min padhai`, `${mins} min read`)}</span>
      </div>
      <h3 class="blog-card__title"><a class="blog-card__link" href="${esc(postHref)}"><span class="lang-hi">${esc(post.title)}</span><span class="lang-en">${esc(post.enTitle || post.title)}</span></a></h3>
      <p class="blog-card__desc"><span class="lang-hi">${esc(post.description)}</span><span class="lang-en">${esc(post.enDescription || post.description)}</span></p>
      <div class="blog-card__tags">${tagsHtml(post.tags || [], depth)}</div>
    </article>`;
}

export function renderBlogIndex(posts) {
  const featured = posts[0];
  const rest = posts.slice(1);
  const featuredMins = featured ? readingTime(featured.enWords || featured.words) : 1;
  const featuredHtml = featured
    ? `<article class="blog-featured" data-glow>
        <div class="blog-featured__top">
          <span class="blog-featured__pill">${bi("Naya post", "Latest post")}</span>
          <div class="blog-card__meta">
            <time datetime="${esc(featured.date)}">${esc(formatDate(featured.date))}</time>
            <span aria-hidden="true">·</span>
            <span>${bi(`${featuredMins} min padhai`, `${featuredMins} min read`)}</span>
          </div>
        </div>
        <h2 class="blog-featured__title"><a class="blog-featured__link" href="${esc(featured.slug)}/"><span class="lang-hi">${esc(featured.title)}</span><span class="lang-en">${esc(featured.enTitle || featured.title)}</span></a></h2>
        <p class="blog-featured__desc"><span class="lang-hi">${esc(featured.description)}</span><span class="lang-en">${esc(featured.enDescription || featured.description)}</span></p>
        <div class="blog-featured__foot">
          <div class="blog-card__tags">${tagsHtml(featured.tags || [], 1)}</div>
          <a class="btn" href="${esc(featured.slug)}/"><span class="lang-hi">Post padho →</span><span class="lang-en">Read post →</span></a>
        </div>
      </article>`
    : "";
  const gridHtml = rest.length
    ? `<section class="blog-more" aria-label="Earlier blog posts">
        <h2 class="blog-more__heading"><span class="lang-hi">Pichhle notes</span><span class="lang-en">Earlier notes</span></h2>
        <div class="blog-grid">${rest.map((post) => blogCardHtml(post, 1, "")).join("")}</div>
      </section>`
    : "";
  const main = `<header class="page-head blog-head-row">
      <div>
        <p class="kicker">Blog</p>
        <h1><span class="lang-hi">Roz ke backend notes</span><span class="lang-en">Daily backend notes</span></h1>
        <p class="lede"><span class="lang-hi">Ek chhota, seedha engineering note — Java, Spring Boot, SQL, Kafka, aur production bugs par.</span><span class="lang-en">Short, direct engineering notes on Java, Spring Boot, SQL, Kafka, and production bugs.</span></p>
      </div>
      <a class="tool" href="feed.xml">RSS Feed</a>
    </header>
    ${featuredHtml}
    ${gridHtml}`;
  return layout({
    title: "Blog — Learn",
    description: "Abhishek Kumar ke roz ke learning posts.",
    titleEn: "Blog — Learn",
    descriptionEn: "Daily learning posts by Abhishek Kumar.",
    depth: 1,
    active: "blog",
    path: "blog/",
    ogType: "website",
    main,
    extraHead: '<link rel="alternate" type="application/rss+xml" title="Abhishek Kumar — Daily Blog" href="feed.xml">',
  });
}

export function renderPost(post, posts, index) {
  const newer = posts[index - 1];
  const older = posts[index + 1];
  const toc = buildToc(post.blocks);
  const main = `<article class="doc">
      <p class="kicker">Blog</p>
      <h1><span class="lang-hi">${esc(post.title)}</span><span class="lang-en">${esc(post.enTitle || post.title)}</span></h1>
      <ul class="meta">
        <li><time datetime="${esc(post.date)}">${esc(formatDate(post.date))}</time></li>
        <li>${readingTime(post.words)} min read</li>
        <li>${tagsHtml(post.tags, 2)}</li>
      </ul>
      ${post.blocks.some((block) => block.type === "heading") ? `<div class="lang-hi">${renderToc(toc, "hi")}</div>` : ""}
      ${post.enBlocks && post.enBlocks.some((block) => block.type === "heading") ? `<div class="lang-en">${renderToc(buildToc(post.enBlocks), "en")}</div>` : ""}
      <div class="prose lang-hi">${renderBlocks(post.blocks, { lang: "hi" })}</div>
      ${post.enBlocks ? `<div class="prose lang-en">${renderBlocks(post.enBlocks, { lang: "en" })}</div>` : ""}
      ${pager(
        newer ? { href: `../${newer.slug}/`, label: "Newer", title: newer.title } : null,
        older ? { href: `../${older.slug}/`, label: "Older", title: older.title } : null,
      )}
    </article>`;
  return layout({
    title: `${post.title} — Blog`,
    description: post.description,
    titleEn: `${post.enTitle || post.title} — Blog`,
    descriptionEn: post.enDescription || post.description,
    depth: 2,
    active: "blog",
    path: `blog/${post.slug}/`,
    ogType: "article",
    breadcrumbs: [{ name: "Home", path: "" }, { name: "Blog", path: "blog/" }, { name: post.title, path: `blog/${post.slug}/` }],
    main,
    extraHead: '<link rel="alternate" type="application/rss+xml" title="Abhishek Kumar — Daily Blog" href="../feed.xml">',
  });
}

export function renderFeed(posts) {
  const last = posts[0] ? new Date(`${posts[0].date}T00:00:00Z`).toUTCString() : new Date("2026-12-05T00:00:00Z").toUTCString();
  const items = posts
    .map((post) => {
      const link = `${SITE_URL}blog/${post.slug}/`;
      const cats = post.tags.map((tag) => `      <category>${esc(tag)}</category>`).join("\n");
      return `    <item>
      <title>${esc(post.title)}</title>
      <link>${esc(link)}</link>
      <guid>${esc(link)}</guid>
      <pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${esc(post.description)}</description>
${cats}
    </item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Abhishek Kumar — Daily Blog</title>
    <link>${SITE_URL}blog/</link>
    <description>Daily learning notes in simple Hinglish.</description>
    <lastBuildDate>${last}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}

export function renderCourseIndex(sections) {
  const blocks = groupByTrack(sections)
    .map((track) => {
      const cards = track.sections
        .map((section, index) => {
          const status = courseStatus(section);
          const blurb = `<p><span class="lang-hi">${esc(section.blurb)}</span><span class="lang-en">${esc(section.blurbEn || section.blurb)}</span></p>`;
          if (status === "soon") {
            return `<div class="section-card section-card--soon">
        <p class="kicker">${index + 1}. <span class="badge">${bi("Abhi nahi", "Coming soon")}</span></p>
        <h2>${esc(section.title)}</h2>
        ${blurb}
      </div>`;
          }
          const kicker = status === "featured"
            ? bi("Mukhya course", "Featured course")
            : bi("Khola hai", "Also open");
          return `<a class="section-card${status === "featured" ? " section-card--featured" : ""}" data-glow href="${esc(section.id)}/">
        <p class="kicker">${index + 1}. ${kicker}</p>
        <h2>${esc(section.title)}</h2>
        ${blurb}
        ${compactProgressBar(section)}
      </a>`;
        })
        .join("");
      return `<section class="track-block" id="track-${esc(track.id)}"><h2>${esc(track.title)}</h2><p class="muted"><span class="lang-hi">${esc(track.blurb)}</span><span class="lang-en">${esc(track.blurbEn || track.blurb)}</span></p><div class="section-grid">${cards}</div></section>`;
    })
    .join("");
  const main = `<header class="page-head">
      <p class="kicker">Course</p>
      <h1><span class="lang-hi">Role ke hisaab se path</span><span class="lang-en">Paths by role</span></h1>
      <p class="lede"><span class="lang-hi">Java Core featured course hai. SDET path khula hai: testing basics, UI automation, API testing, Test Frameworks, performance, CI, aur Desk suite. SDE aur DevOps ke rewritten courses bhi khule hain. Baaki cards Coming soon hain aur click nahi hote.</span><span class="lang-en">Java Core is the featured course. The SDET path is open: testing basics, UI automation, API testing, Test Frameworks, performance, CI, and the Desk suite. The rewritten SDE and DevOps courses are open too. The other cards say Coming soon and do not open.</span></p>
    </header>
    ${blocks}`;
  return layout({
    title: "Course — Learn",
    description: "Java Core is the featured course. Rewritten courses are open. The rest stay Coming soon.",
    titleEn: "Course — Learn",
    descriptionEn: "Java Core is the featured course. Rewritten courses are open. The rest stay Coming soon.",
    depth: 1,
    active: "course",
    path: "course/",
    ogType: "website",
    main,
  });
}

export function renderSection(section, depth = 2) {
  const groups = [];
  section.chapters.forEach((chapter, index) => {
    const name = chapter.group || "";
    let group = groups.find((item) => item.name === name);
    if (!group) {
      group = { name, chapters: [] };
      groups.push(group);
    }
    group.chapters.push({ chapter, index });
  });
  const lists = groups
    .map((group) => {
      const items = group.chapters
        .map(({ chapter, index }) => {
          const num = String(index + 1).padStart(2, "0");
          const summary = `<span class="summary"><span class="lang-hi">${esc(chapter.summary)}</span><span class="lang-en">${esc(chapter.enDescription || chapter.summaryEn || chapter.summary)}</span></span>`;
          const cover = chapter.cover
            ? `<span class="summary"><span class="lang-hi">${esc(chapter.cover)}</span><span class="lang-en">${esc(chapter.coverEn || chapter.cover)}</span></span>`
            : "";
          const title = `<strong>${bi(chapter.title, chapter.enTitle || chapter.title)}</strong>${summary}${cover}`;
          if (!chapter.written) {
            return `<li><div class="row"><span class="num">${num}</span><span>${title}</span><span class="badge">${bi("Abhi nahi", "Coming soon")}</span></div></li>`;
          }
          if (courseStatus(section) === "soon") {
            return `<li><a href="${esc(chapter.slug)}/"><span class="num">${num}</span><span>${title}</span><span class="badge">${bi("Abhi nahi", "Coming soon")}</span></a></li>`;
          }
          const badge = chapterIsReady(chapter)
            ? `<span class="badge badge--ready">${bi("Taiyaar", "Ready")}</span>`
            : `<span class="badge">${bi("Note", "Notes")}</span>`;
          const mark = ` data-chapter-link="${esc(`${section.id}/${chapter.slug}`)}"`;
          const tick = `<span class="tick" aria-hidden="true"></span>`;
          return `<li><a href="${esc(chapter.slug)}/"${mark}><span class="num">${num}</span><span>${title}</span><span class="chapter-meta">${tick}${badge}</span></a></li>`;
        })
        .join("");
      const heading = group.name ? `<h2 class="level-label">${esc(group.name)}</h2>` : "";
      return `${heading}<ol class="chapter-list">${items}</ol>`;
    })
    .join("");
  const status = courseStatus(section);
  const ready = section.chapters.filter((chapter) => chapterIsReady(chapter)).length;
  const total = section.chapters.length;
  const pct = total ? Math.round((ready / total) * 100) : 0;
  const track = section.trackTitle ? `<p class="kicker">${esc(trackLabel({ id: section.trackId, title: section.trackTitle }))}</p>` : `<p class="kicker">Course</p>`;
  const progress = status === "soon"
    ? bi("Yeh course Coming soon hai. Neeche ka text purana draft hai. Ise Ready mat samajhna.", "This course is Coming soon. The text below is an old draft. It is not Ready.")
    : status === "featured"
      ? bi(`${ready} / ${total} chapters poori standard pe hain.`, `${ready} / ${total} chapters meet the full standard.`)
      : ready > 0
        ? bi(`${ready} / ${total} chapters poori standard pe hain.`, `${ready} / ${total} chapters meet the full standard.`)
        : bi("Yeh course khula hai. Ready chapters abhi nahi hain.", "This course is open. It has no Ready chapters yet.");
  const personal = courseStatus(section) === "soon" ? "" : progressWidgets(section, (chapter) => `${chapter.slug}/`);
  const main = `<header class="page-head">
      ${track}
      <h1>${esc(section.title)}</h1>
      <p class="lede"><span class="lang-hi">${esc(section.blurb)}</span><span class="lang-en">${esc(section.blurbEn || section.blurb)}</span></p>
      <p class="progress-label">${progress}</p>
      ${personal}
    </header>
    ${lists}`;
  return layout({
    title: `${section.title} — Course`,
    description: section.blurb,
    titleEn: `${section.title} — Course`,
    descriptionEn: section.blurbEn || section.blurb,
    depth,
    active: "course",
    path: `course/${section.id}/`,
    ogType: "website",
    breadcrumbs: [{ name: "Home", path: "" }, { name: "Course", path: "course/" }, { name: section.title, path: `course/${section.id}/` }],
    noindex: courseStatus(section) === "soon",
    main,
  });
}


/**
 * Interview Mode: optional front-matter block (prompt/junior/senior).
 * Panel renders hidden; src/site.js toggles it, hides hints/answers,
 * runs the 90-second timer, and reveals junior-vs-senior phrasing.
 */
export function interviewPanel(chapter, lang) {
  const block = lang === "en" ? chapter.enInterview : chapter.interview;
  if (!block) return "";
  const id = `interview-panel-${lang}`;
  const intro = lang === "en"
    ? "Answer out loud in English. Hints and answers stay hidden until you reveal."
    : "Pehle khud English me bolo — hints aur jawab reveal tak chhupe rahenge.";
  const startLabel = lang === "en" ? "Start 90 seconds" : "90 second shuru karo";
  const revealLabel = lang === "en" ? "Reveal phrasing" : "Phrasing dikhao";
  const juniorLabel = lang === "en" ? "Junior phrasing (weak)" : "Junior phrasing (kamzor)";
  const seniorLabel = lang === "en" ? "Senior phrasing (strong)" : "Senior phrasing (mazboot)";
  return `<section class="interview-mode" id="${id}" data-interview-panel hidden aria-label="Interview Mode">
      <div class="interview-mode__bar">
        <strong>Interview Mode</strong>
        <span class="interview-mode__timer" data-interview-timer role="timer" aria-label="Time remaining">1:30</span>
        <button type="button" class="tool" data-interview-start>${startLabel}</button>
        <button type="button" class="tool" data-interview-reveal disabled>${revealLabel}</button>
        <span class="interview-mode__status" data-interview-status role="status" aria-live="polite"></span>
      </div>
      <p class="interview-mode__intro">${esc(intro)}</p>
      <p class="interview-mode__prompt" lang="en">${esc(block.prompt)}</p>
      <div class="interview-mode__answer" data-interview-answer hidden>
        <div class="interview-mode__card interview-mode__card--junior">
          <h2>${juniorLabel}</h2>
          <p lang="en">${esc(block.junior)}</p>
        </div>
        <div class="interview-mode__card interview-mode__card--senior">
          <h2>${seniorLabel}</h2>
          <p lang="en">${esc(block.senior)}</p>
        </div>
      </div>
    </section>`;
}

export function interviewToggle(chapter, lang) {
  const block = lang === "en" ? chapter.enInterview : chapter.interview;
  if (!block) return "";
  const label = lang === "en" ? "Interview Mode" : "Interview Mode";
  return `<li><button type="button" class="tool interview-toggle" data-interview-toggle aria-pressed="false" aria-controls="interview-panel-${lang}">${label}</button></li>`;
}

export function chapterView(section, chapter, index, lang) {
  const blocks = lang === "en" ? chapter.enBlocks : chapter.blocks;
  if (!blocks) return "";
  const title = lang === "en" ? chapter.enTitle : chapter.title;
  const description = lang === "en" ? chapter.enDescription : chapter.description;
  const words = lang === "en" ? chapter.enWords : chapter.words;
  const written = section.chapters.filter((item) => item.written);
  const pos = written.findIndex((item) => item.slug === chapter.slug);
  const prev = written[pos - 1];
  const next = written[pos + 1];
  const prevLabel = lang === "en" ? "Previous" : "Pichla";
  const nextLabel = lang === "en" ? "Next" : "Agla";
  const titleOf = (item) => (lang === "en" ? item.enTitle || item.title : item.title);
  return `<div class="lang-${lang}">
      <p class="kicker"><a href="../">${esc(section.title)}</a> · Chapter ${index + 1} of ${section.chapters.length}</p>
      <p class="lede">${esc(description)}</p>
      <ul class="meta">
        <li>${readingTime(words)} min read</li>
        ${interviewToggle(chapter, lang)}
        <li>${tagsHtml(chapter.tags, 3)}</li>
      </ul>
      ${interviewPanel(chapter, lang)}
      ${renderToc(buildToc(blocks), lang)}
      <div class="prose">${renderBlocks(blocks, { lang, nextChapter: section.id === "java-core" ? next : null })}</div>
      <div class="read-end" data-read-end aria-hidden="true"></div>
      ${pager(
        prev ? { href: `../${prev.slug}/`, label: prevLabel, title: titleOf(prev) } : null,
        next ? { href: `../${next.slug}/`, label: nextLabel, title: titleOf(next) } : null,
      )}
    </div>`;
}

export function doneButton(section, chapter) {
  const id = `${section.id}/${chapter.slug}`;
  return `<p class="done-status" data-done-status data-chapter="${esc(id)}">
      <span class="done-off"><span class="lang-hi">Abhi baaki</span><span class="lang-en">Not done yet</span></span>
      <span class="done-on"><span class="lang-hi">Ho gaya ✓</span><span class="lang-en">Done ✓</span></span>
      <button type="button" class="done-link done-mark" data-done-mark><span class="lang-hi">Ho gaya mark karo</span><span class="lang-en">Mark as done</span></button>
      <button type="button" class="done-link done-undo" data-done-undo><span class="lang-hi">Wapas: ho gaya hatao</span><span class="lang-en">Undo / mark as not done</span></button>
    </p>`;
}

export function readingTools(section, chapter) {
  return `<div class="read-tools" role="toolbar" aria-label="Reading tools">
      ${doneButton(section, chapter)}
      <button type="button" class="tool" data-sidebar-toggle aria-controls="sidebar" aria-expanded="true" data-hi-hide="Sidebar chhupao" data-en-hide="Hide sidebar" data-hi-show="Sidebar dikhao" data-en-show="Show sidebar" aria-label="Hide chapter sidebar"><span class="lang-hi">Sidebar chhupao</span><span class="lang-en">Hide sidebar</span></button>
      <button type="button" class="tool" data-focus-toggle aria-pressed="false" data-hi-enter="Focus mein padho" data-en-enter="Focus reading" data-hi-exit="Focus band karo" data-en-exit="Exit focus reading" aria-label="Enter focus reading"><span class="lang-hi">Focus mein padho</span><span class="lang-en">Focus reading</span></button>
    </div>`;
}

export function renderChapter(section, chapter, index) {
  const isOpen = courseStatus(section) !== "soon" && chapterIsReady(chapter);
  const visualLink = section.id === "dsa"
    ? VISUALS.find((v) => v.chapter === chapter.slug)
    : null;
  const chapterVisual = isOpen && section.id === "java-core"
    ? CHAPTER_VISUALS.find((v) => v.chapter === chapter.slug)
    : null;
  const chapterVisualHtml = chapterVisual
    ? `<section class="chapter-visual"><h2>${bi("Pehle dekho, phir padho", "Watch first, then read")}</h2><p class="lede">${bi(chapterVisual.summaryHi, chapterVisual.summaryEn)}</p>${visualPlayerHtml(chapterVisual)}</section>`
    : "";
  const visualBanner = isOpen && visualLink
    ? `<aside class="visual-link-banner"><span class="visual-link-banner__copy"><strong>${bi("Visual Algorithm:", "Visual Algorithm:")}</strong> ${bi(visualLink.titleHi + " ko step-by-step hilta hua dekho", "Watch " + visualLink.titleEn + " animated step-by-step")}</span><a class="btn" href="../../../visual/${esc(visualLink.slug)}/">${bi("Visual kholo →", "Open Visual →")}</a></aside>`
    : "";
  const quizHtml = isOpen
    ? `<section class="quiz-box" data-chapter-quiz data-chapter-id="${esc(`${section.id}/${chapter.slug}`)}" aria-label="Chapter quick quiz" hidden></section>`
    : "";
  const captureHtml = isOpen
    ? captureBanner(true, {
        pagePath: `course/${section.id}/${chapter.slug}/`,
        titleHint: `${section.title} — ${chapter.enTitle || chapter.title}`,
      })
    : "";
  const main = `<article class="doc">
      ${readingTools(section, chapter)}
      <h1><span class="lang-hi">${esc(chapter.title)}</span><span class="lang-en">${esc(chapter.enTitle || chapter.title)}</span></h1>
      ${visualBanner}
      ${chapterVisualHtml}
      ${chapterView(section, chapter, index, "hi")}
      ${chapterView(section, chapter, index, "en")}
      ${quizHtml}
      ${captureHtml}
      ${(chapter.blocks || []).some((block) => block.type === "company") ? `<p class="disclaimer"><span class="lang-hi">Company box ek aise system ki kahani hai. Yeh us company ka private number ya andar ka design nahi hai.</span><span class="lang-en">A company box is a story about a system like that company. It is not a private number or an internal design.</span></p>` : ""}
    </article>`;
  return layout({
    title: `${chapter.title} — ${section.title}`,
    description: chapter.description,
    titleEn: `${chapter.enTitle || chapter.title} — ${section.title}`,
    descriptionEn: chapter.enDescription || chapter.description,
    depth: 3,
    active: "course",
    reading: true,
    path: `course/${section.id}/${chapter.slug}/`,
    ogType: "article",
    breadcrumbs: [{ name: "Home", path: "" }, { name: "Course", path: "course/" }, { name: section.title, path: `course/${section.id}/` }, { name: chapter.title, path: `course/${section.id}/${chapter.slug}/` }],
    noindex: courseStatus(section) === "soon" || !chapterIsReady(chapter),
    main,
  });
}

export function renderSearch() {
  const main = `<header class="page-head">
      <p class="kicker">Search</p>
      <h1><span class="lang-hi">Note dhoondo</span><span class="lang-en">Find a note</span></h1>
      <p class="lede"><span class="lang-hi">Chapter, blog post, ya tag. Example: <code>HashMap</code> ya <code>tag:jvm</code>.</span><span class="lang-en">Chapter, blog post, or tag. Example: <code>HashMap</code> or <code>tag:jvm</code>.</span></p>
    </header>
    <form class="search-form" data-search data-index="../search-index.json" data-root="../" role="search">
      <input name="q" type="search" placeholder="JVM, ArrayList, blog..." data-placeholder-hi="JVM, ArrayList, blog..." data-placeholder-en="JVM, ArrayList, blog..." aria-label="Search notes">
      <button class="btn" type="submit">${bi("Khojo", "Search")}</button>
    </form>
    <p class="muted" data-status><span class="lang-hi">Notes load ho rahe hain...</span><span class="lang-en">Loading notes...</span></p>
    <ul class="results" data-results></ul>`;
  return layout({
    title: "Search — Learn",
    description: "Abhishek Kumar ke Java notes aur roz ka blog dhoondo.",
    titleEn: "Search — Learn",
    descriptionEn: "Search Abhishek Kumar's Java notes and daily blog.",
    depth: 1,
    active: "search",
    path: "search/",
    ogType: "website",
    noindex: true,
    main,
  });
}

export function renderCram() {
  const main = `<header class="page-head">
      <p class="kicker">30-Min Interview Cram</p>
      <h1><span class="lang-hi">30-minute interview cram plan</span><span class="lang-en">30-minute interview cram plan</span></h1>
      <p class="lede"><span class="lang-hi">Weak spots → revision baaki → adhure chapters pehle, phir agle naye chapters se poora 30 / 30 minute plan.</span><span class="lang-en">Weak spots → review due → incomplete chapters first, then next unstarted chapters to fill the full 30 / 30 minutes.</span></p>
    </header>
    <div class="cram-box" data-cram data-index="../search-index.json" data-root="../">
      <p class="muted" data-cram-source><span class="lang-hi">Source: check ho raha hai...</span><span class="lang-en">Source: checking...</span></p>
      <p class="cram-summary" data-cram-summary></p>
      <ul class="results cram-list" data-cram-list></ul>
    </div>`;
  return layout({
    title: "30-Min Cram — Learn",
    description: "30-minute personalized interview cram plan from weak spots and incomplete chapters.",
    titleEn: "30-Min Cram — Learn",
    descriptionEn: "30-minute personalized interview cram plan from weak spots and incomplete chapters.",
    depth: 1,
    active: "cram",
    path: "cram/",
    ogType: "website",
    main,
  });
}

export const LABS_CATALOG = [
  {
    slug: "hikaricp-pool-exhaustion",
    titleHi: "HikariCP Connection Pool Exhaustion",
    titleEn: "HikariCP Connection Pool Exhaustion",
    diffHi: "Madhyam",
    diffEn: "Intermediate",
    diffKey: "mid",
    time: "15 min",
    breaksHi: "Pool size sirf 2 hai aur @Transactional method ke andar 1.8s ka slow wait connection daba kar baith jata hai — parallel requests 1200ms me SQLTransientConnectionException throw karti hain.",
    breaksEn: "A 2-connection pool holds DB connections across a 1.8s wait inside @Transactional, causing concurrent requests to fail with SQLTransientConnectionException after 1200ms.",
    fixHi: "application.yml me maximum-pool-size: 20 aur connection-timeout: 5000 set karo (aur external calls ko @Transactional se bahar rakho).",
    fixEn: "Raise maximum-pool-size: 20 and connection-timeout: 5000 in application.yml (and keep slow external waits outside @Transactional).",
    chapter: "spring/h2-and-postgres",
    chapterLabelHi: "Spring: H2 & Postgres",
    chapterLabelEn: "Spring: H2 & Postgres",
  },
  {
    slug: "n-plus-one-queries",
    titleHi: "JPA N+1 Query Storm",
    titleEn: "JPA N+1 Query Storm",
    diffHi: "Shuruat",
    diffEn: "Beginner",
    diffKey: "easy",
    time: "10 min",
    breaksHi: "10 orders load karne ke baad loop me lazy order.getItems() chalne se 1 ki jagah 1 + 10 = 11 SQL queries database par girte hain.",
    breaksEn: "Iterating lazy order.getItems() across 10 orders triggers 1 + 10 = 11 separate SQL round-trips instead of one joined query.",
    fixHi: "OrderRepo.findAllOrders() par @EntityGraph(attributePaths = \"items\") lagao taaki sab ek JOIN query me aaye.",
    fixEn: "Add @EntityGraph(attributePaths = \"items\") on OrderRepo.findAllOrders() to fetch orders and items in a single SQL query.",
    chapter: "spring/spring-data-jpa",
    chapterLabelHi: "Spring Data JPA",
    chapterLabelEn: "Spring Data JPA",
  },
  {
    slug: "half-open-circuit-breaker",
    titleHi: "Stuck HALF_OPEN Circuit Breaker",
    titleEn: "Stuck HALF_OPEN Circuit Breaker",
    diffHi: "Madhyam",
    diffEn: "Intermediate",
    diffKey: "mid",
    time: "15 min",
    breaksHi: "HALF_OPEN probe call me exception aate hi halfOpenPermit.release() skip ho jata hai — permit hamesha 0 reh jata hai aur healthy hone ke baad bhi service 503 deti rehti hai.",
    breaksEn: "An exception during a HALF_OPEN probe skips halfOpenPermit.release(), leaking the permit forever and locking the service in HTTP 503.",
    fixHi: "Probe execution ko try/finally me wrap karo taaki har outcome par halfOpenPermit.release() pakka chale.",
    fixEn: "Wrap the HALF_OPEN probe in try/finally so halfOpenPermit.release() always runs even when the downstream call throws.",
    chapter: "system-design/circuit-breaker",
    chapterLabelHi: "Circuit Breaker",
    chapterLabelEn: "Circuit Breaker",
  },
  {
    slug: "redis-cache-stampede",
    titleHi: "Redis Cache Stampede (Thundering Herd)",
    titleEn: "Redis Cache Stampede (Thundering Herd)",
    diffHi: "Madhyam",
    diffEn: "Intermediate",
    diffKey: "mid",
    time: "15 min",
    breaksHi: "Hot key expire hote hi 30 concurrent requests ek saath cache miss dekh kar slow DB query chala deti hain (dbHits ≈ 30).",
    breaksEn: "When hot:product expires, 30 concurrent requests all see a cache miss simultaneously and hammer the slow DB loader (dbHits ≈ 30).",
    fixHi: "Redis SET NX short lock (setIfAbsent + finally delete) lagao taaki sirf ek thread DB se rebuild kare aur baaki cached value padhein.",
    fixEn: "Acquire a short Redis SET NX lock (setIfAbsent + finally delete) so one request rebuilds the cache while peers read the refreshed key.",
    chapter: "system-design/caching",
    chapterLabelHi: "System Design: Caching",
    chapterLabelEn: "System Design: Caching",
  },
  {
    slug: "thread-pool-queue-saturation",
    titleHi: "Unbounded Thread-Pool Queue Saturation",
    titleEn: "Unbounded Thread-Pool Queue Saturation",
    diffHi: "Madhyam",
    diffEn: "Intermediate",
    diffKey: "mid",
    time: "15 min",
    breaksHi: "2 worker threads ke pichhe unbounded LinkedBlockingQueue<>() saare 40 slow tasks chupchap jama kar leta hai — backpressure zero, latency aur heap sky-high.",
    breaksEn: "An unbounded LinkedBlockingQueue<>() behind 2 threads silently queues 40 slow tasks (rejected=0), inflating tail latency and memory without backpressure.",
    fixHi: "Queue ko bound karo (new LinkedBlockingQueue<>(10)) aur ThreadPoolExecutor.AbortPolicy() se overload par turant fail-fast 503 do.",
    fixEn: "Bound the work queue with new LinkedBlockingQueue<>(10) and ThreadPoolExecutor.AbortPolicy() to fail fast under overload.",
    chapter: "java-concurrency/executor-service",
    chapterLabelHi: "ExecutorService & Pools",
    chapterLabelEn: "ExecutorService & Pools",
  },
  {
    slug: "db-deadlock-lock-ordering",
    titleHi: "PostgreSQL Deadlock from Lock Ordering",
    titleEn: "PostgreSQL Deadlock from Lock Ordering",
    diffHi: "Gehra",
    diffEn: "Advanced",
    diffKey: "hard",
    time: "20 min",
    breaksHi: "Transfer 1→2 pehle row 1 phir row 2 lock karta hai, aur concurrent 2→1 ulte order me — PostgreSQL SQLSTATE 40P01 deadlock dekar transaction abort kar deta hai.",
    breaksEn: "Concurrent transfers 1→2 and 2→1 run SELECT ... FOR UPDATE in opposite row order, triggering PostgreSQL deadlock 40P01.",
    fixHi: "SELECT ... FOR UPDATE se pehle account IDs ko ascending sort karo (ids.sort(Long::compareTo)) taaki har transaction same lock order follow kare.",
    fixEn: "Sort account IDs in canonical ascending order (ids.sort(Long::compareTo)) before acquiring SELECT ... FOR UPDATE row locks.",
    chapter: "sql/transactions-acid",
    chapterLabelHi: "SQL: Transactions & ACID",
    chapterLabelEn: "SQL: Transactions & ACID",
  },
  {
    slug: "jwt-clock-skew",
    titleHi: "JWT 401 Outage from Clock Skew",
    titleEn: "JWT 401 Outage from Clock Skew",
    diffHi: "Shuruat",
    diffEn: "Beginner",
    diffKey: "easy",
    time: "10 min",
    breaksHi: "Validator container ki ghadi auth issuer se +45s aage hai aur leeway 0s hai — bilkul fresh 30s TTL wale tokens turant 401 token expired ho jate hain.",
    breaksEn: "A +45s clock drift on the validator node with zero leeway causes freshly minted 30s JWTs to fail immediately with HTTP 401 token expired.",
    fixHi: "Expiry check me bounded clock-skew leeway jodo (validatorNow > exp + 60) taaki chhote NTP drift par valid tokens reject na hon.",
    fixEn: "Allow a bounded 60-second clock-skew leeway on expiry validation (validatorNow > exp + LEEWAY_SECONDS).",
    chapter: "spring/security-jwt",
    chapterLabelHi: "Spring Security & JWT",
    chapterLabelEn: "Spring Security & JWT",
  },
  {
    slug: "kafka-consumer-rebalance",
    titleHi: "Kafka Consumer Rebalance Storm",
    titleEn: "Kafka Consumer Rebalance Storm",
    diffHi: "Gehra",
    diffEn: "Advanced",
    diffKey: "hard",
    time: "20 min",
    breaksHi: "Ek poll me 20 records × 400ms = 8s lagte hain jabki max.poll.interval.ms sirf 3000ms hai — broker consumer ko dead maan kar group se nikal deta hai aur offset kabhi commit nahi hota.",
    breaksEn: "Processing 20 records × 400ms = 8s exceeds max.poll.interval.ms (3000ms), causing endless coordinator eviction/rebalance loops and zero committed offsets.",
    fixHi: "Batch chhota rakho (max-poll-records: 5) aur max.poll.interval.ms: 30000 badhao taaki poll budget hamesha worst-case batch se bada rahe.",
    fixEn: "Lower max-poll-records: 5 and raise max.poll.interval.ms: 30000 so worst-case batch time fits comfortably inside the poll budget.",
    chapter: "nosql-kafka/kafka-consumer-groups",
    chapterLabelHi: "Kafka Consumer Groups",
    chapterLabelEn: "Kafka Consumer Groups",
  },
];

export function renderLabs() {
  const cards = LABS_CATALOG.map((lab, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    const ghUrl = `https://github.com/abhishek2k21/iwilllearn/tree/main/labs/${lab.slug}`;
    const chapUrl = `../course/${lab.chapter}/`;
    return `<article class="lab-card" data-glow>
        <div class="lab-card__meta">
          <span class="lab-card__num">#${num}</span>
          <span class="lab-card__badge lab-card__badge--${esc(lab.diffKey)}">${bi(lab.diffHi, lab.diffEn)}</span>
          <span class="lab-card__time">${esc(lab.time)}</span>
          <code class="lab-card__slug">labs/${esc(lab.slug)}</code>
        </div>
        <h2 class="lab-card__title"><span class="lang-hi">${esc(lab.titleHi)}</span><span class="lang-en">${esc(lab.titleEn)}</span></h2>
        <div class="lab-card__row">
          <strong class="lab-card__label lab-card__label--break">${bi("Kya toot-ta hai:", "What breaks:")}</strong>
          <p><span class="lang-hi">${esc(lab.breaksHi)}</span><span class="lang-en">${esc(lab.breaksEn)}</span></p>
        </div>
        <div class="lab-card__row">
          <strong class="lab-card__label lab-card__label--fix">${bi("Kya theek karna hai:", "What to fix:")}</strong>
          <p><span class="lang-hi">${esc(lab.fixHi)}</span><span class="lang-en">${esc(lab.fixEn)}</span></p>
        </div>
        <div class="lab-card__actions">
          <a class="btn" href="${esc(ghUrl)}" target="_blank" rel="noopener"><span class="lang-hi">GitHub lab kholo ↗</span><span class="lang-en">Open lab on GitHub ↗</span></a>
          <a class="btn btn--ghost" href="${esc(chapUrl)}"><span class="lang-hi">Chapter: ${esc(lab.chapterLabelHi)}</span><span class="lang-en">Chapter: ${esc(lab.chapterLabelEn)}</span></a>
        </div>
      </article>`;
  }).join("");

  const main = `<header class="page-head">
      <p class="kicker">Break &amp; Fix Production Labs</p>
      <h1><span class="lang-hi">Tooti service chalao. Logs dekho. 2 line me theek karo.</span><span class="lang-en">Run a broken service. Watch it fail. Fix it in 2 lines.</span></h1>
      <p class="lede"><span class="lang-hi">8 asli backend production outages jinhe tum apne laptop par reproduce aur fix kar sakte ho — HikariCP pool timeout, N+1 queries, stuck circuit breaker, Redis stampede, thread-pool queue saturation, Postgres deadlock, JWT clock skew, aur Kafka rebalance loop.</span><span class="lang-en">8 real backend production failures you can reproduce and fix locally — HikariCP pool exhaustion, JPA N+1, stuck circuit breaker, Redis stampede, thread-pool saturation, Postgres deadlock, JWT clock skew, and Kafka rebalance loops.</span></p>
    </header>
    <aside class="labs-note" aria-label="Docker requirement">
      <strong><span class="lang-hi">Chalane ke liye kya chahiye (Docker zaroori hai)</span><span class="lang-en">What you need locally (Docker required)</span></strong>
      <p><span class="lang-hi">Ye labs asli Spring Boot 3, PostgreSQL 16, Redis 7, aur Kafka containers chalate hain — isliye laptop par <strong>Docker Desktop / Docker Engine</strong> (<code>docker compose</code>), <code>git</code>, aur <code>bash</code> + <code>curl</code> hona chahiye. Alag se Java/JDK install karne ki zaroorat nahi hai.</span><span class="lang-en">Each lab boots real Spring Boot 3, PostgreSQL 16, Redis 7, or Kafka containers — so you need <strong>Docker Desktop / Docker Engine</strong> (<code>docker compose</code>), <code>git</code>, and <code>bash</code> + <code>curl</code>. No local JDK installation is needed.</span></p>
    </aside>
    <section class="labs-guide" aria-label="How to run a lab">
      <h2 class="labs-guide__heading"><span class="lang-hi">Har lab 4 step me kaise chalayein</span><span class="lang-en">How every lab works in 4 steps</span></h2>
      <ol class="labs-steps">
        <li class="labs-step">
          <span class="labs-step__num">1</span>
          <strong><span class="lang-hi">Clone karo aur lab chuno</span><span class="lang-en">Clone &amp; enter a lab</span></strong>
          <p><span class="lang-hi">Repo clone karke kisi bhi <code>labs/&lt;slug&gt;</code> folder me jao.</span><span class="lang-en">Clone the repo and <code>cd</code> into any <code>labs/&lt;slug&gt;</code> directory.</span></p>
          <code>cd iwilllearn/labs/n-plus-one-queries</code>
        </li>
        <li class="labs-step">
          <span class="labs-step__num">2</span>
          <strong><span class="lang-hi">Bug reproduce karo (FAIL)</span><span class="lang-en">Reproduce the bug (FAIL)</span></strong>
          <p><span class="lang-hi">Container uthao aur verifier chalao — toote code par <code>FAIL</code> aur asli error dikhega.</span><span class="lang-en">Boot the stack and run the verifier — broken code exits with <code>FAIL</code> and real metrics/logs.</span></p>
          <code>docker compose -f docker-compose.lab.yml up --build -d &amp;&amp; ./verify.sh</code>
        </li>
        <li class="labs-step">
          <span class="labs-step__num">3</span>
          <strong><span class="lang-hi">1–2 line ka fix lagao</span><span class="lang-en">Apply the 1–2 line fix</span></strong>
          <p><span class="lang-hi">Logs padho, khud 2 line badlo (ya atakne par <code>README.md</code> hints / <code>fix.patch</code> dekho).</span><span class="lang-en">Inspect the logs, edit the 1–2 broken lines yourself (or peek at <code>README.md</code> hints / <code>fix.patch</code>).</span></p>
          <code>git diff</code>
        </li>
        <li class="labs-step">
          <span class="labs-step__num">4</span>
          <strong><span class="lang-hi">PASS verify karo aur band karo</span><span class="lang-en">Verify PASS &amp; clean up</span></strong>
          <p><span class="lang-hi">Rebuild karke <code>./verify.sh</code> se <code>PASS</code> dekho, phir volumes hata kar container band kar do.</span><span class="lang-en">Rebuild, confirm <code>./verify.sh</code> prints <code>PASS</code>, then tear down containers cleanly.</span></p>
          <code>docker compose -f docker-compose.lab.yml up --build -d &amp;&amp; ./verify.sh &amp;&amp; docker compose -f docker-compose.lab.yml down -v</code>
        </li>
      </ol>
    </section>
    <section class="labs-catalog" aria-label="8 Break and Fix labs">
      <div class="labs-grid">${cards}</div>
    </section>
    ${captureBanner(false, { pagePath: "labs/", titleHint: "Break & Fix Labs" })}`;

  return layout({
    title: "Break & Fix Labs — Learn",
    description: "8 Docker Break & Fix production backend failure labs: HikariCP, N+1, circuit breaker, Redis stampede, thread pool, deadlock, JWT skew, Kafka.",
    titleEn: "Break & Fix Labs — Learn",
    descriptionEn: "8 hands-on Docker Break & Fix backend labs: HikariCP, JPA N+1, circuit breaker, Redis stampede, thread pool, deadlock, JWT skew, and Kafka.",
    depth: 1,
    active: "labs",
    path: "labs/",
    ogType: "website",
    breadcrumbs: [{ name: "Home", path: "" }, { name: "Labs", path: "labs/" }],
    main,
  });
}

export function renderVisualIndex() {
  const cards = VISUALS.map((v) => {
    const num = String(v.order).padStart(2, "0");
    return `<article class="visual-card" data-glow data-visual-card="${esc(v.slug)}">
        <div class="visual-card__meta">
          <span class="lab-card__num">#${num}</span>
          <span class="badge">${esc(v.topic)}</span>
          <span class="visual-card__done" data-visual-badge="${esc(v.slug)}" hidden>${bi("Dekh liya ✓", "Watched ✓")}</span>
        </div>
        <h2><a class="blog-card__link" href="${esc(v.slug)}/">${bi(v.titleHi, v.titleEn)}</a></h2>
        <p class="muted">${bi(v.summaryHi, v.summaryEn)}</p>
        <div class="visual-card__actions">
          <a class="btn" href="${esc(v.slug)}/">${bi("Animation chalao →", "Run animation →")}</a>
          <a class="btn btn--ghost" href="../course/dsa/${esc(v.chapter)}/">${bi(v.chapterLabelHi, v.chapterLabelEn)}</a>
        </div>
      </article>`;
  }).join("");

  const main = `<header class="page-head">
      <p class="kicker">Visual Algorithm</p>
      <h1><span class="lang-hi">Algorithm ko hilta hua dekho. Samajh aur interview dono pakke.</span><span class="lang-en">Watch algorithms move step-by-step. Remember them in interviews.</span></h1>
      <p class="lede"><span class="lang-hi">Pehle guess karo agle step me kya hoga, phir 2-rang (orange = active, green = done) animation aur Java code line highlight ek saath dekho.</span><span class="lang-en">Guess what happens next first, then watch the 2-color (orange = active, green = done) animation synced with highlighted Java code lines.</span></p>
      <p class="progress-row" data-visual-progress-summary><span class="progress-count">${bi(`0 / ${VISUALS.length} visuals dekhe`, `0 / ${VISUALS.length} visuals watched`)}</span><strong class="progress-pct" data-visual-pct>0%</strong></p>
    </header>
    <div class="visual-grid">${cards}</div>
    ${captureBanner(false, { pagePath: "visual/", titleHint: "Visual Algorithms" })}`;

  return layout({
    title: "Visual Algorithms — Learn",
    description: "8 interactive DSA algorithm animations with guess questions, synchronized Java code line highlighting, and interview scripts.",
    titleEn: "Visual Algorithms — Learn",
    descriptionEn: "8 interactive DSA algorithm animations with guess questions, synchronized Java code line highlighting, and interview scripts.",
    depth: 1,
    active: "visual",
    path: "visual/",
    ogType: "website",
    breadcrumbs: [{ name: "Home", path: "" }, { name: "Visual", path: "visual/" }],
    main,
  });
}


export function visualPlayerHtml(v) {
  const codeLines = v.code.split("\n").map((line, i) =>
    `<span class="visual-code__line" data-code-line="${i + 1}"><span class="visual-code__ln">${i + 1}</span><code>${highlightJava(line)}</code></span>`
  ).join("\n");
  const opts = (arr) => arr.map((opt, idx) =>
    `<button type="button" class="check__opt" data-visual-guess-opt="${idx}" data-correct="${idx === v.guess.correct ? "1" : "0"}">${esc(opt)}</button>`).join("");
  const custom = v.slug === "binary-search" ? "binary-search"
    : v.chapter === "lists" ? "append"
    : v.chapter === "sets" ? "set-add" : "";
  const specPayload = JSON.stringify({ slug: v.slug, kind: v.kind, steps: v.steps, custom }).replace(/</g, "\\u003c");
  const customHtml = custom ? `<form class="visual-custom" data-visual-custom>
          <label>${bi(custom === "binary-search" ? "Apna target dalo" : "Apni value dalo", custom === "binary-search" ? "Try your own target" : "Try your own value")}
          <input type="text" inputmode="numeric" data-visual-custom-input placeholder="${custom === "binary-search" ? "50" : "99"}"></label>
          <button type="submit" class="btn">${bi("Chalao", "Run")}</button>
        </form>` : "";
  return `<section class="check visual-guess" data-visual-guess>
        <p class="check__kicker">${bi("Step 1 · Pehle guess karo", "Step 1 · Guess first")}</p>
        <p class="check__q"><span class="lang-hi">${esc(v.guess.qHi)}</span><span class="lang-en">${esc(v.guess.qEn)}</span></p>
        <div class="check__opts lang-hi">${opts(v.guess.optionsHi)}</div>
        <div class="check__opts lang-en">${opts(v.guess.optionsEn)}</div>
        <p class="check__fb" data-visual-guess-fb hidden aria-live="polite">
          <strong data-visual-guess-verdict></strong>
          <span class="lang-hi">${esc(v.guess.whyHi)}</span>
          <span class="lang-en">${esc(v.guess.whyEn)}</span>
        </p>
      </section>
      <section class="visual-lock-note" data-visual-lock-note>
        <p>${bi("Pehle upar wala guess sawal chuno — sahi ya galat chunne ke baad animation aur Java code khul jayega.", "Pick your guess above first — the step-by-step animation and Java code unlock right after.")}</p>
      </section>
      <section class="visual-player visual-player--v2" data-visual-player data-slug="${esc(v.slug)}" hidden>
        <div class="visual-player__head">
          <span class="visual-player__title">${bi(v.titleHi, v.titleEn)}</span>
          <span class="visual-player__step" data-visual-step-label>Step 1 / ${v.steps.length}</span>
        </div>
        <div class="visual-stage" data-visual-stage aria-live="polite"></div>
        <p class="visual-caption" data-visual-caption></p>
        <div class="visual-controls">
          <button type="button" class="btn" data-visual-play>${bi("▶ Play", "▶ Play")}</button>
          <button type="button" class="tool" data-visual-prev>${bi("← Pichhla", "← Prev")}</button>
          <button type="button" class="tool" data-visual-next>${bi("Agla →", "Next →")}</button>
          <button type="button" class="tool" data-visual-reset>${bi("↺ Reset", "↺ Reset")}</button>
          <button type="button" class="tool" data-visual-speed aria-pressed="false">1×</button>
        </div>
        ${customHtml}
        <div class="visual-code" aria-label="Synchronized Java code">
          <div class="visual-code__head"><span>Main.java</span><span>Java 21</span></div>
          <pre class="visual-code__pre">${codeLines}</pre>
        </div>
        <script type="application/json" data-visual-spec>${specPayload}</script>
      </section>`;
}

export function renderVisualPage(v, index) {
  const prev = VISUALS[index - 1];
  const next = VISUALS[index + 1];
  const codeLines = v.code.split("\n").map((line, i) =>
    `<span class="visual-code__line" data-code-line="${i + 1}"><span class="visual-code__ln">${i + 1}</span><code>${highlightJava(line)}</code></span>`
  ).join("\n");

  const guessOptsHi = v.guess.optionsHi.map((opt, idx) =>
    `<button type="button" class="check__opt" data-visual-guess-opt="${idx}" data-correct="${idx === v.guess.correct ? "1" : "0"}">${esc(opt)}</button>`
  ).join("");
  const guessOptsEn = v.guess.optionsEn.map((opt, idx) =>
    `<button type="button" class="check__opt" data-visual-guess-opt="${idx}" data-correct="${idx === v.guess.correct ? "1" : "0"}">${esc(opt)}</button>`
  ).join("");

  const specPayload = JSON.stringify({
    slug: v.slug,
    kind: v.kind,
    steps: v.steps,
  }).replace(/</g, "\\u003c");

  const main = `<article class="doc visual-doc">
      <p class="kicker"><a href="../">${bi("Visual Algorithms", "Visual Algorithms")}</a> · #${String(v.order).padStart(2, "0")} · ${esc(v.topic)}</p>
      <h1>${bi(v.titleHi, v.titleEn)}</h1>
      <p class="lede">${bi(v.summaryHi, v.summaryEn)}</p>
      <div class="visual-top-actions">
        <a class="btn btn--ghost" href="../../course/dsa/${esc(v.chapter)}/">${bi("Chapter padho: " + v.chapterLabelHi, "Read chapter: " + v.chapterLabelEn)}</a>
        <span class="visual-card__done" data-visual-badge="${esc(v.slug)}" hidden>${bi("Dekh liya ✓", "Watched ✓")}</span>
      </div>

      ${visualPlayerHtml(v)}

      <section class="visual-interview">
        <h2>${bi("Interview me kaise bolo (3 lines)", "How to explain in an interview (3 lines)")}</h2>
        <ol class="lang-hi">${v.interviewHi.map((line) => `<li>${esc(line)}</li>`).join("")}</ol>
        <ol class="lang-en">${v.interviewEn.map((line) => `<li>${esc(line)}</li>`).join("")}</ol>
      </section>

      <section class="visual-practice">
        <h2>${bi("Ek practice sawal", "One practice check")}</h2>
        <p><span class="lang-hi">${esc(v.practice.qHi)}</span><span class="lang-en">${esc(v.practice.qEn)}</span></p>
        <details class="note answer">
          <summary><span class="lang-hi">Jawab dikhao</span><span class="lang-en">Show answer</span></summary>
          <div class="answer__body prose"><p><span class="lang-hi">${esc(v.practice.aHi)}</span><span class="lang-en">${esc(v.practice.aEn)}</span></p></div>
        </details>
      </section>

      ${pager(
        prev ? { href: `../${prev.slug}/`, label: "Previous", title: prev.titleEn } : null,
        next ? { href: `../${next.slug}/`, label: "Next", title: next.titleEn } : null,
      )}
    </article>`;

  return layout({
    title: `${v.titleHi} — Visual Algorithm`,
    description: v.summaryHi,
    titleEn: `${v.titleEn} — Visual Algorithm`,
    descriptionEn: v.summaryEn,
    depth: 2,
    active: "visual",
    path: `visual/${v.slug}/`,
    ogType: "article",
    breadcrumbs: [{ name: "Home", path: "" }, { name: "Visual", path: "visual/" }, { name: v.titleEn, path: `visual/${v.slug}/` }],
    main,
  });
}

export function renderTournament() {
  const main = `<header class="page-head">
      <p class="kicker">1-to-1 Tournament</p>
      <h1><span class="lang-hi">Bot ke saath 10-sawal interview match</span><span class="lang-en">10-question timed match vs ByteBot</span></h1>
      <p class="lede"><span class="lang-hi">Java, DSA, aur SQL ke 10 sawal, har sawal par 15 second ka timer. Galat jawab ke baad seedha chapter link se revise karo.</span><span class="lang-en">10 Java, DSA, and SQL questions with a 15-second timer per question. Review wrong answers with direct chapter links.</span></p>
    </header>
    <section class="tourney" data-tournament data-bank="../tournament-bank.json" data-root="../">
      <div class="tourney__stats" data-tourney-stats hidden>
        <div class="tourney__stat"><span class="muted">${bi("Din lagatar", "Daily streak")}</span><strong data-tourney-streak>0</strong></div>
        <div class="tourney__stat"><span class="muted">${bi("Best score", "Personal best")}</span><strong data-tourney-best>0 / 10</strong></div>
        <div class="tourney__stat"><span class="muted">${bi("Khele gaye match", "Matches played")}</span><strong data-tourney-played>0</strong></div>
      </div>

      <div class="tourney__lobby" data-tourney-lobby>
        <h2>${bi("Bot level chuno", "Choose opponent level")}</h2>
        <div class="tourney__levels">
          <button type="button" class="tourney__level is-selected" data-tourney-level="EASY" aria-pressed="true">
            <strong>ByteBot · Rookie</strong>
            <span class="badge">Easy · ~55%</span>
            <span class="muted">${bi("Shuruat aur basics ke liye", "Warmup & core fundamentals")}</span>
          </button>
          <button type="button" class="tourney__level" data-tourney-level="MEDIUM" aria-pressed="false">
            <strong>ByteBot · SDE-1</strong>
            <span class="badge">Medium · ~72%</span>
            <span class="muted">${bi("Interview pressure practice", "Real interview speed drill")}</span>
          </button>
          <button type="button" class="tourney__level" data-tourney-level="HARD" aria-pressed="false">
            <strong>ByteBot · Principal</strong>
            <span class="badge">Hard · ~85%</span>
            <span class="muted">${bi("Tez aur edge-case focus", "Fast edge-case challenge")}</span>
          </button>
        </div>
        <div class="actions">
          <button type="button" class="btn btn--hero" data-tourney-start>${bi("Match shuru karo →", "Start 10-question match →")}</button>
        </div>
        <p class="muted tourney__source" data-tourney-source></p>
      </div>

      <div class="tourney__arena" data-tourney-arena hidden>
        <div class="tourney__scoreboard">
          <div class="tourney__player">
            <span>${bi("Aap", "You")}</span>
            <strong data-tourney-you-score>0</strong>
            <div class="meter"><span data-tourney-you-bar style="width:0%"></span></div>
          </div>
          <div class="tourney__timer-wrap">
            <span data-tourney-progress>1 / 10</span>
            <strong class="tourney__timer" data-tourney-timer>15s</strong>
          </div>
          <div class="tourney__player tourney__player--bot">
            <span data-tourney-bot-name>ByteBot</span>
            <strong data-tourney-bot-score>0</strong>
            <div class="meter"><span data-tourney-bot-bar style="width:0%"></span></div>
          </div>
        </div>
        <p class="tourney__bot-pulse muted" data-tourney-bot-status aria-live="polite"></p>
        <div class="tourney__qbox">
          <p class="kicker" data-tourney-qmeta></p>
          <h2 class="tourney__q" data-tourney-q></h2>
          <div class="quiz-opts" data-tourney-opts></div>
        </div>
      </div>

      <div class="tourney__result" data-tourney-result hidden>
        <div class="tourney__banner" data-tourney-banner></div>
        <div class="actions">
          <button type="button" class="btn" data-tourney-again>${bi("Naya match khelo", "Play again")}</button>
        </div>
        <h3>${bi("Galat sawal aur chapter review", "Answer review & chapter links")}</h3>
        <ul class="tourney__review" data-tourney-review></ul>
      </div>

      <section class="tourney__lb" data-tourney-lb>
        <h2>${bi("Aapka Best Score", "Your Best Scores")}</h2>
        <div class="tourney__lb-list" data-tourney-lb-list><p class="muted">${bi("Pehla match khelte hi score yahan dikhega.", "Finish your first match to record your best score.")}</p></div>
      </section>
    </section>`;

  return layout({
    title: "1-to-1 Tournament — Learn",
    description: "Timed 10-question Java, DSA, and SQL tournament against ByteBot with instant chapter revision links.",
    titleEn: "1-to-1 Tournament — Learn",
    descriptionEn: "Timed 10-question Java, DSA, and SQL tournament against ByteBot with instant chapter revision links.",
    depth: 1,
    active: "tournament",
    path: "tournament/",
    ogType: "website",
    breadcrumbs: [{ name: "Home", path: "" }, { name: "Tournament", path: "tournament/" }],
    main,
  });
}

export function renderGd() {
  const topicsPayload = JSON.stringify(GD_TOPICS).replace(/</g, "\\u003c");
  const main = `<header class="page-head">
      <p class="kicker">AI Group Discussion</p>
      <h1><span class="lang-hi">English bolne aur GD round ki roz practice</span><span class="lang-en">Daily Group Discussion &amp; English clarity practice</span></h1>
      <p class="lede"><span class="lang-hi">TCS, Infosys, aur product interviews ke liye: topic chuno, 3 AI participants ke saath likh kar debate karo, aur points + English galtiyon par feedback pao.</span><span class="lang-en">Pick a topic, debate with 3 AI participants in a timed chat, and get actionable points + English clarity feedback.</span></p>
    </header>
    <section class="gd" data-gd data-root="../">
      <div class="gd__setup" data-gd-setup>
        <div class="gd__start-bar">
          <div class="gd__selected-box">
            <span class="kicker">${bi("Chuna hua topic", "Selected topic")}</span>
            <strong data-gd-selected-title></strong>
          </div>
          <div class="gd__start-actions">
            <div class="gd__duration" role="group" aria-label="Duration">
              <button type="button" class="goal-pill" data-gd-mins="5" aria-pressed="true">5 min</button>
              <button type="button" class="goal-pill" data-gd-mins="10" aria-pressed="false">10 min</button>
            </div>
            <button type="button" class="btn btn--hero" data-gd-start>${bi("GD shuru karo →", "Start GD session →")}</button>
          </div>
        </div>
        <p class="muted" data-gd-limit-note></p>
        <button type="button" class="gd__today" data-gd-today></button>
        <div class="gd__controls-row">
          <div class="gd__cats" role="group" aria-label="Topic category">
            <button type="button" class="goal-pill" data-gd-cat="ALL" aria-pressed="true">${bi("Sab (50)", "All (50)")}</button>
            <button type="button" class="goal-pill" data-gd-cat="Technology" aria-pressed="false">Technology</button>
            <button type="button" class="goal-pill" data-gd-cat="Society" aria-pressed="false">Society</button>
            <button type="button" class="goal-pill" data-gd-cat="Workplace" aria-pressed="false">Workplace</button>
          </div>
        </div>
        <div class="gd__topic-grid" data-gd-topics></div>
      </div>

      <div class="gd__room" data-gd-room hidden>
        <div class="gd__room-head">
          <div>
            <p class="kicker" data-gd-room-cat></p>
            <h2 data-gd-room-title></h2>
          </div>
          <div class="gd__room-tools">
            <strong class="tourney__timer" data-gd-timer>05:00</strong>
            <button type="button" class="tool" data-gd-hint-btn aria-expanded="false">${bi("💡 Hint (Points)", "💡 Hint (Points)")}</button>
            <button type="button" class="btn btn--ghost" data-gd-finish>${bi("Finish & Score", "Finish & Score")}</button>
          </div>
        </div>
        <aside class="gd__hints" data-gd-hints hidden></aside>
        <div class="gd__chat" data-gd-chat aria-live="polite"></div>
        <form class="gd__form" data-gd-form>
          <textarea data-gd-input rows="2" placeholder="Write your point in clear English (e.g., I agree with Aarav because...)..." data-placeholder-hi="Apna point saaf English me likho (jaise: In my view, for example...)..." data-placeholder-en="Write your point in clear English (e.g., In my view, for example...)..." required></textarea>
          <button type="submit" class="btn">${bi("Bolo / Send", "Send")}</button>
        </form>
      </div>

      <div class="gd__report" data-gd-report hidden></div>

      <section class="gd__history">
        <h2>${bi("Purane GD & Sudhaar", "Past GD Sessions")}</h2>
        <div data-gd-history-list><p class="muted">${bi("Abhi koi GD record nahi hai.", "No completed GD sessions yet.")}</p></div>
      </section>
      <script type="application/json" data-gd-topics-json>${topicsPayload}</script>
    </section>`;

  return layout({
    title: "AI Group Discussion — Learn",
    description: "50-topic AI Group Discussion practice room with multi-persona debate, hints, English corrections, and score history.",
    titleEn: "AI Group Discussion — Learn",
    descriptionEn: "50-topic AI Group Discussion practice room with multi-persona debate, hints, English corrections, and score history.",
    depth: 1,
    active: "gd",
    path: "gd/",
    ogType: "website",
    breadcrumbs: [{ name: "Home", path: "" }, { name: "GD", path: "gd/" }],
    main,
  });
}

export function cleanGenerated() {
  for (const relPath of ["index.html", "search-index.json", "tournament-bank.json", "course", "blog", "search", "cram", "visual", "tournament", "gd", "assets"]) {
    fs.rmSync(path.join(ROOT, relPath), { recursive: true, force: true });
  }
  fs.rmSync(path.join(ROOT, "labs", "index.html"), { force: true });
}

export function loadSyllabus() {
  const dir = path.join(ROOT, "syllabus", "sections");
  const tracksPath = path.join(ROOT, "syllabus", "tracks.json");
  if (!fs.existsSync(dir) || !fs.existsSync(tracksPath)) {
    return JSON.parse(fs.readFileSync(path.join(ROOT, "syllabus.json"), "utf8"));
  }
  const tracks = JSON.parse(fs.readFileSync(tracksPath, "utf8")).tracks;
  const trackById = new Map(tracks.map((track, index) => [track.id, { ...track, order: index }]));
  const sections = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => {
      const section = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
      const track = trackById.get(section.track) || { id: section.track || "sde", title: section.track || "SDE", blurb: "", blurbEn: "", order: 99 };
      return {
        ...section,
        trackId: track.id,
        trackTitle: track.title,
        trackBlurb: track.blurb || "",
        trackBlurbEn: track.blurbEn || track.blurb || "",
        trackOrder: track.order,
      };
    })
    .sort((a, b) => a.trackOrder - b.trackOrder || (a.order || 0) - (b.order || 0) || a.id.localeCompare(b.id));
  return { tracks, sections };
}

export function groupByTrack(sections) {
  const groups = [];
  for (const section of sections) {
    const id = section.trackId || "sde";
    let group = groups.find((item) => item.id === id);
    if (!group) {
      group = {
        id,
        title: section.trackTitle || "SDE",
        blurb: section.trackBlurb || "",
        blurbEn: section.trackBlurbEn || "",
        sections: [],
      };
      groups.push(group);
    }
    group.sections.push(section);
  }
  return groups;
}


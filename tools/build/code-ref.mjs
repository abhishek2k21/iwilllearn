// :::code-ref directive — embed exact lines from a repo file at build time.
//
// Syntax (single line, no closing :::):
//   :::code-ref api/src/main/java/.../RefreshTokenService.java#L85-L111 "revokeFamily"
//   :::code-ref path/to/File.java#L40        (single line)
//   :::code-ref path/to/File.java            (whole file)
//
// The optional quoted anchor is a drift guard: the build fails if the anchor
// substring is not inside the referenced range, so silent line drift in the
// source file breaks the build instead of quietly teaching the wrong lines.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./config.mjs";

export const CODE_REF_GITHUB_BASE = "https://github.com/abhishek2k21/iwilllearn/blob/main/";

const LANG_BY_EXT = {
  ".java": "java",
  ".sql": "sql",
  ".yml": "yaml",
  ".yaml": "yaml",
  ".xml": "xml",
  ".json": "json",
  ".js": "js",
  ".mjs": "js",
  ".ts": "ts",
  ".sh": "bash",
  ".properties": "text",
  ".md": "text",
};

export function parseCodeRefSpec(spec) {
  const match = String(spec).trim().match(/^(\S+?)(?:#L(\d+)(?:-L(\d+))?)?(?:\s+"([^"]*)")?$/);
  if (!match) return null;
  const [, filePath, startRaw, endRaw, anchor] = match;
  const start = startRaw ? Number(startRaw) : null;
  const end = endRaw ? Number(endRaw) : start;
  return { path: filePath, start, end, anchor: anchor || "" };
}

export function codeRefLang(filePath) {
  return LANG_BY_EXT[path.extname(filePath).toLowerCase()] || "text";
}

export function codeRefUrl(block) {
  const fragment = block.start == null
    ? ""
    : block.end != null && block.end !== block.start
      ? `#L${block.start}-L${block.end}`
      : `#L${block.start}`;
  return `${CODE_REF_GITHUB_BASE}${block.path}${fragment}`;
}

// Returns { text, lang, url, start, end } or { error }.
export function resolveCodeRef(block) {
  const label = `:::code-ref ${block.path}${block.start == null ? "" : `#L${block.start}${block.end !== block.start ? `-L${block.end}` : ""}`}`;
  if (path.isAbsolute(block.path) || block.path.split("/").includes("..")) {
    return { error: `${label}: path must be repo-relative and stay inside the repo` };
  }
  const full = path.join(ROOT, block.path);
  if (!full.startsWith(ROOT + path.sep)) {
    return { error: `${label}: path escapes the repo root` };
  }
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
    return { error: `${label}: file not found (${block.path}) — fix the path or restore the file` };
  }
  const lines = fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n").split("\n");
  // A trailing newline makes the last split entry ""; it is not a real line.
  const total = lines.length && lines[lines.length - 1] === "" ? lines.length - 1 : lines.length;
  const start = block.start == null ? 1 : block.start;
  const end = block.end == null ? total : block.end;
  if (start < 1 || end < start) {
    return { error: `${label}: invalid line range L${start}-L${end}` };
  }
  if (end > total) {
    return { error: `${label}: line range L${start}-L${end} is out of bounds — ${block.path} has ${total} lines` };
  }
  const text = lines.slice(start - 1, end).join("\n");
  if (!text.trim()) {
    return { error: `${label}: referenced range L${start}-L${end} is empty` };
  }
  if (block.anchor && !text.includes(block.anchor)) {
    return {
      error: `${label}: anchor "${block.anchor}" not found in L${start}-L${end} of ${block.path} — the file drifted; update the line range or the anchor`,
    };
  }
  return { text, lang: codeRefLang(block.path), url: codeRefUrl(block), start, end };
}

export function validateCodeRefs(blocks) {
  const errors = [];
  for (const block of blocks) {
    if (block.type !== "code-ref") continue;
    const resolved = resolveCodeRef(block);
    if (resolved.error) errors.push(resolved.error);
  }
  return errors;
}

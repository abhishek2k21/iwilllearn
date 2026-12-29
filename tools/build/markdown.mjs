// Extracted mechanically from build.mjs — no behaviour change.
import { parseCodeRefSpec } from "./code-ref.mjs";

export function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function parseScalar(raw) {
  const value = raw.trim();
  if (value.startsWith("[") && value.endsWith("]")) {
    return value
      .slice(1, -1)
      .split(",")
      .map((part) => part.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean);
  }
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

export function parseFrontMatter(raw) {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!text.startsWith("---\n")) {
    throw new Error("missing front matter (file must start with ---)");
  }
  const end = text.indexOf("\n---\n", 4);
  if (end === -1) throw new Error("front matter is not closed with ---");
  const data = {};
  let nestedKey = null;
  for (const line of text.slice(4, end).split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const nested = line.match(/^\s{2,}([A-Za-z0-9_-]+):\s*(.*)$/);
    if (nested && nestedKey) {
      data[nestedKey][nested[1]] = parseScalar(nested[2]);
      continue;
    }
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!match) throw new Error(`bad front matter line: ${line}`);
    if (match[2].trim() === "") {
      // Nested block, e.g. interview: followed by indented prompt/junior/senior.
      data[match[1]] = {};
      nestedKey = match[1];
    } else {
      data[match[1]] = parseScalar(match[2]);
      nestedKey = null;
    }
  }
  if (!Array.isArray(data.tags)) data.tags = data.tags ? [String(data.tags)] : [];
  return { data, body: text.slice(end + 5).replace(/^\n/, "") };
}

export function isBlockStart(line) {
  return (
    line.startsWith("```") ||
    line.trim() === ":::qa" ||
    line.trim() === ":::steps" ||
    line.trim() === ":::company" ||
    line.trim() === ":::diagram" ||
    line.trim() === ":::speak" ||
    line.trim() === ":::answer" ||
    line.trim() === ":::check" ||
    line.trim() === ":::fix" ||
    line.trim().startsWith(":::code-ref ") ||
    /^#{1,4}\s+/.test(line) ||
    /^---+$/.test(line.trim()) ||
    /^\*\*\*+$/.test(line.trim()) ||
    line.startsWith(">") ||
    /^[-*]\s+/.test(line) ||
    /^\d+\.\s+/.test(line)
  );
}

export function splitRow(line) {
  let cells = line.trim();
  if (cells.startsWith("|")) cells = cells.slice(1);
  if (cells.endsWith("|")) cells = cells.slice(0, -1);
  const out = [];
  let buf = "";
  for (let i = 0; i < cells.length; i += 1) {
    if (cells[i] === "\\" && cells[i + 1] === "|") {
      buf += "|";
      i += 1;
      continue;
    }
    if (cells[i] === "|") {
      out.push(buf.trim());
      buf = "";
      continue;
    }
    buf += cells[i];
  }
  out.push(buf.trim());
  return out;
}

export function tableShapeErrors(blocks) {
  const errors = [];
  for (const block of blocks) {
    if (block.type !== "table") continue;
    const width = block.header.length;
    block.rows.forEach((row, index) => {
      if (row.length !== width) {
        errors.push(`table row ${index + 1} has ${row.length} cells, header has ${width} (a | inside a cell must be written as \\|)`);
      }
    });
  }
  return errors;
}

export function isTableStart(lines, index) {
  if (!lines[index].includes("|") || index + 1 >= lines.length) return false;
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index + 1]);
}

export function parseBlocks(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const fence = line.match(/^```([A-Za-z0-9_-]*)(?:\s+(.*))?$/);
    if (fence) {
      const lang = fence[1] || "";
      const meta = (fence[2] || "").trim();
      const buf = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) {
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", lang, meta, text: buf.join("\n").replace(/\n$/, "") });
      continue;
    }

    if (line.trim().startsWith(":::code-ref ")) {
      const spec = line.trim().slice(":::code-ref ".length);
      const parsed = parseCodeRefSpec(spec);
      if (!parsed) {
        throw new Error(`bad :::code-ref line: ${line.trim()} (want :::code-ref path#Lstart-Lend "anchor")`);
      }
      blocks.push({ type: "code-ref", ...parsed });
      i += 1;
      continue;
    }

    if (line.trim() === ":::qa") {
      const buf = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ":::") {
        buf.push(lines[i]);
        i += 1;
      }
      if (i >= lines.length) throw new Error("a :::qa block is not closed with :::");
      i += 1;
      const sep = buf.findIndex((row) => row.trim() === "---");
      if (sep === -1) throw new Error("a :::qa block needs a --- line between question and answer");
      blocks.push({
        type: "qa",
        question: buf.slice(0, sep).join("\n").trim(),
        answer: buf.slice(sep + 1).join("\n").trim(),
      });
      continue;
    }

    if (line.trim() === ":::answer") {
      const buf = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ":::") {
        buf.push(lines[i]);
        i += 1;
      }
      if (i >= lines.length) throw new Error("a :::answer block is not closed with :::");
      i += 1;
      blocks.push({ type: "answer", text: buf.join("\n").trim() });
      continue;
    }

    if (line.trim() === ":::check") {
      const buf = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ":::") {
        buf.push(lines[i]);
        i += 1;
      }
      if (i >= lines.length) throw new Error("a :::check block is not closed with :::");
      i += 1;
      let question = "";
      let why = "";
      const options = [];
      for (const row of buf) {
        const qMatch = row.match(/^Q:\s*(.+)$/);
        const optMatch = row.match(/^-\s*\[([ xX])\]\s*(.+)$/);
        const whyMatch = row.match(/^Why:\s*(.+)$/);
        if (qMatch) question = qMatch[1].trim();
        else if (optMatch) options.push({ correct: optMatch[1].toLowerCase() === "x", text: optMatch[2].trim() });
        else if (whyMatch) why = whyMatch[1].trim();
      }
      if (!question) throw new Error("a :::check block needs a Q: line");
      if (options.length < 2) throw new Error("a :::check block needs at least 2 options");
      if (!options.some((o) => o.correct)) throw new Error("a :::check block needs a [x] correct option");
      if (!why) throw new Error("a :::check block needs a Why: line");
      blocks.push({ type: "check", question, options, why });
      continue;
    }

    if (line.trim() === ":::fix") {
      const buf = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ":::") {
        buf.push(lines[i]);
        i += 1;
      }
      if (i >= lines.length) throw new Error("a :::fix block is not closed with :::");
      i += 1;
      let task = "";
      let hint = "";
      let why = "";
      let expected = "";
      let stdin = null;
      let inCode = false;
      const codeLines = [];
      for (const row of buf) {
        if (inCode) {
          codeLines.push(row);
          continue;
        }
        if (/^Code:\s*$/.test(row)) {
          inCode = true;
          continue;
        }
        const m = row.match(/^(Task|Hint|Why|Expected|Stdin):\s*(.*)$/);
        if (m) {
          const key = m[1];
          const val = m[2].trim();
          if (key === "Task") task = val;
          else if (key === "Hint") hint = val;
          else if (key === "Why") why = val;
          else if (key === "Expected") expected = val;
          else if (key === "Stdin") stdin = val;
        }
      }
      const code = codeLines.join("\n").trim();
      if (!task) throw new Error("a :::fix block needs a Task: line");
      if (!hint) throw new Error("a :::fix block needs a Hint: line");
      if (!why) throw new Error("a :::fix block needs a Why: line");
      if (!expected) throw new Error("a :::fix block needs an Expected: line");
      if (!code) throw new Error("a :::fix block needs a Code: section");
      blocks.push({ type: "fix", task, hint, why, expected, stdin, code });
      continue;
    }

    if (line.trim() === ":::speak") {
      const buf = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ":::") {
        buf.push(lines[i]);
        i += 1;
      }
      if (i >= lines.length) throw new Error("a :::speak block is not closed with :::");
      i += 1;
      let voice = "en-US";
      const linesOut = [];
      for (const row of buf) {
        const voiceMatch = row.match(/^voice:\s*(.*)$/);
        const lineMatch = row.match(/^line:\s*(.*)$/);
        if (voiceMatch) voice = voiceMatch[1].trim() || "en-US";
        else if (lineMatch) {
          const parts = lineMatch[1].split("|");
          const say = (parts[0] || "").trim();
          const gloss = parts.slice(1).join("|").trim();
          if (say) linesOut.push({ say, gloss });
        }
      }
      if (!linesOut.length) throw new Error("a :::speak block needs at least one line:");
      blocks.push({ type: "speak", voice, lines: linesOut });
      continue;
    }

    if (line.trim() === ":::diagram") {
      const buf = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ":::") {
        buf.push(lines[i]);
        i += 1;
      }
      if (i >= lines.length) throw new Error("a :::diagram block is not closed with :::");
      i += 1;
      const diagram = { type: "diagram", title: "", caption: "", lanes: [], nodes: [], links: [] };
      for (const row of buf) {
        const match = row.match(/^(title|caption|lane|node|link):\s*(.*)$/);
        if (!match) continue;
        const value = match[2].trim();
        if (match[1] === "title") diagram.title = value;
        else if (match[1] === "caption") diagram.caption = value;
        else if (match[1] === "lane") {
          diagram.lanes.push(value.split("|").map((part) => part.trim()).filter(Boolean));
        } else if (match[1] === "node") {
          const parts = value.split("|").map((part) => part.trim());
          diagram.nodes.push({ id: parts[0] || "", label: parts[1] || parts[0] || "", parent: parts[2] || "" });
        } else if (match[1] === "link") {
          const parts = value.split("|").map((part) => part.trim());
          diagram.links.push({ from: parts[0] || "", to: parts[1] || "", label: parts[2] || "" });
        }
      }
      blocks.push(diagram);
      continue;
    }

    if (line.trim() === ":::steps" || line.trim() === ":::company") {
      const kind = line.trim() === ":::steps" ? "steps" : "company";
      const buf = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ":::") {
        buf.push(lines[i]);
        i += 1;
      }
      if (i >= lines.length) throw new Error(`a ::: ${kind} block is not closed with :::`);
      i += 1;
      const fields = {};
      const steps = [];
      for (const row of buf) {
        const match = row.match(/^(title|subtitle|nodes|captions|pill|step|name|hi|en|url):\s*(.*)$/);
        if (!match) continue;
        const key = match[1];
        const value = match[2].trim();
        if (key === "step") {
          const parts = value.split("|").map((part) => part.trim());
          const head = parts[0] || "";
          const detail = parts[1] || "";
          let focus = null;
          if (parts.length > 2 && parts[2] !== "") {
            const raw = parts[2].replace(/^focus:\s*/i, "");
            const parsed = Number(raw);
            if (Number.isInteger(parsed)) focus = parsed;
          }
          steps.push({ title: head, line: detail, focus });
        } else if (key === "nodes" || key === "captions") {
          fields[key] = value.split("|").map((part) => part.trim()).filter(Boolean);
        } else {
          fields[key] = value;
        }
      }
      if (kind === "steps") {
        const pill = String(fields.pill || "");
        const [pillKind, pillText] = pill.split("|").map((part) => part.trim());
        blocks.push({
          type: "steps",
          title: fields.title || "",
          subtitle: fields.subtitle || "",
          nodes: fields.nodes || [],
          captions: fields.captions || [],
          pillKind: pillText ? pillKind : "ok",
          pill: pillText || pillKind || "",
          steps,
        });
      } else {
        blocks.push({
          type: "company",
          name: fields.name || "",
          hi: fields.hi || "",
          en: fields.en || "",
          url: fields.url || "",
        });
      }
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*?)\s*#*$/);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1].length,
        text: heading[2].trim(),
      });
      i += 1;
      continue;
    }

    if (/^---+$/.test(line.trim()) || /^\*\*\*+$/.test(line.trim())) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const buf = [];
      while (i < lines.length && (lines[i].startsWith(">") || lines[i].trim() === "")) {
        if (lines[i].trim() === "") {
          if (i + 1 < lines.length && lines[i + 1].startsWith(">")) {
            buf.push("");
            i += 1;
            continue;
          }
          break;
        }
        buf.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "quote", text: buf.join("\n").trim() });
      continue;
    }

    if (isTableStart(lines, i)) {
      const header = splitRow(lines[i]);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: "table", header, rows });
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const start = Number(line.match(/^(\d+)\./)[1]);
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ol", start, items });
      continue;
    }

    const buf = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() !== "" && !isBlockStart(lines[i]) && !isTableStart(lines, i)) {
      buf.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: "p", text: buf.join(" ") });
  }
  return blocks;
}


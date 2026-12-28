// Extracted mechanically from build.mjs — no behaviour change.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./config.mjs";
import { rel } from "./renderer.mjs";

// Hinglish query support: stop words (kaise/kya/samjhao...) are dropped and
// topic aliases + common misspellings expand to the English terms the index
// uses. Index itself is unchanged. KEEP IN SYNC with src/site.js (browser copy);
// checkSearchRanking below exercises the key cases at build time.
export const SEARCH_STOP = new Set(["vs", "and", "the", "a", "an", "of", "or", "to", "in", "for", "kaise", "kya", "hai", "hain", "hota", "hoti", "hote", "samjhao", "samjha", "batao", "bata", "matlab", "kyun", "kyu", "kyunki", "kab", "kaun", "konsa", "kaunsa", "wala", "wali", "wale", "mein", "me", "se", "ko", "ka", "ki", "ke", "aur", "bhi", "nahi", "nhi", "kaam", "karna", "karta", "karti", "karte", "karo", "karke", "hoga", "hogi", "tha", "thi", "ye", "yeh", "wo", "woh", "is", "us", "ek", "do", "teen", "par", "per", "tak", "liye", "bina", "sakte", "sakta", "chahiye", "please", "explain", "meaning", "define", "definition", "example", "examples", "tutorial", "hindi", "hinglish"]);

export const SEARCH_ALIASES = {
  "dhaga": ["thread"], "dhaaga": ["thread"], "taala": ["locks"], "tala": ["locks"], "kataar": ["queue"],
  "qataar": ["queue"], "bhandar": ["database", "storage"], "godam": ["storage", "database"],
  "dabba": ["object", "box"], "khana": ["table", "row"], "soochi": ["list"], "suchi": ["list"],
  "kram": ["order", "sort"], "chhantna": ["sort"], "khoj": ["search"], "dhoondhna": ["search"],
  "dhundna": ["search"], "jodna": ["join", "connect"], "todna": ["break", "split"],
  "band": ["close", "lock"], "khula": ["open"], "raasta": ["path", "route"], "rasta": ["path", "route"],
  "naksha": ["map", "diagram"], "tasveer": ["image", "diagram"], "suraksha": ["security"],
  "gupt": ["private", "secret"], "chabi": ["key"], "chaabi": ["key"], "darwaza": ["port", "gateway"],
  "pul": ["bridge"], "bheed": ["load", "traffic"], "bhaar": ["load"], "gati": ["speed", "performance"],
  "tez": ["fast", "performance"], "dheema": ["slow"], "yaad": ["memory", "cache"], "yaaddasht": ["memory"],
  "sangrah": ["collection", "storage"], "samooh": ["group", "collection"], "samuh": ["group", "collection"],
  "virasat": ["inheritance"], "vansh": ["inheritance"], "roop": ["polymorphism", "form"],
  "chhupana": ["encapsulation", "private"], "chupana": ["encapsulation"], "saral": ["simple"],
  "kathin": ["hard"], "galti": ["error", "exception"], "samay": ["time"], "jagah": ["space", "memory"],
  "aakar": ["size"], "ginati": ["count"], "jod": ["sum", "join"], "ghata": ["subtract"],
  "andar": ["inside", "internal"], "bahar": ["outside"], "upar": ["above", "top"],
  "neeche": ["below", "bottom"], "pehle": ["first"], "baad": ["after"], "saath": ["with", "together"],
  "alag": ["separate", "different"], "eksaath": ["concurrent", "parallel"], "bari": ["turn", "queue"],
  "intezaar": ["wait"], "rukna": ["wait", "block"], "chalna": ["run", "execute"],
  "banana": ["create", "build"], "mitana": ["delete"], "hatana": ["remove", "delete"],
  "badalna": ["update", "change"], "rakhna": ["store", "save"], "lena": ["get", "fetch"],
  "dena": ["send", "give"], "bhejna": ["send"], "aana": ["receive"], "jaanch": ["test"],
  "pariksha": ["test"], "sawaal": ["question", "interview"], "sawal": ["question", "interview"],
  "jawab": ["answer"], "naukri": ["job", "interview"], "tankhwah": ["salary"], "paisa": ["money", "payment"],
  "bhugtan": ["payment"], "hashmap": ["hashmap", "hash", "map"], "hashset": ["hashset", "hash", "set"],
  "arraylist": ["arraylist", "list"], "linkedlist": ["linked", "list"],
  "multithreading": ["multithreading", "thread"], "concurrency": ["concurrent", "thread"],
  "deadlock": ["deadlock", "lock"], "jwt": ["jwt", "token"], "oauth": ["oauth", "token"],
  "n+1": ["n+1"], "orm": ["jpa", "hibernate"], "di": ["dependency", "injection"],
  "ioc": ["dependency", "injection"], "gc": ["garbage", "collector"], "jvm": ["jvm", "virtual"],
  "k8s": ["kubernetes"], "db": ["database"], "sql": ["sql", "query"], "nosql": ["nosql", "database"],
  "api": ["api", "rest"], "rest": ["rest", "api"], "crud": ["crud", "create"],
  "auth": ["authentication", "security"], "login": ["authentication", "security"],
  "cache": ["cache", "caching"], "caching": ["caching", "cache"], "queue": ["queue"], "stack": ["stack"],
  "tree": ["tree"], "graph": ["graph"], "sort": ["sorting"], "sorting": ["sorting", "sort"],
  "search": ["search", "searching"], "index": ["index", "indexes"], "indexes": ["indexes", "index"],
  "transaction": ["transactions"], "transactions": ["transactions", "transaction"], "thread": ["thread"],
  "threads": ["thread"], "lock": ["lock", "locks"], "locks": ["locks", "lock"], "pool": ["pool", "pooling"],
  "docker": ["docker"], "kubernetes": ["kubernetes"], "kafka": ["kafka"], "redis": ["redis"],
  "spring": ["spring"], "boot": ["spring", "boot"], "seperate": ["separate"], "occurrance": ["occurrence"],
  "occurence": ["occurrence"], "multithreding": ["multithreading", "thread"],
  "syncronized": ["synchronized"], "synchronised": ["synchronized"], "polymorphisim": ["polymorphism"],
  "inheritence": ["inheritance"], "abstration": ["abstraction"], "encapslation": ["encapsulation"],
  "kubernetees": ["kubernetes"], "kubernates": ["kubernetes"], "dockar": ["docker"], "databse": ["database"],
  "databsae": ["database"], "authentification": ["authentication"], "authorisation": ["authorization"],
  "seperately": ["separately"], "recieve": ["receive"], "occured": ["occurred"],
  "enviroment": ["environment"], "dependancy": ["dependency"], "dependecy": ["dependency"],
  "transcation": ["transaction"], "transaciton": ["transaction"], "querry": ["query"], "querys": ["queries"],
  "algoritm": ["algorithm"], "algorythm": ["algorithm"], "recurrsion": ["recursion"],
  "recusion": ["recursion"], "itration": ["iteration"], "funtion": ["function"], "varible": ["variable"],
  "variabel": ["variable"], "clases": ["classes"], "interace": ["interface"], "exeption": ["exception"],
  "excepiton": ["exception"], "thred": ["thread"], "tread": ["thread"], "que": ["queue"], "stak": ["stack"],
  "arry": ["array"], "aray": ["array"], "sting": ["string"], "strign": ["string"], "objct": ["object"],
  "methord": ["method"], "contructor": ["constructor"], "staticc": ["static"], "privte": ["private"],
  "publc": ["public"], "abstarct": ["abstract"], "overiding": ["overriding"], "overlodding": ["overloading"],
  "microservise": ["microservices"], "microservises": ["microservices"], "contaner": ["container"],
  "containar": ["container"], "deploymnet": ["deployment"], "scalabilty": ["scalability"],
  "availabilty": ["availability"], "consistancy": ["consistency"], "partiton": ["partition"],
  "shardding": ["sharding"], "cach": ["cache"], "cahce": ["cache"], "indx": ["index"], "joim": ["join"],
  "normalizaton": ["normalization"], "normalisation": ["normalization"],
};

export function searchTokens(query) {
  const raw = query.toLowerCase().split(/[^a-z0-9+]+/).filter((word) => word && !SEARCH_STOP.has(word));
  const expanded = [];
  for (const word of raw) {
    for (const term of SEARCH_ALIASES[word] || [word]) {
      if (!expanded.includes(term)) expanded.push(term);
    }
  }
  return expanded;
}

export function searchWords(text) {
  return String(text || "").toLowerCase().split(/[^a-z0-9+]+/).filter(Boolean);
}

export function searchHits(token, text) {
  return searchWords(text).some((word) => word.includes(token));
}

export function searchExact(token, text) {
  return searchWords(text).includes(token);
}

export function searchScore(item, tokens) {
  const title = item.titleEn || item.title || "";
  const headings = item.headingsEn || item.headings || "";
  const body = `${item.summaryEn || item.summary || ""}\n${item.textEn || item.text || ""}`;
  let matched = 0;
  let points = 0;
  for (const token of tokens) {
    if (searchExact(token, title)) {
      matched += 1;
      points += 100;
    } else if (searchHits(token, title)) {
      matched += 1;
      points += 70;
    } else if (searchExact(token, headings)) {
      matched += 1;
      points += 40;
    } else if (searchHits(token, headings)) {
      matched += 1;
      points += 25;
    } else if (searchHits(token, body)) {
      matched += 1;
      points += 10;
    }
  }
  if (!matched) return -1;
  // Short, focused titles (Encapsulation) beat long ones mentioning the term.
  points += Math.max(0, 10 - searchWords(title).length);
  return matched * 1000 + points;
}

export function checkSearchRanking(items) {
  const expect = [
    ["primary key vs foreign", "keys-constraints"],
    ["gosling", "what-is-java"],
    ["binary sea", "binary-search"],
    ["dhaga kaise kaam karta hai", "thread"],
    ["kataar samjhao", "queue"],
    ["syncronized kya hai", "race-and-synchronized"],
    ["taala", "locks"],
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


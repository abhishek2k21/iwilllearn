(function () {
  "use strict";

  var root = document.documentElement;
  var toggle = document.querySelector("[data-theme-toggle]");
  var topBar = document.querySelector(".top");

  function esc(value) {
    return String(value).replace(/[&<>"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
    });
  }

  // Hinglish search: drop kaise/kya/samjhao-type stop words, expand topic
  // aliases (dhaga=thread, kataar=queue) and common misspellings to the
  // English terms in search-index.json. KEEP IN SYNC with tools/build/search.mjs.
  var SEARCH_STOP_WORDS = {};
  ["vs", "and", "the", "a", "an", "of", "or", "to", "in", "for", "kaise", "kya", "hai", "hain", "hota", "hoti", "hote", "samjhao", "samjha", "batao", "bata", "matlab", "kyun", "kyu", "kyunki", "kab", "kaun", "konsa", "kaunsa", "wala", "wali", "wale", "mein", "me", "se", "ko", "ka", "ki", "ke", "aur", "bhi", "nahi", "nhi", "kaam", "karna", "karta", "karti", "karte", "karo", "karke", "hoga", "hogi", "tha", "thi", "ye", "yeh", "wo", "woh", "is", "us", "ek", "do", "teen", "par", "per", "tak", "liye", "bina", "sakte", "sakta", "chahiye", "please", "explain", "meaning", "define", "definition", "example", "examples", "tutorial", "hindi", "hinglish"].forEach(function (w) { SEARCH_STOP_WORDS[w] = 1; });
  var SEARCH_ALIASES = {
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
    "sangrah": ["collection", "storage"], "samooh": ["group", "collection"],
    "samuh": ["group", "collection"], "virasat": ["inheritance"], "vansh": ["inheritance"],
    "roop": ["polymorphism", "form"], "chhupana": ["encapsulation", "private"], "chupana": ["encapsulation"],
    "saral": ["simple"], "kathin": ["hard"], "galti": ["error", "exception"], "samay": ["time"],
    "jagah": ["space", "memory"], "aakar": ["size"], "ginati": ["count"], "jod": ["sum", "join"],
    "ghata": ["subtract"], "andar": ["inside", "internal"], "bahar": ["outside"], "upar": ["above", "top"],
    "neeche": ["below", "bottom"], "pehle": ["first"], "baad": ["after"], "saath": ["with", "together"],
    "alag": ["separate", "different"], "eksaath": ["concurrent", "parallel"], "bari": ["turn", "queue"],
    "intezaar": ["wait"], "rukna": ["wait", "block"], "chalna": ["run", "execute"],
    "banana": ["create", "build"], "mitana": ["delete"], "hatana": ["remove", "delete"],
    "badalna": ["update", "change"], "rakhna": ["store", "save"], "lena": ["get", "fetch"],
    "dena": ["send", "give"], "bhejna": ["send"], "aana": ["receive"], "jaanch": ["test"],
    "pariksha": ["test"], "sawaal": ["question", "interview"], "sawal": ["question", "interview"],
    "jawab": ["answer"], "naukri": ["job", "interview"], "tankhwah": ["salary"],
    "paisa": ["money", "payment"], "bhugtan": ["payment"], "hashmap": ["hashmap", "hash", "map"],
    "hashset": ["hashset", "hash", "set"], "arraylist": ["arraylist", "list"],
    "linkedlist": ["linked", "list"], "multithreading": ["multithreading", "thread"],
    "concurrency": ["concurrent", "thread"], "deadlock": ["deadlock", "lock"], "jwt": ["jwt", "token"],
    "oauth": ["oauth", "token"], "n+1": ["n+1"], "orm": ["jpa", "hibernate"],
    "di": ["dependency", "injection"], "ioc": ["dependency", "injection"], "gc": ["garbage", "collector"],
    "jvm": ["jvm", "virtual"], "k8s": ["kubernetes"], "db": ["database"], "sql": ["sql", "query"],
    "nosql": ["nosql", "database"], "api": ["api", "rest"], "rest": ["rest", "api"],
    "crud": ["crud", "create"], "auth": ["authentication", "security"],
    "login": ["authentication", "security"], "cache": ["cache", "caching"], "caching": ["caching", "cache"],
    "queue": ["queue"], "stack": ["stack"], "tree": ["tree"], "graph": ["graph"], "sort": ["sorting"],
    "sorting": ["sorting", "sort"], "search": ["search", "searching"], "index": ["index", "indexes"],
    "indexes": ["indexes", "index"], "transaction": ["transactions"],
    "transactions": ["transactions", "transaction"], "thread": ["thread"], "threads": ["thread"],
    "lock": ["lock", "locks"], "locks": ["locks", "lock"], "pool": ["pool", "pooling"], "docker": ["docker"],
    "kubernetes": ["kubernetes"], "kafka": ["kafka"], "redis": ["redis"], "spring": ["spring"],
    "boot": ["spring", "boot"], "seperate": ["separate"], "occurrance": ["occurrence"],
    "occurence": ["occurrence"], "multithreding": ["multithreading", "thread"],
    "syncronized": ["synchronized"], "synchronised": ["synchronized"], "polymorphisim": ["polymorphism"],
    "inheritence": ["inheritance"], "abstration": ["abstraction"], "encapslation": ["encapsulation"],
    "kubernetees": ["kubernetes"], "kubernates": ["kubernetes"], "dockar": ["docker"],
    "databse": ["database"], "databsae": ["database"], "authentification": ["authentication"],
    "authorisation": ["authorization"], "seperately": ["separately"], "recieve": ["receive"],
    "occured": ["occurred"], "enviroment": ["environment"], "dependancy": ["dependency"],
    "dependecy": ["dependency"], "transcation": ["transaction"], "transaciton": ["transaction"],
    "querry": ["query"], "querys": ["queries"], "algoritm": ["algorithm"], "algorythm": ["algorithm"],
    "recurrsion": ["recursion"], "recusion": ["recursion"], "itration": ["iteration"],
    "funtion": ["function"], "varible": ["variable"], "variabel": ["variable"], "clases": ["classes"],
    "interace": ["interface"], "exeption": ["exception"], "excepiton": ["exception"], "thred": ["thread"],
    "tread": ["thread"], "que": ["queue"], "stak": ["stack"], "arry": ["array"], "aray": ["array"],
    "sting": ["string"], "strign": ["string"], "objct": ["object"], "methord": ["method"],
    "contructor": ["constructor"], "staticc": ["static"], "privte": ["private"], "publc": ["public"],
    "abstarct": ["abstract"], "overiding": ["overriding"], "overlodding": ["overloading"],
    "microservise": ["microservices"], "microservises": ["microservices"], "contaner": ["container"],
    "containar": ["container"], "deploymnet": ["deployment"], "scalabilty": ["scalability"],
    "availabilty": ["availability"], "consistancy": ["consistency"], "partiton": ["partition"],
    "shardding": ["sharding"], "cach": ["cache"], "cahce": ["cache"], "indx": ["index"], "joim": ["join"],
    "normalizaton": ["normalization"], "normalisation": ["normalization"],
  };
  function expandSearchTokens(query) {
    var raw = String(query || "").toLowerCase().split(/[^a-z0-9+]+/).filter(function (word) {
      return word && !SEARCH_STOP_WORDS[word];
    });
    var expanded = [];
    raw.forEach(function (word) {
      (SEARCH_ALIASES[word] || [word]).forEach(function (term) {
        if (expanded.indexOf(term) === -1) expanded.push(term);
      });
    });
    return expanded;
  }

  function syncTopHeight() {
    if (!topBar) return;
    var h = Math.ceil(topBar.getBoundingClientRect().height || topBar.offsetHeight || 68);
    if (h > 0) root.style.setProperty("--top-h", h + "px");
  }
  syncTopHeight();
  window.addEventListener("resize", syncTopHeight, { passive: true });
  if ("ResizeObserver" in window && topBar) {
    new ResizeObserver(syncTopHeight).observe(topBar);
  }

  function findScrollAnchor(container) {
    if (!container) return null;
    var nodes = container.querySelectorAll("h1, h2, h3, h4, p, li, figure, table, details, blockquote");
    var best = null;
    var bestDist = Infinity;
    var targetY = 88;
    for (var i = 0; i < nodes.length; i++) {
      var rect = nodes[i].getBoundingClientRect();
      if (rect.height === 0 && rect.width === 0) continue;
      if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
      var dist = Math.abs(rect.top - targetY);
      if (dist < bestDist) {
        bestDist = dist;
        best = { node: nodes[i], top: rect.top };
      }
    }
    return best;
  }

  function preserveLayoutScroll(mutate) {
    var startY = window.scrollY || root.scrollTop || 0;
    if (startY < 8) {
      mutate();
      return;
    }
    var mainEl = document.getElementById("main");
    var anchor = findScrollAnchor(mainEl);
    mutate();
    if (anchor && anchor.node && anchor.node.getClientRects().length) {
      var delta = anchor.node.getBoundingClientRect().top - anchor.top;
      if (Math.abs(delta) > 1) window.scrollBy(0, delta);
      window.requestAnimationFrame(function () {
        var delta2 = anchor.node.getBoundingClientRect().top - anchor.top;
        if (Math.abs(delta2) > 1) window.scrollBy(0, delta2);
      });
    } else {
      window.scrollTo(0, startY);
    }
  }

  function preserveLangScroll(prevLang, nextLang, mutate) {
    var startY = window.scrollY || root.scrollTop || 0;
    if (startY < 8 || prevLang === nextLang) {
      mutate();
      return;
    }
    var oldView = document.querySelector(".doc > .lang-" + prevLang);
    var newView = document.querySelector(".doc > .lang-" + nextLang);
    if (!oldView || !newView) {
      preserveLayoutScroll(mutate);
      return;
    }
    var oldHeads = Array.prototype.slice.call(oldView.querySelectorAll("h2, h3"));
    var oldRect = oldView.getBoundingClientRect();
    var viewOffset = startY - (oldRect.top + startY);
    var ratio = oldRect.height > 0 ? viewOffset / oldRect.height : 0;
    var headIdx = -1;
    var headTop = 0;
    var headFrac = 0;
    for (var i = 0; i < oldHeads.length; i++) {
      var r = oldHeads[i].getBoundingClientRect();
      if (r.top <= 120) {
        headIdx = i;
        headTop = r.top;
      } else {
        break;
      }
    }
    if (headIdx >= 0 && headIdx + 1 < oldHeads.length) {
      var curY = oldHeads[headIdx].getBoundingClientRect().top;
      var nxtY = oldHeads[headIdx + 1].getBoundingClientRect().top;
      if (nxtY > curY + 10) headFrac = (96 - curY) / (nxtY - curY);
    }
    mutate();
    var newHeads = Array.prototype.slice.call(newView.querySelectorAll("h2, h3"));
    if (headIdx >= 0 && headIdx < newHeads.length) {
      if (Math.abs(headTop) <= 140 || headIdx + 1 >= newHeads.length || newHeads.length !== oldHeads.length) {
        var newR = newHeads[headIdx].getBoundingClientRect();
        window.scrollBy(0, newR.top - headTop);
      } else {
        var cTop = newHeads[headIdx].getBoundingClientRect().top + (window.scrollY || 0);
        var nTop = newHeads[headIdx + 1].getBoundingClientRect().top + (window.scrollY || 0);
        var targetScroll = cTop + Math.max(0, Math.min(1, headFrac)) * (nTop - cTop) - 96;
        window.scrollTo(0, Math.max(0, targetScroll));
      }
    } else {
      var newRect = newView.getBoundingClientRect();
      var newTopDoc = newRect.top + (window.scrollY || 0);
      window.scrollTo(0, Math.max(0, newTopDoc + ratio * newRect.height));
    }
  }

  function isDark() {
    return root.getAttribute("data-theme") === "dark";
  }

  function paintToggle() {
    if (!toggle) return;
    var dark = isDark();
    var english = root.getAttribute("data-lang") === "en";
    toggle.removeAttribute("aria-pressed");
    var off = english ? toggle.getAttribute("data-en-off") : toggle.getAttribute("data-hi-off");
    var on = english ? toggle.getAttribute("data-en-on") : toggle.getAttribute("data-hi-on");
    toggle.textContent = dark ? (on || "Light mode") : (off || "Dark mode");
    toggle.setAttribute(
      "aria-label",
      dark
        ? (english ? "Switch to light mode" : "Roshni mode chalu karo")
        : (english ? "Switch to dark mode" : "Andhera mode chalu karo")
    );
  }

  paintToggle();

  function paintLang() {
    var english = root.getAttribute("data-lang") === "en";
    root.lang = english ? "en" : "hi-Latn";
    var title = root.getAttribute(english ? "data-title-en" : "data-title-hi");
    if (title) document.title = title;
    var desc = document.querySelector('meta[name="description"]');
    var descText = root.getAttribute(english ? "data-desc-en" : "data-desc-hi");
    if (desc && descText) desc.setAttribute("content", descText);
    function setMeta(selector, value) {
      var node = document.querySelector(selector);
      if (node && value) node.setAttribute("content", value);
    }
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', descText);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', descText);
    document.querySelectorAll("[data-lang-set]").forEach(function (button) {
      var on = button.getAttribute("data-lang-set") === (english ? "en" : "hi");
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  paintLang();
  document.querySelectorAll("[data-lang-set]").forEach(function (button) {
    button.addEventListener("click", function () {
      var prev = root.getAttribute("data-lang") === "en" ? "en" : "hi";
      var next = button.getAttribute("data-lang-set");
      preserveLangScroll(prev, next, function () {
        if (next === "en") root.setAttribute("data-lang", "en");
        else root.removeAttribute("data-lang");
        try {
          localStorage.setItem("learn-lang", next);
        } catch (error) {
          /* the toggle still applies for this page */
        }
        paintLang();
        paintToggle();
        paintReading();
        if (typeof paintDone === "function") paintDone();
        document.querySelectorAll("[data-placeholder-en]").forEach(function (field) {
          var englishNow = root.getAttribute("data-lang") === "en";
          field.setAttribute("placeholder", field.getAttribute(englishNow ? "data-placeholder-en" : "data-placeholder-hi") || "");
        });
        if (typeof window.__learnRerender === "function") window.__learnRerender();
        if (typeof window.__learnRenderQuiz === "function") window.__learnRenderQuiz();
        syncTopHeight();
      });
    });
  });

  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = isDark() ? "light" : "dark";
      if (next === "dark") root.setAttribute("data-theme", "dark");
      else root.removeAttribute("data-theme");
      try {
        localStorage.setItem("learn-theme", next);
      } catch (error) {
        /* storage can be blocked; the toggle still works for this page */
      }
      paintToggle();
    });
  }

  function englishNow() {
    return root.getAttribute("data-lang") === "en";
  }

  function paintControl(button, on, onKey, offKey) {
    if (!button) return;
    var english = englishNow();
    var key = (english ? "data-en-" : "data-hi-") + (on ? onKey : offKey);
    var label = button.getAttribute(key) || "";
    if (label) button.setAttribute("aria-label", label);
    button.querySelectorAll("span").forEach(function (span) {
      var spanKey = (span.classList.contains("lang-en") ? "data-en-" : "data-hi-") + (on ? onKey : offKey);
      var text = button.getAttribute(spanKey);
      if (text) span.textContent = text;
    });
  }

  function paintReading() {
    var sideBtn = document.querySelector("[data-sidebar-toggle]");
    var focusBtn = document.querySelector("[data-focus-toggle]");
    var hidden = root.classList.contains("sidebar-hidden");
    var focused = !!(document.fullscreenElement || root.classList.contains("focus-reading"));
    if (sideBtn) {
      sideBtn.setAttribute("aria-expanded", hidden ? "false" : "true");
      paintControl(sideBtn, hidden, "show", "hide");
    }
    if (focusBtn) {
      focusBtn.setAttribute("aria-pressed", focused ? "true" : "false");
      paintControl(focusBtn, focused, "exit", "enter");
    }
  }

  paintReading();

  var sideBtn = document.querySelector("[data-sidebar-toggle]");
  if (sideBtn) {
    sideBtn.addEventListener("click", function () {
      preserveLayoutScroll(function () {
        var hidden = !root.classList.contains("sidebar-hidden");
        root.classList.toggle("sidebar-hidden", hidden);
        try {
          localStorage.setItem("learn-sidebar", hidden ? "hidden" : "shown");
        } catch (error) {
          /* the choice still applies on this page */
        }
        paintReading();
      });
    });
  }

  var focusBtn = document.querySelector("[data-focus-toggle]");
  var focusExitFab = null;
  function ensureFocusFab() {
    if (focusExitFab || !document.querySelector(".doc")) return;
    focusExitFab = document.createElement("button");
    focusExitFab.type = "button";
    focusExitFab.className = "focus-exit-fab";
    focusExitFab.textContent = englishNow() ? "Exit focus (Esc)" : "Focus band karo (Esc)";
    focusExitFab.addEventListener("click", leaveFocus);
    document.body.appendChild(focusExitFab);
  }
  function leaveFocus() {
    preserveLayoutScroll(function () {
      root.classList.remove("focus-reading");
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      }
      paintReading();
      syncTopHeight();
      if (focusBtn) focusBtn.focus({ preventScroll: true });
    });
  }
  if (focusBtn) {
    ensureFocusFab();
    focusBtn.addEventListener("click", function () {
      var on = !!(document.fullscreenElement || root.classList.contains("focus-reading"));
      if (on) {
        leaveFocus();
        return;
      }
      preserveLayoutScroll(function () {
        if (focusExitFab) focusExitFab.textContent = englishNow() ? "Exit focus (Esc)" : "Focus band karo (Esc)";
        root.classList.add("focus-reading");
        paintReading();
        if (focusExitFab) focusExitFab.focus({ preventScroll: true });
      });
    });
  }
  document.addEventListener("fullscreenchange", function () {
    if (!document.fullscreenElement) {
      preserveLayoutScroll(function () {
        root.classList.remove("focus-reading");
        paintReading();
        syncTopHeight();
      });
    } else {
      paintReading();
    }
  });

  var menu = document.querySelector("[data-nav-toggle]");
  var sidebar = document.getElementById("sidebar");
  var backdrop = document.querySelector("[data-backdrop]");

  function setOpen(open) {
    if (!sidebar) return;
    if (open) {
      syncTopHeight();
      sidebar.scrollTop = 0;
    }
    sidebar.classList.toggle("is-open", open);
    if (backdrop) backdrop.hidden = !open;
    if (menu) menu.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.classList.toggle("nav-open", open);
  }

  if (menu && sidebar) {
    menu.addEventListener("click", function () {
      setOpen(!sidebar.classList.contains("is-open"));
    });
    if (backdrop) {
      backdrop.addEventListener("click", function () {
        setOpen(false);
      });
    }
    sidebar.addEventListener("click", function (event) {
      if (event.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (document.fullscreenElement || root.classList.contains("focus-reading")) leaveFocus();
      setOpen(false);
    });
  }

  function copyTextFallback(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  document.querySelectorAll("[data-copy]").forEach(function (button) {
    var fig = button.closest("figure");
    var cap = fig ? fig.querySelector(".code__lang") : null;
    var blockName = cap ? cap.textContent.trim() : "code";
    button.setAttribute("aria-label", "Copy " + blockName);
    button.addEventListener("click", function () {
      var code = fig ? fig.querySelector("code") : null;
      var text = code ? code.textContent : "";
      var english = root.getAttribute("data-lang") === "en";
      var original = button.textContent;
      function done() {
        button.textContent = english ? "Copied" : "Copy ho gaya";
        button.classList.add("is-copied");
        window.setTimeout(function () {
          button.textContent = original;
          button.classList.remove("is-copied");
        }, 1200);
      }
      function fail() {
        button.textContent = english ? "Copy failed" : "Copy nahi hua";
        window.setTimeout(function () {
          button.textContent = original;
        }, 1500);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () {
          if (copyTextFallback(text)) done();
          else fail();
        });
      } else if (copyTextFallback(text)) {
        done();
      } else {
        fail();
      }
    });
  });

  function getFigureCode(fig) {
    var editor = fig.querySelector(".code__editor");
    if (editor && !editor.hidden) return editor.value;
    var code = fig.querySelector("pre code");
    return code ? code.textContent : "";
  }

  document.querySelectorAll("[data-edit]").forEach(function (button) {
    var fig = button.closest("figure");
    if (!fig) return;
    button.addEventListener("click", function () {
      var english = root.getAttribute("data-lang") === "en";
      var pre = fig.querySelector("pre");
      var codeEl = pre ? pre.querySelector("code") : null;
      if (!pre || !codeEl) return;
      var editor = fig.querySelector(".code__editor");
      if (!editor) {
        editor = document.createElement("textarea");
        editor.className = "code__editor";
        editor.setAttribute("spellcheck", "false");
        editor.setAttribute("aria-label", english ? "Edit Java code" : "Java code badlo");
        editor.value = codeEl.textContent;
        var lines = editor.value.split("\n").length;
        editor.rows = Math.max(4, Math.min(24, lines + 1));
        pre.insertAdjacentElement("afterend", editor);
        pre.hidden = true;
        button.setAttribute("aria-pressed", "true");
        button.textContent = english ? "Done" : "Theek hai";
        editor.focus();
      } else if (editor.hidden) {
        editor.value = codeEl.textContent;
        editor.hidden = false;
        pre.hidden = true;
        button.setAttribute("aria-pressed", "true");
        button.textContent = english ? "Done" : "Theek hai";
        editor.focus();
      } else {
        codeEl.textContent = editor.value;
        editor.hidden = true;
        pre.hidden = false;
        button.setAttribute("aria-pressed", "false");
        button.textContent = english ? "Edit" : "Badlo";
      }
    });
  });

  var DEFAULT_API_BASE = "https://152-70-69-118.sslip.io";

  function resolveApiBase() {
    var base = DEFAULT_API_BASE;
    try {
      base = window.__IWILLLEARN_API_BASE__ || localStorage.getItem("iwilllearn-api-base") || DEFAULT_API_BASE;
    } catch (_e) {}
    return String(base || "").replace(/\/+$/, "");
  }

  function runJavaViaOwnApi(rawCode, stdinText) {
    var apiBase = resolveApiBase();
    if (!apiBase) return Promise.reject(new Error("No API base configured"));
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller ? window.setTimeout(function () { controller.abort(); }, 8000) : null;
    return fetch(apiBase + "/api/v1/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: rawCode, stdin: stdinText }),
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      if (timer) window.clearTimeout(timer);
      if (!res.ok) throw new Error("API HTTP " + res.status);
      return res.json();
    }).then(function (data) {
      var stdout = data.stdout ? String(data.stdout).trimEnd() : "";
      var stderr = data.stderr ? String(data.stderr).trimEnd() : "";
      var code = typeof data.exitCode === "number" ? data.exitCode : 0;
      if (code !== 0 && !stdout && /(?:^|\n)(?:prog\.java:\d+:\s*)?error:/i.test(stderr)) {
        return { kind: "compile_error", error: stderr };
      }
      if (code !== 0) {
        return { kind: "runtime_error", status: String(code), stdout: stdout, stderr: stderr };
      }
      return { kind: "ok", stdout: stdout };
    }, function (err) {
      if (timer) window.clearTimeout(timer);
      throw err;
    });
  }

  function runJavaViaWandbox(payloadCode, stdinText) {
    return fetch("https://wandbox.org/api/compile.json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        compiler: "openjdk-jdk-21+35",
        code: payloadCode,
        stdin: stdinText
      })
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (data) {
      if (data.compiler_error) {
        return { kind: "compile_error", error: data.compiler_error.trimEnd() };
      }
      var hasRuntimeErr = Boolean(data.program_error) || (data.status && data.status !== "0");
      var stdout = data.program_output ? data.program_output.trimEnd() : "";
      var stderr = data.program_error ? data.program_error.trimEnd() : "";
      if (hasRuntimeErr) {
        return { kind: "runtime_error", status: String(data.status || "1"), stdout: stdout, stderr: stderr };
      }
      return { kind: "ok", stdout: stdout };
    });
  }

  document.querySelectorAll("[data-run]").forEach(function (button) {
    var fig = button.closest("figure");
    if (!fig) return;
    button.addEventListener("click", function () {
      var english = root.getAttribute("data-lang") === "en";
      var outEl = fig.querySelector("[data-run-output]");
      if (!outEl) return;
      var rawCode = getFigureCode(fig);
      var payloadCode = rawCode
        .replace(/^\s*package\s+[^;]+;\s*\n?/gm, "")
        .replace(/^(\s*)public\s+(class|interface|enum|record)\s+/gm, "$1$2 ");
      var stdinEl = fig.querySelector("[data-stdin]");
      var stdinText = stdinEl ? stdinEl.value : "";
      if (stdinText && !/\n$/.test(stdinText)) stdinText += "\n";

      var originalLabel = button.textContent;
      var fixBox = fig.closest("[data-fix]");
      var fixVerdict = fixBox ? fixBox.querySelector("[data-fix-verdict]") : null;
      if (fixVerdict) {
        fixVerdict.hidden = true;
        fixVerdict.className = "fix__verdict";
      }
      button.disabled = true;
      button.classList.add("is-loading");
      button.textContent = english ? "Running..." : "Chal raha hai...";
      outEl.hidden = false;
      outEl.className = "code__result is-loading";
      outEl.innerHTML = "<div class=\"code__result-head\">" +
        esc(english ? "Running on JDK 21..." : "JDK 21 par chal raha hai...") +
        "</div>";

      runJavaViaOwnApi(rawCode, stdinText)
        .catch(function () {
          return runJavaViaWandbox(payloadCode, stdinText);
        })
        .then(function (result) {
          if (result.kind === "compile_error") {
            outEl.className = "code__result is-err";
            outEl.innerHTML = "<div class=\"code__result-head\">" +
              esc(english ? "Compile error" : "Compile error") +
              "</div><pre>" + esc(result.error) + "</pre>";
            if (fixBox && fixVerdict) {
              var expC = fixBox.getAttribute("data-expected") || "";
              fixVerdict.className = "fix__verdict is-err";
              fixVerdict.innerHTML = "<strong>" + esc(english ? "Not yet. Try again." : "Abhi nahi. Phir try karo.") + "</strong> " +
                esc(english ? "Expected: " : "Chahiye: ") + "<code>" + esc(expC) + "</code> · " +
                esc(english ? "Got: compile error" : "Mila: compile error");
              fixVerdict.hidden = false;
            }
            return;
          }
          if (result.kind === "runtime_error") {
            var combined = [result.stdout, result.stderr].filter(Boolean).join("\n");
            outEl.className = "code__result is-err";
            outEl.innerHTML = "<div class=\"code__result-head\">" +
              esc(english ? "Runtime error (exit " + result.status + ")" : "Runtime error (exit " + result.status + ")") +
              "</div><pre>" + esc(combined || "(no output)") + "</pre>";
            if (fixBox && fixVerdict) {
              var expR = fixBox.getAttribute("data-expected") || "";
              fixVerdict.className = "fix__verdict is-err";
              fixVerdict.innerHTML = "<strong>" + esc(english ? "Not yet. Try again." : "Abhi nahi. Phir try karo.") + "</strong> " +
                esc(english ? "Expected: " : "Chahiye: ") + "<code>" + esc(expR) + "</code> · " +
                esc(english ? "Got: runtime error" : "Mila: runtime error");
              fixVerdict.hidden = false;
            }
            return;
          }
          var stdout = result.stdout || "";
          outEl.className = "code__result is-ok";
          outEl.innerHTML = "<div class=\"code__result-head\">" +
            esc(english ? "Output" : "Output") +
            "</div><pre>" + esc(stdout || (english ? "(no output)" : "(koi output nahi)")) + "</pre>";
          if (fixBox && fixVerdict) {
            var expected = (fixBox.getAttribute("data-expected") || "").trim();
            var why = fixBox.getAttribute("data-why") || "";
            if (stdout.trim() === expected) {
              fixVerdict.className = "fix__verdict is-ok";
              fixVerdict.innerHTML = "<strong>" + esc(english ? "Correct! Fixed." : "Sahi ho gaya!") + "</strong> " + esc(why);
            } else {
              fixVerdict.className = "fix__verdict is-err";
              fixVerdict.innerHTML = "<strong>" + esc(english ? "Not yet. Try again." : "Abhi nahi. Phir try karo.") + "</strong> " +
                esc(english ? "Expected: " : "Chahiye: ") + "<code>" + esc(expected) + "</code> · " +
                esc(english ? "Got: " : "Mila: ") + "<code>" + esc(stdout.trim() || "(empty)") + "</code>";
            }
            fixVerdict.hidden = false;
          }
        }).catch(function (err) {
          outEl.className = "code__result is-err";
          outEl.innerHTML = "<div class=\"code__result-head\">" +
            esc(english ? "Run failed" : "Run nahi hua") +
            "</div><pre>" + esc(english ? "Could not reach Java runner (" + err.message + ")." : "Java runner se connect nahi ho paya (" + err.message + ").") + "</pre>";
      }).finally(function () {
        button.disabled = false;
        button.classList.remove("is-loading");
        var enNow = root.getAttribute("data-lang") === "en";
        var customLabel = button.getAttribute(enNow ? "data-en-label" : "data-hi-label");
        button.textContent = customLabel || originalLabel;
      });
    });
  });

  document.querySelectorAll("[data-check-opt]").forEach(function (button) {
    var box = button.closest("[data-check]");
    if (!box) return;
    button.addEventListener("click", function () {
      var english = root.getAttribute("data-lang") === "en";
      var isCorrect = button.getAttribute("data-correct") === "1";
      box.querySelectorAll("[data-check-opt]").forEach(function (opt) {
        opt.classList.remove("is-selected", "is-right", "is-wrong");
        opt.setAttribute("aria-pressed", "false");
      });
      button.classList.add("is-selected", isCorrect ? "is-right" : "is-wrong");
      button.setAttribute("aria-pressed", "true");
      var fb = box.querySelector("[data-check-fb]");
      var verdict = box.querySelector("[data-check-verdict]");
      if (verdict) {
        verdict.textContent = isCorrect
          ? (english ? "Correct!" : "Sahi jawab!")
          : (english ? "Wrong." : "Galat.");
      }
      if (fb) {
        fb.className = "check__fb " + (isCorrect ? "is-right" : "is-wrong");
        fb.hidden = false;
      }
    });
  });

  document.querySelectorAll("[data-fix-hint]").forEach(function (button) {
    var box = button.closest("[data-fix]");
    var body = box ? box.querySelector("[data-fix-hint-body]") : null;
    if (!body) return;
    button.addEventListener("click", function () {
      var english = root.getAttribute("data-lang") === "en";
      var open = body.hidden;
      body.hidden = !open;
      button.setAttribute("aria-expanded", open ? "true" : "false");
      button.textContent = open
        ? (english ? "Hide hint" : "Hint chhupao")
        : (english ? "Show hint" : "Hint dikhao");
    });
  });

  var speakRate = 1;

  function speakSupported() {
    return typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance !== "undefined";
  }

  function pickVoice(lang) {
    var voices = window.speechSynthesis.getVoices() || [];
    var want = String(lang || "en-US").toLowerCase();
    var exact = null;
    var loose = null;
    voices.forEach(function (voice) {
      var name = String(voice.lang || "").toLowerCase();
      if (name === want) exact = voice;
      else if (!loose && name.indexOf(want.split("-")[0]) === 0) loose = voice;
    });
    return exact || loose;
  }

  document.querySelectorAll("[data-speak-box]").forEach(function (box) {
    var note = box.querySelector("[data-speak-note]");
    if (!speakSupported()) {
      box.setAttribute("data-speak-unsupported", "true");
      if (note) note.hidden = false;
      box.querySelectorAll("button").forEach(function (button) {
        button.disabled = true;
      });
      return;
    }
    box.querySelectorAll("[data-speak-rate]").forEach(function (button) {
      button.addEventListener("click", function () {
        speakRate = Number(button.getAttribute("data-speak-rate")) || 1;
        box.querySelectorAll("[data-speak-rate]").forEach(function (other) {
          other.setAttribute("aria-pressed", other === button ? "true" : "false");
        });
      });
    });
    box.querySelectorAll("[data-speak]").forEach(function (button) {
      button.addEventListener("click", function () {
        var text = button.getAttribute("data-text") || "";
        if (!text) return;
        window.speechSynthesis.cancel();
        var utter = new window.SpeechSynthesisUtterance(text);
        var lang = button.getAttribute("data-voice") || "en-US";
        utter.lang = lang;
        utter.rate = speakRate;
        var voice = pickVoice(lang);
        if (voice) utter.voice = voice;
        button.setAttribute("aria-pressed", "true");
        utter.onend = function () {
          button.setAttribute("aria-pressed", "false");
        };
        utter.onerror = function () {
          button.setAttribute("aria-pressed", "false");
          if (note) note.hidden = false;
        };
        window.speechSynthesis.speak(utter);
      });
    });
  });

  var DONE_KEY = "learn-done";
  var SR_KEY = "learn-sr";
  var SR_DAYS = [1, 3, 7];

  function readSr() {
    try {
      var raw = localStorage.getItem(SR_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function writeSr(map) {
    try {
      localStorage.setItem(SR_KEY, JSON.stringify(map));
    } catch (error) {
      /* ignore storage errors */
    }
  }

  function scheduleSr(id, advance) {
    if (!id) return null;
    var map = readSr();
    var now = Date.now();
    var cur = map[id];
    var stage = 0;
    if (cur && typeof cur.stage === "number") {
      if (advance && now >= (cur.dueAt || 0)) {
        stage = Math.min(SR_DAYS.length, cur.stage + 1);
      } else {
        stage = cur.stage;
      }
    }
    var days = stage < SR_DAYS.length ? SR_DAYS[stage] : 14;
    map[id] = {
      stage: stage,
      lastAt: now,
      dueAt: now + days * 86400000
    };
    writeSr(map);
    return map[id];
  }

  function removeSr(id) {
    var map = readSr();
    if (map[id]) {
      delete map[id];
      writeSr(map);
    }
  }

  function readDone() {
    try {
      var raw = localStorage.getItem(DONE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      var list = [];
      if (Array.isArray(parsed)) list = parsed;
      else if (parsed && typeof parsed === "object") {
        Object.keys(parsed).forEach(function (key) {
          if (parsed[key]) list.push(key);
        });
      }
      var changed = !Array.isArray(parsed);
      var seen = {};
      var out = [];
      list.forEach(function (id) {
        if (typeof id !== "string" || !id) return;
        var next = id;
        if (next.indexOf("/") === -1) {
          next = "java-core/" + next;
          changed = true;
        }
        if (!seen[next]) {
          seen[next] = true;
          out.push(next);
        }
      });
      if (changed) writeDone(out);
      return out;
    } catch (error) {
      return [];
    }
  }

  function writeDone(list) {
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(list));
    } catch (error) {
      /* the tick still updates on this page */
    }
  }

  function setDone(id, on) {
    var list = readDone();
    var at = list.indexOf(id);
    if (on && at === -1) list.push(id);
    if (!on && at !== -1) list.splice(at, 1);
    if (on) scheduleSr(id, false);
    else removeSr(id);
    writeDone(list);
    paintDone();
  }

  function coursePath(id) {
    var node = document.querySelector('script[data-course-path="' + id + '"]');
    if (!node) return [];
    try {
      var path = JSON.parse(node.textContent || "[]");
      return Array.isArray(path) ? path : [];
    } catch (error) {
      return [];
    }
  }

  function paintDone() {
    var done = readDone();
    var english = root.getAttribute("data-lang") === "en";
    document.querySelectorAll("[data-chapter-link]").forEach(function (link) {
      var on = done.indexOf(link.getAttribute("data-chapter-link")) !== -1;
      link.classList.toggle("is-done", on);
    });
    document.querySelectorAll("[data-done-status]").forEach(function (node) {
      var on = done.indexOf(node.getAttribute("data-chapter")) !== -1;
      node.classList.toggle("is-done", on);
    });
    document.querySelectorAll("[data-course-progress]").forEach(function (node) {
      var ids = (node.getAttribute("data-chapters") || "").split(",").filter(Boolean);
      var total = ids.length;
      var count = ids.filter(function (id) { return done.indexOf(id) !== -1; }).length;
      var pct = total ? Math.round((count / total) * 100) : 0;
      var hi = count + " / " + total + " ho gaye";
      var en = count + " / " + total + " done";
      var countEl = node.querySelector(".progress-count");
      var pctEl = node.querySelector("[data-course-pct]");
      if (countEl) {
        countEl.innerHTML = '<span class="lang-hi">' + hi + '</span><span class="lang-en">' + en + "</span>";
      } else {
        node.innerHTML = english
          ? '<span class="lang-en">' + en + " · " + pct + "%</span>"
          : '<span class="lang-hi">' + hi + " · " + pct + "%</span>";
      }
      if (pctEl) {
        pctEl.textContent = pct + "%";
        pctEl.classList.toggle("is-active", count > 0);
      }
      var wrap = node.parentElement;
      var meter = (wrap && wrap.querySelector("[data-course-meter]")) || (node.nextElementSibling && node.nextElementSibling.querySelector("[data-course-meter]"));
      if (meter) {
        meter.style.width = pct + "%";
        if (meter.parentElement) {
          meter.parentElement.setAttribute("aria-valuenow", String(count));
          meter.parentElement.setAttribute("data-pct", String(pct));
        }
      }
    });
    document.querySelectorAll("[data-continue-course]").forEach(function (cont) {
      var path = coursePath(cont.getAttribute("data-continue-course"));
      if (!path.length) return;
      var next = path.filter(function (item) { return done.indexOf(item.id) === -1; })[0] || path[path.length - 1];
      if (!next) return;
      cont.setAttribute("href", next.href);
      var label = cont.querySelector(english ? ".lang-en" : ".lang-hi");
      if (label && (next.title || next.titleEn)) {
        label.textContent = english
          ? "Continue: " + (next.titleEn || next.title)
          : "Aage: " + next.title;
      }
      var sr = readSr();
      var now = Date.now();
      var completed = path.filter(function (item) { return done.indexOf(item.id) !== -1; });
      var due = completed.filter(function (item) {
        var entry = sr[item.id];
        return entry && entry.dueAt && now >= entry.dueAt;
      });
      var row = cont.closest(".continue-row");
      if (row) {
        var box = row.parentElement.querySelector("[data-sr-box]");
        if (!completed.length) {
          if (box) box.remove();
        } else {
          if (!box) {
            box = document.createElement("div");
            box.className = "sr-box";
            box.setAttribute("data-sr-box", "true");
            row.insertAdjacentElement("afterend", box);
          }
          var pick = due[0] || completed[0];
          var pickTitle = esc(english ? (pick.titleEn || pick.title) : pick.title);
          var pickHref = esc(pick.href);
          if (due.length) {
            box.innerHTML =
              '<span class="sr-box__tag">' + (english ? "1-3-7d Review Due (" + due.length + ")" : "1-3-7 din Review Due (" + due.length + ")") + "</span>" +
              '<a class="sr-box__link" href="' + pickHref + '">' +
              (english ? "Recall now: " : "Abhi revise karo: ") + pickTitle + " →</a>";
          } else {
            var soonest = completed
              .map(function (item) { return sr[item.id] && sr[item.id].dueAt ? sr[item.id].dueAt : now + 86400000; })
              .sort(function (a, b) { return a - b; })[0];
            var daysLeft = Math.max(1, Math.ceil((soonest - now) / 86400000));
            box.innerHTML =
              '<span class="sr-box__tag">' + (english ? "1-3-7d Spaced Review" : "1-3-7 din Spaced Review") + "</span>" +
              '<a class="sr-box__link" href="' + pickHref + '">' +
              (english ? "Next review in " + daysLeft + "d · Quick recall: " : "Agla review " + daysLeft + " din me · Quick recall: ") + pickTitle + "</a>";
          }
        }
      }
    });
  }

  paintDone();
  document.querySelectorAll("[data-done-mark]").forEach(function (button) {
    button.addEventListener("click", function () {
      var id = button.closest("[data-done-status]").getAttribute("data-chapter");
      setDone(id, true);
    });
  });
  document.querySelectorAll("[data-done-undo]").forEach(function (button) {
    button.addEventListener("click", function () {
      var id = button.closest("[data-done-status]").getAttribute("data-chapter");
      setDone(id, false);
    });
  });

  var headerSearch = document.querySelector("[data-header-search]");
  if (headerSearch) {
    var headerInput = headerSearch.querySelector("[data-header-q]");
    var headerResults = headerSearch.querySelector("[data-header-results]");
    var headerToggle = headerSearch.querySelector("[data-header-search-toggle]");
    var headerClear = headerSearch.querySelector("[data-header-clear]");
    var headerItems = null;
    var headerLoading = false;
    var activeIdx = -1;

    headerResults.setAttribute("role", "listbox");
    headerInput.setAttribute("role", "combobox");
    headerInput.setAttribute("aria-autocomplete", "list");
    headerInput.setAttribute("aria-expanded", "false");

    function closeHeaderResults() {
      headerResults.hidden = true;
      headerResults.innerHTML = "";
      headerInput.setAttribute("aria-expanded", "false");
      headerInput.removeAttribute("aria-activedescendant");
      activeIdx = -1;
    }

    function headerScore(item, tokens) {
      var english = root.getAttribute("data-lang") === "en";
      var title = english ? item.titleEn || item.title : item.title;
      var headings = english ? item.headingsEn || item.headings : item.headings;
      var body = english ? item.summaryEn || item.summary : item.summary || "";
      var matched = 0;
      var points = 0;
      tokens.forEach(function (token) {
        var blob = (title + " " + headings + " " + body).toLowerCase();
        if (blob.indexOf(token) !== -1) {
          matched += 1;
          var titleWords = title.toLowerCase().split(/[^a-z0-9+]+/);
          points += titleWords.indexOf(token) !== -1 ? 100
            : title.toLowerCase().indexOf(token) !== -1 ? 70 : 10;
        }
      });
      return matched ? matched * 1000 + points : -1;
    }

    function headerSnippet(item, tokens) {
      var english = root.getAttribute("data-lang") === "en";
      var headings = String(english ? item.headingsEn || item.headings : item.headings || "");
      var body = String(english ? item.summaryEn || item.summary : item.summary || "");
      var src = body || headings;
      var hMatch = headings.split(/[|·,]/).find(function (part) {
        var low = part.toLowerCase();
        return tokens.some(function (t) { return low.indexOf(t) !== -1; });
      });
      var text = hMatch ? hMatch.trim() : src;
      return text.length > 90 ? text.slice(0, 87) + "..." : text;
    }

    function paintActiveOption() {
      var opts = headerResults.querySelectorAll("a[role='option']");
      var activeId = "";
      opts.forEach(function (opt, i) {
        var on = i === activeIdx;
        opt.classList.toggle("is-active", on);
        opt.setAttribute("aria-selected", on ? "true" : "false");
        if (on) {
          activeId = opt.id || "";
          opt.scrollIntoView({ block: "nearest" });
        }
      });
      if (activeId) headerInput.setAttribute("aria-activedescendant", activeId);
      else headerInput.removeAttribute("aria-activedescendant");
    }

    function showHeader(query) {
      if (headerClear) headerClear.hidden = !query;
      if (!headerItems) return;
      var tokens = expandSearchTokens(query).filter(function (word) {
        return word.length > 1;
      });
      var trimmedQ = query.trim();
      if (!tokens.length) {
        if (trimmedQ.length >= 2) {
          headerResults.innerHTML =
            '<p class="header-results__empty">' +
            '<span class="lang-hi">"' + esc(trimmedQ) + '" ke liye koi note nahi mila — <code>HashMap</code>, <code>JWT</code>, ya <code>SQL</code> try karo.</span>' +
            '<span class="lang-en">No notes found for "' + esc(trimmedQ) + '" — try <code>HashMap</code>, <code>JWT</code>, or <code>SQL</code>.</span>' +
            "</p>";
          headerResults.hidden = false;
          headerInput.setAttribute("aria-expanded", "true");
          return;
        }
        closeHeaderResults();
        return;
      }
      var ranked = headerItems.map(function (item) {
        return { item: item, score: headerScore(item, tokens) };
      }).filter(function (row) { return row.score >= 0; });
      ranked.sort(function (a, b) { return b.score - a.score; });
      var english = root.getAttribute("data-lang") === "en";
      var rootUrl = headerSearch.getAttribute("data-root") || "";
      activeIdx = -1;
      if (!ranked.length) {
        headerResults.innerHTML =
          '<p class="header-results__empty">' +
          '<span class="lang-hi">"' + esc(trimmedQ) + '" ke liye koi note nahi mila — <code>HashMap</code>, <code>JWT</code>, ya <code>SQL</code> try karo.</span>' +
          '<span class="lang-en">No notes found for "' + esc(trimmedQ) + '" — try <code>HashMap</code>, <code>JWT</code>, or <code>SQL</code>.</span>' +
          "</p>";
        headerResults.hidden = false;
        headerInput.setAttribute("aria-expanded", "true");
        return;
      }
      headerResults.innerHTML = ranked.slice(0, 8).map(function (row, idx) {
        var title = esc(english ? row.item.titleEn || row.item.title : row.item.title);
        var snip = esc(headerSnippet(row.item, tokens));
        return (
          '<a id="hs-opt-' + idx + '" role="option" aria-selected="false" href="' + esc(rootUrl + row.item.url) + '">' +
          '<span class="header-results__title">' + title + "</span>" +
          (snip ? '<span class="header-results__snippet">' + snip + "</span>" : "") +
          "</a>"
        );
      }).join("");
      headerResults.hidden = false;
      headerInput.setAttribute("aria-expanded", "true");
    }

    function loadHeader() {
      if (headerItems || headerLoading) return;
      headerLoading = true;
      fetch(headerSearch.getAttribute("data-index"))
        .then(function (response) { return response.json(); })
        .then(function (data) {
          headerItems = data;
          headerLoading = false;
          showHeader(headerInput.value || "");
        })
        .catch(function () { headerLoading = false; });
    }

    var SEARCH_DEBOUNCE_MS = 120;
    var headerDebounceTimer = null;

    headerSearch.addEventListener("submit", function (event) {
      event.preventDefault();
      if (headerDebounceTimer) {
        window.clearTimeout(headerDebounceTimer);
        headerDebounceTimer = null;
      }
      showHeader(headerInput.value || "");
      var opts = headerResults.querySelectorAll("a[role='option']");
      var target = activeIdx >= 0 && opts[activeIdx] ? opts[activeIdx] : opts[0];
      if (target && target.href) {
        window.location.href = target.href;
        return;
      }
      var q = (headerInput.value || "").trim();
      var rootUrl = headerSearch.getAttribute("data-root") || "";
      if (q) window.location.href = rootUrl + "search/?q=" + encodeURIComponent(q);
    });

    headerInput.addEventListener("focus", loadHeader);
    headerInput.addEventListener("input", function () {
      var val = headerInput.value || "";
      if (headerClear) headerClear.hidden = !val;
      loadHeader();
      if (headerDebounceTimer) window.clearTimeout(headerDebounceTimer);
      if (!val.trim()) {
        closeHeaderResults();
        return;
      }
      headerDebounceTimer = window.setTimeout(function () {
        headerDebounceTimer = null;
        showHeader(headerInput.value || "");
      }, SEARCH_DEBOUNCE_MS);
    });
    headerInput.addEventListener("keydown", function (event) {
      var opts = headerResults.querySelectorAll("a[role='option']");
      if (event.key === "ArrowDown" && opts.length) {
        event.preventDefault();
        activeIdx = (activeIdx + 1) % opts.length;
        paintActiveOption();
      } else if (event.key === "ArrowUp" && opts.length) {
        event.preventDefault();
        activeIdx = activeIdx <= 0 ? opts.length - 1 : activeIdx - 1;
        paintActiveOption();
      } else if (event.key === "Escape") {
        if (headerDebounceTimer) {
          window.clearTimeout(headerDebounceTimer);
          headerDebounceTimer = null;
        }
        closeHeaderResults();
        headerSearch.classList.remove("is-open");
        if (headerToggle) headerToggle.setAttribute("aria-expanded", "false");
        syncTopHeight();
      }
    });
    if (headerClear) {
      headerClear.addEventListener("click", function () {
        if (headerDebounceTimer) {
          window.clearTimeout(headerDebounceTimer);
          headerDebounceTimer = null;
        }
        headerInput.value = "";
        closeHeaderResults();
        headerClear.hidden = true;
        headerInput.focus();
      });
    }
    if (headerToggle) {
      headerToggle.addEventListener("click", function () {
        var open = headerSearch.classList.toggle("is-open");
        headerToggle.setAttribute("aria-expanded", open ? "true" : "false");
        syncTopHeight();
        if (open) {
          loadHeader();
          headerInput.focus();
        }
      });
    }
    document.addEventListener("click", function (event) {
      if (!headerSearch.contains(event.target)) {
        closeHeaderResults();
      }
    });
  }

  var form = document.querySelector("[data-search]");
  var input = form ? form.querySelector("input[name='q']") : null;

  if (form) {
    var results = document.querySelector("[data-results]");
    var status = document.querySelector("[data-status]");
    var indexUrl = form.getAttribute("data-index");
    var rootUrl = form.getAttribute("data-root") || "./";
    var items = [];

    function esc(value) {
      return String(value).replace(/[&<>"]/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
      });
    }

    function tokensOf(query) {
      return expandSearchTokens(query);
    }

    function wordsOf(text) {
      return String(text || "").toLowerCase().split(/[^a-z0-9+]+/).filter(Boolean);
    }

    function hits(token, text) {
      return wordsOf(text).some(function (word) {
        return word.indexOf(token) !== -1;
      });
    }

    function exactHit(token, text) {
      return wordsOf(text).indexOf(token) !== -1;
    }

    function scoreItem(item, tokens) {
      var english = document.documentElement.getAttribute("data-lang") === "en";
      var title = english ? item.titleEn || item.title : item.title;
      var headings = english ? item.headingsEn || item.headings : item.headings;
      var body = (english ? item.summaryEn || item.summary : item.summary || "") + "\n" + (english ? item.textEn || item.text : item.text || "");
      var matched = 0;
      var points = 0;
      tokens.forEach(function (token) {
        if (exactHit(token, title)) {
          matched += 1;
          points += 100;
        } else if (hits(token, title)) {
          matched += 1;
          points += 70;
        } else if (exactHit(token, headings)) {
          matched += 1;
          points += 40;
        } else if (hits(token, headings)) {
          matched += 1;
          points += 25;
        } else if (hits(token, body)) {
          matched += 1;
          points += 10;
        }
      });
      if (!matched) return -1;
      points += Math.max(0, 10 - wordsOf(title).length);
      return matched * 1000 + points;
    }

    function render(query) {
      var raw = query.trim().toLowerCase();
      var tag = "";
      var words = raw;
      if (raw.indexOf("tag:") === 0) {
        tag = raw.slice(4).trim();
        words = "";
      }
      var matched = items.filter(function (item) {
        var tags = (item.tags || []).map(function (t) {
          return String(t).toLowerCase();
        });
        if (tag && tags.indexOf(tag) === -1) return false;
        if (!words) return Boolean(tag);
        return scoreItem(item, tokensOf(words)) >= 0;
      });
      matched.sort(function (a, b) {
        return scoreItem(b, tokensOf(words)) - scoreItem(a, tokensOf(words));
      });

      var english = document.documentElement.getAttribute("data-lang") === "en";
      if (!raw) {
        status.textContent = english
          ? items.length + " notes. Type a word, or tag:jvm."
          : items.length + " notes. Ek shabd likho, ya tag:jvm.";
        results.innerHTML = "";
        return;
      }

      if (!matched.length) {
        var displayQ = query.trim();
        status.textContent = english
          ? '0 results for "' + displayQ + '"'
          : '"' + displayQ + '" ke liye 0 nateeje';
        var suggestions = ["HashMap", "Spring Boot", "Binary Search", "SQL Joins", "System Design", "tag:jvm"];
        var chips = suggestions.map(function (term) {
          return '<button type="button" class="search-empty__chip" data-search-suggest="' + esc(term) + '">' + esc(term) + "</button>";
        }).join("");
        results.innerHTML =
          '<li class="search-empty">' +
          '<strong class="search-empty__title"><span class="lang-hi">"' + esc(displayQ) + '" ke liye koi note nahi mila</span><span class="lang-en">No notes found for "' + esc(displayQ) + '"</span></strong>' +
          '<p class="search-empty__sub muted"><span class="lang-hi">Spelling check karo, chhota keyword likho, ya in topics se shuru karo:</span><span class="lang-en">Check the spelling, try a shorter keyword, or start with one of these topics:</span></p>' +
          '<div class="search-empty__chips">' + chips + "</div>" +
          '<p class="search-empty__more"><a class="btn btn--ghost" href="' + esc(rootUrl + "course/") + '"><span class="lang-hi">Saare courses dekho →</span><span class="lang-en">Browse all courses →</span></a></p>' +
          "</li>";
        return;
      }

      status.textContent = english
        ? matched.length + (matched.length === 1 ? " result" : " results")
        : matched.length + " nateeje";
      results.innerHTML = matched
        .slice(0, 40)
        .map(function (item) {
          var english = document.documentElement.getAttribute("data-lang") === "en";
          var title = english ? item.titleEn || item.title : item.title;
          var summary = english ? item.summaryEn || item.summary : item.summary;
          var kicker = item.kind + (item.section ? " · " + item.section : "");
          return (
            '<li><a href="' +
            esc(rootUrl + item.url) +
            '"><span class="kicker">' +
            esc(kicker) +
            "</span><strong>" +
            esc(title) +
            "</strong><span>" +
            esc(summary || "") +
            "</span></a></li>"
          );
        })
        .join("");
    }

    fetch(indexUrl)
      .then(function (response) {
        if (!response.ok) throw new Error("index");
        return response.json();
      })
      .then(function (data) {
        items = data;
        var params = new URLSearchParams(window.location.search);
        var initial = params.get("q") || "";
        if (!initial && params.get("tag")) initial = "tag:" + params.get("tag");
        if (input && initial) input.value = initial;
        render(input ? input.value : "");
      })
      .catch(function () {
        var english = document.documentElement.getAttribute("data-lang") === "en";
        status.textContent = english ? "Search index could not be loaded." : "Search index load nahi hua.";
      });

    window.__learnRerender = function () {
      render(input ? input.value : "");
    };

    var searchPageDebounceTimer = null;
    if (results) {
      results.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-search-suggest]");
        if (!btn || !input) return;
        if (searchPageDebounceTimer) {
          window.clearTimeout(searchPageDebounceTimer);
          searchPageDebounceTimer = null;
        }
        input.value = btn.getAttribute("data-search-suggest") || "";
        render(input.value);
        input.focus();
      });
    }
    if (input) {
      input.addEventListener("input", function () {
        if (searchPageDebounceTimer) window.clearTimeout(searchPageDebounceTimer);
        searchPageDebounceTimer = window.setTimeout(function () {
          searchPageDebounceTimer = null;
          render(input.value);
        }, 120);
      });
    }
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (searchPageDebounceTimer) {
        window.clearTimeout(searchPageDebounceTimer);
        searchPageDebounceTimer = null;
      }
      if (input) render(input.value);
    });
  }

  window.__learnTrack = function (name, detail) {
    try {
      document.dispatchEvent(new CustomEvent("learn:track", { detail: { name: name, data: detail || {} } }));
      if (typeof window.gtag === "function") window.gtag("event", name, detail || {});
    } catch (error) {
      /* analytics is optional */
    }
  };

  function setupGoalPicker() {
    var picker = document.querySelector("[data-goal-picker]");
    var trackLinks = document.querySelectorAll('.chapter-nav a[href*="#track-"]');

    function revealHashTarget() {
      var hash = window.location.hash;
      trackLinks.forEach(function (link) {
        var href = link.getAttribute("href") || "";
        var match = hash && href.endsWith(hash);
        link.classList.toggle("is-active", !!match);
      });
      if (!hash || hash.indexOf("#track-") !== 0) return;
      var target = document.querySelector(hash);
      if (!target) return;
      var details = target.closest("details.roadmap");
      if (details) details.open = true;
      setTimeout(function () {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 20);
    }

    window.addEventListener("hashchange", revealHashTarget);
    trackLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        setTimeout(revealHashTarget, 20);
      });
    });
    if (window.location.hash) revealHashTarget();

    if (!picker) return;
    var buttons = picker.querySelectorAll("[data-goal-set]");
    var foot = picker.querySelector("[data-goal-foot]");
    var summary = picker.querySelector("[data-goal-summary]");
    var start = picker.querySelector("[data-goal-start]");
    var courses = document.querySelectorAll(".home-course[data-track]");
    var trackBlocks = document.querySelectorAll("[data-track-block]");

    function applyGoal(goal, persist) {
      if (persist) {
        try {
          localStorage.setItem("learn-goal", goal);
        } catch (error) {
          /* ignore storage errors */
        }
        window.__learnTrack("goal_select", { goal: goal });
      }
      var activeBtn = null;
      buttons.forEach(function (btn) {
        var on = btn.getAttribute("data-goal-set") === goal;
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        if (on) activeBtn = btn;
      });
      courses.forEach(function (item) {
        if (!goal || goal === "all") {
          item.classList.remove("is-goal-dim", "is-goal-match", "is-goal-hidden");
        } else {
          var match = item.getAttribute("data-track") === goal;
          item.classList.toggle("is-goal-match", match);
          item.classList.toggle("is-goal-hidden", !match);
          item.classList.remove("is-goal-dim");
        }
      });
      trackBlocks.forEach(function (block) {
        if (!goal || goal === "all") {
          block.hidden = false;
        } else {
          block.hidden = block.getAttribute("data-track-block") !== goal;
        }
      });
      if (foot && summary && start) {
        if (goal && goal !== "all" && activeBtn) {
          var english = englishNow();
          summary.textContent = activeBtn.getAttribute(english ? "data-en" : "data-hi") || "";
          start.setAttribute("href", activeBtn.getAttribute("data-goal-href") || "course/");
          foot.hidden = false;
        } else {
          foot.hidden = true;
        }
      }
    }

    var saved = "all";
    try {
      saved = localStorage.getItem("learn-goal") || "all";
    } catch (error) {
      saved = "all";
    }
    applyGoal(saved, false);

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyGoal(btn.getAttribute("data-goal-set") || "all", true);
      });
    });

    document.querySelectorAll("[data-lang-set]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var current = "all";
        try { current = localStorage.getItem("learn-goal") || "all"; } catch (e) { current = "all"; }
        applyGoal(current, false);
      });
    });
  }

  function setupChapterQuiz() {
    var host = document.querySelector("[data-chapter-quiz]");
    if (!host) return;
    var chapterId = host.getAttribute("data-chapter-id") || "";

    function readJson(key, fallback) {
      try {
        var raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (error) {
        return fallback;
      }
    }

    function writeJson(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (error) {
        /* ignore */
      }
    }

    function localDateKey(offsetDays) {
      var d = new Date(Date.now() + (offsetDays || 0) * 86400000);
      var m = String(d.getMonth() + 1).padStart(2, "0");
      var day = String(d.getDate()).padStart(2, "0");
      return d.getFullYear() + "-" + m + "-" + day;
    }

    function bumpStreak() {
      var today = localDateKey(0);
      var streak = readJson("learn-streak", { count: 0, lastDate: "" });
      if (streak.lastDate === today) return streak.count || 1;
      var yest = localDateKey(-1);
      streak.count = streak.lastDate === yest ? (streak.count || 0) + 1 : 1;
      streak.lastDate = today;
      writeJson("learn-streak", streak);
      return streak.count;
    }

    function seededShuffle(list, seedStr) {
      var arr = list.slice();
      var h = 2166136261;
      for (var i = 0; i < seedStr.length; i++) {
        h ^= seedStr.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      for (var j = arr.length - 1; j > 0; j--) {
        h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
        var k = (h >>> 0) % (j + 1);
        var tmp = arr[j];
        arr[j] = arr[k];
        arr[k] = tmp;
      }
      return arr;
    }

    function snippet(text) {
      return String(text || "").replace(/\s+/g, " ").trim();
    }

    function renderQuiz() {
      var english = englishNow();
      var view = document.querySelector(english ? ".doc > .lang-en" : ".doc > .lang-hi");
      if (!view) {
        host.hidden = true;
        host.innerHTML = "";
        return;
      }
      var qaNodes = Array.prototype.slice.call(view.querySelectorAll("details.qa"));
      if (qaNodes.length < 3) {
        host.hidden = true;
        host.innerHTML = "";
        return;
      }
      host.hidden = false;
      var allAnswers = qaNodes.map(function (node) {
        return snippet((node.querySelector(".qa__a") || {}).textContent || "");
      }).filter(Boolean);
      Array.prototype.forEach.call(view.querySelectorAll("details.answer .answer__body"), function (node) {
        var extra = snippet(node.textContent || "");
        if (extra && allAnswers.indexOf(extra) === -1) allAnswers.push(extra);
      });
      var items = qaNodes.slice(0, 3).map(function (node) {
        var q = (node.querySelector("summary") || {}).textContent || "";
        var a = (node.querySelector(".qa__a") || {}).textContent || "";
        return { q: q.trim(), a: snippet(a) };
      });
      var scores = readJson("learn-quiz-scores", {});
      var attempts = readJson("learn-quiz-attempts", {});
      var savedAttempt = attempts[chapterId] || {};
      var streak = readJson("learn-streak", { count: 0, lastDate: "" });
      var best = scores[chapterId] ? scores[chapterId].best : null;
      var state = { answered: savedAttempt.answered || {}, correct: 0, total: items.length };
      items.forEach(function (item, idx) {
        var ans = state.answered[idx];
        if (ans && ans.ok === true) {
          state.correct += 1;
        }
      });

      host.innerHTML = "";
      var head = document.createElement("div");
      head.className = "quiz-box__head";
      var h2 = document.createElement("h2");
      h2.textContent = english ? "Quick Check Quiz (" + items.length + " Qs)" : "Quick Check Quiz (" + items.length + " sawal)";
      var stats = document.createElement("p");
      stats.className = "quiz-stats";
      stats.setAttribute("aria-live", "polite");
      function paintStats() {
        var bestTxt = best != null ? " · Best: " + best + "/" + items.length : "";
        var streakTxt = streak.count ? (english ? " · Streak: " + streak.count + "d" : " · Streak: " + streak.count + " din") : "";
        stats.textContent = "Score: " + state.correct + "/" + items.length + bestTxt + streakTxt;
      }
      paintStats();
      head.appendChild(h2);
      head.appendChild(stats);
      host.appendChild(head);

      var foot = document.createElement("div");
      foot.className = "quiz-box__foot";
      var retry = document.createElement("button");
      retry.type = "button";
      retry.className = "btn btn--ghost";
      retry.textContent = english ? "Retry quiz" : "Dobara try karo";
      retry.addEventListener("click", function () {
        var allAtt = readJson("learn-quiz-attempts", {});
        delete allAtt[chapterId];
        writeJson("learn-quiz-attempts", allAtt);
        renderQuiz();
      });
      var srNote = document.createElement("span");
      srNote.className = "quiz-stats";
      foot.appendChild(retry);
      foot.appendChild(srNote);

      function syncFooterVisibility() {
        var count = Object.keys(state.answered).length;
        foot.hidden = count === 0;
        if (!foot.hidden) {
          var existingSr = readSr()[chapterId];
          if (existingSr && existingSr.dueAt) {
            var rem = Math.ceil((existingSr.dueAt - Date.now()) / 86400000);
            srNote.textContent = rem <= 0
              ? (english ? "Due for 1-3-7d review today!" : "Aaj 1-3-7 din review due hai!")
              : (english ? "1-3-7d review: due in " + rem + "d" : "1-3-7 din review: " + rem + " din baad");
          } else {
            srNote.textContent = english ? "Finish quiz to start 1-3-7d review" : "1-3-7 din review shuru karne ke liye quiz poora karo";
          }
        }
      }

      function buildDistractorsForQuestion(item, idx, allItems, english, usedAcrossQuiz) {
        var blob = (item.q + " " + item.a).toLowerCase();
        var candidates = [];
        var bank = english
          ? [
              { re: /hashmap|treemap|linkedhashmap|map|bucket|treeify|hash/, opts: [
                "TreeMap stores keys in insertion order and allows null keys without a comparator.",
                "HashMap guarantees sorted key iteration by default.",
                "LinkedHashMap always evicts the oldest entry automatically without configuration.",
                "hashCode() directly decides the exact array bucket without masking or modulo."
              ]},
              { re: /set|hashset|treeset|linkedhashset|duplicate|comparable|comparator/, opts: [
                "TreeSet checks equality using equals() even when compareTo() returns 0.",
                "HashSet preserves insertion order across all Java versions.",
                "Adding a duplicate element to a Set throws DuplicateKeyException.",
                "Comparable and Comparator cannot be used on the same class."
              ]},
              { re: /thread|volatile|synchronized|lock|virtual|atomic|executor|concurrent/, opts: [
                "volatile guarantees atomic read-modify-write increments like count++.",
                "Virtual threads cannot block and always run on a single OS thread.",
                "synchronized locks are automatically released only when the JVM exits.",
                "Executors.newCachedThreadPool() caps active threads at CPU core count."
              ]},
              { re: /stream|optional|lambda|functional|method reference|flatmap|filter/, opts: [
                "Stream intermediate operations execute immediately before a terminal op.",
                "Optional.get() is a compile-time error if isPresent() was not checked.",
                "Lambdas require @FunctionalInterface or javac rejects them.",
                "Stream.forEach() always preserves encounter order on parallel streams."
              ]},
              { re: /exception|checked|unchecked|finally|throw|catch|try/, opts: [
                "RuntimeException is a checked exception because it extends Exception.",
                "A finally block runs even if System.exit(0) terminates the JVM.",
                "try-with-resources only works with classes extending Thread.",
                "Errors like OutOfMemoryError must always be declared in throws."
              ]},
              { re: /string|stringbuilder|pool|intern|immutable|record|sealed|switch/, opts: [
                "StringBuilder overrides equals() to compare character contents.",
                "Records are deeply immutable even when holding a mutable List component.",
                "Switch expressions forbid return statements inside block arms.",
                "Every String created with new String() is placed into the String pool."
              ]},
              { re: /jvm|heap|stack|gc|metaspace|escape|class|static|inherit|constructor|override|interface/, opts: [
                "Subclasses inherit parent constructors automatically without chaining.",
                "Static methods participate in runtime dynamic dispatch overriding.",
                "The final keyword makes a referenced List or object deeply immutable.",
                "Garbage collection moves local primitive variables from stack to Metaspace."
              ]}
            ]
          : [
              { re: /hashmap|treemap|linkedhashmap|map|bucket|treeify|hash/, opts: [
                "TreeMap keys ko insertion order me rakhta hai aur bina comparator ke null allow karta hai.",
                "HashMap default me keys ko sorted order me iterate karta hai.",
                "LinkedHashMap bina kisi config ke hamesha LRU cache ki tarah purge karta hai.",
                "hashCode() seedha array ka final bucket index return karta hai."
              ]},
              { re: /set|hashset|treeset|linkedhashset|duplicate|comparable|comparator/, opts: [
                "TreeSet duplicate check equals() se karta hai, compareTo() == 0 ko ignore karta hai.",
                "HashSet hamesha elements ko insertion order me maintain karta hai.",
                "Set me duplicate add karne par runtime par DuplicateKeyException aata hai.",
                "Comparable aur Comparator ek hi class ke saath use nahi ho sakte."
              ]},
              { re: /thread|volatile|synchronized|lock|virtual|atomic|executor|concurrent/, opts: [
                "volatile count++ jaise read-modify-write operations ko atomic bana deta hai.",
                "Virtual threads kabhi unmount nahi hote aur hamesha ek OS thread par chalte hain.",
                "Executors.newCachedThreadPool() threads ko CPU core count par cap karta hai.",
                "ReentrantLock ek hi thread ko dobara lock lene par deadlock kar deta hai."
              ]},
              { re: /stream|optional|lambda|functional|method reference|flatmap|filter/, opts: [
                "Stream ke intermediate operations terminal operation se pehle hi run ho jaate hain.",
                "Optional.get() bina isPresent() check ke compile hi nahi hota.",
                "Lambda tabhi compile hota hai jab interface par @FunctionalInterface laga ho.",
                "Stream.forEach() parallel stream par bhi hamesha encounter order follow karta hai."
              ]},
              { re: /exception|checked|unchecked|finally|throw|catch|try/, opts: [
                "RuntimeException bhi checked exception hai kyunki wo Exception extend karta hai.",
                "System.exit(0) ke baad bhi finally block hamesha execute hota hai.",
                "OutOfMemoryError jaise Errors ko method ke throws me likhna zaroori hai.",
                "Multi-catch block me parent aur child dono exception ek saath likh sakte hain."
              ]},
              { re: /string|stringbuilder|pool|intern|immutable|record|sealed|switch/, opts: [
                "StringBuilder equals() override karke characters compare karta hai.",
                "Record ke andar mutable List rakhne par bhi record deeply immutable rehta hai.",
                "Switch expression ke block arm me return likhna compile error deta hai.",
                "new String() se bana har object automatically String pool me chala jaata hai."
              ]},
              { re: /jvm|heap|stack|gc|metaspace|escape|class|static|inherit|constructor|override|interface/, opts: [
                "Subclass parent ke constructors ko automatically inherit kar leti hai.",
                "Static methods runtime polymorphism ke through override hote hain.",
                "final reference lagane se List ya object ke andar ka data bhi immutable ho jaata hai.",
                "Garbage collector local primitive variables ko stack se Metaspace me move karta hai."
              ]}
            ];
        bank.forEach(function (group) {
          if (group.re.test(blob)) {
            group.opts.forEach(function (o) { candidates.push(o); });
          }
        });
        var generalFallback = english
          ? [
              "Java compiles directly to native machine code without bytecode.",
              "The JVM skips runtime bounds checks on arrays in production mode.",
              "Private members are accessible from any class in the same package.",
              "All Java collections throw ConcurrentModificationException deterministically.",
              "Checked exceptions are resolved at link time rather than compile time.",
              "The == operator always compares deep object contents for all reference types.",
              "Method overloading is resolved at runtime based on the object's dynamic type.",
              "Every Java class must explicitly declare a no-argument constructor.",
              "Local variables receive default zero or null values automatically.",
              "Garbage collection runs at fixed 1-second intervals guaranteed by the JLS."
            ]
          : [
              "Java bina bytecode ke seedha native machine code me compile hota hai.",
              "Production mode me JVM arrays ke bounds check skip kar deta hai.",
              "Private members same package ki kisi bhi class se accessible hote hain.",
              "Saari Java collections har haal me deterministic ConcurrentModificationException deti hain.",
              "== operator har reference type ke liye object ke andar ka content compare karta hai.",
              "Method overloading runtime par object ke actual type ke hisaab se resolve hoti hai.",
              "Har Java class me explicit no-arg constructor likhna compulsory hota hai.",
              "Local variables ko JVM automatically default 0 ya null value de deta hai.",
              "Garbage collection har 1 second me chalna JLS ki guarantee hai.",
              "Interface ke saare methods Java 21 me bhi sirf abstract hi ho sakte hain."
            ];
        generalFallback.forEach(function (o) { candidates.push(o); });
        var chosen = [];
        for (var i = 0; i < candidates.length && chosen.length < 3; i++) {
          var cand = candidates[i];
          if (!usedAcrossQuiz[cand] && cand !== item.a) {
            usedAcrossQuiz[cand] = true;
            chosen.push(cand);
          }
        }
        return chosen;
      }

      var usedAcrossQuiz = {};
      items.forEach(function (it) { usedAcrossQuiz[it.a] = true; });
      items.forEach(function (item, idx) {
        var box = document.createElement("div");
        box.className = "quiz-q";
        var prompt = document.createElement("p");
        prompt.className = "quiz-q__prompt";
        prompt.textContent = (idx + 1) + ". " + item.q;
        box.appendChild(prompt);

        var chosenDist = buildDistractorsForQuestion(item, idx, items, english, usedAcrossQuiz);
        var opts = seededShuffle([item.a].concat(chosenDist), chapterId + ":" + idx);

        var list = document.createElement("div");
        list.className = "quiz-opts";

        function applyResult(chosenBtn, ok) {
          Array.prototype.forEach.call(list.children, function (sibling) {
            sibling.setAttribute("aria-disabled", "true");
            var raw = sibling.getAttribute("data-opt");
            if (raw === item.a) {
              sibling.classList.add("quiz-opt--ok");
              sibling.textContent = "✓ " + raw;
            } else if (sibling === chosenBtn && !ok) {
              sibling.classList.add("quiz-opt--bad");
              sibling.textContent = "✗ " + raw;
            }
          });
          var fb = box.querySelector(".quiz-feedback");
          if (!fb) {
            fb = document.createElement("p");
            fb.className = "quiz-feedback " + (ok ? "quiz-feedback--ok" : "quiz-feedback--bad");
            fb.setAttribute("role", "status");
            fb.setAttribute("aria-live", "polite");
            box.appendChild(fb);
          }
          fb.textContent = ok
            ? (english ? "✓ Correct!" : "✓ Sahi jawab!")
            : (english ? "✗ Not quite — see the green answer above." : "✗ Galat — upar green wala sahi jawab dekho.");
        }

        opts.forEach(function (optText, optIdx) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "quiz-opt";
          btn.setAttribute("data-opt", optText);
          btn.textContent = optText;
          if (state.answered[idx]) {
            var savedAns = state.answered[idx];
            if (savedAns.ok && optText === item.a) {
              applyResult(btn, true);
            } else if (!savedAns.ok && savedAns.optIdx === optIdx) {
              applyResult(btn, false);
            }
          }
          btn.addEventListener("click", function () {
            if (state.answered[idx]) return;
            var ok = optText === item.a;
            state.answered[idx] = { ok: ok, optIdx: optIdx };
            if (ok) state.correct += 1;
            var allAtt = readJson("learn-quiz-attempts", {});
            allAtt[chapterId] = { answered: state.answered };
            writeJson("learn-quiz-attempts", allAtt);
            applyResult(btn, ok);
            if (Object.keys(state.answered).length === items.length) {
              var prev = scores[chapterId] ? scores[chapterId].best : 0;
              best = Math.max(prev, state.correct);
              scores[chapterId] = { best: best, total: items.length };
              writeJson("learn-quiz-scores", scores);
              streak.count = bumpStreak();
              var srEntry = scheduleSr(chapterId, state.correct === items.length);
              if (srNote && srEntry) {
                var nextDays = srEntry.stage < SR_DAYS.length ? SR_DAYS[srEntry.stage] : 14;
                srNote.textContent = english
                  ? "Spaced review scheduled: revisit in " + nextDays + " day" + (nextDays > 1 ? "s" : "") + " (1-3-7d plan)."
                  : "Spaced review set: " + nextDays + " din baad dobara quiz lagao (1-3-7 din plan).";
              }
              window.__learnTrack("quiz_complete", { chapter: chapterId, score: state.correct, total: items.length });
            }
            paintStats();
            syncFooterVisibility();
          });
          list.appendChild(btn);
        });
        if (state.answered[idx] && !box.querySelector(".quiz-feedback")) {
          applyResult(null, !!state.answered[idx].ok);
        }
        box.appendChild(list);
        host.appendChild(box);
      });

      syncFooterVisibility();
      host.appendChild(foot);
    }

    renderQuiz();
    window.__learnRenderQuiz = renderQuiz;
  }

  function setupTableScrollHints() {
    var wraps = document.querySelectorAll(".table-wrap");
    if (!wraps.length) return;
    function update(wrap) {
      var overflow = wrap.scrollWidth > wrap.clientWidth + 2;
      var canScrollRight = overflow && wrap.scrollLeft + wrap.clientWidth < wrap.scrollWidth - 2;
      wrap.classList.toggle("has-scroll-right", canScrollRight);
      if (overflow) {
        wrap.setAttribute("tabindex", "0");
        wrap.setAttribute("role", "region");
        wrap.setAttribute("aria-label", englishNow() ? "Scrollable table" : "Scrollable table");
      } else {
        wrap.removeAttribute("tabindex");
        wrap.removeAttribute("role");
        wrap.removeAttribute("aria-label");
      }
    }
    wraps.forEach(function (wrap) {
      update(wrap);
      wrap.addEventListener("scroll", function () { update(wrap); }, { passive: true });
    });
    window.addEventListener("resize", function () {
      wraps.forEach(update);
    }, { passive: true });
  }

  setupGoalPicker();
  setupChapterQuiz();
  setupTableScrollHints();

  // Cmd/Ctrl+K focuses header or page search; Escape blurs
  document.addEventListener("keydown", function (event) {
    var searchField = input || document.querySelector("[data-header-q]");
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      if (searchField) {
        event.preventDefault();
        searchField.focus();
        searchField.select();
      }
    } else if (event.key === "Escape" && searchField && document.activeElement === searchField) {
      searchField.blur();
    }
  });

  // Reading progress bar on chapter/blog pages
  if (document.querySelector(".doc")) {
    var bar = document.createElement("div");
    bar.className = "read-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    var updateBar = function () {
      var scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      var height = document.documentElement.scrollHeight - window.innerHeight;
      var pct = height > 0 ? Math.min(100, Math.max(0, (scrollTop / height) * 100)) : 0;
      bar.style.width = pct.toFixed(1) + "%";
    };
    window.addEventListener("scroll", updateBar, { passive: true });
    window.addEventListener("resize", updateBar, { passive: true });
    updateBar();
  }

  // Wrap wide prose tables for horizontal scroll on mobile
  document.querySelectorAll(".prose table").forEach(function (table) {
    if (table.parentElement && table.parentElement.classList.contains("table-wrap")) return;
    var wrap = document.createElement("div");
    wrap.className = "table-wrap";
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  // Interview Mode: toggle panel, hide hints/answers, 90s timer, reveal.
  // State is per-page only (not persisted across chapters).
  document.querySelectorAll("[data-interview-toggle]").forEach(function (toggle) {
    var view = toggle.closest(".lang-hi, .lang-en") || document;
    var panel = view.querySelector("[data-interview-panel]");
    if (!panel) return;
    var timerEl = panel.querySelector("[data-interview-timer]");
    var startBtn = panel.querySelector("[data-interview-start]");
    var revealBtn = panel.querySelector("[data-interview-reveal]");
    var answer = panel.querySelector("[data-interview-answer]");
    var status = panel.querySelector("[data-interview-status]");
    var interval = null;
    var remaining = 90;
    function fmt(sec) {
      return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
    }
    function stopTimer() {
      if (interval) { clearInterval(interval); interval = null; }
    }
    function reset() {
      stopTimer();
      remaining = 90;
      timerEl.textContent = fmt(remaining);
      revealBtn.disabled = true;
      answer.hidden = true;
      status.textContent = "";
      startBtn.disabled = false;
    }
    toggle.addEventListener("click", function () {
      var on = toggle.getAttribute("aria-pressed") !== "true";
      toggle.setAttribute("aria-pressed", String(on));
      panel.hidden = !on;
      document.documentElement.classList.toggle("interview-on", on);
      if (on) {
        // Close any open hint/answer details so nothing leaks.
        document.querySelectorAll("details.answer[open], details.qa[open]").forEach(function (d) {
          d.removeAttribute("open");
        });
        startBtn.focus();
      } else {
        reset();
        toggle.focus();
      }
    });
    startBtn.addEventListener("click", function () {
      reset();
      startBtn.disabled = true;
      revealBtn.disabled = false;
      status.textContent = "";
      interval = setInterval(function () {
        remaining -= 1;
        timerEl.textContent = fmt(Math.max(0, remaining));
        if (remaining <= 0) {
          stopTimer();
          status.textContent = "Time up — reveal the phrasing and compare.";
          revealBtn.focus();
        }
      }, 1000);
    });
    revealBtn.addEventListener("click", function () {
      stopTimer();
      answer.hidden = false;
      revealBtn.disabled = true;
    });
  });

  // 30-Min Interview Cram Generator: live API (/api/v1/cram) with localStorage fallback.
  var cramRoot = document.querySelector("[data-cram]");
  if (cramRoot) {
    var sourceEl = cramRoot.querySelector("[data-cram-source]");
    var summaryEl = cramRoot.querySelector("[data-cram-summary]");
    var listEl = cramRoot.querySelector("[data-cram-list]");
    var rootPrefix = cramRoot.getAttribute("data-root") || "../";
    var indexUrl = cramRoot.getAttribute("data-index") || "../search-index.json";

    function reasonHiFromEn(reasonEn) {
      var text = String(reasonEn || "");
      if (!text) return "";
      return text
        .replace(/Weak spot \((\d+\/\d+) in quiz\)/g, "Weak spot (quiz me $1)")
        .replace(/Review due/g, "Revision baaki hai")
        .replace(/Incomplete chapter/g, "Adhura chapter")
        .replace(/Next unstarted chapter/g, "Agla naya chapter");
    }

    function nextCramFillerMinutes(remaining) {
      if (remaining <= 6) return remaining;
      if (remaining - 6 < 3) return remaining - 3;
      return 6;
    }

    function renderCramPlan(plan, sourceEn, sourceHi) {
      var target = plan.targetMinutes || 30;
      var total = plan.totalMinutes || 0;
      var count = plan.items ? plan.items.length : 0;
      if (sourceEl) {
        sourceEl.innerHTML = '<span class="lang-hi">Source: ' + esc(sourceHi || sourceEn) +
          '</span><span class="lang-en">Source: ' + esc(sourceEn) + "</span>";
      }
      if (summaryEl) {
        summaryEl.innerHTML = '<strong class="cram-summary__pill">' + esc(String(total)) + " / " + esc(String(target)) + " min</strong> " +
          '<span class="lang-hi">ka poora plan (' + esc(String(count)) + " chapter" + (count === 1 ? "" : "s") + ')</span>' +
          '<span class="lang-en">planned (' + esc(String(count)) + " topic" + (count === 1 ? "" : "s") + ")</span>";
      }
      if (!listEl) return;
      listEl.innerHTML = (plan.items || []).map(function (item) {
        var href = rootPrefix + "course/" + encodeURIComponent(item.courseSlug) + "/" + encodeURIComponent(item.chapterSlug) + "/";
        var titleEn = item.title || item.chapterSlug;
        var titleHi = item.titleHi || titleEn;
        var rEn = item.reason || "Next unstarted chapter";
        var rHi = item.reasonHi || reasonHiFromEn(rEn);
        return '<li class="cram-item" data-glow>' +
          '<a class="cram-item__link" href="' + esc(href) + '">' +
            '<span class="cram-item__top">' +
              '<strong><span class="lang-hi">' + esc(titleHi) + '</span><span class="lang-en">' + esc(titleEn) + "</span></strong>" +
              '<span class="cram-item__mins">' + esc(String(item.estimatedMinutes)) + " min</span>" +
            "</span>" +
            '<span class="cram-item__meta">' +
              '<span class="cram-item__reason"><span class="lang-hi">' + esc(rHi) + '</span><span class="lang-en">' + esc(rEn) + "</span></span>" +
              '<code>' + esc(item.courseSlug + "/" + item.chapterSlug) + "</code>" +
            "</span>" +
          "</a>" +
        "</li>";
      }).join("");
    }

    // Local storage formats written elsewhere in this file (keep in sync):
    //   learn-quiz-attempts: { "course/slug": { answered: { idx: { ok, optIdx } } } }
    //                        (legacy: [{ courseSlug, chapterSlug, score, total, title? }])
    //   learn-quiz-scores:   { "course/slug": { best, total } }
    //   learn-done:          ["course/slug", ...]
    //   learn-sr:            { "course/slug": { stage, lastAt, dueAt } }  (1-3-7d review)
    //   learn-progress:      { key: { courseSlug, chapterSlug, status, title? } }
    function computeLocalPlan(indexItems) {
      function readLocal(key, fallback) {
        try {
          var raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        } catch (_e) {
          return fallback;
        }
      }

      var titlesEn = {};
      var titlesHi = {};
      var catalog = [];
      var seenCatalog = {};
      if (Array.isArray(indexItems)) {
        indexItems.forEach(function (item) {
          if (!item || typeof item.url !== "string") return;
          titlesEn[item.url] = item.titleEn || item.title || "";
          titlesHi[item.url] = item.title || item.titleEn || "";
          var m = item.url.match(/^course\/([^/]+)\/([^/]+)\/$/);
          if (m) {
            var cKey = m[1] + "/" + m[2];
            if (!seenCatalog[cKey]) {
              seenCatalog[cKey] = true;
              catalog.push({
                courseSlug: m[1],
                chapterSlug: m[2],
                title: item.titleEn || item.title || m[2],
                titleHi: item.title || item.titleEn || m[2]
              });
            }
          }
        });
      }

      var fallbackCatalog = [
        { courseSlug: "java-core", chapterSlug: "what-is-java", title: "What Java Is", titleHi: "Java kya hai" },
        { courseSlug: "java-core", chapterSlug: "setup-hello-world", title: "Setup and Hello World", titleHi: "Setup aur Hello World" },
        { courseSlug: "java-core", chapterSlug: "jdk-jre-jvm", title: "JDK, JRE, and the JVM", titleHi: "JDK, JRE, aur JVM" },
        { courseSlug: "java-core", chapterSlug: "program-anatomy", title: "The Shape of a Program", titleHi: "Program ka Structure" },
        { courseSlug: "java-core", chapterSlug: "variables", title: "Variables and Types", titleHi: "Variables aur Types" },
        { courseSlug: "java-core", chapterSlug: "operators", title: "Operators", titleHi: "Operators" },
        { courseSlug: "system-design", chapterSlug: "caching", title: "Caching & Stampede Prevention", titleHi: "Caching aur Stampede" },
        { courseSlug: "spring", chapterSlug: "transactions", title: "Spring @Transactional", titleHi: "Spring @Transactional" },
        { courseSlug: "sql", chapterSlug: "joins", title: "SQL Joins", titleHi: "SQL Joins" },
        { courseSlug: "dsa", chapterSlug: "arrays", title: "Arrays", titleHi: "Arrays" }
      ];
      fallbackCatalog.forEach(function (fc) {
        var cKey = fc.courseSlug + "/" + fc.chapterSlug;
        if (!seenCatalog[cKey]) {
          seenCatalog[cKey] = true;
          catalog.push(fc);
        }
      });

      function titleForEn(courseSlug, chapterSlug, fallbackTitle) {
        return titlesEn["course/" + courseSlug + "/" + chapterSlug + "/"] ||
          fallbackTitle || chapterSlug.replace(/-/g, " ");
      }
      function titleForHi(courseSlug, chapterSlug, fallbackTitle) {
        return titlesHi["course/" + courseSlug + "/" + chapterSlug + "/"] ||
          fallbackTitle || titleForEn(courseSlug, chapterSlug);
      }
      function splitId(id) {
        if (typeof id !== "string") return null;
        var at = id.indexOf("/");
        if (at <= 0 || at === id.length - 1) return null;
        return { courseSlug: id.slice(0, at), chapterSlug: id.slice(at + 1) };
      }

      var done = {};
      var touched = {};
      readDone().forEach(function (id) {
        done[id] = true;
        touched[id] = true;
      });

      var candidates = {};
      function mergeCandidate(courseSlug, chapterSlug, fields) {
        if (!courseSlug || !chapterSlug) return;
        var key = courseSlug + "/" + chapterSlug;
        var prev = candidates[key];
        if (!prev) {
          candidates[key] = {
            courseSlug: courseSlug,
            chapterSlug: chapterSlug,
            title: titleForEn(courseSlug, chapterSlug, fields.title),
            titleHi: titleForHi(courseSlug, chapterSlug, fields.titleHi || fields.title),
            estimatedMinutes: fields.estimatedMinutes,
            priorityScore: fields.priorityScore,
            reason: fields.reason,
            reasonHi: fields.reasonHi
          };
          return;
        }
        var combined = Math.min(100, prev.priorityScore + fields.priorityScore);
        candidates[key] = {
          courseSlug: courseSlug,
          chapterSlug: chapterSlug,
          title: prev.title,
          titleHi: prev.titleHi,
          estimatedMinutes: Math.max(prev.estimatedMinutes, fields.estimatedMinutes),
          priorityScore: combined,
          reason: prev.reason === fields.reason ? prev.reason : prev.reason + " · " + fields.reason,
          reasonHi: prev.reasonHi === fields.reasonHi ? prev.reasonHi : prev.reasonHi + " · " + fields.reasonHi
        };
      }
      function addWeak(courseSlug, chapterSlug, score, total, title) {
        var wrong = Math.max(0, total - score);
        touched[courseSlug + "/" + chapterSlug] = true;
        if (!wrong || total <= 0) return;
        var wrongPct = Math.round((wrong * 100) / total);
        mergeCandidate(courseSlug, chapterSlug, {
          title: title,
          estimatedMinutes: wrongPct >= 50 ? 8 : 6,
          priorityScore: 60 + Math.min(40, Math.floor(wrongPct / 2)),
          reason: "Weak spot (" + score + "/" + total + " in quiz)",
          reasonHi: "Weak spot (quiz me " + score + "/" + total + ")"
        });
      }

      // 1) Weak spots (score 60..100)
      var attempts = readLocal("learn-quiz-attempts", {});
      var scores = readLocal("learn-quiz-scores", {});
      if (Array.isArray(attempts)) {
        var latestLegacy = {};
        attempts.forEach(function (q) {
          if (q && q.courseSlug && q.chapterSlug) {
            latestLegacy[q.courseSlug + "/" + q.chapterSlug] = q;
          }
        });
        Object.keys(latestLegacy).forEach(function (key) {
          var q = latestLegacy[key];
          addWeak(q.courseSlug, q.chapterSlug, q.score || 0, q.total || 1, q.title);
        });
      } else if (attempts && typeof attempts === "object") {
        Object.keys(attempts).forEach(function (id) {
          var parts = splitId(id);
          var attempt = attempts[id];
          if (!parts || !attempt || !attempt.answered || typeof attempt.answered !== "object") return;
          var answeredIdx = Object.keys(attempt.answered);
          if (!answeredIdx.length) return;
          touched[id] = true;
          var correct = answeredIdx.filter(function (idx) {
            return attempt.answered[idx] && attempt.answered[idx].ok === true;
          }).length;
          var recordedTotal = scores && scores[id] ? scores[id].total : 0;
          var total = Math.max(answeredIdx.length, recordedTotal || 0);
          if (correct < total) {
            addWeak(parts.courseSlug, parts.chapterSlug, correct, total);
          } else if (!done[id] && answeredIdx.length >= (recordedTotal || 3)) {
            mergeCandidate(parts.courseSlug, parts.chapterSlug, {
              estimatedMinutes: 6,
              priorityScore: 35,
              reason: "Incomplete chapter",
              reasonHi: "Adhura chapter"
            });
          }
        });
      }

      // 2) Review due (spaced-repetition 1-3-7d dueAt <= now, score 50)
      var sr = readSr();
      var now = Date.now();
      Object.keys(sr).forEach(function (id) {
        var parts = splitId(id);
        var entry = sr[id];
        if (!parts || !entry || typeof entry.dueAt !== "number" || entry.dueAt > now) return;
        touched[id] = true;
        mergeCandidate(parts.courseSlug, parts.chapterSlug, {
          estimatedMinutes: 5,
          priorityScore: 50,
          reason: "Review due",
          reasonHi: "Revision baaki hai"
        });
      });

      // 3) Incomplete / Not started from learn-progress (score 35 / 20)
      var localProgress = readLocal("learn-progress", {});
      if (localProgress && typeof localProgress === "object" && !Array.isArray(localProgress)) {
        Object.keys(localProgress).forEach(function (key) {
          var entry = localProgress[key];
          if (!entry || typeof entry !== "object") return;
          var parts = entry.courseSlug && entry.chapterSlug
            ? { courseSlug: entry.courseSlug, chapterSlug: entry.chapterSlug }
            : splitId(key);
          if (!parts) return;
          var fullId = parts.courseSlug + "/" + parts.chapterSlug;
          if (entry.status === "DONE" || done[fullId]) {
            touched[fullId] = true;
            return;
          }
          if (entry.status === "IN_PROGRESS") {
            touched[fullId] = true;
            mergeCandidate(parts.courseSlug, parts.chapterSlug, {
              title: entry.title,
              estimatedMinutes: 6,
              priorityScore: 35,
              reason: "Incomplete chapter",
              reasonHi: "Adhura chapter"
            });
          } else if (entry.status === "NOT_STARTED") {
            mergeCandidate(parts.courseSlug, parts.chapterSlug, {
              title: entry.title,
              estimatedMinutes: 6,
              priorityScore: 20,
              reason: "Next unstarted chapter",
              reasonHi: "Agla naya chapter"
            });
          }
        });
      }

      var ranked = Object.keys(candidates).map(function (k) { return candidates[k]; })
        .sort(function (a, b) {
          if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
          return a.chapterSlug.localeCompare(b.chapterSlug);
        });

      var selected = [];
      var selectedKeys = {};
      var totalMinutes = 0;
      ranked.forEach(function (item) {
        if (totalMinutes + item.estimatedMinutes <= 30) {
          selected.push(item);
          selectedKeys[item.courseSlug + "/" + item.chapterSlug] = true;
          totalMinutes += item.estimatedMinutes;
        }
      });

      // 4) Fill remaining minutes to exact 30 / 30 with next unstarted chapters in syllabus order
      for (var ci = 0; ci < catalog.length && totalMinutes < 30; ci++) {
        var ch = catalog[ci];
        var chKey = ch.courseSlug + "/" + ch.chapterSlug;
        if (selectedKeys[chKey] || touched[chKey]) continue;
        var mins = nextCramFillerMinutes(30 - totalMinutes);
        selected.push({
          courseSlug: ch.courseSlug,
          chapterSlug: ch.chapterSlug,
          title: ch.title,
          titleHi: ch.titleHi,
          estimatedMinutes: mins,
          priorityScore: 10,
          reason: "Next unstarted chapter",
          reasonHi: "Agla naya chapter"
        });
        selectedKeys[chKey] = true;
        totalMinutes += mins;
      }

      return { source: "local", targetMinutes: 30, totalMinutes: totalMinutes, items: selected };
    }

    var apiBase = resolveApiBase();
    var token = "";
    try {
      token = localStorage.getItem("iwilllearn-token") || "";
    } catch (_e) {}

    function fallbackLocal(reasonEn, reasonHi) {
      fetch(indexUrl)
        .then(function (r) { return r.ok ? r.json() : []; })
        .catch(function () { return []; })
        .then(function (items) {
          renderCramPlan(computeLocalPlan(items), reasonEn, reasonHi);
        });
    }

    if (apiBase && token) {
      fetch(apiBase + "/api/v1/cram", {
        headers: { Authorization: "Bearer " + token }
      })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (plan) {
          renderCramPlan(plan, "Live API (/api/v1/cram)", "Live API (/api/v1/cram)");
        })
        .catch(function () {
          fallbackLocal("Local Browser Storage (API unreachable)", "Local Browser Storage (API uplabdh nahi)");
        });
    } else {
      fallbackLocal("Local Browser Storage", "Local Browser Storage");
    }
  }

  // ---------- Award Homepage Interactive Enhancements (Vanilla JS) ----------
  var reducedMotionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  // Sync bilingual hero Run/Edit button labels whenever language switches
  function syncBilingualCodeButtons() {
    var en = root.getAttribute("data-lang") === "en";
    document.querySelectorAll("[data-hi-label][data-en-label]").forEach(function (btn) {
      if (btn.classList.contains("is-loading")) return;
      if (btn.hasAttribute("data-edit") && btn.getAttribute("aria-pressed") === "true") {
        btn.textContent = en ? "Done" : "Theek hai";
        return;
      }
      btn.textContent = btn.getAttribute(en ? "data-en-label" : "data-hi-label") || btn.textContent;
    });
  }
  syncBilingualCodeButtons();
  document.querySelectorAll("[data-lang-set]").forEach(function (langBtn) {
    langBtn.addEventListener("click", function () {
      window.setTimeout(syncBilingualCodeButtons, 0);
    });
  });

  // 1) Live Hello.java Hero Typing Animation (cancels cleanly on Run/Edit click)
  var heroCodeEl = document.querySelector("[data-hero-code]");
  var heroDemoEl = document.querySelector("[data-hero-demo]");
  if (heroCodeEl && !prefersReducedMotion()) {
    var fullHighlightedHtml = heroCodeEl.innerHTML;
    var fullPlainText = heroCodeEl.textContent || "";
    var typingTimer = null;
    var typingDone = false;

    function finishHeroTyping() {
      if (typingDone) return;
      typingDone = true;
      if (typingTimer) window.clearTimeout(typingTimer);
      heroCodeEl.classList.remove("is-typing");
      heroCodeEl.innerHTML = fullHighlightedHtml;
    }

    if (heroDemoEl) {
      heroDemoEl.querySelectorAll("[data-run], [data-edit], [data-copy]").forEach(function (btn) {
        btn.addEventListener("click", finishHeroTyping, { capture: true });
      });
    }

    var charPos = 0;
    heroCodeEl.textContent = "";
    heroCodeEl.classList.add("is-typing");
    function stepHeroType() {
      if (typingDone) return;
      charPos = Math.min(fullPlainText.length, charPos + 3);
      heroCodeEl.textContent = fullPlainText.slice(0, charPos);
      if (charPos >= fullPlainText.length) {
        finishHeroTyping();
      } else {
        typingTimer = window.setTimeout(stepHeroType, 18);
      }
    }
    typingTimer = window.setTimeout(stepHeroType, 180);
  }

  // 2) Subtle 3D Mouse Tilt on Hero Demo Window (desktop fine pointer only)
  var canHoverFine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (heroDemoEl && canHoverFine) {
    heroDemoEl.addEventListener("mousemove", function (ev) {
      if (prefersReducedMotion()) return;
      var activeEditor = heroDemoEl.querySelector(".code__editor:not([hidden])");
      if (activeEditor) {
        heroDemoEl.style.setProperty("--rx", "0deg");
        heroDemoEl.style.setProperty("--ry", "0deg");
        return;
      }
      var rect = heroDemoEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var px = (ev.clientX - rect.left) / rect.width;
      var py = (ev.clientY - rect.top) / rect.height;
      var ry = ((px - 0.5) * 7).toFixed(2) + "deg";
      var rx = ((0.5 - py) * 6).toFixed(2) + "deg";
      heroDemoEl.style.setProperty("--rx", rx);
      heroDemoEl.style.setProperty("--ry", ry);
      heroDemoEl.style.setProperty("--mx", Math.round(px * 100) + "%");
      heroDemoEl.style.setProperty("--my", Math.round(py * 100) + "%");
    });
    heroDemoEl.addEventListener("mouseleave", function () {
      heroDemoEl.style.setProperty("--rx", "0deg");
      heroDemoEl.style.setProperty("--ry", "0deg");
    });
  }

  // 3) Stats Count-Up (587 chapters / 631 code files / 39 courses)
  var countNodes = document.querySelectorAll("[data-count-to]");
  if (countNodes.length && !prefersReducedMotion()) {
    function runCountUp(node) {
      if (node.getAttribute("data-counted") === "1") return;
      node.setAttribute("data-counted", "1");
      var target = parseInt(node.getAttribute("data-count-to") || "0", 10);
      if (!target || isNaN(target)) return;
      var duration = 1100;
      var startTs = null;
      node.textContent = "0";
      function tick(ts) {
        if (!startTs) startTs = ts;
        var progress = Math.min(1, (ts - startTs) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        node.textContent = String(Math.round(target * eased));
        if (progress < 1) {
          window.requestAnimationFrame(tick);
        } else {
          node.textContent = String(target);
        }
      }
      window.requestAnimationFrame(tick);
    }

    if ("IntersectionObserver" in window) {
      var countIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            runCountUp(entry.target);
            countIo.unobserve(entry.target);
          }
        });
      }, { threshold: 0.25 });
      countNodes.forEach(function (node) { countIo.observe(node); });
    } else {
      countNodes.forEach(runCountUp);
    }
  }

  // 4) Scroll-Reveal Sections
  var revealNodes = document.querySelectorAll("[data-reveal]");
  if (revealNodes.length) {
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      revealNodes.forEach(function (node) { node.classList.add("is-visible"); });
    } else {
      root.classList.add("js-reveal");
      var revealIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealIo.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: "0px 0px -32px 0px" });
      revealNodes.forEach(function (node) { revealIo.observe(node); });
    }
  }

  // 5) Cursor-Glow Spotlight Cards
  if (canHoverFine) {
    document.querySelectorAll("[data-glow]").forEach(function (card) {
      card.addEventListener("mousemove", function (ev) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty("--glow-x", Math.round(ev.clientX - rect.left) + "px");
        card.style.setProperty("--glow-y", Math.round(ev.clientY - rect.top) + "px");
      }, { passive: true });
    });
  }

  // 6) Visual Algorithm Player + Guess + localStorage Progress
  var VISUALS_KEY = "learn-visuals";
  function readVisuals() {
    try {
      var parsed = JSON.parse(localStorage.getItem(VISUALS_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) { return []; }
  }
  function markVisualDone(slug) {
    if (!slug) return;
    var list = readVisuals();
    if (list.indexOf(slug) === -1) {
      list.push(slug);
      try { localStorage.setItem(VISUALS_KEY, JSON.stringify(list)); } catch (_e) {}
    }
    paintVisualBadges();
  }
  function paintVisualBadges() {
    var done = readVisuals();
    document.querySelectorAll("[data-visual-badge]").forEach(function (badge) {
      badge.hidden = done.indexOf(badge.getAttribute("data-visual-badge")) === -1;
    });
    var summary = document.querySelector("[data-visual-progress-summary]");
    if (summary) {
      var total = document.querySelectorAll("[data-visual-card]").length || 8;
      var count = done.length;
      var pct = total ? Math.round((count / total) * 100) : 0;
      var countEl = summary.querySelector(".progress-count");
      var pctEl = summary.querySelector("[data-visual-pct]");
      if (countEl) {
        countEl.innerHTML = '<span class="lang-hi">' + count + " / " + total + ' visuals dekhe</span><span class="lang-en">' + count + " / " + total + " visuals watched</span>";
      }
      if (pctEl) {
        pctEl.textContent = pct + "%";
        pctEl.classList.toggle("is-active", count > 0);
      }
    }
  }
  paintVisualBadges();

  document.querySelectorAll("[data-visual-guess]").forEach(function (box) {
    box.querySelectorAll("[data-visual-guess-opt]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var english = englishNow();
        var ok = btn.getAttribute("data-correct") === "1";
        box.querySelectorAll("[data-visual-guess-opt]").forEach(function (b) {
          b.classList.remove("is-selected", "is-right", "is-wrong");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("is-selected", ok ? "is-right" : "is-wrong");
        btn.setAttribute("aria-pressed", "true");
        var fb = box.querySelector("[data-visual-guess-fb]");
        var v = box.querySelector("[data-visual-guess-verdict]");
        if (v) v.textContent = ok ? (english ? "Correct!" : "Sahi jawab!") : (english ? "Good try!" : "Koi baat nahi!");
        if (fb) { fb.className = "check__fb " + (ok ? "is-right" : "is-wrong"); fb.hidden = false; }
        var scope = box.parentElement || document;
        var lockNote = scope.querySelector("[data-visual-lock-note]");
        var playerEl = scope.querySelector("[data-visual-player]");
        if (lockNote) lockNote.hidden = true;
        if (playerEl) playerEl.hidden = false;
      });
    });
  });

  document.querySelectorAll("[data-visual-player]").forEach(function (visualPlayer) {
    var specNode = visualPlayer.querySelector("[data-visual-spec]");
    var spec = null;
    try { spec = JSON.parse(specNode ? specNode.textContent : "null"); } catch (_e) { spec = null; }
    if (!spec || !Array.isArray(spec.steps) || !spec.steps.length) return;
    var baseSteps = spec.steps;
    var stage = visualPlayer.querySelector("[data-visual-stage]");
    var captionEl = visualPlayer.querySelector("[data-visual-caption]");
    var stepLabel = visualPlayer.querySelector("[data-visual-step-label]");
    var playBtn = visualPlayer.querySelector("[data-visual-play]");
    var prevBtn = visualPlayer.querySelector("[data-visual-prev]");
    var nextBtn = visualPlayer.querySelector("[data-visual-next]");
    var resetBtn = visualPlayer.querySelector("[data-visual-reset]");
    var speedBtn = visualPlayer.querySelector("[data-visual-speed]");
    var curStep = 0, timerId = null, speedMs = 1500, cellNodes = [];

    function stopVisualTimer() {
      if (timerId) { window.clearInterval(timerId); timerId = null; }
      if (playBtn) playBtn.textContent = "▶ Play";
    }
    function ensureCells(count) {
      if (!stage) return;
      if (cellNodes.length === count && stage.firstChild) return;
      stage.innerHTML = "";
      var wrap = document.createElement("div");
      wrap.className = "visual-cells visual-cells--" + (spec.kind || "array");
      cellNodes = [];
      for (var i = 0; i < count; i++) {
        var node = document.createElement("div"); node.className = "visual-node";
        var ptr = document.createElement("span"); ptr.className = "visual-ptr";
        var cell = document.createElement("div"); cell.className = "visual-cell";
        var strong = document.createElement("strong");
        var idx = document.createElement("span"); idx.className = "visual-idx"; idx.textContent = i;
        cell.appendChild(strong); cell.appendChild(idx);
        node.appendChild(ptr); node.appendChild(cell); wrap.appendChild(node);
        cellNodes.push({ ptr: ptr, cell: cell, strong: strong });
      }
      stage.appendChild(wrap);
    }
    function renderVisualStep(idx) {
      curStep = Math.max(0, Math.min(spec.steps.length - 1, idx));
      var st = spec.steps[curStep];
      var en = englishNow();
      if (stepLabel) stepLabel.textContent = "Step " + (curStep + 1) + " / " + spec.steps.length;
      if (captionEl) captionEl.textContent = en ? st.en : st.hi;
      if (prevBtn) prevBtn.disabled = curStep === 0;
      if (nextBtn) nextBtn.disabled = curStep === spec.steps.length - 1;
      visualPlayer.querySelectorAll("[data-code-line]").forEach(function (lineEl) {
        lineEl.classList.toggle("is-active", parseInt(lineEl.getAttribute("data-code-line") || "0", 10) === st.line);
      });
      var items = st.items || [];
      if (!items.length) {
        if (stage) stage.innerHTML = '<div class="visual-empty">' + esc(en ? "(empty)" : "(khali hai)") + "</div>";
        cellNodes = [];
      } else {
        ensureCells(items.length);
        items.forEach(function (val, i) {
          var n = cellNodes[i]; if (!n) return;
          n.strong.textContent = val;
          var state = (st.done || []).indexOf(i) !== -1 ? "is-done"
            : (st.active || []).indexOf(i) !== -1 ? "is-active"
            : (st.dim || []).indexOf(i) !== -1 ? "is-dim" : "";
          n.cell.className = "visual-cell " + state;
          var ptr = st.pointers && st.pointers[String(i)] ? st.pointers[String(i)] : "";
          n.ptr.textContent = ptr;
          n.ptr.style.opacity = ptr ? "1" : "0";
        });
      }
      if (curStep === spec.steps.length - 1) { markVisualDone(spec.slug); stopVisualTimer(); }
    }
    function playFrom(start) {
      stopVisualTimer(); renderVisualStep(start);
      if (playBtn) playBtn.textContent = englishNow() ? "⏸ Pause" : "⏸ Ruko";
      timerId = window.setInterval(function () {
        if (curStep < spec.steps.length - 1) renderVisualStep(curStep + 1); else stopVisualTimer();
      }, speedMs);
    }
    if (playBtn) playBtn.addEventListener("click", function () {
      if (timerId) { stopVisualTimer(); return; }
      playFrom(curStep >= spec.steps.length - 1 ? 0 : curStep);
    });
    if (prevBtn) prevBtn.addEventListener("click", function () { stopVisualTimer(); renderVisualStep(curStep - 1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { stopVisualTimer(); renderVisualStep(curStep + 1); });
    if (resetBtn) resetBtn.addEventListener("click", function () { stopVisualTimer(); spec.steps = baseSteps; renderVisualStep(0); });
    if (speedBtn) speedBtn.addEventListener("click", function () {
      speedMs = speedMs === 1500 ? 900 : speedMs === 900 ? 2200 : 1500;
      speedBtn.textContent = speedMs === 900 ? "1.5×" : speedMs === 2200 ? "0.7×" : "1×";
      if (timerId) playFrom(curStep);
    });
    var customForm = visualPlayer.querySelector("[data-visual-custom]");
    if (customForm) customForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var input = customForm.querySelector("[data-visual-custom-input]");
      var raw = (input && input.value || "").trim(); if (!raw) return;
      if (spec.custom === "binary-search") {
        var a = [10, 20, 30, 40, 50, 60, 70], target = parseInt(raw, 10);
        if (isNaN(target)) return;
        var lo = 0, hi = a.length - 1, steps = [], dim = [];
        steps.push({ line: 2, items: a, active: [lo, hi], done: [], dim: [], pointers: { 0: "low", 6: "high" }, hi: "Target " + target + " dhoondho. low = 0, high = 6.", en: "Find target " + target + ". low = 0, high = 6." });
        while (lo <= hi) {
          var mid = lo + Math.floor((hi - lo) / 2), ptr = {};
          ptr[lo] = "low"; ptr[mid] = "mid"; ptr[hi] = "high";
          steps.push({ line: 4, items: a, active: [mid], done: [], dim: dim.slice(), pointers: ptr, hi: "mid = " + mid + ", a[mid] = " + a[mid] + ". Target " + target + " se compare karo.", en: "mid = " + mid + ", a[mid] = " + a[mid] + ". Compare with target " + target + "." });
          if (a[mid] === target) {
            var fp = {}; fp[mid] = "FOUND";
            steps.push({ line: 5, items: a, active: [], done: [mid], dim: a.map(function (_, i) { return i; }).filter(function (i) { return i !== mid; }), pointers: fp, hi: "Mil gaya! " + target + " index " + mid + " par hai.", en: "Found! " + target + " is at index " + mid + "." });
            break;
          }
          if (a[mid] < target) { for (var i = lo; i <= mid; i++) dim.push(i); lo = mid + 1; }
          else { for (var j = mid; j <= hi; j++) dim.push(j); hi = mid - 1; }
          if (lo > hi) steps.push({ line: 9, items: a, active: [], done: [], dim: a.map(function (_, i) { return i; }), pointers: {}, hi: "Range khatam. " + target + " array me nahi hai, return -1.", en: "Range empty. " + target + " is not in the array, return -1." });
        }
        spec.steps = steps;
      } else {
        var last = baseSteps[baseSteps.length - 1], items2 = (last.items || []).map(String);
        if (spec.custom === "set-add" && items2.indexOf(raw) !== -1) {
          spec.steps = baseSteps.concat([{ line: last.line, items: items2, active: [items2.indexOf(raw)], done: [], dim: [], pointers: {}, hi: raw + " pehle se set me hai — duplicate add nahi hoga, size wahi rahega.", en: raw + " is already in the set — the duplicate is ignored, size stays the same." }]);
        } else {
          var grown = items2.concat([raw]), p2 = {}; p2[grown.length - 1] = "new";
          spec.steps = baseSteps.concat([{ line: last.line, items: grown, active: [], done: [grown.length - 1], dim: [], pointers: p2, hi: raw + " aakhir me jud gaya. Ab size " + grown.length + " hai.", en: raw + " was added at the end. Size is now " + grown.length + "." }]);
        }
      }
      playFrom(0);
    });
    document.querySelectorAll("[data-lang-set]").forEach(function (b) {
      b.addEventListener("click", function () { window.setTimeout(function () { renderVisualStep(curStep); }, 0); });
    });
    renderVisualStep(0);
  });

  // 7) 1-to-1 Tournament (API primary + localStorage/bank fallback)
  var tourneyEl = document.querySelector("[data-tournament]");
  if (tourneyEl) {
    var TOURNEY_KEY = "learn-tournament";
    var bankUrl = tourneyEl.getAttribute("data-bank") || "../tournament-bank.json";
    var tRoot = tourneyEl.getAttribute("data-root") || "../";
    var lobbyEl = tourneyEl.querySelector("[data-tourney-lobby]");
    var arenaEl = tourneyEl.querySelector("[data-tourney-arena]");
    var resultEl = tourneyEl.querySelector("[data-tourney-result]");
    var sourceEl = tourneyEl.querySelector("[data-tourney-source]");
    var lbListEl = tourneyEl.querySelector("[data-tourney-lb-list]");
    var streakEl = tourneyEl.querySelector("[data-tourney-streak]");
    var bestEl = tourneyEl.querySelector("[data-tourney-best]");
    var playedEl = tourneyEl.querySelector("[data-tourney-played]");

    var selectedLevel = "EASY";
    var localBank = null;
    var activeMatch = null;
    var qIndex = 0;
    var userAnswers = [];
    var localUserScore = 0;
    var localBotScore = 0;
    var qStartMs = 0;
    var qTimerId = null;
    var secLeft = 15;

    function readTourneyStore() {
      try {
        var d = JSON.parse(localStorage.getItem(TOURNEY_KEY) || "{}");
        return d && typeof d === "object" ? d : {};
      } catch (_e) { return {}; }
    }
    function saveTourneyStore(st) {
      try { localStorage.setItem(TOURNEY_KEY, JSON.stringify(st)); } catch (_e) {}
    }
    function todayStr() {
      return new Date().toISOString().slice(0, 10);
    }
    function recordLocalMatch(summary) {
      var st = readTourneyStore();
      var today = todayStr();
      var prevDay = st.lastDay || "";
      if (prevDay !== today) {
        var yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        st.streak = prevDay === yesterday ? (st.streak || 0) + 1 : 1;
        st.lastDay = today;
      } else if (!st.streak) {
        st.streak = 1;
      }
      st.best = Math.max(st.best || 0, summary.userScore || 0);
      st.played = (st.played || 0) + 1;
      var hist = Array.isArray(st.history) ? st.history : [];
      hist.unshift(summary);
      st.history = hist.slice(0, 15);
      saveTourneyStore(st);
      paintTourneyStats();
    }
    function paintTourneyStats() {
      var st = readTourneyStore();
      var statsWrap = tourneyEl.querySelector("[data-tourney-stats]");
      var played = st.played || 0;
      if (statsWrap) statsWrap.hidden = played === 0;
      if (streakEl) streakEl.textContent = (st.streak || 0) + (englishNow() ? " days" : " din");
      if (bestEl) bestEl.textContent = (st.best || 0) + " / 10";
      if (playedEl) playedEl.textContent = String(played);
      var hist = Array.isArray(st.history) ? st.history : [];
      if (lbListEl && hist.length) {
        lbListEl.innerHTML = '<ol class="tourney__lb-ol">' + hist.slice(0, 8).map(function (m) {
          return '<li><span><strong>' + esc(m.result) + '</strong> · ' + esc(m.botName) + '</span><span>' + m.userScore + ' vs ' + m.botScore + ' (' + Math.round((m.userTimeMs || 0) / 1000) + 's)</span></li>';
        }).join("") + "</ol>";
      }
    }
    paintTourneyStats();

    tourneyEl.querySelectorAll("[data-tourney-level]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectedLevel = btn.getAttribute("data-tourney-level") || "MEDIUM";
        tourneyEl.querySelectorAll("[data-tourney-level]").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-selected", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
      });
    });

    function fetchLocalBank() {
      if (localBank) return Promise.resolve(localBank);
      return fetch(bankUrl).then(function (r) { return r.json(); }).then(function (d) {
        localBank = Array.isArray(d) ? d : [];
        return localBank;
      });
    }

    function startTourneyMatch() {
      var apiBase = resolveApiBase();
      var en = englishNow();
      if (sourceEl) sourceEl.textContent = en ? "Starting match..." : "Match shuru ho raha hai...";
      var apiPromise = apiBase
        ? fetch(apiBase + "/api/v1/tournament/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ difficulty: selectedLevel })
          }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        : Promise.reject(new Error("no api"));

      apiPromise.then(function (data) {
        activeMatch = { mode: "api", botLevel: data.botLevel, botName: data.botName, questions: data.questions };
        if (sourceEl) sourceEl.textContent = "";
        beginArena();
      }).catch(function () {
        fetchLocalBank().then(function (bank) {
          var pool = bank.filter(function (q) { return q.difficulty === selectedLevel; });
          if (pool.length < 10) pool = bank.slice();
          var shuffled = pool.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 10);
          var botNames = { EASY: "ByteBot · Rookie", MEDIUM: "ByteBot · SDE-1", HARD: "ByteBot · Principal" };
          activeMatch = { mode: "local", botLevel: selectedLevel, botName: botNames[selectedLevel] || "ByteBot", questions: shuffled };
          if (sourceEl) sourceEl.textContent = "";
          beginArena();
        });
      });
    }

    function beginArena() {
      qIndex = 0;
      userAnswers = [];
      localUserScore = 0;
      localBotScore = 0;
      if (lobbyEl) lobbyEl.hidden = true;
      if (resultEl) resultEl.hidden = true;
      if (arenaEl) arenaEl.hidden = false;
      var botNameEl = tourneyEl.querySelector("[data-tourney-bot-name]");
      if (botNameEl) botNameEl.textContent = activeMatch.botName;
      renderTourneyQuestion();
    }

    function renderTourneyQuestion() {
      if (qTimerId) { window.clearInterval(qTimerId); qTimerId = null; }
      if (!activeMatch || qIndex >= activeMatch.questions.length) {
        finishTourneyMatch();
        return;
      }
      var q = activeMatch.questions[qIndex];
      var en = englishNow();
      var total = activeMatch.questions.length;
      var prog = tourneyEl.querySelector("[data-tourney-progress]");
      var timerEl = tourneyEl.querySelector("[data-tourney-timer]");
      var metaEl = tourneyEl.querySelector("[data-tourney-qmeta]");
      var qEl = tourneyEl.querySelector("[data-tourney-q]");
      var optsEl = tourneyEl.querySelector("[data-tourney-opts]");
      var botStatus = tourneyEl.querySelector("[data-tourney-bot-status]");
      var youScoreEl = tourneyEl.querySelector("[data-tourney-you-score]");
      var botScoreEl = tourneyEl.querySelector("[data-tourney-bot-score]");
      var youBar = tourneyEl.querySelector("[data-tourney-you-bar]");
      var botBar = tourneyEl.querySelector("[data-tourney-bot-bar]");

      if (prog) prog.textContent = (qIndex + 1) + " / " + total;
      if (metaEl) metaEl.textContent = q.topic + " · " + q.difficulty;
      if (qEl) qEl.textContent = en ? (q.questionEn || q.questionHi) : (q.questionHi || q.questionEn);
      if (youScoreEl) youScoreEl.textContent = String(localUserScore);
      if (botScoreEl) botScoreEl.textContent = String(localBotScore);
      if (youBar) youBar.style.width = Math.round((localUserScore / total) * 100) + "%";
      if (botBar) botBar.style.width = Math.round((localBotScore / total) * 100) + "%";
      if (botStatus) botStatus.textContent = activeMatch.botName + (en ? " is reading..." : " soch raha hai...");

      secLeft = 15;
      if (timerEl) timerEl.textContent = secLeft + "s";
      qStartMs = Date.now();

      var botDelaySec = activeMatch.botLevel === "HARD" ? 4 : (activeMatch.botLevel === "EASY" ? 9 : 6);
      var botAcc = activeMatch.botLevel === "HARD" ? 0.85 : (activeMatch.botLevel === "EASY" ? 0.55 : 0.72);
      var botAnsweredThis = false;

      var opts = en ? (q.optionsEn || q.optionsHi) : (q.optionsHi || q.optionsEn);
      if (optsEl) {
        optsEl.innerHTML = opts.map(function (opt, idx) {
          return '<button type="button" class="quiz-opt" data-tourney-opt="' + idx + '">' + esc(opt) + "</button>";
        }).join("");
        optsEl.querySelectorAll("[data-tourney-opt]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var chosen = parseInt(btn.getAttribute("data-tourney-opt") || "-1", 10);
            recordStepAnswer(q, chosen, botAnsweredThis, botAcc);
          });
        });
      }

      qTimerId = window.setInterval(function () {
        secLeft -= 1;
        if (timerEl) timerEl.textContent = Math.max(0, secLeft) + "s";
        if (!botAnsweredThis && (15 - secLeft) >= botDelaySec) {
          botAnsweredThis = true;
          if (Math.random() < botAcc) localBotScore += 1;
          if (botScoreEl) botScoreEl.textContent = String(localBotScore);
          if (botBar) botBar.style.width = Math.round((localBotScore / total) * 100) + "%";
          if (botStatus) botStatus.textContent = activeMatch.botName + (en ? " locked an answer!" : " ne jawab lock kar diya!");
        }
        if (secLeft <= 0) {
          recordStepAnswer(q, -1, botAnsweredThis, botAcc);
        }
      }, 1000);
    }

    function recordStepAnswer(q, chosen, botAlreadyMoved, botAcc) {
      if (qTimerId) { window.clearInterval(qTimerId); qTimerId = null; }
      var elapsed = Date.now() - qStartMs;
      if (!botAlreadyMoved && Math.random() < botAcc) localBotScore += 1;
      if (typeof q.correctIndex === "number" && chosen === q.correctIndex) localUserScore += 1;
      userAnswers.push({ questionId: q.id, selectedIndex: chosen, timeMs: elapsed, q: q });
      qIndex += 1;
      renderTourneyQuestion();
    }

    function finishTourneyMatch() {
      var apiBase = resolveApiBase();
      var payload = {
        botLevel: activeMatch.botLevel,
        answers: userAnswers.map(function (a) {
          return { questionId: a.questionId, selectedIndex: a.selectedIndex, timeMs: a.timeMs };
        })
      };

      var finalize = function (res) {
        if (arenaEl) arenaEl.hidden = true;
        if (resultEl) resultEl.hidden = false;
        recordLocalMatch({
          botName: res.botName,
          botLevel: res.botLevel,
          userScore: res.userScore,
          botScore: res.botScore,
          userTimeMs: res.userTimeMs,
          result: res.result
        });
        var en = englishNow();
        var banner = tourneyEl.querySelector("[data-tourney-banner]");
        var revEl = tourneyEl.querySelector("[data-tourney-review]");
        var verdictTxt = res.result === "WIN"
          ? (en ? "You won!" : "Aap jeet gaye!")
          : res.result === "LOSS"
            ? (en ? "ByteBot won this round" : "ByteBot aage nikal gaya")
            : (en ? "Match drawn!" : "Match barabar raha!");
        if (banner) {
          banner.className = "tourney__banner tourney__banner--" + res.result.toLowerCase();
          banner.innerHTML = '<h2>' + esc(verdictTxt) + '</h2><p><strong>' + res.userScore + ' / ' + res.totalQuestions + '</strong> vs ' + esc(res.botName) + ' (<strong>' + res.botScore + ' / ' + res.totalQuestions + '</strong>) · ' + Math.round(res.userTimeMs / 1000) + 's</p>';
        }
        if (revEl) {
          revEl.innerHTML = (res.review || []).map(function (r, idx) {
            var qObj = activeMatch.questions[idx] || {};
            var qTitle = en ? (qObj.questionEn || qObj.questionHi || r.questionId) : (qObj.questionHi || qObj.questionEn || r.questionId);
            var opts = en ? (qObj.optionsEn || []) : (qObj.optionsHi || []);
            var rightTxt = opts[r.correctIndex] || ("Option " + (r.correctIndex + 1));
            var why = en ? (r.whyEn || "") : (r.whyHi || "");
            return '<li class="tourney__rev-item ' + (r.correct ? "is-ok" : "is-bad") + '">' +
              '<p><strong>' + (idx + 1) + '. ' + esc(qTitle) + '</strong> <span class="badge">' + (r.correct ? "✓" : "✗") + '</span></p>' +
              (!r.correct ? '<p class="muted">' + (en ? "Correct: " : "Sahi jawab: ") + '<strong>' + esc(rightTxt) + '</strong>' + (why ? " — " + esc(why) : "") + "</p>" : "") +
              (r.chapterLink ? '<a href="' + esc(tRoot + r.chapterLink) + '">' + (en ? "Revise chapter →" : "Chapter padho →") + "</a>" : "") +
              "</li>";
          }).join("");
        }
      };

      if (activeMatch.mode === "api" && apiBase) {
        fetch(apiBase + "/api/v1/tournament/finish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
          .then(finalize)
          .catch(function () { finalize(computeLocalTourneyResult()); });
      } else {
        finalize(computeLocalTourneyResult());
      }
    }

    function computeLocalTourneyResult() {
      var uScore = 0;
      var uTime = 0;
      var rev = userAnswers.map(function (a) {
        var ok = a.selectedIndex === a.q.correctIndex;
        if (ok) uScore += 1;
        uTime += Math.min(30000, Math.max(500, a.timeMs || 5000));
        return {
          questionId: a.questionId,
          selectedIndex: a.selectedIndex,
          correctIndex: a.q.correctIndex,
          correct: ok,
          chapterLink: a.q.chapterLink,
          whyHi: a.q.whyHi,
          whyEn: a.q.whyEn
        };
      });
      var bScore = Math.min(rev.length, localBotScore);
      var bTime = rev.length * 5000;
      var res = (uScore > bScore || (uScore === bScore && uTime < bTime)) ? "WIN"
        : (uScore < bScore || (uScore === bScore && uTime > bTime)) ? "LOSS" : "DRAW";
      return {
        botLevel: activeMatch.botLevel,
        botName: activeMatch.botName,
        userScore: uScore,
        botScore: bScore,
        totalQuestions: rev.length,
        userTimeMs: uTime,
        botTimeMs: bTime,
        result: res,
        review: rev
      };
    }

    var startBtn = tourneyEl.querySelector("[data-tourney-start]");
    var againBtn = tourneyEl.querySelector("[data-tourney-again]");
    if (startBtn) startBtn.addEventListener("click", startTourneyMatch);
    if (againBtn) againBtn.addEventListener("click", function () {
      if (resultEl) resultEl.hidden = true;
      if (lobbyEl) lobbyEl.hidden = false;
    });
  }

  // 8) AI Group Discussion (GD) Room
  var gdEl = document.querySelector("[data-gd]");
  if (gdEl) {
    var GD_KEY = "learn-gd";
    var topicsNode = gdEl.querySelector("[data-gd-topics-json]");
    var gdTopics = [];
    try { gdTopics = JSON.parse(topicsNode ? topicsNode.textContent : "[]"); } catch (_e) { gdTopics = []; }
    var setupEl = gdEl.querySelector("[data-gd-setup]");
    var roomEl = gdEl.querySelector("[data-gd-room]");
    var reportEl = gdEl.querySelector("[data-gd-report]");
    var topicsGrid = gdEl.querySelector("[data-gd-topics]");
    var todayBox = gdEl.querySelector("[data-gd-today]");
    var limitNote = gdEl.querySelector("[data-gd-limit-note]");
    var historyEl = gdEl.querySelector("[data-gd-history-list]");
    var chatEl = gdEl.querySelector("[data-gd-chat]");
    var hintsEl = gdEl.querySelector("[data-gd-hints]");
    var hintBtn = gdEl.querySelector("[data-gd-hint-btn]");
    var gdForm = gdEl.querySelector("[data-gd-form]");
    var gdInput = gdEl.querySelector("[data-gd-input]");
    var gdTimerEl = gdEl.querySelector("[data-gd-timer]");

    var gdCategory = "ALL";
    var gdDuration = 5;
    var dayIdx = gdTopics.length ? Math.floor(Date.now() / 86400000) % gdTopics.length : 0;
    var selectedTopic = gdTopics[dayIdx] || gdTopics[0] || null;
    var activeGd = null;
    var gdTimerId = null;
    var gdSecLeft = 300;

    function readGdStore() {
      try {
        var d = JSON.parse(localStorage.getItem(GD_KEY) || "{}");
        return d && typeof d === "object" ? d : {};
      } catch (_e) { return {}; }
    }
    function saveGdStore(st) {
      try { localStorage.setItem(GD_KEY, JSON.stringify(st)); } catch (_e) {}
    }
    function paintGdHistory() {
      var st = readGdStore();
      var list = Array.isArray(st.history) ? st.history : [];
      if (historyEl && list.length) {
        historyEl.innerHTML = '<ol class="tourney__lb-ol">' + list.slice(0, 10).map(function (h) {
          return '<li><span><strong>' + esc(h.topicTitle) + '</strong></span><span>' + h.overallScore + '/10 · ' + esc((h.date || "").slice(0, 10)) + "</span></li>";
        }).join("") + "</ol>";
      }
    }
    function renderGdTopics() {
      if (!topicsGrid || !gdTopics.length) return;
      var en = englishNow();
      var selTitleEl = gdEl.querySelector("[data-gd-selected-title]");
      if (selTitleEl && selectedTopic) {
        selTitleEl.textContent = en ? selectedTopic.titleEn : selectedTopic.titleHi;
      }
      if (todayBox && gdTopics[dayIdx]) {
        var td = gdTopics[dayIdx];
        var isTodaySel = selectedTopic && selectedTopic.slug === td.slug;
        todayBox.classList.toggle("is-selected", isTodaySel);
        todayBox.setAttribute("aria-pressed", isTodaySel ? "true" : "false");
        todayBox.innerHTML =
          '<span class="gd__today-top"><span class="kicker">' + (en ? "Today's topic" : "Aaj ka topic") + '</span>' +
          (isTodaySel ? '<span class="badge badge--ready">' + (en ? "Selected ✓" : "Chuna hua ✓") + "</span>" : '<span class="badge">' + (en ? "Tap to pick" : "Chunno") + "</span>") +
          "</span><strong>" + esc(en ? td.titleEn : td.titleHi) + "</strong>";
        todayBox.onclick = function () {
          selectedTopic = td;
          renderGdTopics();
        };
      }
      var filtered = gdTopics.filter(function (t) { return gdCategory === "ALL" || t.category === gdCategory; });
      topicsGrid.innerHTML = filtered.slice(0, 12).map(function (t) {
        var sel = selectedTopic && selectedTopic.slug === t.slug;
        return '<button type="button" class="gd__topic-btn' + (sel ? " is-selected" : "") + '" data-gd-pick="' + esc(t.slug) + '">' +
          '<span class="gd__topic-top"><span class="badge">' + esc(t.category) + "</span>" +
          (sel ? '<span class="badge badge--ready">' + (en ? "Selected ✓" : "Chuna hua ✓") + "</span>" : "") +
          "</span><strong>" + esc(en ? t.titleEn : t.titleHi) + "</strong></button>";
      }).join("");
      topicsGrid.querySelectorAll("[data-gd-pick]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var slug = btn.getAttribute("data-gd-pick");
          selectedTopic = gdTopics.find(function (x) { return x.slug === slug; }) || selectedTopic;
          renderGdTopics();
        });
      });
    }
    paintGdHistory();
    renderGdTopics();

    gdEl.querySelectorAll("[data-gd-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        gdCategory = btn.getAttribute("data-gd-cat") || "ALL";
        gdEl.querySelectorAll("[data-gd-cat]").forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        renderGdTopics();
      });
    });
    gdEl.querySelectorAll("[data-gd-mins]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        gdDuration = parseInt(btn.getAttribute("data-gd-mins") || "5", 10);
        gdEl.querySelectorAll("[data-gd-mins]").forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
      });
    });

    function appendGdTurns(turns) {
      if (!chatEl || !Array.isArray(turns)) return;
      turns.forEach(function (t) {
        var isMe = t.role === "Candidate";
        var item = document.createElement("div");
        item.className = "gd__msg " + (isMe ? "gd__msg--me" : "gd__msg--ai");
        item.innerHTML = '<div class="gd__msg-head"><strong>' + esc(t.speaker) + '</strong><span class="badge">' + esc(t.role) + "</span></div><p>" + esc(t.text) + "</p>";
        chatEl.appendChild(item);
      });
      chatEl.scrollTop = chatEl.scrollHeight;
    }

    function startGdSession() {
      if (!selectedTopic) return;
      var en = englishNow();
      var today = new Date().toISOString().slice(0, 10);
      var st = readGdStore();
      if (st.lastGdDate === today) {
        if (limitNote) limitNote.textContent = en ? "Daily limit: 1 free GD/day completed today. Come back tomorrow!" : "Daily limit: Aaj ka 1 free GD poora ho gaya. Kal phir aao!";
        return;
      }
      var apiBase = resolveApiBase();
      var reqBody = { topicSlug: selectedTopic.slug, topicTitle: selectedTopic.titleEn, durationMinutes: gdDuration };
      var apiCall = apiBase
        ? fetch(apiBase + "/api/v1/gd/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(reqBody)
          }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        : Promise.reject(new Error("no api"));

      apiCall.then(function (res) {
        openGdRoom({ mode: "api", sessionId: res.sessionId, topic: selectedTopic, turns: res.turns });
      }).catch(function () {
        var localTurns = [
          { speaker: "Rohan", role: "Moderator", text: "Welcome! Today's topic is: \"" + selectedTopic.titleEn + "\". Share a clear point with one example." },
          { speaker: "Aarav", role: "Supporter", text: selectedTopic.forPoints[0] || "Clear structure and measurable outcomes make the biggest difference here." }
        ];
        openGdRoom({ mode: "local", sessionId: "local-" + Date.now(), topic: selectedTopic, turns: localTurns });
      });
    }

    function openGdRoom(session) {
      activeGd = session;
      if (setupEl) setupEl.hidden = true;
      if (reportEl) reportEl.hidden = true;
      if (roomEl) roomEl.hidden = false;
      var catEl = gdEl.querySelector("[data-gd-room-cat]");
      var titleEl = gdEl.querySelector("[data-gd-room-title]");
      if (catEl) catEl.textContent = session.topic.category;
      if (titleEl) titleEl.textContent = englishNow() ? session.topic.titleEn : session.topic.titleHi;
      if (hintsEl) {
        hintsEl.hidden = true;
        hintsEl.innerHTML = '<div><strong>For:</strong><ul>' + session.topic.forPoints.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") +
          '</ul></div><div><strong>Against:</strong><ul>' + session.topic.againstPoints.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul></div>";
      }
      if (chatEl) chatEl.innerHTML = "";
      appendGdTurns(session.turns);
      if (gdTimerId) window.clearInterval(gdTimerId);
      gdSecLeft = gdDuration * 60;
      paintGdTimer();
      gdTimerId = window.setInterval(function () {
        gdSecLeft -= 1;
        paintGdTimer();
        if (gdSecLeft <= 0) finishGdSession();
      }, 1000);
    }

    function paintGdTimer() {
      if (!gdTimerEl) return;
      var m = Math.floor(Math.max(0, gdSecLeft) / 60);
      var s = Math.max(0, gdSecLeft) % 60;
      gdTimerEl.textContent = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    }

    if (hintBtn && hintsEl) {
      hintBtn.addEventListener("click", function () {
        var open = hintsEl.hidden;
        hintsEl.hidden = !open;
        hintBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }

    if (gdForm && gdInput) {
      gdForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var msg = (gdInput.value || "").trim();
        if (!msg || !activeGd) return;
        gdInput.value = "";
        var myTurn = { speaker: "You", role: "Candidate", text: msg };
        activeGd.turns.push(myTurn);
        appendGdTurns([myTurn]);

        var apiBase = resolveApiBase();
        if (activeGd.mode === "api" && apiBase) {
          fetch(apiBase + "/api/v1/gd/reply", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId: activeGd.sessionId, message: msg })
          }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
            .then(function (res) {
              activeGd.turns = activeGd.turns.concat(res.newTurns || []);
              appendGdTurns(res.newTurns || []);
            }).catch(function () { appendLocalGdReply(msg); });
        } else {
          appendLocalGdReply(msg);
        }
      });
    }

    function appendLocalGdReply(msg) {
      var turnCount = activeGd.turns.filter(function (t) { return t.role === "Candidate"; }).length;
      var snippet = msg.length > 55 ? msg.slice(0, 52) + "..." : msg;
      var replies = turnCount % 2 === 1
        ? [
            { speaker: "Meera", role: "Challenger", text: "Interesting point on \"" + snippet + "\", though what about edge cases like scale or strict deadlines?" },
            { speaker: "Rohan", role: "Moderator", text: "Good counter, Meera. Can you back your stance with one concrete example?" }
          ]
        : [
            { speaker: "Aarav", role: "Supporter", text: "I agree with \"" + snippet + "\" — that makes the argument far more practical." },
            { speaker: "Meera", role: "Challenger", text: "Before wrapping up, what one metric proves this works?" }
          ];
      activeGd.turns = activeGd.turns.concat(replies);
      appendGdTurns(replies);
    }

    function finishGdSession() {
      if (gdTimerId) { window.clearInterval(gdTimerId); gdTimerId = null; }
      if (!activeGd) return;
      var showReport = function (rep) {
        if (roomEl) roomEl.hidden = true;
        if (reportEl) reportEl.hidden = false;
        var st = readGdStore();
        st.lastGdDate = new Date().toISOString().slice(0, 10);
        var hist = Array.isArray(st.history) ? st.history : [];
        hist.unshift({ topicTitle: rep.topicTitle, overallScore: rep.overallScore, date: new Date().toISOString() });
        st.history = hist.slice(0, 15);
        saveGdStore(st);
        paintGdHistory();
        var en = englishNow();
        if (reportEl) {
          reportEl.innerHTML =
            '<div class="gd__score-grid">' +
            '<div class="tourney__stat"><span>' + (en ? "Points" : "Points") + '</span><strong>' + rep.pointsScore + '/10</strong></div>' +
            '<div class="tourney__stat"><span>' + (en ? "Clarity" : "Saaf baat") + '</span><strong>' + rep.clarityScore + '/10</strong></div>' +
            '<div class="tourney__stat"><span>English</span><strong>' + rep.englishScore + '/10</strong></div>' +
            '<div class="tourney__stat"><span>Overall</span><strong>' + rep.overallScore + '/10</strong></div>' +
            "</div>" +
            '<h3>' + (en ? "English & Clarity Fixes" : "Sudhaar aur English tips") + "</h3>" +
            "<ul>" + (rep.corrections || []).map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul>" +
            '<p><strong>' + (en ? "Next time say:" : "Agli baar ye bolo:") + '</strong> ' + esc(rep.nextTimeSay) + "</p>" +
            '<div class="note"><strong>' + (en ? "Model 60s summary:" : "Model 60s jawab:") + '</strong><p>' + esc(rep.modelAnswer) + "</p></div>" +
            '<div class="actions"><button type="button" class="btn" data-gd-back>' + (en ? "Back to topics" : "Topics par wapas") + "</button></div>";
          var backBtn = reportEl.querySelector("[data-gd-back]");
          if (backBtn) backBtn.addEventListener("click", function () {
            reportEl.hidden = true;
            if (setupEl) setupEl.hidden = false;
          });
        }
      };

      var apiBase = resolveApiBase();
      if (activeGd.mode === "api" && apiBase) {
        fetch(apiBase + "/api/v1/gd/finish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: activeGd.sessionId })
        }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
          .then(showReport)
          .catch(function () { showReport(computeLocalGdReport()); });
      } else {
        showReport(computeLocalGdReport());
      }
    }

    function computeLocalGdReport() {
      var texts = activeGd.turns.filter(function (t) { return t.role === "Candidate"; }).map(function (t) { return t.text; });
      var joined = texts.join(" ").trim();
      var words = joined ? joined.split(/\s+/).length : 0;
      var hasEx = /\b(for example|for instance|like|because|such as)\b/i.test(joined);
      var points = Math.min(10, Math.max(2, texts.length * 2 + (hasEx ? 2 : 0) + (words >= 40 ? 2 : 0)));
      var clarity = Math.min(10, Math.max(3, texts.length >= 2 ? 7 : 4));
      var corrs = [];
      if (/myself /i.test(joined)) corrs.push('Avoid "myself <Name>" — say "I am <Name>".');
      if (/revert back/i.test(joined)) corrs.push('Use "reply" instead of "revert back".');
      if (!hasEx) corrs.push('Add one concrete example ("For example, in a backend team...") to strengthen your stance.');
      if (words < 25) corrs.push("Write 2–3 complete sentences per turn (35+ words) so your argument feels complete.");
      if (!corrs.length) corrs.push("Clean phrasing! Next step: acknowledge one counter-point before stating your conclusion.");
      var eng = Math.min(10, Math.max(5, 9 - Math.max(0, corrs.length - 1)));
      return {
        topicTitle: activeGd.topic.titleEn,
        pointsScore: points,
        clarityScore: clarity,
        englishScore: eng,
        overallScore: Math.round((points + clarity + eng) / 3),
        corrections: corrs,
        nextTimeSay: "I see Aarav's point; however, we must balance speed with long-term reliability. For example, clear metrics help teams stay aligned.",
        modelAnswer: "On \"" + activeGd.topic.titleEn + "\", there is a clear trade-off between speed and structure. A balanced approach with measurable outcomes works best."
      };
    }

    var gdStartBtn = gdEl.querySelector("[data-gd-start]");
    var gdFinishBtn = gdEl.querySelector("[data-gd-finish]");
    if (gdStartBtn) gdStartBtn.addEventListener("click", startGdSession);
    if (gdFinishBtn) gdFinishBtn.addEventListener("click", finishGdSession);
  }
})();

# Contributing to iwilllearn

Thanks for helping. iwilllearn teaches backend engineering to freshers in
simple Hinglish + English. Every chapter must be correct, runnable, and easy
to read. Read [CHAPTER_GUIDE.md](CHAPTER_GUIDE.md) first — it is the full
rulebook. This page is the short version.

## Chapter rules

- **Analogy first.** Open with one real-world picture before any definition
  or technical word.
- **One concept per chapter.** Do not stack unrelated topics on one page.
- **Production trade-offs.** Show what the tool costs, when not to use it,
  and what breaks in production — not theory only.
- **Failure modes.** Name the real failure (stampede, split brain, double
  charge, ...) and its mitigation.
- **Verifiable code.** Real, idiomatic, copy-pasteable code. Expected output
  must match actual output. No fake stand-ins that print a fixed word.
  Dependencies (`pom.xml`, etc.) shown where a library is needed.
- **Golden rule — fix everywhere.** A claim lives in body, summary,
  pitfalls, FAQ, quiz, interview lines, description, and dry-run. Change all
  of them, in both languages. Grep the old wording; zero must remain.
- **Both languages, same truth.** Hinglish in `chapter.md`, English in
  `chapter.en.md`. Parity is mandatory; one language per file.
- **Quiz + practice.** 3 quiz Q&As with verified answers. Practice uses new
  inputs, never the lesson inputs recalled.
- **Interview say-lines.** 2–3 short sentences a fresher can say out loud.
  No long paragraphs.
- **No false absolutes.** Qualify version- and engine-specific claims.
  Documented behaviour (status codes, expiry, retries) must exist in code.
- **Word cap.** Stay inside the validator limits in `build.mjs`
  (chapter word count, summary/mistake bullet counts). The build enforces it.
- **No ahead-of-teaching.** Use only syntax taught in this or earlier
  chapters. If a later idea is unavoidable, tag it "later, after chX".

## Before you open a PR

```sh
node build.mjs            # full build: pages + Java compile + SQL checks
node build.mjs --no-java  # fast build without javac/SQLite checks
node smoke.mjs            # browser smoke (needs: npm ci && npx playwright install chromium)
```

Edit source markdown only. Generated HTML is committed (GitHub Pages serves
it), so commit source and generated output together. Never hand-edit
generated HTML.

## PR checklist

- [ ] Chapter follows CHAPTER_GUIDE.md (analogy, trade-offs, failure modes)
- [ ] Code runs; expected output matches real output
- [ ] Both languages updated, parity checked
- [ ] Old wording grepped — zero survivors in either language
- [ ] Quiz answers verified; practice uses new inputs
- [ ] Interview say-lines are 2–3 short sentences
- [ ] `node build.mjs` passes and generated output is committed
- [ ] No absolute claims without version/engine qualifiers

## License of contributions

Code contributions are MIT; content contributions are CC BY-SA 4.0.
See [LICENSE](LICENSE).

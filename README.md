# iwilllearn

**I will learn.** Backend engineering notes for freshers — Java, Spring,
DSA, SQL, System Design and more — written in simple Hinglish + English,
analogy first, with runnable code, production trade-offs, and failure modes
in every chapter.

Live site: https://abhishek2k21.github.io/iwilllearn/

## How it works

Static site. Markdown in `content/` is built into HTML by `build.mjs`.
Generated HTML is committed and served as-is by GitHub Pages (or Vercel) —
the host does not run the builder. All internal links are relative, so the
site works unchanged on a custom domain or Vercel; only `SITE_URL` in
`build.mjs` (canonical/OG/sitemap URLs) names the production origin.

Do not hand-edit generated output (`index.html`, `course/`, `blog/`,
`search/`, `assets/`, `search-index.json`, `sitemap.xml`). Edit source,
rebuild, commit both.

**CI-verified badge (Zero-Lie):** every chapter page carries a badge
computed from the exact jobs the full CI build checks for that chapter —
for example `✓ CI-verified: Java ×3 run (JDK 21) · SQL ×2 run`. Java is
compiled with `--release 21` and run with output compared, SQL is executed
in SQLite with output compared, JS is run, YAML/JSON is syntax-checked; any
mismatch fails the build, so a wrong output cannot ship. The badge links to
the [workflow runs](https://github.com/abhishek2k21/iwilllearn/actions/workflows/learn-site.yml).
Concept-model and `code: none` chapters show a dashed chip saying the code
is not executed instead of claiming verification.

## Local build

```sh
node build.mjs            # full build: pages + Java compile/run checks + SQL checks
node build.mjs --no-java  # fast build, skips javac and SQLite checks
npm ci                    # browser smoke dependencies (Playwright)
npx playwright install chromium
node smoke.mjs            # browser smoke test
node check-external.mjs   # external link check
```

Requirements: Node 22+. Full build also uses JDK 21 and SQLite.

## Structure

```
content/          chapter + blog markdown (source of truth)
syllabus/         course tracks and section definitions
src/              site.css / site.js / fonts (copied to assets/ at build)
tools/            audit + SQL runner helpers
projects/         runnable chapter projects (e.g. Spring library)
build.mjs         static builder + content validator
smoke.mjs         Playwright browser smoke test
check-external.mjs external link checker
CHAPTER_GUIDE.md  chapter style rulebook
course/ blog/ search/ assets/ index.html   generated output (committed)
.github/workflows/ CI: rebuild, stale-check, smoke, link check
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHAPTER_GUIDE.md](CHAPTER_GUIDE.md).

## License

Open-core: code is MIT, learning content is CC BY-SA 4.0. See
[LICENSE](LICENSE).

## Break & Fix Production Labs (`labs/`)

Reproducible Spring Boot 3.4.1 / Java 21 failure labs with `docker-compose.lab.yml`, load scripts, `verify.sh`, and a 2-line `fix.patch`:

- [hikaricp-pool-exhaustion](labs/hikaricp-pool-exhaustion/README.md) — pool starvation under slow `@Transactional` calls
- [n-plus-one-queries](labs/n-plus-one-queries/README.md) — `1 + N` lazy-loading queries exposed via Hibernate statistics
- [half-open-circuit-breaker](labs/half-open-circuit-breaker/README.md) — leaked `HALF_OPEN` semaphore permit wedging recovery

## Phase 2 (backend, in `api/`)

The static site still runs on GitHub Pages / Vercel as-is. Alongside it,
`api/` now holds the Phase-2 backend — Java 21, Spring Boot 3.4.1,
PostgreSQL 16, Redis 7 — for auth (GitHub/Google OAuth2 login issuing
JWTs), progress tracking, and related features. The API is additive; the
static content layer is unchanged.

One command runs the whole stack (API + Postgres + Redis, healthcheck-gated):

```sh
cp .env.example .env   # fill in JWT_SECRET + OAuth secrets
docker compose up --build
curl http://localhost:8080/actuator/health
```

See [`api/README.md`](api/README.md) for architecture, local Maven run,
environment variables, and OAuth app setup.

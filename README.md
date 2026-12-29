# iwilllearn

Millions of engineering freshers understand backend logic fastest in **Hinglish**, yet get blocked by English-only documentation and unverified tutorials. **iwilllearn** teaches Java, Spring Boot, SQL, and System Design in **Hinglish + English** on one URL, with every runnable snippet and production lab verified in CI.

- **Live site:** https://abhishek2k21.github.io/iwilllearn/
- **Scale:** 587 chapters · 622 Java files · 39 courses
- **5 Differentiators:**
  1. **Live `code-ref`:** Chapters embed real production files from `api/` with build-time drift checks (`tools/build/code-ref.mjs`).
  2. **Zero-Lie CI Badge:** Every runnable Java/SQL block is compiled and output-checked in CI (`JDK 21` + SQLite + Playwright).
  3. **Interview Mode:** 90-second timed prompt + Junior-vs-Senior phrasing reveal (`src/site.js`).
  4. **Break & Fix Labs (`labs/`):** Docker-verified production failures (`hikaricp-pool-exhaustion`, `n-plus-one-queries`, `half-open-circuit-breaker`) with 2-line `fix.patch`.
  5. **30-Min Cram (`/cram/`):** Ranks quiz mistakes and incomplete chapters via `GET /api/v1/cram` with automatic `localStorage` offline fallback.
- **Roadmap:** Static site + Phase-2 Spring Boot 3.4.1 / PostgreSQL 16 / Redis 7 backend (`api/`, live) → cloud sandboxed lab execution → regional language expansion & college cohorts.
- **License:** Open-core — code is `MIT`, learning content is `CC BY-SA 4.0` ([LICENSE](LICENSE)).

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
- [redis-cache-stampede](labs/redis-cache-stampede/README.md) — hot-key expiry stampede hammering the DB, SET NX lock fix
- [thread-pool-queue-saturation](labs/thread-pool-queue-saturation/README.md) — unbounded executor queue hiding overload, bounded queue + rejection fix
- [db-deadlock-lock-ordering](labs/db-deadlock-lock-ordering/README.md) — opposite lock ordering deadlock, consistent ordering fix
- [jwt-clock-skew](labs/jwt-clock-skew/README.md) — skewed validator clock rejecting fresh tokens, 60s leeway fix
- [kafka-consumer-rebalance](labs/kafka-consumer-rebalance/README.md) — slow batch exceeding `max.poll.interval.ms`, rebalance loop, poll tuning fix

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

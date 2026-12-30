# 32-Prompts Production & Platform Audit Checklist

Audit baseline across **content accuracy, interactive pedagogy, security, reliability, database safety, observability, frontend UX, and cloud deployment** for `iwilllearn`.

| # | Area | Audit Prompt / Requirement | Status | Implementation & Verification Evidence |
|---|---|---|---|---|
| 01 | Content | Bilingual parity (`hi-Latn` `.md` + English `.en.md`) on one URL without language leaks | **PASS** | `build.mjs` + `tools/build/content-lint.mjs` (`587/587` chapters, `6/6` blog posts, `smoke.mjs` English leak scanner) |
| 02 | Content | Build-time Java 21 compilation & output verification (`javac --release 21`) | **PASS** | `tools/build/code-verifier.mjs` (`631` Java snippets checked; `concept-model` explicitly labeled) |
| 03 | Content | Build-time SQL execution & result-table verification against SQLite + MySQL/Postgres notes | **PASS** | `tools/build/code-verifier.mjs` (`62` SQL scripts verified + engine difference rules enforced) |
| 04 | Content | Live `:::code-ref` embeds from `api/` with line-range & anchor drift guards | **PASS** | `tools/build/code-ref.mjs` (build fails immediately if `api/` refactors move referenced lines) |
| 05 | Pedagogy | In-browser JDK 21 interactive `Run` / `Edit` (`Chalao` / `Badlo`) with `stdin` support | **PASS** | `tools/build/renderer.mjs` + `src/site.js` (Oracle Cloud `/api/v1/run` primary, Wandbox JDK 21 fallback) |
| 06 | Pedagogy | Mid-chapter `:::check` instant-check questions across Java Core, DSA, and SQL | **PASS** | `232` checks per language (`464` bilingual blocks across `68` Java Core + `28` DSA + `20` SQL chapters) |
| 07 | Pedagogy | End-of-practice `:::fix` broken-code debugging exercises across all 68 Java Core chapters | **PASS** | `68/68` Java Core chapters (`136` bilingual `:::fix` blocks), JDK-verified broken-fail & fixed-match |
| 08 | Pedagogy | 90-second timed `Interview Mode` with Junior vs. Senior trade-off phrasing reveal | **PASS** | `tools/build/content-lint.mjs` (`validateInterviewBlock`) + `src/site.js` timer & hint-hiding state |
| 09 | Pedagogy | Hands-on Docker `Break & Fix` production failure labs + internal `/labs/` catalog | **PASS** | `labs/*` (`8` reproducible Spring Boot/Postgres/Redis/Kafka failure labs + `verify.sh` + `fix.patch`) & `/labs/` |
| 10 | Pedagogy | Personalized `30-Min Interview Cram` filling exact `30 / 30 min` (API + `localStorage` fallback) | **PASS** | `CramService.java` + `CramServiceTest.java` (`7/7` tests assert `30` min) + `src/site.js` offline planner |
| 11 | Pedagogy | Visible `localStorage` chapter done ticks + live course `%` progress bars + 1-3-7d spaced review | **PASS** | `renderer.mjs` (`progressBarMarkup`, `.tick`) + `src/site.js` (`paintDone`, `learn-done`, `learn-sr`) |
| 12 | Community | Daily bilingual engineering blog + CLI generator + valid RSS 2.0 feed | **PASS** | `content/blog/*.md` (`.en.md`), `tools/new-post.mjs`, `blog/feed.xml` (`xmllint --noout` exit `0`) |
| 13 | Community | Prefilled `Ask a doubt` GitHub Issue template with chapter URL & login note | **PASS** | `doubtIssueUrl()` & `captureBanner()` in `tools/build/renderer.mjs` |
| 14 | Security | **Argon2id delegating password encoder** (`{argon2id}`, 1 GB VM-safe `19 MiB`) with **legacy BCrypt verification & auto-upgrade** | **PASS** | `SecurityConfig.buildDelegatingPasswordEncoder`, `AuthService.java`, `AuthPasswordEncoderTest.java` |
| 15 | Security | Constant-work dummy password check on unknown/OAuth-only login to prevent user enumeration | **PASS** | `AuthService.dummyPasswordHash` encoded with active Argon2id parameters at startup |
| 16 | Security | Short-lived HS256 access JWT (`15m`) + rotating `HttpOnly`/`Secure`/`SameSite=Lax` refresh cookie (`7d`) | **PASS** | `JwtService.java`, `RefreshTokenCookies.java`, `JwtServiceTest.java` |
| 17 | Security | Refresh-token family reuse detection revoking entire session family on replay | **PASS** | `RefreshTokenService.java` + `RefreshTokenServiceTest.java` |
| 18 | Security | Fail-fast production secret validation (rejects dev `JWT_SECRET` or wildcard `*` CORS) | **PASS** | `ProdConfigValidator.java` + `SecurityConfig.corsConfigurationSource` |
| 19 | Security | Distributed Redis Lua rate limiting (`INCR` + `PEXPIRE`) per user / IP with graceful fail-open | **PASS** | `RateLimiterService.java`, `RateLimitFilter.java`, `RateLimiterServiceTest.java` |
| 20 | Security | Sandboxed `/api/v1/run` Java 21 execution (non-root container, `5s` kill timeout, `-Xmx64m`, `64 KB` output cap, concurrency semaphore, IP rate limit) | **PASS** | `JavaSandboxRunner.java`, `CodeRunnerController.java`, `JavaSandboxRunnerTest.java` |
| 21 | Security | RFC 9457 `application/problem+json` error responses hiding internal stack traces in prod | **PASS** | `GlobalExceptionHandler.java`, `ProblemDetailAuthenticationEntryPoint.java`, `server.error.include-stacktrace: never` |
| 22 | Reliability | **Explicit API, Tomcat, MVC async, `@Transactional`, HikariCP, JPA query, Redis, and HTTP client timeouts** | **PASS** | `api/src/main/resources/application.yml` (`5s` connect, `15s` request, `10s` tx, `5s` SQL query, `2s` Redis) |
| 23 | Reliability | Graceful SIGTERM shutdown (`server.shutdown: graceful`, `30s` phase, `exec java` PID 1, `35s` stop grace) | **PASS** | `application.yml`, `api/Dockerfile`, `docker-compose.yml` |
| 24 | Database | Flyway-owned PostgreSQL 16 schema (`V1`–`V4`) with `ddl-auto: validate` & `open-in-view: false` | **PASS** | `api/src/main/resources/db/migration/V1..V4.sql` + `application.yml` |
| 25 | Database | **Automated daily `pg_dump` backup script (`ops/backup-db.sh`) with gzip verification, `0600` perms, 14-day retention & VM cron** | **PASS** | `ops/backup-db.sh`, `api/DEPLOY.md` Section 6, installed & verified on Oracle Cloud VM |
| 26 | Observability | **Micrometer `p95` (`0.5, 0.95, 0.99`) percentiles + Prometheus histogram buckets & SLOs on `http.server.requests`** | **PASS** | `application.yml` (`management.metrics.distribution`), ADMIN-gated `/actuator/prometheus` |
| 27 | Observability | Structured JSON logging in `prod` profile + Kubernetes/Docker liveness & readiness probes | **PASS** | `logback-spring.xml`, `/actuator/health/liveness`, `/actuator/health/readiness` |
| 28 | Analytics | Cookieless, privacy-friendly GoatCounter analytics across 100% of static pages (`639/639`) | **PASS** | `tools/build/config.mjs`, `analyticsTags()` in `tools/build/renderer.mjs`, `404.html` |
| 29 | Frontend UX | **`120ms` search input debounce** on both header instant search and `/search/` page | **PASS** | `src/site.js` (`SEARCH_DEBOUNCE_MS = 120`, canceled cleanly on submit/clear/Escape) |
| 30 | Frontend UX | **Bilingual (`hi-Latn` + `en`) search empty state** with clickable topic recovery pills | **PASS** | `src/site.js` (`.search-empty` + `.header-results__empty`) & `src/site.css` (`44px` chips) |
| 31 | Frontend UX | Mobile-first responsive layout (`0px` overflow at `390px`), `44px` tap targets, Dark/Light themes, `prefers-reduced-motion` | **PASS** | `src/site.css`, `smoke.mjs`, live desktop (`1280px`) & mobile (`390px`) browser verification |
| 32 | Deployment | Multi-stage non-root Docker deployment behind Caddy auto-TLS on Oracle Cloud Always Free VM | **PASS** | Live at `https://152-70-69-118.sslip.io` (`postgres`, `redis`, `api` healthy + daily backup cron active) |

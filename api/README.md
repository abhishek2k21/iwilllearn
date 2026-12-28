# iwilllearn-api (Phase 2 backend)

Spring Boot backend that plugs in behind the static iwilllearn site for
auth, progress tracking, and related features. The static content layer
stays as-is; this API is additive.

> **Caveat:** these build/infra files were authored on a VM without a JDK
> toolchain run against them — the code was **not compiled** there. First
> step on a real machine: `./mvnw -v` then `./mvnw test` (needs Docker for
> Testcontainers) and fix anything that surfaces.

## Stack

| Piece | Choice |
|---|---|
| Language / runtime | Java 21 |
| Framework | Spring Boot **3.4.1** (exact, via `spring-boot-starter-parent`) |
| Build | Maven 3.9.9 (`./mvnw`, see wrapper note below) |
| Database | PostgreSQL 16, JPA/Hibernate (`ddl-auto: validate`) |
| Migrations | Flyway (`src/main/resources/db/migration`) — schema owner |
| Cache / tokens / rate limit | Redis 7 (Spring Data Redis, Lettuce) |
| Auth | Spring Security + OAuth2 login (GitHub, Google) issuing JWTs |
| JWT | JJWT 0.12.6 (`jjwt-api` / `jjwt-impl` / `jjwt-jackson`) |
| API docs | springdoc-openapi 2.7.0 (Swagger UI, local profile only) |
| Logging | Logback + logstash-logback-encoder 8.0 (JSON in prod, plain in local) |
| Metrics | Actuator + Micrometer Prometheus registry |
| Tests | JUnit 5, Spring Security Test, Testcontainers (PostgreSQL) |

Rate limiting is **hand-rolled**: a Redis Lua script (atomic
`INCR` + `PEXPIRE` per key) executed via Spring Data Redis. There is no
Bucket4j dependency on purpose — one less library, and the limiter state
is shared across API instances because it lives in Redis.

## Architecture

```
Browser (static site, GitHub Pages / Vercel)
   |  HTTPS, Bearer JWT, CORS allow-list
   v
api/  Spring Boot 3.4.1 (Java 21, port 8080)
   |-- Spring Security: OAuth2 login (GitHub/Google) -> JWT access token
   |                    + refresh token (rotated, stored server-side)
   |-- Controllers -> services -> Spring Data JPA repositories
   |-- Flyway migrations own the schema; Hibernate only validates it
   |-- Actuator: /actuator/health, /info, /metrics, /prometheus
   |
   +--> PostgreSQL 16   users, progress, refresh tokens, ...
   +--> Redis 7         cache, refresh-token / session state,
                        Lua-script rate limiting
```

Config is env-var driven (`src/main/resources/application.yml`); no secret
is committed. Profiles: `local` (plain logs, Swagger on, health details
shown) and `prod` (JSON logs, Swagger off, health details hidden).

## Run it

### Option A — Docker Compose (one command, from repo root)

```sh
cp .env.example .env      # fill in JWT_SECRET + OAuth secrets
docker compose up --build
curl http://localhost:8080/actuator/health
```

Compose starts `postgres` (16-alpine) and `redis` (7-alpine, AOF on),
waits for both healthchecks, then starts `api` (built from
`api/Dockerfile`, non-root user, healthcheck on `/actuator/health`).
Host ports are env-configurable: `API_PORT`, `POSTGRES_PORT`, `REDIS_PORT`.
`.env` is optional for a first smoke boot (dev defaults apply), but
`JWT_SECRET` and the OAuth client secrets must be real for real use.

### Option B — Local Maven run

Needs JDK 21 and local Postgres + Redis. Easiest: start only the data
services from compose, run the API on the host.

```sh
docker compose up -d postgres redis
cd api
SPRING_PROFILES_ACTIVE=local ./mvnw spring-boot:run
# Swagger UI: http://localhost:8080/swagger-ui.html
```

On Windows use `mvnw.cmd` and set env vars in your shell / IDE run config.
Datasource defaults point at `localhost:5432/iwilllearn`
(user/password `iwilllearn`); override with `DB_URL` / `DB_USER` /
`DB_PASSWORD`. Redis defaults: `localhost:6379`, no password.

### Maven wrapper note

`mvnw` / `mvnw.cmd` here are small bootstrap scripts, **not** the official
Maven Wrapper — the wrapper binary jar is not committed. They download the
pinned Maven 3.9.9 into `~/.m2/wrapper/dists/` on first run and fall back
to a system `mvn` (with a warning) if the download fails. To install the
official wrapper instead, run once: `mvn wrapper:wrapper -Dmaven=3.9.9`.
The pin lives in `.mvn/wrapper/maven-wrapper.properties`.

## Environment variables

Full annotated template: [`../.env.example`](../.env.example).

| Variable | Default | Purpose |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` in compose, `local` otherwise | Profile: `local` / `prod` |
| `API_PORT` | `8080` | Host port for the API container |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | `iwilllearn` / `iwilllearn` / `iwilllearn` | Postgres container + API credentials in compose |
| `POSTGRES_PORT` / `REDIS_PORT` | `5432` / `6379` | Host ports for data services |
| `DB_URL` / `DB_USER` / `DB_PASSWORD` | `jdbc:postgresql://localhost:5432/iwilllearn`, `iwilllearn`, `iwilllearn` | Datasource when running outside compose (compose overrides) |
| `REDIS_HOST` / `REDIS_PASSWORD` | `localhost` / empty | Redis connection outside compose; password also enables Redis `--requirepass` in compose |
| `JWT_SECRET` | dev-only placeholder | HS256 signing secret, ≥ 32 bytes. Generate: `openssl rand -base64 48` |
| `JWT_ISSUER` | `iwilllearn-api` | JWT `iss` claim |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL` | `PT15M` / `P7D` | ISO-8601 token lifetimes |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | `change-me` | GitHub OAuth app credentials |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | `change-me` | Google OAuth client credentials |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:8080,http://localhost:3000,http://127.0.0.1:5500` | Comma-separated exact frontend origins |
| `RATE_LIMIT_ENABLED` / `RATE_LIMIT_RPM` | `true` / `120` | Redis Lua rate limiter switch / requests per minute |
| `LOG_LEVEL` | `INFO` | Level for `com.iwilllearn` |
| `JAVA_OPTS` | `-XX:MaxRAMPercentage=75.0 ...` | JVM options in the container |

Canonical config keys in `application.yml` are `app.jwt.*`, `app.cors.*`,
`app.rate-limit.*` (bare `jwt.*` / `cors.*` aliases point at the same env
values).

## OAuth app setup

Login start URLs: `/oauth2/authorization/github` and
`/oauth2/authorization/google`. Spring Security's default redirect URIs —
register exactly these as callback/redirect URLs:

| Provider | Local callback URL | Production |
|---|---|---|
| GitHub | `http://localhost:8080/login/oauth2/code/github` | `https://<api-domain>/login/oauth2/code/github` |
| Google | `http://localhost:8080/login/oauth2/code/google` | `https://<api-domain>/login/oauth2/code/google` |

**GitHub:** github.com → Settings → Developer settings → OAuth Apps →
*New OAuth App*. Homepage URL `http://localhost:8080`, Authorization
callback URL as above. Copy Client ID, generate a Client Secret, put both
in `.env` (`GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`). Scopes requested:
`read:user`, `user:email`. Use a separate OAuth app for production.

**Google:** console.cloud.google.com → APIs & Services → Credentials →
*Create credentials → OAuth client ID → Web application*. Add the redirect
URI above (and your production one). Put the client ID/secret in `.env`
(`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`). Scopes: `openid`, `profile`,
`email`. While the consent screen is in *Testing*, only listed test users
can log in.

With placeholder (`change-me`) credentials the app still boots; only the
OAuth redirect to the provider will fail.

## API endpoint summary

> The Java sources are added separately; treat this as the intended
> contract and verify against the controllers / OpenAPI doc
> (`/v3/api-docs`, local profile) once they land.

| Area | Endpoints |
|---|---|
| Health / ops | `GET /actuator/health`, `/actuator/info`, `/actuator/metrics`, `/actuator/prometheus` |
| API docs (local only) | `GET /swagger-ui.html`, `GET /v3/api-docs` |
| OAuth2 login | `GET /oauth2/authorization/github`, `GET /oauth2/authorization/google`, callbacks under `/login/oauth2/code/{github,google}` |
| Auth / session | JWT access token as `Authorization: Bearer …`; refresh + logout endpoints under `/api/v1/auth/…` |
| User / progress | Current-user and chapter-progress endpoints under `/api/v1/…` |

## Testing

```sh
cd api
./mvnw test
```

Integration tests use **Testcontainers** (`org.testcontainers:postgresql`
+ `junit-jupiter`, versions managed by the Spring Boot parent), so a
running Docker daemon is required; they spin up a real PostgreSQL 16
instead of mocking the database. `spring-security-test` covers the
security filter chain / JWT auth in MockMvc tests. The Docker image build
skips tests (`-DskipTests`) — run them in CI / locally before deploying.

## Files

```
api/
  pom.xml                     Boot 3.4.1 parent, Java 21, all dependencies
  mvnw / mvnw.cmd             Maven 3.9.9 bootstrap (see wrapper note)
  .mvn/wrapper/               maven-wrapper.properties (version pin)
  Dockerfile                  multi-stage: maven build -> temurin 21 JRE alpine, non-root
  src/main/resources/
    application.yml           env-driven config, local/prod profiles
    logback-spring.xml        JSON logs (prod) / plain logs (local)
    db/migration/             Flyway migrations (added with the Java sources)
../docker-compose.yml         api + postgres + redis, healthcheck-gated
../.env.example               annotated environment template
```

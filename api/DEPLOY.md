# Deploying iwilllearn-api to production

Phase-2 backend: Spring Boot 3.4.1 / Java 21 + PostgreSQL 16 + Redis 7.
This guide assumes one Linux host (or VM) running Docker Compose behind a
reverse proxy. The static site stays on GitHub Pages/Vercel; only the API
needs a server. Replace `api.example.com` with your real API domain and
`https://abhishek2k21.github.io` with your real frontend origin everywhere.

> **Status honesty:** the stack has run locally (Maven tests + compose
> smoke on a Mac). It has **not** yet served production traffic. Treat the
> first deploy as a staging exercise: deploy, run the smoke checks below,
> watch logs, then point the frontend at it.

## 1. Architecture in production

```
Browser ──HTTPS──> Reverse proxy (Caddy/nginx, TLS) ──HTTP──> api:8080
                                                              ├─ postgres:5432 (compose network only)
                                                              └─ redis:6379    (compose network only)
```

- Only the proxy is public. Postgres/Redis host ports in
  `docker-compose.yml` are bound to `127.0.0.1` for local admin access;
  the API reaches them over the compose network by service name.
- `server.forward-headers-strategy: framework` is already set, so
  `X-Forwarded-Proto/Host` from the proxy are honoured — OAuth redirect
  URIs and secure cookies see `https://api.example.com`, not the internal
  `http://localhost:8080`. Your proxy must set those headers (Caddy does
  by default; nginx needs `proxy_set_header X-Forwarded-Proto $scheme;`
  and `X-Forwarded-Host $host;`).
- Graceful shutdown is configured (`server.shutdown: graceful`, 30s
  lifecycle timeout, compose `stop_grace_period: 35s`, JVM is PID 1 via
  `exec` in the Dockerfile), so `docker compose down`/redeploy drains
  in-flight requests instead of cutting them.

## 2. Environment variables

Copy the template and fill every secret: `cp .env.example .env`.
`.env` is gitignored — never commit it. In compose, `DB_URL`, `DB_USER`,
`DB_PASSWORD`, `REDIS_HOST`, `REDIS_PORT`, `SERVER_PORT` are overridden to
compose-network values on purpose; the `.env` values for those only matter
for a local Maven run.

| Variable | Required in prod | Default | Purpose |
|---|---|---|---|
| `SPRING_PROFILES_ACTIVE` | yes (`prod`) | `prod` in compose | JSON logs, Swagger off, health details hidden, prod config validation on |
| `JWT_SECRET` | **yes — app refuses to start in prod with the dev default** | dev placeholder | HS256 signing secret, ≥ 32 bytes decoded |
| `POSTGRES_PASSWORD` | **yes** (warns if left `iwilllearn`) | `iwilllearn` | Postgres password; compose passes it to the API as `DB_PASSWORD` |
| `POSTGRES_DB` / `POSTGRES_USER` | no | `iwilllearn` | Database / user names |
| `REDIS_PASSWORD` | strongly recommended | empty (no auth) | If set, compose starts Redis with `--requirepass` and the API authenticates with it |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | for GitHub login | `change-me` | GitHub OAuth app (separate app for prod) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | for Google login | `change-me` | Google OAuth client |
| `CORS_ALLOWED_ORIGINS` | **yes** | localhost origins (warns in prod) | Comma-separated exact frontend origins, no trailing slash, e.g. `https://abhishek2k21.github.io` |
| `FRONTEND_URL` | yes | `http://localhost:3000` | Where users land after OAuth login |
| `AUTH_COOKIE_SECURE` | yes (`true`) | `true` | Refresh cookie `Secure` flag; `false` only for plain-http local dev |
| `AUTH_COOKIE_SAME_SITE` | no | `Lax` | `None` only if frontend is cross-site (then CSRF defence matters — see SecurityConfig) |
| `JWT_ISSUER` | no | `iwilllearn-api` | JWT `iss` claim |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL` | no | `PT15M` / `P7D` | ISO-8601 token lifetimes |
| `RATE_LIMIT_ENABLED` / `RATE_LIMIT_RPM` | no | `true` / `120` | Redis Lua rate limiter |
| `DB_POOL_SIZE` | no | `10` | Hikari maximum pool size |
| `LOG_LEVEL` | no | `INFO` | Level for `com.iwilllearn` |
| `API_PORT` | no | `8080` | Host port for the API container (proxy targets this) |
| `POSTGRES_PORT` / `REDIS_PORT` | no | `5432` / `6379` | Host ports, bound to `127.0.0.1` only |
| `JAVA_OPTS` | no | `-XX:MaxRAMPercentage=75.0 …` | JVM options, e.g. `-Xms256m -Xmx512m` on a small VM |
| `DB_URL` / `DB_USER` / `DB_PASSWORD` / `REDIS_HOST` | local run only | localhost values | Overridden inside compose |

### Generating secrets

```sh
openssl rand -base64 48   # JWT_SECRET (also fine for POSTGRES_PASSWORD / REDIS_PASSWORD)
```

Use a **different** value for each secret. Rotating `JWT_SECRET`
invalidates all outstanding access tokens (15 min TTL, so impact is
small) and forces re-login; refresh tokens are server-side hashed rows
and survive rotation, but users will still need a fresh access token.

## 3. OAuth app setup (production)

Login start URLs: `/oauth2/authorization/github` and
`/oauth2/authorization/google`. Register **exactly** these redirect URIs
(Spring Security default template `{baseUrl}/login/oauth2/code/{provider}`):

| Provider | Production redirect URI |
|---|---|
| GitHub | `https://api.example.com/login/oauth2/code/github` |
| Google | `https://api.example.com/login/oauth2/code/google` |

**GitHub:** github.com → Settings → Developer settings → OAuth Apps →
*New OAuth App* (a **separate** app from local dev — one app has one
callback URL). Homepage URL `https://api.example.com`, Authorization
callback URL as above. Copy Client ID, generate Client Secret →
`GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`. Scopes requested by the app:
`read:user`, `user:email`.

**Google:** console.cloud.google.com → APIs & Services → Credentials →
*Create credentials → OAuth client ID → Web application*. Authorized
redirect URI as above. Client ID/secret → `GOOGLE_CLIENT_ID` /
`GOOGLE_CLIENT_SECRET`. Scopes: `openid`, `profile`, `email`. Remember
to publish the consent screen — while it is in *Testing*, only listed
test users can log in.

With placeholder credentials the app still boots (prod logs a warning);
only the OAuth redirect to the provider fails. Local email/password auth
works without OAuth apps.

## 4. Deploy steps (Docker Compose)

```sh
git clone https://github.com/abhishek2k21/iwilllearn.git
cd iwilllearn
cp .env.example .env        # fill JWT_SECRET, POSTGRES_PASSWORD,
                            # REDIS_PASSWORD, OAuth, CORS, FRONTEND_URL
docker compose up -d --build
docker compose ps           # api healthy, postgres/redis healthy
curl -s http://localhost:8080/actuator/health
```

The API image is multi-stage (Maven build → Temurin 21 JRE Alpine,
non-root user, Docker `HEALTHCHECK` on `/actuator/health`). Compose waits
for Postgres/Redis healthchecks before starting the API. First boot runs
Flyway migrations V1–V4 against the empty database.

### Smoke checks after deploy

```sh
curl -s https://api.example.com/actuator/health          # {"status":"UP",...}
curl -s https://api.example.com/actuator/health/liveness
curl -s https://api.example.com/actuator/health/readiness
curl -s https://api.example.com/actuator/info
# Register/login + one authenticated call, then check logs:
docker compose logs -f api
```

`/actuator/health` and `/actuator/info` are public (details hidden in
prod); `/actuator/metrics` and `/actuator/prometheus` require the `ADMIN`
role. Swagger/OpenAPI are disabled in the prod profile.

## 5. Reverse proxy + TLS

Terminate TLS at the proxy; the API itself serves plain HTTP on
`127.0.0.1:8080` (publish only to localhost if the proxy is on the same
host — change the `api` port mapping to `127.0.0.1:${API_PORT:-8080}:8080`
in that case). Caddy example (automatic Let's Encrypt):

```
api.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

nginx equivalent needs `proxy_set_header Host $host;`,
`X-Forwarded-Proto $scheme;`, `X-Forwarded-For $proxy_add_x_forwarded_for;`
plus your certbot-managed `ssl_certificate` lines. Because forwarded
headers are trusted (`forward-headers-strategy: framework`), **only**
expose the API port to your proxy — never directly to the internet,
otherwise clients can spoof `X-Forwarded-*`.

## 6. Data: persistence, backup, Flyway safety

- **Postgres** data lives in the `postgres-data` named volume; **Redis**
  (AOF) in `redis-data`. `docker compose down` keeps volumes;
  `docker compose down -v` **destroys the database** — never run it in
  prod. Redis loss is survivable (cache + rate-limit state; refresh
  tokens are in Postgres), Postgres loss is not.
- **Backup (`ops/backup-db.sh`, daily cron + 14-day retention):**
  1. Run one manual backup and verify integrity:
     ```sh
     chmod +x ~/iwilllearn/ops/backup-db.sh
     BACKUP_DIR=/home/ubuntu/backups/iwilllearn RETENTION_DAYS=14 ~/iwilllearn/ops/backup-db.sh
     ls -lh /home/ubuntu/backups/iwilllearn/
     gzip -t /home/ubuntu/backups/iwilllearn/iwilllearn-*.sql.gz
     ```
  2. Install the daily `02:15 UTC` cron job (14-day automatic pruning):
     ```sh
     (crontab -l 2>/dev/null | grep -v 'ops/backup-db.sh'; \
       echo '15 2 * * * BACKUP_DIR=/home/ubuntu/backups/iwilllearn RETENTION_DAYS=14 /home/ubuntu/iwilllearn/ops/backup-db.sh >> /home/ubuntu/backups/iwilllearn/backup.log 2>&1') | crontab -
     crontab -l
     ```
  3. Restore drill (test before relying on backups; copy archives off-host periodically):
     ```sh
     gzip -dc /home/ubuntu/backups/iwilllearn/iwilllearn-<timestamp>.sql.gz \
       | docker compose -f ~/iwilllearn/docker-compose.yml exec -T postgres psql -U iwilllearn -d iwilllearn
     ```
- **Flyway** owns the schema (`ddl-auto: validate`,
  `validate-on-migrate: true`, `baseline-on-migrate: false`). Rules:
  never edit an applied migration (checksum mismatch = failed startup);
  add `V5__….sql` instead. Take a backup before deploying a release with
  new migrations. Migrations run automatically at API startup, before
  the app accepts traffic — a failed migration means the new version
  does not start, and the old container should be restarted (rollback
  below). Prefer backward-compatible migrations (add columns/tables)
  over destructive ones so the previous app version can still run
  against the new schema during rollback.

## 7. Updating and rollback

```sh
cd iwilllearn
git pull
docker compose up -d --build     # rebuilds api, recreates changed services
docker compose ps && curl -s http://localhost:8080/actuator/health
```

Rollback = redeploy the previous commit:

```sh
git log --oneline -5             # find the last good commit
git checkout <good-commit>
docker compose up -d --build
```

Caveats: rollback does **not** undo Flyway migrations (that is why
backward-compatible migrations matter); if a migration was destructive,
restore the pre-deploy `pg_dump` instead. `.env` is untouched by git
operations. Keep the previous image around (`docker images`) if you want
a faster rollback than a rebuild.

## 8. Operational notes

- **Logs:** prod profile emits JSON logs to stdout — collect with
  `docker compose logs` or your log shipper; set `LOG_LEVEL=DEBUG`
  temporarily for diagnosis, back to `INFO` after.
- **Metrics:** scrape `/actuator/prometheus` with an ADMIN token, or
  keep it unexposed. Health probes for orchestrators:
  `/actuator/health/liveness` and `/actuator/health/readiness`
  (probes enabled in `application.yml`).
- **Rate limiting:** Redis Lua token bucket, `RATE_LIMIT_RPM` per
  client; it fails open if Redis is down (availability over strictness —
  documented in `api/AUTH.md`/code), so Redis health still matters.
- **Scaling beyond one host:** the API is stateless (JWT + Postgres
  refresh tokens + Redis limiter), so multiple API containers behind the
  proxy work; move Postgres/Redis to managed services first, and run
  Flyway from one instance only during deploys.
- **Pre-deploy checklist:** real `JWT_SECRET` set (app enforces),
  `POSTGRES_PASSWORD` changed, `REDIS_PASSWORD` set, OAuth prod apps
  registered with exact redirect URIs, `CORS_ALLOWED_ORIGINS` = real
  frontend origin, `FRONTEND_URL` = real site, `AUTH_COOKIE_SECURE=true`,
  proxy TLS + forwarded headers, backup taken, smoke checks pass.

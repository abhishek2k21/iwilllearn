# Auth (Spring Security + JWT + OAuth2)

Stateless bearer API. Access JWT (HS256, 15 min) in `Authorization: Bearer …`;
rotating refresh token (7 days, SHA-256 hash stored) in an HttpOnly cookie;
GitHub/Google OAuth2 login ends by issuing the same pair.

## Endpoints

| Endpoint | Auth | Notes |
|---|---|---|
| `POST /api/v1/auth/register` | public | `{email, password (12–72), displayName?}` → 201 + refresh cookie. Duplicate email → 409 ProblemDetail |
| `POST /api/v1/auth/login` | public | `{email, password}` → 200 + refresh cookie. Bad credentials → generic 401 |
| `POST /api/v1/auth/refresh` | refresh cookie (or `{"refreshToken": …}` body) | Rotates the token, sets new cookie, returns new access token. Replayed token → whole family revoked + 401 |
| `POST /api/v1/auth/logout` | refresh cookie/body | Revokes the token family, clears cookie, 204. Idempotent |
| `GET /api/v1/auth/me` | Bearer | Current user DTO |
| `GET /oauth2/authorization/github` · `/google` | public | Starts OAuth2 login |
| `GET /login/oauth2/code/{github,google}` | provider callback | Success → 302 to `{app.frontend-url}/auth/callback#access_token=…&token_type=Bearer&expires_in=900` + refresh cookie |

Register/login/refresh response body: `{accessToken, tokenType, expiresInSeconds, user}`.
The refresh token is **never** in JSON — cookie only (`refresh_token`, HttpOnly,
Secure, SameSite=Lax, Path=/api/v1/auth). Frontend: keep the access token in
memory (not localStorage), scrub the OAuth fragment with `history.replaceState`,
call `/refresh` on load and on 401, serialize refresh calls (parallel refreshes
with the same cookie look like token reuse and revoke the family).

All errors are RFC 9457 `application/problem+json` (type/title/status/detail/
instance/timestamp), including filter-chain 401/403.

Authorization rules: `/actuator/health**` + `/actuator/info` public,
`/actuator/**` ADMIN, `/v3/api-docs**` + swagger public (springdoc is disabled
in the prod profile — restrict the matchers too if that changes),
`/api/v1/auth/**` public except `GET /me`, everything else authenticated.
`@EnableMethodSecurity` is on; principal is `security.AuthPrincipal`
(`@CurrentUser AuthPrincipal` in controllers), authority `ROLE_<role>`.

## Configuration

Already in `application.yml`: `app.jwt.secret/issuer/access-token-ttl/
refresh-token-ttl`, `app.cors.allowed-origins` (exact origins, no `*` —
credentialed CORS). JWT secret: base64 preferred (`openssl rand -base64 48`),
`base64:` prefix forces decoding, otherwise plain UTF-8; ≥32 bytes or startup fails.

**Still to add to `application.yml` / `.env.example`** (defaults apply until then:
frontend `http://localhost:3000`, Secure+Lax cookie):

```yaml
app:
  frontend-url: ${FRONTEND_URL:http://localhost:3000}
  auth:
    cookie-secure: ${AUTH_COOKIE_SECURE:true}     # false only for plain-http local dev
    cookie-same-site: ${AUTH_COOKIE_SAME_SITE:Lax} # None only if frontend is cross-site (+ CSRF defense, see SecurityConfig)
```

OAuth apps must register redirect URIs `{api-base}/login/oauth2/code/github`
and `…/google`. Frontend origin must be in `CORS_ALLOWED_ORIGINS`, and the
frontend must call the API with `credentials: "include"` for refresh/logout.

## Decisions & caveats

- **OAuth handoff**: refresh token in HttpOnly cookie, access token in redirect
  *fragment* (never sent to servers/logs). Rejected putting refresh in the
  fragment — URL content is JS/history-readable. One-time-code exchange is the
  stricter future option.
- **GitHub private email**: Spring only calls `/user`, so `email` can be null
  despite `user:email` scope. Account email falls back to
  `<id>+<login>@users.noreply.github.com`. Call `GET /user/emails` later if
  real emails are needed.
- **Account linking**: OAuth identity links to an existing user with the same
  email; refused if Google reports `email_verified=false` for that email.
- **CSRF disabled**: Bearer-header API; the cookie endpoint relies on
  SameSite=Lax + CORS. Cross-site frontend (SameSite=None) needs CSRF defense.
- **Access tokens are not individually revocable**; role/disable changes apply
  at next refresh (≤15 min). Refresh rotation re-reads the user from DB.
- **Concurrent rotation race**: two simultaneous refreshes of one token can
  both succeed. Add a `@Lock(PESSIMISTIC_WRITE)` finder to
  `RefreshTokenRepository` to close it.
- **Password hashing**: `DelegatingPasswordEncoder` defaulting to **Argon2id**
  (`{argon2id}$argon2id$v=19$m=19456,t=2,p=1$…` — OWASP 19 MiB / 2 iterations /
  parallelism 1, safe within 1 GB VM memory limits vs Spring's 64 MiB default).
  Legacy `{bcrypt}` and unprefixed `$2a$/$2b$` BCrypt hashes continue to verify
  via `BCryptPasswordEncoder(12)` and are transparently upgraded to Argon2id on
  the user's next login.
- **Rate limiting**: `RateLimitFilter` is wired after JWT auth (per-user
  bucket, per-IP when anonymous, so login/register/refresh are IP-limited).
  Add a stricter per-IP+email bucket for `/login` if brute force appears.
- Not compiled in the authoring environment (no JDK); hand-traced against
  Boot 3.4.1 / JJWT 0.12.6 APIs and the existing entities/repositories.

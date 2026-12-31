---
title: "AuthN and AuthZ"
slug: authn-authz
section: system-design
description: "Authentication vs authorization, sessions vs JWTs and revocation, OAuth 2.0 vs OIDC, RBAC vs ABAC, password hashing, and MFA."
tags: ["authn","authz","jwt"]
code: java
interview:
  prompt: "A clerk with a valid login can refund any tenant's order by changing the id, and a leaked token works all day. In 90 seconds: how do you fix identity, permission, and revocation?"
  junior: "I will add JWT login and check the user role on each API. If the token is valid and the role is clerk, the request should be allowed, and tokens can expire after a day."
  senior: "Authenticate first (401), then authorize role plus tenant ownership on every request (403), because a valid clerk token must not refund another tenant. Use 5-15 minute access tokens with rotating refresh and reuse detection, so a leak shrinks from 24 hours to about 10 minutes, a 144-times smaller window; add a jti denylist only for confirmed compromise, accepting a lookup back on the hot path. Passwords get Argon2id or bcrypt plus MFA."
---

## Why it matters

A hotel key card is the picture. Reception checks your ID before issuing it — authentication: who are you? The card opens your room, not another guest's — authorization: what may you do? Lose it and reception deactivates it at once. A printed pass valid until tomorrow cannot be cancelled that way; anyone holding it can use it until it expires.

That is the session-versus-token debate — seen in login, gateways, role checks, and "how do you revoke a JWT?"

## Definition

**Authentication (AuthN)** proves who the caller is; **authorization (AuthZ)** decides whether they may perform this action on this resource. Example: a clerk with a valid token asking for a refund passes AuthN, fails AuthZ — `403 Forbidden`; with an expired token, AuthN fails first — `401 Unauthorized`.

### 401 vs 403, and the order of checks

Authenticate first, then authorize. `401` means "I do not know who you are" — missing, malformed, expired, or badly signed credentials; despite its name, `401 Unauthorized` means unauthenticated. `403` means "I know who you are; you may not do this". Returning `403` for an expired token sends clients the wrong way: log in again, not ask an admin for permission.

Nuance: where a caller should not know a resource exists, some APIs return `404` instead of `403` — decide per resource, consistently.

### Session vs token

In a **stateful session**, the server stores session state (Redis or a database) and gives the client an opaque session id, usually in a cookie. Every request looks it up. Revocation is instant — delete the row and the next request fails — at the cost of a lookup per request against a shared store.

In a **stateless token** design, usually a JWT (JSON Web Token), the server signs claims — `sub` (subject), `exp` (expiry), roles, tenant — and any service verifies the signature locally with a cached public key. No per-request lookup, and services scale without a shared session store. The costs: a standard JWT is signed, not encrypted, so anyone holding it can read the claims — never put secrets or sensitive personal data in it — and a valid signature stays valid until `exp`, which is the revocation problem below.

Neither is "the secure one": sessions fit browser apps/instant revocation, tokens APIs/mobile/independent verification; many systems mix both.

### The JWT revocation problem

You cannot un-sign a JWT. If a 24-hour token leaks, or an employee leaves, every service verifying locally keeps accepting it until expiry — no central list is checked. Three tools shrink that window, each at a price:

- **Short access-token expiry** (5–15 minutes). A leaked token's maximum life drops from 24 hours to 10 minutes — a 144-times smaller window (24 × 60 ÷ 10). Price: frequent refresh, so that flow must be reliable.
- **Refresh-token rotation.** The long-lived refresh token is stateful, stored server-side hashed like a password. Each use issues a new one and invalidates the old. If an old refresh token reappears, someone replayed a token that should be dead — treat it as possible theft, revoke the whole token family, and force a fresh login. Logout then truly works: delete the refresh token and no new access tokens are minted; only the current access token survives its remaining minutes. The price: statefulness returns, but only on the refresh path. A small grace window may be needed so two near-simultaneous refreshes from one client do not look like theft.
- **A denylist** of revoked token ids (`jti`) checked per request, for cases that cannot wait even 10 minutes, such as a confirmed compromise. The price: a lookup returns to the request path, partly undoing the stateless benefit — though the list stays small, as the math below shows. Checking it only at the gateway, or caching it briefly per service, trades a few seconds of delay for less load.

"JWTs cannot be revoked" holds only for pure stateless design; the honest answer names the accepted window and its bounding tool.

### OAuth 2.0 vs OIDC

**OAuth 2.0** is a delegation framework: a user grants an application limited API access without sharing their password, and the application receives an **access token** meant for that API. **OpenID Connect (OIDC)** is an identity layer on top of OAuth 2.0: it adds an **ID token** (a JWT) telling the application who logged in, with a stable subject identifier. "Login with Google" is OIDC; "this app may read your calendar" is OAuth 2.0. Using a raw access token as proof of login is a classic mistake — it was issued for an API audience, and a token meant for one API must not be accepted as identity elsewhere.

The flows worth knowing:

- **Authorization code with PKCE** is the default for user-facing apps (web, mobile, single-page). The user logs in at the authorization server; the app gets a short-lived code and exchanges it for tokens. PKCE (Proof Key for Code Exchange) binds the exchange to the app instance that started the flow, so a stolen code alone is useless.
- **Client credentials** is machine-to-machine, no user: a service uses its own credentials for another API's access token. No login or ID token.
- **Implicit flow** and **resource owner password credentials flow** are deprecated in current OAuth security guidance: implicit exposed tokens in browser URLs and history; the password flow trains users to hand passwords to applications and supports MFA and federation poorly. Do not choose them for new designs; in an old system, name the migration to authorization code with PKCE.

Scopes (`order:read`, `order:refund`) cap what a token may do, but the server still authorizes each request, including ownership.

### RBAC vs ABAC

**RBAC (role-based access control)** attaches permissions to roles: `clerk` gets `order:read`, `order:create`; `manager` also `order:refund`. Easy to audit, fits coarse job-shaped permissions; weakness: role explosion — every exception a role.

**ABAC (attribute-based access control)** decides from user/resource/context attributes: same tenant, owner, amount limit, business hours — "refunds only for your tenant, up to 10,000" rules RBAC cannot express. Weakness: policy complexity.

Most systems combine them. Role without owner check is the classic IDOR bug — change the order id, read another tenant's order.

### Passwords and MFA

Never store passwords plain or fast-hashed: use a **slow, salted hash** — bcrypt or Argon2id. Salt defeats precomputed tables; tuned slowness makes guessing expensive; Argon2id adds memory cost. Retune as hardware improves.

**MFA (multi-factor authentication)** adds a second proof beyond the password, such as an authenticator code (TOTP) or hardware key. Factors differ: SMS can be redirected by SIM-swap; WebAuthn/passkeys are bound to the site's origin and resist phishing. MFA strengthens AuthN, never replaces AuthZ.

### Trade-offs

| Row | Stateful session | Stateless JWT | Short JWT + rotating refresh |
| --- | --- | --- | --- |
| Per-request check | Store lookup every request | Local signature verify | Local verify; store only on refresh |
| Revocation | Instant: delete the session | Only at expiry | Refresh dies at once; access token within minutes |
| Scaling | Shared store is on the hot path | No shared store needed | Store load is refresh-rate, not request-rate |
| Client fit | Browser cookies, server-rendered apps | APIs, mobile, many services | APIs and mobile needing logout that works |
| Common pitfall | Store outage logs everyone out | Long expiry, secrets in claims | No reuse detection on refresh tokens |

Pick sessions for instant revocation/browser clients; short JWTs with rotating refresh when services verify independently but logout must mean something.

### Failure modes and their mitigations

**Leaked long-lived JWT.** A 24-hour token is usable all day. Mitigation: 5–15 minute access tokens, refresh rotation with reuse detection, denylist for confirmed compromise.

**Role without ownership.** Any clerk reads any tenant's order by changing the id. Mitigation: authorize tenant/owner attributes every request, not only role.

**Wrong-audience token.** One API's access token replayed at another, or used as login proof. Mitigation: validate issuer, audience, expiry, signature; ID tokens for login, access tokens for APIs.

**Refresh replay unnoticed.** A stolen refresh token mints access tokens indefinitely. Mitigation: rotate every use, store hashes, revoke the family when an old token reappears.

**Weak password storage.** A database leak becomes a password leak. Mitigation: tuned-cost bcrypt/Argon2id, unique salts, plus MFA so a cracked password alone is not enough.

**401/403 confusion.** Clients retry login lacking permission, or ask permission when the token expired. Mitigation: authenticate first (`401`), then authorize (`403`).

## Example

### Estimation: what the hybrid costs

Assume 10,000 requests per second and 60,000 active users with 10-minute tokens. Pure sessions: about 10,000 lookups per second. Pure JWTs: zero, but a revocation window equal to token life. Hybrid: local verify, and 60,000 ÷ 600 = 100 refreshes per second — 1% of the API rate — hit the store. With 900 revocations per hour and 10-minute entries, a denylist holds about 900 × 10 ÷ 60 = 150 entries; checking it still puts a lookup or cache on the path. That is the trade.

First program: identity (`401`), then role/ownership (`403`), then allow. Guess each status before the output.

```java AuthDecisionDemo.java run
import java.util.Map;
import java.util.Set;

// Authenticate first (401), then role + ownership (403), then allow.
public class AuthDecisionDemo {
    static int decide(boolean tokenValid, String role,
                      String userTenant, String orderTenant,
                      String action) {
        if (!tokenValid) {
            return 401; // who are you? not proven
        }
        Map<String, Set<String>> permissions = Map.of(
            "clerk", Set.of("order:read", "order:create"),
            "manager", Set.of("order:read", "order:create", "order:refund"));
        if (!permissions.getOrDefault(role, Set.of()).contains(action)) {
            return 403; // known user, role lacks the permission
        }
        if (!userTenant.equals(orderTenant)) {
            return 403; // role is fine, but not your tenant's order
        }
        return 200;
    }

    public static void main(String[] args) {
        System.out.println("expired token, manager refund: "
            + decide(false, "manager", "t1", "t1", "order:refund"));
        System.out.println("valid token, clerk refund: "
            + decide(true, "clerk", "t1", "t1", "order:refund"));
        System.out.println("valid token, manager, other tenant: "
            + decide(true, "manager", "t1", "t2", "order:refund"));
        System.out.println("valid token, manager, own tenant: "
            + decide(true, "manager", "t1", "t1", "order:refund"));
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
expired token, manager refund: 401
valid token, clerk refund: 403
valid token, manager, other tenant: 403
valid token, manager, own tenant: 200
```

Second: a denylist blocks a live token; refresh reuse revokes the family.

```java TokenRevocationDemo.java run
import java.util.HashSet;
import java.util.Set;

// Denylist blocks a live token; refresh reuse kills the family.
public class TokenRevocationDemo {
    public static void main(String[] args) {
        Set<String> denylist = new HashSet<>();
        String accessJti = "tok-1";
        boolean expired = false;
        System.out.println("before revoke, allowed="
            + (!expired && !denylist.contains(accessJti)));
        denylist.add(accessJti); // confirmed compromise
        System.out.println("after denylist, allowed="
            + (!expired && !denylist.contains(accessJti)));

        Set<String> liveRefresh = new HashSet<>();
        liveRefresh.add("r1");
        // Normal rotation: r1 is used once, replaced by r2.
        liveRefresh.remove("r1");
        liveRefresh.add("r2");
        System.out.println("after rotation, r2 live=" + liveRefresh.contains("r2"));
        // Attacker replays the dead r1: reuse means possible theft.
        boolean reuseDetected = !liveRefresh.contains("r1");
        if (reuseDetected) {
            liveRefresh.clear(); // revoke the whole family
        }
        System.out.println("reuse of r1 detected=" + reuseDetected
            + ", r2 still live=" + liveRefresh.contains("r2"));
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
before revoke, allowed=true
after denylist, allowed=false
after rotation, r2 live=true
reuse of r1 detected=true, r2 still live=false
```

## Dry run

First program: the expired token fails identity, so `401` even though the role would allow the refund. The clerk is valid but lacks `order:refund`, so `403`. The manager has the permission but the order is tenant `t2`'s, so ownership gives `403` — the IDOR case RBAC alone would allow. Only the manager on their own tenant reaches `200`.

Second program: the unexpired, unlisted token is allowed; once its `jti` is denylisted, the same token is refused. Refresh `r1` rotates to `r2`; when dead `r1` reappears, reuse detection clears the family, so even legitimate `r2` dies and the user logs in again — the price of treating replay as theft.

Below are the real authorization rules from this repo's `api/` backend — public health and sandboxed `/api/v1/run`, ADMIN-only actuator, everything else authenticated.

:::code-ref api/src/main/java/com/iwilllearn/api/config/SecurityConfig.java#L145-L171 "authorizeHttpRequests"

## Common mistakes

- `403` for an expired token, or `401` for missing permission — the two failures need different client behaviour.
- JWTs that live for days with no rotation or denylist, so a leak cannot be revoked.
- Secrets or sensitive personal data in JWT claims; a signed token is readable by its holder.
- Checking role but not owner or tenant — the IDOR hole.
- An OAuth access token used as login proof, or audience validation skipped.
- Fast password hashes, or SMS and passkeys treated as equally strong.

## Summary

- **AuthN first, then AuthZ.** `401`: identity not proven. `403`: proven but not allowed. `404` only where existence is secret.
- **Session vs token is a revocation trade.** Sessions revoke instantly for a lookup; JWTs verify locally, live until expiry.
- **Bound the JWT window.** 10-minute tokens shrink a 24-hour leak window 144 times; rotating refresh makes logout real; denylist covers confirmed compromise.
- **OAuth delegates, OIDC identifies.** Authorization code with PKCE for users, client credentials for machines; implicit and password flows are deprecated.
- **RBAC plus attributes, hashed passwords, MFA.** Roles for coarse permission, ownership against IDOR, bcrypt/Argon2id, a nameable second factor.

Next, observability: noticing an auth failure spike before users report it.

## Practice

1. Access tokens live 15 minutes; 1,200 tokens per hour are denylisted. Roughly how many entries exist at a time? Without the denylist check, how long could a just-revoked token still work?

:::answer
Each entry lives at most 15 minutes: ~1,200 × 15 ÷ 60 = 300 entries. Without the check, a just-revoked token could work nearly its full 15 minutes.
:::

2. 90,000 active users hold 15-minute access tokens. About how many refresh requests per second hit the store, and why is that the store load, not the API rate?

:::answer
90,000 ÷ 900 = 100 refreshes/second. API calls verify locally; the store is touched only on renewal, once per token lifetime per user.
:::

3. A mobile app logs users in via an external identity provider; a nightly batch job calls the billing API with no user present. Which flow fits each, and what proves the login?

:::answer
App: authorization code with PKCE; the OIDC ID token proves login. Batch: client credentials, access token only — no user, no ID token.
:::

4. A support lead may view refunds only for their region and below 5,000. RBAC, ABAC, or both? What breaks with roles alone?

:::answer
Both: role grants `refund:read`; attributes (region, amount) decide each request. Roles alone need one per region and still cannot express the amount limit — role explosion.
:::

## Interview Q&A

:::qa
How do you revoke a JWT before it expires?
---
Say: "A signed JWT cannot be un-signed, so I bound the window. Access tokens live 5 to 15 minutes; refresh tokens are stateful, rotate on every use, and reuse revokes the family, so logout kills renewal at once. For confirmed compromise, the token id goes on a short-lived denylist checked at the gateway."
:::

:::qa
Session or JWT — which do you choose?
---
Say: "Sessions revoke instantly but cost a lookup per request, fitting browser apps. JWTs verify locally in every service, fitting APIs and mobile, at the cost of a revocation window. I usually combine short JWTs with rotating refresh tokens and state the window I accept."
:::

:::qa
What is the difference between OAuth 2.0 and OIDC?
---
Say: "OAuth 2.0 delegates limited API access; its access token serves an API audience. OIDC adds identity: an ID token saying who logged in. Using an access token as login proof is a mistake; I validate issuer, audience, expiry either way."
:::

:::qa
RBAC or ABAC?
---
Say: "RBAC for coarse job-shaped permissions — easy to audit. Attributes for ownership/tenant/limits, which roles cannot express. Role without ownership is the classic IDOR bug; most systems use both."
:::

:::qa
How do you store passwords and strengthen login?
---
Say: "A slow, salted hash — bcrypt or Argon2id, tuned cost — never plain text or a fast hash. Then MFA: authenticator codes as baseline, SMS weaker against SIM-swap, WebAuthn passkeys phishing-resistant because they are bound to the site origin."
:::

## Problems

Official docs:

1. [OAuth 2.0 (RFC 6749)](https://www.rfc-editor.org/rfc/rfc6749.html)
2. [PKCE (RFC 7636)](https://www.rfc-editor.org/rfc/rfc7636.html)
3. [OAuth 2.0 Security Best Current Practice (RFC 9700)](https://www.rfc-editor.org/rfc/rfc9700.html)
4. [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html)
5. [JSON Web Token (RFC 7519)](https://www.rfc-editor.org/rfc/rfc7519.html)
6. [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
7. [Bearer Token Usage (RFC 6750)](https://www.rfc-editor.org/rfc/rfc6750.html)

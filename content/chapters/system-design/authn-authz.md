---
title: "AuthN aur AuthZ"
slug: authn-authz
section: system-design
description: "Authentication vs authorization, session vs JWT aur revocation, OAuth 2.0 vs OIDC, RBAC vs ABAC, password hashing aur MFA."
tags: ["authn","authz","jwt"]
code: java
interview:
  prompt: "A clerk with a valid login can refund any tenant's order by changing the id, and a leaked token works all day. In 90 seconds: how do you fix identity, permission, and revocation?"
  junior: "I will add JWT login and check the user role on each API. If the token is valid and the role is clerk, the request should be allowed, and tokens can expire after a day."
  senior: "Authenticate first (401), then authorize role plus tenant ownership on every request (403), because a valid clerk token must not refund another tenant. Use 5-15 minute access tokens with rotating refresh and reuse detection, so a leak shrinks from 24 hours to about 10 minutes, a 144-times smaller window; add a jti denylist only for confirmed compromise, accepting a lookup back on the hot path. Passwords get Argon2id or bcrypt plus MFA."
---

## Why it matters

Hotel ka key card picture hai. Reception pehle aapki ID check karta hai, phir card deta hai — yeh authentication hai: aap kaun ho? Card aapka room kholta hai, doosre guest ka nahi — yeh authorization hai: aap kya kar sakte ho? Card kho jaye toh reception use turant deactivate kar deta hai. Kal tak valid printed pass aise cancel nahi hota; jiske paas hai, woh expiry tak use kar sakta hai.

Yahi session vs token behes hai — login, gateway, role checks, aur "JWT revoke kaise karoge?" mein dikhti hai.

## Definition

**Authentication (AuthN)** saabit karta hai caller kaun hai; **authorization (AuthZ)** tay karta hai woh is resource par yeh action kar sakta hai ya nahi. Example: valid token wala clerk refund maange toh AuthN pass, AuthZ fail — `403 Forbidden`; expired token par pehle AuthN fail — `401 Unauthorized`.

### 401 vs 403, aur check ka order

Pehle authenticate, phir authorize. `401` matlab "pata nahi aap kaun ho" — credentials missing, galat format, expired ya buri signature; naam ke bawajood `401 Unauthorized` unauthenticated hai. `403` matlab "pata hai kaun ho, par yeh nahi kar sakte". Expired token par `403` client ko galat raaste bhejta hai: use dobara login hai, admin se permission nahi maangni.

Nuance: resource ka hona chhupana ho toh kuch APIs `403` ki jagah `404` deti hain — har resource ke liye tay karke consistent raho.

### Session vs token

**Stateful session** mein server session state store karta hai (Redis ya database mein) aur client ko ek opaque session id deta hai, aam taur par cookie mein. Har request use lookup karti hai. Revocation turant hota hai — row delete karo, agli request fail — keemat hai har request par shared store ka lookup.

**Stateless token** design mein, aam taur par JWT (JSON Web Token), server claims sign karta hai — `sub` (subject), `exp` (expiry), roles, tenant — aur har service cached public key se signature locally verify karti hai. Per-request lookup nahi, shared session store nahi. Keemat: standard JWT signed hota hai, encrypted nahi, toh jiske paas hai woh claims padh sakta hai — secrets ya sensitive personal data kabhi mat rakho — aur valid signature `exp` tak valid rehta hai, yahi neeche wali revocation problem hai.

Koi "the secure one" nahi: session browser/turant revocation ke liye, token APIs/mobile/independent verification ke liye; kai systems dono milate hain.

### JWT revocation problem

JWT un-sign nahi hota. 24-ghante expiry wala token leak ho ya employee chala jaye, toh locally verify karne wali har service use expiry tak accept karegi — central list check hi nahi ho rahi. Teen tools window chhota karte hain, har ek ki keemat hai:

- **Chhoti access-token expiry** (5–15 minute). Leaked token ki max zindagi 24 ghante se 10 minute — 144 guna chhoti window (24 × 60 ÷ 10). Keemat: baar-baar refresh, toh refresh flow reliable ho.
- **Refresh-token rotation.** Lamba jeene wala refresh token stateful hota hai, server par password ki tarah hashed store hota hai. Har use par naya milta hai, purana invalid ho jaata hai. Purana refresh token dobara aaye matlab kisi ne mara hua token replay kiya — possible theft samjho, poori token family revoke karo, fresh login karwao. Logout sach mein kaam karta hai: refresh token delete, naye access token band; sirf current access token apne bache minute jeeta hai. Keemat: statefulness wapas aati hai, par sirf refresh path par. Ek chhoti grace window chahiye ho sakti hai taaki ek client ke do lagbhag-saath refresh theft na lagein.
- **Denylist** — revoked token ids (`jti`) ki list jo har request par check ho, un cases ke liye jo 10 minute bhi nahi ruk sakte, jaise confirmed compromise. Keemat: request path par lookup wapas, stateless fayda kuch kam — haalaanki list chhoti rehti hai, hisaab neeche hai. Sirf gateway par check ya per-service chhota cache, kuch seconds ki deri ke badle kam load deta hai.

"JWT revoke nahi ho sakta" sirf pure stateless design ke liye sach hai; sahi jawab accepted window aur use baandhne wala tool batata hai.

### OAuth 2.0 vs OIDC

**OAuth 2.0** delegation framework hai: user bina password diye application ko limited API access deta hai, application ko us API ke liye **access token** milta hai. **OpenID Connect (OIDC)** uske upar identity layer hai: **ID token** (ek JWT) batata hai kaun login hua, stable subject identifier ke saath. "Login with Google" OIDC hai; "yeh app aapka calendar padh sakti hai" OAuth 2.0 hai. Access token ko login ka saboot banana classic galti hai — woh ek API audience ke liye bana tha, doosri jagah identity nahi ban sakta.

Jaane wale flows:

- **Authorization code with PKCE** user-facing apps (web, mobile, single-page) ka default hai. User authorization server par login karta hai; app ko short-lived code milta hai, woh tokens se badalti hai. PKCE (Proof Key for Code Exchange) exchange ko flow shuru karne wale app instance se baandhta hai, toh chori code akela bekaar hai.
- **Client credentials** machine-to-machine hai, user nahi: service apne credentials se doosri API ka access token leti hai. Login/ID token nahi.
- **Implicit flow** aur **resource owner password credentials flow** current OAuth security guidance mein deprecated hain: implicit tokens ko browser URL aur history mein expose karta tha; password flow users ko applications ko password dena sikhata hai aur MFA/federation ko achhe se support nahi karta. Naye design mein mat chuno; purane system mein authorization code with PKCE par migration ka naam lo.

Scopes token ki hadd hain, par server har request authorize karta hai, ownership samet.

### RBAC vs ABAC

**RBAC (role-based access control)** permissions roles se jodta hai: `clerk` ko `order:read`, `order:create`; `manager` ko `order:refund` bhi. Audit aasan, coarse job-shaped permissions ke liye fit; kamzori role explosion — har exception ek role.

**ABAC (attribute-based access control)** user/resource/context attributes se tay karta hai: wahi tenant, owner, amount limit, business hours — "refund sirf apne tenant ka, 10,000 tak" jaise rules jo RBAC nahi keh sakta. Kamzori: policy complexity.

Zyadaatar systems dono milate hain. Role check bina owner check classic IDOR hai — order id badlo, doosre tenant ka order padho.

### Passwords aur MFA

Password plain/fast hash mein kabhi mat rakho: **slow, salted hash** — bcrypt ya Argon2id. Salt precomputed tables harata hai, tuned slowness guessing mehenga karti hai, Argon2id memory cost jodta hai.

**MFA (multi-factor authentication)** password ke upar doosra saboot jodta hai, jaise authenticator code (TOTP) ya hardware key. Factors barabar nahi hain: SMS SIM-swap se redirect ho sakta hai; WebAuthn/passkeys site ke origin se bandhe hote hain aur phishing rokte hain. MFA AuthN mazboot karta hai, AuthZ ki jagah kabhi nahi leta.

### Trade-offs

| Row | Stateful session | Stateless JWT | Chhota JWT + rotating refresh |
| --- | --- | --- | --- |
| Per-request check | Har request par store lookup | Local signature verify | Local verify; store sirf refresh par |
| Revocation | Turant: session delete karo | Sirf expiry par | Refresh turant marta hai; access token minutes mein |
| Scaling | Shared store hot path par hai | Shared store nahi chahiye | Store load refresh-rate hai, request-rate nahi |
| Client fit | Browser cookies, server-rendered apps | APIs, mobile, kai services | APIs aur mobile jahan logout sach mein kaam kare |
| Common pitfall | Store outage sabko logout kar de | Lambi expiry, claims mein secrets | Refresh tokens par reuse detection nahi |

Chunein: session turant revocation ke liye; chhote JWT + rotating refresh jab independent verification aur matlab wala logout dono chahiye.

### Failure modes aur unke ilaaj

**Leaked lamba JWT.** 24-ghante token poora din chalega. Ilaaj: 5–15 minute access tokens, reuse detection wala refresh rotation, confirmed compromise par denylist.

**Role bina ownership.** Koi clerk id badal kar kisi tenant ka order padh le. Ilaaj: har request tenant/owner attributes se authorize karo, sirf role se nahi.

**Galat audience token.** Ek API ka access token doosri par replay, ya login saboot. Ilaaj: issuer, audience, expiry, signature validate karo; login ID token se, API access token se.

**Refresh replay miss.** Chori refresh token access tokens banata rahe. Ilaaj: har use rotate, hashes store, purana aate hi family revoke.

**Kamzor password storage.** Database leak password leak bane. Ilaaj: tuned-cost bcrypt/Argon2id, unique salts, MFA.

**401/403 confusion.** Client permission na hone par login retry kare, token expire par permission maange. Ilaaj: pehle authenticate (`401`), phir authorize (`403`).

## Example

### Estimation: hybrid ki keemat

Maan lo 10,000 requests per second aur 60,000 active users 10-minute tokens ke saath. Pure sessions: lagbhag 10,000 lookups per second. Pure JWTs: zero, par revocation window token ki zindagi ke barabar. Hybrid: local verify, aur 60,000 ÷ 600 = 100 refreshes per second — API rate ka 1% — store ko chhoote hain. 900 revocations per hour aur 10-minute entries ke saath denylist mein lagbhag 900 × 10 ÷ 60 = 150 entries rehti hain; use check karna phir bhi path par lookup ya cache rakhta hai. Yahi trade hai.

Pehla program: identity (`401`), phir role/ownership (`403`), phir allow. Output se pehle har status guess karo.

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

Doosra: denylist zinda token rokta hai; refresh reuse family revoke karta hai.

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

Pehla program: expired token identity par fail, toh `401`, chahe role refund allow karta. Clerk valid hai par `order:refund` nahi hai, toh `403`. Manager ke paas permission hai par order tenant `t2` ka hai, toh ownership `403` deta hai — IDOR case jo akela RBAC allow kar deta. Sirf apne tenant par manager `200` tak pahunchta hai.

Doosra program: unexpired, unlisted token allowed hai; `jti` denylist mein jaate hi wahi token refused. Refresh `r1` se `r2` rotate hota hai; mara `r1` dobara aate hi reuse detection family saaf kar deta hai, toh sahi `r2` bhi marta hai aur user dobara login karta hai — replay ko theft manne ki keemat.

Is repo ke `api/` backend ke asal authorization rules neeche hain — public health aur sandboxed `/api/v1/run`, ADMIN-only actuator, baaki sab authenticated.

:::code-ref api/src/main/java/com/iwilllearn/api/config/SecurityConfig.java#L145-L169 "authorizeHttpRequests"

## Common mistakes

- Expired token par `403`, ya permission na hone par `401` — dono failures ko alag client behaviour chahiye.
- Dinon jeene wale JWT bina rotation ya denylist ke, toh leak revoke nahi hota.
- JWT claims mein secrets ya sensitive personal data; signed token uske holder ke liye readable hai.
- Role check karke owner ya tenant check na karna — IDOR ka chhed.
- OAuth access token ko login saboot banana, ya audience validation chhodna.
- Fast password hashes, ya SMS aur passkeys ko barabar mazboot manna.

## Summary

- **Pehle AuthN, phir AuthZ.** `401`: identity saabit nahi. `403`: saabit hai par allowed nahi. `404` sirf jahan hona hi secret hai.
- **Session vs token revocation trade hai.** Session turant revoke, lookup ke badle; JWT locally verify, expiry tak jeeta hai.
- **JWT window baandho.** 10-minute tokens 24-ghante leak window 144 guna chhoti karte hain; rotating refresh logout sach banata hai; denylist confirmed compromise sambhalta hai.
- **OAuth delegate karta hai, OIDC pehchanta hai.** Users ke liye authorization code with PKCE, machines ke liye client credentials; implicit aur password flows deprecated hain.
- **RBAC + attributes, hashed passwords, MFA.** Roles coarse permission, ownership IDOR ke khilaf, bcrypt/Argon2id, bata-sakne-wala doosra factor.

Agla, observability: auth failure spike pehle pakadna.

## Practice

1. Access tokens 15 minute jeete hain; 1,200 tokens per hour denylist hote hain. Ek samay par lagbhag kitni entries hongi? Denylist check na ho toh abhi-revoke hua token kitni der chal sakta hai?

:::answer
Har entry max 15 minute jeeti hai: ~1,200 × 15 ÷ 60 = 300 entries. Check bina, issue ke turant baad revoke token lagbhag poore 15 minute chal sakta hai.
:::

2. 90,000 active users ke paas 15-minute access tokens hain. Store par lagbhag kitne refresh requests per second aayenge, aur store load wahi kyun hai, API rate kyun nahi?

:::answer
90,000 ÷ 900 = 100 refreshes/second. API calls signature locally verify karte hain; store sirf renewal par, har user token-lifetime mein ek baar.
:::

3. Mobile app users ko external identity provider se login karati hai; nightly batch job bina user ke billing API bulata hai. Har ek ke liye kaunsa flow, aur login ka saboot kya hai?

:::answer
App: authorization code with PKCE; OIDC ID token login saabit karta hai. Batch: client credentials, sirf access token — user nahi, ID token nahi.
:::

4. Support lead refunds sirf apne region ke aur 5,000 se neeche dekh sakta hai. RBAC, ABAC, ya dono? Sirf roles se kya tootta hai?

:::answer
Dono: role `refund:read` deta hai; attributes (region, amount) har request tay karte hain. Sirf roles har region ka role maangte hain, amount limit phir bhi nahi keh sakte — role explosion.
:::

## Interview Q&A

:::qa
JWT ko expiry se pehle revoke kaise karoge?
---
Say: "Signed JWT un-sign nahi hota, toh main window baandhta hoon. Access tokens 5 se 15 minute jeete hain; refresh tokens stateful hain, har use par rotate hote hain, aur reuse family revoke karta hai, toh logout renewal turant band karta hai. Confirmed compromise par token id gateway par check hone wali short-lived denylist mein jaata hai."
:::

:::qa
Session ya JWT — kaunsa chunoge?
---
Say: "Session turant revoke hota hai par har request par lookup maangta hai, browser apps ke liye fit. JWT har service mein locally verify hota hai, APIs aur mobile ke liye fit, revocation window ki keemat par. Main aam taur par chhote JWT rotating refresh tokens ke saath milata hoon aur accept ki hui window batata hoon."
:::

:::qa
OAuth 2.0 aur OIDC mein farq kya hai?
---
Say: "OAuth 2.0 limited API access delegate karta hai; access token API audience ke liye hai. OIDC identity jodta hai: ID token batata hai kaun login hua. Access token ko login saboot banana galti hai; issuer, audience, expiry dono mein validate karta hoon."
:::

:::qa
RBAC ya ABAC?
---
Say: "RBAC coarse job-shaped permissions ke liye — audit aasan. Attributes ownership/tenant/limits ke liye, jo roles nahi keh sakte. Bina ownership role classic IDOR hai; zyadaatar systems dono use karte hain."
:::

:::qa
Passwords kaise store karoge aur login mazboot kaise karoge?
---
Say: "Slow, salted hash — bcrypt ya Argon2id, tuned cost — kabhi plain text ya fast hash nahi. Phir MFA: authenticator codes baseline, SMS SIM-swap ke saamne kamzor, WebAuthn passkeys phishing-resistant kyunki site origin se bandhe hain."
:::

## Problems

Docs:

1. [OAuth 2.0 (RFC 6749)](https://www.rfc-editor.org/rfc/rfc6749.html)
2. [PKCE (RFC 7636)](https://www.rfc-editor.org/rfc/rfc7636.html)
3. [OAuth 2.0 Security Best Current Practice (RFC 9700)](https://www.rfc-editor.org/rfc/rfc9700.html)
4. [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html)
5. [JSON Web Token (RFC 7519)](https://www.rfc-editor.org/rfc/rfc7519.html)
6. [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
7. [Bearer Token Usage (RFC 6750)](https://www.rfc-editor.org/rfc/rfc6750.html)

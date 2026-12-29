# Fix: 60s clock-skew leeway — ok=0 → ok=10

The whole fix is 2 lines. (The `LEEWAY_SECONDS` constant is already in the
broken code — `GET /clock` exposes it — so nothing else has to change. It is
just set to 0 and never applied in the expiry check.)

## The diff

`src/main/java/com/iwilllearn/labs/clockskew/ClockSkewLabApplication.java`:

```diff
-    private static final long LEEWAY_SECONDS = 0;
+    private static final long LEEWAY_SECONDS = 60;
```

and in the expiry check inside `protectedEndpoint()`:

```diff
-        if (validatorNow > exp) {
+        if (validatorNow > exp + LEEWAY_SECONDS) {
```

That is the standard JWT leeway rule: accept while
`exp + leeway >= validatorNow`; reject as expired only past that.

## Why it works

The numbers in this lab, for a token issued at real time `T`:

- Issuer: `iat = T`, `exp = T + 30` (30s TTL).
- Validator clock: `validatorNow = T + 45` (simulated +45s skew).
- **Broken (leeway 0):** `T + 45 > T + 30` → expired. The token is rejected
  15s "before" it was even supposed to expire, on every call, forever —
  logging in again just mints another token that is born expired.
- **Fixed (leeway 60):** `T + 45 > T + 30 + 60` is false → accepted, with
  45s of margin. The signature check is untouched; only the time comparison
  gains tolerance.

| Version | `GET /protected` × 10 | `accepted` | `rejectedExpired` |
|---|---|---|---|
| Broken (leeway 0) | **ok=0 fail=10** | 0 | 10 |
| Fixed (leeway 60s) | **ok=10 fail=0** | 10 | 0 |

Note what the fix does *not* do: it does not fix the clock. The validator is
still 45s ahead; leeway just stops that disagreement from rejecting valid
users. That distinction matters — see Alternatives and Traps.

## Verify

```sh
docker compose -f docker-compose.lab.yml up --build -d
./load.sh     # load_summary requests=10 ok=10 fail=0
./verify.sh   # PASS, exit 0 (threshold ok >= 9)
```

Before the fix `verify.sh` prints `ok=0` and exits 1. The threshold is
`>= 9`, not exactly 10, so a timing edge would still pass — the point is
"fresh tokens survive the skew", not a perfect score. `GET /stats` and
`GET /clock` show the counters and the offset/leeway behind the result.

## Alternatives that also work

- **Fix the clocks (NTP / chrony / systemd-timesyncd).** The real root-cause
  fix: keep every host synced so skew stays in milliseconds. Leeway is the
  safety net for the drift that remains (VM pauses, NTP outages, a host
  whose sync silently broke) — you want both, not either/or.
- **Size the leeway to your measured drift.** 60s is this lab's number
  (skew 45s + margin) and a common library default. Production sizing:
  measure actual issuer↔validator offset across your fleet, set leeway a
  little above the worst honest drift (often 30–120s), and alert long before
  drift approaches it. Leeway copied from a tutorial without measuring is
  either useless or excessive.
- **Longer token TTL.** A 5-minute token would also survive a 45s skew —
  but it "fixes" the symptom by weakening expiry for everyone, all the
  time, and still breaks the day drift exceeds the TTL. TTL is a security
  policy; leeway is a clock-tolerance policy. Keep them separate.
- **Same-host validation.** If the issuer validates its own tokens, there is
  one clock and no skew — which is why this bug only appears when auth is
  split across services, and why it surprises people in production first.

## Traps

- **Leeway too big extends stolen-token life.** Leeway applies after real
  expiry too: with 60s leeway, a token is acceptable until `exp + 60`
  everywhere. A stolen token (or a logged-out user's token, if you rely on
  expiry alone) lives that much longer. 5–10 minutes of "just to be safe"
  leeway quietly turns a 30s token into a 10-minute token. Size it to drift,
  not to fear.
- **Leeway is symmetric: `nbf` and `iat` too.** If the validator clock is
  *behind* the issuer, a fresh token can look "not yet valid" (`nbf` in the
  future) or issued in the future (`iat` check). Correct leeway handling
  subtracts leeway on that side: accept while `validatorNow + leeway >= nbf`.
  Libraries do both directions; hand-rolled checks (like this lab's) often
  only fix `exp` and rediscover the mirror bug later.
- **Leeway hides a dying clock.** If skew grows 45s → 90s → 10 minutes,
  leeway absorbs it silently until it suddenly doesn't, and then *every*
  token fails at once. Monitor clock offset itself (chrony/NTP offset
  metrics, alert at a fraction of your leeway) so you fix the host while
  leeway is still covering you.
- **Only `exp` is not validation.** This lab checks signature + `alg` +
  `exp`. Real validators must also pin the expected algorithm (never trust
  the token's `alg` header — `none`/key-confusion attacks), check `iss` and
  `aud`, and use a real secret/key from a secret manager, not a constant in
  source like this lab's.
- **Seconds vs milliseconds.** JWT `exp`/`iat`/`nbf` are *seconds* since
  epoch (NumericDate). Comparing against `System.currentTimeMillis()`
  without dividing makes every token look expired (or immortal, the other
  way round) — a classic hand-rolled-JWT bug that mimics clock skew.

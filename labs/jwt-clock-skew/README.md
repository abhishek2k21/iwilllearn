# Lab 07: JWT Clock Skew (Zero Leeway)

## Scenario

The token issuer and the validator share one HS256 secret (the JWT is signed
by hand with `javax.crypto.Mac` + Base64url — no JWT library). `POST /login`
issues a token with `exp` = real now + 30s. But the validator's clock is
simulated skewed **+45s ahead** (`GET /clock` shows the offset,
`POST /clock/offset?seconds=45` sets it, `POST /reset` restores +45s and
zeroes the counters), and `GET /protected` compares `exp` against that
skewed clock with **zero leeway**. So a freshly issued, correctly signed
token is rejected `401 "token expired"` — the validator thinks it is already
45s later, and 45 > 30. In production this is two servers whose clocks drift
apart: users log in successfully and are instantly "expired".

## Run the lab

```sh
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

App on http://localhost:8087 (`POST /login`, `GET /protected`, `GET /clock`,
`POST /clock/offset?seconds=N`, `GET /stats`, `POST /reset`).

## Failure to observe

- `./load.sh` resets (offset back to +45s, counters zeroed), logs in once,
  then calls `GET /protected` 10 times with that fresh token and reports
  `ok=0 fail=10` — every call rejected, even though the token was issued a
  second ago and its signature is valid.
- `GET /stats` after the load shows `issued=1, accepted=0,
  rejectedExpired=10`: the rejections are expiry rejections, not signature
  failures. `GET /clock` shows why: `offsetSeconds=45, leewaySeconds=0`.
- Try `POST /clock/offset?seconds=0`, log in again, and call `/protected`:
  the same flow now returns 200. The token was never the problem — the
  validator's clock was.

<details>
<summary>Hint 1: The signature is valid and the token is 1 second old. Why "expired"?</summary>
Expiry is a comparison between two clocks, not a property of the token. The
issuer wrote <code>exp = now + 30</code> using its clock; the validator
checks <code>validatorNow &gt; exp</code> using its own clock, which is 45s
ahead. So the validator computes <code>now + 45 &gt; now + 30</code> and
rejects. Nothing is wrong with the token — the two machines disagree about
what time it is.
</details>

<details>
<summary>Hint 2: Clocks will always drift a little. What do JWT libraries do about it?</summary>
They accept a <b>clock skew leeway</b> (JJWT:
<code>clockSkewSeconds</code>, Spring Security / Nimbus: clock skew on the
decoder): the token counts as expired only when
<code>validatorNow &gt; exp + leeway</code>. Small disagreements between
issuer and validator clocks are absorbed instead of rejecting valid users.
This lab's validator has the leeway constant but set to 0 — and never
applied in the check.
</details>

<details>
<summary>Hint 3: How big should the leeway be here, and what does it cost?</summary>
It must cover the skew: leeway &gt; 45s − 30s for a fresh token to pass, and
60s covers the full 45s skew with margin (<code>exp + 60 = now + 90 ≥
validatorNow = now + 45</code>). The cost: every token also stays acceptable
up to 60s <i>after</i> its real expiry, including a stolen one. Leeway is a
security/liveness trade-off — big enough for your real drift, no bigger.
</details>

<details>
<summary>2-Line Fix (fix.patch)</summary>

```diff
-    private static final long LEEWAY_SECONDS = 0;
+    private static final long LEEWAY_SECONDS = 60;
...
-        if (validatorNow > exp) {
+        if (validatorNow > exp + LEEWAY_SECONDS) {
```

The `LEEWAY_SECONDS` constant already exists in the broken code (it is
exposed by `GET /clock`), so the fix is just setting it to 60 and applying
it in the expiry check. Apply and verify:

```sh
patch -p1 < fix.patch
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

</details>

## Verify

`./verify.sh` returns `FAIL` (`ok=0`, exit `1`) on the broken code and
`PASS` (`ok=10`, exit `0`) after applying `fix.patch`. The threshold is
`ok >= 9`, not exactly 10, to leave room for timing edges — the point is
"fresh tokens are accepted despite the skew", not "every call is perfect".

## Related chapters

- [Security: JWT](../../course/spring/security-jwt/)
- [AuthN vs AuthZ](../../course/system-design/authn-authz/)

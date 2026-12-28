# Lab 03: Stuck HALF_OPEN Circuit Breaker (Permit Leak)

## Scenario

A hand-rolled circuit breaker uses `Semaphore(1)` to allow a single probe request in `HALF_OPEN`. When that probe throws an exception, `halfOpenPermit.release()` is skipped — permanently exhausting the permit (`availablePermits == 0`). Even after the downstream service recovers, all requests fail forever with HTTP `503`.

## Run the lab

```sh
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

## Failure to observe

- `./load.sh` shows `recovery_code=503` and `status={"state":"HALF_OPEN","permits":0}`.
- Every `GET /call?mode=ok` returns `503 Service Unavailable: HALF_OPEN permit exhausted (stuck)`.

<details>
<summary>Hint 1: Why does the breaker stop allowing probes?</summary>
Check <code>HandRolledBreaker.execute()</code> in <code>CircuitBreakerLabApplication.java</code> when <code>current == State.HALF_OPEN</code>.
</details>

<details>
<summary>Hint 2: What happens on exception vs normal return?</summary>
<code>halfOpenPermit.tryAcquire()</code> succeeds, <code>action.get()</code> throws <code>RuntimeException</code>, and <code>catch</code> rethrows without releasing the permit.
</details>

<details>
<summary>Hint 3: How to guarantee permit release</summary>
Add a <code>finally</code> block to always call <code>halfOpenPermit.release()</code> regardless of success or exception.
</details>

<details>
<summary>2-Line Fix (fix.patch)</summary>

```diff
             } catch (RuntimeException ex) {
                 openedAt.set(System.currentTimeMillis());
                 throw ex;
+            } finally {
+                halfOpenPermit.release();
             }
```

Apply and verify:

```sh
patch -p1 < fix.patch
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

</details>

## Verify

`./verify.sh` returns `FAIL` (`recovery_code=503`, exit `1`) on the broken code and `PASS` (`recovery_code=200`, `state=CLOSED`, exit `0`) after applying `fix.patch`.

## Related chapters

- [Circuit Breaker](../../course/system-design/circuit-breaker/)
- [Microservices](../../course/spring/microservices/)

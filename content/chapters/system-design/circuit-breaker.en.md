---
title: "Circuit breaker"
slug: circuit-breaker
section: system-design
description: "The home MCB for services: CLOSED, OPEN, and HALF_OPEN states, window math, half-open permits, honest fallbacks, and retry interaction."
tags: ["breaker","failure","half-open"]
code: java
interview:
  prompt: "A recommendations service starts timing out and is exhausting your API threads. In 90 seconds, design the circuit breaker and its fallback."
  junior: "We will add a circuit breaker with Resilience4j. If the service fails many times, the breaker opens and we return a default response until the service becomes healthy again."
  senior: "I open the breaker when failures exceed 50 percent over a 20-call window, with a minimum call count so 4 early failures do not trip it, and I count timeouts and 5xx, not client 400s. While open, calls fast-fail to a cached or empty recommendation instead of holding threads. After cooldown, only 3 half-open probes test recovery, so a still-broken service is not flooded."
---

## Why it matters

Picture the MCB in a home fuse box: a short circuit trips it and cuts power at once, instead of heating wires while someone keeps flipping switches. You fix the fault, reset it, and test with one appliance first.

A software circuit breaker does the same for a failing dependency. Without it, callers wait out full timeouts, threads pile up, and retries load a service that is already down. With it, calls fail fast locally, the dependency breathes, and a few probes test recovery. Where you'll see this in a real job: Resilience4j in Spring services and gateway or mesh outlier detection.

## Definition

A **circuit breaker** watches calls to a dependency and, when failures cross a threshold, stops sending calls for a cooldown period, then allows a few probes to test recovery. It is a state machine with three states: **CLOSED** (calls flow, outcomes are counted), **OPEN** (calls fail fast locally, nothing is sent downstream), and **HALF_OPEN** (a limited number of probe calls test whether the dependency recovered).

Tiny example: in a window of 20 calls with a 50% failure threshold, 12 failures is a 60% failure rate, so the breaker opens. After the cooldown, 3 probes run; if they pass, it closes, and if they fail, it opens again.

### How it works

### CLOSED: count outcomes in a window

In CLOSED state, outcomes fill a sliding window — the last N calls (count-based) or last T seconds (time-based) — and the breaker opens when the failure rate reaches a threshold such as 50%. Two guards matter. A **minimum number of calls** stops tiny samples tripping it: 4 failures in 4 calls is 100%, but below a minimum of 10 it stays closed, because four calls prove little. And only dependency failures count: timeouts, connection errors, usually 5xx. Client errors like 400 or 404 mean bad input, not a down dependency.

Slow calls can count too: a dependency answering in 4 seconds exhausts threads like a failing one, so many breakers track the rate of calls over a duration threshold — "gray failure", where nothing errors but everything crawls. Window size trades speed for steadiness: 20 calls reacts fast but a blip can fill it; 200 is steadier and slower. Time-based windows age out old failures at low traffic, another reason for the minimum guard.

### OPEN: fail fast, send nothing

Once open, calls reject locally with no network round trip, freeing the caller thread. At 400 requests per second with a 2-second timeout and a hanging dependency, about 400 × 2 = 800 threads are stuck waiting (Little's law); with a 200-thread pool, unrelated work starves behind them. Open, downstream load from this caller drops to near zero.

The cost is the false-open window: recovery 5 seconds into a 30-second cooldown still fails fast for 25 seconds. Shorter cooldowns recover sooner but probe a sick dependency more often; the right number depends on typical recovery time and probe cost.

### HALF_OPEN: bounded probes, and the permit leak

After cooldown, HALF_OPEN allows only a few probe calls, say 3 permits. Probes succeeding at an acceptable rate close the breaker; failures reopen it. The bound stops full traffic knocking a just-recovered service back down. Count the fleet multiplier: per-instance breakers on 20 pods with 3 permits each can send 20 × 3 = 60 probes at once.

Permits must return on every path. The classic bug: acquire a permit, the call throws or the thread is interrupted, and the release — placed after the call, not in `finally` — is skipped. Three leaks and no probe can ever run; half-open wedges shut. An unrecorded probe outcome can likewise stall the decision. So: acquire, `try` the call, record the outcome, release in `finally`, and on interrupt restore the interrupt flag.

### Timeout versus breaker: different jobs

A **timeout** bounds one call: "wait at most 2 seconds for this attempt." A **circuit breaker** bounds repeated calls: "this dependency has failed often enough; stop trying for a while." Neither replaces the other. A breaker without timeouts may never trip, because the first calls hang and no outcomes are recorded. Timeouts without a breaker still let every request pay the full 2-second wait, forever, at full traffic. In practice the timeout produces the failure signal, and the breaker acts on the pattern.

### Fallbacks must be honest

An open breaker can return a fallback: cached recommendations, a default avatar, an empty review list. That is safe only when labelled degraded or stale, with its age where it matters. Yesterday's price served as today's, or a payment reported successful when it never ran, turns an outage into wrong data. Critical mutations fail fast with a clear error; optional content can degrade. Watch the fallback's own load, too — every breaker falling back to one cache makes that cache the bottleneck.

### Retries and bulkheads: the neighbours

Compose retries deliberately. Retries inside the breaker hide attempts from it, so a storm can run under a closed breaker. Breaker inside the retry loop checks each attempt and fails fast once open — but "circuit open" must be non-retryable, or the loop spins on a local rejection. Either way, cap attempts and use backoff with jitter (the retries chapter).

A **bulkhead** is the neighbour: it caps threads or permits one dependency may consume, so a slow dependency cannot starve healthy calls. Breaker limits calls over time; bulkhead limits concurrency at an instant. Next chapter covers bulkheads.

### Trade-offs

| Row | Timeout only | Breaker + fast error | Breaker + labelled fallback |
| --- | --- | --- | --- |
| Caller threads in an outage | Stuck for the full timeout, every request | Freed immediately | Freed immediately |
| Downstream load | Full traffic plus retries | Near zero during cooldown | Near zero; fallback path takes load |
| User experience | Slow failures | Fast, honest failures | Degraded but usable, if labelled |
| Recovery | Instant when dependency returns | After cooldown plus probes | After cooldown plus probes |
| Common pitfall | Thread-pool exhaustion cascades | False-open window after early recovery | Stale data presented as fresh |

Which one should you pick? Timeout always; add a breaker for any dependency whose failure can cascade; add a fallback only where stale or partial answers are genuinely acceptable and can be labelled as such.

### Failure modes and their mitigations

**Tripping on client errors.** Bad requests counted as failures open the circuit for everyone. Mitigation: count timeouts, connection errors, and 5xx; exclude most 4xx.

**Tiny window, no minimum.** Two blips open the breaker. Mitigation: a minimum number of calls before the rate is judged, and a window sized to traffic.

**Half-open thundering herd.** Full traffic, or 60 fleet-wide probes, re-crashes a recovering service. Mitigation: few permits per instance, and count the fleet multiplier.

**Permit leak.** Exceptions or interrupts skip the release, and half-open wedges shut. Mitigation: release in `finally`, record every outcome, restore the interrupt flag.

**Dishonest fallback.** Stale or invented answers presented as real. Mitigation: label degraded data with its age; fail fast for payments and other mutations.

**Retry storm under a closed breaker.** Attempts multiply while the breaker sees one outcome. Mitigation: cap attempts, backoff with jitter, and make open-circuit rejections non-retryable.

## Example

### Estimation: threads are the currency

At 400 requests per second, a healthy 50 ms dependency occupies about 400 × 0.05 = 20 threads; a hanging one with a 2-second timeout occupies about 800 — forty times as many, for zero useful work. Threads stuck on one dependency cannot serve requests that never touch it; that gap is what cascades.

The first program simulates the window rule: minimum 10 calls, threshold 50%, and a fixed outcome sequence. Guess at which call the breaker opens before reading the output.

```java BreakerWindowDemo.java run
// The failure rate is judged only after a minimum number of calls.
public class BreakerWindowDemo {
    public static void main(String[] args) {
        String outcomes = "FFFFSSFFSF"; // F = failure, S = success
        int minimumCalls = 10;
        int thresholdPercent = 50;
        int failures = 0;
        for (int call = 1; call <= outcomes.length(); call++) {
            if (outcomes.charAt(call - 1) == 'F') {
                failures++;
            }
            int rate = failures * 100 / call;
            boolean judged = call >= minimumCalls;
            boolean open = judged && rate >= thresholdPercent;
            System.out.println("call " + call + ": failures=" + failures
                + "/" + call + ", rate=" + rate + "%, judged=" + judged
                + ", state=" + (open ? "OPEN" : "CLOSED"));
        }
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
call 1: failures=1/1, rate=100%, judged=false, state=CLOSED
call 2: failures=2/2, rate=100%, judged=false, state=CLOSED
call 3: failures=3/3, rate=100%, judged=false, state=CLOSED
call 4: failures=4/4, rate=100%, judged=false, state=CLOSED
call 5: failures=4/5, rate=80%, judged=false, state=CLOSED
call 6: failures=4/6, rate=66%, judged=false, state=CLOSED
call 7: failures=5/7, rate=71%, judged=false, state=CLOSED
call 8: failures=6/8, rate=75%, judged=false, state=CLOSED
call 9: failures=6/9, rate=66%, judged=false, state=CLOSED
call 10: failures=7/10, rate=70%, judged=true, state=OPEN
```

The second program models half-open permits. Three probes throw; one version forgets to release permits, the other releases in `finally`. Guess the permit counts before reading.

```java HalfOpenPermitDemo.java run
// A probe permit must be released in finally, even when the probe throws.
public class HalfOpenPermitDemo {
    static void probe() {
        throw new RuntimeException("dependency still down");
    }

    public static void main(String[] args) {
        int leakyPermits = 3;
        for (int i = 1; i <= 3; i++) {
            leakyPermits--;
            try {
                probe();
            } catch (RuntimeException e) {
                // BUG: no release on the exception path.
            }
        }
        System.out.println("leaky version: permits left=" + leakyPermits
            + ", next probe allowed=" + (leakyPermits > 0));

        int fixedPermits = 3;
        int probeFailures = 0;
        for (int i = 1; i <= 3; i++) {
            fixedPermits--;
            try {
                probe();
            } catch (RuntimeException e) {
                probeFailures++;
            } finally {
                fixedPermits++;
            }
        }
        System.out.println("fixed version: permits left=" + fixedPermits
            + ", probe failures=" + probeFailures
            + ", decision=" + (probeFailures > 0 ? "reopen" : "close"));
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
leaky version: permits left=0, next probe allowed=false
fixed version: permits left=3, probe failures=3, decision=reopen
```

## Dry run

First program: four opening failures are a 100% rate, yet CLOSED holds because 4 is below the minimum of 10. Judgement starts at call 10: 7/10 is 70%, at or above threshold, so OPEN. Integer division makes 4/6 print 66%, not 67%.

Second program: the leaky version spends one permit per throwing probe and never returns it, ending at 0 permits with no next probe allowed — half-open is wedged. The fixed version releases in `finally`, so permits return to 3, while the recorded 3 probe failures still drive the correct decision: reopen for another cooldown. Releasing the permit and recording the failure are separate duties; both must happen.

## Common mistakes

- Counting 400 and 404 responses as dependency failures, so bad input trips the breaker.
- No minimum number of calls, so the first few failures of the day open the circuit.
- Unlimited half-open probes, or forgetting that 20 pods multiply 3 permits into 60 probes.
- Releasing probe permits only on the success path, leaking them on exceptions and interrupts.
- Returning a stale fallback as if it were fresh, or faking success for a payment.
- Retrying an open-circuit rejection, or hiding a retry storm inside a closed breaker.

## Summary

- **Three states.** CLOSED counts outcomes, OPEN fails fast and sends nothing, HALF_OPEN probes with bounded permits.
- **Window math needs a minimum.** 4 failures in 4 calls is 100% but proves little; judge the rate only after enough calls.
- **Timeout bounds one call, breaker bounds repeated calls.** The timeout supplies the failure signal; the breaker acts on the pattern.
- **Permits are released in `finally`.** A leaked permit wedges half-open; record the outcome and release on every path, interrupts included.
- **Fallbacks must be labelled.** Stale or degraded answers are fine when marked as such; critical mutations fail fast and honestly.

**Break & Fix Lab:** Reproduce and fix a stuck [HALF_OPEN circuit breaker permit leak](https://github.com/abhishek2k21/iwilllearn/tree/main/labs/half-open-circuit-breaker) locally with Docker.

Next, the bulkheads chapter covers the neighbouring guard: capping how much concurrency one dependency may consume.

## Practice

1. A breaker has a window of 40 calls, a minimum of 20 calls, and a 60% failure threshold. After 20 calls, 13 have failed. Does it open? What if only 8 calls have happened and all 8 failed?

:::answer
13/20 is 65%, at or above 60%, and the minimum is met, so it opens. With 8 calls the rate is 100% but below the minimum of 20, so it stays closed until enough calls are judged.
:::

2. A service runs 25 pods, each breaker allowing 4 half-open probe permits. The dependency starts recovering. How many probes can hit it at once, and name one way to soften that.

:::answer
25 × 4 = 100 probes. Soften it with fewer permits per pod, jittered cooldowns so pods do not probe in lockstep, or a shared gateway-level breaker for the fleet.
:::

3. Traffic is 600 requests per second and the dependency hangs until a 2.5-second timeout. About how many caller threads are stuck waiting, and what changes when the breaker opens?

:::answer
About 600 × 2.5 = 1,500 threads stuck. Once open, calls reject locally, so threads stop waiting on the dependency and downstream load from these callers falls to near zero during the cooldown.
:::

4. The breaker for recommendations opens, and the breaker for payments opens. What fallback is acceptable for each, and how must it be presented?

:::answer
Recommendations can serve a cached list labelled stale or degraded, with its age. Payments must fail fast with a clear error; never report a charge as successful when it did not run.
:::

## Interview Q&A

:::qa
Explain the three circuit breaker states.
---
Say: "CLOSED is normal: calls flow, outcomes fill a window. Past a failure threshold and a minimum call count, it opens: calls fail fast locally through a cooldown. Then HALF_OPEN lets a few probes through; success closes, failure reopens. Bounded probes protect a recovering service from full traffic."
:::

:::qa
How is a circuit breaker different from a timeout?
---
Say: "A timeout bounds one call — wait at most two seconds. A breaker bounds repeated calls — this dependency keeps failing, so stop trying for a while. Without timeouts the first calls hang and the breaker records no outcomes; without a breaker every request still pays the full timeout. The timeout produces the failure signal and the breaker acts on the pattern."
:::

:::qa
What can go wrong in HALF_OPEN?
---
Say: "Two things. Too many probes, especially multiplied across pods — 20 pods with 3 permits is 60 probes — can re-crash a recovering service. And permits can leak: if a probe throws or is interrupted and the release is not in a finally block, permits drain to zero and half-open wedges shut. Release in finally and record every outcome."
:::

:::qa
How do retries and circuit breakers interact?
---
Say: "Carefully, because ordering decides what the breaker sees. Retries inside the breaker hide attempts from it, so a storm can run under a closed breaker. Breaker inside the retry loop checks each attempt, but then an open-circuit rejection must be non-retryable. Either way I cap attempts, use backoff with jitter, and never retry a local rejection like a network error."
:::

:::qa
When is a fallback acceptable?
---
Say: "When the answer can be honestly labelled degraded or stale — cached recommendations with their age, an empty review list. Not when correctness matters: a payment must fail fast with a clear error, never fake success. I also check the fallback path's own capacity, because every open breaker falling back at once can overload the cache behind it."
:::

## Problems

Official docs behind this course:

1. [Resilience4j circuit breaker](https://resilience4j.readme.io/docs/circuitbreaker)
2. [Martin Fowler: Circuit Breaker](https://martinfowler.com/bliki/CircuitBreaker.html)
3. [Envoy outlier detection](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/outlier)
4. [AWS Builders' Library: timeouts, retries, backoff](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
5. [Release It! pattern summary (Microsoft)](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)
6. [503 Service Unavailable (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/503)
7. [Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
8. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
9. [ALB target group health checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html)
10. [SNS message delivery retries](https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html)

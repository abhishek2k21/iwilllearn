---
title: "Retries and backoff"
slug: retries-and-backoff
section: system-design
description: "Retry amplification math, exponential backoff with full jitter, retry budgets, retryable errors, and timeouts paired with deadlines."
tags: ["retry","backoff","timeout"]
code: java
interview:
  prompt: "A dependency blips and retries from the client, gateway and service make the outage worse. In 90 seconds: where should retries live, and how do you bound the amplification?"
  junior: "Retry three times at every layer so transient failures recover. Immediate retries are fastest, and each layer only adds three extra attempts."
  senior: "Retries multiply, not add: three layers making up to 4 attempts each turn one request into 64 at the deepest service, so 100 users can produce 6,400 attempts during an outage. Retry at one layer only, with exponential backoff and full jitter, a small attempt cap, a per-attempt timeout and an overall deadline. Add a retry budget, for example 10% so 100 originals allow 10 retries, retry only transient errors while respecting Retry-After, and require an idempotency key before retrying a create."
---

## Why it matters

A busy friend's phone is the picture: if the line is engaged, redialling every second helps nobody, and if a thousand people redial in the same second, the exchange falls over. Services do exactly this to each other. A brief failure triggers retries, the retries add load to a struggling server, and the added load turns a blip into an outage — a retry storm.

Retries are still worth having: many failures really are brief. The craft is retrying slowly, randomly, and rarely enough that the cure is not worse than the disease. Where you'll see this in a real job: every HTTP client, queue consumer, and service-to-service call you configure.

## Definition

A **retry** repeats a failed request hoping the failure was temporary. **Backoff** waits longer between attempts, usually doubling each time, and **jitter** randomises that wait so many clients do not retry in lockstep. Tiny example: waits capped at 100, 200, 400, 800 ms spread four retries over about 1.5 seconds at most, instead of four instant repeats in the same millisecond.

### Amplification: retries multiply

One retry policy looks harmless; stacked policies multiply. If a client retries 3 times, that is up to 4 attempts. If each of 3 layers in a call chain does the same, one original request can become 4 × 4 × 4 = 64 attempts at the deepest service. At 100 original requests, that is up to 6,400 downstream attempts — arriving exactly when that service is already failing. This is worst-case arithmetic, not everyday traffic, but storms are worst cases by definition.

The defences compose: retry at one layer only (usually the layer closest to the user, or the one that owns the deadline), cap attempts, add backoff with jitter, and enforce a retry budget so retries stay a small fraction of normal traffic.

### Exponential backoff with full jitter

Exponential backoff doubles the wait cap each attempt: with a 100 ms base, caps run 100, 200, 400, 800, 1,600 ms, then a ceiling such as 2,000 ms stops growth. Without jitter, every client that failed together waits the same cap and retries together — the storm just moves to a later, synchronised instant. Full jitter picks the actual sleep uniformly between 0 and the cap, so the average sleep is half the cap and clients spread across the whole window. Honour a server's `Retry-After` header when it sends one; it knows its own recovery better than your formula.

### Retry budgets

A budget caps retries as a share of traffic instead of a count per request. For example, allow retries up to 10% of original requests in a recent window: 1,000 originals earn 100 retry tokens, and when the tokens run out, failures surface immediately instead of retrying. During a real outage this stops the fleet from hammering a dead dependency, while in normal times the few genuine blips still get retried. Per-request attempt caps and a global budget answer different questions; use both.

### Retryable versus non-retryable errors

Retry failures that may heal by themselves: timeouts, connection resets, and 502, 503, 504 responses; retry 429 only after the delay the server asks for. Do not retry errors that repeat identically: 400 validation failures, 401 and 403 auth failures, and most 404s — the same request will earn the same answer, slower. A 409 conflict depends on your semantics; a 500 is ambiguous and deserves a small attempt cap, not blind faith. Retrying a non-retryable error is pure added load with zero chance of success.

### Timeouts and deadlines pair with retries

A retry policy without a per-attempt timeout can hang forever on the first attempt and never retry at all. A timeout that is too short is its own trap: the client gives up and retries while the server is still working, so one request becomes two overlapping executions — which is why retrying a non-idempotent `POST` needs an idempotency key (the idempotency chapter). Set an overall deadline for the whole operation and stop retrying when the next attempt cannot fit inside it. Example: 5 attempts with a 300 ms timeout each and backoff caps summing to 1,500 ms can take up to 5 × 300 + 1,500 = 3,000 ms; if the caller's deadline is 2,000 ms, that policy is already too slow on paper.

Retries handle brief blips; they do not handle a dependency that is down. That is the circuit breaker's job — stop calling, fail fast, and probe occasionally — which is the next chapter. Retries plus a breaker plus a budget is the standard trio.

### Trade-offs

| Row | Immediate retry | Fixed delay | Exponential, no jitter | Exponential + full jitter |
| --- | --- | --- | --- | --- |
| Load on struggling server | Highest, instant | Spread but synchronised | Spread, still synchronised | Spread and desynchronised |
| Recovery speed for brief blip | Fastest | One fixed delay | Fast first, slower later | Fast on average, half the cap |
| Storm risk | Severe | High | Medium | Lowest of the four |
| When to use | Almost never across a network | Simple internal jobs | Single client, no fleet effect | Fleets of clients, shared dependency |
| Common pitfall | Retry storm | Everyone retries at the same tick | Synchronised waves at each cap | Forgetting the cap and the deadline |

Which one should you pick? Exponential backoff with full jitter, a small attempt cap, a per-attempt timeout, an overall deadline, and a retry budget — and retry at only one layer of the call chain.

### Failure modes and their mitigations

**Retry storm.** A failure makes every client retry together, and the retries keep the server down after the original fault clears. Mitigation: backoff with full jitter, attempt caps, and a retry budget.

**Layered amplification.** Client, gateway, and service each retry 3 times, multiplying one request into up to 64. Mitigation: retry at one layer; inner layers fail fast and let the owner of the deadline decide.

**Retrying a non-idempotent POST.** The first attempt actually succeeded but timed out, so the retry creates a second order or charge. Mitigation: idempotency key on the request, or do not retry creates blindly.

**Retrying permanent errors.** Validation and auth failures repeat identically while adding load. Mitigation: classify errors; retry only transient ones, and respect `Retry-After` on 429.

**No timeout, or timeout without deadline.** Attempts hang, or retries run long past when the caller stopped caring. Mitigation: per-attempt timeout plus an overall deadline that cancels further retries.

**Ignoring the server's signal.** The server sends 503 with `Retry-After`, and clients retry sooner anyway. Mitigation: treat `Retry-After` as a minimum wait, then add jitter on top.

## Example

### Estimation: the 64-times worst case

Assume 3 layers each retry up to 3 times, so each layer makes up to 4 attempts per incoming request. One original request can reach the deepest service 4 × 4 × 4 = 64 times. If 100 users act during an outage, the deepest service can see up to 6,400 attempts while it is least able to serve them. Removing retries from two layers cuts that to 4 attempts per original, 400 total — a sixteen-fold reduction from a configuration change, no new hardware. A 10% retry budget caps it further: 100 originals allow only 10 retries in the window, however the layers are configured.

The first program computes that amplification. Guess the deepest-layer attempts before reading the output.

```java RetryAmplificationDemo.java run
// Retries at stacked layers multiply, they do not add.
public class RetryAmplificationDemo {
    public static void main(String[] args) {
        int retriesPerLayer = 3;
        int attemptsPerLayer = 1 + retriesPerLayer;
        int layers = 3;
        int perOriginal = 1;
        for (int layer = 1; layer <= layers; layer++) {
            perOriginal *= attemptsPerLayer;
            System.out.println("after layer " + layer
                + ": attempts per original=" + perOriginal);
        }
        int originals = 100;
        System.out.println("originals=" + originals
            + ", worst-case deepest attempts=" + originals * perOriginal);
        System.out.println("retry at one layer only: worst-case="
            + originals * attemptsPerLayer);
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
after layer 1: attempts per original=4
after layer 2: attempts per original=16
after layer 3: attempts per original=64
originals=100, worst-case deepest attempts=6400
retry at one layer only: worst-case=400
```

The second program prints backoff caps and the average full-jitter sleep, which is half the cap. Guess the last cap before reading.

```java BackoffJitterDemo.java run
// Exponential caps with full jitter: sleep is uniform in [0, cap].
public class BackoffJitterDemo {
    public static void main(String[] args) {
        int baseMs = 100;
        int ceilingMs = 2000;
        int totalAverageMs = 0;
        for (int attempt = 0; attempt < 6; attempt++) {
            int cap = Math.min(ceilingMs, baseMs * (1 << attempt));
            int averageSleep = cap / 2; // full jitter averages half the cap
            totalAverageMs += averageSleep;
            System.out.println("retry " + (attempt + 1) + ": cap=" + cap
                + "ms, average sleep=" + averageSleep + "ms");
        }
        System.out.println("total average wait=" + totalAverageMs + "ms");
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
retry 1: cap=100ms, average sleep=50ms
retry 2: cap=200ms, average sleep=100ms
retry 3: cap=400ms, average sleep=200ms
retry 4: cap=800ms, average sleep=400ms
retry 5: cap=1600ms, average sleep=800ms
retry 6: cap=2000ms, average sleep=1000ms
total average wait=2550ms
```

## Dry run

First program: attempts per layer is 1 + 3 = 4. Multiplying across 3 layers gives 4, then 16, then 64 attempts per original request at the deepest service. For 100 originals that is 6,400 worst-case attempts. Retrying at one layer only gives 4 per original, 400 total.

Second program: caps double from the 100 ms base — 100, 200, 400, 800, 1,600 — and the sixth would be 3,200 but the 2,000 ms ceiling holds it at 2,000. Full jitter sleeps uniformly between 0 and the cap, so averages are half the caps: 50, 100, 200, 400, 800, 1,000, summing to 2,550 ms of average total wait across six retries.

## Common mistakes

- Retrying immediately with no delay, so a struggling server gets hit harder.
- Exponential backoff without jitter, so the whole fleet retries in synchronised waves.
- Retrying at every layer of the call chain, multiplying attempts instead of adding them.
- Retrying 400 and 403 responses that will fail identically every time.
- No per-attempt timeout, so the first attempt hangs and no retry ever happens.
- Retrying a payment POST with no idempotency key, turning one timeout into two charges.

## Summary

- **Retries multiply across layers.** Three retries at each of 3 layers is up to 4 × 4 × 4 = 64 attempts per original request; retry at one layer only.
- **Backoff plus full jitter spreads load.** Caps double from a base to a ceiling, and sleeping uniformly in [0, cap] averages half the cap and desynchronises clients.
- **Budgets cap the fleet.** Allowing retries up to a small share of traffic, such as 10%, stops an outage from becoming a self-inflicted storm.
- **Only transient errors deserve retries.** Timeouts and 502/503/504 yes; validation and auth failures no; 429 waits for `Retry-After`.
- **Timeouts and deadlines bound the policy.** A per-attempt timeout, an overall deadline, and an idempotency key for creates keep retries from hanging or duplicating work.

Next, the circuit-breaker chapter covers the partner pattern: stop calling a dependency that is down instead of retrying it.

## Practice

1. Two layers each retry up to 2 times. One original request arrives during an outage. What is the worst-case number of attempts at the deepest service, and what does it become if only one layer retries?

:::answer
Each layer makes up to 3 attempts, so two layers give 3 × 3 = 9 attempts per original. Retrying at one layer only gives 3. The saving comes from removing multiplication, not from smaller delays.
:::

2. Base backoff is 50 ms, ceiling 400 ms, full jitter. List the caps for the first five retries and the average sleep of each.

:::answer
Caps double: 50, 100, 200, 400, then the ceiling holds 400. Average full-jitter sleeps are half the caps: 25, 50, 100, 200, 200 ms.
:::

3. A service gets 2,000 original requests in a window and the retry budget is 10%. A dependency fails and every request wants 3 retries. How many retries does the budget allow, and what happens to the rest?

:::answer
The budget allows 200 retries in the window. Once those tokens are spent, further failures surface immediately without retrying, protecting the dependency and failing fast for callers.
:::

4. A call has a 250 ms per-attempt timeout, up to 4 attempts, and backoff caps of 100, 200, 400 ms between them. What is the worst-case total time, and does it fit a 1,500 ms deadline?

:::answer
Attempts cost up to 4 × 250 = 1,000 ms and waits up to 100 + 200 + 400 = 700 ms, totalling 1,700 ms worst case. It does not fit a 1,500 ms deadline; cut an attempt, shorten the timeout, or lower the caps.
:::

## Interview Q&A

:::qa
Why can retries make an outage worse?
---
Say: "Retries add load exactly when the server is struggling, and stacked policies multiply: 3 retries at each of 3 layers is up to 64 attempts per original request. Synchronised retries keep the server down after the fault clears. Backoff, jitter, budgets, and retrying at one layer keep the cure smaller than the disease."
:::

:::qa
What is full jitter and why use it?
---
Say: "Exponential backoff doubles the wait cap each attempt; full jitter sleeps a uniform random time between zero and that cap, averaging half the cap. Without jitter, every client that failed together retries together in waves. Jitter spreads the fleet across the whole window."
:::

:::qa
Which errors do you retry, and which do you not?
---
Say: "I retry transient failures: timeouts, connection resets, 502, 503, and 504, and 429 only after Retry-After. I do not retry validation or auth failures like 400, 401, and 403, because the same request earns the same answer. Ambiguous 500s get a small attempt cap."
:::

:::qa
How do timeouts and deadlines interact with retries?
---
Say: "Each attempt needs its own timeout, or the first attempt can hang forever. The whole operation needs a deadline, and retries stop when the next attempt cannot fit inside it. A too-short timeout also duplicates work, so creates need an idempotency key before they are retried."
:::

:::qa
What is a retry budget, and how is it different from an attempt cap?
---
Say: "An attempt cap limits one request; a budget limits the fleet, for example retries up to 10% of original traffic in a window. When the budget is spent, failures surface immediately. It stops a dead dependency being hammered while still retrying genuine blips in normal times."
:::

## Problems

Official docs behind this course:

1. [HTTP status codes (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
2. [Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
3. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
4. [SQS visibility timeout (AWS)](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html)
5. [Idempotent (MDN glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Idempotent)
6. [429 Too Many Requests (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429)

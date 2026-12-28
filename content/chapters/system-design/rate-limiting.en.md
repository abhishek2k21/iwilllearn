---
title: "Rate limiting"
slug: rate-limiting
section: system-design
description: "Token bucket, leaky bucket, and fixed vs sliding windows with burst math, 429 with Retry-After, per-user/IP/API-key fairness, and edge vs app placement."
tags: ["rate-limit","token-bucket","leaky-bucket"]
code: java
interview:
  prompt: "One API client is starving everyone and your backend safely handles 6,000 requests/s. In 90 seconds: which algorithm, which fairness keys, and where does the limiter live?"
  junior: "Allow 100 requests per minute per IP in a fixed window on each server. Return an error when the counter is full and clients will slow down."
  senior: "Use a token bucket so burst and sustained rate are separate knobs: capacity 10 refilling 2/s allows 10 instantly, then 2/s. Layer per-user, per-IP and per-API-key limits over a global ceiling, because 5,000 users at 2/s is 10,000 requests/s against a 6,000 requests/s backend. Keep the shared counter atomic, reject cheaply at the edge and with identity in the app, answer 429 with Retry-After, and choose failure mode per endpoint: fail open with a local fallback for user APIs, fail closed for login attempts."
---

## Why it matters

A jar of tokens sits by the door: each request takes one token to enter, and the jar refills at a fixed rate. When the jar is empty, requests wait outside. A rate limiter is that jar, and the refill rate is the traffic your system agrees to accept.

Without it, one noisy client, a retry storm, or a scraper can eat every thread and database connection, and well-behaved users get errors too. With it, excess requests are rejected cheaply and early, before they cost real work. The interviewer wants the algorithm choice, the burst math, and where the limit lives. Where you'll see this in a real job: API gateways, login endpoints, and per-plan quotas in a SaaS product.

## Definition

Rate limiting caps how many requests a caller may make in a period, and rejects the excess — usually with HTTP 429 — instead of letting it reach the backend.

The cap is per caller, not global: each user, IP, or API key gets its own budget, so one caller cannot spend another's. Tiny example: a bucket holding 5 tokens, refilling 1 per second, accepts a burst of 5 at once, rejects the 6th, and accepts one more after a second.

### Four algorithms, one table

| Row | Token bucket | Leaky bucket | Fixed window | Sliding window |
| --- | --- | --- | --- | --- |
| How it works | Bucket holds up to `capacity` tokens, refilled at a steady rate. A request spends 1 token or is rejected. | Requests enter a fixed-size queue that drains at a constant rate. Arrivals at a full queue spill (rejected). | One counter per caller per clock window (say, per minute); it resets to zero at the boundary. | Log version stores every request timestamp in the last window. Counter version weights the previous window by how much of it still overlaps. |
| Burst behaviour | Allows a burst up to `capacity`, then the refill rate. Burst size and sustained rate are set separately. | Smooths bursts into a steady outflow; queued requests wait, so latency grows instead of rejections. | Worst burst is 2× the limit: full limit at the end of one window, full limit at the start of the next. | Log: no boundary spike, exact. Counter: near-exact, assumes the previous window's requests were spread evenly. |
| Memory per caller | Two numbers: token count and last-refill time. | Queue contents, up to capacity. | One counter. | Log: one timestamp per request in the window. Counter: two counters. |
| When to use | User-facing APIs where short bursts are legitimate. The common default. | Protecting a fragile downstream that needs a steady rate and can tolerate queueing delay. | Rough quotas where a 2× boundary burst is harmless and simplicity wins. | Strict limits (login attempts, billing) where the boundary spike matters. |

Which one should you pick? Token bucket for most APIs, because capacity and refill rate express "burst of 10, then 2 per second" directly; leaky bucket when output must be smooth; sliding window when the limit must be exact; fixed window only when its boundary spike is acceptable.

Two honest details. "Leaky bucket" has two forms: the queue form delays requests, a meter form rejects excess at once and behaves much like a token bucket — say which you mean. Refill is computed lazily: tokens = min(capacity, stored + elapsed × rate). No background timer is needed.

### Burst math, with numbers

A token bucket with capacity 10 refilling 2 per second accepts 10 requests instantly, then 2 per second sustained. Starting full, the most it accepts in 60 seconds is 10 + 2 × 60 = 130: the starting burst plus a minute of refill. Capacity is the burst you forgive; refill rate is the load you provision for.

A fixed window of 100 per minute looks like 100, but a caller can send 100 at 11:59:59 and 100 more at 12:00:01 — 200 requests in about 2 seconds, each window legal. A sliding-window counter estimates instead: previous window 80, current window 20, and 15 of 60 seconds elapsed, so the estimate is 80 × 0.75 + 20 = 80, under a limit of 100, so the request passes. It is an estimate because it assumes those 80 were spread evenly; if they all arrived in the previous window's last second, the true count is higher. The log version is exact but stores a timestamp per request: a limit of 1,000 per hour for 100,000 active users is up to 100 million timestamps, at least 800 MB at 8 bytes each before overhead.

### Saying no: 429 and headers

Reject with 429 Too Many Requests, not 500: 500 says "we broke", which invites immediate retries, while 429 says "you are over your budget, slow down". Send `Retry-After` with how long to wait — computed from the deficit: with 0.25 tokens left, needing 1, at 2 tokens per second, the wait is 0.75 / 2 = 0.375 seconds, so `Retry-After: 1` if you send whole seconds. Many APIs also send limit and remaining headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, reset time); the `X-` forms are a common convention rather than a settled standard, and exact names vary, so document yours. Silent drops are the worst option: clients cannot tell throttling from an outage and retry harder. Well-behaved clients back off with jitter; your headers are what let them.

### Who is the caller: fairness keys

Per-user limits are the fairest for logged-in traffic, but anonymous traffic has no user yet. Per-IP limits cover anonymous abuse, yet everyone behind one NAT or office gateway shares one budget, and one user can rotate through many IPv6 addresses. Per-API-key limits suit partner and tenant quotas, with different budgets per plan, but a leaked or shared key spends one budget for many callers. Production usually layers them: a coarse per-IP limit at the edge against floods, a per-user or per-key limit for fairness, and a global ceiling so the total still fits capacity. Expensive endpoints can cost more than 1 token; a search that scans a database is not the same load as a health check.

### Where the limit lives: edge vs app

At the edge or API gateway, rejection is cheap and happens before your servers spend anything, which is what you want against floods — but the edge may not know the user, the plan, or what the request costs. In the app, the limiter knows identity and business rules, but the request has already consumed a connection and some CPU. A common split: coarse IP and global limits at the edge, precise per-user and per-plan limits in the app or gateway after authentication.

State placement matters as much. A limiter local to each of 10 instances enforces the limit up to 10 times over: "100 per minute" becomes up to 1,000. A shared store (for example Redis) fixes that, but the check must be atomic — read-modify-write races, so use an atomic increment or a small script. The store adds a hop and a dependency, which forces the failure question below.

### Failure modes and their mitigations

Limiter store down: fail open and traffic flows unlimited (availability wins, abuse risk returns), or fail closed and reject everything (backend protected, but a limiter outage becomes a full outage). Most user-facing APIs fail open with a local fallback limit; strict quotas like login attempts may fail closed. Choose per endpoint and say why.

Retry storms: instant retries multiply load; `Retry-After`, backoff with jitter, and cheap edge rejection are the cure. A global bucket is a hotspot and unfair. Clock skew argues for the store's clock. Measure real per-caller rates first: a guessed limit throttles paying users or protects nothing.

## Example

### Estimation: what the numbers commit you to

Capacity 10, refill 2 per second per user, with 5,000 active users at their limit, is 5,000 × 2 = 10,000 requests per second sustained, plus bursts. If the backend safely handles 6,000, per-user limits alone do not protect it; add the global ceiling or lower rates. Rate limits are capacity math, not just abuse math.

### Token bucket in code

This program gives Alice and Bob separate buckets, capacity 5, refill 1 per second, on a simulated clock. Alice bursts 7 requests at t=0, Bob sends 1 at t=0, then Alice sends 3 at t=2. Guess who gets 429s.

```java TokenBucketDemo.java run
import java.util.HashMap;
import java.util.Map;

// Per-user token bucket: capacity 5, refill 1 token per second.
public class TokenBucketDemo {
    static final double CAPACITY = 5, REFILL_PER_SEC = 1;
    static Map<String, double[]> buckets = new HashMap<>(); // tokens, lastTime

    static void request(String user, double now) {
        double[] b = buckets.computeIfAbsent(user, k -> new double[]{CAPACITY, now});
        b[0] = Math.min(CAPACITY, b[0] + (now - b[1]) * REFILL_PER_SEC); // lazy refill
        b[1] = now;
        if (b[0] >= 1) {
            b[0] -= 1;
            System.out.println(user + " t=" + (int) now + " ALLOW remaining=" + (int) b[0]);
        } else {
            System.out.println(user + " t=" + (int) now + " 429 remaining=0");
        }
    }

    public static void main(String[] args) {
        for (int i = 0; i < 7; i++) request("alice", 0);
        request("bob", 0);
        for (int i = 0; i < 3; i++) request("alice", 2);
    }
}
```

**Expected output**

```output
alice t=0 ALLOW remaining=4
alice t=0 ALLOW remaining=3
alice t=0 ALLOW remaining=2
alice t=0 ALLOW remaining=1
alice t=0 ALLOW remaining=0
alice t=0 429 remaining=0
alice t=0 429 remaining=0
bob t=0 ALLOW remaining=4
alice t=2 ALLOW remaining=1
alice t=2 ALLOW remaining=0
alice t=2 429 remaining=0
```

The second program is the leaky bucket queue: capacity 4, drains 1 per tick, arrivals of 3, 3, 3. Each tick drains first, then accepts what fits.

```java LeakyBucketDemo.java run
// Leaky bucket queue: capacity 4, drains 1 per tick, excess spills.
public class LeakyBucketDemo {
    public static void main(String[] args) {
        int capacity = 4, held = 0, spilled = 0;
        int[] arrivals = {3, 3, 3};
        for (int tick = 0; tick < arrivals.length; tick++) {
            held = Math.max(0, held - 1); // leak first
            int accepted = Math.min(capacity - held, arrivals[tick]);
            held += accepted;
            spilled += arrivals[tick] - accepted;
            System.out.println("tick " + (tick + 1) + ": arrived " + arrivals[tick]
                    + " accepted " + accepted + " spilled " + (arrivals[tick] - accepted)
                    + " held " + held);
        }
        System.out.println("total spilled " + spilled + " held " + held);
    }
}
```

**Expected output**

```output
tick 1: arrived 3 accepted 3 spilled 0 held 3
tick 2: arrived 3 accepted 2 spilled 1 held 4
tick 3: arrived 3 accepted 1 spilled 2 held 4
total spilled 3 held 4
```

## Dry run

Alice's bucket starts full at 5 tokens. Her first five requests at t=0 spend one token each, so remaining counts down 4, 3, 2, 1, 0, all allowed. Requests 6 and 7 find 0 tokens and get 429; no time has passed, so no refill has happened. Bob's bucket is separate and full, so his request at t=0 is allowed with 4 remaining — Alice's burst never touched his budget, which is the fairness point. At t=2, Alice's lazy refill adds 2 seconds × 1 token = 2 tokens; her first two requests spend them (remaining 1, then 0), and the third gets 429.

The leaky bucket starts empty. Tick 1 leaks nothing, accepts all 3 arrivals, holds 3. Tick 2 leaks 1 (held 2, room 2), accepts 2 of 3, spills 1, holds 4. Tick 3 leaks 1 (held 3, room 1), accepts 1 of 3, spills 2, holds 4. Total spilled is 3, and the outflow never exceeded 1 per tick: bursts became queue and spills, not downstream spikes.

## Common mistakes

- Returning 500 or dropping silently instead of 429 with `Retry-After`, so clients retry immediately and harder.
- One global bucket for everyone, so one noisy caller starves all the others.
- Per-IP limits only, punishing everyone behind a NAT while one user rotates addresses.
- A local limiter on every instance with no shared state, silently multiplying the limit by the instance count.
- Non-atomic read-modify-write on the shared counter, so concurrent requests both pass.
- Fixed windows on a strict limit, forgetting the 2× burst across the boundary.

## Summary

- **Capacity is burst, refill is sustained rate.** Capacity 10 at 2 per second allows 10 instantly, then 2 per second, 130 in the first minute from full.
- **Algorithms trade burst, smoothness, exactness, memory.** Token bucket forgives bursts, leaky bucket smooths output, fixed window is cheap with a 2× boundary spike, sliding log is exact and memory-heavy, sliding counter estimates with two counters.
- **Reject clearly.** 429 with `Retry-After` computed from the token deficit, plus documented limit/remaining headers; never 500 or a silent drop.
- **Key choice is fairness.** Per-user, per-IP, and per-API-key budgets each fail differently; layer them, and add a global ceiling tied to real capacity.
- **Placement and failure are design.** Edge limits reject cheaply, app limits know identity; shared state must be atomic, and store failure means an explicit fail-open or fail-closed choice.

Next, the rate-limiter-design chapter builds this limiter as a full system.

## Practice

1. A token bucket has capacity 8 and refills 2 tokens per second, starting full. A caller sends 11 requests instantly. How many pass, and how long until the next request can pass?

:::answer
8 pass, spending all 8 tokens; 3 get 429. The next token arrives after 1 / 2 = 0.5 seconds, so `Retry-After: 1` in whole seconds.
:::

2. A fixed window allows 50 requests per minute. Show the worst burst across a boundary, in requests and time.

:::answer
50 requests at 11:59:59 and 50 more at 12:00:01: 100 requests in about 2 seconds, double the intended rate, with each window individually legal.
:::

3. A sliding-window counter has limit 200 per minute. Previous window: 160. Current window so far: 30. Thirty seconds of the current window have elapsed. Does the next request pass?

:::answer
Estimate = 160 × 0.5 + 30 = 110, since half the previous window still overlaps. 110 is under 200, so the request passes. It is an estimate: it assumes the 160 were spread evenly.
:::

4. Your limit is 100 per minute per user, enforced locally on 6 app instances behind a balancer. What is the effective limit, and how do you fix it?

:::answer
Up to 600 per minute, if the user's requests spread evenly across all 6 instances. Fix it with shared atomic state (for example a Redis counter or script), or divide the local limit by instance count and accept the approximation when spread is uneven.
:::

## Interview Q&A

:::qa
Token bucket or leaky bucket?
---
Say: "A token bucket allows a burst up to its capacity and then enforces the refill rate, so burst and sustained rate are separate knobs; that fits user-facing APIs. A leaky bucket queue drains at a constant rate, smoothing bursts into steady output at the cost of queueing delay. I pick token bucket by default and leaky bucket when the downstream needs smoothness."
:::

:::qa
Why is a fixed window not enough?
---
Say: "Its counter resets at the boundary, so a caller can send the full limit at the end of one window and the full limit at the start of the next: twice the intended rate in about two seconds. A sliding-window log fixes that exactly but stores a timestamp per request. A sliding counter estimates with two counters and is usually close enough."
:::

:::qa
What do you return when a caller is over the limit?
---
Say: "HTTP 429 with Retry-After computed from the token deficit divided by the refill rate, plus limit and remaining headers that I document. A 500 or a silent drop tells the client nothing and invites immediate retries. Clear rejection lets well-behaved clients back off with jitter."
:::

:::qa
Per user, per IP, or per API key?
---
Say: "Each fails differently: per-user needs authentication, per-IP lumps everyone behind a NAT into one budget, and per-key spends one budget for everyone sharing the key. I layer them: coarse per-IP at the edge against floods, per-user or per-key for fairness and plan quotas. A global ceiling still protects total capacity."
:::

:::qa
Where does the limiter live, and what if its store dies?
---
Say: "Coarse limits at the edge reject floods cheaply, and precise per-user limits run after authentication where identity and plan are known. Shared state must be updated atomically, or concurrent requests race past the limit. If the store dies I fail open with a local fallback for user APIs, and fail closed only where the quota itself is the protection, like login attempts."
:::

## Problems

Official docs behind this course:

1. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
2. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
3. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
4. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)
5. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
6. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)

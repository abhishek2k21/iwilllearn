---
title: "Rate limiter design"
slug: rate-limiter-design
section: system-design
description: "Distributed rate limiting: local counters leak 4 x 10 = 40, one shared atomic counter holds 10, plus race, clock skew, hot key, and fail-open versus fail-closed choices."
tags: ["rate-limit", "redis", "distributed"]
code: java
interview:
  prompt: "Design a distributed rate limiter for an API running on 20 instances. In 90 seconds: algorithm, where state lives, and what happens when that store is down."
  junior: "We use token bucket in Redis so all instances share the count. Each request checks Redis and rejects if limit crossed. If Redis is down, we can allow requests so users are not blocked."
  senior: "Token bucket state lives in Redis, updated atomically with a Lua script so 20 instances cannot race past the limit. On Redis failure I fail closed for payment endpoints and fail open with local buckets for reads \u2014 the choice depends on what abuse costs more than downtime."
---

## Why it matters

Picture a building with four entry gates. Each guard keeps a private notebook and lets the same visitor in 10 times. The visitor simply rotates gates and enters 40 times. One shared notebook at all four gates stops the visitor at 10. That picture is exact: the algorithm matters less than where the counter lives.

The rate-limiting chapter covered algorithms such as token bucket. This chapter is the distributed design around them: shared state, races, clock skew, hot keys, store failure. In a real job: API quotas, login protection, paid API budgets.

## Definition

A distributed rate limiter decides, for each request, whether a caller is still inside a budget such as 10 requests per minute, even when requests land on different machines. The caller key is usually a user ID, API key, or tenant ID. An allowed request proceeds; a rejected one gets HTTP `429 Too Many Requests`, ideally with `Retry-After` so the client backs off instead of retrying instantly.

The golden rule of this chapter: **every machine that can allow a request must count against the same budget, or the budget multiplies by the machine count.**

Tiny example: 4 gateway nodes with a private cap of 10 each allow a round-robin caller `4 x 10 = 40` requests. One shared counter keyed by caller allows 10, whichever node receives the request.

### How it works

### Local, shared, or leased: the trade-off

| Point | Local counter per node | Shared counter (for example Redis) | Leased local allowance |
| --- | --- | --- | --- |
| Accuracy | Cap multiplies by node count: 4 x 10 = 40 | One budget seen by every node | Budget is reserved in blocks, so the total is not exceeded, but unused tokens can sit stranded on a quiet node |
| Latency | No network hop | One network round trip per request | Mostly local; the store is touched once per lease |
| Store load | None | One operation per request: 50,000 requests/s means about 50,000 store operations/s | Leasing 10 at a time cuts that to about 5,000 leases/s |
| Failure behaviour | Node restart resets its count | Store down or slow forces a fail-open or fail-closed choice | Existing leases keep working until they run out |

Which one should you pick? Start with the shared counter when the cap must mean something, such as a paid quota or login attempts. Use local counting only as a coarse safety net, or lease allowances when store load or latency becomes the measured problem, accepting stranded tokens as the price.

Sticky routing (one caller, one node) makes local counting look correct. It breaks quietly on restart, autoscaling rebalance, or a heavy caller bottlenecking its pinned node. It is a routing choice, not a correctness argument.

### Atomicity: the race and the Lua fix

The dangerous pattern is read, decide, write as separate steps. Two concurrent requests both read count 9 against a limit of 10, both decide "allow", and both write 10. Eleven requests were allowed, and the stored count says 10, so the leak is invisible afterwards.

The fix is to make check-and-increment one atomic step. In Redis, a Lua script runs to completion on the node holding the key before other commands interleave, so no request can read a half-updated count. The script should also set expiry in the same step. Separate `INCR`/`EXPIRE` commands risk a crash between them leaving a counter with no expiry, blocking that caller until the key is deleted.

Here is the real Lua script from this repo's `api/` backend — refill, consume, and expiry in one atomic step.

:::code-ref api/src/main/java/com/iwilllearn/api/ratelimit/RateLimiterService.java#L37-L62 "HMGET"

Two honest limits. First, in a clustered store, all keys a script touches must live on the same shard, so keep one caller to one key. Second, atomicity is not durability: if the store replicates asynchronously and fails over, the newest increments can be lost, and the budget briefly refills. For most quotas that small refill is acceptable; say so instead of promising exactness.

### Clock skew: whose "now" is it?

Token refill and window boundaries depend on time. If each gateway uses its own clock and one gateway runs 5 seconds fast while another runs 5 seconds slow, they disagree by 10 seconds. At a refill rate of 10 tokens per second, that is a 100-token disagreement about the same caller. The fix is to take time from one place: read the store's own clock inside the same script that updates the counter, so every decision uses one timeline. Client-supplied timestamps should never drive the decision; the client is the party being limited.

### Hot key: one caller, one shard

Sharding spreads different callers across store nodes, but one very heavy tenant still maps to one key on one shard. If total traffic is 50,000 requests/s and one tenant is 20% of it, that single key absorbs 10,000 operations/s while other shards idle. Mitigations, in order of simplicity: lease allowances to gateways so the hot key is touched rarely; split the counter into sub-counters such as `rl:tenant:0` to `rl:tenant:7` and sum them, accepting an approximate decision; or give a known heavy tenant a dedicated limit path. Splitting trades exactness for spread, so name that trade in the interview.

### Estimation: users times counters

Memory is callers multiplied by entry size. Suppose 5 million callers are active inside one window and one counter entry costs about 100 bytes including key and overhead: `5,000,000 x 100 = 500 MB`. A sliding-window log stores every request timestamp: at a limit of 100 requests, 100 timestamps of 8 bytes plus overhead is roughly 900 bytes per caller, so `5,000,000 x 900 = 4.5 GB`. Same limit, about nine times the memory. That is why counters and token buckets, which store two numbers per caller, are the usual default at scale; logs suit smaller, stricter cases. Entries should expire with the window, so memory tracks active callers.

### Failure modes and mitigations

- **Store down.** Choose per endpoint, in advance. Fail-open allows traffic without the limit: availability survives, protection does not. Fail-closed rejects traffic: protection survives, and a store outage becomes your outage. A middle path is a generous local emergency cap, so traffic flows but a flood is still blunted.
- **Store slow.** Worse than down if every request waits. Give the check a short timeout budget, for example a few milliseconds, then apply the fail-open or fail-closed policy. Without a timeout, the limiter adds its worst latency to every request.
- **Failover loses counts.** Asynchronous replication can drop recent increments, briefly refilling budgets. Accept it for quotas; for strict security limits, keep the limit low enough that a refill is tolerable, and alert on failovers.
- **Wrong key.** Limiting by IP alone punishes everyone behind one NAT or office network and misses a caller who rotates IPs. Prefer API key or user ID, with IP as an additional coarse layer for unauthenticated traffic.
- **Retry storm.** A `429` without `Retry-After`, or clients retrying in lockstep, turns rejection into extra load. Send `Retry-After`, and expect well-behaved clients to add jitter.

Login/OTP endpoints fail closed: unlimited attempts are the attack itself. Public reads fail open with a local cap: blocking every reader trades a small leak for a full outage. The endpoint's abuse cost versus downtime cost decides.

## Example

:::diagram
title: Shared counter holds the cap at 10
caption: Four gateway nodes ask one shared counter keyed by caller. A caller rotating nodes meets the same count and is rejected after 10.
lane: caller | gateway nodes | shared counter | backend
:::

This program sends 44 requests round-robin across 4 nodes with a limit of 10, first with private counters, then with one shared counter. Guess both allowed counts before reading the output.

```java LocalVsShared.java run
import java.util.Arrays;

// Private counters leak by node count; one shared counter holds the cap.
public class LocalVsShared {
    public static void main(String[] args) {
        int limit = 10;
        int nodes = 4;
        int requests = 44;

        int[] local = new int[nodes];
        int localAllowed = 0;
        for (int i = 0; i < requests; i++) {
            int node = i % nodes; // round-robin caller
            if (local[node] < limit) {
                local[node]++;
                localAllowed++;
            }
        }
        System.out.println("local per-node counts: " + Arrays.toString(local));
        System.out.println("local allowed: " + localAllowed
                + ", rejected: " + (requests - localAllowed));

        int shared = 0;
        int sharedAllowed = 0;
        for (int i = 0; i < requests; i++) {
            if (shared < limit) {
                shared++;
                sharedAllowed++;
            }
        }
        System.out.println("shared count: " + shared);
        System.out.println("shared allowed: " + sharedAllowed
                + ", rejected: " + (requests - sharedAllowed));
    }
}
```

**Expected output**

```output
local per-node counts: [10, 10, 10, 10]
local allowed: 40, rejected: 4
shared count: 10
shared allowed: 10, rejected: 34
```

The second program replays the race step by step. The count starts at 9, the limit is 10, and two requests arrive together. First they read and write separately; then check-and-increment runs as one atomic step, the way a Lua script executes.

```java RaceDemo.java run
// Read-decide-write leaks; atomic check-and-increment does not.
public class RaceDemo {
    public static void main(String[] args) {
        int limit = 10;

        // Non-atomic: both requests read before either writes.
        int count = 9;
        int allowed = 9; // requests already allowed in this window
        int readByA = count;
        int readByB = count;
        if (readByA < limit) { allowed++; count = readByA + 1; }
        if (readByB < limit) { allowed++; count = readByB + 1; }
        System.out.println("non-atomic allowed: " + allowed + ", stored count: " + count);

        // Atomic: check and increment cannot be split by another request.
        count = 9;
        allowed = 9;
        for (String who : new String[] {"A", "B"}) {
            if (count < limit) {
                count++;
                allowed++;
                System.out.println(who + " allow, count " + count);
            } else {
                System.out.println(who + " reject 429, count " + count);
            }
        }
        System.out.println("atomic allowed: " + allowed + ", stored count: " + count);
    }
}
```

**Expected output**

```output
non-atomic allowed: 11, stored count: 10
A allow, count 10
B reject 429, count 10
atomic allowed: 10, stored count: 10
```

## Dry run

In the first program, requests 1 to 40 fill each node's private counter to 10 in turn, so 40 are allowed and only the last 4 are rejected. With the shared counter, the first 10 requests raise the one count to 10; requests 11 to 44 all see the same full budget and are rejected, so 10 allowed and 34 rejected. The caller did nothing clever; the placement of the counter decided the result.

In the race program, both requests read 9, both pass the check `9 < 10`, and both write 10. Allowed requests reach 11 while the stored count claims 10. In the atomic version, A increments to 10 and is allowed; B then sees 10, fails the check, and is rejected. Allowed stays 10 and the stored count matches reality.

## Common mistakes

- Moving the limiter to the gateway but keeping private counters on each gateway replica: the 4 x 10 leak moves to the edge unchanged.
- Read-decide-write in separate store commands, which leaks under concurrency and hides the leak in the stored count.
- `INCR` then `EXPIRE` as two commands, leaving a counter with no expiry if the process dies between them.
- Using each gateway's own clock, or worse the client's timestamp, for refill and window math.
- One global fail-open or fail-closed setting for every endpoint, instead of deciding by abuse cost per route.
- No timeout on the store check, so a slow store slows every request instead of triggering the failure policy.
- Limiting by IP only, which blocks a whole office behind NAT while a rotating caller walks through.

## Summary

- **Placement is the design.** Private counters multiply the cap by node count (4 x 10 = 40); one shared counter keyed by caller holds it at 10.
- **Check-and-increment must be atomic.** A Lua script, including expiry, prevents the read-decide-write race; failover can still lose recent increments, so exactness has limits.
- **One clock.** Take time from the store inside the script; gateway clock skew of 10 seconds at 10 tokens/s is a 100-token disagreement.
- **Hot keys need a plan.** Lease allowances, split sub-counters with approximate sums, or a dedicated path for the heavy tenant.
- **Failure policy is per endpoint.** Fail closed where abuse is the attack, fail open with a local cap where downtime costs more, and always bound the check with a timeout.

Next, the edge-and-gateway chapter covers the tier where this limiter usually sits.

## Practice

1. Six gateway replicas each keep a private cap of 15 requests per minute. A caller rotates evenly across all six. How many requests can the caller make in a minute, and what single change holds the caller to 15?

:::answer
`6 x 15 = 90` requests, because each replica counts only what it sees. Hold the caller to 15 by counting in one shared store keyed by caller, with atomic check-and-increment, so every replica sees the same budget.
:::

2. A limiter tracks 2 million active callers. A counter entry costs about 120 bytes; a sliding-window log entry costs about 1,000 bytes. Estimate memory for both, and say which you would ship for a public API quota.

:::answer
Counter: `2,000,000 x 120 = 240 MB`. Log: `2,000,000 x 1,000 = 2 GB`. Ship the counter (or token bucket) for a public quota: it stores two numbers per caller, and the log's extra precision rarely justifies roughly eight times the memory. Keep logs for small, strict limits.
:::

3. The counter store starts timing out. Your routes are `POST /login`, `POST /otp/verify`, and `GET /products`. State the failure policy for each and why, including what protects the system while the store is down.

:::answer
Fail closed on login and OTP: unlimited attempts are credential stuffing and OTP guessing, so reject with a clear error rather than allow. Fail open on product reads with a generous local emergency cap per node: readers keep working, and the local cap still blunts a flood. All three need a short timeout on the store check so requests do not queue behind a slow store.
:::

## Interview Q&A

:::qa
Why does a local in-memory rate limiter fail at scale?
---
Say: "Each node counts only the requests it sees, so the effective cap is the local cap times the node count: 4 nodes at 10 allow 40. I count in one shared store keyed by caller, so every node enforces the same budget."
:::

:::qa
How do you stop concurrent requests from racing past the limit?
---
Say: "Check-and-increment must be one atomic step. In Redis I run it as a Lua script that also sets expiry, so no request reads a half-updated count. I also admit the limit: asynchronous replication can lose recent increments on failover, briefly refilling the budget."
:::

:::qa
How do you handle clock skew between gateway nodes?
---
Say: "I never trust gateway or client clocks for refill math. The script reads the store's own time, so all decisions share one timeline. Ten seconds of skew at ten tokens per second would otherwise be a hundred-token disagreement."
:::

:::qa
One tenant is 20% of traffic. What breaks, and what do you do?
---
Say: "That tenant's counter is a hot key on one shard, absorbing 10,000 operations a second at 50,000 total while other shards idle. I lease allowances to gateways first; if that is not enough, I split the counter into sub-counters and accept an approximate sum."
:::

:::qa
The rate-limit store is down. Fail open or fail closed?
---
Say: "It depends on the endpoint. Login and OTP fail closed because unlimited attempts are the attack. Public reads fail open behind a local emergency cap, because blocking everyone costs more than a temporary leak. Either way the store check gets a short timeout."
:::

## Problems

Official docs behind this chapter:

1. [Redis rate limiting pattern](https://redis.io/glossary/rate-limiting/)
2. [Redis Lua scripting](https://redis.io/docs/latest/develop/interact/programmability/eval-intro/)
3. [AWS API Gateway throttling](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html)
4. [HTTP 429 Too Many Requests (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429)
5. [HTTP Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
6. [Redis sorted sets](https://redis.io/docs/latest/develop/data-types/sorted-sets/)

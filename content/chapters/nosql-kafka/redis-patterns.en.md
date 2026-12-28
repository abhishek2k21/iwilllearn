---
title: "Cache, lock, and rate"
slug: redis-patterns
section: nosql-kafka
description: "The first GET is a miss, then SET EX fills the cache. NX PX is a lock. INCR and EXPIRE are a rate limit."
tags: ["redis", "cache", "lock", "rate-limit"]
code: none
template: concept
interview:
  prompt: "One Redis must cache product fees, lock a seat booking, and rate-limit an API at 100 requests a minute. In 90 seconds: exact commands and failure modes for each?"
  junior: "I will GET and SET for cache, SET a lock key and delete it after booking, and count requests in the app. Redis is single threaded, so race conditions will not happen."
  senior: "Cache-aside: GET, on miss read the database then SET with EX, and DEL the key when the fee changes or users see the old fee until expiry; the database stays source of truth. Lock is SET key token NX PX 5000, so only one winner, it self-expires after a crash, and I delete only if the value is still my token, via a script, never blind DEL of someone else lock. Rate limit is INCR rate:user:7 with EXPIRE 60 set on first call, rejecting past 100, knowing fixed windows allow up to 200 across a boundary."
---

## Why it matters

Card fees live in the database, and hitting that row on every request quickly overloads it—so a cache holds a copy after the first miss. When two requests update the same card concurrently, one write can overwrite the other unless a distributed lock lets only one proceed at a time. And when login requests spike to a hundred per second, a rate limit caps the burst. Interviewers ask about cache misses, `NX`, and rate windows, and in production these three patterns sit right beside session storage.

## Definition

Start with an analogy: a rate-list hangs at the shop counter so every customer need not walk to the warehouse, one key opens the lock so two people do not enter together, and a guard at the gate counts people in. The cache is the rate-list, the lock is the key, and the rate limit is the gate guard.

*Cache-aside* reads the cache first, queries the database on a miss, and populates the cache for subsequent reads. A *lock* is a key set only when it does not already exist, ensuring mutual exclusion across processes. A *rate limit* caps how many requests are allowed within a time window.

For example, `GET card:1` returns `nil`, the database returns `Meera` and `40`, `SET card:1 Meera|40 EX 30` caches the entry, and the second `GET` serves that cached copy.

## How it works

### Miss, then a copy

The first `GET card:1` returns `nil` (a cache miss), so you read the row from the database and store it with `SET card:1 Meera|40 EX 30`. Setting `EX 30` gives the cached copy a 30-second TTL so the next `GET` skips the database, and once those 30 seconds pass, the key expires so stale fees never linger indefinitely.

Remember that the database is the source of truth, not the cache. Whenever the fee changes, either `DEL` the key or keep `EX` short; otherwise, users continue seeing the old fee.

### A lock with NX and PX

Running `SET lock:card:1 token NX PX 5000` succeeds with `OK` only if the key does not already exist (`NX`) and sets a 5000-millisecond expiry (`PX 5000`). A competing request running the same command gets `nil`, meaning the lock is busy. Once the first request finishes, it calls `DEL lock:card:1`—only after verifying its own token—and if it crashes, the `PX` timeout releases the lock automatically so it never stays stuck forever.

Because this lives in a shared Redis key, multiple app instances coordinate through it, whereas a local in-memory variable is invisible across processes.

### A rate window

`INCR rate:user:7` increments the request counter, and on the first call `EXPIRE rate:user:7 60` starts a 60-second window. Once the counter exceeds `2`, further requests are rejected until the key expires after 60 seconds and a fresh window begins. This is a fixed window (unlike a sliding window, it can allow bursts across a minute boundary), which is plenty to start with.

From Java, Jedis sends these exact same commands—`setex` combines `SET` and `EX`, and `get` runs `GET` against the same Redis server.

| | Cache-aside | Lock | Rate limit |
| --- | --- | --- | --- |
| What it is | A copy, database is the source | One writer | A cap in a window |
| Syntax | `GET` then `SET EX` | `SET NX PX` | `INCR` and `EXPIRE` |
| When to use | A daily read | Writing one card | Login or a public API |
| Speed or memory | The second read is cheap | One key | One counter |
| Common pitfall | Leaving an old fee | Forgetting the token check | EXPIRE on every INCR |

Which one should you pick? Use cache-aside for frequent reads, a lock for coordinating a single writer, and a rate limit for capping request bursts.

All three patterns can share one Redis instance under distinct key prefixes—`card:1` for cache, `lock:card:1` for the lock, and `rate:user:7` for the counter—without colliding. Storing `Meera|40` as a string works when you always read the whole value, whereas updating individual profile fields calls for a hash (covered in the previous chapter). Always use a unique token rather than `1` as the lock value so you only delete your own lock, and scope rate-limit keys per user rather than globally so one noisy client cannot lock out everyone else.

::::diagram
title: The cache-aside flow
caption: The first GET card:1 returns nil, so the app reads Meera and 40 from the database and fills the copy with SET EX 30. The second GET returns that copy without touching the database.
lane: app | GET card:1 | nil, miss
lane: app | database row Meera 40 | SET card:1 EX 30
lane: app | GET card:1 | Meera|40, hit
:::

### Failure modes and mitigations

Cache stampede: a popular key expires and in the same second 1,000 requests see a miss and crash into the database. Three mitigations: add random jitter to expiries so keys do not all die together, give one request a lock to refill while others serve the stale copy or wait briefly, or refresh the copy before it expires. The opposite failure is cache penetration: requests for something that does not exist reach the database every time; cache the "not found" answer too, with a short TTL. In an avalanche many keys expire at once — jitter is the same cure.

Do the rate-limit math too: with a fixed window of 100 per minute, someone can send 100 at 0:59 and 100 more at 1:00 — 200 in 2 seconds, double the limit. Whether that is acceptable is a product decision; for a strict limit, consider a sliding window. One hidden failure: the app crashes after `INCR` and `EXPIRE` never runs, so the rate key lives forever and the user stays blocked. Run both atomically in one Lua script.

Be honest about locks. `SET NX PX` on one Redis is fine for ordinary work, but multi-node locks like Redlock have a long debate behind them: clock differences, a long process pause such as a GC pause, and network partitions can make a lock lie — the lock expired, a second holder entered, and the first wakes up still writing. The mitigation is a fencing token: hand out a rising number with each lock and have the database reject writes carrying an old number. For money-like work, never treat the lock as the only truth; keep a database constraint or transaction as well.

## Example

Guess first: is the first GET nil or a value?

```sh
GET card:1
SET card:1 Meera|40 EX 30
GET card:1
SET lock:card:1 token NX PX 5000
SET lock:card:1 other NX PX 5000
INCR rate:user:7
EXPIRE rate:user:7 60
INCR rate:user:7
```

Sample:

```output
(nil)
OK
Meera|40
OK
(nil)
(integer) 1
(integer) 1
(integer) 2
```

The first GET is nil, a miss. SET fills the copy. The second GET is Meera|40, a hit. The first lock is OK. The second is nil, busy. The rate is 1, then 2.

The Java client makes the same two calls.

```xml
<dependency>
  <groupId>redis.clients</groupId>
  <artifactId>jedis</artifactId>
  <version>5.1.0</version>
</dependency>
```

```java
import redis.clients.jedis.Jedis;

try (Jedis jedis = new Jedis("localhost", 6379)) {
    jedis.setex("card:1", 30, "Meera|40");
    String value = jedis.get("card:1");
}
```

The 30 in `setex` is the same `EX 30`. `get` is the second read.

Try it yourself. The fee in the database is now 50, and the cache still holds `Meera|40`. What does the screen show, and what is the fix?

:::answer
The screen shows 40, because GET reads the cache and does not touch the database. The fix is DEL card:1, or a short EX so the copy dies soon. The next GET is a miss and the new fee 50 lands in the cache.
:::

## Common mistakes

- Treating the cache as the source and skipping `DEL` after a database update.
- Setting `EXPIRE` on every `INCR`, so the window never ends.
- Forgetting `NX` on the lock, so the second request also gets OK.
- Calling `DEL` without checking the token, so you remove someone else's lock.
- Calling a local `HashMap` a lock. The other process does not see it.

## Summary

- **Miss.** The first `GET card:1` is nil. The database returns Meera and 40.
- **Hit.** After `SET ... EX 30`, the second GET returns that copy.
- **Lock.** `SET key token NX PX 5000` returns OK only for the first request.
- **Rate.** `INCR` is the count. `EXPIRE` is a 60 second window.
- **Client.** Jedis `setex` and `get` are the commands the CLI runs.

The next chapter is A topic is a log, where a read does not delete the message and the offset starts at 0.

## Practice

1. The moment a product page's cache key expired, 500 requests hit the database together. Name this failure and give two mitigations.

:::answer
Cache stampede. Mitigations: add random jitter to expiries so keys die at different times, and let one request hold a lock and refill from the database while others serve the stale copy or wait briefly. Refreshing before expiry is a third mitigation.
:::

2. The rate limit is 60 per minute in a fixed window. What is the most requests a user can send in 2 seconds, and how?

:::answer
120. Sixty in the last second of one window, then sixty more in the first second of the next. A fixed window allows a double burst at the edge. For a strict limit, use a sliding window.
:::

## Interview Q&A

:::qa
What is the order of cache-aside?
---
GET first. On nil, read the database, then SET with EX. The second GET returns the copy and does not touch the database. The database stays the source. When the fee changes, DEL the key, or the screen shows the old fee until EX ends.
:::

:::qa
What do NX and PX mean?
---
NX sets the key only when it is absent. The second request hears nil. PX is the life in milliseconds. 5000 means five seconds. After a crash the lock opens by itself. DEL only when the value is still your token.
:::

:::qa
How does a fixed-window rate limit work?
---
INCR rate:user:7 grows the count. The first call sets EXPIRE 60. When the count passes the cap, the request stops. After 60 seconds the key dies. Across the boundary of two windows you can allow twice as much. A sliding window is not in this chapter.
:::

:::qa
How are Jedis and redis-cli related?
---
They talk to the same server. setex("card:1", 30, "Meera|40") is SET card:1 Meera|40 EX 30. get is GET. Learn the command in the CLI, then write that same command in the client.
:::

**Say it like this:** "Cache-aside is GET first, database on miss, then SET with expiry; I guard against stampede with jitter and a single refill lock, and I never treat a distributed lock as the only truth — I add a fencing token and a database constraint, because pauses and clock drift can make a lock lie."

---
title: "Cache patterns"
slug: cache-patterns
section: system-design
description: "Choosing cache-aside, read-through, write-through, write-behind, or write-around, and surviving stampede, penetration, avalanche, and hot keys."
tags: ["cache","patterns","stampede"]
code: java
interview:
  prompt: "Product reads are 20,000 per second and the database is melting whenever a popular key expires. In 90 seconds: which cache pattern do you pick, and how do you survive expiry?"
  junior: "I will put Redis in front with cache-aside and a TTL. On update we delete the key, and when it expires the next request will refill it from the database."
  senior: "Cache-aside with delete-on-write and TTL as backstop, because reads are heavy and a cache outage then only slows reads. At 20,000 reads per second, a hit-ratio slip from 96% to 92% doubles database load from 800 to 1,600 QPS, so expiry needs single-flight: 2,000 requests for one expired key become 1 leader query and 1,999 shared results. Add TTL jitter, say 300 seconds plus 0-60, so 12,000 keys do not avalanche in one second, and split hot keys into suffixed copies."
---

## Why it matters

A shopkeeper keeps fast-selling items on the front counter and everything else in the back godown. The counter is quick but small, and its stock can differ from the godown register for a while. A cache pattern is the rule for who fills that counter, who updates it, and when the register is written.

The caching chapter introduced the counter itself. This chapter is about choosing the rule, because the wrong rule loses writes, serves stale prices, or lets one expired key flood the database. The interviewer wants the pattern name, its trade-off, and its failure plan. Where you'll see this in a real job: product prices, view counts, and session lookups.

## Definition

A cache pattern defines who talks to the cache on a read and a write, and when the database — the source of truth — is updated.

Tiny example: a price read misses, so the app loads it from the database and fills the cache; that is cache-aside. If instead the write itself updates cache and database together, that is write-through. Same cache, different rule, different risks.

### Five patterns, one table

Read the table by column. No pattern is best in general; each trades freshness, write speed, and durability differently.

| Row | Cache-aside | Read-through | Write-through | Write-behind (write-back) | Write-around |
| --- | --- | --- | --- | --- | --- |
| How it works | App checks cache; on a miss it reads the database and fills the cache. On write it updates the database, then deletes the key. | App asks only the cache; on a miss the cache library loads from the database and stores it. | App writes to the cache; the cache writes the database synchronously, before replying. | App writes the cache and replies at once; the cache writes the database later, in the background. | App writes only the database and does not fill the cache; the next read misses and fills it. |
| When to use | Read-heavy data that changes sometimes. The common default. | Same reads, when loading logic should live in one library, not every app. | Data read soon after writing, where the next read must be fresh. | Very write-heavy data where write latency matters more than instant durability. | Write-heavy data rarely read back, so the cache is not polluted. |
| Consistency risk | Small stale window: a race can refill an old value after a delete. TTL bounds it. | Same stale window; the loader hides it, not removes it. | Low, but a crash between the two writes can split cache and database. | Highest: the database lags, so its other readers see old data until the flush. | A copy already cached stays stale until TTL unless the writer also deletes it. |
| Failure behaviour | Cache down: reads fall through to the database; correct, but slow. | Loader or cache down: reads fail or fall through, per library. | One of the two writes failing leaves cache and database disagreeing until TTL or a delete fixes it. | Cache crash before the flush loses acknowledged writes. That is the price of the speed. | Cache down barely affects writes; reads simply miss more. |

Which one should you pick? Start with cache-aside: the app controls what is cached and for how long, cache failure only slows reads, and no acknowledged write can be lost by the cache. Move to write-through only when read-after-write freshness is worth slower writes, and to write-behind only when losing the last few writes is acceptable, such as a view counter — never a payment or a seat booking.

### Four failures and their mitigations

A stampede (thundering herd) is one hot key expiring while many concurrent requests miss together and all query the database. Mitigation: single-flight, where one leader loads and the others wait and share its result; probabilistic early refresh before expiry; or serving the stale value briefly while one request refreshes it.

Cache penetration is requests asking for keys that do not exist, so every request misses and reaches the database; a bug or an attacker can generate endless such keys. Mitigation: negative caching — store the null result for a short TTL so repeat asks hit instead of querying. Short, because the key may be created later, and a long negative entry would keep answering "not found" for a real key. A bloom filter in front also works (you will learn this in the bloom-filters chapter).

A cache avalanche is many keys expiring at once, or a cache node dying, so a flood of misses lands on the database. Mitigation: TTL jitter, so keys loaded together do not expire together — for example a base TTL of 300 seconds plus a random 0 to 60. Also keep a replica for node death and stagger warm-up after a restart, so the database is not hit by every key at once.

A hot key receives a huge share of traffic, so the one cache node holding it bottlenecks while the rest of the cluster idles. Mitigation: split it into suffixed copies (`menu:1` to `menu:8`) spread across nodes so reads fan out, accepting that writes must update or delete every copy; or keep a local in-process copy with a short TTL so staleness stays bounded.

### The consistency window, honestly

No pattern here gives perfect consistency for free. Delete-after-write still leaves a small race: a reader misses, reads the old value, and stores it back after the writer updated the database and deleted the key. That stale copy then lives until its TTL expires. Write-behind widens the window on purpose: until the background flush lands, the database itself is behind. Short TTLs, a delayed second delete, or write-through shrink the window; none of them makes it zero while a cache copy exists. If a value must never be stale — a balance check before payment — do not serve it from cache at all.

## Example

### Estimation: misses, stampede, avalanche

Suppose a service reads 20,000 times per second at a 96% hit ratio. Misses are 4% of 20,000, so 800 queries per second reach the database. If the hit ratio slips to 92%, misses double to 1,600 QPS, even though the hit ratio moved only four points.

For a stampede, suppose 2,000 requests for one key arrive in the second it expires. Without coordination, up to 2,000 database queries run for one value. With single-flight, 1 leader queries and 1,999 requests share its result.

For an avalanche, suppose 12,000 keys were loaded together with the same 300-second TTL, so all 12,000 expire in the same second. With jitter spreading expiry over a 60-second window, the average refill rate is 12,000 ÷ 60 = 200 keys per second instead of one 12,000-key spike. Jitter spreads the load; it does not reduce the total refills.

### Patterns in code

This program models the write patterns with two maps: one is the database, one is the cache, and a queue holds write-behind flushes. It runs in sequence, so it shows the order of writes, not real concurrency. Guess first: after the crash line, what does the database hold for `views`?

```java WritePatternsDemo.java run
import java.util.HashMap;
import java.util.Map;

// Write patterns: who writes the database, and when.
public class WritePatternsDemo {
    static Map<String, Integer> db = new HashMap<>();
    static Map<String, Integer> cache = new HashMap<>();
    static Map<String, Integer> pending = new HashMap<>(); // write-behind queue

    public static void main(String[] args) {
        // Write-through: cache and database together, before replying.
        cache.put("price", 499);
        db.put("price", 499);
        System.out.println("write-through price: cache=" + cache.get("price")
                + " db=" + db.get("price"));

        // Write-around: database only; the cache is not polluted.
        db.put("invoice", 77);
        System.out.println("write-around invoice: cache=" + cache.get("invoice")
                + " db=" + db.get("invoice"));

        // Cache-aside read: miss fills the cache, next read hits.
        System.out.println("read invoice (miss) -> " + db.get("invoice"));
        cache.put("invoice", db.get("invoice"));
        System.out.println("read invoice (hit) -> " + cache.get("invoice"));

        // Write-behind: reply now, flush later. A crash loses it.
        cache.put("views", 1000);
        pending.put("views", 1000);
        System.out.println("write-behind views: cache=" + cache.get("views")
                + " db=" + db.get("views") + " pending=" + pending.size());
        cache.clear(); // crash before the flush runs
        pending.clear();
        System.out.println("after crash: views in db=" + db.get("views"));

        // Write-behind that survives: the flush reaches the database.
        cache.put("views", 1001);
        pending.put("views", 1001);
        db.putAll(pending); // background flush
        pending.clear();
        System.out.println("after flush: views in db=" + db.get("views"));
    }
}
```

**Expected output**

```output
write-through price: cache=499 db=499
write-around invoice: cache=null db=77
read invoice (miss) -> 77
read invoice (hit) -> 77
write-behind views: cache=1000 db=null pending=1
after crash: views in db=null
after flush: views in db=1001
```

The second program shows three guards: single-flight for a stampede, negative caching for penetration, and TTL jitter plus key splitting for avalanche and hot keys. The burst runs in sequence; a real system uses a per-key lock or future so the waiters truly wait. Guess how many database queries run in total.

```java StampedeGuardDemo.java run
import java.util.HashMap;
import java.util.Map;

// Guards: single-flight, negative caching, jitter, hot-key split.
public class StampedeGuardDemo {
    static Map<String, Integer> db = new HashMap<>(Map.of("menu", 40));
    static Map<String, Integer> cache = new HashMap<>();
    static int dbQueries = 0;

    static Integer load(String key) {
        dbQueries++;
        Integer value = db.get(key);
        cache.put(key, value); // null marker = negative cache entry
        return value;
    }

    public static void main(String[] args) {
        // Stampede: 5 requests, one expired key, one leader loads.
        Integer shared = load("menu");
        System.out.println("leader loaded menu=" + shared);
        for (int i = 0; i < 4; i++) {
            System.out.println("waiter shared menu=" + shared);
        }

        // Penetration: a missing key is asked twice, queried once.
        System.out.println("get ghost -> " + load("ghost"));
        System.out.println("get ghost (negative hit) -> " + cache.get("ghost"));

        // Avalanche guard: jitter spreads expiry over 60 seconds.
        for (int i = 0; i < 5; i++) {
            int ttl = 300 + (i * 13) % 61; // deterministic stand-in for random
            System.out.println("key" + i + " ttl=" + ttl + "s");
        }

        // Hot key: 800 reads split over 8 copies, 100 reads each.
        int[] copies = new int[8];
        for (int i = 0; i < 800; i++) {
            copies[i % 8]++;
        }
        System.out.println("hot key copies: " + copies[0] + " reads each, "
                + copies.length + " copies");
        System.out.println("db queries: " + dbQueries);
    }
}
```

**Expected output**

```output
leader loaded menu=40
waiter shared menu=40
waiter shared menu=40
waiter shared menu=40
waiter shared menu=40
get ghost -> null
get ghost (negative hit) -> null
key0 ttl=300s
key1 ttl=313s
key2 ttl=326s
key3 ttl=339s
key4 ttl=352s
hot key copies: 100 reads each, 8 copies
db queries: 2
```

## Dry run

In the first program, write-through puts 499 in both maps before replying, so cache and database agree. Write-around puts the invoice only in the database, so the cache prints null; the cache-aside read then misses, loads 77, fills the cache, and the next read hits. Write-behind puts views=1000 in the cache and the pending queue while the database still prints null, and the simulated crash clears both, so that acknowledged write is lost. The second write-behind value, 1001, survives because the flush copies the pending queue into the database before any crash.

In the second program, the leader runs the only menu query and four waiters share 40, so five requests cost one query. The missing `ghost` key queries once and stores a null marker, so the second ask is a negative hit with no query. Jitter gives the five keys TTLs of 300, 313, 326, 339, and 352 seconds, so they no longer expire together. The 800 hot-key reads round-robin over 8 copies, 100 reads each. Total database queries: 2.

## Common mistakes

- Choosing write-behind for money or bookings: a crash before the flush loses acknowledged writes.
- Caching null results with a long TTL: a key created later keeps answering "not found" until the negative entry expires.
- Giving every key the exact same TTL: keys loaded together expire together and avalanche.
- Splitting a hot key into copies but updating only one copy on write: readers of the other copies see stale values.
- Believing delete-after-write is perfectly consistent: the refill race leaves a stale window that only the TTL bounds.
- Using write-around and assuming a cached copy updates itself: if the key was already cached, it stays stale until TTL or a delete.

## Summary

- **Pattern = who writes what, when.** Cache-aside and read-through fill on a miss; write-through writes both places synchronously; write-behind defers the database write; write-around skips the cache.
- **Default to cache-aside.** Cache failure only slows reads, and no acknowledged write can be lost by the cache; other patterns must earn their place.
- **Miss math is sharp.** At 20,000 reads per second, a 96% hit ratio means 800 database QPS, and slipping to 92% doubles it to 1,600 QPS.
- **Named failures, named guards.** Single-flight (stampede), short-TTL negative caching (penetration), TTL jitter (avalanche), and key splitting or a local copy (hot key).
- **Consistency is a window, not a promise.** Every pattern leaves some stale window; TTL bounds it, and data that must never be stale should not be cached.

Next, the object-storage chapter moves from copies in memory to files and blobs in durable storage.

## Practice

1. A service reads 15,000 times per second with a 94% hit ratio. How many queries per second reach the database, and what happens if the hit ratio falls to 88%?

:::answer
Misses are 6% of 15,000, so 900 QPS reach the database. At 88% hits, misses are 12% of 15,000, so 1,800 QPS reach the database — the load doubles.
:::

2. 9,000 keys were loaded together. With one shared TTL they expire in the same second; with jitter spreading expiry over 45 seconds, what is the average refill rate?

:::answer
Without jitter, up to 9,000 refills land in one second. With jitter over 45 seconds, the average is 9,000 ÷ 45 = 200 refills per second. The total refills are unchanged; only the spike is spread out.
:::

3. A hot key gets 4,800 reads per second on one cache node. You split it into 12 suffixed copies with reads spread evenly. How many reads per second does each copy get, and what must a write do?

:::answer
Each copy gets 4,800 ÷ 12 = 400 reads per second. A write must update or delete all 12 copies; updating only one leaves the other 11 serving the stale value.
:::

4. Your team proposes write-behind for seat bookings to make checkout faster. Give the failure that rejects it, and name a safer pattern.

:::answer
If the cache crashes before the background flush, acknowledged bookings are lost even though users were told they succeeded. Use write-through, or cache-aside with the database written first, so a confirmed booking is durable before replying.
:::

## Interview Q&A

:::qa
Cache-aside or read-through: what actually differs?
---
Say: "In cache-aside the app checks the cache, loads on a miss, and fills it. In read-through the app asks only the cache and the library loads on a miss. The stale window is the same; only who owns the loading code changes."
:::

:::qa
When is write-behind acceptable, and when is it not?
---
Say: "Write-behind replies before the database is written, so it is fast but a crash before the flush loses acknowledged writes. I use it only where losing the last few writes is fine, like view counts. Payments and bookings need the database written before replying."
:::

:::qa
How do you stop a stampede, penetration, and an avalanche?
---
Say: "Single-flight stops a stampede: one leader loads, the rest share. Short-TTL negative caching stops penetration from missing keys. TTL jitter stops an avalanche by spreading expiry instead of letting every key expire together."
:::

:::qa
Is delete-after-write fully consistent?
---
Say: "No. A reader can miss, read the old value, and refill the cache after the writer updated the database and deleted the key. That stale copy lives until its TTL expires. Short TTLs or a delayed second delete shrink the window, not remove it."
:::

:::qa
How do you handle one hot key?
---
Say: "I split it into suffixed copies spread across nodes so reads fan out, and writes update or delete every copy. Or I keep a local in-process copy with a short TTL. Either way I bound the staleness the split introduces."
:::

## Problems

Official docs behind this course:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
3. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

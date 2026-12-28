---
title: "Caching"
slug: caching
section: system-design
description: "Cache-aside and the other cache patterns, TTL and eviction, stampede, penetration and avalanche protection, with hit-ratio and memory math."
tags: ["cache","ttl","invalidation"]
code: java
interview:
  prompt: "Your product page reads are hammering the database. In 90 seconds: where do you put a cache, which pattern, and how do you stop stale prices and a stampede when a hot key expires?"
  junior: "We will add Redis cache so reads become fast. We set TTL of some minutes and delete cache on update. If many requests come together, database might get load but cache will fill again quickly."
  senior: "Cache-aside in Redis for product reads, delete-on-write with a short TTL as backstop, so staleness is bounded. For hot keys I add TTL jitter plus single-flight request coalescing, so expiry causes one database load, not a stampede; I would watch hit ratio and origin QPS to prove it worked."
---

## Why it matters

A desk notebook is fast to read but can be old; the far store room is slow but holds the real, current thing. A cache is that notebook, and the database stays the source of truth.

Without a cache, every read hits the database, so load and latency grow with traffic. With a careless cache, users keep seeing an old price after the database changed. The interviewer wants both sides: how a cache cuts load, and how you stop stale data. Where you'll see this in a real job: product pages, menus, and profiles.

## Definition

A cache is a small, fast, in-memory copy of results you already fetched or computed, kept so the next read does not touch the database.

A hit means the key was found fresh in memory; no database query runs. A miss means it was missing or expired, so the app reads the database and stores a copy. TTL (time-to-live) is how long that copy stays valid before it expires. Invalidation means deleting the copy early, usually right after a write, so nobody reads the old value.

Tiny example: the first read of `menu` misses and queries the database; the next hundred reads hit and query nothing.

### Five patterns, one table

Patterns differ in who talks to the cache and when the database is written. Read the table by column.

| Row | Cache-aside | Read-through | Write-through | Write-behind (write-back) | Write-around |
| --- | --- | --- | --- | --- | --- |
| How it works | App checks cache; on a miss it reads the database and fills the cache. On write it updates the database, then deletes the key. | App asks only the cache; on a miss the cache library loads from the database and stores it. | App writes to the cache; the cache writes the database synchronously, before replying. | App writes cache and replies at once; the cache writes the database later, in the background. | App writes only the database; the next read misses and fills the cache. |
| When to use | Read-heavy data that changes sometimes. The common default. | Same reads, when loading logic should live in one library, not every app. | Data that must be fresh on the next read and is read soon after writing. | Very write-heavy data where write latency beats instant durability. | Write-heavy data rarely read back. |
| Consistency risk | Small stale window: a race can refill an old value after a delete (below). TTL bounds it. | Same stale window; the loader hides it, not removes it. | Low, but a crash between the two writes can split cache and database. | Highest: the database lags, so its other readers see old data. | An already-cached copy stays stale until TTL unless deleted; an uncached key's first read is a slow miss. |
| Failure behaviour | Cache down: reads fall through to the database; correct, but slow. | Loader or cache down: reads fail or fall through, per library. | One write failing leaves cache and database disagreeing until TTL or a delete fixes it. | Cache crash before the background write loses acknowledged writes: the price of the speed. | Cache down barely affects writes; reads miss more. |

Which one should you pick? Start with cache-aside: the app controls what is cached and for how long, cache failure only slows reads, and no acknowledged write can be lost by the cache.

### TTL, eviction, and invalidation

TTL is a clock-based expiry: an entry stored with a 60-second TTL is treated as missing after 60 seconds. A longer TTL raises the hit ratio and cuts database load, but widens the window in which stale data can be served. A shorter TTL does the opposite. There is no universally right TTL; it depends on how old the data may be.

Memory is bounded, so when the cache is full something must leave; that choice is the eviction policy. LRU (least recently used) evicts the entry untouched for longest, suiting data whose popularity shifts. LFU (least frequently used) evicts the least-read entry, suiting a stable hot set but possibly keeping yesterday's hot key too long. FIFO evicts the oldest inserted entry, simple but blind to popularity. Random drops any entry; cheap, and sometimes enough when entries are similar.

Invalidation (deleting the key right after a write) makes the next read fresh almost immediately, but every writer must remember to delete, and the delete can fail. TTL needs no writer cooperation and always fires eventually, but until it fires the old value can be served. Production usually uses both: delete on write for freshness, TTL as the safety net.

### Failure modes and their mitigations

A stampede (thundering herd) is one hot key expiring while many concurrent requests miss together and all query the database. Mitigation: single-flight, where one leader loads and the others wait and share its result; or probabilistic early refresh, where a request sometimes refreshes slightly before expiry so the entry rarely expires under load.

Cache penetration is requests asking for keys that do not exist, so every request misses and reaches the database; an attacker or bug can generate endless such keys. Mitigation: cache the null result for a short TTL so repeat asks hit instead of querying (short, because the key may be created later); and check a bloom filter first (you will learn this in the bloom-filters chapter).

A cache avalanche is many keys expiring at once, or a cache node dying, so a flood of misses lands on the database. Mitigation: jitter TTLs (60 seconds plus a random 0 to 10) so keys loaded together do not expire together; keep a replica for node death, and stagger warm-up after a restart.

A hot key receives a huge share of traffic, so its single cache node bottlenecks while the rest of the cluster idles. Mitigation: split it into suffixed copies (`menu:1` to `menu:8`) replicated across nodes so routing spreads reads, or keep it in a local in-process cache with a short TTL so staleness stays bounded.

Stale reads are caching's price: within the TTL, readers can get the pre-write value. Mitigation is a choice, not a fix: shorten the TTL, delete on write, or do not cache data that must never be stale, such as a balance check before payment.

Cache and database inconsistency is staleness's deeper version. Delete-after-write (update the database, then delete the key) is the standard order, but a small race window honestly remains: a reader can miss, read the old value, and store it back after the writer updated the database and deleted the key. That stale copy lives until its TTL expires. Short TTLs or a delayed second delete shrink the window; they do not make it zero.

## Example

### Estimation: hit ratio and memory

Suppose a service reads 10,000 times per second at a 95% hit ratio. Hits: 10,000 × 0.95 = 9,500 per second from memory. Misses: 10,000 × 0.05 = 500 per second reaching the database, a 20-times reduction. At 90%, misses double to 1,000 QPS: small drops near the top hurt a lot.

Memory sizing is the same multiplication: 200,000 entries at about 1 KB each (key, value, and overhead) need 200,000 × 1 KB = 200 MB. At 5 KB per entry it needs about 1 GB: value size, not count alone, decides fit.

### Cache-aside in code

This program is cache-aside in plain Java: the database is a map, the clock a simulated counter, and jitter uses a seeded random so output never changes. The five-request burst runs in sequence; a real system uses a per-key lock or future. Guess first: how many database queries in total?

```java CacheAsideDemo.java run
import java.util.HashMap;
import java.util.Map;
import java.util.Random;

// Cache-aside with single-flight: many misses, one database query.
public class CacheAsideDemo {
    static Map<String, Integer> db = new HashMap<>(Map.of("menu", 40));
    static Map<String, Integer> cache = new HashMap<>();
    static Map<String, Integer> expiresAt = new HashMap<>();
    static int now = 0; // simulated clock, in seconds
    static int dbQueries = 0;
    static Random jitter = new Random(42); // seeded: fixed output

    static Integer load(String key) {
        dbQueries++;
        Integer value = db.get(key);
        int ttl = value == null ? 10 : 60 + jitter.nextInt(11);
        cache.put(key, value); // a null marker stops repeat misses
        expiresAt.put(key, now + ttl);
        System.out.println("MISS " + key + " -> db query " + dbQueries + ", ttl " + ttl + "s");
        return value;
    }

    static Integer get(String key) {
        if (expiresAt.getOrDefault(key, -1) > now) {
            System.out.println("HIT " + key + " -> " + cache.get(key));
            return cache.get(key);
        }
        return load(key);
    }

    public static void main(String[] args) {
        get("menu");
        get("menu");
        db.put("menu", 50);
        cache.remove("menu"); // delete-after-write invalidation
        expiresAt.remove("menu");
        System.out.println("WRITE menu=50, key deleted");
        get("menu");
        now += 100; // the entry has expired
        Integer shared = load("menu"); // leader of the burst
        for (int i = 0; i < 4; i++) {
            System.out.println("WAIT menu -> shared " + shared);
        }
        get("pizza");
        get("pizza");
        System.out.println("db queries: " + dbQueries);
    }
}
```

**Expected output**

```output
MISS menu -> db query 1, ttl 67s
HIT menu -> 40
WRITE menu=50, key deleted
MISS menu -> db query 2, ttl 64s
MISS menu -> db query 3, ttl 68s
WAIT menu -> shared 50
WAIT menu -> shared 50
WAIT menu -> shared 50
WAIT menu -> shared 50
MISS pizza -> db query 4, ttl 10s
HIT pizza -> null
db queries: 4
```


The second program shows LRU eviction with room for three entries. Guess which key leaves each time.

```java LruDemo.java run
import java.util.LinkedHashMap;
import java.util.Map;

// LRU eviction: the least recently used entry leaves first.
public class LruDemo {
    public static void main(String[] args) {
        Map<String, Integer> cache = new LinkedHashMap<>(16, 0.75f, true) {
            protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) {
                return size() > 3; // capacity is three entries
            }
        };
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("c", 3);
        System.out.println("put a,b,c -> " + cache.keySet());
        System.out.println("get a -> " + cache.get("a"));
        cache.put("d", 4);
        System.out.println("put d -> " + cache.keySet());
        System.out.println("get c -> " + cache.get("c"));
        cache.put("e", 5);
        System.out.println("put e -> " + cache.keySet());
    }
}
```

**Expected output**

```output
put a,b,c -> [a, b, c]
get a -> 1
put d -> [c, a, d]
get c -> 3
put e -> [d, c, e]
```

## Dry run

The clock starts at 0 and the cache is empty, so the first `get("menu")` misses, runs database query 1, and stores 40 with a TTL of 60 + 7 = 67 seconds. The second `get("menu")` finds the entry fresh (expiry 67 is after now 0), so it hits and prints 40 with no query. The write then updates the database to 50 and deletes the key, so the next `get("menu")` must miss again: query 2 returns 50 and stores it with a TTL of 64 seconds. The clock then jumps 100 seconds, past the expiry at second 64, so the entry is stale. Five requests arrive together: the leader runs query 3 (50, TTL 68), and four waiters print the shared 50. Finally `pizza` does not exist in the database, so the first ask misses (query 4) and stores a null marker for 10 seconds; the second ask hits that marker and prints null. Total: 4 database queries for 10 requests, and no request ever saw the old price after the delete.

In the LRU program, `a`, `b`, and `c` fill the cache in that order. Reading `a` makes it the most recently used, so when `d` is added the evicted entry is `b`, the least recently used, leaving `[c, a, d]`. Reading `c` refreshes it, so adding `e` evicts `a` and leaves `[d, c, e]`. A read, not only a write, changes who survives.

## Common mistakes

- Long TTL with no invalidation: users see yesterday's price for hours.
- The exact same TTL on every key: keys loaded together expire together and avalanche.
- Per-user data under a shared key like `menu` instead of `user:12:menu`: one user's data leaks to another.
- Updating the cache before the database commits, or updating instead of deleting: a failed or reordered write can leave a value the database never committed.
- Treating the cache as storage: if losing it loses data, the design is wrong; eviction and restarts drop entries anytime.
- Caching everything, so hot entries are evicted for useless data.

## Summary

- **Cache-aside is the default.** Check the cache, fill on a miss, delete after a write; other patterns trade freshness, write speed, or durability against it.
- **Hit ratio decides database load.** At 10,000 reads per second and a 95% hit ratio, only 500 QPS reach the database; at 90%, misses double to 1,000 QPS.
- **TTL plus invalidation.** Deleting on write gives freshness, TTL with jitter is the safety net, and eviction (LRU, LFU, FIFO, random) decides what leaves when memory fills.
- **Named failures, named fixes.** Single-flight or early refresh (stampede), null caching or bloom filter (penetration), TTL jitter and replicas (avalanche), key splitting or local cache (hot key).
- **Consistency is bounded, not perfect.** Delete-after-write still leaves a small race window, and the TTL is what limits how long a stale copy can live.

Next, the cdn chapter moves this same idea to the network edge, close to the user.

**Break & Fix Lab:** [Redis cache stampede](https://github.com/abhishek2k21/iwilllearn/tree/main/labs/redis-cache-stampede) — break it on Docker, fix with a SET NX lock.

## Practice

1. A service reads 8,000 times per second with a 90% cache hit ratio. How many queries per second reach the database, and what happens if the hit ratio improves to 95%?

:::answer
Misses are 10% of 8,000, so 800 QPS reach the database. At a 95% hit ratio, misses are 5% of 8,000, so 400 QPS reach the database. Five points of hit ratio halved the database load.
:::

2. You cache 50,000 entries and each entry costs about 2 KB with key, value, and overhead. How much memory does the cache need? What if the entry count doubles?

:::answer
50,000 × 2 KB = 100 MB. Doubling to 100,000 entries needs about 200 MB, assuming the entry size stays the same.
:::

3. At noon, the key `product:123` expires while 2,000 requests for it arrive in the same second. Name the failure. How many database queries run with single-flight, and how many can run without it?

:::answer
This is a stampede: one hot key expired under load. With single-flight, 1 leader queries the database and 1,999 requests share its result. Without it, every request that misses before the refill lands queries too — up to 2,000 queries.
:::

4. A capacity-3 LRU cache holds `x`, `y`, `z`, with `x` least recently used. You read `x`, then add `w`, then add `v`. Which keys remain, in order?

:::answer
Reading `x` makes the order `y`, `z`, `x`. Adding `w` evicts `y`, leaving `z`, `x`, `w`. Adding `v` evicts `z`, so `x`, `w`, `v` remain.
:::


## Interview Q&A

:::qa
Why delete the cache key after a write instead of updating it?
---
Say: "Updating can race: two writes can land in the cache in the opposite order to the database, leaving the old value cached. Deleting is safer because the next read reloads the latest committed value. A small race window remains, and the TTL bounds how long a stale copy can survive."
:::

:::qa
What is a cache stampede and how do you stop it?
---
Say: "A stampede is when a hot key expires and many requests miss together and all query the database. I use single-flight so one leader loads and the rest share its result. Probabilistic early refresh or serving stale during refresh also works."
:::

:::qa
LRU or LFU: which eviction policy do you pick?
---
Say: "LRU evicts what was touched longest ago, so it adapts when popularity shifts. LFU evicts what is read least often, which protects a stable hot set but can keep yesterday's hot key too long. I start with LRU unless the hot set is known and stable."
:::

:::qa
How do you size a cache and estimate database load?
---
Say: "Database QPS equals total reads times the miss ratio, so 10,000 reads per second at 95% hits means 500 database QPS. Memory is entry count times entry size including overhead, so 200,000 entries at 1 KB is about 200 MB. I check both numbers before choosing a TTL."
:::

:::qa
Can the cache replace the database?
---
Say: "No. The cache is a volatile copy that can be evicted or lost on restart at any time. The database stays the durable source of truth. Losing the cache should only make reads slower, never lose data."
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

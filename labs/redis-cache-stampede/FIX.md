# Fix: SET NX lock — 30 DB hits → 1

The whole fix is 2 lines. (The retry loop in `hotKey()`, the `LOCK` constant,
and the `Duration` import are already in the broken code — `LOCK` is used by
`POST /reset` — so nothing else has to change.)

## The diff

`src/main/java/com/iwilllearn/labs/stampede/StampedeLabApplication.java`,
inside the miss branch of `hotKey()`:

```diff
-            return loadFromDb();
+            if (Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(LOCK, "1", Duration.ofSeconds(2)))) { try { return loadFromDb(); } finally { redis.delete(LOCK); } }
+            Thread.sleep(50);
```

(One long line on purpose so the fix stays 2 lines; wrap it in real code.)

## Why it works

`setIfAbsent` is Redis `SET hot:product:lock 1 NX PX 2000` — atomic. Of the
30 concurrent missers, exactly one gets `true`:

- **Winner**: runs `loadFromDb()` (300ms, `dbHits` 0 → 1), which fills
  `hot:product` with a 5s TTL, then deletes the lock in `finally`.
- **Losers**: get `false`, sleep 50ms, and loop back to re-read the cache.
  Within ~300ms the winner's value is there, so they return it without ever
  touching the DB.

| Version | Cache misses | DB hits (`dbHits`) |
|---|---|---|
| Broken (no lock) | 30 | **~30** |
| Fixed (SET NX lock) | 30 | **1** |

Two details make it safe, not just fast:

- **Lock TTL (2s) > DB load (300ms).** If the winner crashes mid-load, the
  lock expires on its own and a waiting loser (loop budget 50 × 50ms = 2.5s)
  acquires it and loads. No permanent deadlock on a dead lock.
- **`finally { redis.delete(LOCK); }`** releases the lock as soon as the
  cache is filled, instead of making the next expiry wait out the TTL.

If the loop somehow exhausts (winner + lock both stuck past 2.5s), the code
falls through to `loadFromDb()` — a slow correct answer beats an error.

## Verify

```sh
docker compose -f docker-compose.lab.yml up --build -d
./load.sh     # load_summary requests=30 ok=30 fail=0 dbHits=1
./verify.sh   # PASS, exit 0 (threshold dbHits <= 3)
```

Before the fix `verify.sh` prints `dbHits` near 30 and exits 1. The threshold
is `<= 3`, not exactly 1, so a timing edge (e.g. a request arriving just as
the lock is released but before it re-reads) would still pass — the point is
"one loader", not "every request loads".

## Alternatives that also work

- **Singleflight / request coalescing** (e.g. Go `singleflight`, or a
  `ConcurrentHashMap<key, CompletableFuture>` in one JVM): dedupes loads
  inside one process only. With multiple app instances, each instance still
  stampedes once — the Redis lock dedupes across instances.
- **Probabilistic early expiration**: refresh the key slightly before TTL
  expiry with probability rising as expiry nears, so the key rarely goes
  fully cold under traffic. No waiting, but the value can be briefly stale.
- **Stale-while-revalidate**: serve the stale value while one background
  refresh runs. Best latency; needs storing a soft/hard TTL pair.
- **Redisson `RLock` / watchdog**: production-grade distributed lock with
  auto-renewal if the load outlives the TTL. Heavier than this lab needs.

## Traps

- **Lock TTL shorter than the DB load.** If the load takes 3s and the lock
  TTL is 2s, the lock expires mid-load, a loser acquires it, and two loaders
  run — a smaller stampede. Size the TTL above worst-case load time, or use
  a watchdog that renews it.
- **Deleting someone else's lock.** This lab deletes unconditionally; if the
  winner overran the TTL and a second loader took the lock, the first
  winner's `finally` would delete the second loader's lock. Production code
  stores a random token as the lock value and deletes only if it still
  matches (Lua compare-and-delete).
- **Losers spinning hot.** Re-reading Redis in a tight loop trades a DB
  stampede for a Redis stampede. The 50ms sleep (add jitter in production)
  keeps retry load trivial.
- **Locking every key.** Only hot keys need this. Locking cold keys adds a
  Redis round trip and wait latency to every miss for no benefit.
- **TTL = stampede timer.** A fixed 5s TTL means the herd returns every 5s
  if the lock ever fails. Jittered TTLs spread expiries out across keys.

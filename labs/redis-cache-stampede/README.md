# Lab 04: Redis Cache Stampede (Thundering Herd)

## Scenario

`GET /hot-key` is cache-aside on one hot Redis key (`hot:product`, TTL 5s).
On a miss it does a simulated slow DB read (300ms, counted in `dbHits`) and
fills the cache. There is **no lock**: when the key is missing or expires,
every concurrent request that misses runs the DB read itself. 30 concurrent
cold-cache requests = ~30 DB hits for one value that only needed loading once.

## Run the lab

```sh
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

App on http://localhost:8084 (`GET /hot-key`, `GET /stats`, `POST /reset`).

## Failure to observe

- `./load.sh` resets (key deleted, counter zeroed), then fires 30 concurrent
  `GET /hot-key` requests and reports `dbHits` near 30 — one DB read per
  request, not one per key.
- Wait 5s for the TTL to expire and hit `/hot-key` concurrently again: the
  stampede repeats on every expiry. In production this is the moment a hot
  key expires under traffic and the DB takes the full load at once.

<details>
<summary>Hint 1: Why doesn't the first request's cache fill save the others?</summary>
All 30 requests read the cache <i>before</i> any of them finishes the 300ms DB
read, so all 30 see a miss. Cache-aside alone has no coordination on the miss
path — each misser independently decides "I will load it".
</details>

<details>
<summary>Hint 2: How can exactly one request win the right to load?</summary>
Redis <code>SET key value NX</code> with a TTL (Spring:
<code>opsForValue().setIfAbsent(lockKey, "1", Duration)</code>) is atomic:
exactly one caller gets <code>true</code>. That winner loads the DB and fills
the cache; everyone else got <code>false</code> and must not load.
</details>

<details>
<summary>Hint 3: What should the losers do while the winner loads?</summary>
Wait briefly and re-read the cache in a loop (here: sleep 50ms, retry, up to
50 attempts). The winner fills the cache within ~300ms, so losers return the
cached value. The lock TTL (2s) is the safety net: if the winner dies, the
lock expires and a loser can take over instead of waiting forever.
</details>

<details>
<summary>2-Line Fix (fix.patch)</summary>

```diff
-            return loadFromDb();
+            if (Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(LOCK, "1", Duration.ofSeconds(2)))) { try { return loadFromDb(); } finally { redis.delete(LOCK); } }
+            Thread.sleep(50);
```

The retry loop, `LOCK` constant, and `Duration` import are already in the
broken code, so the fix is just these 2 lines. Apply and verify:

```sh
patch -p1 < fix.patch
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

</details>

## Verify

`./verify.sh` returns `FAIL` (`dbHits` near 30, exit `1`) on the broken code
and `PASS` (`dbHits=1`, exit `0`) after applying `fix.patch`. The threshold is
`dbHits <= 3`, not exactly 1, to leave room for timing edges — the point is
"one loader", not "every request loads".

## Related chapters

- [Caching](../../course/system-design/caching/)
- [Cache Patterns](../../course/system-design/cache-patterns/)

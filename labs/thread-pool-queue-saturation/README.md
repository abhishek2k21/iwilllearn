# Lab 05: Thread Pool Queue Saturation (Unbounded Queue)

## Scenario

A `ThreadPoolExecutor` runs with `core=2, max=2`. Each task sleeps 200 ms,
so the pool finishes only about 10 tasks/second. `POST /submit?n=40` fires
40 tasks at once and returns immediately.

The bug: the work queue is an **unbounded** `LinkedBlockingQueue`. Because
the queue never fills, `max` threads and the rejection policy never come
into play — 2 tasks run, the other ~38 silently pile up in memory, and the
last one waits roughly 4 seconds before it even starts. Under real load
this is how a service dies slowly: latency grows without bound, memory
grows with the backlog, and callers get no signal to slow down. No
backpressure, no rejection, no error — just an ever-growing queue.

## Run the lab

```sh
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

## Failure to observe

- `./load.sh` reports `submitted=40 rejected=0 queueSize=38` (approx):
  everything was "accepted", nothing was rejected.
- `GET /stats` shows `active=2` while `queueSize` drains slowly
  (2 tasks per 200 ms). Poll it and watch `completed` crawl up.
- The submit call itself returns fast — the pain is hidden in the queue,
  which is exactly why this bug survives code review.

<details>
<summary>Hint 1: Why does max=2 not protect you here?</summary>
<code>ThreadPoolExecutor</code> grows past <code>core</code> only when the queue is
full. An unbounded queue is never full, so the pool stays at core size and
the rejection handler is dead code.
</details>

<details>
<summary>Hint 2: What should happen when the system is saturated?</summary>
Fail fast and visibly. A bounded queue turns overload into an immediate
<code>RejectedExecutionException</code> the caller can count, log, retry with
backoff, or shed — instead of unbounded latency and memory growth.
</details>

<details>
<summary>Hint 3: Which two constructor arguments change?</summary>
The queue gets a capacity (<code>new LinkedBlockingQueue&lt;&gt;(10)</code>) and the
policy becomes <code>AbortPolicy</code>, which throws on rejection. The
controller already catches and counts <code>RejectedExecutionException</code>.
</details>

<details>
<summary>2-Line Fix (fix.patch)</summary>

```diff
         return new ThreadPoolExecutor(
                 2, 2, 0L, TimeUnit.MILLISECONDS,
-                new LinkedBlockingQueue<>(),
-                new ThreadPoolExecutor.CallerRunsPolicy());
+                new LinkedBlockingQueue<>(10),
+                new ThreadPoolExecutor.AbortPolicy());
```

Apply and verify:

```sh
patch -p1 < fix.patch
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

After the fix, `POST /submit?n=40` accepts 12 (2 running + 10 queued) and
rejects 28 immediately: `queueSize<=10`, `rejected>0`.

</details>

## Verify

`./verify.sh` returns `FAIL` (`queueSize` ~38, `rejected=0`, exit `1`) on
the broken code and `PASS` (`queueSize<=10` and `rejected>0`, exit `0`)
after applying `fix.patch`. It measures the queue right after submission,
so it does not need to wait for tasks to drain, and it can be re-run:
stats are cumulative but each run judges its own submit response.

## Related chapters

- [Executor Service](../../course/java-concurrency/executor-service/)
- [Backpressure and DLQ](../../course/system-design/backpressure-dlq/)
- [Queues](../../course/system-design/queues/)

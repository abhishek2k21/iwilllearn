# Fix: bound the queue, reject visibly

The whole fix is 2 lines in
`src/main/java/com/iwilllearn/labs/threadpool/ThreadPoolLabApplication.java`.
The controller already catches and counts `RejectedExecutionException`, so
nothing else has to change.

## The diff

```diff
         return new ThreadPoolExecutor(
                 2, 2, 0L, TimeUnit.MILLISECONDS,
-                new LinkedBlockingQueue<>(),
-                new ThreadPoolExecutor.CallerRunsPolicy());
+                new LinkedBlockingQueue<>(10),
+                new ThreadPoolExecutor.AbortPolicy());
```

## Why it works

`ThreadPoolExecutor` admission order: run on a core thread → offer to the
queue → grow to `max` if the queue is full → reject. With an unbounded
queue step 2 always succeeds, so steps 3–4 never happen and the backlog
(and its latency + memory) grows without limit.

With capacity 10 and `core=max=2`, at most 12 tasks are ever in the
system. Task 13 onwards is rejected *immediately* with
`RejectedExecutionException` (`AbortPolicy`), which `/submit` counts and
returns. That rejection is the backpressure signal: the caller learns in
microseconds that the pool is saturated and can shed load, return 429/503,
or retry later — instead of every request silently queueing for seconds.

Math for `POST /submit?n=40` (200 ms tasks, submit loop is near-instant):

| Version | Running | Queued (`queueSize`) | Rejected |
|---|---|---|---|
| Broken (unbounded) | 2 | ~38 | 0 |
| Fixed (capacity 10 + Abort) | 2 | 10 | 28 |

## Verify

```sh
docker compose -f docker-compose.lab.yml up --build -d
./load.sh     # submitted=12 rejected=28 queueSize=10 (approx)
./verify.sh   # PASS, exit 0 (queueSize <= 10 and rejected > 0)
```

Before the fix `verify.sh` prints `queueSize` ~38, `rejected=0` and exits 1.

## Choosing the numbers in real systems

- Queue capacity is a latency budget: `capacity / throughput` ≈ worst
  queueing delay. Here 10 queued / (2 per 200 ms) ≈ 1 s max wait. Size it
  from the delay callers can tolerate, not from "how much memory we have".
- `AbortPolicy` (fail fast) is the default for a reason. `CallerRunsPolicy`
  applies backpressure by slowing the producer, but it can stall a request
  thread (e.g. a Tomcat thread) doing the work itself — only use it when
  that trade-off is deliberate. `DiscardPolicy`/`DiscardOldestPolicy` drop
  work silently; almost never right unless tasks are truly disposable.
- Rejection must be handled, not just thrown: count it (this lab), alert
  on it, and decide per caller — shed, degrade, or retry with backoff.

## Traps

- **`Executors.newFixedThreadPool` / `newSingleThreadExecutor` use an
  unbounded `LinkedBlockingQueue`** — the same bug with a friendly name.
  Construct `ThreadPoolExecutor` directly when saturation behaviour matters.
- **Raising `max` does not fix an unbounded queue**: threads beyond core
  are only started when the queue is full, which never happens.
- **A bounded queue that is too big is still unbounded latency.** 10,000
  slots at 10 tasks/s is a 1,000 s wait — bounded on paper, broken in
  practice.
- **Virtual threads change the thread cost, not the need for limits.**
  Downstream capacity (DB, APIs) still saturates; you still need a bound
  (semaphore/queue) somewhere.

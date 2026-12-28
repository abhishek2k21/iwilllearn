---
title: "Bulkheads"
slug: bulkheads
section: system-design
description: "Per-dependency thread-pool and semaphore bulkheads, Little's-law sizing, bounded queues and rejection, and connection-pool isolation."
tags: ["bulkhead","pool","permits"]
code: java
interview:
  prompt: "The payments provider slows to timeouts and suddenly search, which is healthy, also stops responding. In 90 seconds: why did one slow dependency eat the whole service, and how do you isolate it?"
  junior: "I will increase the thread pool and add timeouts so slow payment calls finish eventually. More threads should give search enough capacity to keep working."
  senior: "Slow calls hold threads: payments at 40 per second and 50 ms need only 2 concurrent calls, but at a 2-second timeout they want 80, swallowing a shared 60-thread pool that search needs just 6 of. I give each dependency its own bounded pool or semaphore sized from p99 latency, say 16 payment permits, with a short queue and fast 503 rejection. The cost is idle fragmented capacity, but a payment stall then rejects payments only, and I alert on pool saturation."
---

## Why it matters

A ship's hull is split into watertight compartments (bulkheads): one floods, the rest stays dry. A server with one shared thread pool has no compartments: one slow payment provider holds every thread, then healthy search/catalog/health checks fail too.

A bulkhead gives each dependency its own limited share of threads/permits, so failure stays in its compartment — any service calling dependencies it does not control.

## Definition

A **bulkhead** partitions a shared resource (threads, concurrent calls, connections) into bounded pools per dependency/workload. When one pool fills, only its extra calls are rejected/queued; others keep their share. Example: payments max 16 concurrent calls, search 30 — a payment stall cannot take search's 30.

### Why slow dependencies eat pools: Little's law

Little's law says average concurrency L = λ × W, where λ is arrival rate and W is average time per call. Payments at 40 requests per second with 50 ms latency need L = 40 × 0.05 = 2 concurrent calls. If the provider degrades until calls hit a 2-second timeout, L = 40 × 2 = 80. Traffic did not grow; slowness alone multiplied the threads held by 40.

In a shared pool of 60 threads, those 80 wanted slots take all 60 and queue the rest. Search needs only 300 × 0.02 = 6 concurrent calls, but it gets none, because payments are holding everything. That chain — slow dependency, held threads, queueing, timeouts, retries adding more load, upstream pools filling — is a **cascading failure**. A bulkhead breaks it at the first step by capping payments at 16: at 2 seconds each, at most 16 / 2 = 8 payment calls per second complete, the other 32 per second are rejected fast, and search keeps serving.

### Sizing a bulkhead

Size from the rate and latency you intend to support, not from hope: permits ≈ target λ × p99 latency, plus burst headroom. Payments at 40 per second with a 250 ms p99 need 40 × 0.25 = 10, so 16 permits give headroom without letting a stall swallow the service. Using mean latency instead of p99 undersizes the pool, because slow-tail calls hold permits longest.

Then check the sum against host limits: threads, memory, file descriptors, downstream capacity. A thread's reserved stack is commonly around 512 KB to 1 MB (configurable, not all resident), so 100 pool threads reserve roughly 50–100 MB before heap.

### Semaphore bulkhead versus thread-pool bulkhead

A **semaphore bulkhead** is a counter: take a permit before starting, return it after. The caller's thread does the work — tiny overhead, no extra queue/context switch. Catch: nothing abandons a stuck call; if the client ignores its timeout, caller thread/permit stay held. Suits reliable client-side timeouts.

A **thread-pool bulkhead** gives dedicated worker threads, usually a bounded queue. The caller can stop waiting after a timeout; CPU-heavy/blocking work is isolated from caller threads. Cost: real threads, queueing delay, context switches. Trap: timing out on a `Future` need not stop the task, especially if it ignores interrupts — the pool thread may stay busy after the caller gave up.

### Queue bounds and rejection

A bulkhead queue is waiting room, and waiting is only useful if the call can still finish before its deadline. With 16 payment threads each busy 2 seconds, throughput is 8 per second, so the last of 32 queued calls waits about 32 / 8 = 4 seconds before it even starts — already past a 2-second timeout. Such a queue does not save calls; it delays their failure and holds caller resources. Keep queues small or zero for latency-sensitive calls, and reject the excess fast, typically 503 with `Retry-After`.

Rejection policy matters. Abort (throw / 503) fails visibly and protects the pool. Caller-runs pushes load upstream but partly defeats isolation, since caller threads are consumed again. Discard drops work silently, acceptable only where loss is harmless, such as some telemetry. Also remember the `ThreadPoolExecutor` trap: with an unbounded queue, the pool generally does not grow beyond its core size, because tasks queue instead of triggering new threads — so a large maximum pool size with an unbounded queue is mostly decoration.

### Per-dependency pools and connection pools

Give each important dependency its own bulkhead: payments, search, and recommendations fail independently, so they should not share one budget. Similar low-risk dependencies may share to save threads.

Connections need bulkheads too. Batch/checkout sharing one 50-connection pool lets reporting hold all 50, starving checkout; separate pools (40 checkout, 10 batch) cap damage. But pools multiply per instance: 10 × 20 = 200 against a database allowing 150. Size per-instance pools as total limit ÷ instance count, with headroom.

### Trade-offs

| Row | Shared pool | Semaphore bulkhead | Thread-pool bulkhead | Separate connection pools |
| --- | --- | --- | --- | --- |
| What it caps | Nothing per dependency | Concurrent calls per dependency | Threads + queue per dependency | DB connections per workload |
| Overhead | Lowest | A counter; near zero | Threads, queue, context switches | More pools to tune |
| Stuck call | Holds shared threads | Holds caller thread + permit | Holds pool thread; caller can stop waiting | Holds a connection until timeout |
| When to use | Tiny services, one dependency | Timeout-guarded client calls | Blocking or CPU-heavy dependency work | Checkout versus batch on one database |
| Common pitfall | One slow dependency starves all | Client with no real timeout | Big queue delaying failure; task ignores interrupt | Instances × pool size exceeds DB limit |

Pick semaphore bulkheads for ordinary timeout-guarded HTTP calls, thread-pool where blocking/CPU isolation matters, separate connection pools where workloads compete for one database. A shared pool only when effectively one dependency.

### Failure modes and their mitigations

**Cascading failure through a shared pool.** One slow dependency holds all threads; healthy endpoints queue, time out, and retries add load. Mitigation: per-dependency bulkheads, tight timeouts, and a circuit breaker (the circuit-breaker chapter) so calls to a broken dependency stop early.

**Oversized queue, late failure.** Queued calls wait past their deadline, then consume capacity for answers nobody wants. Mitigation: bound the queue from deadline math, or use no queue and reject fast with 503 and `Retry-After`.

**Semaphore with no enforced timeout.** Permits leak into stuck calls and the bulkhead stays full long after the dependency recovers. Mitigation: enforce connect and read timeouts in the client, and alert on permit saturation and call duration.

**Fragmentation and idle capacity.** Payments rejects at 16 while search's pool sits idle; isolation lowers peak utilization. Mitigation: accept some fragmentation, size with p99 plus headroom, revisit from saturation metrics.

**Pool sum exceeds the host or database.** Together, reasonable pools exceed threads, memory, or the DB limit. Mitigation: budget the sum across pools and instances; load-test the total.

**Silent rejection.** Unmonitored bulkhead-full rejections hide a degrading dependency. Mitigation: alert on rejections, active permits, and queue wait per bulkhead.

## Example

### Estimation: sizing with Little's law

Payments: 40 per second × 0.05 seconds = 2 concurrent calls when healthy; 40 × 2 seconds = 80 when calls hit the timeout, more than a shared 60-thread pool. Search: 300 × 0.02 = 6. Capping payments at 16 permits allows 16 / 2 = 8 completions per second during the stall and rejects 40 − 8 = 32 per second fast, while search's own pool is untouched.

The first program does this sizing arithmetic. Guess the degraded concurrency before reading the output.

```java BulkheadSizingDemo.java run
// Little's law sizing: slowness, not traffic, eats the shared pool.
public class BulkheadSizingDemo {
    static int concurrency(int ratePerSec, int latencyMs) {
        return ratePerSec * latencyMs / 1000; // L = lambda x W
    }

    public static void main(String[] args) {
        int payHealthy = concurrency(40, 50);
        int payDegraded = concurrency(40, 2000);
        int search = concurrency(300, 20);
        int sharedPool = 60;
        int payPermits = 16;
        int payDonePerSec = payPermits * 1000 / 2000; // permits / latency
        System.out.println("payments healthy concurrency=" + payHealthy);
        System.out.println("payments degraded concurrency=" + payDegraded
            + " shared pool=" + sharedPool);
        System.out.println("search concurrency=" + search);
        System.out.println("bulkhead permits=" + payPermits
            + " completed per sec=" + payDonePerSec
            + " rejected per sec=" + (40 - payDonePerSec));
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
payments healthy concurrency=2
payments degraded concurrency=80 shared pool=60
search concurrency=6
bulkhead permits=16 completed per sec=8 rejected per sec=32
```

The second program uses real semaphores, single-threaded so the result is exact: payments allows 4 concurrent calls, search allows 3, and a rejected payment call succeeds after one permit is released.

```java SemaphoreBulkheadDemo.java run
import java.util.concurrent.Semaphore;

// Semaphore bulkheads: each dependency has its own permit count.
public class SemaphoreBulkheadDemo {
    public static void main(String[] args) {
        Semaphore payments = new Semaphore(4);
        Semaphore search = new Semaphore(3);
        int payOk = 0, payRejected = 0;
        for (int i = 1; i <= 6; i++) {
            if (payments.tryAcquire()) {
                payOk++;
            } else {
                payRejected++; // fail fast, do not queue
            }
        }
        int searchOk = 0;
        for (int i = 1; i <= 2; i++) {
            if (search.tryAcquire()) {
                searchOk++;
            }
        }
        System.out.println("payments accepted=" + payOk
            + " rejected=" + payRejected);
        System.out.println("search accepted=" + searchOk
            + " while payments is full");
        payments.release(); // one payment call finished
        System.out.println("after one release, retry accepted="
            + payments.tryAcquire());
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
payments accepted=4 rejected=2
search accepted=2 while payments is full
after one release, retry accepted=true
```

## Dry run

First program: 40 × 50 / 1000 = 2 healthy calls in flight; at the 2,000 ms timeout, 80, exceeding the shared 60-thread pool, so search's 6 calls find no thread. With 16 permits, 8 complete and 32 are rejected per second.

Second program: six payment attempts against 4 permits accept 4, reject 2. Search's own permits let both search calls succeed while payments is full. One release frees a permit; the retry is accepted.

## Common mistakes

- One shared thread or connection pool for every dependency, so the slowest one decides everyone's availability.
- Sizing permits from mean latency instead of p99, then wondering why the pool saturates on the slow tail.
- A large bulkhead queue whose wait already exceeds the call deadline, converting fast rejection into late failure.
- Semaphore bulkhead around a client with no enforced timeout, so stuck calls hold permits indefinitely.
- Caller-runs rejection that quietly consumes the caller threads the bulkhead was meant to protect.
- Sizing each pool alone while the sum across pools and instances exceeds host threads or the database connection limit.

## Summary

- **Compartments contain failure.** Per-dependency pools cap how much of the service one slow dependency can hold.
- **Little's law explains saturation.** Payments go from 40 × 0.05 = 2 to 40 × 2 = 80 concurrent calls when latency hits the timeout, with no traffic growth.
- **Size with p99 plus headroom.** Permits ≈ target rate × p99 latency; then check the sum across pools and instances against host and database limits.
- **Semaphore is cheap, thread pool isolates.** Semaphores need enforced client timeouts; thread pools cost threads and queue delay, and a waiting caller timing out may not stop the task.
- **Reject fast, visibly.** Small or zero queues, 503 with `Retry-After`, and alerts on rejections beat silent queueing past deadlines.

Next, the observability chapter covers the metrics and alerts that show a bulkhead filling.

## Practice

1. A recommendations dependency gets 60 requests per second. Healthy latency is 100 ms; during an incident calls hit a 1.5-second timeout. What concurrency does it want in each case, and if its bulkhead allows 12 permits, how many calls per second complete and how many are rejected during the incident?

:::answer
Healthy: 60 × 0.1 = 6 concurrent calls. Degraded: 60 × 1.5 = 90. With 12 permits at 1.5 seconds each, completions are 12 / 1.5 = 8 per second, so 60 − 8 = 52 per second are rejected fast instead of holding shared threads.
:::

2. A thread-pool bulkhead has 10 threads, each call takes 500 ms, and the queue holds 40. Roughly how long does the last queued call wait before starting, and is the queue sensible if the call deadline is 1 second?

:::answer
Throughput is 10 / 0.5 = 20 calls per second, so 40 queued calls take about 40 / 20 = 2 seconds to drain; the last waits roughly 2 seconds before starting, already past the 1-second deadline. The queue is too big: shrink it so wait plus service fits the deadline, and reject the rest fast.
:::

3. Twelve instances each configure a 25-connection database pool. The database allows 200 connections total. What is wrong, and what per-instance pool size leaves headroom?

:::answer
12 × 25 = 300 possible connections against a 200 limit, so instances will fail to connect under load. Budget per instance: 200 / 12 ≈ 16, so use about 12–14 per instance to leave headroom for admin and failover connections.
:::

4. When is a semaphore bulkhead the wrong choice even though it is cheaper than a thread pool?

:::answer
When the call can block without an enforced timeout, or is CPU-heavy: the caller's thread does the work, so a stuck or heavy call still consumes caller threads. A thread-pool bulkhead isolates that work on dedicated threads and lets the caller stop waiting, though the underlying task may still keep running if it ignores interrupts.
:::

## Interview Q&A

:::qa
What is a bulkhead, and what failure does it prevent?
---
Say: "A bulkhead gives each dependency its own bounded pool of threads/permits/connections, like ship compartments. It prevents cascading failure: one slow dependency fills only its pool, extra calls rejected, healthy endpoints keep their share."
:::

:::qa
How do you size a bulkhead? Give numbers.
---
Say: "With Little's law: permits roughly equal target rate times p99 latency, plus headroom. At 40 requests per second and 250 ms p99, that is 10, so I might allow 16. If latency degrades to a 2-second timeout, the dependency wants 80 concurrent calls, but the bulkhead caps it at 16, completing 8 per second and rejecting the rest fast."
:::

:::qa
Semaphore bulkhead or thread-pool bulkhead?
---
Say: "A semaphore is just a permit counter; the caller's thread does the work, so it is nearly free, but it needs enforced client timeouts or stuck calls hold permits and caller threads. A thread pool isolates blocking or CPU-heavy work on dedicated threads with a bounded queue, at the cost of threads and context switches — and timing out while waiting does not guarantee the task stops."
:::

:::qa
Why keep the bulkhead queue small or zero?
---
Say: "Queued calls still age. If 16 threads each take 2 seconds, throughput is 8 per second, so 32 queued calls wait about 4 seconds before starting — past the deadline. A small queue with fast 503 rejection and Retry-After protects accepted work instead of delaying failure."
:::

:::qa
How do bulkheads apply to database connection pools?
---
Say: "Separate pools per workload: checkout gets reserved connections, batch reporting gets a capped pool, so a reporting surge cannot starve checkout. I also check the total: instances times per-instance pool size must stay under the database connection limit with headroom."
:::

## Problems

Official docs behind this course:

1. [Semaphore (Java SE API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/Semaphore.html)
2. [ThreadPoolExecutor (Java SE API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html)
3. [503 Service Unavailable (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/503)
4. [Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [PostgreSQL connection settings](https://www.postgresql.org/docs/current/runtime-config-connection.html)

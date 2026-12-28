---
title: "Latency and throughput"
slug: latency-throughput
section: system-design
description: "Latency percentiles and tail latency, throughput, Little's Law, bandwidth-delay product, and approximate numbers every engineer should know."
tags: ["latency","throughput","capacity"]
code: java
interview:
  prompt: "Average latency looks fine but users complain the page is slow, and adding servers did not raise throughput as expected. In 90 seconds: which numbers do you look at and why?"
  junior: "I will check average response time and add more servers or threads to increase throughput. If the average is low, most users should be having a fast experience."
  senior: "I look at p50, p95, and p99, because fan-out amplifies the tail: a page calling 100 services each with a 1% slow chance has about a 63% chance at least one call is slow. Little's law links the rest: at 500 requests per second and 200 ms latency, 100 requests are in flight, so throughput needs concurrency or lower latency, not just more boxes. If arrivals run at 720 per second against 500 served, the backlog grows 220 per second, so I bound queues and shed load before latency explodes."
---

## Why it matters

On a highway, one car's travel time and the number of cars passing per hour are different measurements. Adding lanes raises cars per hour without shortening any single trip; a faster road shortens trips without adding lanes.

Systems confuse the two constantly: a dashboard shows healthy requests per second while individual users wait seconds, because throughput is fine and tail latency is not. Interviewers probe exactly this split. Where you'll see this in a real job: latency budgets, capacity planning, and every "the service is up but slow" incident.

## Definition

**Latency** is how long one request takes from start to finish. **Throughput** is how many requests the system completes per second. They are related, but neither is simply the inverse of the other once more than one request runs at a time.

Tiny example: three sequential hops of 20, 40, and 15 ms give one request a latency of 75 ms. If 100 such requests run concurrently, throughput can approach 100 / 0.075 ≈ 1,333 per second — the same 75 ms latency, far more completions. Concurrency is the bridge between the two numbers, and Little's Law below makes that precise.

### Percentiles and tail latency

An average hides the users who suffered. Percentiles describe the distribution: p50 (the median) is the value half of requests beat; p95 means 95% of requests finished at or below that time, so 1 in 20 was slower; p99 leaves 1 in 100 slower. Exact percentile definitions vary slightly (nearest-rank versus interpolation), so state yours when it matters; this chapter uses nearest-rank on sorted samples.

The slow end is the **tail**. Tail latency matters because real pages fan out: if one page calls 100 services and each has a 1% chance of exceeding its p99 threshold, then — assuming independence — the chance at least one call is slow is 1 − 0.99^100 ≈ 63%. A rare event per service becomes the common case per page. That is why p99, not the average, usually carries the latency budget.

Sequential hops add; parallel hops take the slowest branch, not the sum. Read the diagram before adding numbers.

:::diagram
title: Sequential hops add up
caption: This path runs app, then database, then network, so one request waits 20 + 40 + 15 = 75 ms. Throughput counts how many such paths finish each second.
lane: app 20 ms | database 40 ms | network 15 ms
:::

### Little's Law and queues

Little's Law connects the three quantities: **L = λ × W**, where L is requests in flight, λ is throughput per second, and W is latency in seconds. At 500 requests per second with 200 ms latency, L = 500 × 0.2 = 100 requests are in flight at any moment — that is threads, connections, and memory you must provision. If latency doubles to 400 ms at the same throughput, in-flight doubles to 200. Slow dependencies do not just hurt users; they consume your concurrency budget.

Queues trade latency for stability. If 720 requests per second arrive and workers finish 500, the backlog grows by 220 per second; after 10 seconds, 2,200 requests wait. If arrivals then drop to 300 per second, the spare 200 per second drains the backlog in 2,200 / 200 = 11 seconds. An unbounded queue turns overload into unbounded waiting and memory growth, so production queues are bounded, with load shedding or rejection past the bound.

### Bandwidth-delay product

Bandwidth and latency also combine on a link. The bandwidth-delay product is how much data must be in flight to fill a pipe: bandwidth × round-trip time. A 1 Gbit/s link with 80 ms round-trip time holds 1,000,000,000 × 0.08 = 80 million bits, or 10 MB, in flight. If a sender may only have 64 KB unacknowledged at once, its throughput caps near 64,000 / 0.08 = 800,000 bytes per second, about 6.4 Mbit/s — a fast link crawling because the window, not the bandwidth, is the limit. Long distance therefore needs large windows and parallel streams, not just a bigger link.

### Numbers every engineer should know

Approximate orders of magnitude for typical modern hardware, labelled approximate because hardware and load move them; measure your own system before designing around any row.

| Operation | Approximate latency | Note |
| --- | --- | --- |
| CPU cycle (3 GHz) | about 0.3 ns | The clock everything else is compared against |
| L1 cache access | about 1 ns | A few cycles |
| Main memory (RAM) access | about 80–100 ns | Roughly 100 times L1 |
| NVMe SSD random read | about 20–100 µs | Varies with queue depth and device |
| Spinning disk seek | about 5–10 ms | Mechanical movement dominates |
| Same-datacenter round trip | about 0.2–1 ms | Switching and stack overhead included |
| Intercontinental round trip | about 100–250 ms | Bounded by light speed in fibre; no code removes it |

The pattern to remember is the gaps: memory is about 100 times slower than cache, disk seeks are about 100 times slower than SSD reads, and crossing an ocean costs hundreds of milliseconds that no optimisation can reclaim. Design moves data closer (caching, replicas, edge) precisely because distance is latency.

### Trade-offs

| Choice | Throughput effect | Latency effect | Cost |
| --- | --- | --- | --- |
| Batching requests | Rises: fixed costs are shared | Each item waits for the batch | Complexity; partial failures |
| Adding a queue | Completions stay at worker speed | Waiting requests get slower | Memory; stale work if unbounded |
| Parallel fan-out | More work per second | Set by the slowest branch; tail grows | Load multiplies across services |
| Caching hot reads | Database load falls | Hits answer in memory time | Stale values until expiry |
| Compression | More payload per link-second | CPU time added per request | CPU budget; small payloads may not shrink |

### Failure modes and their mitigations

- **Average-only dashboards.** Mean latency looks fine while p99 users time out. Mitigation: alert on p95/p99 from histograms, not averages of averages.
- **Tail amplification by fan-out.** One slow branch stalls the whole page. Mitigation: per-call timeouts, hedged requests for the tail (at extra load cost), and not fanning out further than needed.
- **Unbounded queue.** Overload becomes minutes of waiting and then memory failure. Mitigation: bound the queue; shed or reject load past the bound so some requests fail fast instead of all failing slow.
- **Retry storms.** Timeouts trigger retries that add load to an already saturated service. Mitigation: bounded retries with backoff and jitter, plus a retry budget.
- **Head-of-line blocking.** One slow request blocks everything behind it on a shared connection or thread. Mitigation: isolate slow paths with separate pools (bulkheads) and cap concurrency per dependency.
- **Running at saturation.** Near 100% utilisation, queueing delay grows sharply, so small load increases cause large latency jumps. Mitigation: headroom targets and autoscaling before saturation, not after.

## Example

Twenty sampled request latencies, in milliseconds, already sorted: 12, 15, 18, 20, 22, 25, 28, 30, 34, 38, 42, 47, 52, 58, 65, 74, 85, 95, 140, 300. The mean is 1,200 / 20 = 60 ms. By nearest-rank, p50 is the 10th value, 38 ms; p95 is the 19th, 140 ms; p99 is the 20th, 300 ms. Reporting "60 ms average" would hide that the slowest user waited five times that. Guess each percentile before reading the first program's output.

```java PercentileDemo.java run
import java.util.Arrays;

// Percentiles by nearest-rank on sorted samples.
public class PercentileDemo {
    static int percentile(int[] sorted, int p) {
        int rank = (int) Math.ceil(p / 100.0 * sorted.length);
        return sorted[Math.max(0, rank - 1)];
    }

    public static void main(String[] args) {
        int[] ms = {12, 15, 18, 20, 22, 25, 28, 30, 34, 38,
                42, 47, 52, 58, 65, 74, 85, 95, 140, 300};
        Arrays.sort(ms);
        int sum = 0;
        for (int v : ms) sum += v;
        System.out.println("n = " + ms.length);
        System.out.printf("mean = %.1f ms%n", sum / (double) ms.length);
        System.out.println("p50 = " + percentile(ms, 50) + " ms");
        System.out.println("p95 = " + percentile(ms, 95) + " ms");
        System.out.println("p99 = " + percentile(ms, 99) + " ms");
    }
}
```

**Expected output**

```output
n = 20
mean = 60.0 ms
p50 = 38 ms
p95 = 140 ms
p99 = 300 ms
```

The second program runs Little's Law, the fan-out tail probability, and the queue backlog from the sections above.

```java LittleLawDemo.java run
// Little's Law, fan-out tail risk, and queue drain time.
public class LittleLawDemo {
    public static void main(String[] args) {
        double throughput = 500;              // requests per second
        System.out.println("in flight at 200 ms: " + (int) (throughput * 0.2));
        System.out.println("in flight at 400 ms: " + (int) (throughput * 0.4));
        double slowPage = 1 - Math.pow(0.99, 100);
        System.out.printf("page with a slow call: %.1f%%%n", slowPage * 100);
        int backlog = (720 - 500) * 10;
        System.out.println("backlog after 10 s: " + backlog);
        System.out.println("drain seconds at 200/s spare: " + backlog / 200);
    }
}
```

**Expected output**

```output
in flight at 200 ms: 100
in flight at 400 ms: 200
page with a slow call: 63.4%
backlog after 10 s: 2200
drain seconds at 200/s spare: 11
```

## Dry run

Trace both programs. Percentiles: the 20 values sum to 1,200, so the mean prints 60.0. Nearest-rank for p50 is ceil(0.50 × 20) = 10, and the 10th sorted value is 38. For p95, ceil(0.95 × 20) = 19, and the 19th value is 140. For p99, ceil(0.99 × 20) = 20, and the 20th value is 300 — with only 20 samples, p99 is simply the maximum, which is why real p99 needs far more samples. Little's Law: 500 × 0.2 = 100 in flight, and doubling latency to 0.4 s doubles it to 200. Fan-out: 0.99^100 ≈ 0.366, so 1 − 0.366 ≈ 0.634, printed as 63.4%. Queue: (720 − 500) × 10 = 2,200 waiting, and 2,200 / 200 = 11 seconds to drain.

## Common mistakes

- Reporting average latency while p99 users time out.
- Adding parallel hops as if they were sequential, or taking the max of sequential ones.
- Computing throughput as 1 / latency while many requests run concurrently.
- Letting a queue grow unbounded and calling the resulting wait "reliability".
- Retrying timed-out requests immediately, adding load to a saturated service.
- Quoting hardware latency numbers as exact instead of approximate and load-dependent.

## Summary

- **Two different questions.** Latency is one request's wait; throughput is completions per second; concurrency connects them.
- **Percentiles expose the tail.** In the sample, mean 60 ms hid p50 38 ms, p95 140 ms, and p99 300 ms.
- **Fan-out amplifies the tail.** With 100 calls at 1% slow each, about 63% of pages hit a slow call, assuming independence.
- **Little's Law sizes concurrency.** L = λ × W: 500 per second at 200 ms means 100 in flight, and doubled latency means 200.
- **Distance is latency.** Memory, SSD, disk, datacenter, and ocean differ by orders of magnitude; the bandwidth-delay product caps throughput when windows are small.

Next, the networking chapter follows one request across DNS, TCP, and TLS.

## Practice

1. Ten sorted latencies in ms: 10, 20, 30, 40, 50, 60, 70, 80, 90, 500. Give the mean, p50, and p95 by nearest-rank.

:::answer
The sum is 950, so the mean is 95 ms. p50 rank is ceil(0.50 × 10) = 5, the 5th value, 50 ms. p95 rank is ceil(0.95 × 10) = 10, the 10th value, 500 ms. The mean sits above the median because one 500 ms request drags it, and with 10 samples p95 is just the maximum.
:::

2. A service completes 800 requests per second at 250 ms average latency. How many requests are in flight, and what happens if latency halves?

:::answer
Little's Law: L = 800 × 0.25 = 200 requests in flight. Halving latency to 125 ms gives 800 × 0.125 = 100 in flight at the same throughput. The freed concurrency is threads and connections you no longer need to provision.
:::

3. A link runs at 500 Mbit/s with a 40 ms round-trip time. What is its bandwidth-delay product?

:::answer
500,000,000 bits/s × 0.04 s = 20,000,000 bits, which is 2.5 MB in flight to fill the pipe. A sender allowed less than that unacknowledged cannot saturate the link, however fast it is.
:::

4. Arrivals run at 900 per second against 600 per second of capacity for 20 seconds, then drop to 400 per second. How large is the backlog, and how long does it take to drain?

:::answer
The backlog grows at 900 − 600 = 300 per second, reaching 300 × 20 = 6,000 requests. After the drop, spare capacity is 600 − 400 = 200 per second, so draining takes 6,000 / 200 = 30 seconds — during which queued requests keep waiting.
:::

## Interview Q&A

:::qa
Latency or throughput: which do you optimise first?
---
Say: "I ask which one the user feels and which one the business pays for. Users feel latency, especially p95 and p99; capacity cost follows throughput. I budget both separately, because raising throughput with batching or queues often worsens individual latency."
:::

:::qa
Why report p99 instead of average latency?
---
Say: "The average hides the tail: in my sample the mean was 60 ms while p99 was 300 ms. At scale, the slowest 1% is still a large number of real users. I alert on percentiles from histograms and keep the mean only as a rough sanity check."
:::

:::qa
How does fan-out change tail latency?
---
Say: "A page waits for its slowest branch, so rare slowness compounds. With 100 calls each 1% likely to be slow, about 63% of pages hit a slow call, assuming independence. Timeouts, hedged requests, and smaller fan-out are the mitigations, each with a load cost."
:::

:::qa
What does Little's Law tell you in practice?
---
Say: "In-flight requests equal throughput times latency, L = λ × W. Five hundred requests per second at 200 ms means 100 concurrent requests to provision for. When a dependency slows, concurrency consumption rises even if throughput holds, which is how slow services exhaust thread pools."
:::

:::qa
How can latency rise while throughput stays flat?
---
Say: "Workers finish a fixed number per second while extra arrivals queue. Completions per second stay flat, but each queued request waits longer. A bounded queue with load shedding keeps that wait finite instead of letting it grow without limit."
:::

:::qa
What is the bandwidth-delay product and why care?
---
Say: "It is bandwidth times round-trip time: the data that must be in flight to fill a link. One Gbit/s at 80 ms needs 10 MB in flight, so a 64 KB window caps throughput near 6.4 Mbit/s. Distance forces large windows and parallel streams, not just bigger links."
:::

## Problems

Official docs:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
3. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

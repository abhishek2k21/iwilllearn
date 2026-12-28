---
title: "Trade-offs"
slug: trade-offs
section: system-design
description: "A decision framework for gain vs loss: latency, consistency, cost, and complexity axes, reversible vs one-way decisions, with cache math (960 ms vs 4,000 ms)."
tags: ["trade-off","decision","latency","consistency"]
code: java
interview:
  prompt: "A teammate proposes caching and read replicas to make everything faster. In 90 seconds: how do you judge the trade, put numbers on both sides, and know when to revisit?"
  junior: "Caching and replicas are standard wins, so add both everywhere. Faster reads are the goal and stale data is a minor detail users will not notice."
  senior: "Name the gain, the loss and the requirement each side serves. For 100 reads at 40 ms origin and 2 ms cache, an 80% hit rate cuts total read work from 4,000 ms to 960 ms, an average of 9.6 ms, but a 30-second TTL permits reads up to 30 seconds stale, so never cache balances or seat locks. Prefer reversible choices until measurement forces a one-way door like a shard key, measure stale complaints as well as hit rate after shipping, and set a revisit trigger for when load or team size flips the trade."
---

## Why it matters

The gali shortcut saves ten minutes, but in the rain it turns to mud and your shoes pay. The main road is slower and always dry. Neither route is "better"; each trades time against risk, and the right choice depends on the day. System design choices work the same way, except the price is paid in stale data, money, or 3 a.m. pages.

Without this frame, answers sound like advertising: "caching makes it faster." With it, you state the gain, the loss, and the condition that flips the answer, which is what interviewers actually score. Where you'll see this in a real job: every design review, where someone must say what the team is giving up.

## Definition

A trade-off is a choice where improving one property worsens another, so you pick based on what your workload values most.

The axes you trade on most often: latency (how fast one request feels), throughput (how many per second), consistency or freshness (how current the data is), availability (whether it answers at all), durability (whether acknowledged data can be lost), cost (machines and money), and complexity (how hard it is to build and operate). A good answer names at least two axes and puts a number on each side.

Tiny example: caching a menu cuts a read from 40 ms to 2 ms, and in exchange a reader can see a price up to 30 seconds old. Fast, but possibly stale: that sentence is a trade-off.

### Classic trade-offs, one table

| Choice | You gain | You lose | Pick it when |
| --- | --- | --- | --- |
| Cache with a TTL | Latency and database load drop | Freshness: stale reads inside the TTL | Data changes slowly and staleness is tolerable, like menus |
| Read replicas (async) | Read throughput, analytics isolation | Read-your-own-write: replica lag shows old data | Reads dominate and brief lag is acceptable |
| Sharding by a key | Write and storage scale per node | Queries without the key scatter across shards; joins get hard | One database no longer fits the data or write rate |
| Queue between services | Bursts are absorbed, producers stay fast | The work happens later; ordering and duplicates need handling | The result is not needed in the same request |
| Database index | Reads on that column get fast | Writes slow down and storage grows | That column is read often, written rarely |
| Denormalizing data | One read returns everything, no join | Updates must touch copies; copies can disagree | Read shape is fixed and reads vastly outnumber writes |
| Synchronous call | Simple flow, immediate answer | Caller waits; callee failure becomes caller failure | The answer is needed now and the callee is reliable |

Which one should you pick? None of these is good or bad alone. The workload decides: how stale may data be, how much load, how much money, how big the team.

### A decision framework you can reuse

1. State the requirement with a number: "menu may be 30 seconds stale; seat status may not be stale at all."
2. List two or three real options, including doing nothing.
3. For each option, write the gain and the loss on the axes that matter, with numbers where you can.
4. Ask how each option fails: what breaks, who notices, how you recover.
5. Decide, and write the revisit trigger: "if hit rate drops below 50% or staleness complaints appear, we revisit."

Step 5 is what juniors skip. A trade-off is a bet on today's workload; the trigger says when the bet expires.

### Reversible vs one-way decisions

Some decisions are two-way doors: cheap to reverse. A cache TTL, a replica count, a feature flag, an instance size. Decide these fast, measure, adjust. Spending a week debating a TTL is itself a bad trade.

Others are one-way doors: reversing them is slow or painful. A public API shape clients already depend on, a shard key baked into stored data, the consistency promise made for money movement, a data format written by a million rows. These deserve slow thought, a written note, and sometimes a prototype, because the cost of being wrong is a migration, not a config change.

Honesty note: few decisions are literally irreversible. "One-way" means reversal cost is high enough that you should decide as if it were permanent.

### Cost and complexity are axes, not afterthoughts

Every option also spends money and team attention. Three replicas triple that database bill. A queue adds a system to monitor, back up, and debug at night. A design that saves 20 ms but needs a specialist to operate may be a net loss for a small team. In interviews, naming the operational cost ("one more system to run") signals senior thinking, as long as you also say when it is worth paying.

### Failure modes and their mitigations

Optimizing the wrong axis. Shaving latency on a report nobody waits for, while the checkout path times out. Mitigation: tie every optimization to a stated requirement and a number.

Premature trade. Adding sharding or a queue before the load exists, paying complexity for a problem you may never have. Mitigation: prefer the reversible, simpler option until measurement says otherwise.

A one-way door treated as two-way. Picking a shard key or public API casually, then paying a migration. Mitigation: slow down exactly where reversal is expensive; write the decision and its reason down.

Hidden cost. The gain is measured, the loss is not: cache hit rate celebrated, stale-price complaints uncounted. Mitigation: measure both sides after shipping, not only the side you optimized.

The trade flips at scale. What was right at 100 req/s (one database, no cache) is wrong at 10,000, and the reverse also happens. Mitigation: the revisit trigger from the framework, checked when load or team size changes.

## Example

### Estimation: the cache trade in numbers

Take 100 sequential reads. An origin read takes 40 ms; a cache hit takes 2 ms. No cache: 100 x 40 = 4,000 ms total read work. At an 80% hit rate: 80 x 2 + 20 x 40 = 160 + 800 = 960 ms, saving 3,040 ms. At 50%: 50 x 2 + 50 x 40 = 2,100 ms. Note what this number is: total work across 100 reads, not one user's wait. One user sees 2 ms on a hit or 40 ms on a miss; the average at 80% is 9.6 ms.

The loss side: with a 30-second TTL, a read arriving 10 seconds after the entry was cached is inside the TTL (10 < 30), so it is served from cache and can be up to 30 seconds stale. At age 30 or more, the entry expires and the read goes back to the origin.

### Scoring the decision in code

The same two options, cache or no cache, scored under two workloads. Scores are judgement inputs from 0 to 10; the weights are the workload talking. Guess first: does the winner change between the menu and the seat lock?

```java TradeoffDemo.java run
// Same options, different weights: the workload flips the decision.
public class TradeoffDemo {
    static double score(double wLatency, double wFresh, double wCost,
                        int latency, int fresh, int cost) {
        return wLatency * latency + wFresh * fresh + wCost * cost;
    }

    public static void main(String[] args) {
        int reads = 100, hitMs = 2, missMs = 40;
        for (int hitRate : new int[]{0, 50, 80, 95}) {
            int hits = reads * hitRate / 100;
            int total = hits * hitMs + (reads - hits) * missMs;
            System.out.println("hit rate " + hitRate + "% -> total " + total + " ms");
        }
        // Cache scores: latency 9, freshness 5, cost 7.
        // No cache:     latency 4, freshness 10, cost 9.
        System.out.printf("menu (latency-heavy): cache %.1f vs no cache %.1f%n",
                score(0.5, 0.2, 0.3, 9, 5, 7), score(0.5, 0.2, 0.3, 4, 10, 9));
        System.out.printf("seat lock (freshness-heavy): cache %.1f vs no cache %.1f%n",
                score(0.2, 0.7, 0.1, 9, 5, 7), score(0.2, 0.7, 0.1, 4, 10, 9));
    }
}
```

**Expected output**

```output
hit rate 0% -> total 4000 ms
hit rate 50% -> total 2100 ms
hit rate 80% -> total 960 ms
hit rate 95% -> total 390 ms
menu (latency-heavy): cache 7.6 vs no cache 6.7
seat lock (freshness-heavy): cache 6.0 vs no cache 8.7
```

The second program prices an index the same way: it saves 20 ms per read and costs 0.5 ms per write, at 1,000 writes per second. Guess where it stops paying.

```java IndexTradeoffDemo.java run
// An index trades write cost for read speed; volume decides.
public class IndexTradeoffDemo {
    public static void main(String[] args) {
        int writesPerSec = 1000;
        double writeCostMs = 0.5;   // extra cost per write
        double readSavingMs = 20;   // saved per read
        for (int readsPerSec : new int[]{50, 10}) {
            double saved = readsPerSec * readSavingMs;
            double paid = writesPerSec * writeCostMs;
            System.out.printf("reads %d/s: saved %.0f ms/s, paid %.0f ms/s, net %+.0f ms/s%n",
                    readsPerSec, saved, paid, saved - paid);
        }
    }
}
```

**Expected output**

```output
reads 50/s: saved 1000 ms/s, paid 500 ms/s, net +500 ms/s
reads 10/s: saved 200 ms/s, paid 500 ms/s, net -300 ms/s
```

## Dry run

The latency loop first: at 0% hits, all 100 reads pay 40 ms, total 4,000. At 80%, hits are 80, so 80 x 2 = 160 plus 20 misses x 40 = 800, total 960. At 95%, 95 x 2 = 190 plus 5 x 40 = 200, total 390: the last misses dominate, which is why hit-rate drops near the top hurt. Then the scoring: for the menu, weights favor latency (0.5), so cache scores 0.5x9 + 0.2x5 + 0.3x7 = 4.5 + 1.0 + 2.1 = 7.6 against no-cache 2.0 + 2.0 + 2.7 = 6.7, and cache wins. For the seat lock, freshness weight is 0.7, so cache scores 1.8 + 3.5 + 0.7 = 6.0 against 0.8 + 7.0 + 0.9 = 8.7, and no-cache wins. Nothing about the technology changed; the weights, meaning the requirement, flipped the answer. The scores themselves are judgement, not measurement: the code only makes the judgement explicit and comparable. The index program is the same shape: at 50 reads per second it saves 50 x 20 = 1,000 ms/s and pays 1,000 x 0.5 = 500 ms/s, net +500; at 10 reads it saves only 200 and still pays 500, net -300. Same index, opposite verdict, because volume changed.

## Common mistakes

- Naming only the upside: "cache makes it faster," with no staleness window mentioned.
- Reading 960 ms as one user's wait; it is total work over 100 reads, average 9.6 ms each.
- Caching freshness-critical data (seat locks, balances) to chase hit rate.
- Debating a reversible choice (a TTL) for days while rushing a one-way one (a shard key).
- Adding replicas, queues, or shards before the load exists, paying complexity early.
- Never revisiting: the workload changed, the old trade stayed.

## Summary

- **Gain, loss, condition.** A trade-off answer states what improves, what worsens, and when each side wins, with numbers.
- **Axes.** Latency, throughput, freshness, availability, durability, cost, and complexity are the currencies; the workload sets the exchange rate.
- **Framework.** Requirement with a number, real options, gain and loss per option, failure case, decision plus revisit trigger.
- **Door type sets speed.** Reversible decisions (TTL, replica count) go fast; one-way ones (public API, shard key) get slow thought.
- **Same tech, opposite answers.** Cache wins for the menu (7.6 vs 6.7) and loses for the seat lock (6.0 vs 8.7) because the weights differ.

Next, the api-design chapter applies this thinking to the contract clients depend on, where changes are hardest to reverse.

## Practice

1. A cache hit takes 3 ms, an origin miss 50 ms. For 200 reads at a 90% hit rate, what is the total read work, and what is it with no cache?

:::answer
Hits are 180, misses 20. Total: 180 x 3 + 20 x 50 = 540 + 1,000 = 1,540 ms. No cache: 200 x 50 = 10,000 ms. The saving is 8,460 ms of total work; one user still sees either 3 ms or 50 ms, average 7.7 ms.
:::

2. Classify each decision as two-way or one-way, with one line each: cache TTL of 60 seconds; the shard key for user data; adding a read replica; the public API's field names.

:::answer
TTL: two-way, a config change. Shard key: one-way, changing it means moving stored data. Read replica: two-way, add or remove it as load changes. Public API field names: one-way, clients already depend on them, so renaming breaks them.
:::

3. A table gets 1,000 writes per second and 50 reads per second on a column. A teammate wants an index on that column "for speed." Use the trade-off frame to respond.

:::answer
Gain: 50 reads per second get faster. Loss: every one of the 1,000 writes per second must also update the index, plus storage grows. With writes outnumbering reads 20 to 1, the loss likely outweighs the gain unless those reads are on a critical path with a latency requirement. Ask for the read latency number first; that requirement decides.
:::

4. Your team added a queue to absorb bursts. Name the gain, two losses, and a revisit trigger.

:::answer
Gain: producers stay fast during spikes and work is not dropped. Losses: results arrive later, so users may not see their change immediately; and the queue is one more system to monitor, with duplicates and ordering to handle. Revisit trigger: if queue wait regularly exceeds the freshness the product promises, or bursts stop happening, re-examine whether the queue still pays.
:::

## Interview Q&A

:::qa
How do you state a trade-off clearly in an interview?
---
Say: "I name the gain, the loss, and a number for each. Caching the menu at an 80% hit rate cuts 100 reads from 4,000 ms to 960 ms of total work. In exchange, reads can be up to 30 seconds stale, which is fine for a menu and not for a seat lock."
:::

:::qa
When is caching the wrong choice?
---
Say: "When freshness matters more than latency: seat locks, balances, anything where a stale answer causes a wrong action. Also when the hit rate would be low, because then you pay the complexity and staleness for little speed. I cache stale-tolerant, read-heavy data first."
:::

:::qa
What is a one-way door decision? Give an example.
---
Say: "A decision that is expensive to reverse, so I decide slowly. A shard key or a public API shape is one-way because changing it means migrating data or breaking clients. A cache TTL is two-way, so I decide it fast and adjust from measurement."
:::

:::qa
Give a trade-off that is not caching.
---
Say: "Async read replicas raise read throughput and isolate analytics from the primary. The cost is replication lag, so a user may briefly not see their own write. If that matters, I route that user's reads to the primary for a short window."
:::

:::qa
How do cost and complexity enter your decision?
---
Say: "Every option spends money and team attention, not just milliseconds. Three replicas triple that bill, and a queue is one more system to run at night. For a small team I prefer the simpler option until measurement shows the load needs more."
:::

## Problems

Read these official references on HTTP caching, replication trade-offs, and Redis eviction/TTL policies:

1. [HTTP Caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)
2. [HTTP Cache-Control Header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
3. [Redis Client-Side Caching](https://redis.io/docs/latest/develop/use/client-side-caching/)
4. [Redis Key Expiration (EXPIRE)](https://redis.io/docs/latest/commands/expire/)
5. [PostgreSQL Streaming Replication](https://www.postgresql.org/docs/current/warm-standby.html#STREAMING-REPLICATION)
6. [CloudFront Cache Behavior](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Expiration.html)

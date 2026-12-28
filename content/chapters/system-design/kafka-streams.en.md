---
title: "Kafka and event streams"
slug: kafka-streams
section: system-design
description: "Per-partition ordering, consumer groups and rebalances, state stores with changelogs, windowing with grace periods, and the exact scope of Kafka exactly-once."
tags: [kafka, partition, lag, rebalance, exactly-once]
code: java
interview:
  prompt: "Order events for the same customer must stay in order while consumers scale out, and a late event arrives after its minute window closes. In 90 seconds: how do partitions, groups, and grace periods behave?"
  junior: "I will put all order events in one Kafka topic and add consumers to process faster. Kafka keeps messages in order, and late events can be processed when they arrive."
  senior: "Key records by customer so the same key lands on one partition and order holds there, knowing 8 partitions cap a consumer group at 8 active consumers and a 9th sits idle. Rebalances move partitions, so I prefer cooperative rebalancing and idempotent processing to survive redelivery. Windows use event time with a grace period, say 60-second windows plus 10 seconds, after which late events are dropped or side-output. Retention is a bill: 10,000 events per second at 500 bytes is about 432 GB a day before replication."
---

## Why it matters

A bank passbook never erases an old entry when you read it; new entries only append at the end, and anyone can re-read the page later. A Kafka topic works the same way, except the passbook is split into several numbered pages that different readers can read in parallel.

That split is where every hard question lives: ordering holds on one page, not across pages, and parallelism stops at the number of pages. Where you'll see this in a real job: order and payment events that several teams consume independently and replay after a bug.

## Definition

**Kafka** is a distributed, append-only log. A **topic** is a named log, split into **partitions**. Each partition is an ordered sequence of records, and each record has an **offset**, its position inside that one partition. Producers append records; consumers read them and remember their offset. Records stay until a retention limit (time or size) removes them, so a consumer can rewind and **replay** — unlike a queue, where an acknowledged message is usually deleted (you will learn this in the queues chapter).

A record usually carries a **key**, such as a customer id, and the producer routes by key: same key, same partition, order kept there. Real Kafka hashes the key bytes; this chapter uses the lesson model `key % partitions` so you can compute by hand. With 8 partitions, key 42 goes to partition 2 because 42 % 8 = 2.

The golden rule of this chapter: **ordering is per-partition, never global.** Two records on different partitions have no defined order between them. If one customer's updates must stay in sequence, that customer must be the key. If you need one global order for everything, you are asking for one partition — and giving up parallel consumption.

A **consumer group** is a set of consumers sharing one topic. Inside one group, each partition is assigned to at most one consumer at a time, which is what protects per-partition order while reading in parallel. A second group has its own offsets and reads independently. **Consumer lag** is `log end offset - consumer offset`: a log end of 100 and a consumer offset of 88 leave a lag of 12 records.

### Trade-offs: partitioning and delivery choices

| Row | No key (round-robin / sticky) | Keyed by customer id | One partition |
| --- | --- | --- | --- |
| Ordering | None you can rely on per customer | Per customer, inside one partition | Global, for the whole topic |
| Parallelism | Up to the partition count | Up to the partition count, but one hot customer caps at one consumer | One active consumer per group |
| Load balance | Even spread across partitions | Even only if keys are well spread; a celebrity key heats one partition | No spread at all |
| Common pitfall | Assuming arrival order equals event order | Changing partition count later and splitting a key's history | Choosing it for safety, then hitting the throughput ceiling |

Which one should you pick? Key by the entity whose order you must preserve — customer, order, account. The partition count is also your parallelism ceiling: 8 partitions support at most 8 active consumers per group, and a 9th sits idle. Adding partitions later raises the ceiling but changes `key % partitions`, so new records for key 42 can land elsewhere than its old records, splitting that key's order until the old ones are consumed.

### Rebalances: eager vs cooperative

When a consumer joins, leaves, crashes, or misses heartbeats, the group **rebalances**: partitions are reassigned among the survivors. In the old **eager** protocol every consumer revokes all its partitions first, so the whole group stops — a stop-the-world pause — even if only one partition moves. In **cooperative sticky** rebalancing, consumers revoke only the partitions being reassigned, in incremental rounds, so most of the group keeps working; sticky also tries to return partitions to their previous owner, which matters for state (below).

### Exactly-once: the exact scope

Kafka's **exactly-once semantics** combine an idempotent producer (retries do not duplicate a record within a producer session) with transactions and consumers reading only committed records (`read_committed`). The scope is precise: **Kafka-to-Kafka only.** A consume-transform-produce step — read from topic A, write to topic B, commit the offset — can be made atomic inside Kafka. The moment the step also writes to an external database, sends an email, or charges a card, that side effect is outside the transaction and can still happen twice on a retry. For external systems you still need an idempotent consumer or an outbox (you will learn this in the delivery-guarantees and event-driven chapters). Saying "Kafka gives exactly-once" without the scope is the classic interview trap.

### State stores, changelogs, and windows

Stream processing (Kafka Streams) often needs memory: counts per customer, joins, aggregates. A **state store** keeps it locally on the instance, backed by a **changelog topic** recording every change. If the instance dies, its replacement restores by replaying the changelog — correct, but a large store means a long restore. Standby replicas keep a warm copy to shorten that gap.

Aggregates over time use **windows** (for example, 60-second tumbling windows) on event time, not arrival time. A **grace period** says how long after a window ends a late event still counts; later than that, it is dropped. Longer grace is more correct and more delayed: results are not final until it expires.

### Failure modes and their mitigations

**Rebalance storm.** A slow consumer misses its poll deadline, gets expelled, rejoins, and triggers another rebalance. Mitigation: cooperative sticky assignment, static membership for planned restarts, poll timeouts matched to real processing time, and committing offsets only after processing so replays duplicate instead of losing records.

**Hot partition.** One key produces most of the traffic, so one partition and one consumer saturate while others idle. Hashing cannot spread one key. Mitigation: salt the key into sub-keys if per-key order can be relaxed, or isolate the heavy tenant; both trade ordering simplicity for spread.

**Growing lag.** Lag that grows every minute means consumption is slower than production. Mitigation: add consumers up to the partition count, process faster, or add partitions — knowing the key-remapping cost. Past the ceiling, more consumers do nothing.

**Long state restore.** A failed instance's replacement replays a huge changelog while its partitions wait. Mitigation: standby replicas, smaller state (expire old keys), and sticky assignment so a returning instance reuses its local store.

## Example

### Estimation: storage and lag

Suppose 10,000 events per second of 500 bytes each: 10,000 × 500 × 86,400 = 432 GB per day before compression. Replication factor 3 makes it about 1.3 TB per day of retention, so seven days means roughly 9 TB stored. Retention is a storage bill, not a free replay button.

Lag drains only at the net rate. A lag of 12 records with a consumer reading 4 records per second and no new arrivals drains in 12 / 4 = 3 seconds. If producers keep adding 1 record per second, the net drain is 4 − 1 = 3 per second and the same lag takes 12 / 3 = 4 seconds. If arrivals match consumption, lag never drains at all.

### Routing and lag in code

This program routes five keys by `key % 8` and computes the lag from the lesson numbers. Guess first: which partition receives two of the five keys?

```java PartitionLagDemo.java run
// Lesson routing model: key % partitions, plus lag arithmetic.
public class PartitionLagDemo {
    public static void main(String[] args) {
        int[] keys = {42, 40, 7, 42, 15};
        int partitions = 8;
        for (int key : keys) {
            System.out.println("key " + key + " -> partition " + (key % partitions));
        }
        int logEnd = 100;
        int consumerOffset = 88;
        int lag = logEnd - consumerOffset;
        System.out.println("lag = " + lag + " records");
        System.out.println("drain at net 3/s = " + (lag / 3) + " seconds");
    }
}
```

**Expected output**

```output
key 42 -> partition 2
key 40 -> partition 0
key 7 -> partition 7
key 42 -> partition 2
key 15 -> partition 7
lag = 12 records
drain at net 3/s = 4 seconds
```

The second program is a simplified model of one 60-second window with a 10-second grace period. An event counts if it arrives while stream time is at most window end + grace; later than that, it is dropped.

```java WindowGraceDemo.java run
// Simplified grace model: accept while streamTime <= windowEnd + grace.
public class WindowGraceDemo {
    public static void main(String[] args) {
        int windowEnd = 60;
        int grace = 10;
        // Each row: event time, arrival stream time, amount.
        int[][] events = {{5, 5, 10}, {35, 35, 20}, {65, 65, 7}, {58, 65, 5}, {50, 75, 9}};
        int windowSum = 0;
        int nextWindowSum = 0;
        int dropped = 0;
        for (int[] e : events) {
            int eventTime = e[0];
            int streamTime = e[1];
            int amount = e[2];
            if (eventTime < windowEnd) {
                if (streamTime <= windowEnd + grace) {
                    windowSum += amount;
                    System.out.println("t=" + eventTime + " accepted into window [0,60)");
                } else {
                    dropped++;
                    System.out.println("t=" + eventTime + " dropped, grace expired");
                }
            } else {
                nextWindowSum += amount;
                System.out.println("t=" + eventTime + " accepted into window [60,120)");
            }
        }
        System.out.println("window [0,60) sum = " + windowSum);
        System.out.println("window [60,120) sum = " + nextWindowSum);
        System.out.println("dropped = " + dropped);
    }
}
```

**Expected output**

```output
t=5 accepted into window [0,60)
t=35 accepted into window [0,60)
t=65 accepted into window [60,120)
t=58 accepted into window [0,60)
t=50 dropped, grace expired
window [0,60) sum = 35
window [60,120) sum = 7
dropped = 1
```

## Dry run

Routing: 42 % 8 = 2, 40 % 8 = 0, 7 % 8 = 7, the second 42 again lands on partition 2 — that repeat is the ordering guarantee working — and 15 % 8 = 7. Partition 2 holds both key-42 records in append order; partition 7 holds keys 7 and 15, whose relative order says nothing about key 42. Lag is 100 − 88 = 12, and at a net drain of 3 per second it clears in 4 seconds.

In the window program, t=5 and t=35 land in [0,60) on time; t=65 opens [60,120) and pushes stream time to 65. The late t=58 still counts because 65 is at most 60 + 10, making the first window 10 + 20 + 5 = 35. The t=50 event arrives at stream time 75, past 70, so it is dropped and its 9 never counts — the price of ever finalizing results.

## Common mistakes

- Claiming global ordering across a topic; order exists only inside one partition.
- Saying "Kafka is exactly-once" for a flow that also writes a database or sends email — that side effect is outside the transaction.
- Adding consumers past the partition count and expecting more parallelism; the extras sit idle.
- Increasing partitions casually, then wondering why a key's old and new records are on different partitions.
- Committing offsets before processing, turning a crash into lost records instead of duplicates.
- Setting grace to zero for late-arriving data, then silently dropping valid events.

## Summary

- **Per-partition ordering.** Same key, same partition, ordered there; across partitions there is no order.
- **Partition count is the ceiling.** It caps parallel consumers per group, and changing it remaps keys.
- **Lag is a number.** Log end minus consumer offset, draining only at the net rate.
- **Rebalances pause work.** Eager revokes everything; cooperative sticky revokes only what moves.
- **Exactly-once is Kafka-to-Kafka.** External side effects still need idempotency or an outbox.

Next, the backpressure-dlq chapter shows what to do when consumers cannot keep up and poison records keep failing.

## Practice

1. On an 8-partition topic using the lesson model, which partitions receive key 99 and key 100?

:::answer
99 % 8 = 3, so partition 3. 100 % 8 = 4, so partition 4. In real Kafka the key bytes are hashed instead, but the same key still always lands on the same partition while the count is unchanged.
:::

2. A topic has 12 partitions and one consumer group runs 15 consumers. The log end is 500, a consumer offset is 460, consumption is 10 records per second, and production adds 6 per second. How many consumers are idle, what is the lag, and how long until it drains?

:::answer
At most 12 consumers can hold a partition, so 3 sit idle. Lag is 500 − 460 = 40 records. Net drain is 10 − 6 = 4 per second, so draining takes 40 / 4 = 10 seconds, assuming those rates hold.
:::

3. A Kafka Streams job reads orders, writes a summary topic, and also sends a confirmation email per order, with transactions enabled. A retry sends the email twice. Is Kafka broken?

:::answer
No. Exactly-once covers the Kafka-to-Kafka part: input offset, output topic, and transaction commit atomically. The email is an external side effect outside the transaction, so it needs its own idempotency key or an outbox-style design.
:::

4. A window is [120,180) with a 15-second grace period. An event with event time 175 arrives at stream time 200. Does it count?

:::answer
No. The window accepts late events until 180 + 15 = 195. Arrival at stream time 200 is past that, so the event is dropped from this window.
:::

5. Your group rebalances every few minutes and processing stalls each time. Name two fixes and say what each one changes.

:::answer
Switch to cooperative sticky assignment so only moving partitions are revoked instead of the whole group stopping. Also fix the trigger: raise the poll timeout or speed up processing so slow consumers are not expelled, and use static membership so planned restarts do not rebalance at all.
:::

## Interview Q&A

:::qa
Where does ordering live in Kafka?
---
Say: "Ordering is per-partition only, never global across a topic. I key records by the entity whose order matters, so its records append to one partition in sequence. Different keys interleave freely, and that is the price of parallel consumption."
:::

:::qa
What limits consumer parallelism?
---
Say: "The partition count. Inside one group each partition goes to at most one consumer, so 8 partitions support at most 8 active consumers and the rest idle. Adding partitions raises the ceiling but remaps keys, so I size partitions generously at creation."
:::

:::qa
Eager vs cooperative rebalancing?
---
Say: "Eager revokes every partition from every consumer, so the group stops processing even if one partition moves. Cooperative sticky revokes only the partitions being reassigned, in incremental rounds, so the rest keep working. Sticky also tries to return partitions to their previous owner, which protects local state."
:::

:::qa
What does Kafka exactly-once actually cover?
---
Say: "Kafka-to-Kafka only: consume, transform, produce, and commit offsets atomically, with consumers reading committed records. A database write or email in the same step is outside the transaction and can duplicate on retry. For those I add an idempotent consumer or an outbox."
:::

:::qa
How do state stores survive a crash?
---
Say: "The store is local for speed, and every change is also written to a changelog topic in Kafka. A replacement instance restores by replaying that changelog, which is correct but can be slow for large state. Standby replicas keep a warm copy to shorten restore."
:::

:::qa
What is a grace period in windowing?
---
Say: "Windows use event time, and events can arrive late. The grace period is how long after a window ends a late event still counts; after that it is dropped. Longer grace means more correct results that finalize later."
:::

## Problems

Official docs behind this course:

1. [Amazon MSK (Kafka) partitions and consumers](https://docs.aws.amazon.com/msk/latest/developerguide/what-is-msk.html)
2. [Amazon Kinesis Data Streams shards](https://docs.aws.amazon.com/streams/latest/dev/key-concepts.html)
3. [Redis Streams consumer groups](https://redis.io/docs/latest/develop/data-types/streams/)
4. [PostgreSQL write-ahead logging (WAL)](https://www.postgresql.org/docs/current/wal-intro.html)
5. [PostgreSQL logical decoding](https://www.postgresql.org/docs/current/logicaldecoding-explanation.html)
6. [JSON Media Type (RFC 8259)](https://www.rfc-editor.org/rfc/rfc8259.html)

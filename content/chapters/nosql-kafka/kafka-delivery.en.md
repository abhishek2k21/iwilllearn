---
title: "Three kinds of delivery"
slug: kafka-delivery
section: nosql-kafka
description: "A commit first can lose a message. Work first can repeat a message. The same payment id is ignored the second time."
tags: ["kafka", "delivery", "commit", "idempotent"]
code: none
template: concept
interview:
  prompt: "A payment consumer crashes after charging the card but before committing the offset, and the message returns. In 90 seconds: which delivery guarantee do you pick and how do you stop a double charge?"
  junior: "I will enable exactly-once in Kafka and auto-commit, so each payment is processed one time only and no duplicate charge can happen."
  senior: "For payments I pick at-least-once: enable.auto.commit false, do the work, then commitSync, because committing first can lose a payment on crash. The redelivery is made harmless by an idempotent effect: the payment id is a primary key in the database, so the second delivery finds pay-12 already charged and returns, unlike an in-process set that dies on crash. Producer side uses acks all with min.insync.replicas 2 of 3 so a leader loss cannot drop acknowledged writes, and Kafka exactly-once covers Kafka-to-Kafka, not your external database charge."
---

## Why it matters

A consumer reads a message, writes the payment, and then commits its offset. If the commit happens first and the process crashes before the write, the message is lost; if the write happens first and the crash hits before the commit, the message arrives again and `pay-12` must not charge the customer twice. Interviewers routinely ask about at-most-once, at-least-once, and idempotent processing, and in production you pair `acks=all` on the producer with calling `commitSync` only after the work succeeds.

Where you'll see this in a real job: a payment consumer that charges first, commits after, and ignores a repeated payment ID.

## Definition

Think of a courier who needs a signature. Signing before you open the parcel can lose the goods; opening first and signing after can make the courier come twice. Delivery semantics are the same choice: commit the offset before the work, or do the work first and accept a repeat.

Delivery semantics describe how many times a message's side effect takes place. *At-most-once* commits the offset before processing, so a crash can drop a message without ever repeating it; *at-least-once* processes first and commits afterward, so the commit order does not lose it, though it may repeat and retention can still expire it; and an *idempotent* effect ensures a duplicate delivery performs no extra work.

For example, the first delivery writes `pay-12`, while a second delivery finds that ID already recorded and ignores it.

## How it works

### The order of the commit

Setting `enable.auto.commit=true` commits offsets automatically after `poll`, often before your processing finishes, so a crash in that window loses the message—giving you at-most-once behavior. Setting `enable.auto.commit=false` disables auto-commit so you can record the payment first and then call `commitSync`. If the process crashes before `commitSync`, the broker redelivers that offset on restart, giving you at-least-once delivery where messages can repeat but are not lost.

On the producer side, `acks=all` waits for the replicas currently in sync, which is only strong with the right `min.insync.replicas` (the math is below). By contrast, `acks=0` returns immediately and risks losing messages before they even reach the broker.

### Ignore the second time

Because at-least-once delivery can send duplicates, the consumer tracks processed IDs such as `pay-12` in a set or a database primary key. When a duplicate arrives, the lookup finds the existing ID and skips the side effect—the first delivery charges the account, and the second returns immediately. That is idempotency. Even a broker's "exactly-once" setting is still tied to your database commit; a Kafka flag alone cannot prevent your database from writing twice.

In Spring Boot, those two safeguards are `enable-auto-commit: false` and `acks: all`, paired with a Java consumer that calls `commitSync` only after the database write succeeds.

| | At most once | At least once | Idempotent effect |
| --- | --- | --- | --- |
| What it is | Commit first | Work first | The second time does no new work |
| Syntax | auto commit true | `commitSync` after the work | Remember the payment id |
| When to use | Loss is acceptable | Loss is not acceptable | Money, stock |
| Speed or memory | Less waiting | A duplicate is possible | A store for one key |
| Common pitfall | Losing a payment | Charging twice | Trusting only the Kafka setting |

Which one should you pick? For payments, use at-least-once delivery and deduplicate retries by payment ID.

Calling `commitSync` once per batch is fine as long as every record in that batch has been written; committing after every single record adds broker overhead, though it shrinks the crash window. The `200` ms `poll` timeout here is just for the sample—in production you tune it to your load. Replace the in-memory `seen` set with a unique constraint in your database, such as `payments(id primary key)`, so a duplicate insert fails safely and acts as the ignore guard. Coordinating a Kafka transaction with a database transaction is a heavier design; the guarantee in this chapter is simpler and practical: do the work first, commit second, and block duplicates with a key. Also keep batch processing time well below `max.poll.interval.ms` so the group does not trigger a rebalance and redeliver in-flight records.

### acks, ISR, and min.insync.replicas: the durability math

Each partition has one leader replica and follower replicas. Followers that are caught up form the in-sync replicas, the ISR. The producer setting `acks` decides what the leader waits for: `acks=0` waits for nothing, so a broker or network failure can lose the message silently. `acks=1` waits for the leader only; if the leader dies before followers copy the record, a new leader without that record can be elected and the acknowledged message is lost. `acks=all` waits for every replica currently in the ISR.

That last phrase matters. With replication factor 3 and `min.insync.replicas=2`, a write with `acks=all` needs at least 2 ISR copies: one broker can be down and writes still succeed, but with two brokers down the producer gets an error instead of a false success. With `min.insync.replicas=1`, `acks=all` can succeed on the leader alone when followers fall out of the ISR, which is barely stronger than `acks=1`. Durability is the pair (`acks=all`, `min.insync.replicas` at least 2), not either setting alone. Also keep unclean leader election off for money topics: electing an out-of-sync follower restores availability but can drop acknowledged records.

### Exactly-once has a scope

Kafka exactly-once is real but bounded. The idempotent producer stops retry duplicates inside Kafka using a producer ID and per-partition sequence numbers. Transactions plus `isolation.level=read_committed` make a consume-process-produce loop atomic when the output and the offsets both live in Kafka. Neither mechanism can roll back your database, send an email once, or charge a card once, because those systems are outside the Kafka transaction. For an external system you still need deduplication by a stable ID, as this chapter shows, or the outbox pattern: write the business row and an outbox row in one database transaction, then publish from the outbox and mark it sent, accepting that publishing can repeat and consumers deduplicate.

Schema changes interact with delivery too: a consumer that cannot parse a new schema version will fail, not commit, and redeliver the same record forever. A dead-letter topic plus a schema registry compatibility check (topics chapter) turns that poison record into an alert instead of a stuck partition.

### Failure modes and fixes

| Failure | What happens | Mitigation |
| --- | --- | --- |
| `acks=1` and leader crashes | Acknowledged record missing on the new leader | `acks=all` with `min.insync.replicas=2` and replication factor 3 |
| Two of three brokers down, min ISR 2 | Writes fail with not-enough-replicas errors | This is the safe failure; alert and restore brokers instead of lowering the minimum blindly |
| Crash after database write, before commit | Record redelivers and the charge repeats | Deduplicate on a database primary key or unique constraint |
| Poison record that never parses | Same offset retries forever, partition stalls | Schema checks, bounded retries, and a dead-letter topic |
## Example

Guess first: if auto commit is true and the process dies in the middle, does the message survive?

```yaml
spring:
  kafka:
    producer:
      acks: all
    consumer:
      enable-auto-commit: false
      group-id: billing
```

The consumer commits after the work.

```java
ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(200));
for (ConsumerRecord<String, String> record : records) {
    String paymentId = record.key();
    if (seen.add(paymentId)) {
        ledger.charge(paymentId);
        System.out.println("charged " + paymentId);
    } else {
        System.out.println("ignored " + paymentId);
    }
}
consumer.commitSync();
```

Sample when `pay-12` arrives twice:

```output
charged pay-12
ignored pay-12
```

`seen.add` is true the first time, so the charge runs. It is false the second time, so the call is ignored. `commitSync` runs after both. If the crash is after the charge and before the commit, `pay-12` arrives again and `seen` ignores it, when that memory is in the database. A set that lives only in the process dies on a crash. In production the id should be a primary key in the database.

Try it yourself. Put `commitSync` before `charge` and let the process die in the middle. What happens to the message?

:::answer
The offset is already committed and the work did not happen. The broker does not send that message again. The payment is lost. That is at most once. Charge first, then commitSync.
:::

## Common mistakes

- Leaving `enable.auto.commit=true` when you are writing a payment.
- Running `commitSync` before the work.
- Stopping a duplicate with an in-memory set that dies on a crash.
- Setting `acks=0` on a money topic.
- Treating a Kafka setting as the fix for a double write in the database.

## Summary

- **At most once.** A commit first means a crash can lose the message.
- **At least once.** `commitSync` is after the work, so the message can repeat.
- **acks.** `all` holds the producer until the replicas have written.
- **Id.** The second time, `pay-12` is already in `seen` and the charge does not run.
- **Store.** The memory should be a database key, not only a process set.

The next chapter is How to choose a store, where a balance goes in a table, a menu in a document, a session in a key, and events in a log.

## Practice

1. A topic has replication factor 3, `min.insync.replicas=2`, and producers use `acks=all`. Two brokers go down. Do writes succeed, fail, or succeed with weaker durability?

:::answer
Writes fail. Only one replica remains in sync, which is below the minimum of 2, so the producer gets a not-enough-replicas error instead of a false success. That failure is the point of the setting: it trades availability for durability.
:::

2. Your service writes an order row to PostgreSQL and must publish `order-created` to Kafka. The process can crash between the two. Design the fix and name the duplicate that can still happen.

:::answer
Use the outbox pattern: write the order row and an outbox row in one database transaction, then a publisher sends the outbox row to Kafka and marks it sent. A crash after sending but before marking can publish the same event twice, so consumers deduplicate by order ID. The database write and the publish are never one atomic step.
:::

## Interview Q&A

:::qa
What is the difference between at most once and at least once?
---
At most once commits first. A crash can lose the message and does not repeat it. At least once does the work first and calls commitSync later. On a crash the message comes again. It is not lost. For a payment, pick the second, and ignore the second delivery by id.
:::

:::qa
Why is enable.auto.commit false?
---
True commits the offset after poll, before the charge. A crash in that window loses the payment. False lets you call commitSync yourself, after the ledger has been written. The order is charge, then commit.
:::

:::qa
What is an idempotent effect?
---
The second delivery does no new work. pay-12 is charged the first time. The second time the same key is found and the method returns. The memory should be a primary key in the database. A local set in the process dies on a crash and does not stop the second charge.
:::

:::qa
How does Kafka exactly once save the database?
---
acks and commit alone do not stop the database from writing twice. You make the payment id a key in the ledger. The second delivery stops on that key. A Kafka transaction feature is a separate question. The key for the effect still has to live in your database.
:::

**Say it in the interview:** "At-least-once plus idempotent processing is the practical default; exactly-once in Kafka covers Kafka-to-Kafka flows." "Durability needs acks=all together with min.insync.replicas of at least 2." 

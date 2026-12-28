---
title: Delivery guarantees
slug: delivery-guarantees
section: system-design
description: "A lost acknowledgement is indistinguishable from a lost message, so retries duplicate and no-retry loses. At-least-once plus an idempotent consumer is the production default; exactly-once is effectively-once, scoped by the dedup window."
tags: [delivery, retry, idempotency, dedup]
code: java
interview:
  prompt: "A payment message times out after the debit may have committed. In 90 seconds: do you retry, and how do you promise the customer is charged exactly once in effect?"
  junior: "I will retry the message until the broker confirms delivery, because losing a payment is worse. The broker's exactly-once feature should prevent duplicate charges."
  senior: "A lost ack looks identical to a lost message, so I choose at-least-once delivery plus an idempotent consumer: 1 send and 2 retries can deliver 3 times, but recording the message id in the same transaction as the debit makes the effect happen once. The dedup window is the real scope, so its TTL must outlive retention and DLQ replay; at a million messages a day and 64 bytes per key, 30 days is about 1.92 GB before overhead. External effects go after commit with the provider idempotency key."
---

## Why it matters

A courier knocks, hands over a parcel, and asks for a signature. If the signature slip is lost on the way back, the sender cannot tell whether the parcel arrived or vanished. Sending again risks two parcels; never sending again risks zero. Every message system lives inside that same uncertainty, because an acknowledgement can be lost just like a message.

So the design question is never "will it arrive exactly once?" It is "which failure do we prefer, loss or duplication, and who absorbs it?" Moving money must never run twice; dropping one sample metric is usually fine. The interviewer listens for that trade-off stated plainly. Where you'll see this in a real job: payments, emails, webhooks, and every retry button you will ever wire up.

## Definition

A delivery guarantee says what may happen to a message between sender and consumer. At-most-once means the message is attempted once and may be lost, but never duplicated. At-least-once means the sender retries until acknowledged, so the message should arrive, but may arrive more than once. Exactly-once delivery over an unreliable network is not something a transport can promise on its own; what production systems build is effectively-once: at-least-once delivery plus a consumer that detects duplicates and applies the side effect only once.

Tiny example: one send plus one retry after a timeout can produce two deliveries of the same message. If the consumer records the message id in the same transaction as the debit, the second delivery is recognized and skipped, so deliveries are 2 and debits are 1.

### The three guarantees, one table

| Row | At-most-once | At-least-once | Effectively-once |
| --- | --- | --- | --- |
| Mechanism | Send once, retry = 0, ack before work | Retry on timeout, ack after work commits | At-least-once plus dedup key checked with the effect |
| Loss risk | Yes: a drop or crash loses the message | Low: retries continue until ack, DLQ, or retention expiry | Same as at-least-once |
| Duplicate risk | None from retries | Yes: 1 send + 1 retry can deliver twice | Deliveries duplicate; side effects do not, inside the dedup window |
| Cost | Cheapest; no state | Retries, duplicate handling | Dedup store, stable ids, transactional check |
| When to use | Sample metrics, heartbeats, loss-tolerant telemetry | Emails, indexing, notifications, most jobs | Payments, inventory, ledger entries |
| Common pitfall | Believing 1 attempt proves processing | Handler that charges twice on redelivery | Claiming the broker alone provides it |

Which one should you pick? At-least-once with an idempotent consumer is the production default. Drop to at-most-once only when loss is provably harmless, and pay for effectively-once where a duplicate effect costs money or correctness.

### Why transport alone cannot promise exactly-once

The sender's problem is information, not effort. After a timeout, two worlds look identical: the message was lost, or the message arrived and the acknowledgement was lost. Retrying fixes the first world and duplicates in the second; not retrying does the reverse. No broker feature removes that ambiguity for an effect outside the broker, because the broker cannot atomically commit your database debit and its own acknowledgement together.

Broker features still help, inside their scope. A FIFO queue's deduplication window suppresses duplicate sends for a few minutes; a streaming platform's transactions can make read-process-write atomic inside that platform (you will learn this in the kafka-streams chapter). Neither covers an email sent or a payment API called outside the transaction. Name the scope every time: exactly-once where, for which effect, inside which window.

### Ack timing decides the failure you get

If the consumer acknowledges before doing the work and then crashes, the broker has already forgotten the message: that is at-most-once behaviour, whatever the brochure says. If the consumer acknowledges after committing the work and crashes before the ack lands, the broker redelivers: at-least-once, and the handler must be safe to run again. The same logic applies at the producer: retrying a send whose acknowledgement timed out can enqueue the message twice, so the producer needs a stable message id that survives retries, not a fresh id per attempt.

In a queue, one competing consumer receives each message (the queues chapter); in pub/sub, each subscription gets its own copy and its own retry path. The guarantee question is per path either way: can this path lose, can it duplicate, and does this consumer skip duplicates?

### The dedup store and its window

Effectively-once stands on a deduplication store: a table of processed message ids with a unique constraint. The consumer inserts the id and applies the effect in one database transaction. If the insert conflicts, this delivery is a duplicate: skip the effect and acknowledge. The insert and the effect must commit together; recording the id first and crashing before the debit would lose the effect while claiming it happened.

The store cannot keep ids forever, so entries expire after a TTL — and that window is the honest limit of the guarantee. A redelivery inside the window is absorbed; a replay after expiry, such as a dead-letter message re-driven ten days later against a seven-day TTL, runs the effect again. Size the TTL beyond the longest possible redelivery horizon: broker retention, retry schedule, and your own DLQ replay practice (you will learn this in the backpressure-dlq chapter). Also choose the key carefully: a stable producer-assigned message id, not a hash of the payload, because two legitimate identical payments would collide and the second would be wrongly skipped.

### Failure modes and their mitigations

**Acknowledgement lost after success.** Work committed, ack vanished, broker redelivers. Mitigation: dedup check in the same transaction as the effect, so the repeat is skipped.

**Dedup recorded, effect lost.** Id stored in one transaction, debit in another, crash between them. Mitigation: one transaction for both, or an outbox-style record (the event-driven chapter) so the claim and the effect commit together.

**Key regenerated per retry.** Each attempt looks like a new message, so dedup never fires. Mitigation: generate the id once at the producer and reuse it across retries; pass it as the idempotency key to external APIs too.

**TTL shorter than replay horizon.** A DLQ message replayed after dedup entries expired applies its effect twice. Mitigation: TTL longer than retention plus replay practice, and a warning in the replay runbook.

**External effect outside the transaction.** The debit is deduped but the confirmation email is sent before the commit, so a retry sends it again. Mitigation: send external effects after commit from a recorded intent, with the provider's idempotency key where one exists; accept that some providers offer none and design the message to be harmless if repeated.

**Poison message retried forever.** At-least-once without a bound loops on a message that always fails. Mitigation: maximum retries into a DLQ, with an alarm.

## Example

### Estimation: deliveries, effects, dedup storage

Attempts are arithmetic: 1 send plus 2 retries is up to 3 deliveries, and without dedup up to 3 effects; with dedup, still 1 effect. Storage is arithmetic too: at 1,000,000 messages per day and about 64 bytes per stored key, 30 days of dedup entries is roughly 1.92 GB of raw key data, before index and row overhead, which in practice adds noticeably more. State it as a floor, not a promise.

The consumer side in real SQL looks like this. This page does not run a database server, so treat the fence as copy-ready code, not a live result.

```sql illustrative
BEGIN;
INSERT INTO processed_messages (message_id) VALUES ('msg_42')
ON CONFLICT (message_id) DO NOTHING;
-- Apply the debit only if the insert added 1 row.
COMMIT;
```

### Retries in code

This program counts deliveries and effects for the three guarantees. Guess the at-least-once line before reading the output.

```java DeliveryDemo.java run
// Retries trade loss for duplication; dedup absorbs duplication.
public class DeliveryDemo {
    public static void main(String[] args) {
        int sends = 1;
        int retries = 2;
        int atMostDeliveries = sends; // retry = 0, loss possible
        int atLeastDeliveries = sends + retries; // ack lost twice
        int effectsWithDedup = 1; // msg_42 recorded once
        System.out.println("at-most-once: attempts=" + atMostDeliveries
            + ", loss possible");
        System.out.println("at-least-once: deliveries=" + atLeastDeliveries
            + ", effects without dedup=" + atLeastDeliveries);
        System.out.println("effectively-once: deliveries=" + atLeastDeliveries
            + ", effects with dedup=" + effectsWithDedup);
    }
}
```

**Expected output**

```output
at-most-once: attempts=1, loss possible
at-least-once: deliveries=3, effects without dedup=3
effectively-once: deliveries=3, effects with dedup=1
```

The second program shows the dedup window's edge: the same message replayed on day 10, against a 7-day and a 30-day TTL.

```java DedupWindowDemo.java run
import java.util.HashMap;
import java.util.Map;

// A duplicate is absorbed only inside the dedup window.
public class DedupWindowDemo {
    static int effectsAfterReplay(int ttlDays, int replayDay) {
        Map<String, Integer> processed = new HashMap<>();
        processed.put("msg_42", ttlDays); // expiry day
        int effects = 1; // first delivery applied the debit
        Integer expiry = processed.get("msg_42");
        boolean absorbed = expiry != null && replayDay <= expiry;
        if (!absorbed) {
            effects++; // entry expired: debit runs again
        }
        return effects;
    }

    public static void main(String[] args) {
        System.out.println("replay day 3, TTL 7: effects="
            + effectsAfterReplay(7, 3));
        System.out.println("replay day 10, TTL 7: effects="
            + effectsAfterReplay(7, 10));
        System.out.println("replay day 10, TTL 30: effects="
            + effectsAfterReplay(30, 10));
    }
}
```

**Expected output**

```output
replay day 3, TTL 7: effects=1
replay day 10, TTL 7: effects=2
replay day 10, TTL 30: effects=1
```

## Dry run

First program: one send with no retries is one attempt, and if that attempt is lost, nothing follows it — at-most-once. Adding two retries makes up to three deliveries, because each timeout may hide a lost acknowledgement rather than a lost message. Without dedup the effect can run three times; with the message id recorded transactionally, deliveries stay three but effects stay one. That gap between deliveries and effects is the whole lesson.

Second program: `msg_42` is processed on day 0 with an expiry day equal to the TTL. A replay on day 3 against a 7-day TTL finds the entry alive, so effects stays 1. A replay on day 10 finds the 7-day entry expired, the check passes as if new, and effects becomes 2 — the guarantee ended with the window. The same day-10 replay against a 30-day TTL is absorbed, effects 1. Nothing about the broker changed; only the window did.

## Common mistakes

- Claiming the broker provides exactly-once delivery end to end, without naming the effect and the dedup window.
- Acknowledging before the work commits, then calling the system at-least-once.
- Recording the dedup id and applying the effect in separate transactions.
- Generating a fresh message id on every producer retry, so duplicates look new.
- Setting a dedup TTL shorter than broker retention plus DLQ replay practice.
- Using a payload hash as the dedup key, so two legitimate identical requests collide.

## Summary

- **Timeouts are ambiguous.** A lost message and a lost acknowledgement look identical, so retrying risks duplication and not retrying risks loss; no transport removes that choice.
- **At-most-once** attempts once (1 send, 0 retries) and may lose the message; it fits loss-tolerant telemetry only.
- **At-least-once** retries (1 send + 2 retries = up to 3 deliveries) and is the production default, with handlers safe to run again.
- **Effectively-once** is at-least-once plus an idempotent consumer: dedup id and effect in one transaction, deliveries 3 and effects 1.
- **The window is the guarantee's edge.** Dedup entries expire; a day-10 replay defeats a 7-day TTL and is absorbed by a 30-day TTL, so size the window beyond the replay horizon.

Next, the kafka-streams chapter shows a log where offsets, partitions, and transactions narrow these guarantees inside one platform — and where they still stop at its border.

## Practice

1. A producer makes 1 initial send and up to 4 retries after timeouts. How many deliveries are possible, and how many effects with a correct dedup check?

:::answer
Up to 1 + 4 = 5 deliveries, because each timeout may be a lost acknowledgement. With the message id recorded in the same transaction as the effect, effects stay 1; the other four deliveries are recognized and skipped.
:::

2. A system processes 2,000,000 messages per day and stores about 100 bytes per dedup key. Estimate raw dedup storage for a 14-day TTL.

:::answer
2,000,000 x 100 bytes = 200 MB per day, times 14 days = 2.8 GB of raw key data. Real storage is higher once row and index overhead count, so quote 2.8 GB as a floor.
:::

3. Dedup TTL is 24 hours. An operator replays a dead-letter message three days later and a customer is charged twice. What failed, and what are two fixes?

:::answer
The dedup entry expired after 24 hours, so the replay looked like a new message. Fix by extending the TTL beyond the replay horizon, and by checking age or original message id during DLQ replay before re-driving old messages.
:::

4. A teammate dedups on a hash of amount plus account, and a customer's second genuine payment of the same amount is skipped. What went wrong?

:::answer
The key identifies the payload, not the message. Two legitimate identical payments hash the same, so the second looks like a duplicate. Use a stable producer-assigned message id, generated once and reused across retries.
:::

## Interview Q&A

:::qa
At-most-once versus at-least-once: what is the real difference?
---
Say: "At-most-once attempts once and may lose the message, but never duplicates it. At-least-once retries after timeouts, so one send plus one retry can deliver twice, and the handler must be safe to run again. The choice is which failure you prefer: loss or duplication."
:::

:::qa
How do you achieve exactly-once in practice?
---
Say: "I do not claim exactly-once delivery; a lost acknowledgement makes that unprovable for effects outside the broker. I build effectively-once: at-least-once delivery plus an idempotent consumer that records the message id in the same transaction as the effect, so duplicate deliveries produce one effect inside the dedup window."
:::

:::qa
Why can the transport not guarantee it alone?
---
Say: "After a timeout the sender cannot distinguish a lost message from a lost acknowledgement. Retrying duplicates in one world, not retrying loses in the other. And the broker cannot atomically commit its acknowledgement with my database debit, so the consumer has to close the gap."
:::

:::qa
How do you choose the dedup TTL?
---
Say: "Longer than the longest redelivery horizon: broker retention, the retry schedule, and how late we might replay dead-letter messages. A replay after expiry runs the effect again, so the TTL is part of the guarantee. I also estimate its storage, roughly messages per day times key size times TTL days."
:::

:::qa
What makes a good dedup key?
---
Say: "A stable id assigned once by the producer and reused on every retry, passed as the idempotency key to external APIs as well. Not a payload hash, because two legitimate identical payments would collide, and not a fresh id per attempt, because then duplicates look new."
:::

## Problems

Official docs behind this chapter:

1. [Amazon SQS standard queues and at-least-once delivery](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues.html)
2. [Amazon SQS dead-letter queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)
3. [PostgreSQL INSERT and ON CONFLICT](https://www.postgresql.org/docs/current/sql-insert.html)
4. [HTTP idempotent methods (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [Redis Streams consumer groups](https://redis.io/docs/latest/develop/data-types/streams/)
6. [Amazon SNS message delivery retries](https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html)

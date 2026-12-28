---
title: "A topic is a log"
slug: kafka-topics
section: nosql-kafka
description: "A topic is an append-only log. A consumer does not delete a message by reading it. You can read again from offset 0."
tags: ["kafka", "topic", "offset", "log"]
code: none
template: concept
interview:
  prompt: "Analytics needs last week of order events that billing already consumed, and a bad price event must be corrected. In 90 seconds: why does a Kafka topic allow this when a queue does not?"
  junior: "Messages are deleted after billing consumes them, so analytics should consume at the same time. For the wrong price, I will update that message in the topic."
  senior: "A topic is an append-only log: reading does not delete, each consumer tracks its own offset, and --from-beginning replays from offset 0, so analytics can re-read created and paid after billing. A wrong fact is fixed by appending a correcting event, never editing a middle line. Retention bounds replay, say 7 days or a size cap, after which old offsets are gone, while compaction keeps the latest value per key. A schema registry enforces the byte contract so a producer change cannot silently break every consumer."
---

## Why it matters

A Redis list deletes an item on `LPOP`, so when both billing and analytics need the same order event, one consumer popping it leaves the other empty-handed. A Kafka topic keeps messages after they are read, allowing multiple readers to replay the stream. Interviewers frequently ask about append-only logs, offsets, and replay, and in production events like `created` and `paid` sit in this log so any new consumer can read from the start.

Where you'll see this in a real job: order, payment, and shipment events kept in one log so billing, search, and analytics can each replay them.

## Definition

Think of a shared notebook where you only add lines at the end. Reading a line does not tear the page out, so the next reader sees the same line. A Kafka topic works the same way, and the line number is the offset.

A topic is a named, append-only log where new messages are added only at the end and existing entries are never edited in place. Each message gets a sequential position called an offset starting at `0`, and consumers track their own offset as they move forward.

For example, if a producer sends `created` and then `paid`, a new consumer running with `--from-beginning` reads `created` at offset `0` followed by `paid` at offset `1`.

## How it works

### Creating a topic and writing

`kafka-topics.sh --create` creates a topic named with `--topic orders` on the broker at `--bootstrap-server localhost:9092`. Setting `--partitions 1` gives it a single slice so offsets are easy to follow here, and `--replication-factor 1` keeps one copy locally (multi-partition scaling and replication come in the next chapters).

The producer only appends: each line typed into `kafka-console-producer.sh` becomes a new message, placing `created` at offset `0` and `paid` at offset `1`. You never edit a message in the middle of the log; to correct a mistake, you append a new compensating event.

### Reading, and reading again

Running `kafka-console-consumer.sh --from-beginning` starts at offset `0` and prints `created` then `paid` without deleting them, so a second consumer can run `--from-beginning` and read the exact same messages again. A Redis list's `LPOP` cannot do this because popping removes the item.

The Java client follows the same model: `KafkaProducer.send` dispatches a `ProducerRecord`, and after `assign` or `subscribe`, `KafkaConsumer.poll` fetches records from the broker (unlike a local `list.get`), with `seek` letting you jump back to offset `0`. Durability is handled by the broker—with `acks=all`, the producer waits until the leader and the in-sync replicas have written the message (the delivery chapter does this math).

| | Kafka topic | Redis list |
| --- | --- | --- |
| What it is | An append-only log | A queue that deletes on pop |
| Syntax | producer / consumer | `LPUSH` / `LPOP` |
| When to use | Two readers, read again | One worker, the item once |
| Speed or memory | The log only grows | The item is gone when it leaves |
| Common pitfall | Treating the log as a queue | Expecting to read again |

Which one should you pick? Choose a topic when multiple services need to read the same events, and choose a list when one worker should pop an item once.

A consumer without a group using `--from-beginning` starts at `0`, while a consumer in a group resumes from its committed offset (covered in Consumer groups). Reading never deletes messages—only retention policies like `retention.ms` expire old messages over time, which is omitted here so `created` stays until you delete the topic.

A producer flushes its internal buffer on `flush()` or `close()`; while the console producer sends each line immediately, a Java producer batches records for throughput while preserving order within a partition. Keys choose partitions (covered in the next chapter), though with one partition here every record lands in the same slice.

While the sample uses plain strings `created` and `paid` so offsets stay easy to follow, production messages typically carry JSON payloads containing fields like an order ID and amount so Java producers and Python consumers can share the same bytes before you introduce a formal schema. Keep in mind that the broker treats payloads as raw bytes and never validates JSON—malformed JSON only surfaces when a consumer parses it, so test your producer rather than relying on the broker. In this log, `created` sits at offset `0` and `paid` sits at offset `1` with no gaps unless log compaction is enabled, and every consumer reading from offset `0` sees those exact same records in the exact same order without deleting them for other services. You can replay the entire topic from offset `0` as many times as needed within the configured retention window, which is why new downstream services can backfill historical state safely without bothering the producer or pausing live traffic, and without risking lost events between services.

### Retention and compaction: the log is not forever

Reading does not delete a message, but retention does. With `cleanup.policy=delete` (the default) and `retention.ms` set to 7 days, segments older than 7 days are removed, so replay only reaches back 7 days. Size the disk before you promise replay: 1,000 messages per second at 1 KB each is about 1 MB per second, which is 86.4 GB per day for one copy. Seven days is about 605 GB, and a replication factor of 3 stores roughly 1.8 TB across the cluster. These are payload-only estimates; indexes and overhead add more.

With `cleanup.policy=compact`, Kafka instead keeps at least the latest value for each key and removes older values for that key in the background. That suits a "current state per order" topic, not an event history, because intermediate states disappear. Compaction is not instant and does not renumber offsets, so a compacted partition can show offsets 5, 7, and 9 with gaps. A record with a `null` value is a tombstone: it marks the key for deletion, and the tombstone itself is removed after `delete.retention.ms`.

### Schema registry: bytes need a contract

The broker stores bytes and does not check your JSON. A schema registry stores the agreed shape (for example Avro or JSON Schema) and checks each new version against a compatibility rule before producers may use it. Backward compatibility means a consumer on the new schema can read data written with the old schema, so consumers upgrade first. Forward compatibility means a consumer on the old schema can read new data, so producers upgrade first. Full compatibility requires both. Adding a field with a default is usually backward compatible; removing a field that old readers require is not. The exact verdict depends on the format and defaults, so let the registry check it instead of guessing.

### Failure modes and fixes

| Failure | What happens | Mitigation |
| --- | --- | --- |
| Retention shorter than a consumer outage | The consumer returns to find its offset already deleted (`OffsetOutOfRange`) | Alert on lag, set retention above the longest expected outage, and choose `auto.offset.reset` deliberately |
| Compaction on an event-history topic | Old events for a key vanish, so replay cannot rebuild history | Use `delete` for events; reserve `compact` for latest-state topics |
| Producer sends malformed JSON | The broker accepts it; every consumer fails while parsing | Validate with a schema registry and test the producer contract |
| Replay from 0 on a huge topic | A new consumer takes hours and loads the brokers | Replay in off-peak hours, add partitions or consumers, and monitor lag |
## Example

Guess first: does the second consumer still see `created`?

```sh
kafka-topics.sh --bootstrap-server localhost:9092 --create --topic orders --partitions 1 --replication-factor 1
kafka-console-producer.sh --bootstrap-server localhost:9092 --topic orders
```

The producer lines:

```output
created
paid
```

The consumer reads from the start.

```sh
kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders --from-beginning
```

Sample:

```output
created
paid
```

The Java producer sends those two values.

```java
try (Producer<String, String> producer = new KafkaProducer<>(props)) {
    producer.send(new ProducerRecord<>("orders", "created"));
    producer.send(new ProducerRecord<>("orders", "paid"));
}
```

`created` is offset 0. `paid` is offset 1. The consumer with `--from-beginning` returns both. The same command starts at `created` again the next time, because the log did not delete the message.

Try it yourself. Analytics has already read the messages. Billing starts now. Does it get `created`?

:::answer
Yes, if it reads with --from-beginning or seeks to offset 0. The topic did not delete the messages. With Redis LPOP the first consumer would have taken the item and billing would get nothing.
:::

## Common mistakes

- Treating a topic like a Redis list and expecting a read to delete.
- Editing a wrong message in the middle. Send a new message.
- Forgetting `--from-beginning` and thinking the old events are gone.
- Calling one partition a cluster. Replication-factor 1 is one copy.
- Treating `poll` as `get` on a local list.

## Summary

- **Log.** A topic only appends messages. A line in the middle is not updated.
- **Offset.** `created` is 0. `paid` is 1.
- **Create.** `kafka-topics.sh --create --topic orders --partitions 1`.
- **Replay.** `--from-beginning` shows `created` again.
- **Two readers.** Analytics and billing can both read the same log.

The next chapter is Partition and offset, where each slice starts its offset at 0 and the same key stays on the same slice.

## Practice

1. A compacted topic shows offsets 5, 7, and 9 for keys `order-31`, `order-32`, and `order-31` again. Why are offsets 6 and 8 missing, and which value wins for `order-31`?

:::answer
Compaction removed older values and did not renumber the survivors, so gaps are normal. For `order-31` the value at offset 9 is the latest and wins over offset 5. Nothing was read-and-deleted; the cleaner removed superseded records in the background.
:::

2. A topic receives 500 messages per second of 2 KB each, keeps 3 days, and uses replication factor 3. Roughly how much disk does the cluster hold for payloads?

:::answer
500 x 2 KB is about 1 MB per second, so one day is about 86.4 GB and 3 days about 259 GB for one copy. With replication factor 3 the cluster stores roughly 778 GB of payload, plus index and segment overhead.
:::

## Interview Q&A

:::qa
Why is a topic called a log?
---
Messages are only added at the end. A line in the middle is not edited. Offset 0 is the first message and 1 is the second. The consumer remembers the offset. A wrong fact is fixed by a new message, not by changing the old line.
:::

:::qa
What does --from-beginning do?
---
The consumer reads from offset 0. created then paid come back, even if another consumer already read them. Without this flag a new consumer sees only new messages. The log did not delete the old ones.
:::

:::qa
What does KafkaProducer send?
---
A ProducerRecord takes the topic name and the value. send delivers it to the broker. The first value, created, takes offset 0. The second, paid, takes offset 1. That is the same work as two lines in the console producer.
:::

:::qa
What is the difference between a list and a topic?
---
LPOP deletes the item, so only one worker takes it. A topic keeps the message when you read it, so billing and analytics can both read. Use a list for a queue. Use a topic for two readers.
:::

**Say it in the interview:** "A topic is an append-only log; reading does not delete, so each consumer group replays at its own offset." "Retention or compaction, not reading, removes old records, and compaction keeps the latest value per key." 

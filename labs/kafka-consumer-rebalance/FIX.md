# Fix: size the batch to the poll interval — 20×400ms in 3s → 5×400ms in 30s

The whole fix is 2 lines of config. No code change.

## The diff

`src/main/resources/application.yml`, under `spring.kafka.consumer`:

```diff
-      max-poll-records: 20
+      max-poll-records: 5
-        max.poll.interval.ms: 3000
+        max.poll.interval.ms: 30000
```

(`spring.kafka.consumer.max-poll-records` is a first-class Boot property;
`max.poll.interval.ms` has no dedicated Boot property, so it goes through
the `spring.kafka.consumer.properties` pass-through map.)

## Why it works

`max.poll.interval.ms` is a **processing deadline**, not a liveness check.
It is the maximum time the group coordinator allows between two `poll()`
calls from a member. Everything the listener does with a batch happens
between those two polls, so the real budget is:

```
max.poll.records * per-record processing time  <<  max.poll.interval.ms
```

| Version | Batch math | Poll interval | Result |
|---|---|---|---|
| Broken | 20 × 400ms = **8s** | 3s | Member expelled mid-batch, batch never commits, same records redelivered, rebalance loop |
| Fixed | 5 × 400ms = **2s** | 30s | Batch finishes and commits, next poll well inside the interval, no rebalance |

Both lines matter. Only raising the interval to 30s would also stop this
lab's loop (8s < 30s), and only shrinking the batch to 5 would too
(2s < 3s) — but each alone leaves a thin margin. Together there is 15×
headroom, so one slow record or a GC pause does not restart the loop.

### session.timeout.ms vs max.poll.interval.ms

These two timeouts are constantly confused:

- **`session.timeout.ms`** (default 45s) is the *liveness* deadline,
  checked via heartbeats. Heartbeats are sent by a **separate background
  thread**, so they keep flowing even while the listener thread is busy
  processing. A busy-but-alive consumer does not trip this timeout.
- **`max.poll.interval.ms`** (default 5 minutes) is the *progress*
  deadline, checked against the time since the last `poll()`. It exists
  precisely for the case heartbeats cannot detect: process alive,
  heartbeating, but stuck (or just too slow) in processing.

That is why this lab's consumer gets expelled while perfectly healthy:
heartbeats are fine, polling is not. Raising `session.timeout.ms` would
change nothing here.

### Why offsets never commit on the broken config

Auto-commit is off (`enable-auto-commit: false`) and the listener
ack-mode is `batch` (`spring.kafka.listener.ack-mode`), so Spring Kafka
commits offsets only after every record in the poll batch has been
processed. The expelled member finishes the batch anyway (the thread does
not stop), but by then it no longer owns the partition, so the commit is
rejected. The group's committed offset never advances, the consumer
rejoins, resumes from the old offset, and reprocesses the same records —
at-least-once delivery degenerating into an infinite redelivery loop.
Watch `processed` climb past 20 while `distinctProcessed` stays at 20 and
`committedOffset` does not move: that gap is the loop.

## Verify

```sh
docker compose -f docker-compose.lab.yml up --build -d
./load.sh     # load_summary produced=20 processed=20 distinct=20 rebalances=0 committedOffset=...
./verify.sh   # PASS, exit 0 (processed >= 20 and rebalances = 0)
```

Before the fix `verify.sh` exits 1 with `rebalances>=1` (exact processed
counts vary with timing, since duplicates accumulate per cycle). Note the
pass bar needs both conditions: `processed >= 20` alone passes on the
broken config too, because the expelled thread still finishes its batch.

## Alternatives that also work

- **Make processing faster** (batch the downstream call, cache, async
  handoff): attacks the real cause if 400ms/record is itself the problem.
  But handing records to another thread pool just moves the deadline
  problem — offsets must not commit before that work actually finishes.
- **`pause()` / `resume()` the container** around long work: Spring Kafka
  can pause fetching while you process, so no new batch piles up. Pausing
  does not stop the poll-interval clock by itself, so it complements —
  not replaces — sane batch/interval sizing.
- **More concurrency / more partitions**: `spring.kafka.listener.concurrency`
  with more partitions spreads records across members, so each member's
  batch is smaller. Does not help a single hot partition (this lab has
  exactly one), and each member still needs its own math to fit.
- **Cooperative sticky assignor**
  (`partition.assignment.strategy=CooperativeStickyAssignor`): makes
  rebalances incremental instead of stop-the-world, so a rebalance hurts
  less. It does not prevent this loop — the member is still expelled for
  not polling.
- **Ack per record** (`ack-mode: record`): commits progress record by
  record, so a mid-batch expulsion redelivers only the tail. Still
  rebalances constantly; it hides the symptom, not the cause.

## Traps

- **Just raising `max.poll.interval.ms` masks a slow consumer.** A huge
  interval also delays failure detection: a genuinely stuck consumer now
  holds its partitions for that long before the group rebalances away
  from it. Size the interval to your real worst-case batch time, not to
  "big enough to never fire".
- **Heartbeat confusion.** "But the consumer is alive and heartbeating"
  is not an argument — heartbeats prove liveness, the poll interval
  proves progress. Tuning `session.timeout.ms` / `heartbeat.interval.ms`
  does nothing for a poll-interval expulsion.
- **Turning auto-commit on to "fix" it.** With `enable-auto-commit: true`
  offsets commit on a timer regardless of processing, so the loop
  disappears — along with the guarantee: records can be marked consumed
  before they are processed, and a crash loses them. That trades
  duplicates for data loss.
- **Sizing to the average, not the tail.** The inequality must hold for
  the slowest batch, not the typical one: one 5s downstream call in a
  batch of 5 breaks a 3s interval even if the average record is 10ms.
  Leave headroom, and alert on rebalance rate — a climbing rebalance
  count is this bug announcing itself in production.
- **Reset does not rewind Kafka.** `POST /reset` zeroes this lab's
  counters only. Uncommitted records from a broken run are still in the
  topic and will be consumed after the fix; unique message ids and
  delta-based checks keep the lab honest about that.

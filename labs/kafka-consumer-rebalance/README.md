# Lab 08: Kafka Consumer Rebalance Loop (max.poll.interval.ms)

## Scenario

One topic `lab-rebalance` (1 partition), one consumer group `lab-group`,
one consumer. Each record takes **400ms** to process (simulated slow
downstream). The consumer config in `application.yml` is broken on purpose:

- `max-poll-records: 20` — one poll returns up to 20 records.
- `max.poll.interval.ms: 3000` — the consumer must poll again within 3s,
  or the group coordinator expels it and rebalances.

The math does not fit: one full batch needs `20 * 400ms = 8s` of
processing, but the poll interval allows only 3s. Auto-commit is off and
the listener ack-mode is `batch`, so offsets commit only after the
**whole** batch is processed. The batch never finishes inside the
interval, so nothing commits, the member is expelled, the partition is
revoked and reassigned to the same consumer, and the same 20 records are
redelivered. Forever. The consumer looks busy — it is processing all day —
but the group makes zero committed progress.

## Run the lab

```sh
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

App on http://localhost:8088 (`POST /produce?n=20`, `GET /stats`,
`POST /reset`). Single-broker Kafka (KRaft, no ZooKeeper) in the compose
stack. `GET /stats` returns `produced`, `processed` (records completed,
duplicates included), `distinctProcessed` (unique message ids),
`rebalances` (partition revocations), `assignments`, and
`committedOffset` (the group's real committed offset for partition 0,
`-1` if none).

Note: `POST /reset` zeroes the counters only — it does **not** reset Kafka
offsets. Every produce run uses unique message ids, and `load.sh` judges
by the counters of that run.

## Failure to observe

- `./load.sh` resets the counters, produces 20 messages, then polls
  `/stats` for up to ~25s. On the broken config expect
  `rebalances>=1`, `processed` reaching 20 and then climbing **past** it
  (redelivered duplicates), `distinctProcessed` stuck at 20, and
  `committedOffset` stuck (`-1`, or wherever it was before the run) —
  lots of processing, no committed progress.
- App logs (`docker compose -f docker-compose.lab.yml logs -f app`) show
  the cycle: `Processed <id> offset=...` lines, then
  `REBALANCE: partitions revoked ...`, a fresh assignment, and the same
  ids processed again from the same offsets.
- Exact counts vary with timing (how many cycles fit in the wait window);
  the stable signals are `rebalances >= 1` and a committed offset that
  does not advance.

<details>
<summary>Hint 1: The consumer is processing records — why does the coordinator expel it?</summary>
The coordinator does not watch processing; it watches <i>polling</i>.
<code>max.poll.interval.ms</code> is the maximum time allowed between two
<code>poll()</code> calls. While the listener spends 8s working through a
20-record batch, no poll happens, so after 3s the coordinator assumes the
member is stuck or dead, expels it, and rebalances its partition away.
Heartbeats do not save it — heartbeats run on a separate thread and only
prove the process is alive, not that it is making progress.
</details>

<details>
<summary>Hint 2: Why are the same records redelivered instead of the group moving on?</summary>
Auto-commit is off and ack-mode is <code>batch</code>: offsets commit only
after the whole poll batch is processed. The expelled member's batch never
commits (the commit is rejected because the member lost the partition), so
the group's committed offset never advances. When the consumer rejoins and
gets the partition back, it resumes from the last committed offset — the
start of the same 20 records.
</details>

<details>
<summary>Hint 3: What inequality must the config satisfy?</summary>
<code>max.poll.records * per-record processing time</code> must stay well
under <code>max.poll.interval.ms</code> — with headroom for a slow record,
GC pause, or a downstream hiccup. Here: 20 * 400ms = 8s is not under 3s.
Shrink the batch, raise the interval, or both.
</details>

<details>
<summary>2-Line Fix (fix.patch)</summary>

```diff
-      max-poll-records: 20
+      max-poll-records: 5
-        max.poll.interval.ms: 3000
+        max.poll.interval.ms: 30000
```

Both lines are in `src/main/resources/application.yml`. After the fix one
batch is `5 * 400ms = 2s`, well under the 30s poll interval, so each batch
finishes, commits, and the consumer polls again in time. Apply and verify:

```sh
patch -p1 < fix.patch
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

</details>

## Verify

`./verify.sh` waits for health, runs `./load.sh`, and passes (exit `0`)
only if `processed >= 20` **and** `rebalances = 0`. Processed alone would
lie: on the broken config the consumer thread still finishes the batch
after being expelled, so `processed` reaches 20 (then grows with
duplicates) while offsets never commit. The rebalance count is what
exposes the loop. On the broken config expect `FAIL` (exit `1`) with
`rebalances>=1`; after `fix.patch`, `PASS` with `processed>=20`,
`rebalances=0`, and `committedOffset` advancing.

## Related chapters

- [Kafka Consumer Groups](../../course/nosql-kafka/kafka-consumer-groups/)
- [Queues](../../course/system-design/queues/)

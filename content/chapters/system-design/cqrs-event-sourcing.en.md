---
title: "CQRS and event sourcing"
slug: cqrs-event-sourcing
section: system-design
description: "Event sourcing as an append-only fact log, CQRS read projections, snapshot and replay math, upcasting, projection rebuilds, and when not to use either."
tags: [cqrs, event-sourcing, projection, snapshot]
code: java
interview:
  prompt: "Auditors want the full history of every wallet, but the balance screen must stay fast. In 90 seconds: when do CQRS and event sourcing earn their complexity here?"
  junior: "I will store every wallet event and rebuild the balance from events whenever it is read. That gives full history, and a separate read table can be added if it gets slow."
  senior: "Append immutable events as the source of truth and project a balance read model, so history and fast reads both exist, accepting projection lag. Replaying 100,000 events at 5 microseconds each costs about 500 ms, so snapshot every 500 events to cap replay near 499 events. Guard concurrent debits with a primary key on aggregate id plus version, upcast old events instead of rewriting them, and handle read-your-writes by reading the aggregate or waiting for the projection sequence after a command."
---

## Why it matters

A passbook does not show only today's balance; it shows every deposit and withdrawal that produced it, so any balance can be explained and checked. Most CRUD tables keep only the final number and overwrite the story that led there.

Event sourcing keeps the passbook. CQRS then builds fast, purpose-shaped views from it for reading. Together they give audit history, rebuildable read models, and independent read/write scaling — at the price of eventual consistency and real operational complexity. Where you'll see this in a real job: wallets, ledgers, order histories, and anywhere "how did we get this number?" is a legal or support question.

## Definition

**Event sourcing** stores state as an append-only log of immutable facts — `WalletCredited(+100)`, `WalletDebited(-30)`, `WalletCredited(+10)` — instead of overwriting a balance row. Current state is derived by folding (replaying) the events: 100 − 30 + 10 = 80. Events are past-tense facts that already happened; they are never updated or deleted in normal operation.

**CQRS** (Command Query Responsibility Segregation) splits the write model from the read model. Commands validate rules against the aggregate and append events; queries read from **projections** — denormalized tables or indexes built by an async projector consuming the event log. The two patterns are independent: CQRS without event sourcing streams database changes to a search index, and event sourcing without CQRS replays aggregates directly. They are paired often because an event log is a natural feed for projections.

The golden rule of this chapter: **the event log is the truth; every projection is a disposable, rebuildable view.** If a projection is wrong, you fix the projector and replay. If the log is wrong, nothing downstream can save you — so event design is forever design.

A **snapshot** is saved aggregate state at a known version, so loading replays only events after it instead of the whole history. **Projection lag** is `log head − last applied sequence`: a log head of 10 and a projection at 7 leave a lag of 3 events, during which reads see slightly old data.

### Trade-offs: CRUD vs CQRS vs event sourcing

| Row | Plain CRUD | CQRS only | Event sourcing + CQRS |
| --- | --- | --- | --- |
| Source of truth | Current rows, overwritten | Current rows; read copies derived | Append-only event log |
| Audit / history | Only if you add audit tables | Same as CRUD | Built in: every fact kept |
| Read scaling | Same database serves reads | Read store scales independently | Projections scale and reshape freely |
| Consistency | Strong, one transaction | Reads eventually consistent | Reads eventually consistent |
| Common pitfall | Losing history you later need | Paying lag complexity for no read benefit | Using it for simple settings CRUD |

Which one should you pick? Default to CRUD. Add CQRS when read and write shapes or scale genuinely differ. Add event sourcing when the history itself is a business asset — money, orders, compliance — and the team accepts schema evolution and replay operations as permanent costs.

### Snapshotting and replay cost

Replaying 100,000 events for every command is wasteful. Assume applying one event takes 5 microseconds: full replay is 100,000 × 5 = 500,000 microseconds, 500 milliseconds, before the command even runs. A snapshot every 500 events caps replay at 499 events in the worst case (just before the next snapshot), about 499 × 5 = 2,495 microseconds — roughly 200 times less work. Snapshots are a cache, not truth: they carry a schema version, and if the aggregate logic changes, old snapshots must be invalidated or migrated, falling back to full replay. Snapshot too often and write cost and storage grow; too rarely and loads slow down. The interval is a measured tuning knob, not a magic number.

### Event versioning and upcasting

Events live for years, but schemas change in months. You never rewrite stored events. Instead, an **upcaster** transforms an old event into the current shape at read time: a v1 `WalletCredited{amount}` with no currency becomes v2 `{amount, currency: "INR"}` by filling the default that was true when it was written. Upcasters chain (v1→v2→v3) and must be tested against real old payloads, because a wrong default silently corrupts every replay. Prefer additive changes and tolerant readers; a breaking change with no honest default means a new event type, not a fake upcast.

### Eventual consistency and the read-your-writes problem

A command appends an event and returns; the projection updates a moment later. If the user immediately reloads and reads the projection, their own change may be missing — the **read-your-writes** problem. At 5,000 events per second and 50 milliseconds of projector delay, lag is about 5,000 × 0.05 = 250 events, so this window is real, not theoretical. Mitigations, in order of honesty: return the new state in the command response so the UI shows it immediately; pass a minimum version with the query and wait briefly or read from the write side until the projection reaches it; or design the UX around explicit "processing" states. Pretending the read is strongly consistent is the one wrong answer.

### Projection rebuilds

Because the log holds full history, a new read view is built by replaying from sequence 0 into a fresh projection, then swapping reads over once it catches up. Rebuild time is arithmetic: 10,000,000 events at 5,000 events per second is 2,000 seconds, about 33 minutes, during which the new projection must also keep up with live events. Projectors must be **idempotent** — track `last_applied_version` and skip redelivered events — because delivery is at-least-once (you will learn this in the delivery-guarantees chapter). A rebuild that double-applies is worse than no rebuild.

### GDPR and deletion: the honest tension

Immutable logs and "right to erasure" pull in opposite directions, and pretending otherwise is dishonest. The standard mitigation is **crypto-shredding**: encrypt personal fields with a per-user key held outside the log; deleting the key makes those fields unreadable while event structure and amounts remain. But copies also live in projections, search indexes, snapshots, and backups, and every one needs the same treatment or a retention story. Keeping personal data out of events entirely — storing a reference id and the personal data in a deletable store — avoids much of this, at the cost of events no longer being self-contained. Which approach satisfies a regulator is a legal question, not an engineering slogan.

### Failure modes and their mitigations

**Non-idempotent projector.** A redelivered debit applies twice and balances drift. Mitigation: apply event and checkpoint in one transaction, keyed by version; skip anything at or below `last_applied_version`.

**Concurrent commands.** Two debits both read version 9 and append version 10. Mitigation: a primary key on `(aggregate_id, version)` makes one insert fail; the loser reloads, revalidates, and retries or rejects — optimistic concurrency, not a lock held across the network.

**Snapshot/schema drift.** Aggregate logic changes but old snapshots load silently with new meaning. Mitigation: version snapshots, invalidate on logic change, and keep full replay as the always-correct fallback.

**When NOT to use it.** Simple CRUD with no audit need, small teams, or strongly-consistent read-after-write everywhere: event sourcing adds lag, upcasters, rebuild operations, and deletion pain for history nobody will read. Refusing it there is senior judgment, not ignorance.

## Example

### Estimation: storage and lag

At 1,000,000 events per day of 300 bytes each, the log grows 300 MB per day, about 110 GB per year before indexes and replication. That is the permanent storage bill for keeping every fact. Projection lag at 5,000 events per second with 50 milliseconds of delay is about 250 events, as computed above; lag in events only matters once you convert it to time a user can feel.

### Replay, snapshot, and lag in code

This program folds the lesson events, snapshots after the second, and computes projection lag. Guess first: what balance does the snapshot hold?

```java EventReplayDemo.java run
// Fold events to state; snapshot skips the early history.
public class EventReplayDemo {
    public static void main(String[] args) {
        int[] events = {100, -30, 10};
        int balance = 0;
        int snapshotBalance = 0;
        for (int i = 0; i < events.length; i++) {
            balance += events[i];
            System.out.println("after event " + (i + 1) + " balance = " + balance);
            if (i == 1) {
                snapshotBalance = balance;
                System.out.println("snapshot at version 2, balance = " + snapshotBalance);
            }
        }
        int fromSnapshot = snapshotBalance + events[2];
        System.out.println("replay from snapshot = " + fromSnapshot);
        int logHead = 10;
        int lastApplied = 7;
        System.out.println("projection lag = " + (logHead - lastApplied) + " events");
    }
}
```

**Expected output**

```output
after event 1 balance = 100
after event 2 balance = 70
snapshot at version 2, balance = 70
after event 3 balance = 80
replay from snapshot = 80
projection lag = 3 events
```

The second program does the snapshot and rebuild arithmetic with the stated assumptions.

```java SnapshotMathDemo.java run
// Replay cost with and without snapshots; projection rebuild time.
public class SnapshotMathDemo {
    public static void main(String[] args) {
        int totalEvents = 100000;
        int microsPerEvent = 5;
        int snapshotEvery = 500;
        int fullReplayMicros = totalEvents * microsPerEvent;
        int worstReplayEvents = snapshotEvery - 1;
        int worstReplayMicros = worstReplayEvents * microsPerEvent;
        System.out.println("full replay = " + fullReplayMicros + " us = " + (fullReplayMicros / 1000) + " ms");
        System.out.println("worst replay after snapshot = " + worstReplayEvents + " events = " + worstReplayMicros + " us");
        int rebuildEvents = 10000000;
        int projectorRate = 5000;
        System.out.println("rebuild seconds = " + (rebuildEvents / projectorRate));
    }
}
```

**Expected output**

```output
full replay = 500000 us = 500 ms
worst replay after snapshot = 499 events = 2495 us
rebuild seconds = 2000
```

## Dry run

Folding: start 0, +100 gives 100, −30 gives 70, and the snapshot saves version 2 at balance 70. The last event +10 gives 80 from scratch, and snapshot replay computes the same 70 + 10 = 80 while applying one event instead of three. Projection lag is 10 − 7 = 3 events: three facts exist in the log that readers cannot see yet.

In the math program, 100,000 events at 5 microseconds each is 500,000 microseconds, 500 milliseconds of pure replay. With a snapshot every 500, the worst load replays 499 events, 2,495 microseconds — the snapshot interval, not total history, now bounds load time. Rebuilding a projection over 10,000,000 events at 5,000 per second takes 2,000 seconds, so a rebuild is a planned operation with a swap at the end, not a button you press during an incident.

## Common mistakes

- Treating CQRS and event sourcing as one inseparable pattern; each works without the other.
- Writing events as commands or mutable state ("BalanceSetTo80") instead of facts, losing the story.
- A projector that applies redelivered events twice because it never checks `last_applied_version`.
- Promising users immediate reads from an eventually consistent projection with no read-your-writes plan.
- Editing stored events when the schema changes instead of writing an upcaster.
- Adopting event sourcing for plain CRUD and paying lag, rebuild, and deletion costs for unused history.

## Summary

- **Log is truth.** Immutable facts fold into state; projections are disposable views.
- **CQRS splits models.** Commands validate and append; queries read denormalized projections.
- **Snapshots bound replay.** Every 500 events caps worst replay at 499 events, about 2.5 ms at the stated rate.
- **Upcast, never rewrite.** Old events transform at read time; wrong defaults corrupt every replay.
- **Lag is a UX problem.** Read-your-writes needs returned state, minimum versions, or honest processing states.

Next, the chat chapter applies fan-out and ordering ideas to messaging at scale.

## Practice

1. A wallet has events +250, −40, −60, +15, with a snapshot after the second event. What are the snapshot balance and final balance, and how many events does snapshot replay apply?

:::answer
Snapshot balance is 250 − 40 = 210. Final balance is 210 − 60 + 15 = 165. Replay from the snapshot applies the last 2 events instead of all 4.
:::

2. An aggregate has 50,000 events, applying one takes 4 microseconds, and snapshots are taken every 1,000 events. Compare full replay with worst-case snapshot replay.

:::answer
Full replay is 50,000 × 4 = 200,000 microseconds, 200 milliseconds. Worst case after a snapshot replays 999 events: 999 × 4 = 3,996 microseconds, about 4 milliseconds.
:::

3. A new projection must rebuild over 3,000,000 events and the projector sustains 6,000 events per second. How long does the rebuild take, and what else must it do meanwhile?

:::answer
3,000,000 / 6,000 = 500 seconds, about 8 minutes 20 seconds. Meanwhile it must also absorb live events arriving during the rebuild, and reads swap over only once it has caught up.
:::

4. A user updates their profile name, reloads instantly, and sees the old name. Name the problem and two fixes.

:::answer
Read-your-writes against an eventually consistent projection that has not applied the event yet. Return the updated state in the command response for immediate display, or send a minimum version with the query so the read waits briefly or falls back to the write side.
:::

5. A settings service stores three toggles per user, nobody audits changes, and reads must reflect writes instantly. Should it use event sourcing? Why?

:::answer
No. There is no history worth keeping, and event sourcing would add projection lag, upcasters, rebuild operations, and deletion complexity. Plain CRUD with one transaction matches the actual requirements.
:::

## Interview Q&A

:::qa
Are CQRS and event sourcing the same thing?
---
Say: "No, they are independent patterns that pair well. CQRS splits write and read models; event sourcing stores facts instead of current state. I can stream database changes to a search index for CQRS alone, or replay aggregates without projections, but an event log feeding projections is the common combination."
:::

:::qa
How do snapshots change replay cost?
---
Say: "Without snapshots, loading replays the whole history — 100,000 events at 5 microseconds each is 500 milliseconds. A snapshot every 500 events caps replay at 499 events, about 2.5 milliseconds, so load time depends on the interval, not total history. Snapshots are versioned cache; full replay stays the fallback."
:::

:::qa
How do you handle event schema changes?
---
Say: "Stored events are never rewritten. An upcaster transforms old payloads into the current shape at read time, filling only defaults that were true when the event was written. If no honest default exists, I introduce a new event type instead of faking the conversion."
:::

:::qa
How do you solve read-your-writes with projections?
---
Say: "I admit the projection lags — at 5,000 events per second and 50 milliseconds delay, about 250 events. Then I return new state in the command response, or pass a minimum version so reads wait or fall back to the write side. I never promise strong consistency from an async projection."
:::

:::qa
How do you rebuild a projection safely?
---
Say: "Replay the log from sequence zero into a fresh projection while it also absorbs live events, then swap reads when it catches up — 10 million events at 5,000 per second is about 33 minutes. The projector is idempotent, checkpointing last applied version, so redelivery never double-applies."
:::

:::qa
How do you delete personal data from an immutable log?
---
Say: "Honestly, it is a tension, not a solved checkbox. Crypto-shredding encrypts personal fields with a per-user key outside the log, so deleting the key makes them unreadable, but projections, indexes, snapshots, and backups need the same treatment. Keeping personal data out of events avoids much of it, and legal sign-off decides."
:::

## Problems

Official docs behind this course:

1. [Amazon DynamoDB Streams](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html)
2. [Amazon Kinesis Data Streams](https://docs.aws.amazon.com/streams/latest/dev/key-concepts.html)
3. [PostgreSQL write-ahead logging (WAL)](https://www.postgresql.org/docs/current/wal-intro.html)
4. [Redis Streams consumer groups](https://redis.io/docs/latest/develop/data-types/streams/)
5. [Amazon SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
6. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

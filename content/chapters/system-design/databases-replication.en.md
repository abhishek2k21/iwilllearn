---
title: "Database replication"
slug: databases-replication
section: system-design
description: "Single-leader, multi-leader and leaderless replication, sync vs async, replication lag, session guarantees, and failover split-brain."
tags: ["replication","replica","lag"]
code: java
interview:
  prompt: "Users place an order, refresh, and see it missing, though reads run on replicas. In 90 seconds, explain replication lag and fix the read-your-writes problem."
  junior: "We will use master-slave replication for scaling reads. Writes go to master and reads go to slaves, and if one slave fails, another slave can take its place for availability."
  senior: "The leader commits to its WAL and followers replay it, so a follower 40 ms behind honestly does not have the new order yet. At 5,000 writes per second that lag is about 200 writes at risk if the leader dies. I route the confirmation read to the leader, or wait for the follower to reach the write LSN, and keep catalog reads on replicas where staleness is acceptable."
---

## Why it matters

A head office keeps the master register; each branch keeps a photocopy a courier updates later. Replication is exactly that: one database takes writes, copies follow, and a copy can briefly be out of date.

Without copies, one dead machine or one full disk takes the whole service down, and every read fights the writes on a single node. With careless copies, a user places an order, refreshes, and the order is gone. The interviewer wants both sides: how copies add safety and read capacity, and how you stop the stale-copy surprises. Where you'll see this in a real job: catalog reads on replicas, payment confirmation on the primary.

## Definition

**Replication** means keeping the same data on several database nodes, so the service survives a node failure and reads can spread across copies.

In the common setup, one node is the **leader** (also called primary): it accepts all writes and records each change in a **WAL** (write-ahead log), an ordered list of changes. **Followers** (replicas) replay that log in order to become identical copies. **Replication lag** is how far a follower trails behind the leader, measured in time or in log position (LSN, log sequence number).

Tiny example: the leader commits order 101 at time 0. A follower 40 ms behind does not have order 101 until time 40. A read sent to that follower at time 10 honestly answers "no such order".

The golden rule of this chapter: **a replica is a copy with a delay, never a second truth.** Every design choice below is about how big that delay may be and who is allowed to see it.

### Three topologies

| Row | Single-leader | Multi-leader | Leaderless |
| --- | --- | --- | --- |
| Who accepts writes | One leader; followers only replay. | Several leaders, often one per region; each replays the others' changes. | Any replica accepts a write and spreads it to the others. |
| Conflict risk | None from writes: one order of changes. | Real: two leaders can edit the same row at once; someone must merge or pick a winner. | Real: concurrent writes to different replicas need version checks to reconcile. |
| Failover | Promote a follower to leader; the promotion must be fenced (below). | A dead leader's region writes to another leader, with more conflicts. | No leader to fail over; reads and writes ask several replicas and compare versions. |
| When to use | The default for most apps: one region, clear ordering. | Writes must stay fast in several regions at once. | Availability first, and the data tolerates reconciliation. |
| Common pitfall | Assuming a follower is current; it is only as fresh as its lag. | Believing conflicts are rare enough to ignore; they arrive on the hottest row. | Believing "any node" means "no coordination"; version comparison is the coordination. |

Which one should you pick? Start single-leader. Move to multi-leader or leaderless only when cross-region write latency or availability forces you, because you are buying conflict handling. The quorum math behind leaderless reads is its own topic (you will learn this in the consistency chapter).

### Synchronous vs asynchronous

| Row | Asynchronous | Synchronous (one standby) |
| --- | --- | --- |
| When the client hears "committed" | As soon as the leader flushes its own WAL. | Only after the standby also flushes the WAL and acknowledges. |
| Write latency | Lowest: local flush only. | Local flush plus one network round trip. |
| Data loss if the leader dies | Writes the followers had not received are lost. | None of the acknowledged writes, as long as that standby survives and is promoted. |
| If the standby dies | Writes continue; lag grows until it returns. | Writes stall, unless you deliberately degrade to async and accept the loss risk. |

Semi-synchronous waits for one follower but stops after a timeout. It bounds the usual loss; it does not promise zero loss, because the timeout path is async. "Sync means zero data loss" without naming which standby survives is a false absolute.

### Lag, and the guarantees users actually feel

Lag is not fixed. It grows when the leader writes faster than a follower replays, when the follower's disk or CPU saturates, when a long analytics query blocks replay, or when one huge transaction arrives at once. Heavy reads on that follower make it worse — a feedback loop.

Three session guarantees name what a single user should experience, even while other users see older data:

- **Read-your-writes:** after you write, your next read shows your write, never the older value. Fix: pin your reads to the leader for a short window after a write, or carry the commit position (LSN or version) and let a follower serve you only once it has replayed that far.
- **Monotonic reads:** once you have seen version 10, your later reads never go back to version 8. Fix: stick a session to one follower, or carry the last version seen and refuse anything older. Sticky sessions break if that follower dies and you land on a more lagging one, so the version token is the stronger fix.
- **Writes-follow-reads:** if you read version 10 and then write based on it, your write must land after version 10, not on a copy still at version 8. Fix: send the read version with the write and apply it only on a node that has caught up.

These are per-session promises, weaker and cheaper than making every read see the newest write. The full menu of consistency models comes later (you will learn this in the consistency chapter).

### Failure modes and their mitigations

**Failover data loss.** The leader dies; the most caught-up follower is promoted. Under async replication, acknowledged writes that never reached any surviving follower are simply gone. Mitigation: a synchronous standby for data that cannot be lost, and a promotion check that picks the follower with the highest replayed position, not the first one that answers.

**Split-brain.** The old leader is not dead, only cut off by a network partition. A follower is promoted, and now two leaders accept writes that diverge. Mitigation: fencing — the old leader must be stopped or blocked from writing (STONITH, "shoot the other node in the head"), and every leadership term carries an epoch number so storage rejects writes stamped with an old epoch. How leaders are elected safely is its own topic (you will learn this in the leader-election chapter).

**Stale-read surprises.** A read lands on a lagging follower right after a write. Mitigation: the session fixes above, plus lag-aware routing — measure each follower's lag and drain it from the read pool past a threshold, so a stalled follower serves nobody.

**WAL pile-up.** A follower is down for hours; the leader keeps the log segments it still needs, and the leader's disk fills. Mitigation: cap log retention, alert on it, and rebuild a long-dead follower from a fresh snapshot instead of replaying days of log.

**Sync standby stall.** The one synchronous standby dies and every commit waits. Mitigation: decide in advance — stall writes (protect data) or degrade to async (protect availability) — and alert loudly either way. Deciding during the incident is how both get lost.

## Example

### Estimation: read scaling and lag loss

Suppose 5,000 writes per second and 25,000 reads per second, with 4 async followers serving reads. Each follower carries 25,000 / 4 = 6,250 reads per second, and the leader is left mostly to writes. But every follower must still replay all 5,000 writes per second: replicas divide reads, they never divide writes.

Now the lag math. At 40 ms of lag, the writes in flight are 5,000 × 0.04 = 200. If the leader dies at that moment and no follower received them, up to about 200 acknowledged writes are lost. That number, not the word "async", is what you defend in an interview. A synchronous standby removes that loss for acknowledged writes and pays one round trip per commit instead.

This query is how you watch lag on a real PostgreSQL leader; the result is a sample, since your numbers will differ:

```sql illustrative
SELECT client_addr, state, sync_state,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS lag_bytes,
       replay_lag
FROM pg_stat_replication;
```

### Lag and read-your-writes in code

This program simulates one leader and one follower with a fixed 40 ms lag. The clock is a plain counter, so the output never changes. Guess first: at which times does the replica read say "stale"?

```java ReplicationLagDemo.java run
// One leader, one follower 40 ms behind: reads can miss fresh writes.
public class ReplicationLagDemo {
    static int primaryVersion = 0;
    static int replicaVersion = 0;
    static int[] applyAt = new int[10];
    static int[] versions = new int[10];
    static int pending = 0;

    static void write(int t) {
        primaryVersion++;
        applyAt[pending] = t + 40;
        versions[pending] = primaryVersion;
        pending++;
        System.out.println("t=" + t + " write v" + primaryVersion
                + " on primary, replica applies at t=" + (t + 40));
    }

    static void readReplica(int t) {
        for (int i = 0; i < pending; i++) {
            if (applyAt[i] <= t && versions[i] > replicaVersion) {
                replicaVersion = versions[i];
            }
        }
        System.out.println("t=" + t + " replica read -> v" + replicaVersion
                + (replicaVersion < primaryVersion ? " (stale)" : ""));
    }

    public static void main(String[] args) {
        write(0);
        readReplica(10);
        System.out.println("t=10 primary read -> v" + primaryVersion + " (read-your-writes pin)");
        readReplica(50);
        write(60);
        readReplica(80);
        readReplica(110);
    }
}
```

**Expected output**

```output
t=0 write v1 on primary, replica applies at t=40
t=10 replica read -> v0 (stale)
t=10 primary read -> v1 (read-your-writes pin)
t=50 replica read -> v1
t=60 write v2 on primary, replica applies at t=100
t=80 replica read -> v1 (stale)
t=110 replica read -> v2
```

The second program prices the sync choice and shows fencing: an old leader with a stale epoch is refused.

```java SyncVsAsyncDemo.java run
// Async vs sync: latency paid per write vs writes lost on failover.
public class SyncVsAsyncDemo {
    public static void main(String[] args) {
        int writesPerSecond = 5000;
        int lagMs = 40;
        int atRisk = writesPerSecond * lagMs / 1000;
        double localFlushMs = 1.5;
        double roundTripMs = 2.5;
        System.out.println("async: commit in " + localFlushMs + " ms, up to " + atRisk + " writes lost if leader dies");
        System.out.println("sync: commit in " + (localFlushMs + roundTripMs) + " ms, 0 acknowledged writes lost");
        int currentEpoch = 2;
        int oldLeaderEpoch = 1;
        System.out.println("old leader (epoch " + oldLeaderEpoch + ") write accepted: " + (oldLeaderEpoch == currentEpoch));
        System.out.println("new leader (epoch " + currentEpoch + ") write accepted: " + (currentEpoch == currentEpoch));
    }
}
```

**Expected output**

```output
async: commit in 1.5 ms, up to 200 writes lost if leader dies
sync: commit in 4.0 ms, 0 acknowledged writes lost
old leader (epoch 1) write accepted: false
new leader (epoch 2) write accepted: true
```

## Dry run

The first write lands on the primary at t=0 as version 1, scheduled to reach the replica at t=40. A replica read at t=10 applies nothing yet, so it returns v0 and is marked stale — this is the vanishing-order bug. The same user pinned to the primary at t=10 sees v1, which is read-your-writes kept. By t=50 the replica has applied v1, so its read is fresh. The second write at t=60 repeats the pattern: stale v1 at t=80, caught up to v2 at t=110. Notice the replica never goes backwards; lag delays truth, it does not rewind it.

In the second program, 5,000 × 40 ms gives 200 writes in flight, the async loss bound. Sync pays 1.5 + 2.5 = 4.0 ms per commit to make it zero for acknowledged writes. The epoch check shows fencing in miniature: after promotion to epoch 2, the old leader's epoch-1 write is rejected.

## Common mistakes

- Routing every read to replicas, including the read right after a user's own write, then debugging "disappearing" orders.
- Adding replicas to fix slow writes. Every replica replays every write; write scaling needs a different tool (you will learn this in the sharding chapter).
- Promoting whichever follower answers first, without checking which one replayed furthest.
- Calling semi-synchronous "zero data loss" when its timeout path silently degrades to async.
- Watching average lag instead of the worst follower; users land on the worst one too.
- Forgetting log retention: a dead follower quietly fills the leader's disk.

## Summary

- **One leader, delayed copies.** The leader orders all writes in its WAL; followers replay it and trail by the lag.
- **Topology is a conflict decision.** Single-leader avoids write conflicts; multi-leader and leaderless buy regional speed or availability and pay with reconciliation.
- **Sync trades latency for loss.** Async commits in local-flush time and can lose lag × write-rate writes (200 in our math); one sync standby costs a round trip and protects acknowledged writes.
- **Session guarantees fix the user-visible bugs.** Read-your-writes and monotonic reads are kept with leader pinning or version tokens, not by making every read hit the leader.
- **Failover needs fencing.** Promotion without epoch checks and stopping the old leader invites split-brain, where two leaders diverge.

Next, the sharding chapter splits the data itself when one leader's write ceiling is the problem.

## Practice

1. A leader takes 2,000 writes per second and its followers lag by 250 ms. About how many acknowledged writes are at risk if the leader dies?

:::answer
2,000 × 0.25 = 500 writes are in flight. Under async replication, up to about 500 acknowledged writes can be lost if no surviving follower received them.
:::

2. Reads are 12,000 per second and you have 3 read replicas. How many reads per second does each replica carry if reads spread evenly, and how many writes per second must each still replay if the leader takes 3,000 writes per second?

:::answer
Each replica carries 12,000 / 3 = 4,000 reads per second. Each must still replay all 3,000 writes per second, because replication copies every write to every follower.
:::

3. A user edits her profile, refreshes, and sees the old name, then refreshes again and sees the new name. Which guarantee broke, and name two fixes.

:::answer
Read-your-writes broke: her refresh read a lagging replica. Fixes: pin her reads to the leader briefly after the write, or send the write's version/LSN with the read and serve it only from a replica that has replayed that far.
:::

4. Your sync standby dies at peak traffic. What are the two honest choices, and what does each one risk?

:::answer
Stall writes until a standby returns, protecting acknowledged data but losing availability; or degrade to async, keeping writes flowing but accepting that a leader crash can now lose recent acknowledged writes. The choice should be configured and alerted in advance, not improvised.
:::

## Interview Q&A

:::qa
Async or sync replication: which do you pick?
---
Say: "Async commits after the leader's local flush, so writes are fast, but a leader crash can lose the writes still in flight — lag times write rate. One synchronous standby costs a network round trip per commit and protects acknowledged writes. I use sync for data that cannot be lost and async replicas for read scaling."
:::

:::qa
What is split-brain and how do you prevent it?
---
Say: "Split-brain is when a partitioned old leader and a newly promoted leader both accept writes and diverge. I prevent it with fencing: stop or block the old leader, and stamp each leadership term with an epoch so storage rejects old-epoch writes. Promotion alone, without fencing, is not safe."
:::

:::qa
How do you give read-your-writes without sending all reads to the leader?
---
Say: "I pin only the writing user's reads to the leader for a short window, or I return the commit position and let a replica serve the read once it has replayed that far. Everyone else keeps reading from replicas. That keeps the guarantee where the user can feel it, at small cost."
:::

:::qa
Why do replicas not help write throughput?
---
Say: "Every replica must replay every write, so each one does the leader's full write work plus its share of reads. Replicas divide read load and add fault tolerance. When one leader's writes saturate, the answer is sharding the data, not more copies of it."
:::

:::qa
What makes replication lag spike in production?
---
Say: "A follower that cannot replay as fast as the leader writes: saturated disk or CPU, a long analytics query blocking replay, or one huge transaction arriving at once. Heavy reads on that follower make it worse, so I route reads by measured lag and drain followers past a threshold."
:::

## Problems

Official docs behind this course:

1. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
4. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
6. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)

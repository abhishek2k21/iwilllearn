---
title: "Consistency models"
slug: consistency
section: system-design
description: "Linearizability, sequential, causal and eventual consistency defined precisely, tunable quorum R + W > N, read-repair and anti-entropy."
tags: ["consistency","quorum","stale"]
code: java
interview:
  prompt: "Users sometimes see an older profile after saving, and occasionally go backwards to an even older version. In 90 seconds: what consistency do you promise, and how do quorums enforce it?"
  junior: "I will use eventual consistency with replicas so writes are fast and data syncs soon. Users may see old data briefly, but it should catch up and be fine for profiles."
  senior: "Choose per data: linearizable or quorum reads for saves the user must see, eventual for feeds. With N=5, R=3 and W=3 overlap because 3+3 is greater than 5, tolerating 2 dead replicas each way, at the cost of waiting for the slowest of three answers. Read-repair and anti-entropy converge lagging replicas, and a last-seen version token stops reads going backwards from version 10 to 8. On a minority partition I fail writes rather than silently weakening the quorum."
---

## Why it matters

Branch notice boards show the same price list, but the courier updates them at different times, so two branches honestly show different prices. A consistency model is your promise about that gap: who may see the old price, for how long, and in what order.

Without a named promise, "usually fresh" leaks into production as vanishing edits and balances that go backwards. With the strongest promise everywhere, every read pays coordination latency even for a view counter nobody audits. The interviewer wants the spectrum and the price of each step. Where you'll see this in a real job: balances and inventory on the strong end, feeds and counters on the relaxed end.

## Definition

A **consistency model** is the contract for which values readers may observe, and in what order, when data lives on several replicas that update at different times. It is a spectrum of promises, not a strong-versus-eventual switch. From strongest to weakest of the models in this chapter:

- **Linearizability** (what people usually mean by "strong consistency"): every operation appears to take effect at one instant between its start and its finish, and real time is respected — if a write finished before a read started, that read must see the write or a newer one. The system behaves like a single copy.
- **Sequential consistency:** all processes see operations in one common order, and each process's own operations keep their program order — but real time is not respected. If process A finishes writing x=1 and process B then reads x, B may still get the old value, as long as the common order places B's read before A's write. If A itself reads after its own write, it must see x=1.
- **Causal consistency:** operations that are causally related — a comment written after reading a post — appear in that order everywhere: whoever sees the comment must already see the post. Concurrent, unrelated operations may appear in different orders on different replicas.
- **Eventual consistency:** if writes stop, all replicas converge to the same value eventually. The model itself promises no time bound; a read during the gap may return any older value, and two readers may disagree.

Separate from that ladder sit **session guarantees** (read-your-writes, monotonic reads, from the databases-replication chapter): promises to one client about its own view, which can be layered on a weaker model cheaply with version tokens.

The golden rule of this chapter: **name the promise per data type, then pay only for that promise.** "Strong everywhere" and "eventual everywhere" are both design failures; the skill is placing each feature on the spectrum.

### The spectrum, priced

| Row | Linearizable | Sequential | Causal | Eventual |
| --- | --- | --- | --- | --- |
| Promise | Single-copy behaviour, real time respected. | One common order, program order kept, real time not. | Cause before effect, everywhere. | Convergence if writes stop; no bound. |
| Stale read possible? | No, not after the write completed. | Yes, for another process's completed write. | Yes, for unrelated concurrent writes. | Yes, until replicas catch up. |
| Typical cost | Coordination on reads and writes; unavailable on the minority side of a partition. | Ordering coordination, slightly cheaper than linearizable. | Tracking dependencies (versions) per write. | Cheapest and most available; conflicts are yours to resolve. |
| Fits | Balances, inventory, locks, uniqueness. | Rarely chosen directly; know it to define the ladder. | Feeds, comments, collaborative editing. | Counters, likes, analytics, DNS-style data. |
| Common pitfall | Paying for it on data nobody audits. | Assuming it forbids stale reads; it does not. | Forgetting a dependency the app created outside the database. | Assuming "eventual" means "within a second"; the model sets no bound. |

Which one should you pick? The weakest model whose broken promise no user can detect or be harmed by — then add session guarantees where one user's own view must not go backwards.

### Tunable consistency: quorums

Leaderless and some replicated stores let each operation choose how many replicas must answer. With `N` replicas, a write acknowledged by `W` of them and a read answered by `R` of them, whenever `R + W > N` the two sets must overlap on at least one replica, and that replica holds the latest completed write — provided versions are compared correctly and the quorum is strict, not "sloppy" (writing to stand-in nodes during a partition breaks the overlap argument). The reader takes the highest version among the `R` answers.

The knobs trade against each other. `W = N, R = 1`: reads are single-node fast, but one dead replica blocks writes. `W = 1, R = N`: writes are fast, reads pay for everyone. `R + W <= N`: both are fast and available, and stale reads are back on the table. Some stores expose `R` and `W` per query, so one table can serve a strong balance read and an eventual counter read — tunable consistency. Quorum overlap alone is still not a blank cheque for linearizability: concurrent writes need a real ordering rule, and last-writer-wins by wall clock can silently discard the truly later write when clocks skew. Full ordering machinery is its own topic (you will learn this in the consensus-quorum chapter).

### How replicas converge: read-repair and anti-entropy

Two mechanisms close the gap. **Read-repair:** a quorum read that gets differing versions returns the newest and writes it back to the lagging replicas it heard from; it only heals data that is read. **Anti-entropy:** replicas periodically compare data summaries (often Merkle-tree hashes, so only differing ranges move) and copy what is missing; it heals everything, including cold data, at steady background cost. Production commonly runs both.

### Failure modes and their mitigations

**Stale read.** A read lands on a replica that has not applied the latest write. It returns success with an old value — not an error. Mitigation: quorum reads where freshness matters, session tokens where only the writer's own view matters, and honesty in the API about which one a given endpoint promises.

**Going backwards.** A user sees version 10, then a later read returns version 8 from a more lagging replica. Mitigation: monotonic reads via a last-seen version token; refuse or re-route answers older than the token.

**Lost update.** Two clients write the same key concurrently on different replicas; reconciliation keeps one and drops the other. Mitigation: version vectors to detect true concurrency instead of pretending wall clocks order everything, then merge, keep both, or surface the conflict — chosen per data type, in advance.

**Quorum unavailable.** A partition leaves a minority side that cannot gather `W` acknowledgements, so writes there fail or queue. That is the price of the overlap promise, not a bug. Mitigation: choose `R` and `W` knowing which side must keep serving, and never quietly fall back to `W = 1` while still advertising strong reads.

**Clock-skew last-writer-wins.** A replica with a fast clock stamps an older write as newest, and the real latest write loses. Mitigation: logical versions or hybrid clocks for ordering; treat wall-clock timestamps as display data, not truth.

## Example

### Estimation: what each quorum setting tolerates

Take `N = 5` replicas. A setting tolerates `N - W` dead replicas for writes and `N - R` for reads, because that many can be missing while the quorum still forms. `W = 3, R = 3`: overlap (3 + 3 = 6 > 5), tolerates 2 dead for both reads and writes. `W = 5, R = 1`: overlap, reads tolerate 4 dead, writes tolerate 0 — one dead replica stops all writes. `W = 2, R = 4`: overlap, writes tolerate 3 dead, reads tolerate 1; a write-heavy, read-rare shape. `W = 1, R = 1`: tolerates 4 dead either way and promises almost nothing about freshness.

Latency follows the slowest answer you wait for. If three replicas answer in 2, 9, and 14 ms, an `R = 3` read waits 14 ms, while `R = 2` waits 9 ms and takes the newer of two versions. Those are assumed numbers for the shape of the argument; your cluster's measured percentiles replace them.

### Quorum read and read-repair in code

Five replicas hold versions [10, 10, 10, 9, 8]: a `W = 3` write reached three of them. Guess first: what does an `R = 3` read from nodes 0, 3, 4 return, and what does an `R = 1` read from node 4 return?

```java QuorumDemo.java run
// N=5, W=3: an R=3 read overlaps the write set and finds v10.
public class QuorumDemo {
    public static void main(String[] args) {
        int[] versions = {10, 10, 10, 9, 8};
        int[] readNodes = {0, 3, 4};
        int newest = 0;
        for (int node : readNodes) {
            System.out.println("node " + node + " answers v" + versions[node]);
            newest = Math.max(newest, versions[node]);
        }
        System.out.println("R=3 read returns v" + newest);
        for (int node : readNodes) {
            if (versions[node] < newest) {
                System.out.println("read-repair node " + node + ": v" + versions[node] + " -> v" + newest);
            }
        }
        System.out.println("R=1 read from node 4 returns v" + versions[4] + " (stale)");
        System.out.println("R+W>N for R=3,W=3,N=5: " + (3 + 3 > 5));
        System.out.println("R+W>N for R=2,W=2,N=5: " + (2 + 2 > 5));
    }
}
```

**Expected output**

```output
node 0 answers v10
node 3 answers v9
node 4 answers v8
R=3 read returns v10
read-repair node 3: v9 -> v10
read-repair node 4: v8 -> v10
R=1 read from node 4 returns v8 (stale)
R+W>N for R=3,W=3,N=5: true
R+W>N for R=2,W=2,N=5: false
```

The second program enforces session guarantees with a version token: a replica may serve this client only at or past the version the client already wrote or saw.

```java SessionGuaranteeDemo.java run
// Version token: never serve this client a version older than it saw.
public class SessionGuaranteeDemo {
    public static void main(String[] args) {
        int minVersion = 10; // this client just wrote v10
        int[] replicaVersions = {8, 9, 10};
        for (int v : replicaVersions) {
            System.out.println("replica at v" + v + " serves client: " + (v >= minVersion));
        }
        int lastSeen = 10;
        int[] laterReads = {9, 11};
        for (int v : laterReads) {
            boolean ok = v >= lastSeen;
            System.out.println("later read v" + v + " accepted: " + ok);
            if (ok) {
                lastSeen = v;
            }
        }
        System.out.println("client token now v" + lastSeen);
    }
}
```

**Expected output**

```output
replica at v8 serves client: false
replica at v9 serves client: false
replica at v10 serves client: true
later read v9 accepted: false
later read v11 accepted: true
client token now v11
```

## Dry run

In the quorum program, nodes 0, 3, and 4 answer v10, v9, and v8. The coordinator returns the maximum, v10 — guaranteed present because `R + W = 6 > 5` forces the read set and the write set to share a node. It then read-repairs nodes 3 and 4 up to v10, so the next read is likelier to be fresh even at `R = 1`. The `R = 1` read from node 4 shows the other contract: v8, stale, returned successfully. Finally, `R = 2, W = 2` fails the overlap test (4 is not greater than 5), so those sets can miss each other entirely.

In the session program, the client carries `minVersion = 10` from its own write. Replicas at v8 and v9 refuse it (in production: wait, redirect, or retry elsewhere); the v10 replica serves it — read-your-writes without a quorum. Later v9 is rejected because the client saw v10 (monotonic reads); v11 is accepted and the token advances.

## Common mistakes

- Saying "strong versus eventual" as if nothing exists between, then being unable to place causal or session guarantees.
- Configuring `R = 2, W = 2, N = 5` and calling it strong; 2 + 2 = 4 is not greater than 5.
- Treating a stale read as an error to retry blindly; it is the contract you chose, returning success.
- Using wall-clock last-writer-wins and trusting it under clock skew.
- Promising linearizability from quorum overlap alone while using sloppy quorums or unordered concurrent writes.
- Forgetting anti-entropy, so cold data that nobody reads stays diverged indefinitely.

## Summary

- **A spectrum, not a switch.** Linearizable, sequential, causal, and eventual promise strictly less in that order; session guarantees layer on top per client.
- **Definitions are testable.** Sequential consistency still allows another process to read stale; eventual promises convergence with no time bound.
- **Quorums make it tunable.** `R + W > N` forces overlap; the split between `R` and `W` prices read latency, write latency, and failure tolerance (`N - R`, `N - W`).
- **Convergence is machinery.** Read-repair heals hot data on the read path; anti-entropy heals everything in the background.
- **Overlap is not magic.** Sloppy quorums, concurrent writes, and skewed clocks each break naive quorum claims; ordering needs versions or consensus.

Next, the acid-base-pacelc chapter puts these promises next to availability and latency during partitions.

## Practice

1. With `N = 5` and `W = 2`, what is the smallest `R` that guarantees overlap, and how many dead replicas do reads then tolerate?

:::answer
`R` must satisfy `R + 2 > 5`, so `R = 4` is the smallest. Reads then tolerate `N - R = 1` dead replica; writes tolerate `N - W = 3`.
:::

2. A store runs `N = 3, W = 3, R = 1`. One replica dies. Which operations keep working, and which stop?

:::answer
Reads keep working (`R = 1` needs any one live replica, and overlap held while writes succeeded). Writes stop, because `W = 3` needs all three replicas and only two are alive.
:::

3. Process A writes x=1 and the write completes. Process B then reads x and gets the old value. Which models allow this, and which forbid it?

:::answer
Linearizability forbids it, because real time is respected. Sequential consistency allows it if the common order places B's read before A's write. Causal and eventual also allow it, since B's read has no causal link to A's write.
:::

4. A comment is visible on a replica but the post it replies to is not. Which guarantee is broken, and what mechanism prevents it?

:::answer
Causal consistency is broken: the comment causally depends on the post, so the post must be visible first. Tracking each write's dependencies (the versions it read) and applying a write only after its dependencies prevents it.
:::

## Interview Q&A

:::qa
Linearizable, sequential, causal, eventual: define each in one line.
---
Say: "Linearizable behaves like one copy and respects real time. Sequential gives one common order keeping each process's program order, but another process can still read stale. Causal keeps cause before effect while unrelated writes may reorder. Eventual promises convergence if writes stop, with no time bound."
:::

:::qa
How does R + W > N help, and where does the argument break?
---
Say: "With N replicas, a write on W and a read from R must share a replica when R plus W exceeds N, so the read sees the latest completed write if versions compare correctly. It breaks with sloppy quorums, unordered concurrent writes, and wall-clock last-writer-wins under skew. Overlap is necessary bookkeeping, not full linearizability by itself."
:::

:::qa
Read-repair or anti-entropy?
---
Say: "Both. Read-repair fixes lagging replicas a quorum read just heard from, which heals hot keys fast. Anti-entropy compares data summaries in the background and heals everything, including cold keys nobody reads. Read-repair alone leaves cold divergence forever."
:::

:::qa
How do you keep read-your-writes on an eventually consistent store?
---
Say: "The client carries the version it wrote as a token, and a replica serves it only once it has applied that version, otherwise the read waits or routes elsewhere. The same token, updated to the newest version seen, gives monotonic reads. It is a per-session promise, far cheaper than strong reads for everyone."
:::

:::qa
Which data gets strong consistency in your design, and which does not?
---
Say: "Balances, inventory, and uniqueness get linearizable reads because a stale answer causes real harm. Feeds, counters, and likes get causal or eventual with session guarantees, because a brief lag is invisible. I name the promise per data type and pay coordination cost only where the harm is."
:::

## Problems

Official docs behind this course:

1. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
4. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
5. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
6. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)

---
title: "Consensus and quorum"
slug: consensus-quorum
section: system-design
description: "Majority quorums, R + W > N and its caveats, Raft leader election and log replication, Paxos shape, and odd cluster sizing."
tags: ["consensus", "quorum"]
code: java
interview:
  prompt: "A 5-node metadata cluster splits 2 and 3 during a network partition. In 90 seconds, explain which side can write, quorum math, and why not use 4 nodes."
  junior: "We will use Raft consensus with leader election so all nodes agree. If leader fails, a new leader is elected and the system continues working without data loss in most cases."
  senior: "Majority of 5 is 3, and any two majorities share at least one node, so only the 3-node side can elect a leader and commit; the 2-node side must refuse writes, which prevents split-brain. With R plus W greater than N, reads overlap writes. Four nodes still need 3 for quorum and tolerate only 1 failure, same as 3 nodes, so odd sizes like 3 or 5 are the sensible choice."
---

## Why it matters

Five committee members must sign a decision before it counts, and the same five people cannot form two different majorities in two separate rooms. That one fact is how distributed nodes agree on a single leader and a single order of writes, even when some nodes crash or the network splits. Without it, two sides can both crown a leader and accept conflicting writes, which is split-brain. Where you'll see this in a real job: metadata stores, lock services, and the control plane that decides who the primary is.

## Definition

Consensus is agreement among nodes on one value, one leader, or one log order, despite crashes and partitions. A quorum is the minimum number of nodes that must take part for a decision to count; a majority quorum is floor(N/2) + 1 of N nodes.

Tiny example: with 5 nodes, a majority is 3. Any two groups of 3 drawn from the same 5 share at least one node, so two conflicting decisions cannot both collect a majority without that shared node seeing both.

Nodes here crash or go silent but do not lie; agreement against lying nodes is out of scope.

### Quorum math: N, R, and W

For replicated data, N is the number of copies, W is how many copies must acknowledge a write, and R is how many copies a read contacts, returning the newest version it finds. If R + W > N, the read set and write set must overlap in at least R + W - N nodes, so the read meets at least one copy holding that write. With N = 5, W = 3, R = 3, the overlap is at least 1. With W = 2, R = 2, the sum is 4, which is not greater than 5, so a read can miss the write entirely.

If W > N/2, any two writes overlap; if R > N/2, any two reads overlap. Writes tolerate N - W failures and reads N - R, so N = 5, W = 4, R = 2 tolerates 1 write failure but 3 read failures: available reads bought with fragile writes.

Cluster size follows: N = 2f + 1 nodes tolerate f failures, so 3 tolerate 1, 5 tolerate 2, and 7 tolerate 3. Four nodes need a quorum of 3, tolerate only 1, and stall on a 2-versus-2 split, so consensus clusters are usually 3 or 5.

### When R + W > N still serves stale data

The overlap rule is conditional, not magic. It holds only if the write really reached W copies before being acknowledged, the read really contacts R copies of the same set, and the read picks the newest version by a trustworthy version comparison.

Sloppy quorum breaks it: when the intended copies are unreachable, some stores count a write on a substitute node outside the set, with a hint to hand it off later. That improves availability, but the read set may now miss the write, so the strict overlap guarantee is gone until handoff completes.

Concurrent writes break the simple story too: two writes can each reach W copies in different orders, and a read may meet either first. Overlap does not order competing writes, and wall-clock timestamps are weak under clock skew; consensus below exists to give one agreed order. Read repair pushes the newest version to stale copies a read met, but does not fix that read.

### Raft and Paxos, the shape

Raft splits consensus into leader election and log replication. Nodes are followers, candidates, or leader, and time is divided into terms, numbered increasingly. A follower that hears no heartbeat within a randomized election timeout becomes a candidate, raises the term, and asks for votes; a candidate with a majority of votes, and a log at least as up to date as the voters', becomes leader for that term. Randomized timeouts make it likely one candidate starts first, avoiding repeated split votes.

The leader appends commands to its log and replicates them. An entry is committed once a majority store it, leader included; only then is it applied and safely acknowledged. It cannot later be lost: any future leader needs a majority, which overlaps the committing majority, and voters refuse a candidate missing committed entries. An uncommitted entry on a minority may be overwritten, so a client with no answer must retry idempotently (idempotency chapter).

Paxos uses proposers, acceptors, and learners: a majority of acceptors accept a numbered proposal, and higher numbers override lower ones. Multi-Paxos adds a stable leader to order many values. Raft is taught first because its roles are explicit; the safety core, majority intersection plus increasing numbers, is shared.

| Row | Raft | Paxos | Quorum read/write (no leader) |
| --- | --- | --- | --- |
| What it is | Leader election plus replicated log | Numbered proposals accepted by a majority | Each operation contacts R or W copies directly |
| Order guarantee | One agreed log order for all commands | One agreed value per slot; Multi-Paxos orders many | No total order; concurrent writes can conflict |
| During a partition | Majority side elects a leader and commits; minority refuses | Majority side can still accept proposals | Depends on R and W; sloppy quorum may accept and diverge |
| When to use | Metadata, locks, configuration, primary election | Same agreement problems, where its shape fits | High-throughput data where conflicts are mergeable |
| Cost | Majority round trip and disk sync per commit | Similar majority cost, more moving parts to implement | Cheaper per operation, but merging is your problem |
| Common pitfall | Treating uncommitted entries as durable | Implementing single-decree Paxos and calling it a log | Believing R + W > N orders concurrent writes |

Which one should you pick? Use consensus where one agreed order protects correctness, such as who leads or what configuration is current. Use plain quorum reads and writes where throughput matters and conflicts can be merged.

### Failure modes and their mitigations

Split vote: two candidates split the votes so nobody reaches a majority. Mitigation: randomized election timeouts, then a new term; one candidate usually starts first and wins.

Leader crash mid-write: the entry reached a minority and was never committed, so it may vanish under the next leader. Mitigation: acknowledge clients only after majority commit, and make client retries idempotent.

Minority partition: the smaller side cannot elect a leader and must refuse writes. Mitigation: this refusal is the safety mechanism; route clients to the majority side and return a clear retryable error.

Stale leader after a long pause: an old leader wakes believing it still leads and writes with an old term. Mitigation: every message and storage write carries the term, and anything seeing a higher term steps down or is rejected; this check is a fencing token (you will learn leader leases in the leader-election chapter).

Slow majority: commit waits for the slowest majority node, disk sync included, so cross-region placement taxes every write. Mitigation: nearby zones, 3 or 5 nodes, and bulk data outside the log.

Even cluster size: 4 nodes tolerate no more than 3 and stall on a 2-versus-2 split. Mitigation: odd sizes; with 5, maintenance plus one crash still leaves a majority.

## Example

### Estimation: sizing and commit latency

A 5-node cluster tolerates 2 failures, so maintenance plus one crash still leaves a majority of 3; a 3-node cluster loses quorum in that same week. Seven tolerates 3 but waits for 4 acknowledgements instead of 3.

Assume an 8 ms follower round trip and 2 ms disk sync. The leader waits for the second-fastest follower, so a commit takes roughly 8 + 2 = 10 ms: the price of an agreed order, and why consensus guards metadata, not bulk data.

:::diagram
title: Raft commit on a majority
caption: The leader replicates one log entry; once a majority of five store it, the entry is committed and cannot be lost.
lane: Client write | Leader appends entry | Two followers store it | 3 of 5: committed
lane: Minority side | Candidate asks for votes | Only 2 of 5 votes | No leader, writes refused
:::

### Quorum math in code

Guess first: which of the three read/write settings below guarantee overlap?

```java QuorumMathDemo.java run
// Majority sizes and the R + W > N overlap rule.
public class QuorumMathDemo {
    static void cluster(int n) {
        int quorum = n / 2 + 1;
        System.out.println("N=" + n + " quorum=" + quorum
                + " tolerates=" + (n - quorum));
    }

    static void check(int n, int w, int r) {
        boolean overlap = r + w > n;
        System.out.println("N=" + n + " W=" + w + " R=" + r
                + " overlap=" + overlap
                + " minShared=" + Math.max(0, r + w - n));
    }

    public static void main(String[] args) {
        cluster(3);
        cluster(4);
        cluster(5);
        cluster(7);
        check(5, 3, 3);
        check(5, 2, 2);
        check(5, 4, 2);
    }
}
```

**Expected output**

```output
N=3 quorum=2 tolerates=1
N=4 quorum=3 tolerates=1
N=5 quorum=3 tolerates=2
N=7 quorum=4 tolerates=3
N=5 W=3 R=3 overlap=true minShared=1
N=5 W=2 R=2 overlap=false minShared=0
N=5 W=4 R=2 overlap=true minShared=1
```

The second program models one Raft commit and one failed minority election in a 5-node cluster at term 7.

```java RaftCommitDemo.java run
// Commit needs a majority; a minority cannot elect a leader.
public class RaftCommitDemo {
    public static void main(String[] args) {
        int n = 5, quorum = n / 2 + 1, stored = 1; // leader itself
        System.out.println("term 7 leader stored entry 42, count=" + stored);
        for (int follower = 1; follower <= 2; follower++) {
            stored++;
            System.out.println("follower " + follower + " stored, count=" + stored);
        }
        System.out.println("committed=" + (stored >= quorum));
        int minorityVotes = 2;
        System.out.println("minority votes=" + minorityVotes
                + " leader=" + (minorityVotes >= quorum));
    }
}
```

**Expected output**

```output
term 7 leader stored entry 42, count=1
follower 1 stored, count=2
follower 2 stored, count=3
committed=true
minority votes=2 leader=false
```

## Dry run

In the first program, integer division gives the quorum directly: 3/2 + 1 = 2, 4/2 + 1 = 3, 5/2 + 1 = 3, and 7/2 + 1 = 4, so tolerated failures print 1, 1, 2, and 3; note that 4 nodes tolerate no more than 3. The checks print overlap true for W = 3, R = 3 (sum 6, at least 1 shared) and for W = 4, R = 2 (sum 6, at least 1 shared), but false for W = 2, R = 2, whose sum 4 does not exceed 5. In the second program, the leader counts itself first, so `stored` starts at 1; two follower acknowledgements raise it to 3, which meets the quorum of 3, so `committed` prints true without waiting for the remaining two followers. The minority candidate collects only 2 votes, below quorum, so `leader` prints false and that side must refuse writes.

## Common mistakes

- Sizing a consensus cluster with an even number of nodes, paying for 4 while tolerating the same 1 failure as 3.
- Believing R + W > N is unconditional, while sloppy quorum, hinted handoff, or a write acknowledged early quietly breaks the overlap.
- Treating an uncommitted log entry as durable, when a new leader may overwrite it.
- Letting a stale leader write without a term check, so a paused old leader overwrites newer committed state.
- Putting bulk, high-throughput data through consensus, when every commit pays a majority round trip and disk sync.
- Placing consensus nodes across far-apart regions, then wondering why every write is slow.

## Summary

- **Majority intersection.** Any two majorities share a node, so conflicting decisions cannot both collect one.
- **Odd sizes.** 2f + 1 nodes tolerate f failures; 3 and 5 are the usual choices, and 4 buys nothing over 3.
- **Quorum conditions.** R + W > N gives read/write overlap, W > N/2 gives write/write overlap, and both hold only under their stated conditions.
- **Raft shape.** Randomized-timeout election by majority, leader log replication, commit once a majority stores the entry.
- **Committed means kept.** A majority-committed entry survives leader crashes; an uncommitted one may be overwritten, so clients need idempotent retries.

Next, the queues chapter moves from agreeing on order to handing work between producers and consumers.

## Practice

1. With N = 7, W = 4, R = 4, is overlap guaranteed, what is the minimum shared count, and how many failures do reads and writes each tolerate?

:::answer
R + W = 8 > 7, so overlap is guaranteed with at least 8 - 7 = 1 shared node. Writes tolerate N - W = 3 failures and reads tolerate N - R = 3 failures.
:::

2. A 6-node cluster is proposed because "more nodes must be safer". Compare its quorum and fault tolerance with 5 nodes.

:::answer
Six nodes need a quorum of 6/2 + 1 = 4 and tolerate 6 - 4 = 2 failures, exactly the same tolerance as 5 nodes with quorum 3. The extra node adds cost and a larger majority to wait for, and a 3-versus-3 split leaves no side with a quorum.
:::

3. A store uses N = 3, W = 2, R = 2, but during a failure it counts a write on a substitute node outside the replica set. A read then returns the old value. Did R + W > N fail?

:::answer
The arithmetic did not fail; its conditions did. Sloppy quorum counted a substitute outside the set, so the read set of the real replicas could miss the write until hinted handoff completes. The strict overlap guarantee returns only when the write reaches the intended set.
:::

4. A Raft leader stores an entry on itself and one follower in a 5-node cluster, then crashes before answering the client. Is the entry committed, and what should the client do?

:::answer
No: 2 copies are below the majority of 3, so the entry is uncommitted and a new leader may overwrite it. The client got no answer, so it should retry with an idempotency key rather than assuming the write either happened or did not.
:::

## Interview Q&A

:::qa
Why does a majority quorum prevent split-brain?
---
Say: "Any two majorities of the same cluster share at least one node, so both sides of a partition cannot collect one. The minority side cannot elect a leader or commit, and must refuse. That deliberate refusal is what keeps one agreed history."
:::

:::qa
What does R + W > N guarantee, and when does it break?
---
Say: "It guarantees the read set and write set overlap, so a read meets a copy holding the write, provided the write reached W copies before acknowledgement and the read picks the newest version. Sloppy quorum with hinted handoff breaks the overlap by counting a substitute node. Concurrent writes also still need an ordering rule."
:::

:::qa
How does Raft commit a write?
---
Say: "A leader elected by majority vote for a term appends the command to its log and replicates it to followers. Once a majority, leader included, store the entry, it is committed and can be acknowledged. Any future leader must overlap that majority, so a committed entry cannot be lost."
:::

:::qa
Raft or Paxos: what is the practical difference?
---
Say: "Both rest on majority intersection and increasing term or proposal numbers. Paxos agrees one value per slot with proposers and acceptors, and Multi-Paxos adds a stable leader. Raft makes the leader, election, and log explicit, which most teams find easier to implement and reason about."
:::

:::qa
Why are consensus clusters usually 3 or 5 nodes?
---
Say: "Odd sizes maximise tolerance per node: 3 nodes tolerate 1 failure and 5 tolerate 2, while 4 tolerates only 1 and stalls on a 2-versus-2 split. Five also survives maintenance plus one crash. Larger clusters wait for bigger majorities, so commits get slower."
:::

## Problems

Official docs behind this chapter:

1. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
2. [Redis cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
3. [Redis distributed locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
4. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
5. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
6. [DynamoDB global tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)

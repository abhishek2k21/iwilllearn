---
title: "Leader election"
slug: leader-election
section: system-design
description: "Choosing one writer with majority votes and a lease, and using monotonic fencing tokens so a stale leader cannot write after losing leadership."
tags: ["lease", "election", "split-brain", "fencing"]
code: java
interview:
  prompt: "Only one node may run the billing job, but the leader froze in a long GC pause. In 90 seconds: how do you elect a replacement without two leaders writing?"
  junior: "Nodes can heartbeat the leader and elect a new one if it stops responding. The old leader will notice it lost leadership when it wakes up and stop running the job."
  senior: "Majority voting elects at most one leader per term, 2 of 3 or 3 of 5 nodes, and a lease bounds how long it may lead without renewal, renewed well inside expiry such as every 3 seconds for a 10-second lease. The GC-pause trap is that the old leader wakes believing it still leads, so every write carries a monotonic fencing token: storage that has seen token 42 rejects the stale leader's token 41. The price is availability, since a minority partition gets no leader by design."
---

## Why it matters

Picture one microphone and three speakers. Only the person holding the mic should talk; if two people grab a mic each, the room hears two speeches at once. The picture is exact: many machines can serve reads, but for one job — writing the primary copy, running the nightly billing — exactly one should act.

Without election, a crashed primary means no writer; a duplicated cron job means two. Interviewers ask how you pick one leader *and* stop the old one writing. Real jobs: database primaries, job schedulers, etcd/ZooKeeper metadata services.

## Definition

**Leader election** is choosing one node, the **leader**, to do a job the others must not do at the same time. The others are **followers**. A **lease** is leadership with an expiry: renew it, or leadership can pass on. A **fencing token** increases with every new leader; storage remembers the highest accepted and rejects smaller ones.

The golden rule of this chapter: **a timeout can suspect a leader is dead, but only fencing at the storage stops a stale leader from writing.**

Tiny example: A leads with token 41. A freezes, its lease expires, B is elected with token 42 and writes. A wakes up and writes with token 41. Storage has already seen 42, so it rejects A.

### How it works

### Election needs a majority

The `consensus-quorum` chapter covered the voting math; here it decides who may lead. In a 3-node cluster a majority is `3/2 + 1 = 2` (integer division); in a 5-node cluster it is 3. A candidate needs votes from a majority, so two candidates in the same term cannot both win: any two majorities overlap in at least one node, and that node votes once per term.

In a partition, only the majority side can elect; the minority must stop leading — the availability price of at most one leader, the CP choice from `cap`. Even sizes buy nothing: 4 nodes need 3 votes, the same one-failure tolerance as 3, so clusters are usually odd-sized.

### Heartbeat, timeout, lease — three different things

A **heartbeat** is only a ping: "I answered." A **timeout** is a guess: "no answer for X seconds, so probably dead." Silence cannot distinguish crashed from slow — a long garbage-collection (GC) pause, a stalled disk, or a delayed network all look identical to a crash. That is why a timeout alone is never sufficient for safety.

A **lease** turns the guess into a contract with a deadline: renew before expiry, or followers may elect after it ends. Short lease: fast failover, but a brief GC pause triggers needless elections. Long lease: stable, but a real crash leaves no leader longer. With a 10-second lease renewed every 3 seconds, a crash is detected roughly 3 to 10 seconds after it happens — 10 if the leader died just after renewing, about 3 if it died just before the next renewal — plus the election itself.

### The GC-pause trap and fencing tokens

Here is the failure that breaks naive leases. A holds a lease until second 10. At second 8, A's process freezes in a GC pause. The lease expires, B is elected with a higher fencing token and writes. At second 14, A resumes. Inside A, almost no time seems to have passed; it still believes it is leader and writes. Two leaders have now written: **split brain**.

Checking "am I still leader?" just before writing does not fix this, because the pause can happen between the check and the write. The fix is the fencing token, checked by the storage itself on every write:

```text
A leader, token 41 ---- GC pause ---- lease expires
B elected, token 42 -> write(42) accepted, storage remembers 42
A wakes, still thinks it leads -> write(41) REJECTED (41 < 42)
```

Tokens must be **monotonic**: every new leader gets a strictly larger token than any before it. A Raft term, an etcd revision, or a ZooKeeper sequential-node suffix can all serve, because consensus already orders them. The same leader writes many times with its one token, so storage accepts a token equal to the highest seen and rejects only smaller ones.

One honest limit: fencing rejects a stale write only after storage has seen the newer token. If A's stale write arrives before B's first write, storage cannot yet know A is stale. Fencing shrinks the danger window; designs that cannot tolerate even that need the write itself to go through consensus, as Raft log replication does.

### How etcd and ZooKeeper do it

Both sit on consensus, so "who is leader?" is itself agreed by a majority.

In **ZooKeeper**, each candidate creates an **ephemeral sequential node** — ephemeral means ZooKeeper deletes it when the creator's session ends, sequential means the name gets an increasing suffix. The smallest suffix leads. Each follower watches only its predecessor, so when the leader's node disappears, exactly one follower wakes, not the whole herd. The node disappears when the session *times out*, not the instant the process crashes.

In **etcd**, a candidate puts a leader key attached to a **lease** with a TTL (time to live) and keeps renewing it with keepalive messages. If renewals stop, the lease expires, etcd deletes the key, and watchers see the deletion and race for leadership. The key's creation revision increases over time, so it can double as a fencing token.

| Question | Timeout only | Lease only | Lease + fencing token |
| --- | --- | --- | --- |
| What it is | Elect when pings stop | Leadership expires unless renewed | Lease, plus storage checks a rising token |
| Stale leader writes? | Yes, if it was only slow | Yes, after a long pause | Rejected once storage saw the newer token |
| Failover speed | Fast, often too eager | Bounded by lease length | Bounded by lease length |
| Main pitfall | Slow looks exactly like dead | GC pause outlives the lease | Token issued but never checked by storage |

Which to pick? For correctness — money, primary writes — lease plus fencing, or full consensus. A plain timeout is fine only when duplicate work is merely wasteful, like two nodes sending the same reminder email.

### Failure modes

- **Split brain.** A partition or pause leaves two nodes believing they lead. Majority voting prevents two *elected* leaders in one term; fencing stops the older one's writes from landing.
- **GC pause past lease expiry.** The classic stale-leader write above. Mitigation: fencing tokens checked at storage, and a leader that stops itself before expiry using a monotonic clock — helpful, but never sufficient alone.
- **Clock skew.** Lease expiry judged on different machines' wall clocks disagrees. Let the coordination service own expiry, and measure durations with monotonic clocks, not wall time.
- **Flapping.** Too-short leases elect a new leader on every hiccup; the cluster elects instead of working. Renew well inside the lease (every 3 seconds for 10) with margin for observed pauses.
- **Minority partition has no leader.** By design, not a bug: the alternative is two leaders. If the job must keep running on both sides, it is not a leader-election problem — look at the `crdts` chapter later in this section.
- **Fencing not enforced downstream.** A token that storage, or an external API, never checks protects nothing. If the downstream cannot check tokens, use idempotency keys (the `idempotency` chapter) so a duplicate action is harmless.

## Example

First, the fencing check. Guess which writes land: A at token 41, B at 42, stale A at 41 again, then B at 42.

```java FencingStore.java run
public class FencingStore {
    static long highestToken = 0;
    static String value = "(empty)";

    // Storage accepts a write only if its token is not older than the newest seen.
    static void write(String node, long token, String newValue) {
        if (token < highestToken) {
            System.out.println(node + " token " + token
                    + " REJECTED, store already saw " + highestToken);
            return;
        }
        highestToken = token;
        value = newValue;
        System.out.println(node + " token " + token + " accepted, value=" + value);
    }

    public static void main(String[] args) {
        write("A", 41, "balance=900");          // A is leader
        write("B", 42, "balance=850");          // B elected after A's lease expired
        write("A", 41, "balance=900 (stale)");  // A wakes from its pause
        write("B", 42, "balance=800");          // same leader, same token: fine
        System.out.println("final value=" + value);
    }
}
```

**Expected output**

```output
A token 41 accepted, value=balance=900
B token 42 accepted, value=balance=850
A token 41 REJECTED, store already saw 42
B token 42 accepted, value=balance=800
final value=balance=800
```

Line by line: `highestToken` is storage's memory of the newest leader it has seen. The `if` is the whole fence — smaller token, rejected write. Equal tokens pass, because one leader writes many times during its term. (Outputs in this chapter are hand-traced; the logic is small enough to follow exactly.)

Second, who may elect during a partition. A 3-node cluster splits into `[A]` and `[B, C]`.

```java QuorumElection.java run
public class QuorumElection {
    static boolean canElect(int reachable, int total) {
        return reachable >= total / 2 + 1; // a majority must be reachable
    }

    public static void main(String[] args) {
        System.out.println("3 nodes, majority=" + (3 / 2 + 1));
        System.out.println("partition [A] can elect: " + canElect(1, 3));
        System.out.println("partition [B,C] can elect: " + canElect(2, 3));
        System.out.println("5 nodes, majority=" + (5 / 2 + 1));
        System.out.println("partition of 2 can elect: " + canElect(2, 5));
        System.out.println("partition of 3 can elect: " + canElect(3, 5));
    }
}
```

**Expected output**

```output
3 nodes, majority=2
partition [A] can elect: false
partition [B,C] can elect: true
5 nodes, majority=3
partition of 2 can elect: false
partition of 3 can elect: true
```

## Dry run

In `FencingStore`, A's first write sets `highestToken` to 41. B's write raises it to 42. A's stale write now fails the check `41 < 42` and changes nothing — the split brain happened in A's head, but never reached the data. B's second write carries 42 again, passes, and the final value is B's `balance=800`.

In `QuorumElection`, `total / 2 + 1` is integer math: `3 / 2 + 1 = 2` and `5 / 2 + 1 = 3`. The lone node A cannot elect itself, so the old leader on the minority side must step down even though it is perfectly healthy. Only `[B, C]` can produce the next leader — and its token will be larger than A's, which is what makes the first program's fence work.

## Common mistakes

- **Electing on missed heartbeats alone.** Slow and dead look the same; you get two leaders. Use majority voting plus a lease.
- **Believing the lease alone is safety.** A pause longer than the lease revives a stale leader. Add fencing tokens, checked by storage.
- **Issuing tokens nobody checks.** The check must live in the resource being protected, atomically with the write.
- **Even-sized clusters.** 4 nodes tolerate the same one failure as 3, but need 3 votes instead of 2. Prefer 3 or 5.
- **Lease too short.** Every GC pause becomes an election. Size the lease from observed pause and network delays, with margin.
- **Treating minority unavailability as a bug to patch.** Letting both sides lead is split brain with extra steps.

## Summary

- Leader election picks one node for a job only one may do; followers wait, and a lease bounds how long leadership lasts without renewal.
- A candidate needs a majority (`floor(N/2) + 1`), so only the majority side of a partition can elect, and even-sized clusters waste a node.
- A timeout only suspects death — slow and dead are indistinguishable — so timeout alone can never guarantee one writer.
- A GC pause longer than the lease creates a stale leader; monotonic fencing tokens, checked by storage on every write, reject its writes.
- ZooKeeper uses ephemeral sequential nodes (smallest leads, watch your predecessor); etcd attaches the leader key to a lease that deletes it on expiry.

Next, the `bloom-filters` chapter switches from "who may write?" to a cheaper question: "is this item definitely not in the set?"

## Practice

1. A 5-node cluster partitions into sides of 2 and 3, and the old leader is on the side of 2. Who can elect a leader, and what must the old leader do?

:::answer
A majority of 5 is `5 / 2 + 1 = 3`, so only the side of 3 can elect. The old leader, on the side of 2, cannot renew through a majority and must step down when its lease expires, even though it is healthy. Its fencing token is now older than the new leader's, so storage will reject its later writes.
:::

2. A lease lasts 15 seconds and the leader renews every 5 seconds. The leader crashes. Roughly how long until followers may elect, in the best and worst case?

:::answer
Worst case: it crashed just after a renewal, so the full 15 seconds remain. Best case: it crashed just before a renewal was due, about 10 seconds after the last renewal, so roughly 5 seconds remain. Election time comes on top of that wait.
:::

3. Storage has accepted writes with tokens 17 and then 19. Writes now arrive with tokens 18, 19, and 20, in that order. Which are accepted?

:::answer
Token 18 is rejected, because storage has already seen 19 and `18 < 19`. Token 19 is accepted — same leader writing again. Token 20 is accepted and becomes the new highest, so any later write with 19 or less is rejected.
:::

4. A leader's lease is 10 seconds. It freezes for 25 seconds in a GC pause, then wakes and immediately checks "am I still leader?" with the coordination service before writing. Is the check enough? Why or why not?

:::answer
The check helps here — it would learn the lease is gone — but it is not enough in general. The pause could just as well happen between the check and the write, so the answer is stale when acted on. Safety needs the fencing token checked by storage at write time.
:::

## Interview Q&A

:::qa
Why is a timeout not enough to declare a leader dead?
---
Say: "Silence cannot tell crashed from slow — a GC pause or a delayed network looks exactly like a crash. A timeout only creates suspicion, so electing purely on missed heartbeats can produce two leaders. I combine majority voting and a lease for election, and fencing tokens for safety."
:::

:::qa
What is split brain, and how do you prevent it?
---
Say: "Split brain is two nodes both believing they lead and both writing, usually after a partition or a long pause. Majority voting means only one side can elect a leader in a term. Fencing tokens then stop the old leader's writes from landing at storage."
:::

:::qa
What is a fencing token and where is it checked?
---
Say: "It is a strictly increasing number issued to each new leader, like a Raft term or an etcd revision. Every write carries it, and storage remembers the highest token it has accepted and rejects smaller ones. The check must live in the storage itself, atomically with the write — a token nobody checks protects nothing."
:::

:::qa
How do ZooKeeper and etcd elect a leader?
---
Say: "In ZooKeeper, candidates create ephemeral sequential nodes, the smallest suffix leads, and each follower watches only its predecessor; when the leader's session times out, its node vanishes and one follower wakes. In etcd, the leader key is attached to a lease kept alive by renewals, and expiry deletes the key so watchers can race. Both sit on consensus, so the result is agreed by a majority."
:::

:::qa
How do you choose a lease duration?
---
Say: "It trades failover speed against stability: a short lease fails over fast but elects a new leader on every GC pause or network hiccup. A 10-second lease renewed every 3 seconds detects a crash in roughly 3 to 10 seconds. I size it from observed pause and delay, with margin, and rely on fencing for safety rather than on the lease alone."
:::

## Problems

Official docs, plus the primary etcd/ZooKeeper docs:

1. [Redis distributed locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
2. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
3. [Redis cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
4. [Redis EXPIRE](https://redis.io/docs/latest/commands/expire/)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [PostgreSQL warm standby](https://www.postgresql.org/docs/current/warm-standby.html)
7. [etcd API: leases and keepalive](https://etcd.io/docs/v3.5/learning/api/)
8. [ZooKeeper recipes: locks and leader election](https://github.com/apache/zookeeper/blob/master/zookeeper-website/app/pages/_docs/docs/_mdx/developer/recipes.mdx)

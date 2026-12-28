---
title: "ACID, BASE, and PACELC"
slug: acid-base-pacelc
section: system-design
description: "ACID inside one database, BASE across replicas, and PACELC's else branch: latency versus consistency even when no partition exists."
tags: ["acid", "base", "pacelc"]
code: java
interview:
  prompt: "A wallet transfer must never create or lose money, but profile likes can lag across regions. In 90 seconds: where do you demand ACID, where is BASE enough, and what does PACELC add when there is no partition?"
  junior: "I will use ACID everywhere so data is always correct, and if we add replicas they will sync eventually. Consistency is safer, so latency should still be acceptable."
  senior: "Keep the transfer in one ACID transaction so debit and credit commit or roll back together; likes can be BASE, converging across replicas. PACELC's else branch is the real choice: with a 2 ms local commit and 8 ms replica round trip, waiting costs about 10 ms, five times slower, so I pay it only where a stale or lost ack breaks money, and use synchronous replication there so a crash cannot erase an acknowledged write."
---

## Why it matters

One ledger book in one shop can promise that a transfer either fully happens or not at all, because one hand writes both lines. Copies of a notice board in three branches cannot promise that so cheaply: updating all copies before answering is slow, and answering from the local copy can show yesterday's notice. ACID names the first promise, BASE names a looser second stance, and PACELC names the choice you make on quiet days too, not only during a split. Mixing these words up is a classic interview trap. Where you'll see this in a real job: a money transfer inside one database, and a profile read served from a replica.

## Definition

ACID is a set of guarantees for one transaction inside one database. BASE is a design stance for replicated data: stay available, let copies disagree for a while, and converge later. PACELC extends CAP: if there is a Partition, choose Availability or Consistency; Else, with no partition, choose Latency or Consistency.

Tiny example: a transfer debits one account and credits another inside one database; ACID makes both lines land or neither. The same balance copied to a replica is a PACELC question: wait for the replica before answering, or answer now and let the replica catch up?

### ACID, letter by letter

Atomicity means all steps of the transaction land, or none do; a crash in the middle leaves no half-transfer. Consistency in ACID means the transaction moves the database from one valid state to another, respecting declared rules such as a balance check or a foreign key; the database enforces the rules you declared, not rules you only imagined. Isolation means concurrent transactions do not see each other's half-finished work, to the degree the isolation level promises (below). Durability means once the database says "committed", the result survives a crash, given the storage and write-ahead log actually persist it.

Note the scope: one transaction, one database. Two databases each running ACID transactions do not add up to one ACID system, because no single lock or log spans both. Coordinating across databases is a different problem (you will learn this in the two-phase-and-saga chapter).

Isolation levels, in one line each: Read Committed prevents dirty reads, but re-reading a row can give a newer value. Repeatable Read keeps rows you read stable within the transaction, with phantom-row behaviour depending on the database. Serializable is the strongest: the result equals some one-by-one order of transactions, and conflicting transactions may be aborted and retried. Stronger is not free; it costs waiting, aborts, or both.

### BASE, honestly

BASE stands for Basically Available, Soft state, and Eventually consistent. Basically available means the system keeps answering, possibly with stale data. Soft state means the stored value can change without a new write, as replicas catch up. Eventually consistent means that if writes stop, all copies converge to the same value at some point.

Be honest about its status: BASE is not a theorem and not a precise guarantee like ACID. "Eventually" carries no time bound unless the system separately promises one, so it means "later", neither "never" nor "soon". A feed that lags two seconds and a copy that lags two hours are both "eventual" until you measure and bound the lag.

Also, the word consistency means two different things on this page. In ACID it means rules hold inside one database. In CAP and PACELC it means copies agree on the same value. Always say which one you mean.

### The else branch of PACELC

CAP only speaks during a partition. PACELC adds the normal case: even with every link healthy, replication forces a choice. The consistency path waits for a replica to acknowledge the write before answering, so readers see fresh data, but the caller waits longer. The latency path answers after the local write and replicates in the background, so the caller is fast, but a reader of the other copy can briefly see the old value.

Classifications combine both branches: PA/EL means availability during a partition and latency otherwise; PC/EC means consistency in both cases. The other two mixes, PA/EC and PC/EL, also exist. As with CAP, treat the label as per operation and per setting, not as a tattoo on a product.

### ACID versus BASE versus PACELC, one table

| Row | ACID | BASE | PACELC |
| --- | --- | --- | --- |
| What it is | Guarantees for one transaction in one database | A stance for replicated data that converges later | A choice map: partition branch plus else branch |
| Scope | Inside one database | Across copies on many nodes | Across copies, in failure and in health |
| Consistency means | Declared rules are never broken | Copies agree eventually, with no built-in time bound | Copies agree, bought with latency or refusal |
| When to use | Money moving, stock decrement, anything all-or-nothing | Feeds, counters, profiles that may lag briefly | Every replicated store, including quiet hours |
| Cost | Locks, logging, possible aborts at strong isolation | Stale reads and conflict merging | Waiting for replicas, or accepting stale reads |
| Common pitfall | Calling the whole distributed system ACID | Hearing "eventual" as "never" or as "soon" | Only quoting the partition branch and forgetting else |

Which one should you pick? They are not rivals: use ACID where one database owns the transaction, expect BASE-style lag where copies must stay available, and use PACELC to state, per operation, what you trade during a partition and on a quiet day.

### Failure modes and their mitigations

A stale replica read shows the old balance right after a successful write, because the latency path replicated in the background. Mitigation: read-your-writes routing or a version token for the writer, and the consistency path for operations that cannot be stale.

An acknowledged write is lost when the primary crashes before background replication reaches any other copy. Mitigation: wait for at least one replica acknowledgement before answering for data you cannot lose; that waiting is exactly the else-branch price.

Concurrent writes conflict under BASE when two copies accept different values for one key. Mitigation: a merge rule per data type, or last-write-wins only where silently dropping a write is acceptable (you will learn CRDTs in the crdts chapter).

A long ACID transaction holds locks, blocks others, and at serializable level may abort after doing real work. Mitigation: keep transactions short, touch rows in a consistent order, and retry aborted transactions with backoff.

Calling the system ACID because each node is locally ACID hides the cross-database gap, so a crash between two databases leaves half a business operation done. Mitigation: name the boundary honestly and design the cross-boundary step separately (two-phase-and-saga chapter).

## Example

### Estimation: the price of waiting

Assume a local commit takes 2 ms and a cross-zone replica round trip takes 8 ms; these are stated assumptions for the math, not universal numbers. The latency path answers in about 2 ms. The consistency path waits for the replica, so about 2 + 8 = 10 ms, five times slower for the caller. For one client sending writes strictly one at a time, that is 1,000 / 2 = 500 writes per second on the latency path against 1,000 / 10 = 100 writes per second on the consistency path. Many parallel clients hide some of this, but the per-write wait never disappears.

:::diagram
title: Else branch, healthy network
caption: With no partition, answering locally is fast but the other copy is briefly stale; waiting for the replica is fresh but slower.
lane: Write arrives | Latency path: answer now | Replica catches up later
lane: Write arrives | Consistency path: wait for replica | Both copies agree, then answer
:::

### Atomicity in code

This plain Java program models atomicity only; a real database enforces it with a log and locks. Guess first: after a failed transfer of 2,000 and a successful transfer of 300, what are the balances?

```java AcidTransferDemo.java run
// Atomic transfer model: both balances move, or neither does.
public class AcidTransferDemo {
    static int from = 1000, to = 500;

    static void transfer(int amount) {
        if (from < amount) {
            System.out.println("transfer " + amount + " rolled back");
            return; // no balance changes at all
        }
        from -= amount;
        to += amount;
        System.out.println("transfer " + amount + " committed");
    }

    public static void main(String[] args) {
        transfer(2000);
        System.out.println("balances " + from + " " + to);
        transfer(300);
        System.out.println("balances " + from + " " + to);
        System.out.println("total " + (from + to));
    }
}
```

**Expected output**

```output
transfer 2000 rolled back
balances 1000 500
transfer 300 committed
balances 700 800
total 1500
```

The second program models the else branch with the assumed numbers above: 2 ms local, 8 ms replica round trip. The balance changes from 100 to 90.

```java PacelcElseDemo.java run
// Else branch: answer fast and stale, or wait and agree.
public class PacelcElseDemo {
    public static void main(String[] args) {
        int primary = 90, replica = 100;
        System.out.println("EL: ack in 2 ms, replica still " + replica);
        replica = primary; // background replication catches up
        System.out.println("EL: later replica=" + replica);
        System.out.println("EC: ack in " + (2 + 8) + " ms, both copies 90");
        System.out.println("one-at-a-time writes/s: EL " + (1000 / 2)
                + " EC " + (1000 / 10));
    }
}
```

**Expected output**

```output
EL: ack in 2 ms, replica still 100
EL: later replica=90
EC: ack in 10 ms, both copies 90
one-at-a-time writes/s: EL 500 EC 100
```

## Dry run

In the first program, `transfer(2000)` finds `from` is 1000, below 2000, so it prints the rollback line and returns without touching either balance; the next line prints 1000 and 500. Then `transfer(300)` passes the check, moves 300, and prints 700 and 800. The total stays 1500, which is the invariant the transaction protects. In the second program, the latency path acknowledges in 2 ms while the replica still shows the old 100; only after background replication does it print 90, which is soft state changing with no new write. The consistency path pays 2 + 8 = 10 ms so both copies agree before answering, and the one-at-a-time rates print 500 against 100 writes per second.

## Common mistakes

- Using "consistency" without saying whether you mean ACID rules or copies agreeing.
- Calling a multi-database system ACID because each database is ACID on its own.
- Hearing "eventually consistent" as "never consistent", or as a promise of "within a second" that nobody made.
- Quoting CAP on a healthy network and forgetting PACELC's else branch, where the daily trade-off actually lives.
- Choosing the latency path for money, then losing an acknowledged write when the primary crashes before replicating.
- Picking serializable isolation everywhere without budgeting for aborts and retries.

## Summary

- **ACID is local.** One transaction, one database: atomic, rule-respecting, isolated to a stated level, durable once committed.
- **BASE is a stance.** Basically available, soft state, eventually consistent, with no built-in time bound on "eventually".
- **Two consistencies.** ACID consistency means rules hold; PACELC consistency means copies agree.
- **Else branch.** With no partition you still trade latency against consistency on every replicated write.
- **Labels are per operation.** PA/EL or PC/EC describes an operation under settings, not a whole product forever.

Next, the consensus-quorum chapter shows how majorities let nodes agree on one leader and one log order.

## Practice

1. A local commit takes 2 ms and the replica round trip takes 18 ms. What are the latency-path and consistency-path acknowledgement times, and the one-at-a-time write rates?

:::answer
Latency path: about 2 ms, so 1,000 / 2 = 500 writes per second. Consistency path: 2 + 18 = 20 ms, so 1,000 / 20 = 50 writes per second. The wait is ten times longer under these assumptions.
:::

2. A transaction reads a row twice and gets the same value both times, but a newly inserted matching row appears in its second scan. Which isolation promise was kept, and which anomaly appeared?

:::answer
Repeatable read of existing rows was kept, so this is at least Repeatable Read behaviour for those rows. The new matching row is a phantom; whether phantoms are prevented at Repeatable Read depends on the database, while Serializable would prevent the anomaly or abort a transaction.
:::

3. Decode PA/EL and PC/EC in full sentences.

:::answer
PA/EL: during a partition, choose availability; else, with no partition, choose latency over consistency. PC/EC: during a partition, choose consistency; else, still choose consistency and pay the latency.
:::

4. A primary acknowledges a write after only its local commit, then crashes before replicating. The write is gone. Which choice caused this, and what fixes it for data that cannot be lost?

:::answer
The else-branch latency choice caused it: answering before any replica had the write. Waiting for at least one replica acknowledgement before answering (the consistency path) fixes it, at the cost of the replica round trip on every such write.
:::

## Interview Q&A

:::qa
What does PACELC add to CAP?
---
Say: "CAP covers the partition case: availability or consistency while messages cannot cross. PACELC adds the else branch: with no partition, I still trade latency against consistency on replicated writes. That else branch is where most systems live most of the time."
:::

:::qa
How do ACID and BASE differ?
---
Say: "ACID is a precise set of guarantees for one transaction inside one database. BASE is a looser stance across replicas: stay available, let copies disagree, and converge eventually with no built-in time bound. They solve different scopes, so one does not simply replace the other."
:::

:::qa
What are the isolation levels in one line each?
---
Say: "Read Committed prevents dirty reads but a re-read can see newer data. Repeatable Read keeps rows I read stable, with phantom behaviour depending on the database. Serializable equals some one-by-one order, and conflicting transactions may abort and need retry."
:::

:::qa
Why is "consistency" a trap word here?
---
Say: "In ACID, consistency means declared rules inside one database are never broken. In CAP and PACELC, it means copies agree on the same value. I always state the scope first, because the two promises are enforced by completely different mechanisms."
:::

:::qa
When do you pay for synchronous replication?
---
Say: "When an acknowledged write must not be lost or read stale, such as a balance update, I wait for a replica acknowledgement and pay the round trip. For feeds or counters that may lag briefly, I answer locally and replicate in the background. The choice is per operation, not per product."
:::

## Problems

Official docs behind this chapter:

1. [PostgreSQL transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
2. [PostgreSQL MVCC introduction](https://www.postgresql.org/docs/current/mvcc-intro.html)
3. [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
4. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
5. [DynamoDB transaction APIs](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)
6. [DynamoDB global tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)

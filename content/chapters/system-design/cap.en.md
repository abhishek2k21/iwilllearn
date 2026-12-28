---
title: "CAP"
slug: cap
section: system-design
description: "CAP is a partition-time choice between consistency and availability, not pick-two-always: CP refusal, AP divergence, per-operation choices, and healing."
tags: ["cap", "partition", "availability"]
code: java
interview:
  prompt: "A network partition splits your payment service from its database replica. In 90 seconds: what does CAP actually force you to choose, and would your answer differ for the shopping cart?"
  junior: "CAP says pick any two of consistency, availability and partition tolerance. For payments we pick consistency, and for cart we can pick availability because cart data is less important."
  senior: "Partition tolerance is not optional when the network fails; the real choice is per operation during a partition. Payments must refuse or queue rather than double-charge, so consistency wins; the cart can accept writes and merge later, because a stale cart is recoverable and a lost sale is not."
---

## Why it matters

Two shop counters keep copies of the same stock register, and the phone line between them is cut. Either one counter stops selling so the register stays single and true, or both keep selling and the registers disagree until the line returns. That forced choice, only while the line is cut, is the CAP theorem. Without it, you will promise both "always answers" and "never stale" during an outage, which no distributed store can deliver. Where you'll see this in a real job: deciding whether a payment write is refused or a cart update is accepted when zones cannot talk.

## Definition

CAP says: when a network partition splits a distributed store, you must choose between consistency and availability for the affected operations. You cannot guarantee both at that moment.

A partition means messages between groups of nodes are dropped or delayed so long that the groups cannot coordinate. Consistency in CAP means linearizability: a read returns the latest completed write, as if there were one copy. Availability in CAP means every request to a non-failing node gets a non-error response; it is not a 99.99% uptime number, and CAP says nothing about how fast that response is.

Tiny example: five nodes split 3 and 2. The 2-node side either refuses writes (CP: consistency kept, availability given up there) or accepts them and diverges from the 3-node side (AP: availability kept, consistency given up for now).

### "Pick any two" is the wrong picture

The slogan "pick two of C, A, P" misleads, because partition tolerance is not a feature you may skip in a distributed system. Networks drop packets, switches fail, and a long pause can look exactly like a cut link, so partitions will happen; the only real choice is what you do during one. A so-called CA system is really a single node, or a design that assumes partitions never happen and has no defined behaviour when they do.

When there is no partition, CAP forces nothing: a healthy system can be both consistent and available, though keeping copies in step may cost latency. That healthy-hours trade-off is PACELC, which you will learn in the acid-base-pacelc chapter. CAP also says nothing about durability, latency, or throughput, so it never settles a whole design by itself.

The choice is also per operation, not a tattoo on the whole product. One system can refuse a payment write on the minority side (CP for that operation) while accepting a cart addition there (AP for that operation). Tunable-consistency stores expose exactly this kind of per-request choice. So never answer "this database is AP" without asking: for which operation, under which settings, during which failure?

### CP versus AP, one table

| Row | CP during a partition | AP during a partition |
| --- | --- | --- |
| Minority side | Refuses writes, and refuses reads that must be linearizable; a clear error such as `503` | Keeps accepting reads and writes locally |
| Majority side | Keeps serving with the latest data | Keeps serving, but its data may also diverge |
| What the user sees | Some users get errors; nobody gets a silently wrong answer | Every user gets an answer; some answers are stale or later merged |
| Data risk | No divergent writes to reconcile | Concurrent writes to the same key can conflict |
| Work after healing | Minority catches up; refused clients retry | Copies reconcile by a merge rule you must define in advance |
| Good for | Balances, inventory locks, unique-name claims | Carts, counters, feeds, session data that merges cleanly |
| Common pitfall | Refusing reads that could safely be stale, so the outage is wider than needed | Accepting writes with no conflict rule, so healing loses data |

Which one should you pick? Pick per operation by asking what a wrong answer costs: if it spends money twice, refuse (CP); if it can be merged later, accept (AP).

A common CP mechanism is a majority quorum: only a side holding more than half the nodes may commit, so at most one side can. You will learn the quorum math in the consensus-quorum chapter; here, just note that the minority's refusal is deliberate, not a crash.

### Failure modes and their mitigations

Split-brain is both sides believing they are in charge and accepting conflicting writes. Mitigation: majority quorum plus fencing, so the minority cannot commit even if it thinks it is the leader (consensus-quorum chapter).

A false partition is a slow or paused node being declared cut off while it is actually alive. From one side, crashed, slow, and partitioned look identical. Mitigation: careful timeouts, and never let a "dead" node's old authority write again without a fresh check.

Conflict on healing is AP's bill coming due: both sides changed the same key. Last-write-wins by wall clock can silently drop the real later write when clocks skew. Mitigation: a merge rule chosen per data type, such as set union for carts, summing counter deltas, or version tracking for application-level merge (you will learn CRDTs in the crdts chapter).

A retry storm follows CP refusals: every rejected client retries at once when the link heals. Mitigation: return a retryable error with a delay hint, and retry with backoff and jitter (you will learn this in the retries-and-backoff chapter).

Stale minority reads happen when a CP write path is paired with careless reads: the minority refuses writes but still serves old data as if fresh. Mitigation: label such reads as possibly stale, or refuse linearizable reads on the minority too.

## Example

### Estimation: what a 15-second split costs

Suppose 5 nodes split 3 and 2, and the minority side receives 400 writes per second for 15 seconds. In AP mode that is 400 × 15 = 6,000 locally accepted writes that the majority has not seen, all needing reconciliation after healing. In CP mode the same 6,000 writes are refused with a retryable error, and zero diverge. If the minority normally carries 400 of 1,000 writes per second, CP refuses 40% of write traffic during the split: that is the honest price of consistency, stated as a number.

For contrast, healthy-hours numbers are assumptions, not CAP: if a synchronous quorum acknowledgement takes 12 ms and a local acknowledgement takes 2 ms in your setup, that 10 ms gap is a latency-versus-consistency choice, not a partition choice.

:::diagram
title: One choice during a partition
caption: During a partition, serving both sides lets the copies diverge. Refusing the minority keeps the copies that still answer equal.
lane: Partition 3 vs 2 | AP: both sides accept | Copies diverge, merge later
lane: Partition 3 vs 2 | CP: minority refuses | One true copy, errors there
:::

### The partition in code

This program models one balance, starting at 100 on both sides, split 3 versus 2 with a quorum of 3. Side A spends 20; side B tries to spend 30. Guess first: what balance does each policy end with after healing?

```java CapPartitionDemo.java run
// One partition, two policies: CP refuses the minority, AP diverges.
public class CapPartitionDemo {
    static void cp() {
        int quorum = 3, sideA = 3, sideB = 2;
        int balanceA = 100, balanceB = 100;
        if (sideB >= quorum) {
            balanceB -= 30;
        } else {
            System.out.println("CP: B write -30 rejected 503");
        }
        if (sideA >= quorum) {
            balanceA -= 20;
            System.out.println("CP: A write -20 accepted, balance=" + balanceA);
        }
        balanceB = balanceA; // after healing, B catches up
        System.out.println("CP: after heal A=" + balanceA + " B=" + balanceB);
    }

    static void ap() {
        int balanceA = 100, balanceB = 100;
        balanceA -= 20;
        balanceB -= 30;
        System.out.println("AP: A accepted -20, balance=" + balanceA);
        System.out.println("AP: B accepted -30, balance=" + balanceB);
        System.out.println("AP: heal conflict A=" + balanceA + " B=" + balanceB
                + ", picking either loses one debit");
    }

    public static void main(String[] args) {
        cp();
        ap();
    }
}
```

**Expected output**

```output
CP: B write -30 rejected 503
CP: A write -20 accepted, balance=80
CP: after heal A=80 B=80
AP: A accepted -20, balance=80
AP: B accepted -30, balance=70
AP: heal conflict A=80 B=70, picking either loses one debit
```

The second program shows the per-operation choice inside one system on the minority side: the payment refuses, while the cart and the counter accept and merge cleanly.

```java OperationChoiceDemo.java run
// Same partition, different operations: payment is CP, cart is AP.
public class OperationChoiceDemo {
    public static void main(String[] args) {
        int reachable = 2, quorum = 3;
        if (reachable >= quorum) {
            System.out.println("payment: accepted");
        } else {
            System.out.println("payment: rejected 503, retry later");
        }
        System.out.println("cart: accepted locally, merge by union");
        int viewsA = 5, viewsB = 3;
        System.out.println("counter: merged views=" + (viewsA + viewsB));
    }
}
```

**Expected output**

```output
payment: rejected 503, retry later
cart: accepted locally, merge by union
counter: merged views=8
```

## Dry run

In `cp()`, side B holds 2 nodes, below the quorum of 3, so its 30 debit is rejected and `balanceB` stays 100. Side A holds 3 nodes, meets quorum, and its 20 debit lands, making `balanceA` 80. After healing, B copies A's value, so both print 80 and no debit was ever double-spent. In `ap()`, both debits land locally: A prints 80 and B prints 70. Neither value is the truth if both debits were real (that would be 50), so healing must merge with a rule, and simply picking the larger or later value silently loses one debit. In the second program, `reachable` 2 is below `quorum` 3, so only the payment refuses; the cart accepts, and the counter merges by adding 5 and 3 to get 8.

## Common mistakes

- Saying "pick any two": partition tolerance is not optional in a distributed system; the choice is consistency versus availability during a partition.
- Applying CAP to a healthy network, where both consistency and availability are possible and the real trade-off is latency.
- Reading availability as an uptime percentage, instead of every non-failing node answering every request.
- Labelling a whole product CP or AP, when the choice is per operation and per setting.
- Choosing AP with no conflict rule, then losing writes at healing time.
- Refusing everything on the minority, including reads that could safely be stale, making the outage bigger than the theorem requires.

## Summary

- **Partition-time choice.** CAP forces consistency versus availability only while messages cannot cross; it is not pick-two-always.
- **P is not optional.** Partitions happen in any distributed system, so a CA claim means one node or an unexamined assumption.
- **CP refuses, AP diverges.** The minority either returns errors or accepts writes that must be reconciled later.
- **Per operation.** One system can be CP for payments and AP for carts in the same partition.
- **Healing is part of the design.** Merge rules, retry behaviour, and catch-up must be decided before the split, not during it.

Next, the consistency chapter names the levels between strong and eventual, and what readers may observe under each.

## Practice

1. A 7-node CP cluster splits 4 versus 3. Which side accepts writes, and what is the quorum?

:::answer
The quorum is floor(7/2) + 1 = 4, so the 4-node side accepts writes. The 3-node minority refuses, because two sides cannot both hold a majority of 7.
:::

2. An AP minority side accepts 300 writes per second for 20 seconds during a partition. How many writes must be reconciled after healing, and how many would CP have refused instead?

:::answer
300 × 20 = 6,000 writes were accepted locally and must be reconciled. Under CP, those same 6,000 writes would have been refused with a retryable error and none would diverge.
:::

3. A teammate says: "Our three-node store is CA, because we chose consistency and availability." What is wrong?

:::answer
With three nodes, a partition can split them, so partition tolerance cannot be declined. During that split the store must either refuse on one side (CP behaviour) or diverge (AP behaviour). CA would only describe a single node, or an assumption that partitions never happen.
:::

4. During a partition, the minority side refuses payment writes but serves profile reads that may be a minute old. Is this system CP or AP?

:::answer
Both, per operation: CP for the payment write, AP for the profile read. The label only means something when attached to an operation, its settings, and the failure being considered.
:::

## Interview Q&A

:::qa
What does CAP actually force you to choose?
---
Say: "CAP is a partition-time choice, not pick-two-always. When messages cannot cross between groups, I must choose consistency, refusing on the minority, or availability, accepting and diverging. With no partition, both are possible and the trade-off becomes latency."
:::

:::qa
Can a distributed system be CA?
---
Say: "Not in any honest sense, because partitions are a fact of networks, not a feature I can decline. A CA claim usually means a single node, or a design that assumes the split never happens. I would ask what it does when the split happens anyway."
:::

:::qa
What do consistency and availability mean in CAP?
---
Say: "Consistency means linearizability: a read sees the latest completed write, as if there were one copy. Availability means every request to a non-failing node gets a non-error response, not a 99.99% uptime figure. CAP says nothing about how fast that response is."
:::

:::qa
Is a given database CP or AP?
---
Say: "That label is too coarse, because the choice is per operation and per setting. The same system can refuse a payment write on the minority side and accept a cart update there. I would name the operation, the settings, and the failure before using either label."
:::

:::qa
How do AP systems heal after a partition?
---
Say: "They reconcile with a merge rule chosen in advance for each data type, such as union for carts or summing counter deltas. Last-write-wins by wall clock is risky because clock skew can drop the real later write. If no rule exists, healing is where data is lost."
:::

## Problems

Official docs behind this chapter:

1. [DynamoDB global tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
4. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
5. [Redis cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
6. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)

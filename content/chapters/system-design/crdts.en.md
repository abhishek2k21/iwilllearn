---
title: "CRDTs"
slug: crdts
section: system-design
description: "Conflict-free Replicated Data Types: replicas write locally without locks and merge deterministically — G-Counter, PN-Counter, OR-Set, and the limits of LWW."
tags: ["crdt", "merge", "replica"]
code: java
interview:
  prompt: "Two regions must keep counting likes and editing a shared cart during a network partition, with no leader. In 90 seconds: how do CRDTs merge without losing updates, and where do they fail?"
  junior: "Each region can update its own copy and sync later, using last-write-wins by timestamp to resolve conflicts. That keeps writes available and the data will converge after the partition."
  senior: "Use a G-Counter or PN-Counter with one slot per region and merge by taking the max per slot, so likes counted as 4 and 3 merge to 7 with neither lost; five regions cost only about 80 bytes of counter state. For the cart, an OR-Set tags each add so a concurrent add survives a remove that never saw it. The limit is hard invariants: two regions seeing a balance of 100 can each withdraw 80 and merge to -60, so money and seat limits still need coordination, and tombstones need causal-stability cleanup."
---

## Why it matters

Picture two shopkeepers keeping the same stock register while the phone line between their shops is down. Each writes in his own column only. When the line returns, they compare columns and take the bigger number in each column — no entry is lost and nobody had to wait. That picture is exact for a counter CRDT.

Without this, multi-region writes need a cross-region lock or consensus per click, or concurrent updates overwrite each other. Interviewers ask how replicas accept writes during a partition and still agree afterwards. Real jobs: offline-first apps, collaborative editors, carts, global like counters.

## Definition

A **CRDT** (Conflict-free Replicated Data Type) is a data structure whose replicas can be updated independently, without coordination, and later merged into one state deterministically. This is the AP side of the `cap` chapter, with a merge rule designed so conflicts cannot arise.

The golden rule of this chapter: **merge must be commutative, associative, and idempotent** — `merge(A, B) = merge(B, A)`, grouping must not matter, and `merge(A, A) = A`. Then replicas that have seen the same updates hold the same state, whatever order messages arrived in, even with duplicates. This is called strong eventual consistency.

Tiny example: replica A counts likes in slot A only, replica B in slot B only. A shows `[4, 0]`, B shows `[0, 3]`. Merge takes the bigger number per slot: `[4, 3]`, total 7. Neither increment was lost.

### How it works

### G-Counter and PN-Counter

A **G-Counter** (grow-only counter) keeps one slot per replica; a replica increments only its own, the value is the slot sum, and merge takes the per-slot maximum — commutative, associative, idempotent. A plain scalar fails both ways: max loses concurrent increments, sum double-counts repeated state.

A **PN-Counter** supports decrement with two G-Counters: `P` for increments, `N` for decrements, value `= sum(P) - sum(N)`. Slots only grow, so merge stays max per slot; the value can still go down because `N` grows.

Cost: one slot per replica, state `O(R)`. Five regions, 8-byte slots: a PN-Counter's raw numbers are `2 × 5 × 8 = 80` bytes before encoding and keys. Fine for regions, a disaster keyed by millions of devices — key by region or server replica, not user.

### OR-Set: add-wins versus remove-wins

A set is harder: what happens when one replica adds `sku-9` while another removes it? An **OR-Set** (Observed-Remove Set) tags every add with a unique tag. A remove tombstones only the tags that replica had *observed*. A concurrent add carries a fresh tag the remover never saw, so it survives the merge: the item stays. That is **add-wins** semantics, and it is the standard OR-Set behaviour — a shopping cart keeps an item someone re-added offline.

The alternative, **remove-wins**, makes a concurrent remove beat a concurrent add. Neither is "correct"; they are different product decisions. The mistake is not choosing explicitly. Either way, tombstones accumulate so stale replicas cannot resurrect items: 10,000 cart edits a day means about 70,000 tags a week. Collect them only once every replica has seen the remove (causal stability) — a blind 7-day TTL is unsafe if a replica can stay offline longer, since its stale add would resurrect the item.

### LWW: the tempting shortcut and its pitfalls

A **Last-Write-Wins (LWW) register** keeps one value plus a timestamp; merge keeps the larger timestamp, breaking ties by replica id so all replicas pick the same winner. It is a valid CRDT, but a lossy one. Two concurrent writes: one is silently discarded — for a counter stored as a scalar, that is exactly the lost increment (both replicas read 2, both write 3, merged value 3 instead of 4).

Worse, LWW trusts wall clocks. If node A's clock runs 500 ms ahead, A's older write carries a larger timestamp and beats B's genuinely newer write. Clock skew turns "last" into "whose clock is fastest". LWW fits data where losing a concurrent update is acceptable, like a profile display name; it does not fit counters, carts, or balances.

### State-based versus operation-based

| Question | State-based (CvRDT) | Operation-based (CmRDT) |
| --- | --- | --- |
| What travels | The full state (or a delta of it) | Each operation, like "+1" or "add sku-9 tag t7" |
| Merge rule | Commutative, associative, idempotent merge | Concurrent operations must commute |
| Delivery needed | Any order, duplicates harmless | Reliable causal delivery: an operation arrives after the ones it depends on |
| Main pitfall | State size grows with replicas and tombstones | Transport must guarantee causal order; a lost operation is a lost update |

Pick state-based for forgiving gossip sync; operation-based when bandwidth matters and transport already gives causal delivery. Delta-state ships only changed state, in between.

### Failure modes

- **Hard invariants break.** A PN-Counter cannot enforce `balance >= 0`: two partitioned regions each see 100, each accepts a withdrawal of 80, and the merged balance is -60. Overselling seats is the same shape. Hard limits need coordination — consensus or a leader (the `leader-election` chapter), not a CRDT.
- **Tombstone growth.** OR-Set removes leave tags forever unless collected, and collecting too early resurrects deleted items. Collect only after causal stability is established.
- **Replica-id explosion.** Slots keyed by device or user make every counter carry millions of entries. Aggregate per region or server replica first.
- **LWW clock skew.** A fast clock wins every conflict, including ones it should lose. Never use LWW where losing a concurrent write hurts.
- **Stale reads during partition.** Convergence is eventual: until replicas exchange state, each shows its local view. That is the AP bargain from the `cap` chapter, not a bug — but the product must tolerate it.
- **Merge that is not idempotent.** If receiving the same state twice changes the value, duplicate gossip double-counts. Test `merge(A, A) = A` explicitly, as the example below does.

## Example

First, a PN-Counter merge, checked three ways: forward, reversed (commutative), and merged again with an old state (idempotent). Guess the merged value before reading the output.

```java PnCounterMerge.java run
import java.util.Arrays;

public class PnCounterMerge {
    // P = increments per replica, N = decrements per replica.
    static long[] merge(long[] a, long[] b) {
        long[] out = new long[a.length];
        for (int i = 0; i < a.length; i++) {
            out[i] = Math.max(a[i], b[i]); // per-slot max: the whole merge rule
        }
        return out;
    }

    static long value(long[] p, long[] n) {
        long total = 0;
        for (int i = 0; i < p.length; i++) {
            total += p[i] - n[i];
        }
        return total;
    }

    public static void main(String[] args) {
        long[] pA = {4, 0, 2}, nA = {1, 0, 0}; // replica A's view
        long[] pB = {2, 3, 2}, nB = {0, 1, 0}; // replica B's view
        System.out.println("value A=" + value(pA, nA));
        System.out.println("value B=" + value(pB, nB));

        long[] pAB = merge(pA, pB), nAB = merge(nA, nB);
        long[] pBA = merge(pB, pA), nBA = merge(nB, nA);
        System.out.println("merged P=" + Arrays.toString(pAB)
                + " N=" + Arrays.toString(nAB) + " value=" + value(pAB, nAB));
        System.out.println("merge(B,A) same value=" + value(pBA, nBA));

        long[] pAgain = merge(pAB, pA), nAgain = merge(nAB, nA);
        System.out.println("merged again with A, value=" + value(pAgain, nAgain));
    }
}
```

**Expected output**

```output
value A=5
value B=6
merged P=[4, 3, 2] N=[1, 1, 0] value=7
merge(B,A) same value=7
merged again with A, value=7
```

Line by line: `merge` is per-slot `Math.max` and nothing else. `value` sums `P` minus `N`. Merging in either order gives 7 (commutative), and merging the result with A's old state again still gives 7 (idempotent) — duplicate gossip cannot double-count. (Outputs here are hand-traced; every number follows from the arrays above.)

Second, an OR-Set where a remove and a concurrent re-add collide. Guess whether `sku-9` survives.

```java OrSetMerge.java run
import java.util.TreeMap;
import java.util.TreeSet;

public class OrSetMerge {
    // adds: element -> tags of its adds; tombstones: tags a remove has killed.
    TreeMap<String, TreeSet<String>> adds = new TreeMap<>();
    TreeSet<String> tombstones = new TreeSet<>();

    void add(String element, String tag) {
        adds.computeIfAbsent(element, k -> new TreeSet<>()).add(tag);
    }

    void remove(String element) {
        // A remove kills only the tags this replica has observed.
        tombstones.addAll(adds.getOrDefault(element, new TreeSet<>()));
    }

    boolean contains(String element) {
        for (String tag : adds.getOrDefault(element, new TreeSet<>())) {
            if (!tombstones.contains(tag)) return true; // one live tag is enough
        }
        return false;
    }

    static OrSetMerge merge(OrSetMerge a, OrSetMerge b) {
        OrSetMerge out = new OrSetMerge();
        for (OrSetMerge s : new OrSetMerge[]{a, b}) {
            s.adds.forEach((e, tags) -> tags.forEach(t -> out.add(e, t)));
            out.tombstones.addAll(s.tombstones);
        }
        return out;
    }

    public static void main(String[] args) {
        OrSetMerge phone = new OrSetMerge();
        phone.add("sku-9", "tag-1");

        OrSetMerge laptop = merge(phone, new OrSetMerge()); // laptop syncs, sees tag-1
        laptop.remove("sku-9");                              // kills tag-1 only
        phone.add("sku-9", "tag-2");                        // concurrent re-add, offline

        OrSetMerge merged = merge(phone, laptop);
        System.out.println("after merge, sku-9 present=" + merged.contains("sku-9"));

        merged.remove("sku-9"); // now the remover has observed tag-2 as well
        System.out.println("after observed remove, sku-9 present=" + merged.contains("sku-9"));
    }
}
```

**Expected output**

```output
after merge, sku-9 present=true
after observed remove, sku-9 present=false
```

## Dry run

In `PnCounterMerge`, A sees increments `[4, 0, 2]` and decrements `[1, 0, 0]`, value `6 - 1 = 5`. B sees `[2, 3, 2]` and `[0, 1, 0]`, value `7 - 1 = 6`. Merge takes each slot's max: `P = [4, 3, 2]`, `N = [1, 1, 0]`, value `9 - 2 = 7`. Neither replica's local value was 7; the merge recovered increments each had missed. Reversed merge and repeated merge both stay at 7, which is the golden rule doing its work.

In `OrSetMerge`, the laptop's remove tombstones only `tag-1`, the tag it had observed. The phone's concurrent add carries `tag-2`, which no tombstone covers, so after merge `sku-9` is present — add-wins. Once a remove happens *after* observing `tag-2`, both tags are tombstoned and the item is gone. Same operations, different observation order, different result: that is exactly the semantics to state in an interview.

## Common mistakes

- **Using a CRDT where a hard invariant lives.** Balances and seat inventory need coordination; a merged -60 balance is convergent and wrong.
- **Calling scalar LWW a counter.** Concurrent increments overwrite each other, and clock skew picks the winner. Use a PN-Counter.
- **Not choosing add-wins or remove-wins.** The OR-Set default is add-wins; if the product wants remove-wins, say so and design for it.
- **Garbage-collecting tombstones on a timer.** A replica offline longer than the TTL resurrects deleted items. Collect on causal stability, not on age alone.
- **Keying slots by user or device.** State grows to millions of slots. Aggregate per region or server replica.
- **Assuming convergence means fresh reads.** Replicas disagree until they sync; the UI must tolerate the local view.

## Summary

- A CRDT lets replicas write locally with no lock and merge later; merge must be commutative, associative, and idempotent, so order and duplicates do not matter.
- G-Counter keeps one slot per replica merged by max; PN-Counter adds a second G-Counter for decrements, value `sum(P) - sum(N)`, at `O(R)` metadata cost.
- OR-Set tags each add and tombstones only observed tags, so a concurrent add survives a remove — add-wins, unless you deliberately design remove-wins.
- LWW is simple but lossy: concurrent writes discard one, and clock skew decides the winner; keep it for data where loss is acceptable.
- CRDTs cannot enforce hard invariants like `balance >= 0`; those need consensus or a leader, while carts, counters, and collaborative editing fit CRDTs well.

Next, the `interview-framework` chapter pulls the whole section together into how to structure a full system-design answer.

## Practice

1. Replica `us` holds G-Counter slots `P = {us: 6, eu: 2, ap: 0}` and replica `eu` holds `P = {us: 4, eu: 5, ap: 3}`. What is the merged state and value?

:::answer
Per-slot max: `P = {us: max(6,4)=6, eu: max(2,5)=5, ap: max(0,3)=3}`. The value is `6 + 5 + 3 = 14`. Merging in the opposite order gives the same slots, because max does not care about order.
:::

2. A cart OR-Set has `sku-4` added with tag `t1` on both replicas. Replica X removes `sku-4`. At the same time, offline replica Y adds `sku-4` again with tag `t2` and also adds `sku-7` with tag `t3`. After merge, which items are present, and why?

:::answer
Both are present. X's remove tombstones only `t1`, the tag it observed; Y's concurrent add `t2` survives, so `sku-4` stays — add-wins. `sku-7` was never removed, so it is present too.
:::

3. Node A's clock is 2 seconds ahead of node B's. A writes `name = "Asha"` at real time 99, and B writes `name = "Bina"` at real time 100, one second later. Under LWW, which value survives, and what went wrong?

:::answer
A's write carries timestamp `99 + 2 = 101`, B's carries 100, so LWW keeps `"Asha"` even though B wrote later in real time. The fast clock, not the last writer, won. That is why LWW needs bounded clock skew, or a different design, wherever the winner matters.
:::

4. A ticket site has 1 seat left, replicated in 2 regions as a PN-Counter of seats sold. Both regions sell the seat during a partition. What does the merged counter say, and what should the design have been?

:::answer
Each region increments its own slot, so the merged counter says 2 seats sold for 1 seat — convergent, but oversold. A hard limit like "never sell more than capacity" needs coordination: a leader or consensus for the sale, or pre-allocated per-region quotas that sum to capacity.
:::

## Interview Q&A

:::qa
What makes a data type a CRDT?
---
Say: "Replicas can update it independently with no coordination, and merge is commutative, associative, and idempotent, so replicas that have seen the same updates reach the same state regardless of message order or duplicates. That property is strong eventual consistency. The design work is choosing state and a merge rule that satisfy it, like per-replica slots merged by max."
:::

:::qa
How do G-Counter and PN-Counter work, and what do they cost?
---
Say: "Each replica increments only its own slot, merge takes the per-slot maximum, and the value is the sum of slots, so concurrent increments are never lost and duplicate state never double-counts. A PN-Counter uses two such counters, one for increments and one for decrements. The cost is one slot per replica, so I key slots by region, not by user or device."
:::

:::qa
How does an OR-Set resolve a concurrent add and remove?
---
Say: "Every add carries a unique tag, and a remove tombstones only the tags the remover had observed. A concurrent add has a fresh tag, so it survives the merge — that is add-wins semantics, which suits a shopping cart. If the product wants remove to win instead, that is a deliberate design choice, and either way tombstones need garbage collection once all replicas have seen the remove."
:::

:::qa
What is wrong with Last-Write-Wins?
---
Say: "LWW keeps one value and a timestamp, so of two concurrent writes one is silently discarded — for a counter, that is a lost increment. It also trusts wall clocks, so a node whose clock runs ahead wins conflicts it should lose. I use it only where losing a concurrent update is acceptable, like a display name."
:::

:::qa
Where do CRDTs not fit?
---
Say: "They cannot enforce hard global invariants, because partitioned replicas each act on their local view — two regions can each spend the last 100 rupees and merge to a negative balance. Balances and seat inventory need consensus or a leader. Carts, counters, presence, and collaborative editing are where CRDTs shine."
:::

## Problems

Official docs, plus the paper that defined CRDTs:

1. [DynamoDB global tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [Redis active-active](https://redis.io/docs/latest/operate/rs/databases/active-active/)
4. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
5. [Redis cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
6. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
7. [Shapiro et al.: Conflict-free Replicated Data Types (SSS 2011)](https://doi.org/10.1007/978-3-642-24550-3_29)
8. [CRDTs: Shapiro et al. 2011, annotated](https://semicolony.dev/papers/crdts)

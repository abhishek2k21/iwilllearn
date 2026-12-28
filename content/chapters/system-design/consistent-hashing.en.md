---
title: "Consistent hashing"
slug: consistent-hashing
section: system-design
description: "Using a hash ring and virtual nodes (vnodes) so adding a node moves only about 1/(N+1) of keys."
tags: ["hash","ring"]
code: java
interview:
  prompt: "You shard data across cache nodes with hash(key) mod N and must add a node at peak traffic. In 90 seconds: what breaks, and how does consistent hashing with virtual nodes fix it?"
  junior: "Mod N changes when N changes, so many keys move to wrong nodes and cache misses increase. Consistent hashing puts nodes on a ring and only nearby keys move, so it is better for scaling."
  senior: "With mod N, adding one node remaps most keys, so hit ratio collapses exactly when traffic peaks. On a hash ring each key moves only to the next node \u2014 roughly 1/(N+1) of keys \u2014 and virtual nodes smooth load imbalance; I would still warm the new node gradually to protect the origin."
---

## Why it matters

Picture houses on a circular road, each with a number. A letter for number 40 goes to the first house at 40 or clockwise after it. If a house is demolished, only its stretch's letters go to the next house. That picture is exact: keys and servers share one circle, and a key belongs to the first server clockwise from it.

Without this, adding one cache server can move most keys at once; they miss together and hit the database together. Interviewers ask it as the standard answer to adding a shard without reshuffling everything. Where you'll see this in a real job: distributed caches and sharded databases.

## Definition

**Consistent hashing** assigns keys to servers so adding a server to `N` servers moves about `1/(N+1)` of keys, and removing one of `N` moves about `1/N`. Both keys and servers are hashed onto the same circular space of numbers, the **ring** — `0` to `2^32 - 1` in this chapter. A key belongs to the first server you meet walking clockwise from the key's hash.

The golden rule of this chapter: **a key moves only if its clockwise next server changes.** Everything else — virtual nodes, replication, the math — is bookkeeping around that one rule.

Tiny example: servers sit at ring positions 10, 40, and 70. A key hashing to 55 belongs to the server at 70. A key hashing to 85 wraps past the end of the ring and belongs to the server at 10.

### How it works

### Why `hash(key) % N` fails

The simple scheme is `server = hash(key) % N`. Change `N` (4 servers to 5) and the divisor changes, so almost every key gets a new remainder. A key stays only when `hash % 4` equals `hash % 5`, about `1/5` of keys, so about `4/5 = 80%` move. In general `N` to `N + 1` moves about `N/(N+1)` of keys — even at 100 servers, about 99%. A routine scale-out becomes a near-total cache flush.

### The ring

Hash each server and each key onto the ring. A key's owner is the first server clockwise from it; the stretch between a server and the previous server is its slice, and it owns every key hashing there.

```text
ring positions 0 ------------------------------------------> 2^32-1, then wraps to 0

   [key 55] ----clockwise----> [server C at 70]
   [key 85] ----clockwise----> wraps ----> [server A at 10]

   slice of C = keys hashing into (40, 70]
   slice of A = keys hashing into (70, 10]   <- wraps past the end
```

Now add a server (one position for now). It lands at some position and claims the part of one slice that is now clockwise-closest to it. By the golden rule, only keys in that part move. Remove a server and only its slice moves, to the next server clockwise. So adding a server to `N` servers moves about `1/(N+1)` of keys — the new server's fair share — and removing one of `N` moves about `1/N`. With 4 servers growing to 5, about `1/5 = 20%` of keys move, against about 80% for `hash % N`. With 1,000,000 keys that is roughly 200,000 keys moving instead of roughly 800,000.

Lookup searches the sorted server positions: `O(log M)` for `M` positions on the ring.

### Virtual nodes

One position per server is not enough: with 4 servers, random positions can give one 50% of the ring and another 10%. The fix is **virtual nodes (vnodes)**: each physical server gets many positions — 150 each in the example below — hashing names like `node-A#0`, `node-A#1`. Small slices average out, so each share lands close to `1/N` — close, not exact.

Vnodes buy balance without hand-placing servers, gentler failure (a dead server's slices pass to many servers), and mixed hardware: twice the memory gets twice the vnodes and about twice the keys.

The cost is metadata and rebalance work: `N × vnodes` ring entries (5 × 150 = 750), and each membership change touches many small ranges, so streaming gets more complex. More vnodes is not always better.

### Replication on the ring

To keep `RF` copies of a key (3 is common), walk clockwise and collect the first `RF` **distinct physical servers**, skipping vnodes of servers already collected. That ordered list is the **preference list**: first entry primary in this design, the rest replicas. Without skipping, two copies could die together on one machine. Placement is the ring's only job; `databases-replication` covers the rest.

### Where real systems stand

Amazon's Dynamo design (the paper design, not a claim about DynamoDB internals) and Apache Cassandra both use a token ring with vnodes, with their own variations. Ketama is a classic scheme some memcached clients use to pick a server. Redis Cluster is the common trap: it does **not** use consistent hashing. It splits keys into 16,384 fixed hash slots (`CRC16(key) % 16384`; a non-empty `{...}` hash tag hashes only the tag) and assigns slots to nodes; scaling means moving whole slots between nodes. Slots also bound movement, but calling that consistent hashing in an interview is simply wrong.

| Question | `hash % N` | Consistent hashing ring | Redis Cluster slots |
| --- | --- | --- | --- |
| Keys moved, 4 → 5 nodes | about 80% | about 20% | only moved slots' keys |
| Balance control | none | vnode count per server | slot count per node |
| Lookup | one modulo | sorted search, `O(log M)` | one modulo, then slot table |
| Main pitfall | reshuffle on any change | imbalance if vnodes too few | hot slot still lands on one node |

Which to pick? For your own cache or store, the ring; on Redis Cluster you already have slots — call them slots.

### Failure modes

- **Hot partition.** The ring balances key *count*, not traffic. One viral key hammers one server; no ring fixes that. You need caching in front, read replicas for read traffic, or splitting the key.
- **Vnode imbalance.** Too few vnodes, or a clustering hash, leaves one server far above `1/N`. Balance is statistical, never guaranteed.
- **Failure load shift.** A dead server's share spreads via vnodes, but each survivor still grows — if traffic follows key share, 4 losing 1 takes each from about 25% to about 33% of traffic. Keep headroom, or one failure cascades.
- **Hash quality.** Every node must use the same hash; it must spread keys evenly and be stable across restarts. A weak hash (only the key's first character) clusters everything into one slice. Production systems often use MurmurHash or xxHash; the example uses MD5 because it is in the JDK and deterministic.

## Example

This program builds a 4-server ring (150 vnodes each), adds a fifth, and counts moved keys among 10,000, under the ring and `hash % N`. Guess first: theory says about 20% against about 80%.

```java ConsistentHashRing.java run
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.TreeMap;

public class ConsistentHashRing {
    static final int VNODES = 150;

    // Deterministic hash: first 4 bytes of MD5 as an unsigned 32-bit ring position.
    static long hash(String s) {
        try {
            byte[] d = MessageDigest.getInstance("MD5")
                    .digest(s.getBytes(StandardCharsets.UTF_8));
            long v = 0;
            for (int i = 0; i < 4; i++) {
                v = (v << 8) | (d[i] & 0xffL);
            }
            return v;
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    static TreeMap<Long, String> buildRing(List<String> nodes) {
        TreeMap<Long, String> ring = new TreeMap<>();
        for (String node : nodes) {
            for (int i = 0; i < VNODES; i++) {
                ring.put(hash(node + "#" + i), node);
            }
        }
        return ring;
    }

    static String owner(TreeMap<Long, String> ring, long position) {
        var entry = ring.ceilingEntry(position); // first vnode clockwise
        if (entry == null) {
            entry = ring.firstEntry(); // wrap past the end of the ring
        }
        return entry.getValue();
    }

    static List<String> replicas(TreeMap<Long, String> ring, String key, int rf) {
        long position = hash(key);
        List<String> out = new ArrayList<>();
        // Walk clockwise from the key, wrapping once, keeping distinct servers.
        for (String node : ring.tailMap(position).values()) {
            if (!out.contains(node)) out.add(node);
            if (out.size() == rf) return out;
        }
        for (String node : ring.headMap(position).values()) {
            if (!out.contains(node)) out.add(node);
            if (out.size() == rf) return out;
        }
        return out;
    }

    public static void main(String[] args) {
        List<String> four = List.of("node-A", "node-B", "node-C", "node-D");
        List<String> five = List.of("node-A", "node-B", "node-C", "node-D", "node-E");
        TreeMap<Long, String> ring4 = buildRing(four);
        TreeMap<Long, String> ring5 = buildRing(five);

        int keys = 10_000;
        int movedRing = 0;
        int movedMod = 0;
        for (int i = 0; i < keys; i++) {
            String key = "key-" + i;
            long position = hash(key);
            if (!owner(ring4, position).equals(owner(ring5, position))) movedRing++;
            if (position % 4 != position % 5) movedMod++;
        }
        System.out.println("keys=" + keys);
        System.out.printf(Locale.ROOT, "mod-N moved: %d (%.2f%%)%n",
                movedMod, movedMod * 100.0 / keys);
        System.out.printf(Locale.ROOT, "ring moved: %d (%.2f%%)%n",
                movedRing, movedRing * 100.0 / keys);
        System.out.println("replicas for user:101: " + replicas(ring4, "user:101", 3));
    }
}
```

**Expected output**

```output
keys=10000
mod-N moved: 8018 (80.18%)
ring moved: 2074 (20.74%)
replicas for user:101: [node-A, node-D, node-C]
```

Line by line: `hash` maps any string to a position in `0` to `2^32 - 1`, identical every run because MD5 is deterministic. `buildRing` stores 150 positions per server in a sorted `TreeMap`. `owner` takes the first position at or after the key, wrapping past the end. `replicas` walks clockwise, keeping 3 distinct servers. `main` compares owners on both rings and `hash % 4` against `hash % 5`.

Second, without hashing: servers at 10, 40, 70, four keys, then D joins at 60. Guess which keys move before reading the output.

```java RingWalk.java run
import java.util.TreeMap;

public class RingWalk {
    public static void main(String[] args) {
        // Fixed positions, so every owner below can be traced by hand.
        TreeMap<Integer, String> ring = new TreeMap<>();
        ring.put(10, "A");
        ring.put(40, "B");
        ring.put(70, "C");
        int[] keys = {5, 25, 55, 85};
        for (int key : keys) {
            System.out.println(key + " -> " + owner(ring, key));
        }
        ring.put(60, "D");
        System.out.println("after adding D at 60:");
        for (int key : keys) {
            System.out.println(key + " -> " + owner(ring, key));
        }
    }

    static String owner(TreeMap<Integer, String> ring, int key) {
        var entry = ring.ceilingEntry(key); // first server clockwise
        if (entry == null) {
            entry = ring.firstEntry(); // wrap past the end
        }
        return entry.getValue();
    }
}
```

**Expected output**

```output
5 -> A
25 -> B
55 -> C
85 -> A
after adding D at 60:
5 -> A
25 -> B
55 -> D
85 -> A
```

Only key 55 moves, from C to D, because D is now its clockwise next server — the golden rule in miniature.

## Dry run

The 4-server ring has `4 × 150 = 600` vnode positions; the 5-server ring has 750, the extra 150 all belonging to `node-E`. A key's owner changes only if a `node-E` vnode is now first clockwise from it — the golden rule. `node-E` claims about `1/5` of the ring in small slices, so roughly 2,000 of 10,000 keys should move; the program counts 2,074 (20.74%), close to theory, not equal, because shares are only approximately equal. Under `hash % N` the count is 8,018 (80.18%), near the theoretical 80%. MD5 is deterministic, so these counts repeat on any machine.

In `RingWalk`, key 85 wraps past C at 70 back to A at 10, and adding D at 60 changes only key 55's clockwise next server, so only it moves. For `user:101` the walk meets `node-A`, then `node-D`, then `node-C`, skipping repeats, so the preference list is `[node-A, node-D, node-C]`. If `node-A` dies, `node-D` is next for that key.

## Common mistakes

- **Using `hash(key) % N` for shards.** Any membership change reshuffles about `N/(N+1)` of keys. Use a ring, or fixed slots, so movement is bounded.
- **One vnode per server.** Slices are wildly uneven; failure dumps everything on one neighbour. Use many vnodes (150 in the example) and measure the balance.
- **Counting vnodes as replicas.** The next 3 vnodes clockwise may belong to 1 or 2 physical servers. Always collect distinct physical servers for the preference list.
- **Claiming Redis Cluster uses consistent hashing.** It uses 16,384 hash slots. Similar goal, different mechanism.
- **Expecting the ring to fix a hot key.** One key, one position, one owner. Split the key or cache in front of it.
- **Promising exact balance.** Shares are approximately `1/N`, as the 20.74% above shows. Anyone promising exact equality has not measured.

## Summary

- `hash % N` moves about `N/(N+1)` of keys when a server is added — about 80% going from 4 to 5.
- Keys and servers hash onto one ring; a key belongs to the first server clockwise and moves only if that server changes.
- Adding a server moves about `1/(N+1)` of keys and removing one moves about `1/N` — about 20% instead of 80% in the 4-to-5 case.
- Virtual nodes (150 per server in the example) smooth balance, spread failure load, and let bigger servers take a bigger share, at the cost of more ring metadata and more ranges to rebalance.
- Replicas come from walking clockwise and collecting distinct physical servers into a preference list; Dynamo and Cassandra use ring variants, while Redis Cluster uses 16,384 slots, not consistent hashing.

Next, the `load-balancers` chapter asks a related question: once many servers exist, how does each new request pick one?

## Practice

1. A cache has 9 servers and 500,000 keys. You add a tenth server. Roughly how many keys move under `hash % N`, and roughly how many under a consistent hashing ring?

:::answer
Under `hash % N`, about `9/10 = 90%` move, roughly 450,000 keys. On the ring, the new server claims about `1/10` of the ring, so roughly 50,000 keys move and 450,000 stay put.
:::

2. One server dies in an 8-server ring holding 800,000 keys, with vnodes. About how many keys change owner, and what happens to each survivor's share of traffic?

:::answer
About `1/8` of keys, roughly 100,000, change owner, spread across all 7 survivors via the dead server's vnode slices. If traffic follows key share, each survivor rises from about `1/8 = 12.5%` to about `1/7 ≈ 14.3%` of traffic.
:::

3. Server X has 32 GB of memory and server Y has 64 GB. X runs 120 vnodes. How many vnodes should Y run, and roughly what share of keys does Y then hold compared with X?

:::answer
Y should run about 240 vnodes, double X's count, matching its double capacity. It then holds roughly twice as many keys as X, because its total slice of the ring is about twice as large.
:::

4. A teammate says: "Redis Cluster scales fine because of its consistent hashing." Correct the sentence in one or two lines.

:::answer
Redis Cluster does not use consistent hashing. It maps each key to one of 16,384 fixed hash slots with `CRC16(key) % 16384` (only the tag, if the key has a non-empty `{...}` hash tag) and assigns slots to nodes; scaling moves whole slots, which also bounds key movement, but by a different mechanism.
:::

## Interview Q&A

:::qa
Why does `hash(key) % N` break when you add a server, and what does consistent hashing do instead?
---
Say: "With modulo hashing, changing N changes the divisor, so going from 4 to 5 servers moves about 80% of keys. Consistent hashing puts keys and servers on one ring, and a key belongs to the first server clockwise. Adding a server then moves only about 1/(N+1) of keys — about 20% in that same 4-to-5 case."
:::

:::qa
What are virtual nodes, and what do they cost?
---
Say: "A virtual node is one of many ring positions for the same physical server, 150 per server in the example; real counts vary by system. They smooth out balance, spread a dead server's load across all survivors, and let a bigger server take a bigger share by running more vnodes. The cost is more ring metadata and more small ranges to stream during rebalancing."
:::

:::qa
How do you place replicas on the ring?
---
Say: "I walk clockwise from the key's position and collect the first RF distinct physical servers, skipping vnodes of servers already collected. That ordered list is the preference list: the first entry is the primary in this design and the rest hold replicas. Skipping duplicates matters, otherwise two copies can land on one machine and die together."
:::

:::qa
Does Redis Cluster use consistent hashing?
---
Say: "No — Redis Cluster splits keys into 16,384 fixed hash slots using CRC16 modulo 16384 (only the tag, for a hash-tagged key), and assigns slots to nodes. Scaling moves whole slots between nodes, which also bounds movement, but it is not a hash ring. Dynamo and Cassandra are the systems that use ring-and-vnode designs."
:::

:::qa
What does consistent hashing not solve?
---
Say: "It balances key count, not traffic, so one hot key still lands on one server. Balance is also only approximate, and when a server dies the survivors each absorb more load, so I still need headroom. Hot keys need caching in front, read replicas for reads, or key splitting."
:::

## Problems

Read these next. They are the AWS, PostgreSQL, HTTP, and Redis docs behind this course.

1. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
2. [Redis Cluster specification: hash slots](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
3. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)
4. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)

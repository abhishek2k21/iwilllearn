---
title: "Sharding"
slug: sharding
section: system-design
description: "Shard key choice, range vs hash vs directory sharding, hot shards and the celebrity problem, resharding pain, and cross-shard joins and transactions."
tags: [shard, shard-key, hot-shard]
code: java
interview:
  prompt: "A user table outgrew one database at 500 million rows and 20,000 writes per second. In 90 seconds, pick a shard key and explain which queries get expensive."
  junior: "We can shard the database by country or by date so data is divided among servers. Each server handles its part, and we can add more shards when data grows in future."
  senior: "I shard by user_id with hashing, because it has high cardinality, writes spread evenly, and my hot queries already carry user_id, so they route to one shard. The trade-off is email lookup and cross-user joins become scatter-gather across all shards. I avoid timestamp, which sends every new write to one hot shard, and I plan resharding with virtual shards before I need it."
---

## Why it matters

One library room holds every book until the shelves and the single counter saturate. Sharding opens several rooms and sends each reader to the room that owns their book — but only if the reader knows which room to ask.

Replication copies the same data; it does not divide writes. When one leader's disk, IOPS, or write rate is the ceiling, the data itself must split across machines. Done well, each machine carries a slice of storage and writes. Done carelessly, one slice melts while the rest idle, and simple queries suddenly visit every machine. Where you'll see this in a real job: user tables, tenant data, and order history outgrowing one primary.

## Definition

**Sharding** (horizontal partitioning) splits a table's rows across independent database nodes called **shards**. A **shard key** — one column such as `user_id` or `tenant_id` — decides which shard owns each row. A query carrying the shard key routes to exactly one shard; a query without it must ask every shard and merge the answers, which is called **scatter-gather**.

Tiny example: with 4 shards and `user_id % 4` as the rule, user 42 goes to shard 2 because 42 % 4 = 2. A search by email, when the key is `user_id`, has no routing clue and fans out to all 4 shards.

The golden rule of this chapter: **the shard key is the design.** It decides load balance, which queries stay cheap, and how painful growth will be. Everything else is bookkeeping around that one choice.

### Three ways to place rows

| Row | Range | Hash | Directory |
| --- | --- | --- | --- |
| How it works | Key ranges map to shards: users 1–1,000,000 on shard 0, the next million on shard 1. | A hash of the key, or `key % N`, picks the shard. | A lookup table maps each key (or key range) to its shard; a router consults it. |
| When to use | Range scans matter: "orders from March" touches few shards. | Point lookups dominate and load must spread evenly. | Placement must be flexible: move one tenant without rehashing everyone. |
| Load balance | Risky: new keys land at the top range, so the newest shard takes most writes. | Even for many keys, if the key itself is well spread. | Whatever you assign; balance is your job, continuously. |
| Common pitfall | A time-based key sends nearly all new writes to one hot shard. | Range scans scatter to every shard; changing `N` remaps most keys. | The directory is now critical infrastructure: it must be fast, cached, and never wrong. |

Which one should you pick? Hash on a high-cardinality key is the common default for user data. Range fits time-series scans if you accept the hot newest shard and pre-split ranges. Directory (often many logical shards mapped onto fewer physical nodes) is how you buy future movement without rehashing.

### Choosing the shard key

A good shard key has three properties. **High cardinality:** many distinct values, so load can spread — `user_id` yes, `country` usually no. **Even write spread:** writes arrive across values, not piled on one; a timestamp fails this because every new write has the newest value. **Present in your hot queries:** if most queries filter by `user_id`, sharding by `user_id` keeps them on one shard; sharding by `created_at` would scatter them all.

These properties fight each other. `tenant_id` keeps each customer's data together and makes per-tenant queries cheap, but one huge tenant unbalances everything. `user_id` spreads evenly but makes "all orders of tenant X" a scatter-gather. There is no universally right key — only a key matched to your dominant query and your skew.

### Failure modes and their mitigations

**Hot shard and the celebrity problem.** One shard receives far more traffic than the others. It happens two ways: key values cluster (a range key's newest shard), or one key is simply famous — a celebrity account or a giant tenant generating a large share of all writes. Hashing cannot fix the second kind: a deterministic hash sends that one key to the same shard every time, by design. Mitigation: salt the hot key (`celeb_id#0` to `celeb_id#9`) so its writes spread, accepting that reads must gather the pieces; or isolate the giant tenant on its own shard. Salting trades read simplicity for write spread — say so out loud in the interview.

**Resharding pain.** Growing from 4 shards to 5 with raw `key % N` remaps most keys, because the modulus itself changed. The safe path is planned before you need it: start with many logical shards (say 1,024) mapped onto 4 physical nodes, then move whole logical shards to new nodes as you grow. Consistent hashing attacks the same problem differently — adding one node to `N` moves about `1/(N+1)` of keys (you will learn this in the consistent-hashing chapter). Either way, live resharding means backfilling data, dual-writing or replaying changes during the move, then cutting over — never a flag flip.

**Cross-shard joins and transactions.** A join between tables on different shards cannot run inside one database engine, and a transaction touching two shards has no single local commit. Mitigation, in order of preference: co-locate related rows on the same shard (a user's orders on the user's shard) so the join stays local; denormalize the few fields the other side needs; join in application code when the result set is small. Cross-shard writes need a coordination pattern with compensating actions (you will learn this in the two-phase-and-saga chapter). Foreign keys and unique constraints across shards are likewise yours to enforce in the application, or to design away.

**Scatter-gather tail latency.** A query without the shard key waits for the slowest of all shards, so its latency is the maximum, not the average, and it spends read capacity everywhere. Mitigation: a secondary lookup table for the common alternate key (`email -> user_id`), itself sharded by email, turning the search into two single-shard hops. That lookup is another copy to keep updated, so it can lag — the same replica-delay honesty as the last chapter.

**One shard down.** Sharding bounds the blast radius — roughly 1 of 4 shards' users are affected, not everyone — but those users are fully down unless each shard has its own replicas. Production shards are replicated shards; sharding and replication compose, they do not replace each other.

## Example

### Estimation: capacity and skew

Suppose 800 GB of user data and 20,000 writes per second across 4 shards, evenly spread. Each shard holds 800 / 4 = 200 GB and takes 20,000 / 4 = 5,000 writes per second. That is the promise of sharding, and it holds only while the spread is even.

Now one celebrity tenant generates 8,000 of those 20,000 writes per second, all on shard 1. The remaining 12,000 writes spread evenly, 3,000 per shard. Shard 1 now takes 8,000 + 3,000 = 11,000 writes per second while the others take 3,000 each. The cluster total did not change; one machine is melting at nearly four times its neighbours' load. That gap, not the average, sizes your shards.

### Routing and skew in code

This program routes eight users by `user_id % 4` and counts who lands where. Guess first: which shard is hottest, and with how many users?

```java ShardRouterDemo.java run
// Routing by user_id % 4: one shard collects more users than others.
public class ShardRouterDemo {
    public static void main(String[] args) {
        int[] userIds = {1, 2, 3, 4, 5, 9, 42, 55};
        int[] counts = new int[4];
        for (int id : userIds) {
            int shard = id % 4;
            counts[shard]++;
            System.out.println("user " + id + " -> shard " + shard);
        }
        for (int s = 0; s < 4; s++) {
            System.out.println("shard " + s + " holds " + counts[s] + " users");
        }
    }
}
```

**Expected output**

```output
user 1 -> shard 1
user 2 -> shard 2
user 3 -> shard 3
user 4 -> shard 0
user 5 -> shard 1
user 9 -> shard 1
user 42 -> shard 2
user 55 -> shard 3
shard 0 holds 1 users
shard 1 holds 3 users
shard 2 holds 2 users
shard 3 holds 2 users
```

The second program counts how many of 100 keys change shard when the shard count grows, under raw modulo.

```java ReshardDemo.java run
// Raw modulo resharding: changing N remaps most keys.
public class ReshardDemo {
    static int moved(int from, int to) {
        int count = 0;
        for (int key = 0; key < 100; key++) {
            if (key % from != key % to) {
                count++;
            }
        }
        return count;
    }

    public static void main(String[] args) {
        System.out.println("4 -> 5 shards: " + moved(4, 5) + " of 100 keys move");
        System.out.println("4 -> 8 shards: " + moved(4, 8) + " of 100 keys move");
    }
}
```

**Expected output**

```output
4 -> 5 shards: 80 of 100 keys move
4 -> 8 shards: 48 of 100 keys move
```

## Dry run

Routing each user: 1 % 4 = 1, 2 % 4 = 2, 3 % 4 = 3, 4 % 4 = 0, 5 % 4 = 1, 9 % 4 = 1, 42 % 4 = 2 (4 × 10 = 40, remainder 2), 55 % 4 = 3. The counts are [1, 3, 2, 2]: shard 1 holds users 1, 5, and 9 — three of eight users, while shard 0 holds one. With only eight users this is small-sample clustering, not a broken hash; with millions of well-spread ids the counts even out. The celebrity problem is different: even with perfect counts, one user's traffic can dominate its shard.

In the resharding program, growing 4 → 5 shards moves 80 of 100 keys, because `key % 5` rarely equals `key % 4`. Doubling 4 → 8 moves 48 of 100: keys whose remainder mod 8 is under 4 keep their shard, the rest move. It is not exactly half because 100 is not a multiple of 8 — residues 0–3 occur 13 times each (the extra keys 96–99), so 52 keys stay and 48 move. So "adding one shard" is the painful case for modulo, and it is exactly the case consistent hashing or logical shards are built to soften — adding one node to 4 there moves about 1/5 of keys, not 4/5.

## Common mistakes

- Sharding by timestamp or auto-increment id range, so every new write lands on the newest shard.
- Sharding too early: before indexes, caching, read replicas, and a bigger machine are exhausted, you have bought operational pain for capacity you did not need.
- Assuming joins, foreign keys, and unique constraints still work across shards.
- Planning `key % N` with no logical-shard layer, then discovering growth means moving most of the data.
- Forgetting each shard still needs replicas, backups, and schema migrations — now multiplied by the shard count.
- Picking a low-cardinality key like `country` and discovering three shards hold almost everything.

## Summary

- **The shard key is the design.** High cardinality, even write spread, and presence in your hot queries decide whether sharding helps.
- **Range, hash, directory trade differently.** Range serves scans but heats the newest shard; hash spreads point lookups; directory buys flexible placement at the cost of critical lookup infrastructure.
- **Hot shards have two causes.** Clustered key values, and one celebrity key that no hash can spread — salt it or isolate it.
- **Growth must be pre-planned.** Raw modulo moves 80 of 100 keys going 4 → 5 shards; logical shards or consistent hashing move far fewer.
- **Cross-shard features are lost, then rebuilt.** Joins and transactions become co-location, denormalization, application joins, or saga-style coordination.

Next, the consistent-hashing chapter shows the ring that makes adding a node move only about `1/(N+1)` of keys.

## Practice

1. With 4 shards by `user_id % 4`, which shard owns user 71? If you grow to 5 shards by raw modulo, where does user 71 go?

:::answer
71 % 4 = 3, so shard 3. With 5 shards, 71 % 5 = 1, so shard 1 — user 71's rows must move, like 80 of every 100 keys in that growth step.
:::

2. Total writes are 30,000 per second across 6 shards, evenly spread except one tenant producing 9,000 writes per second on shard 2. What load does shard 2 carry, and what do the others carry?

:::answer
The other 21,000 writes spread evenly: 21,000 / 6 = 3,500 per shard. Shard 2 carries 9,000 + 3,500 = 12,500 writes per second; each other shard carries 3,500.
:::

3. Your table is sharded by `user_id`, but support searches users by email all day. What do you build, and what new problem does it bring?

:::answer
A lookup table mapping `email -> user_id`, sharded by email, so the search is one hop to the lookup and one hop to the user's shard instead of scatter-gather. The lookup is a copy that must be updated on email changes and can lag, so it needs the same care as a replica.
:::

4. Why does hashing not fix a celebrity hot shard, and what are the two standard fixes?

:::answer
A deterministic hash always sends the same key to the same shard, so the celebrity's traffic concentrates there no matter how even the key counts are. Salt the key into suffixed pieces to spread writes (reads then gather), or isolate that tenant on a dedicated shard.
:::

## Interview Q&A

:::qa
What makes a good shard key?
---
Say: "High cardinality so load can spread, writes arriving evenly across its values, and it appears in my hottest queries so they route to one shard. A timestamp fails the spread test and a country fails cardinality. I match the key to the dominant query and accept the queries it makes expensive."
:::

:::qa
Range, hash, or directory sharding?
---
Say: "Hash on a well-spread key is my default for point lookups. Range serves range scans but the newest range becomes a hot shard. A directory or logical-shard map costs lookup infrastructure and buys flexible placement and gentler growth. The query pattern decides, not habit."
:::

:::qa
How do you grow from 4 shards to 5 without moving most of the data?
---
Say: "Not with raw key modulo N — that moves about 80 percent of keys. I pre-split into many logical shards mapped onto physical nodes, then move whole logical shards, or use consistent hashing where adding one node moves about one fifth of keys. The move itself is backfill, replay changes, then cut over."
:::

:::qa
What happens to joins and transactions after sharding?
---
Say: "Cross-shard joins leave the database engine, so I co-locate related rows, denormalize small fields, or join in the application for small results. Cross-shard writes lose single local commit and need saga-style coordination with compensating actions. Sharding trades those features for write scale."
:::

:::qa
When do you refuse to shard?
---
Say: "Until indexes, query fixes, caching, read replicas, and a larger machine are genuinely exhausted. Sharding multiplies backups, migrations, and failure modes by the shard count. I shard when one leader's write or storage ceiling is measured, not feared."
:::

## Problems

Official docs behind this course:

1. [PostgreSQL table partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
4. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
6. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)

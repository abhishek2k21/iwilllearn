---
title: "Indexing"
slug: indexing
section: system-design
description: "B-tree versus LSM, composite and covering and partial indexes, selectivity, write cost, and UUID locality, with depth and size math for 40 million rows."
tags: ["index","b-tree","lsm","uuid"]
code: java
interview:
  prompt: "A tenant orders query over 40 million rows got slow, and someone proposes indexing every column. In 90 seconds: which index do you build, and what does it cost writes?"
  junior: "I will add indexes on tenant, status, and created_at so the database can find rows quickly. More indexes should make reads faster, and storage is cheap."
  senior: "One composite index in equality-before-range order, such as tenant_id, status, created_at, optionally covering amount, so the query reads one contiguous ordered range. With fanout 200, 40 million rows need only about 4 page reads, but each index is roughly 1.28 GB at 32 bytes per entry, and 5 indexes turn 10,000 inserts per second into 50,000 extra index writes. I verify with EXPLAIN, use a partial index for a 1% pending slice, and prefer UUIDv7 over UUIDv4 to avoid scattered page splits."
---

## Why it matters

A dictionary without thumb tabs forces you to flip every page to find one word; with tabs you jump close, then scan a few entries. A database index is those tabs: a sorted side structure that points at rows, so a lookup touches a few pages instead of the whole table.

The tabs are not free. Every insert must also write into each index, and the index itself takes disk and memory. The interviewer wants both numbers: how much faster the read gets, and what every write pays. Where you'll see this in a real job: slow queries, `EXPLAIN` output, and migration reviews.

## Definition

An index is a sorted copy of selected columns plus a pointer to each row, kept by the database so it can find matching rows without scanning the table. The primary key already has one. A secondary index is one you add for another column or column combination.

Tiny example: `WHERE email = 'a@x.com'` on a million-row users table scans a million rows without an index on `email`, and walks a few index pages with one.

### B-tree versus LSM, one table

Most relational indexes are B-trees. Many write-heavy stores use an LSM tree (log-structured merge tree) instead. They make opposite trades.

| Row | B-tree | LSM tree |
| --- | --- | --- |
| Write path | Update the sorted page in place; page may split | Append to memory (memtable), flush sorted files, merge them later (compaction) |
| Read path | Walk root to leaf, few pages, current data | Check memtable and several files; newest version wins |
| Write amplification | Moderate: page splits and random page writes | High over time: compaction rewrites data repeatedly |
| Read amplification | Low: one path to the row | Higher: several files may be checked, helped by bloom filters (you will learn this in the bloom-filters chapter) |
| Range scan | Natural: leaves are sorted and linked | Possible, but merges across files cost more |
| When to use | Read-heavy, mixed queries, relational default | Write-heavy ingestion where reads are mostly by key |
| Common pitfall | Random keys scatter writes across pages | Compaction debt: writes stall when merges fall behind |

Which one should you pick? Usually the store picks for you: Postgres and MySQL indexes are B-trees; Cassandra and RocksDB are LSM-based. Your job is knowing which bill you are paying — read amplification, write amplification, or both.

### Depth, fanout, and why lookups stay short

A B-tree page holds many keys, not two. That count is the fanout. With fanout 200, each level multiplies reach by 200, so depth grows slowly: even tens of millions of rows need only a handful of page reads, and the top levels usually sit in memory anyway.

This is why "index lookup is O(log n)" undersells it in practice: the log base is the fanout, not 2. The expensive part is rarely the walk down; it is fetching many matching rows scattered across the table after the walk.

### Composite indexes: equality before range

A composite index sorts by its columns in order: `(tenant_id, created_at)` sorts by tenant first, then by time inside each tenant. Queries can use a leftmost prefix: `tenant_id = 7` works, `tenant_id = 7 AND created_at > X` works better, but `created_at > X` alone cannot use this index well, because times are only sorted inside each tenant.

Column order rule: equality columns first, then at most one range column, then sort columns. `(tenant_id, status, created_at)` serves "tenant 7, status open, newest first" as one contiguous range already in order. Reverse the order and the same query scans far more. One good composite index often replaces several single-column ones.

### Covering and partial indexes

A covering index contains every column the query needs, so the database answers from the index alone and never fetches the table row. Adding payload columns with `INCLUDE` (Postgres) makes the index wider and writes costlier, so cover the hot query, not every query.

A partial index indexes only rows matching a condition, such as `WHERE deleted_at IS NULL` or `WHERE status = 'pending'`. If pending rows are 1% of the table, the index is about 1% of the size and stays fast to maintain. The query must state the same condition for the planner to use it.

### Selectivity and cardinality

Cardinality is how many distinct values a column has; selectivity is what fraction of rows a value matches. Email has high cardinality and each value selects about one row: a perfect index candidate. A boolean `is_active` where 90% of rows are true selects 900,000 of 1,000,000 rows; fetching them through an index is slower than scanning, and a good planner will ignore that index.

Indexes help when the answer is a small slice of the table. When the answer is most of the table, the scan was already the right plan.

### Write cost and UUID locality

Every index is maintained on every insert, and on updates to indexed columns. Five indexes turn one insert into a row write plus five index writes in the simple model, and each index entry also occupies disk and cache. Unused indexes are pure tax; check usage statistics before adding, and drop what nothing reads.

Key shape decides where inserts land in a B-tree. Sequential ids append at the right edge: one hot page, excellent cache locality. Random UUIDv4 keys land anywhere, so inserts touch scattered pages, split them, and evict cached pages. UUIDv7 puts a timestamp first, so new keys sort near the right edge like sequential ids while staying globally unique (you will learn this in the id-generation chapter). The trade: v7 reveals approximate creation time, and neither UUID is as small as an 8-byte integer key.

### Failure modes and their mitigations

**Too many indexes.** Each one taxes every insert and update; write throughput falls while reads barely improve. Mitigation: index for named queries, measure with `EXPLAIN`, drop unused indexes.

**Low-selectivity index.** An index on a 90%-true boolean is ignored by the planner but still maintained on writes. Mitigation: composite or partial index that selects a small slice, or no index.

**Wrong composite order.** `(created_at, tenant_id)` cannot serve "tenant 7, last week" as one range. Mitigation: equality columns first, range column last.

**Index not used.** A function on the column (`WHERE lower(email) = ...` without a matching expression index), a type mismatch, or a leading wildcard `LIKE '%x'` defeats the sorted order. Mitigation: index the expression you query, match types, and use a different structure for substring search.

**UUIDv4 fragmentation.** Random keys scatter inserts, split pages, and bloat the index. Mitigation: UUIDv7 or sequential ids for the primary key when insert locality matters.

**Stale statistics.** The planner guesses row counts from statistics; stale stats pick a scan where an index would win, or the reverse. Mitigation: keep auto-analyze on and check the plan, not just the query.

## Example

### Estimation: depth, size, write cost

Take 40,000,000 rows and fanout 200. Leaf pages: 40,000,000 / 200 = 200,000. Their parents: 200,000 / 200 = 1,000. Next level: 1,000 / 200 = 5. Then one root. So a lookup walks about 4 pages, root to leaf, and the root and upper levels are almost always cached.

Index size: assume about 32 bytes per entry (key, pointer, overhead). 40,000,000 × 32 bytes is about 1.28 GB for one index. Five such indexes are about 6.4 GB before the table itself.

Write cost: at 10,000 inserts per second with 5 secondary indexes, the simple model counts 10,000 row writes plus 50,000 index-entry writes per second. That is the bill the read speedup must beat.

Real SQL for the composite, covering, and partial cases looks like this. This page does not run a database server, so treat the fence as copy-ready code, not a live result.

```sql illustrative
-- Equality first, range last; INCLUDE makes it covering.
CREATE INDEX idx_orders_tenant_time
  ON orders (tenant_id, created_at) INCLUDE (amount);

EXPLAIN SELECT amount FROM orders
WHERE tenant_id = 7 AND created_at > '2026-12-01';

-- Partial: only active rows, so re-registering email works.
CREATE UNIQUE INDEX users_email_active
  ON users (email) WHERE deleted_at IS NULL;
```

### Composite index in code

This program holds 12 entries sorted by `(tenant, day)`, like the index leaves, and counts leaf entries examined. Guess how many each query examines.

```java CompositeIndexDemo.java run
// Sorted by (tenant, day): a tenant range is contiguous.
public class CompositeIndexDemo {
    public static void main(String[] args) {
        int[][] index = new int[12][2]; // {tenant, day}
        int n = 0;
        for (int tenant = 1; tenant <= 3; tenant++) {
            for (int day = 1; day <= 4; day++) {
                index[n][0] = tenant;
                index[n][1] = day;
                n++;
            }
        }
        int examined = 0, matched = 0;
        for (int[] e : index) { // tenant = 2 AND day >= 3
            if (e[0] == 2 && e[1] >= 3) {
                examined++; matched++;
            }
        }
        System.out.println("tenant=2, day>=3: examined=" + examined + " matched=" + matched);
        examined = 0; matched = 0;
        for (int[] e : index) { // day = 4 alone: no leftmost prefix
            examined++;
            if (e[1] == 4) matched++;
        }
        System.out.println("day=4 alone: examined=" + examined + " matched=" + matched);
    }
}
```

**Expected output**

```output
tenant=2, day>=3: examined=2 matched=2
day=4 alone: examined=12 matched=3
```

The second program models insert locality. Random-like keys jump between 100 pages; time-ordered keys stay on one page for 10 inserts, then move on.

```java PageLocalityDemo.java run
// Random keys scatter inserts; time-ordered keys append.
public class PageLocalityDemo {
    static int switches(boolean randomKeys) {
        int prev = -1, count = 0;
        for (int i = 0; i < 1000; i++) {
            int page = randomKeys ? (i * 37) % 100 : i / 10;
            if (prev != -1 && page != prev) count++;
            prev = page;
        }
        return count;
    }

    public static void main(String[] args) {
        System.out.println("uuidv4-like inserts: page switches=" + switches(true));
        System.out.println("uuidv7-like inserts: page switches=" + switches(false));
    }
}
```

**Expected output**

```output
uuidv4-like inserts: page switches=999
uuidv7-like inserts: page switches=99
```

## Dry run

First program: entries are stored tenant by tenant, days 1 to 4 inside each, exactly the `(tenant, day)` sort. The query tenant 2 with day at least 3 matches the contiguous pair (2,3) and (2,4), so it examines 2 entries and matches 2. The query day 4 alone has no leftmost prefix to start from, so the model examines all 12 entries to find the 3 matches, one per tenant. Same index, same data; only the query shape changed.

Second program: 1,000 inserts. The random-like page `(i * 37) % 100` never repeats the previous page, because 37 and 100 share no factor, so switches count 999 of 999 steps. The time-ordered page `i / 10` changes only every 10 inserts, so switches count 99. The model is simplified, but the direction is real: scattered inserts keep touching cold pages, ordered inserts reuse the hot one.

## Common mistakes

- Indexing every column "just in case", then wondering why inserts slowed down.
- Putting the range column first in a composite index, so equality cannot narrow the range.
- Indexing a low-cardinality flag alone and expecting the planner to use it for 90% of rows.
- Wrapping the column in a function in `WHERE` and expecting the plain index to match.
- Using random UUIDv4 primary keys on a write-heavy table and ignoring page scatter.
- Adding a duplicate index on the primary key, which is already indexed.

## Summary

- **An index trades writes for reads.** Sorted entries plus row pointers turn a table scan into a few page reads, and every insert maintains every index.
- **B-tree versus LSM is the amplification choice.** B-trees read in one path and update pages in place; LSM trees append writes and pay compaction and multi-file reads.
- **Composite order matters.** Equality columns first, one range column last, leftmost prefix usable; `(tenant_id, created_at)` serves tenant-plus-time as one contiguous range.
- **Selectivity decides usefulness.** One-row email lookups love indexes; a 90%-true flag does not, and covering or partial indexes shrink the hot slice further.
- **Key shape is locality.** At 40,000,000 rows and fanout 200 a lookup walks about 4 pages and one index is about 1.28 GB; UUIDv7 keeps inserts near the right edge where UUIDv4 scatters them.

Next, the databases-replication chapter copies this data to other machines, and asks what readers see while copies catch up.

## Practice

1. A table has 8,000,000 rows and index fanout 200. How many leaf pages, and about how many levels does a lookup walk?

:::answer
Leaf pages: 8,000,000 / 200 = 40,000. Parents: 40,000 / 200 = 200, then 200 / 200 = 1 root. So about 3 levels, root to leaf, with upper levels usually cached.
:::

2. An index entry costs about 40 bytes and the table has 25,000,000 rows. How big is one index, and what do 4 such indexes cost in storage?

:::answer
25,000,000 × 40 bytes = 1,000,000,000 bytes, about 1 GB for one index. Four cost about 4 GB, before the table, and each is also maintained on every insert.
:::

3. Queries filter `status = 'open'` (2% of rows) for one `tenant_id`, sorted by `created_at`. Design one index and justify the column order.

:::answer
`(tenant_id, status, created_at)`: both equality columns first, then the sort column, so the query reads one contiguous range already in time order. A partial index `WHERE status = 'open'` is the alternative if open rows stay near 2%.
:::

4. Inserts run at 6,000 per second and the table has 3 secondary indexes. In the simple model, how many index-entry writes per second, and what question decides whether they are worth it?

:::answer
6,000 × 3 = 18,000 index-entry writes per second, plus 6,000 row writes. They are worth it only if named queries use each index often enough that the read savings beat this write and storage cost; check usage statistics.
:::

## Interview Q&A

:::qa
How does a B-tree index make a lookup fast?
---
Say: "Entries are sorted across pages with high fanout, so each level multiplies reach. At fanout 200, 40 million rows need about 4 page reads, and upper levels stay cached. The cost is maintaining the sorted structure on every write."
:::

:::qa
B-tree or LSM tree: what is the real difference?
---
Say: "A B-tree updates sorted pages in place, so reads walk one path and writes can scatter. An LSM tree appends writes to memory and sorted files, so writes are fast but compaction rewrites data and reads may check several files. It is read amplification against write amplification."
:::

:::qa
How do you order columns in a composite index?
---
Say: "Equality columns first, then at most one range column, then sort columns. The index sorts left to right, so only a leftmost prefix narrows the search. Tenant equals, status equals, created_at range is one contiguous, ordered slice."
:::

:::qa
When does an index not help?
---
Say: "When selectivity is poor: if the value matches 90% of rows, scanning beats fetching through an index and the planner ignores it. It also fails when the query wraps the column in a function or starts with a wildcard. And every unused index still taxes writes."
:::

:::qa
UUIDv4 or UUIDv7 as a primary key?
---
Say: "UUIDv4 is random, so inserts scatter across B-tree pages, splitting them and hurting cache locality. UUIDv7 starts with a timestamp, so inserts land near the right edge like sequential ids while staying unique. I accept that v7 roughly reveals creation time."
:::

## Problems

Official docs behind this course:

1. [PostgreSQL indexes introduction](https://www.postgresql.org/docs/current/indexes-intro.html)
2. [PostgreSQL B-tree indexes](https://www.postgresql.org/docs/current/btree.html)
3. [PostgreSQL multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html)
4. [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html)
5. [PostgreSQL UUID type](https://www.postgresql.org/docs/current/datatype-uuid.html)
6. [DynamoDB secondary indexes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/SecondaryIndexes.html)

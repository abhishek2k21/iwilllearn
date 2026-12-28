---
title: "SQL and NoSQL"
slug: sql-vs-nosql
section: system-design
description: "Relational, document, key-value, wide-column, and graph stores compared by access pattern, joins, transactions, and scaling, with join-versus-embed math."
tags: ["sql","nosql","postgres","jsonb"]
code: java
interview:
  prompt: "An orders screen lists 100 orders with buyer names, product names get renamed, and money moves between accounts. In 90 seconds: SQL, document store, or both, and why?"
  junior: "NoSQL scales and SQL does not, so embed buyer and product data in every order document. Reads become one lookup and there is no schema to manage."
  senior: "Choose by access pattern. A SQL join lists 100 orders with buyer names in 1 query, embedding also reads in 1, but a naive app-side join makes 101 queries; embedding loses on writes, because renaming a product copied into 50,000 order documents needs 50,000 updates versus 1 row, and 10,000,000 copies of a 20-byte name add about 200 MB. Keep joins, ad-hoc queries and multi-row money transactions relational, use document or key-value stores for one known key path, consider Postgres JSONB as the middle path, and embed only snapshots that may stay old."
---

## Why it matters

A school office keeps one register per fact: a student register, a fee register, a receipt book, and it cross-checks them by roll number. Another office keeps one folder per student, with every slip already inside. The first office can answer any new question by matching registers; the second opens one folder and is done, but a name change must be fixed in every folder that copied it.

That is the SQL versus NoSQL choice in one picture. Pick wrong and every screen pays: either joins you did not need, or copies you must keep in sync by hand. The interviewer does not want "NoSQL scales, SQL does not"; that sentence is false, and they know it. They want your access patterns, your transaction needs, and the price of each shape. Where you'll see this in a real job: choosing the store for orders, profiles, sessions, and feeds.

## Definition

A relational (SQL) database stores facts in tables of rows and columns, one fact in one place, and joins tables at query time. NoSQL is not one database; it is a family of stores — document, key-value, wide-column, and graph — that mostly give up general joins to make one known access path fast and easy to partition. You choose by how the data is read and written, not by fashion.

Tiny example: an order screen showing the buyer name can join `orders` to `users` in SQL, or read one order document that already embeds the name. The join reads current data; the embed reads a copy.

### Five families, one table

Read the table by column. Each family is a different shape, not a better or worse version of the others.

| Row | Relational (SQL) | Document | Key-value | Wide-column | Graph |
| --- | --- | --- | --- | --- | --- |
| Shape | Tables, rows, foreign keys | Nested documents under an id | One opaque value per key | Partition-keyed rows, sparse columns | Nodes and edges with properties |
| Query strength | Joins, aggregates, ad-hoc questions | Fetch or filter documents; limited joins | Get or put by exact key | One partition, sorted inside it | Traversals: friends of friends |
| Transactions | Multi-row ACID is the home ground | Atomic per document; multi-document in some stores, with limits | Atomic per key, usually | Atomic per row or partition, usually | Varies by store |
| Scaling story | Bigger machine, replicas, then sharding (you will learn this in the sharding chapter) | Partition by document key | Partition by key; simplest to spread | Partition by row key; huge writes | Hardest to partition; edges cross machines |
| Schema | Declared; database enforces it | Flexible; app enforces shape | None inside the value | Flexible columns; key is the schema | Flexible properties |
| Common pitfall | One primary taking all writes | Copies drifting; unplanned queries | A query not by key | Hot partition from a bad key | Simple lookups a table does cheaper |

Which one should you pick? Start relational unless a named pattern breaks it: single-key traffic one primary cannot hold, a truly varying shape, or a traversal. "We might scale someday" is not that pattern.

### Scaling, honestly

Both sides scale, differently. Relational reads scale with replicas (you will learn this in the databases-replication chapter); writes scale with a bigger machine, then sharding, which costs cross-shard joins and transactions. Partitioned NoSQL spreads writes from day one, but only along its partition key: other queries scan, scatter to every partition, or need an index you maintain.

The honest sentence: NoSQL trades query freedom for partition-first scaling; SQL keeps freedom and makes you work harder at extreme write volume. Many systems run both: SQL for orders and money, key-value for sessions, graph for the one traversal question.

### Joins, embedding, and duplication

A join assembles current facts at read time, so a renamed user is correct everywhere after one row update. Embedding copies the fact into each document: reads are one fetch, but the copy is a snapshot that ignores later updates unless you rewrite every copy.

Neither is free. A naive app-side join is worst: fetch 100 orders, query the user for each, and 1 query became 101. A SQL join matches inside the database in 1 query; an embedded document answers in 1 read but pays on writes and storage (math in the Example).

One nuance saves embedding: some copies should be snapshots. An order keeps the price and name as at purchase, even after the product changes. That copy is history, not stale data.

### Transactions and consistency

A multi-row transaction commits all changes or none: debit, credit, and a crash between rolls both back. Relational databases give this across tables by default. In most NoSQL stores the strong guarantee is narrower — one document, key, or row — and cross-key atomicity is limited, slower, or absent, so the app repairs partial writes itself (you will learn this in the two-phase-and-saga chapter).

Reads differ too: a single primary shows a writer its own write at once; a replicated store may serve a slightly old copy briefly unless you pay for a stronger read (you will learn this in the consistency chapter). Money pays for the strong guarantee; a like counter usually does not.

### When Postgres JSONB is enough

Postgres stores a JSONB document in a column, indexes inside it, and still joins and transacts with the table. That covers a common middle case: mostly relational data with one flexible part, such as per-category product attributes.

JSONB is enough when the flexible part is read and written with its row, queries start from relational columns, and one primary plus replicas holds the writes. It stops being enough at partition-first, very high write volume. Adding a second database before JSONB fails adds a sync problem you did not have.

### Failure modes and their mitigations

**The unplanned query.** You embedded for the order screen; later support asks "orders from Pune this month", and the store scans or the app joins by hand. Mitigation: list real queries first, including admin and reporting; keep reporting on SQL or a synced copy.

**Copy drift.** A name in 50,000 documents is renamed in some, missed in others; screens disagree. Mitigation: embed only snapshots that may stay old, reference facts that must stay current, and update copies with a tracked background job.

**Partial cross-key write.** Debit succeeds, credit crashes, money vanishes (second program). Mitigation: one transaction for money, or compensation with idempotent retries (idempotency chapter).

**Hot partition.** Today's date or one celebrity id as key sends all load to one partition. Mitigation: a high-cardinality key, or suffix-shard the hot key (schema-design chapter).

**Schema-less garbage.** A field is a string today, a number tomorrow; readers crash on old shapes. Mitigation: validate in the app, version documents, tolerate old versions on read.

**Single-primary saturation.** Writes queue on one primary; latency climbs. Mitigation: remove waste first (indexes, long transactions), replicas for reads, cache hot reads (caching chapter), shard when measurements say so.

## Example

### Estimation: join versus embed

Listing 100 orders with buyer names: a SQL join is 1 query; an embedded document list is 1 read; a naive app-side join is 1 + 100 = 101 queries. The naive version is the only clearly wrong one.

Now the write side. A product name embedded in 50,000 order documents needs 50,000 updates to rename everywhere, versus 1 row update in SQL. Storage also grows: embedding a 20-byte name in 10,000,000 orders adds about 200 MB of copies. Embedding wins when reads are frequent, the copied fact changes rarely, or the copy is meant to be a snapshot. It loses when the fact changes often and must be current everywhere.

Real SQL for the join, and for the JSONB middle path, looks like this. This page does not run a database server, so treat the fence as copy-ready code, not a live result.

```sql illustrative
SELECT o.id, o.amount, u.name
FROM orders o
JOIN users u ON u.id = o.user_id
WHERE o.id = 101;

-- Flexible attributes, still inside a relational row:
SELECT id, attrs ->> 'color' AS color
FROM products
WHERE attrs @> '{"color": "red"}';
```

### Join versus embed in code

This program models both shapes with maps. Guess first: after Asha renames, how many updates does each shape need?

```java JoinVsEmbedDemo.java run
import java.util.List;
import java.util.Map;

// Relational join reads current data; embedding reads a copy.
public class JoinVsEmbedDemo {
    public static void main(String[] args) {
        Map<Integer, String> users = Map.of(1, "Asha", 2, "Ravi");
        // Orders hold only user_id; the name lives once, in users.
        List<int[]> orders = List.of(
            new int[]{101, 1}, new int[]{102, 1},
            new int[]{103, 2}, new int[]{104, 1});
        int lookups = 0;
        for (int[] order : orders) {
            lookups++; // one user lookup per order: the app-side join
            System.out.println("order " + order[0] + " -> " + users.get(order[1]));
        }
        System.out.println("app-side join lookups: " + lookups);
        // Embedded documents copy the name into every order.
        List<String> embedded = List.of("Asha", "Asha", "Ravi", "Asha");
        long copies = embedded.stream().filter("Asha"::equals).count();
        System.out.println("rename in SQL: 1 row update");
        System.out.println("rename embedded: " + copies + " document updates");
    }
}
```

**Expected output**

```output
order 101 -> Asha
order 102 -> Asha
order 103 -> Ravi
order 104 -> Asha
app-side join lookups: 4
rename in SQL: 1 row update
rename embedded: 3 document updates
```

The second program shows why cross-key writes are the hard part. A transfer debits one document, then crashes before the credit. The SQL version rolls the whole transaction back.

```java PartialWriteDemo.java run
// Two-key write without a transaction can lose money mid-way.
public class PartialWriteDemo {
    public static void main(String[] args) {
        int a = 1000, b = 500;
        System.out.println("start: A=" + a + " B=" + b + " total=" + (a + b));
        // Document store: debit and credit are two separate writes.
        a -= 100; // debit committed
        boolean crashed = true; // crash before the credit write
        if (!crashed) {
            b += 100;
        }
        System.out.println("two-key after crash: A=" + a + " B=" + b + " total=" + (a + b));
        // SQL transaction: both changes commit together or not at all.
        a = 1000; b = 500;
        int newA = a - 100, newB = b + 100; // staged, not committed
        if (!crashed) {
            a = newA; b = newB;
        } // crash means rollback: staged values are discarded
        System.out.println("sql txn after crash: A=" + a + " B=" + b + " total=" + (a + b));
    }
}
```

**Expected output**

```output
start: A=1000 B=500 total=1500
two-key after crash: A=900 B=500 total=1400
sql txn after crash: A=1000 B=500 total=1500
```

## Dry run

First program: orders 101, 102, 104 belong to Asha; 103 to Ravi. One lookup per order prints four lines and counts 4 — the small 101-query join. The embedded list copies the name per order; counting "Asha" gives 3, so a rename is 1 row update in SQL, 3 document updates embedded: the 50,000-copy math at small scale.

Second program: A=1000, B=500, total 1500. Two-key commits the debit (A=900), crashes before the credit, B stays 500, total 1400: 100 vanished. The transaction stages both values, commits neither, so 1000 and 500 stand and the total stays 1500.

## Common mistakes

- Saying "NoSQL scales, SQL does not": both scale, along different axes and at different prices.
- Choosing a document store for flexibility, then needing joins and reports it cannot do without scans.
- Embedding a fact that must stay current everywhere, then chasing copy drift after every rename.
- Doing the join in app code one row at a time: 100 orders quietly become 101 queries.
- Assuming flexible schema means no schema: the shape still exists, now enforced by every reader.
- Moving money across keys with two separate writes and no compensation plan for a crash in between.

## Summary

- **Choose by access pattern.** Relational for joins, ad-hoc queries, and multi-row transactions; document, key-value, or wide-column for one known key path; graph for traversals.
- **Scaling is a trade, not a slogan.** NoSQL partitions by key from the start and gives up query freedom; SQL keeps freedom and needs replicas, then sharding, at extreme write volume.
- **Embedding moves cost to writes.** One read instead of a join, but 50,000 copies to rename and about 200 MB of duplicated names at 10,000,000 orders; snapshots like purchase price are the good case.
- **Atomicity has a boundary.** SQL transacts across rows; most NoSQL stores guarantee one document, key, or row, so cross-key writes need compensation design.
- **JSONB is the middle path.** Flexible attributes inside Postgres keep joins and transactions; add a second store only when a measured access pattern demands it.

Next, the indexing chapter shows how one extra structure makes a lookup fast, and what every insert pays for it.

## Practice

1. A screen lists 250 orders with buyer names. How many queries does a naive app-side join run, and how many does a SQL join run?

:::answer
Naive: 1 + 250 = 251 queries. A SQL join matches inside the database: 1 query. Embedded documents also answer in 1 read, paid for with copies.
:::

2. A seller name is embedded in 12,000 product documents and the seller renames. How many updates does each shape need, and when is zero updates acceptable?

:::answer
Embedded: 12,000 updates; relational: 1 row update, joins read the new name. Zero is fine only for a deliberate snapshot, like the name on a past invoice.
:::

3. Your app is relational, but each product category has different attributes. A teammate wants a separate document database for products. What do you propose first, and why?

:::answer
Postgres with a JSONB attributes column, indexed for filters you actually run. Joins and transactions with orders stay, no two-store sync. Move out only if a measured pattern breaks one primary.
:::

4. Which family fits each need: session lookup by token, "friends of friends who liked this", and monthly sales report grouped by city?

:::answer
Session: key-value, one exact-key get. Friends-of-friends: graph traversal. Grouped report: relational filters and aggregates.
:::

## Interview Q&A

:::qa
SQL or NoSQL for a new product: how do you decide?
---
Say: "I list the access patterns first: the queries, the writes, and what must commit together. If I need joins, ad-hoc reporting, or multi-row transactions, I start relational. I pick a NoSQL family when one key path dominates at a volume or shape SQL handles badly."
:::

:::qa
Does NoSQL scale better than SQL?
---
Say: "Not as a slogan. Partitioned NoSQL spreads writes by key from the start but gives up general joins. SQL scales reads with replicas and writes with a bigger primary, then sharding at a real cost. The question is which price my access pattern can pay."
:::

:::qa
When do you embed data in a document instead of referencing it?
---
Say: "I embed when the data is read together, changes rarely, or must stay as a snapshot, like the price on a placed order. I reference when the fact must be current everywhere, because a rename then costs one row update instead of rewriting every copy."
:::

:::qa
What breaks when a write spans two keys in a NoSQL store?
---
Say: "Atomicity usually stops at one document or key, so a crash between debit and credit leaves a partial write. I either keep that data in one transaction, or design compensation with idempotent retries. Money movement is where I pay for the strong guarantee."
:::

:::qa
When is Postgres JSONB enough instead of a document database?
---
Say: "When the data is mostly relational and only one part is flexible, like per-category product attributes. JSONB keeps joins and transactions and can be indexed. I add a second store only when a measured pattern, such as very high partition-first writes, breaks the single primary."
:::

## Problems

Official docs behind this course:

1. [PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html)
2. [PostgreSQL JSONB and GIN indexes](https://www.postgresql.org/docs/current/gin.html)
3. [DynamoDB NoSQL design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-modeling-nosql.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)
6. [Redis sorted sets](https://redis.io/docs/latest/develop/data-types/sorted-sets/)

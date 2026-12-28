---
title: "Schema design"
slug: schema-design
section: system-design
description: "Normalization versus denormalization, access-pattern-first keys, hot partitions, expand-contract migrations, and soft-delete pitfalls, with copy and backfill math."
tags: ["schema","normalization","partition-key","migration"]
code: java
interview:
  prompt: "You are designing tables for posts, authors and a feed that must rename authors and survive a celebrity. In 90 seconds: what keys, copies and migration plan do you choose?"
  junior: "Design clean entities first, partition by date for recent posts, and copy the author name everywhere so reads never join. Rename with one big ALTER later."
  senior: "Start from access patterns, then pick a high-cardinality partition key: at 20,000 writes/s, a date key sends all 20,000 to one partition, twenty times a comfortable 1,000 writes/s, while user_id across 100 partitions gives about 200 each. Copy the author name only as a snapshot that may stay old; if it must stay current, a rename touches up to 2,000,000 post copies instead of 1 row. Migrate by expand-contract with batched backfill, 50,000,000 rows in batches of 10,000 taking about 42 minutes at 2 batches/s, and enforce soft-delete filters in one data-access layer."
---

## Why it matters

A wardrobe arranged by clothing type makes "all my shirts" easy and "tomorrow's outfit" slow; arranged by outfit, the reverse. Neither arrangement is wrong — each answers one question fast and the other slowly. A schema is that arrangement for data: which fact lives where, under which key.

Get it wrong and every request pays: joins on the hot path, one partition taking all writes, renames chasing copies. The interviewer listens for access patterns first, tables second. Where you'll see this in a real job: every table, key, and migration you ship.

## Definition

Schema design is deciding which facts live together, which key finds them, and how the shape may change later without breaking running code. Normalization stores each fact once and joins at read time; denormalization copies facts so a read needs no join. The primary key identifies a row; in a partitioned store the partition key also decides which machine holds it (you will learn this in the sharding chapter).

Tiny example: a post row holding `author_id` is normalized; the same row also copying `author_name` is denormalized. The copy makes the feed read simpler and the rename harder.

### Three shapes, one table

| Row | Normalized | Denormalized | Access-pattern-first (NoSQL) |
| --- | --- | --- | --- |
| Shape | One fact, one table, foreign keys | Copies placed where reads need them | Items shaped around known queries, key first |
| Read cost | Join assembles current facts | One row or document, no join | One partition fetch, by design |
| Write cost | Update one row | Update every copy, or accept drift | Write the item; extra query shapes need extra items |
| Consistency | Current everywhere after one update | Copies can disagree until repaired | Copies across items can disagree |
| When to use | Facts change, questions vary, correctness first | Read-heavy, copied fact changes rarely | Queries known in advance, huge key-based traffic |
| Common pitfall | Joining on every hot read | Rename chasing thousands of copies | A new query the key cannot answer |

Which one should you pick? Normalize by default, denormalize a named hot read with measured cost, and go access-pattern-first only when the store demands it (you will learn this in the sql-vs-nosql chapter). Denormalization is a loan: reads get cheaper, writes pay interest.

### Access patterns before tables

Start from the screens and jobs, not the entities. List each query: what filter, what sort, how often, how fresh. "Posts by author, newest first" wants a key or index starting with author; "post by id" wants the id. A schema that cannot name its top five queries is guessing.

In a relational database an index can be added later for a new query (you will learn this in the indexing chapter), so entity-first design survives. In a partitioned store the key decides where data lives; a query not starting from it scans everything or needs a second copy. There, access-pattern-first is the only way the query runs.

Keep the hot row small, too. A redirect row holding only code and long URL serves every click with one small read; putting a click counter on that row turns each read into a write that locks the row. Counts belong in a separate stream or table that can lag a minute; the redirect cannot.

### Keys: cardinality and hot partitions

A partition key should spread writes across partitions and still serve the query. Two properties matter: cardinality (how many distinct values) and uniformity (how evenly traffic hits them). `user_id` usually has both. Today's date has cardinality one per day: every write lands on one partition while the rest idle — a hot partition. A celebrity id is uniform in the table and hot in traffic, which is the same failure.

Timestamp keys concentrate writes at the newest end in range-partitioned stores. Random keys spread writes but lose range scans. No key is free; you choose which query is fast.

### Schema evolution and migrations

Production schemas change while old and new code run side by side, so a migration must be backward compatible at every step. The safe pattern is expand and contract: add the new column as nullable, deploy code that writes both shapes, backfill old rows in small batches, switch reads to the new shape, and only then drop the old column in a later deploy.

Renaming or dropping a column in one step breaks the old code still running during the deploy. A backfill that updates millions of rows in one transaction locks rows, bloats replication lag, and cannot be paused. Small batches with a pause between them are slower on paper and finish in production.

### Soft delete, honestly

Soft delete marks a row deleted (`deleted_at`) instead of removing it. It buys undo and audit history. It also taxes every query forever: each read must remember the `deleted_at IS NULL` filter, and the one query that forgets leaks deleted data into a screen or search result.

Unique constraints collide: a soft-deleted `a@x.com` blocks re-registering unless the unique index is partial (indexing chapter). Dead rows keep growing storage. And soft delete is not erasure: the data is still there. Use it only for real undo or audit needs; otherwise delete or archive.

### Failure modes and their mitigations

**Hot partition.** A date or celebrity key sends all writes to one partition; it throttles while the cluster idles. Mitigation: high-cardinality key, or suffix the hot key (`celeb:1` to `celeb:8`) and merge on read.

**Denormalized drift.** The author name copied into 30,000 posts is renamed in the user row only; old posts show the old name. Mitigation: copy only facts that may stay stale, or repair copies with a tracked background job.

**Unbounded embedded list.** Comments embedded in a post document grow without limit; the document gets huge and every read drags all comments along. Mitigation: cap the embedded list (latest 20) and store the rest as separate items keyed by post.

**Migration lock.** One giant `ALTER` or backfill transaction blocks writes for minutes. Mitigation: expand-contract, batched backfill, and building indexes concurrently where the database supports it.

**Soft-delete leak.** One query forgets the deleted filter and a deleted user reappears in search. Mitigation: enforce the filter in one data-access layer, test it, and hard-delete or archive on a schedule.

**Key you cannot change.** The partition key chosen at launch cannot serve the new query, and re-keying means copying all data. Mitigation: list future queries honestly at design time and keep a synced copy for the query shapes the key cannot serve.

## Example

### Estimation: copies, partitions, backfill

Copy math: an author name of about 20 bytes copied into 2,000,000 posts adds about 40 MB, and a rename must update every copy that must stay current — up to 2,000,000 writes versus 1 row update normalized. If the name may stay as it was when posted, the copy is a snapshot and the rename cost is zero; say which one you mean.

Partition math: assume one partition comfortably takes about 1,000 writes per second (a stated assumption, not a vendor limit). At 20,000 writes per second keyed by date, one partition receives all 20,000 — twenty times its comfortable rate — while 99 others idle. Keyed by `user_id` across 100 partitions with even traffic, each receives about 200 writes per second.

Backfill math: 50,000,000 rows in batches of 10,000 is 5,000 batches. At 2 batches per second that is 2,500 seconds, about 42 minutes. That number belongs in the migration plan before anyone runs it.

Real SQL for expand-contract and a partial unique index looks like this. This page does not run a database server, so treat the fence as copy-ready code, not a live result.

```sql illustrative
-- Expand: add the new column, nullable, no lock-step rename.
ALTER TABLE users ADD COLUMN display_name TEXT;
-- Backfill in small batches (repeat with the next id range).
UPDATE users SET display_name = name
WHERE id BETWEEN 1 AND 10000 AND display_name IS NULL;
-- Soft delete that still lets the email register again:
CREATE UNIQUE INDEX users_email_active
  ON users (email) WHERE deleted_at IS NULL;
```

### Hot partition in code

This program sends 1,000 writes keyed by date, then 1,000 keyed by user across 10 partitions. Guess the busiest partition in each case.

```java HotPartitionDemo.java run
// Key choice decides whether writes spread or pile up.
public class HotPartitionDemo {
    public static void main(String[] args) {
        int partitions = 10;
        int[] byDate = new int[partitions];
        int[] byUser = new int[partitions];
        for (int i = 0; i < 1000; i++) {
            byDate[0]++; // every write has today's date as key
        }
        for (int userId = 1; userId <= 1000; userId++) {
            byUser[userId % partitions]++; // user ids spread evenly
        }
        int maxDate = 0, maxUser = 0;
        for (int p = 0; p < partitions; p++) {
            maxDate = Math.max(maxDate, byDate[p]);
            maxUser = Math.max(maxUser, byUser[p]);
        }
        System.out.println("key=date: busiest partition=" + maxDate);
        System.out.println("key=user_id: busiest partition=" + maxUser);
    }
}
```

**Expected output**

```output
key=date: busiest partition=1000
key=user_id: busiest partition=100
```

The second program shows soft delete's two taxes: the forgotten filter and the blocked re-register.

```java SoftDeleteDemo.java run
import java.util.ArrayList;
import java.util.List;

// Soft delete: every query must remember the filter.
public class SoftDeleteDemo {
    static class User {
        String email;
        boolean deleted;
        User(String email) { this.email = email; }
    }

    public static void main(String[] args) {
        List<User> users = new ArrayList<>();
        users.add(new User("a@x.com"));
        users.get(0).deleted = true; // soft delete, row stays
        long leaked = users.stream().count(); // filter forgotten
        long visible = users.stream().filter(u -> !u.deleted).count();
        System.out.println("query without filter sees: " + leaked);
        System.out.println("query with filter sees: " + visible);
        boolean emailTaken = users.stream()
            .anyMatch(u -> u.email.equals("a@x.com")); // plain unique index
        System.out.println("re-register a@x.com blocked: " + emailTaken);
        boolean activeTaken = users.stream()
            .anyMatch(u -> u.email.equals("a@x.com") && !u.deleted);
        System.out.println("with partial unique index blocked: " + activeTaken);
    }
}
```

**Expected output**

```output
query without filter sees: 1
query with filter sees: 0
re-register a@x.com blocked: true
with partial unique index blocked: false
```

## Dry run

First program: 1,000 writes keyed by today's date all choose partition 0, so the busiest partition holds 1,000 writes and the other nine hold none. Keyed by user id, ids 1 to 1,000 fall into `id % 10` buckets evenly, 100 writes each, so the busiest partition holds 100. Same writes, same partitions; only the key changed. That is the 20,000-writes-per-second date-key math at small scale.

Second program: one user registers and is soft-deleted, so the row still exists with `deleted` true. A query that forgets the filter counts 1 and leaks the deleted user; the filtered query counts 0. A plain unique check on email still finds the row, so re-registering is blocked (`true`). The partial-index check ignores deleted rows, so re-registering is allowed (`false`).

## Common mistakes

- Designing tables from entities, then discovering the top query cannot use the key.
- Denormalizing for speed without naming who repairs the copies after a rename.
- Choosing date, status, or country as a partition key: low cardinality, one hot partition.
- Embedding an unbounded list, such as all comments, inside one document.
- Renaming or dropping a column in the same deploy that ships code expecting the new shape.
- Soft-deleting everything by habit, then leaking deleted rows through the one unfiltered query.

## Summary

- **Access patterns first.** List the top queries with filter, sort, and frequency; the schema is the arrangement that serves them, and a partitioned key cannot be fixed later cheaply.
- **Normalization is the default.** One fact, one place, joins at read time; denormalize a measured hot read and accept copy repair as the interest.
- **Key choice is load choice.** Date keys put 20,000 writes per second on one partition under the stated 1,000-per-partition assumption; even `user_id` keys spread about 200 to each of 100 partitions.
- **Migrate by expand-contract.** Add nullable, dual-write, backfill in batches (50,000,000 rows at 10,000 per batch and 2 batches per second is about 42 minutes), switch reads, then drop.
- **Soft delete is a tax, not a default.** Every query filters, unique emails collide without a partial index, and the data is not erased; use it only for real undo or audit needs.

Next, the url-shortener chapter puts this schema thinking on one small row: a code, a long URL, and a counter that must not sit on the redirect path.

## Practice

1. A backfill must update 12,000,000 rows in batches of 5,000, running 4 batches per second. How many batches, and how long does it take?

:::answer
12,000,000 / 5,000 = 2,400 batches. At 4 per second that is 600 seconds, exactly 10 minutes. State the batch size and rate before promising the window.
:::

2. Writes arrive at 9,000 per second. Under the chapter's assumption of about 1,000 writes per second per partition, what happens with a date key, and what changes with an even `user_id` key over 30 partitions?

:::answer
A date key sends all 9,000 writes per second to one partition, nine times its comfortable rate, so it throttles. An even `user_id` key over 30 partitions sends about 300 writes per second to each, within the assumed rate.
:::

3. A feed reads the author's current name on every post, and authors rename rarely. A teammate copies the name into every post. What must the design also include?

:::answer
A repair path for renames: a tracked background job that updates the copies, or an explicit decision that old posts keep the old name as a snapshot. Without one of those, copies drift and screens disagree. The copy size and rename write count belong in the estimate.
:::

4. A deleted user cannot re-register with the same email, and a deleted profile appeared in search. Name the two soft-delete taxes and one fix for each.

:::answer
The plain unique index still sees the soft-deleted row; fix it with a partial unique index over active rows only. The search query forgot the `deleted_at IS NULL` filter; fix it by enforcing the filter in one data-access layer and testing it.
:::

## Interview Q&A

:::qa
How do you design a schema for a new feature?
---
Say: "I list the access patterns first: each query's filter, sort, frequency, and freshness. Then I choose tables and keys that serve those queries. In a partitioned store the key decides where data lives, so a query that cannot start from the key is a design error, not a tuning problem."
:::

:::qa
Normalization or denormalization: which and why?
---
Say: "I normalize by default so each fact updates in one place. I denormalize a named hot read when the join cost is measured, the copied fact changes rarely, or the copy is a snapshot. The price is copy repair, and I name who pays it."
:::

:::qa
What makes a bad partition key?
---
Say: "Low cardinality or skewed traffic: date, status, or one celebrity id sends most writes to one partition while others idle. I want many distinct values with even traffic, like user_id. If a hot key is unavoidable, I suffix-shard it and merge on read."
:::

:::qa
How do you change a schema in production safely?
---
Say: "Expand and contract: add the new column nullable, deploy code writing both shapes, backfill in small batches, switch reads, then drop the old column in a later deploy. Old and new code run together, so every step stays backward compatible."
:::

:::qa
When do you soft-delete instead of deleting?
---
Say: "Only when undo or audit is a real requirement. Soft delete taxes every query with a filter, blocks unique values like email unless the index is partial, and does not erase the data. Otherwise I delete, or archive the row elsewhere."
:::

## Problems

Official docs behind this course:

1. [DynamoDB partition key design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)
2. [DynamoDB NoSQL modeling](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-modeling-nosql.html)
3. [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
4. [PostgreSQL partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html)
5. [PostgreSQL indexes introduction](https://www.postgresql.org/docs/current/indexes-intro.html)
6. [DynamoDB partition key sharding](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html)

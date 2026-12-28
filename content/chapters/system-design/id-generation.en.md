---
title: "ID generation"
slug: id-generation
section: system-design
description: "Snowflake IDs (41-bit timestamp, 10-bit worker, 12-bit sequence), UUIDv4 versus UUIDv7, and segment allocation — unique IDs without a central lock."
tags: ["snowflake", "uuid", "ids"]
code: java
interview:
  prompt: "Many services must mint order ids that are unique and roughly time-ordered, without a central counter per id. In 90 seconds: what layout do you use and what breaks it?"
  junior: "I will use random UUIDs for every order because collisions are almost impossible. They are unique across services and need no coordination or central database."
  senior: "Snowflake layout in one 64-bit long: 41 bits of millisecond timestamp, 10 bits of worker, 12 bits of sequence, giving 1,024 workers and 4,096 ids per millisecond per worker for about 69.7 years from a custom epoch. That keeps ids compact and roughly time-ordered for index locality, unlike random UUIDv4, while UUIDv7 is the fallback when a standard format matters. The failure modes are duplicate worker ids and clock rollback, so workers get leased ids and the generator waits or refuses when time moves backwards."
---

## Why it matters

Picture a railway ticket printed with the date first, then the counter number, then a serial number within the minute. Tickets sort by date on their own, and two counters never print the same ticket because their counter numbers differ. That picture is exact for a Snowflake ID.

Without a plan, two writers both hand out ID `1`, or random IDs scatter index writes across disk. Interviewers ask how many machines mint unique, roughly time-ordered IDs without a central counter per ID. Real jobs: order IDs, post IDs, sharded-database primary keys.

## Definition

An **ID generator** issues identifiers unique across machines. A **Snowflake ID** packs a timestamp (high bits), worker ID (middle), and per-millisecond sequence (low bits) into one 64-bit integer. A **UUID** is 128 bits; version 4 is random, version 7 starts with a timestamp.

The golden rule of this chapter: **uniqueness comes from fields that cannot overlap, and time order comes from putting time in the highest bits.**

Tiny example: timestamp 1000 ms, worker 3, sequence 7. Because the fields sit in separate bit ranges, no other worker, millisecond, or sequence value can produce the same integer.

### How it works

### The Snowflake layout, with the math

This chapter uses the classic layout: 1 sign bit (kept 0, so IDs stay positive), 41 bits of millisecond timestamp since a custom epoch, 10 bits of worker ID, and 12 bits of sequence. That is `1 + 41 + 10 + 12 = 64` bits, one `long`.

- **Timestamp:** `2^41` milliseconds is about 69.7 years from the custom epoch (`2^41 / (1000 × 60 × 60 × 24 × 365.25)`). Epoch at launch and the field outlives the product; 1970 wastes decades.
- **Worker:** `2^10 = 1024` workers, each generator owning a distinct ID — via coordinator/lease (`leader-election`, next, covers leases) or deployment config. Two generators sharing a worker ID, millisecond, and sequence produce duplicates: the classic Snowflake accident.
- **Sequence:** `2^12 = 4096` IDs per millisecond per worker, about 4.1 million per second. Across 1024 workers the format ceiling is `1024 × 4096 ≈ 4.19 million` IDs per millisecond — not a throughput promise. A 4097th ID in one millisecond waits for the next; sequence must never overflow into worker bits.

Time in the high bits makes a later millisecond's IDs sort after every earlier one — roughly time-ordered keys, append-mostly inserts. Roughly, not strictly: a later real-time ID from a slow-clock worker can sort before an earlier fast-clock one. Per-worker monotonicity, approximate global order, no total order.

### The clock is the weak point

The timestamp is a wall clock, and wall clocks jump — NTP corrections can move them backwards. If the clock goes back to a millisecond the worker already used, the sequence can repeat and IDs collide. Production generators handle it explicitly: for a small backward jump, wait until the clock catches up to the last timestamp used; for a large jump, refuse to generate and alert, because something is wrong with the machine. Silently generating anyway is how duplicates happen.

Clock skew between workers also leaks into ordering, as noted above, and IDs leak information: anyone can read the creation millisecond and worker out of a Snowflake ID, and sequence gaps hint at volume. An ID is not a secret and not an authorization check.

### UUIDv4 versus UUIDv7

**UUIDv4** is 122 random bits (the other 6 bits are fixed version and variant markers) in 16 bytes, usually written as 36 characters with hyphens. No coordination at all, and collisions are negligible: with a billion IDs, the birthday-bound collision chance is about `10^18 / (2 × 2^122) ≈ 10^-19`. The cost is index locality: random keys insert at random positions in a B-tree (the `indexing` chapter), so once the index outgrows memory, inserts touch random pages and split them often. On a small table that fits in cache, this barely matters; on a huge one, it does.

**UUIDv7** (RFC 9562) puts a 48-bit Unix millisecond timestamp first, then 74 random bits. New IDs sort after old ones at millisecond granularity, so inserts go to the right edge again — but still 16 bytes against Snowflake's 8, and order within one millisecond is random unless a counter fills some random bits. In exchange, no worker IDs to coordinate. At 100 million rows the raw size difference alone is `100,000,000 × 8 = 800 MB`, before index overhead.

### Database auto-increment and segment allocation

A single database sequence or `AUTO_INCREMENT` column is simple, compact, and perfectly ordered — and it makes one database the bottleneck and single point of failure for ID generation, and two shards each start at 1. (A database sequence is usually fast; the problem is centralization and sharding, not raw speed.)

**Segment allocation** splits the difference: a server takes a block of, say, 1000 IDs from the database at once and hands them out locally. Database hits drop by the block size — 2,000,000 IDs a day is 2,000 allocations. The costs: a crash skips the unused remainder forever, so gaps are normal, and ordering is rough, since A may issue from block 1–1000 while B issues from 1001–2000. Disjoint blocks guarantee uniqueness, not order or gaplessness.

| Question | Auto-increment | Segment allocation | UUIDv4 | UUIDv7 | Snowflake |
| --- | --- | --- | --- | --- | --- |
| Size | 8 bytes | 8 bytes | 16 bytes | 16 bytes | 8 bytes |
| Order | Exact, one counter | Rough, gaps on crash | None | By millisecond | By millisecond, per worker exact |
| Coordination | Every ID hits one DB | One DB hit per block | None | None | Worker ID assigned once |
| Index locality | Append at right edge | Mostly append | Random inserts | Append-mostly | Append-mostly |
| Main pitfall | Shards collide; DB is a bottleneck | Gaps; block held by dead server | Random page splits at scale | 16 bytes; time leaks | Duplicate worker ID; clock jumps back |

Which to pick? One database: auto-increment. Many writers, no coordinator wanted: UUIDv7. Compact 64-bit keys at high rate, and you can run worker-ID assignment: Snowflake. Existing numeric IDs with a database you still trust: segments.

### Failure modes

- **Duplicate worker ID.** Two generators with worker 3 mint identical IDs in the same millisecond. Mitigation: assign worker IDs through a lease or coordinator, and never reuse one while the old holder might still be alive.
- **Clock moves backwards.** NTP correction replays a used millisecond. Mitigation: wait out small jumps, refuse and alert on large ones; never generate with a timestamp below the last one used.
- **Sequence overflow.** More than 4096 IDs in one millisecond on one worker. Mitigation: wait for the next millisecond; overflowing into the worker bits corrupts uniqueness.
- **Timestamp field exhaustion.** 41 bits from the custom epoch ends after about 69.7 years. Mitigation: choose the epoch deliberately and know the end date; it is a calendar problem, not a surprise.
- **Hot right edge.** Perfectly sequential keys concentrate inserts on the last index page, which can contend under heavy write load. Time-ordered-but-spread keys (UUIDv7's random tail, Snowflake's worker bits) soften this.
- **IDs treated as secrets.** Snowflake and UUIDv7 reveal creation time; sequential IDs reveal volume and invite guessing. Authorization must check ownership, never "the ID looks unguessable".

## Example

First, compose and decompose a Snowflake ID with fixed inputs: timestamp 86,400,000 ms (one day after epoch), worker 3, sequence 7, then 8, then next millisecond. Guess the largest first.

```java SnowflakeId.java run
public class SnowflakeId {
    // Layout: 41-bit timestamp | 10-bit worker | 12-bit sequence.
    static long compose(long timestampMs, long workerId, long sequence) {
        return (timestampMs << 22) | (workerId << 12) | sequence;
    }

    public static void main(String[] args) {
        long ts = 86_400_000L; // one day after the custom epoch
        long id7 = compose(ts, 3, 7);
        long id8 = compose(ts, 3, 8);
        long nextMs = compose(ts + 1, 3, 0);
        System.out.println("seq 7 id=" + id7);
        System.out.println("seq 8 id=" + id8);
        System.out.println("next ms seq 0 id=" + nextMs);
        System.out.println("decoded ts=" + (id7 >> 22)
                + " worker=" + ((id7 >> 12) & 0x3FF)
                + " seq=" + (id7 & 0xFFF));
        System.out.println("next ms is larger: " + (nextMs > id8));
    }
}
```

**Expected output**

```output
seq 7 id=362387865612295
seq 8 id=362387865612296
next ms seq 0 id=362387869806592
decoded ts=86400000 worker=3 seq=7
next ms is larger: true
```

Line by line: `timestampMs << 22` shifts time above the 10 worker bits and 12 sequence bits (`10 + 12 = 22`); `workerId << 12` puts the worker above the sequence. The fields never overlap, so OR-ing them is exact. Decoding reverses the shifts and masks with `0x3FF` (10 bits) and `0xFFF` (12 bits). (Outputs here are hand-traced from the shifts; the arithmetic is shown in the dry run.)

Second, segment allocation: two servers take blocks of 1000, one crashes, and its unused IDs become a gap.

```java SegmentAllocator.java run
public class SegmentAllocator {
    static long nextBlockStart = 1; // in production this row lives in the database

    static long[] takeBlock(int size) {
        long start = nextBlockStart;
        nextBlockStart += size;
        return new long[]{start, start + size - 1};
    }

    public static void main(String[] args) {
        long[] blockA = takeBlock(1000);
        long[] blockB = takeBlock(1000);
        System.out.println("A block " + blockA[0] + "-" + blockA[1]);
        System.out.println("B block " + blockB[0] + "-" + blockB[1]);
        System.out.println("A issues " + blockA[0] + ", " + (blockA[0] + 1)
                + ", " + (blockA[0] + 2));
        System.out.println("B issues " + blockB[0]);
        long usedByA = 3;
        System.out.println("A crashes; unused IDs skipped: " + (1000 - usedByA));
        long[] blockA2 = takeBlock(1000);
        System.out.println("A restarts with block " + blockA2[0] + "-" + blockA2[1]);
    }
}
```

**Expected output**

```output
A block 1-1000
B block 1001-2000
A issues 1, 2, 3
B issues 1001
A crashes; unused IDs skipped: 997
A restarts with block 2001-3000
```

## Dry run

In `SnowflakeId`, `86,400,000 << 22` is `86,400,000 × 4,194,304 = 362,387,865,600,000`. Worker 3 adds `3 << 12 = 12,288` and sequence 7 adds 7, giving `362,387,865,612,295`. Sequence 8 is one more. The next millisecond adds a full `2^22 = 4,194,304` at the timestamp position, so its sequence-0 ID, `362,387,869,806,592`, beats every ID from the previous millisecond — time in the high bits doing exactly its job. Decoding shifts right and masks, recovering 86400000, 3, and 7.

In `SegmentAllocator`, blocks are disjoint: 1–1000, 1001–2000, then 2001–3000 after the crash. A used 3 IDs, so `1000 - 3 = 997` are skipped forever. Uniqueness held; gaplessness did not — that trade is the whole design.

## Common mistakes

- **Sharing a worker ID.** The fastest route to duplicate Snowflake IDs. Assign worker IDs by lease or config, and retire them carefully.
- **Ignoring backward clock jumps.** "NTP will handle it" is how duplicates are born. Wait or refuse; never reuse a timestamp.
- **Letting the sequence overflow.** 4097 IDs in a millisecond must wait, not spill into the worker bits.
- **UUIDv4 primary keys on a huge table, unexamined.** Random inserts split pages across the whole index once it outgrows memory. UUIDv7 keeps the format and fixes locality.
- **Expecting gapless segment IDs.** Crashes skip the rest of a block by design. If gaps are unacceptable, this is the wrong scheme.
- **Sorting Snowflake IDs and claiming exact global order.** Worker clocks skew; order is approximate across workers, exact within one.

## Summary

- Snowflake packs 41-bit millisecond timestamp, 10-bit worker, and 12-bit sequence into 64 bits: about 69.7 years of range, 1024 workers, 4096 IDs per millisecond per worker.
- Uniqueness comes from non-overlapping fields; time in the high bits makes later milliseconds sort larger, giving append-mostly index inserts and approximate global order.
- The weak points are operational: duplicate worker IDs and backward clock jumps cause collisions, so assign workers by lease and wait-or-refuse on clock jumps.
- UUIDv4 needs no coordination and collisions are negligible, but random keys scatter B-tree inserts; UUIDv7 restores time order at the same 16-byte size, against Snowflake's 8.
- Auto-increment centralizes on one database; segment allocation amortizes that with blocks, trading gaps and rough ordering for far fewer database hits.

Next, the `leader-election` chapter answers the question this one postponed: how does exactly one node hold a lease — for a worker ID, or for leadership itself?

## Practice

1. Using the layout in this chapter, compute the ID for timestamp 2,000,000 ms, worker 5, sequence 9. Show the three parts.

:::answer
Timestamp part: `2,000,000 << 22 = 2,000,000 × 4,194,304 = 8,388,608,000,000`. Worker part: `5 << 12 = 20,480`. Sequence: 9. The fields do not overlap, so the ID is `8,388,608,000,000 + 20,480 + 9 = 8,388,608,020,489`.
:::

2. A variant layout uses 39 timestamp bits, 12 worker bits, and 12 sequence bits (plus the sign bit). How many workers, how many IDs per millisecond per worker, and roughly how many years of timestamp range?

:::answer
Workers: `2^12 = 4096`. Sequence: `2^12 = 4096` IDs per millisecond per worker, unchanged. Timestamp: `2^39` milliseconds is about `69.7 / 4 ≈ 17.4` years, since 2 fewer bits quarter the range. More workers, much shorter life — that is the trade the bit budget forces.
:::

3. A service mints 5,000,000 IDs a day using segment allocation with block size 500. Roughly how many database allocations a day, and what happens to IDs when a server crashes mid-block?

:::answer
About `5,000,000 / 500 = 10,000` allocations a day, instead of 5,000,000 individual counter hits. On a crash, the unused remainder of that server's block is skipped forever, leaving a gap; uniqueness is unaffected because blocks never overlap.
:::

4. A worker's clock jumps backwards by 3 seconds while it is minting Snowflake IDs. A teammate says: "Just keep generating; the sequence will sort it out." Why is that wrong, and what should the generator do?

:::answer
The worker would revisit milliseconds it already used, and with the same worker ID and repeating sequence values it can mint IDs it already issued — duplicates. The generator should wait until the clock passes the last timestamp it used, and for a jump as large as 3 seconds, refuse and alert rather than silently wait or generate.
:::

## Interview Q&A

:::qa
How does a Snowflake ID work?
---
Say: "It packs a 41-bit millisecond timestamp, a 10-bit worker ID, and a 12-bit per-millisecond sequence into one 64-bit integer. That gives about 69.7 years from a custom epoch, 1024 workers, and 4096 IDs per millisecond per worker. Time in the high bits makes IDs sort roughly by creation time, so index inserts stay at the right edge."
:::

:::qa
What breaks Snowflake IDs in production?
---
Say: "Two generators sharing a worker ID, and clocks jumping backwards, both produce duplicates. I assign worker IDs through a lease or coordinator and never reuse one while the old holder may live. On a backward clock jump the generator waits for small jumps and refuses with an alert for large ones, instead of reusing a timestamp."
:::

:::qa
UUIDv4 or UUIDv7 for a primary key?
---
Say: "Both are 16 bytes and need no coordination, and v4 collisions are negligible. But v4 is random, so inserts scatter across the B-tree and split pages once the index outgrows memory. V7 puts a 48-bit millisecond timestamp first, so inserts are append-mostly again; I pick v7 unless creation time must not leak from the ID."
:::

:::qa
When is segment allocation the right answer?
---
Say: "When IDs must stay numeric and a database counter exists but hitting it per ID is too much: servers take blocks of, say, 1000 IDs and issue locally, cutting database hits by the block size. The price is gaps when a server crashes mid-block and only rough ordering across servers. If gaps are unacceptable, it is the wrong scheme."
:::

:::qa
Do Snowflake IDs give you exact time order?
---
Say: "Within one worker, yes — IDs increase monotonically if clock jumps are handled. Across workers, only approximately, because their clocks skew, so a later real-time ID from a slow-clock worker can sort earlier. If I need an exact global order, that is a consensus or single-counter problem, not an ID-format problem."
:::

## Problems

Official docs behind this chapter:

1. [RFC 9562: Universally Unique IDentifiers (UUIDs)](https://www.rfc-editor.org/rfc/rfc9562.html)
2. [PostgreSQL: UUID type](https://www.postgresql.org/docs/current/datatype-uuid.html)
3. [PostgreSQL: sequence manipulation functions](https://www.postgresql.org/docs/current/functions-sequence.html)
4. [PostgreSQL B-tree indexes](https://www.postgresql.org/docs/current/btree.html)
5. [DynamoDB partition key design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)
6. [MDN crypto.randomUUID()](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID)

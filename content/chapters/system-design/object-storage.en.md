---
title: "Object and blob storage"
slug: object-storage
section: system-design
description: "Erasure coding versus replication overhead, eleven-nines durability honesty, consistency, multipart upload, presigned URLs, and lifecycle tiering."
tags: ["object", "blob", "presign"]
code: java
interview:
  prompt: "Users upload large files, downloads are global, and an accidental delete just happened. In 90 seconds: replication or erasure coding, how do uploads work, and what actually prevents loss?"
  junior: "Store three copies of everything and give users a presigned URL. Eleven-nines durability means objects cannot be lost, including by delete."
  senior: "For large cold objects use erasure coding 10+4: 1.4 PB stored per 1 PB logical versus 3 PB for 3x replication, tolerating 4 shard losses, at the cost of reading 10 shards to rebuild; keep replication for small hot objects. Upload by multipart through short-lived presigned URLs scoped to one key and action, abort incomplete uploads by lifecycle rule, and use versioning or object lock because durability math does not cover accidental deletes. A 90% CDN hit ratio cuts 25 TB of downloads to 2.5 TB from origin."
---

## Why it matters

Think of a godown locker with a label on the door. You put a whole sealed box in, or take the whole box out; you never open it inside to change one item. Object storage is that locker: the label is the key, the box is the blob, and replacing means putting a new box under the same label.

That simple model is why object storage holds photos, videos, backups, and receipts so cheaply at huge scale. The interviewer wants the durability math, the consistency truth, and how uploads work without exposing account keys. Where you'll see this in a real job: user uploads, media libraries, backups, and data lakes.

## Definition

An object is raw bytes (the blob) plus metadata: key, size, content-type, and an ETag fingerprint that changes when the object is replaced. There is no in-place edit of middle bytes; a new PUT on the same key replaces the whole object, and old versions survive only if versioning is on. A presigned URL is a signed, short-lived permission for one key and one action, so a browser can upload directly without holding the account key.

Tiny example: a 25,000,000-byte file with 8,000,000-byte multipart parts needs 4 parts. A presigned URL issued at second 100 with a 60-second TTL expires at 160, so at second 150 it still has 10 seconds left.

### Requirements first

Functional: put, get, and delete whole objects by key; upload large files in resumable parts; grant temporary upload or download permission; move old objects to cheaper tiers automatically.

Non-functional: objects must survive disk and machine failures (durability), the store should answer almost always (availability), and cost per GB should fall as data ages. Querying by attributes ("all receipts over 500") is not its job; that belongs in a database that stores keys.

### How it works

Durability comes from redundancy spread across machines, usually across availability zones. Replication keeps whole copies: 3 copies cost 3x storage and tolerate losing 2. Erasure coding splits an object into data shards plus parity shards; a 10+4 scheme stores 14 shards, costs 1.4x, and can rebuild from any 10, so it tolerates any 4 shard losses. The trade is rebuild work: recreating one lost shard means reading 10 shards and computing, while a replica rebuild is a plain copy. Erasure coding suits large, cold objects; replication suits small or hot ones where rebuild speed and read latency matter. Small objects also pay per-object metadata overhead, so packing tiny files together can beat storing each alone.

Eleven nines (99.999999999% annual durability) is a model, not a measurement. It says the chance of losing one object in a year is about 1 in 100 billion, assuming failures are independent, repair is fast, and shards sit in separate failure domains. With 100 billion objects stored, that model still expects about one object lost per year. Correlated failures (a software bug, a bad delete script, a whole region event) break the independence assumption, which is why versioning, object lock, and cross-region copies exist. Durability is also not availability: 99.99% availability still allows about 52.6 minutes of downtime a year, during which objects exist but cannot be reached.

Consistency needs honesty because it changed over time. Older object stores were often eventually consistent: a read right after a write could return the old version. Major stores today, S3 included, offer strong read-after-write consistency for puts and deletes. Do not memorise one slogan; check the store you use, and use ETag conditions (If-Match) or versioned keys when two writers might overwrite each other, so a lost update fails loudly instead of silently.

Multipart upload splits a large file into parts uploaded in parallel, each retried alone on failure, then completed with one call that assembles the object. Parts that were uploaded but never completed still occupy storage and can be billed, so a lifecycle rule should abort incomplete uploads after some days. Presigned URLs scope permission tightly: one key, one action, short expiry. A leaked presigned URL works for anyone until it expires, so keep TTLs short and scope narrow.

Lifecycle tiering moves objects by age or access: hot tier for frequent reads, infrequent-access tier for rare reads, archive tier for almost never. Archive is cheapest per GB but retrieval can take minutes to hours and may cost per request, and some tiers charge a minimum storage duration. Moving millions of tiny objects can cost more in transition requests than it saves; tiering is a math decision, not a reflex. A CDN in front caches hot objects at the edge; use versioned or content-hashed keys so an updated object never serves stale from cache.

### Trade-offs

| Choice | Gain | Cost | Pick when |
| --- | --- | --- | --- |
| 3x replication | Fast simple rebuild, low read latency | 3x storage | Small, hot objects |
| Erasure coding 10+4 | 1.4x storage, tolerates 4 losses | Rebuild reads 10 shards, more CPU | Large, cold objects |
| Versioning on | Deletes and overwrites are recoverable | Old versions keep costing storage | User data, backups |
| Archive tier | Cheapest per GB | Slow, paid retrieval; minimum duration | Rarely read, keep-for-years data |
| Same-key overwrite | Simple URLs | CDN may serve stale; lost updates | Rarely; prefer versioned keys |

Which one should you pick? Default to erasure-coded storage with versioning for user data, presigned multipart for uploads, and lifecycle rules only after checking retrieval patterns.

### Failure modes and mitigations

Accidental or malicious delete is the most common real data loss, and durability math does not cover it. Mitigation: versioning, object lock or retention for backups, and delete permissions kept separate from write permissions.

Incomplete multipart uploads silently accumulate billed parts. Mitigation: lifecycle abort rule after a few days, plus alerts on incomplete upload count.

A leaked presigned URL grants its one action to anyone until expiry. Mitigation: short TTL, single key and action, and never presign a whole prefix when one object is enough.

Rebuild during erasure coding is a vulnerable window: more shards failing before repair finishes can lose data, especially if failures correlate. Mitigation: spread shards across zones, repair fast, and keep enough parity for the failure you actually fear.

Overwriting the same key while a CDN caches it serves stale content. Mitigation: versioned or content-hashed keys, or explicit invalidation on update.

Lifecycle rules that are too aggressive archive data people still need, and retrieval fees erase the saving. Mitigation: measure access first, and count transition and retrieval costs, not only per-GB price.

## Example

### Estimation: overhead, durability, egress

For 1 PB of logical data, 3x replication stores 3 PB. Erasure coding 10+4 stores 1.4 PB, saving 1.6 PB, and tolerates 4 shard losses instead of 2 copy losses. A 6+3 scheme stores 1.5 PB and tolerates 3 losses. More parity lowers overhead per tolerated loss but raises rebuild reads.

Durability arithmetic: eleven nines means a yearly loss probability near 10^-11 per object. Storing 10 billion objects gives an expected 10,000,000,000 × 10^-11 = 0.1 objects lost per year under the model. That is an expectation under independence assumptions, not a promise that nothing is ever lost.

Egress: 1 million downloads of a 25 MB object move 25 TB. With a CDN hit ratio of 90%, origin serves 10%, which is 2.5 TB. Multipart sizing: (25,000,000 + 8,000,000 − 1) / 8,000,000 = 4 parts, three of 8 MB and one of 1 MB.

### Erasure coding overhead in code

Guess first: which scheme stores least for 1,000 TB, and how many losses does it tolerate?

```java ErasureDemo.java run
// Storage overhead: replication versus erasure coding.
public class ErasureDemo {
    public static void main(String[] args) {
        double logicalTb = 1000;
        String[] names = {"replication 3x", "erasure 6+3", "erasure 10+4", "erasure 16+4"};
        double[] overhead = {3.0, 9.0 / 6, 14.0 / 10, 20.0 / 16};
        int[] tolerates = {2, 3, 4, 4};
        for (int i = 0; i < names.length; i++) {
            System.out.printf("%s: %.2fx overhead, %.0f TB stored, tolerates %d losses%n",
                    names[i], overhead[i], logicalTb * overhead[i], tolerates[i]);
        }
    }
}
```

**Expected output**

```output
replication 3x: 3.00x overhead, 3000 TB stored, tolerates 2 losses
erasure 6+3: 1.50x overhead, 1500 TB stored, tolerates 3 losses
erasure 10+4: 1.40x overhead, 1400 TB stored, tolerates 4 losses
erasure 16+4: 1.25x overhead, 1250 TB stored, tolerates 4 losses
```

### Multipart and presign timing in code

The second program splits the 25 MB file and checks the presigned URL clock.

```java MultipartPresignDemo.java run
// Multipart part sizes and presigned URL expiry.
public class MultipartPresignDemo {
    public static void main(String[] args) {
        long size = 25_000_000;
        long part = 8_000_000;
        long parts = (size + part - 1) / part;
        System.out.println("parts: " + parts);
        for (int i = 0; i < parts; i++) {
            long partSize = Math.min(part, size - i * part);
            System.out.println("part " + (i + 1) + " size " + partSize);
        }
        int issued = 100;
        int ttl = 60;
        for (int now : new int[]{150, 161}) {
            int left = issued + ttl - now;
            System.out.println("at " + now + "s: " + left + "s left, "
                    + (left > 0 ? "accepted" : "rejected"));
        }
    }
}
```

**Expected output**

```output
parts: 4
part 1 size 8000000
part 2 size 8000000
part 3 size 8000000
part 4 size 1000000
at 150s: 10s left, accepted
at 161s: -1s left, rejected
```

## Dry run

In ErasureDemo, overhead is total shards divided by data shards: 9/6 = 1.50 for 6+3, 14/10 = 1.40 for 10+4, and 20/16 = 1.25 for 16+4, against 3.00 for three copies. Multiplied by 1,000 TB logical, stored sizes are 3,000, 1,500, 1,400, and 1,250 TB. Tolerated losses equal parity count for erasure coding (3, 4, 4) and copies minus one for replication (2). Wider stripes store less but read more shards to rebuild.

In MultipartPresignDemo, the ceiling formula gives 4 parts: three full 8,000,000-byte parts and a final 1,000,000-byte part. The presigned URL expires at 100 + 60 = 160, so at second 150 there are 10 seconds left and the upload is accepted; at second 161 the remaining time is −1 and it is rejected.

## Common mistakes

- Trying to edit middle bytes in place; a PUT replaces the whole object.
- Quoting eleven nines as a guarantee, ignoring correlated failures and accidental deletes.
- Assuming every object store is eventually consistent, or assuming strong consistency without checking.
- Forgetting to abort incomplete multipart uploads, then paying for orphan parts.
- Long-lived, wide-scope presigned URLs, or shipping the account key to the browser.
- Archiving by age alone, then paying retrieval fees for data people still read.

## Summary

- **Whole objects by key.** Bytes plus metadata, replaced as a unit; searchable attributes belong in a database, not the store.
- **Erasure coding saves storage.** 10+4 costs 1.4x and tolerates 4 losses, versus 3x replication tolerating 2, at the price of heavier rebuilds.
- **Eleven nines is a model.** It assumes independent failures and fast repair; versioning and object lock cover the deletes it ignores.
- **Check consistency, do not slogan it.** Major stores now offer strong read-after-write, but ETag conditions still guard against lost updates.
- **Uploads go direct.** Multipart parts plus short presigned URLs keep bytes off app servers; abort incomplete uploads and tier by measured access.

Next, the sql-vs-nosql chapter decides where the searchable metadata for these objects should live.

## Practice

1. An 8+2 erasure scheme protects 2 PB of logical data. How much is stored, and how does 3x replication compare?

:::answer
Overhead is 10/8 = 1.25x, so stored data is 2 × 1.25 = 2.5 PB, tolerating 2 shard losses. Replication stores 2 × 3 = 6 PB and also tolerates 2 copy losses, so erasure coding saves 3.5 PB here.
:::

2. A 40,000,000-byte file uploads in 6,000,000-byte parts. How many parts, and what size is the last?

:::answer
Ceiling of 40,000,000 / 6,000,000 is 7 parts. Six full parts hold 36,000,000 bytes, so the seventh part holds the remaining 4,000,000 bytes.
:::

3. A store holds 10 billion objects at eleven-nines durability. What does the model expect per year, and what does it not cover?

:::answer
Expected loss is 10,000,000,000 × 10^-11 = 0.1 objects per year, under independent-failure and fast-repair assumptions. It does not cover accidental deletes, bugs, or correlated failures, which need versioning and object lock.
:::

4. A presigned URL is issued at second 200 with a 90-second TTL. What happens at second 260?

:::answer
It expires at 200 + 90 = 290. At second 260, 30 seconds remain, so the request is still accepted; after 290 it is rejected.
:::

## Interview Q&A

:::qa
Erasure coding or replication: which do you pick?
---
Say: "Replication is simple and rebuilds by copying, but 3 copies cost 3x storage. Erasure coding like 10+4 costs 1.4x and tolerates 4 losses, but rebuild reads 10 shards. I use erasure coding for large cold objects and replication for small hot ones."
:::

:::qa
What does eleven-nines durability really mean?
---
Say: "It is a model saying one object has about a 1 in 100 billion chance of loss per year, assuming independent failures and fast repair. It does not cover accidental deletes or correlated failures. That is why versioning and object lock still matter."
:::

:::qa
Are object stores eventually consistent?
---
Say: "Older stores often were, so reads could return stale versions. Major stores today, including S3, offer strong read-after-write for puts and deletes. I check the actual store instead of repeating a slogan, and use ETag conditions against lost updates."
:::

:::qa
Why multipart upload for large files?
---
Say: "Parts upload in parallel and retry alone, so a network drop near the end does not restart the whole file. A 25 MB file in 8 MB parts is 4 parts, and only the failed part repeats. I also abort incomplete uploads so orphan parts do not bill forever."
:::

:::qa
How do presigned URLs help security and scale?
---
Say: "The browser gets a signed permission for one key, one action, and a short expiry, never the account key. Bytes flow directly to the store, so app servers do not proxy them. A leaked URL still works until expiry, so TTLs stay short."
:::

:::qa
How do lifecycle tiers save money without hurting users?
---
Say: "Rules move objects from hot to infrequent to archive tiers as access falls, and archive is cheapest per GB. But retrieval there is slow and paid, with minimum durations. I measure access first and count transition and retrieval costs, not only storage price."
:::

## Problems

Official docs behind this chapter:

1. [Amazon S3 presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)
2. [Amazon S3 multipart upload](https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html)
3. [Amazon S3 lifecycle management](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html)
4. [Amazon S3 consistency](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html)
5. [HTTP ETag header (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html#name-etag)
6. [PostgreSQL indexes](https://www.postgresql.org/docs/current/indexes-intro.html)

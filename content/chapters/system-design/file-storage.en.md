---
title: "File storage"
slug: file-storage
section: system-design
description: "Chunking, content-hash dedup, delta sync, resumable upload, metadata versus blob store, and conflict handling, with a 10 MB file in 4 MB chunks."
tags: ["chunks", "blob", "delta"]
code: java
interview:
  prompt: "Design file sync for 10 MB files edited on flaky connections. In 90 seconds: how do chunking, dedup, and resumable upload fit together, and what decides conflicts?"
  junior: "I will upload the whole file to object storage and keep its name and size in the database. If the upload fails the user retries, and the newest timestamp wins on conflict."
  senior: "Split into 4 MB content-hashed chunks in blob storage with a small metadata manifest of ordered hashes, so a 10 MB file is 3 chunks and one changed chunk re-uploads 4 MB instead of 10, a 60% saving. Identical chunks dedup by hash with reference counts, uploads resume per chunk, and metadata publishes only after blobs land so readers never point at missing bytes. Conflicts use server versions and base-version checks, never client clocks, with conflict copies for binary files; per-user encryption is traded against dedup."
---

## Why it matters

Think of a file as numbered pages in a godown, with one index card in the office. The card holds name, owner, and page list; pages hold content. Edit one page, replace only that page, then update the card. A cloud drive works the same way.

Re-uploading a whole file after a tiny edit makes sync feel broken, and storing bytes inside the database makes backups and replication crawl. The interviewer wants chunking, delta sync, and safe ordering between the card and the pages. Where you'll see this in a real job: drive apps, document sync, backup tools, and attachment storage.

## Definition

File storage splits each file into chunks (here 4 MB each), stores chunk bytes in blob/object storage, and stores a small metadata row in a database: owner, name, version, and the ordered list of chunk hashes. Delta sync compares local chunk hashes with the server's list and uploads only chunks that differ. Deduplication means identical chunks, identified by content hash, are stored once and shared.

Tiny example: a 10 MB file with 4 MB chunks needs 3 chunks of 4, 4, and 2 MB. If only the middle chunk changes, delta sync uploads 4 MB, not 10 MB.

### Requirements first

Functional: upload, download, rename, delete, share, and sync the same file across devices, including edits made offline. Version history is common: yesterday's version should still open.

Non-functional: uploads must resume after a network drop instead of restarting, a small edit must not re-send the file, and two devices editing at once must not silently lose one edit. Reads and writes of metadata are small and frequent; chunk bytes are large and immutable once written.

### How it works

Chunking first. Fixed-size chunking cuts every 4 MB, which is simple, but inserting one byte at the start shifts every later boundary, so nearly every chunk hash changes and delta sync re-uploads almost everything. Content-defined chunking picks boundaries by a rolling hash of the content itself, so after an insertion the boundaries resync and most chunks stay identical. It costs more CPU and variable chunk sizes; many sync systems accept that trade.

Each chunk is named by its content hash (for example SHA-256). That gives dedup: identical chunks point at one stored blob, tracked by a reference count. The catch: dedup across users can leak that a chunk exists, and per-user encryption kills dedup, since identical plaintext encrypts differently.

Upload is resumable because it is chunk by chunk. The client asks the server which hashes it already has, uploads only the missing chunks through short-lived presigned URLs straight to blob storage, and can resume later by asking again. Chunk uploads are naturally idempotent: putting the same hash twice stores the same bytes.

Ordering is the safety rule: upload blobs first, then commit metadata. Metadata commit uses optimistic locking on version: update only if the version is still the base version the client started from. If another device committed first, the update matches zero rows and the client gets a conflict. The safe default is to keep both: server version stays, local edit becomes a conflict copy with a clear name. Last-write-wins is simpler but silently destroys an edit, so use it only where losing data is acceptable. Real-time collaborative documents need operational transform or CRDTs instead; binary files usually take the conflict-copy route.

Downloads stream chunk by chunk, so a 5 GB file never sits in RAM. Renaming touches only metadata. Deleting decrements reference counts; a blob is removed only at zero, by a background collector after a grace period, which also cleans orphan blobs.

### Trade-offs

| Choice | Gain | Cost | Pick when |
| --- | --- | --- | --- |
| Small chunks (64 KB) | Tiny edits re-send little | Many requests and metadata rows | Text-heavy, edit-heavy sync |
| Large chunks (16 MB) | Few requests, small manifest | Small edit re-sends a lot | Mostly whole-file uploads |
| Content-defined chunking | Insertions do not shift everything | CPU cost, variable sizes | Delta sync quality matters |
| Global dedup | Maximum storage saving | Existence probing, no per-user encryption | Public or shared content |
| Conflict copy | No edit is ever lost | User must merge manually | Binary files, offline edits |

Which one should you pick? Start with 4 MB chunks, hash-based delta sync, and conflict copies; move to content-defined chunking when insertion-heavy edits show up in upload stats.

### Failure modes and mitigations

Metadata published before the blob upload finishes leaves readers pointing at missing bytes: a corrupt file. Mitigation is the ordering rule above; the reverse failure only leaves an orphan blob for garbage collection.

A reference-count race can delete a shared chunk while another file still points at it. Mitigation: decrement counts inside the metadata transaction, and let the collector delete only after a grace period with a recheck.

A client clock being wrong must not decide conflicts. Mitigation: server-assigned versions and base-version checks, never client timestamps, decide who committed first.

A half-finished upload abandoned forever wastes storage. Mitigation: expire upload sessions, and garbage-collect unreferenced chunks after a grace period such as 24 hours.

The metadata database becomes the hot spot because every sync touches it. Mitigation: shard metadata by owner, cache manifests, and keep chunk bytes out of it entirely.

## Example

### Estimation: chunks, metadata, dedup

Chunk count uses the ceiling formula: (10,000,000 + 4,000,000 − 1) / 4,000,000 = 3 chunks. Two chunks hold only 8 MB, so the last 2 MB needs a third. With 64 KB chunks the same file needs 157 chunks (10,000,000 / 64,000 = 156.25, rounded up): at roughly 100 bytes of manifest per chunk, that is about 15.7 KB of manifest instead of about 300 bytes, plus 157 requests instead of 3.

Delta saving: one changed chunk of 4 MB uploads instead of 10 MB, a 60% saving. On a 40 Mbps link, 4 MB takes about 0.8 seconds (32 megabits / 40) versus about 2 seconds for the full file.

Scale: 10 million users × 200 files is 2 billion files. At about 500 bytes of metadata each, metadata is about 1 TB: shardable, and tiny next to the bytes. At 5 GB per user, logical data is 50 PB; 30% dedup saving leaves 35 PB unique, before replication overhead.

The metadata schema keeps files and their ordered chunks apart:

```sql illustrative
CREATE TABLE files (
  file_id UUID PRIMARY KEY,
  owner_id UUID NOT NULL,
  name TEXT NOT NULL,
  version INT NOT NULL
);
CREATE TABLE file_chunks (
  file_id UUID REFERENCES files(file_id),
  chunk_index INT NOT NULL,
  chunk_hash TEXT NOT NULL,
  PRIMARY KEY (file_id, chunk_index)
);
```

### Chunking and delta sync in code

Guess first: which chunk indexes upload, and how many bytes?

```java ChunkDeltaDemo.java run
// Chunk a 10 MB file and upload only the changed chunk.
public class ChunkDeltaDemo {
    public static void main(String[] args) {
        long fileBytes = 10_000_000;
        long chunkBytes = 4_000_000;
        long count = (fileBytes + chunkBytes - 1) / chunkBytes;
        System.out.println("chunks: " + count);
        String[] remote = {"h1", "h2", "h3"};
        String[] local = {"h1", "h9", "h3"};
        long uploaded = 0;
        for (int i = 0; i < count; i++) {
            long size = Math.min(chunkBytes, fileBytes - i * chunkBytes);
            System.out.println("chunk " + i + " size " + size);
            if (!local[i].equals(remote[i])) {
                System.out.println("upload chunk " + i + " (" + local[i] + ")");
                uploaded += size;
            }
        }
        System.out.println("uploaded " + uploaded + " of " + fileBytes + " bytes");
        System.out.println("saved " + (fileBytes - uploaded) * 100 / fileBytes + "%");
    }
}
```

**Expected output**

```output
chunks: 3
chunk 0 size 4000000
chunk 1 size 4000000
upload chunk 1 (h9)
chunk 2 size 2000000
uploaded 4000000 of 10000000 bytes
saved 60%
```

### Dedup and reference counts in code

File A has chunks h1, h2, h3 (4, 4, 2 MB). File B shares h1 and h2 and adds h7 (4 MB). Guess the stored size before and after deleting A.

```java DedupDemo.java run
import java.util.LinkedHashMap;
import java.util.Map;

// Identical chunks are stored once; refcounts protect sharing.
public class DedupDemo {
    public static void main(String[] args) {
        Map<String, Integer> sizeMb = new LinkedHashMap<>();
        Map<String, Integer> refs = new LinkedHashMap<>();
        String[][] files = {{"h1", "h2", "h3"}, {"h1", "h2", "h7"}};
        int[] sizes = {4, 4, 2, 4, 4, 4};
        int logical = 0;
        int s = 0;
        for (String[] file : files) {
            for (String hash : file) {
                logical += sizes[s];
                sizeMb.putIfAbsent(hash, sizes[s]);
                refs.merge(hash, 1, Integer::sum);
                s++;
            }
        }
        int stored = sizeMb.values().stream().mapToInt(Integer::intValue).sum();
        System.out.println("logical MB: " + logical);
        System.out.println("unique stored MB: " + stored);
        System.out.println("refcounts: " + refs);
        for (String hash : files[0]) {
            int left = refs.merge(hash, -1, Integer::sum);
            if (left == 0) System.out.println("delete A -> removed chunk " + hash);
        }
        int after = 0;
        for (String hash : sizeMb.keySet()) {
            if (refs.get(hash) > 0) after += sizeMb.get(hash);
        }
        System.out.println("stored after delete MB: " + after);
    }
}
```

**Expected output**

```output
logical MB: 22
unique stored MB: 14
refcounts: {h1=2, h2=2, h3=1, h7=1}
delete A -> removed chunk h3
stored after delete MB: 12
```

## Dry run

In ChunkDeltaDemo, the ceiling formula gives 3 chunks with sizes 4,000,000, 4,000,000, and 2,000,000 bytes. Comparing local hashes h1, h9, h3 against remote h1, h2, h3, only index 1 differs, so only that 4 MB chunk uploads. Uploaded is 4,000,000 of 10,000,000 bytes, saving 60%.

In DedupDemo, A is 10 MB and B is 12 MB, so logical size is 22 MB. Unique chunks store 4 + 4 + 2 + 4 = 14 MB. Deleting A removes only h3; shared h1 and h2 survive, leaving 12 MB, exactly B's size.

## Common mistakes

- Publishing a chunk hash in metadata before its blob upload succeeds, creating dangling pointers.
- Using last-write-wins silently, so one offline edit destroys another.
- Fixed-size chunking with no thought about insertions shifting every boundary.
- Deleting a deduplicated chunk when one file is deleted, breaking every other file that shares it.
- Proxying chunk bytes through app servers instead of presigned direct upload.
- Trusting client timestamps to resolve conflicts instead of server versions.

## Summary

- **Chunk, then hash.** A 10 MB file in 4 MB chunks is 3 chunks; content hashes name them and enable dedup.
- **Delta sync sends differences.** One changed chunk uploads 4 MB instead of 10 MB, a 60% saving, and uploads resume chunk by chunk.
- **Metadata and bytes live apart.** Small mutable rows in a database, large immutable chunks in blob storage; about 1 TB of metadata for 2 billion files.
- **Blobs first, metadata last.** Upload chunks, then commit with a base-version check; failure leaves an orphan blob, never a corrupt file.
- **Conflicts keep both edits.** A version mismatch creates a conflict copy instead of silently overwriting, and reference counts keep shared chunks alive.

Next, the video-streaming chapter cuts media into segments the same way this chapter cuts files into chunks.

## Practice

1. A 26 MB file uses 8 MB chunks. How many chunks, and what are their sizes?

:::answer
Ceiling of 26 / 8 is 4 chunks: 8, 8, 8, and 2 MB. Three chunks hold only 24 MB, so the last 2 MB needs a fourth.
:::

2. Local hashes are [a, b, x, d, y] and remote hashes are [a, b, c, d, e]. Each chunk is 4 MB. How much uploads?

:::answer
Indexes 2 and 4 differ, so 2 chunks upload: 2 × 4 MB = 8 MB. The other three chunks are reused as they are.
:::

3. A service has 3 million files with about 600 bytes of metadata each. How large is the metadata?

:::answer
3,000,000 × 600 bytes = 1,800,000,000 bytes, about 1.8 GB. Small next to the file bytes, which is why metadata and blobs scale separately.
:::

4. One byte is inserted at the very start of a file. What happens with fixed-size chunking, and what fixes it?

:::answer
Every chunk boundary shifts by one byte, so nearly every chunk hash changes and delta sync re-uploads almost the whole file. Content-defined chunking fixes it: boundaries follow the content, so they resync after the insertion and most chunks stay identical.
:::

## Interview Q&A

:::qa
How do you calculate the chunk count?
---
Say: "I use the ceiling formula, (bytes + chunk − 1) / chunk. For 10 MB with 4 MB chunks that gives 3, because two chunks hold only 8 MB and the last 2 MB needs its own chunk."
:::

:::qa
Why does delta sync avoid sending the whole file?
---
Say: "Each chunk has a content hash, so the client and server compare hash lists first. Only chunks whose hashes differ upload; unchanged chunks are reused. One changed 4 MB chunk in a 10 MB file saves 60 percent of the upload."
:::

:::qa
Why separate metadata from blob storage?
---
Say: "Metadata is small, mutable, and queried by owner and name, so it fits a database. Chunk bytes are large and immutable, so they fit cheap object storage. Mixing them makes database backups and replication carry gigabytes they never query."
:::

:::qa
Why upload blobs before committing metadata?
---
Say: "If metadata commits first and the blob upload fails, readers follow pointers to missing bytes and see a corrupt file. Uploading blobs first means the worst failure is an orphan blob, which garbage collection removes safely."
:::

:::qa
How do you handle offline edits and conflicts?
---
Say: "The client queues changed chunks and commits against the base version it started from. If the server version already moved, the commit fails its version check and I keep both edits as a conflict copy. Silently overwriting loses someone's work."
:::

:::qa
How do presigned URLs scale uploads?
---
Say: "The metadata service checks permissions and issues a short-lived signed URL per chunk. Bytes then flow directly from client to blob storage, so app servers never proxy gigabytes. It also makes resume easy: ask which hashes are missing, upload only those."
:::

:::qa
What does content-hash deduplication buy, and what does it cost?
---
Say: "Identical chunks across files or users are stored once, tracked by reference counts; in my example 22 MB logical became 14 MB stored. The cost is privacy: global dedup can leak that a chunk exists, and per-user encryption destroys dedup entirely."
:::

:::qa
How are orphan blobs cleaned up?
---
Say: "A background collector finds blobs no metadata version references and deletes them after a grace period, like 24 hours. The grace period protects uploads whose metadata commit is still in flight. The same job reclaims abandoned upload sessions."
:::

:::qa
How do you choose chunk size?
---
Say: "Small chunks make delta sync precise but multiply requests and manifest rows; 64 KB chunks turn a 10 MB file into 157 chunks. Large chunks do the opposite. I start near 4 MB and adjust from edit and upload statistics."
:::

:::qa
Compress or encrypt first?
---
Say: "Compress first, then encrypt. Encrypted bytes look random and barely compress, so encrypting first wastes the saving. The order on download is the reverse: decrypt, then decompress."
:::

:::qa
How do you download a huge file without exhausting memory?
---
Say: "Read the ordered chunk list from metadata and stream chunks one by one to the client. Memory stays near one chunk size no matter how large the file is. Range requests can fetch only the chunks a seek needs."
:::

:::qa
How does optimistic locking prevent lost updates?
---
Say: "The update includes the expected version: update only where version equals the base version. If two clients race from version 3, one succeeds and the other matches zero rows. Zero rows is the conflict signal, not an error to hide."
:::

:::qa
Does renaming a file re-upload chunks?
---
Say: "No. Rename updates only the name and version in the metadata row. Chunk hashes and blobs are untouched, which is exactly why metadata and bytes are stored separately."
:::

:::qa
How do other devices learn about a change?
---
Say: "After a metadata commit, the server publishes a change event and connected clients get notified over WebSocket or long-polling. They then fetch the new manifest and delta-sync only the changed chunks. Offline devices catch up by version on reconnect."
:::

:::qa
How do deletes stay safe with deduplication?
---
Say: "Deleting a file decrements reference counts instead of deleting blobs directly. A chunk is removed only when its count reaches zero, after a grace period and recheck. In my demo, deleting file A removed only h3; shared chunks survived for file B."
:::

## Problems

Official docs behind this chapter:

1. [Amazon S3 multipart upload](https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html)
2. [Amazon S3 presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html)
3. [PostgreSQL transactions and locking](https://www.postgresql.org/docs/current/mvcc-intro.html)
4. [HTTP range requests (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html#name-range-requests)
5. [MDN HTTP conditional requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests)
6. [Redis Pub/Sub](https://redis.io/docs/latest/develop/pubsub/)

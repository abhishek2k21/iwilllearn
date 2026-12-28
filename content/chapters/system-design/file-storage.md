---
title: "File storage"
slug: file-storage
section: system-design
description: "Chunking, content-hash dedup, delta sync, resumable upload, metadata banaam blob store, aur conflict handling, 10 MB file aur 4 MB chunks ke saath."
tags: ["chunks", "blob", "delta"]
code: java
interview:
  prompt: "Design file sync for 10 MB files edited on flaky connections. In 90 seconds: how do chunking, dedup, and resumable upload fit together, and what decides conflicts?"
  junior: "I will upload the whole file to object storage and keep its name and size in the database. If the upload fails the user retries, and the newest timestamp wins on conflict."
  senior: "Split into 4 MB content-hashed chunks in blob storage with a small metadata manifest of ordered hashes, so a 10 MB file is 3 chunks and one changed chunk re-uploads 4 MB instead of 10, a 60% saving. Identical chunks dedup by hash with reference counts, uploads resume per chunk, and metadata publishes only after blobs land so readers never point at missing bytes. Conflicts use server versions and base-version checks, never client clocks, with conflict copies for binary files; per-user encryption is traded against dedup."
---

## Why it matters

File ko godown mein rakhe numbered pages samjho, aur office mein ek index card. Card par naam, owner aur page list hai; pages mein asli content hai. Ek page badlo toh sirf wahi page badlo, phir card update karo. Cloud drive bilkul aise hi kaam karta hai.

Chhote edit par poori file dubara bhejna sync todta hai; bytes database mein rakhna backup dheema karta hai. Interviewer chunking, delta sync aur safe order chahta hai. Asli job mein yeh drive apps aur backup tools par dikhta hai.

## Definition

File storage har file ko chunks mein kaatata hai (yahan har chunk 4 MB), chunk bytes blob/object storage mein rakhta hai, aur database mein chhoti metadata row rakhta hai: owner, naam, version, aur chunk hashes ki ordered list. Delta sync local hashes ko server ki list se compare karke sirf badle chunks upload karta hai. Deduplication matlab ek jaise chunks, content hash se pehchane jaakar, ek hi baar store hote hain.

Chhota example: 4 MB chunks ke saath 10 MB file ko 3 chunks chahiye, 4, 4 aur 2 MB ke. Sirf beech wala chunk badle toh delta sync 4 MB bhejta hai, 10 MB nahi.

### Pehle requirements

Functional: upload, download, rename, delete, share, aur wahi file sab devices par sync ho, offline edits ke saath. Version history aam hai: kal wala version bhi khulna chahiye.

Non-functional: network girne par upload resume ho, restart na ho; chhota edit poori file na bheje; aur do devices ek saath edit karein toh ek edit chupke se na kho jaaye. Metadata chhota aur baar-baar badalta hai; chunk bytes bade hain aur likhe jaane ke baad badalte nahi.

### Kaise kaam karta hai

Pehle chunking. Fixed-size har 4 MB par kaatata hai, lekin shuru mein ek byte jodne se har boundary khisak jaati hai aur lagbhag har hash badal jaata hai. Content-defined chunking boundaries rolling hash se chunta hai, isliye insertion ke baad woh phir mil jaati hain aur zyadaatar chunks wahi rehte hain. Badle mein CPU aur alag sizes milte hain.

Har chunk ka naam uska content hash hai (jaise SHA-256). Isse dedup milta hai: ek jaise chunks ek hi blob ko point karte hain, reference count ke saath. Pakad yeh hai: users ke beech dedup se pata chal sakta hai ki chunk maujood hai, aur per-user encryption dedup khatam kar deta hai, kyunki ek jaisa plaintext alag encrypt hota hai.

Upload chunk-by-chunk hai, isliye resumable hai. Client poochta hai kaun se hashes hain, sirf missing chunks presigned URLs se seedha blob storage bhejta hai, aur phir poochkar resume kar sakta hai. Ek hash dubara bhejna idempotent hai.

Order hi safety rule hai: pehle blobs, phir metadata commit. Commit optimistic locking use karta hai: update tabhi ho jab version base version hi ho. Doosra device pehle commit kar chuka ho toh zero rows milte hain aur conflict hota hai. Safe default dono rakhna hai: local edit conflict copy ban jaaye. Last-write-wins ek edit chupke se mita deta hai; real-time documents ko CRDT chahiye.

Download chunks ko order mein stream karta hai, isliye 5 GB file RAM mein nahi aati. Rename sirf metadata chhoota hai. Delete reference counts ghataata hai; blob sirf zero par hat-ta hai, background collector se grace period ke baad, jo orphan blobs bhi saaf karta hai.

### Trade-offs

| Chunav | Fayda | Kharcha | Kab chunein |
| --- | --- | --- | --- |
| Chhote chunks (64 KB) | Chhota edit kam bhejta hai | Zyada requests aur metadata rows | Text-heavy, edit-heavy sync |
| Bade chunks (16 MB) | Kam requests, chhota manifest | Chhota edit zyada bhejta hai | Zyadaatar poori-file uploads |
| Content-defined chunking | Insertion sab nahi khiskaata | CPU kharcha, alag sizes | Delta sync ki quality matter kare |
| Global dedup | Sabse zyada storage bachat | Maujoodgi ka pata, per-user encryption nahi | Public ya shared content |
| Conflict copy | Koi edit nahi khota | User ko haath se merge karna padta hai | Binary files, offline edits |

Kaunsa chunein? 4 MB chunks aur conflict copies se shuru karo; insertion-heavy edits dikhein toh content-defined chunking lo.

### Failure modes aur bachaav

Blob upload poora hone se pehle metadata publish ho jaaye toh readers missing bytes par jaate hain: corrupt file. Bachaav upar wala order hai; ulta fail sirf orphan blob chhodta hai jo collector saaf kar deta hai.

Reference-count race shared chunk ko tab mita sakta hai jab doosri file use point kar rahi ho. Bachaav: counts metadata transaction ke andar ghatao, aur collector grace period ke baad recheck karke hi mitaye.

Client ki galat ghadi conflict tay nahi karni chahiye. Bachaav: server ke diye versions aur base-version check tay karein ki pehle kaun commit hua, client timestamps kabhi nahi.

Aadha upload hamesha ke liye chhod diya jaaye toh storage waste hota hai. Bachaav: upload sessions expire karo, aur bina reference wale chunks grace period, jaise 24 ghante, ke baad saaf karo.

Metadata database hot spot banta hai kyunki har sync use chhoota hai. Bachaav: metadata ko owner se shard karo, manifests cache karo, aur chunk bytes usmein rakho hi mat.

## Example

### Estimation: chunks, metadata, dedup

Chunk count ceiling formula se: (10,000,000 + 4,000,000 − 1) / 4,000,000 = 3. Do chunks sirf 8 MB rakhte hain, aakhri 2 MB ko teesra chahiye. 64 KB chunks se 157 chunks bante hain: lagbhag 15.7 KB manifest, 300 bytes ke mukable, aur 157 requests.

Delta bachat: ek badla 4 MB chunk 10 MB ki jagah jaata hai, 60% bachat. 40 Mbps link par 4 MB lagbhag 0.8 second leta hai (32 megabits / 40), poori file ke lagbhag 2 second ke mukable.

Scale: 10 million users × 200 files = 2 billion files. Har file ke lagbhag 500 bytes metadata se metadata lagbhag 1 TB hai: shard ho sakta hai, aur bytes ke saamne chhota hai. Har user 5 GB rakhe toh logical data 50 PB; 30% dedup bachat se 35 PB unique bachta hai, replication overhead se pehle.

Metadata schema files aur unke ordered chunks ko alag rakhta hai:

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

### Code mein chunking aur delta sync

Pehle andaaza lagao: kaun se chunk indexes upload honge, aur kitne bytes?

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

### Code mein dedup aur reference counts

File A ke chunks h1, h2, h3 hain (4, 4, 2 MB). File B h1 aur h2 share karti hai aur h7 (4 MB) jodti hai. A delete karne se pehle aur baad ka stored size andaaza lagao.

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

ChunkDeltaDemo mein ceiling formula 3 chunks deta hai: 4,000,000, 4,000,000 aur 2,000,000 bytes. Local hashes h1, h9, h3 ko remote h1, h2, h3 se compare karne par sirf index 1 alag hai, isliye sirf wahi 4 MB chunk jaata hai. Upload 10,000,000 mein se 4,000,000 bytes, 60% bachat.

DedupDemo mein A 10 MB aur B 12 MB hai, logical size 22 MB. Unique chunks 4 + 4 + 2 + 4 = 14 MB store karte hain. A delete karne se sirf h3 hat-ta hai; shared h1 aur h2 bache rehte hain, 12 MB bachta hai, theek B ka size.

## Common mistakes

- Blob upload safal hone se pehle chunk hash metadata mein publish karna, dangling pointers banana.
- Chupke se last-write-wins use karna, jisse ek offline edit doosre ko mita de.
- Insertion se boundaries khisakne ki soche bina fixed-size chunking rakhna.
- Ek file delete hone par deduplicated chunk mita dena, use share karne wali har file todna.
- Presigned direct upload ki jagah chunk bytes app servers se proxy karna.
- Conflict ke liye server versions ki jagah client timestamps par bharosa karna.

## Summary

- **Chunk karo, phir hash.** 4 MB chunks mein 10 MB file 3 chunks hai; content hashes unke naam hain aur dedup dete hain.
- **Delta sync farq bhejta hai.** Ek badla chunk 10 MB ki jagah 4 MB bhejta hai, 60% bachat, aur upload chunk-by-chunk resume hota hai.
- **Metadata aur bytes alag rehte hain.** Chhoti badalti rows database mein, bade na-badalne wale chunks blob storage mein; 2 billion files par lagbhag 1 TB metadata.
- **Pehle blobs, aakhir mein metadata.** Chunks upload karo, phir base-version check ke saath commit karo; fail hone par orphan blob bachta hai, corrupt file nahi.
- **Conflict mein dono edits bachte hain.** Version mismatch par conflict copy banti hai, chupke overwrite nahi, aur reference counts shared chunks ko zinda rakhte hain.

Agla chapter video-streaming hai, jahan media ko waise hi segments mein kaat-te hain jaise yahan file ko chunks mein kaata.

## Practice

1. 26 MB file 8 MB chunks use karti hai. Kitne chunks, aur unke sizes kya hain?

:::answer
26 / 8 ka ceiling 4 chunks hai: 8, 8, 8 aur 2 MB. Teen chunks sirf 24 MB rakhte hain, isliye aakhri 2 MB ko chautha chahiye.
:::

2. Local hashes [a, b, x, d, y] aur remote [a, b, c, d, e] hain. Har chunk 4 MB hai. Kitna upload hoga?

:::answer
Index 2 aur 4 alag hain, isliye 2 chunks jaayenge: 2 × 4 MB = 8 MB. Baaki teen chunks waise ke waise reuse honge.
:::

3. Ek service mein 3 million files hain, har ek ka metadata lagbhag 600 bytes. Metadata kitna bada hai?

:::answer
3,000,000 × 600 bytes = 1,800,000,000 bytes, lagbhag 1.8 GB. File bytes ke saamne chhota hai, isiliye metadata aur blobs alag scale hote hain.
:::

4. File ke bilkul shuru mein ek byte jod diya jaaye. Fixed-size chunking mein kya hoga, aur theek kya karega?

:::answer
Har boundary ek byte khisak jaayegi, lagbhag har hash badal jaayega, aur delta sync lagbhag poori file dubara bhejega. Content-defined chunking theek karta hai: boundaries content ke peeche chalti hain, insertion ke baad phir mil jaati hain, aur zyadaatar chunks wahi rehte hain.
:::

## Interview Q&A

:::qa
Chunk count kaise nikaalte hain?
---
Bolo: "Main ceiling formula use karta hoon, (bytes + chunk − 1) / chunk. 4 MB chunks ke saath 10 MB par yeh 3 deta hai, kyunki do chunks sirf 8 MB rakhte hain aur aakhri 2 MB ko apna chunk chahiye."
:::

:::qa
Delta sync poori file kyun nahi bhejta?
---
Bolo: "Har chunk ka content hash hota hai, isliye client aur server pehle hash lists compare karte hain. Sirf alag hash wale chunks jaate hain; baaki reuse hote hain. 10 MB file mein ek badla 4 MB chunk 60 percent upload bachaata hai."
:::

:::qa
Metadata aur blob storage alag kyun rakhte hain?
---
Bolo: "Metadata chhota, badalne wala aur query hone wala hai, isliye database mein fit hai. Chunk bytes bade aur na-badalne wale hain, isliye object storage mein. Dono mila do toh backup woh gigabytes uthayega jo kabhi query nahi hote."
:::

:::qa
Metadata commit se pehle blobs kyun upload karte hain?
---
Bolo: "Metadata pehle commit ho aur blob upload fail ho jaaye toh readers missing bytes par jaakar corrupt file dekhte hain. Blobs pehle bhejne se sabse bura fail orphan blob hota hai, jise garbage collection surakshit saaf kar deta hai."
:::

:::qa
Offline edits aur conflict kaise sambhalte hain?
---
Bolo: "Client badle chunks queue karke base version par commit karta hai. Server version aage badh chuka ho toh check fail hota hai aur dono edits conflict copy mein rehte hain. Chupke overwrite kaam mita deta hai."
:::

:::qa
Presigned URLs upload ko scale kaise karti hain?
---
Bolo: "Metadata service permission check karke har chunk ke liye short-lived signed URL deti hai. Bytes phir client se seedha blob storage jaate hain, app servers gigabytes proxy nahi karte. Resume bhi aasan hota hai: poochho kaun se hashes missing hain, sirf wahi bhejo."
:::

:::qa
Content-hash deduplication kya deta hai, aur kharcha kya hai?
---
Bolo: "Files ya users ke beech ek jaise chunks ek baar store hote hain, reference counts ke saath; mere example mein 22 MB logical 14 MB stored bana. Kharcha privacy hai: global dedup bata sakta hai ki chunk maujood hai, aur per-user encryption dedup khatam kar deta hai."
:::

:::qa
Orphan blobs saaf kaise hote hain?
---
Bolo: "Collector bina reference wale blobs grace period, jaise 24 ghante, ke baad mita deta hai. Grace period raaste mein hue commits ko bachaata hai. Wahi job chhode hue sessions bhi saaf karta hai."
:::

:::qa
Chunk size kaise chunte hain?
---
Bolo: "Chhote chunks delta sync ko bareek karte hain lekin requests aur manifest rows badha dete hain; 64 KB chunks 10 MB file ko 157 chunks bana dete hain. Bade chunks ulta karte hain. Main 4 MB ke aas-paas shuru karke edit aur upload stats se badalta hoon."
:::

:::qa
Pehle compress ya encrypt?
---
Bolo: "Pehle compress, phir encrypt. Encrypted bytes random dikhte hain aur lagbhag compress nahi hote, isliye pehle encrypt karna bachat waste karta hai. Download par order ulta hota hai: decrypt, phir decompress."
:::

:::qa
Badi file memory khatam kiye bina kaise download karte hain?
---
Bolo: "Metadata se ordered chunk list padho aur chunks ek-ek karke client ko stream karo. File kitni bhi badi ho, memory ek chunk ke aas-paas rehti hai. Range requests seek ke liye sirf zaroori chunks la sakti hain."
:::

:::qa
Optimistic locking lost updates kaise rokta hai?
---
Bolo: "Update mein expected version hota hai: update tabhi ho jab version base version ke barabar ho. Do clients version 3 se race karein toh ek safal hota hai aur doosra zero rows se milta hai. Zero rows hi conflict ka signal hai, chhupane wali error nahi."
:::

:::qa
File rename karne par chunks dubara upload hote hain kya?
---
Bolo: "Nahi. Rename sirf metadata row mein naam aur version badalta hai. Chunk hashes aur blobs chhue nahi jaate, aur yahi wajah hai ki metadata aur bytes alag store hote hain."
:::

:::qa
Doosre devices ko badlaav ka pata kaise chalta hai?
---
Bolo: "Commit ke baad server event publish karta hai; clients ko WebSocket ya long-polling se khabar milti hai. Woh naya manifest laakar sirf badle chunks sync karte hain. Offline devices version se catch up karte hain."
:::

:::qa
Deduplication ke saath delete surakshit kaise rehta hai?
---
Bolo: "File delete karna blobs seedha mitane ki jagah reference counts ghataata hai. Chunk tabhi hat-ta hai jab count zero ho jaaye, grace period aur recheck ke baad. Mere demo mein file A delete karne se sirf h3 hata; shared chunks file B ke liye bache rahe."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [Amazon S3 multipart upload](https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html)
2. [Amazon S3 presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html)
3. [PostgreSQL transactions and locking](https://www.postgresql.org/docs/current/mvcc-intro.html)
4. [HTTP range requests (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html#name-range-requests)
5. [MDN HTTP conditional requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests)
6. [Redis Pub/Sub](https://redis.io/docs/latest/develop/pubsub/)

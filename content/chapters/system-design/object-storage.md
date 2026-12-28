---
title: "Object and blob storage"
slug: object-storage
section: system-design
description: "Erasure coding banaam replication overhead, eleven-nines durability ki sachchai, consistency, multipart upload, presigned URLs, aur lifecycle tiering."
tags: ["object", "blob", "presign"]
code: java
interview:
  prompt: "Users upload large files, downloads are global, and an accidental delete just happened. In 90 seconds: replication or erasure coding, how do uploads work, and what actually prevents loss?"
  junior: "Store three copies of everything and give users a presigned URL. Eleven-nines durability means objects cannot be lost, including by delete."
  senior: "For large cold objects use erasure coding 10+4: 1.4 PB stored per 1 PB logical versus 3 PB for 3x replication, tolerating 4 shard losses, at the cost of reading 10 shards to rebuild; keep replication for small hot objects. Upload by multipart through short-lived presigned URLs scoped to one key and action, abort incomplete uploads by lifecycle rule, and use versioning or object lock because durability math does not cover accidental deletes. A 90% CDN hit ratio cuts 25 TB of downloads to 2.5 TB from origin."
---

## Why it matters

Godown ke locker par label laga samjho. Poora band dabba andar rakho ya poora bahar nikalo; andar kholkar ek cheez nahi badalte. Object storage wahi locker hai: label key hai, dabba blob hai, aur badalna matlab usi label par naya dabba rakhna.

Isi simple model se object storage photos, videos, backups aur receipts bade scale par saste mein rakhta hai. Interviewer durability ka hisaab, consistency ki sachchai, aur bina account key diye upload ka tareeka chahta hai. Asli job mein yeh user uploads, media libraries, backups aur data lakes par dikhta hai.

## Definition

Object matlab raw bytes (blob) aur metadata: key, size, content-type, aur ETag fingerprint jo object badalne par badal jaata hai. Beech ke bytes in-place edit nahi hote; usi key par naya PUT poora object badal deta hai, aur purane versions tabhi bachte hain jab versioning on ho. Presigned URL ek signed, short-lived permission hai, ek key aur ek action ke liye, taaki browser account key rakhe bina seedha upload kar sake.

Chhota example: 8,000,000-byte parts ke saath 25,000,000-byte file ko 4 parts chahiye. Second 100 par 60-second TTL ke saath di gayi presigned URL second 160 par expire hoti hai, isliye second 150 par uske 10 second bache hain.

### Pehle requirements

Functional: key se poore objects put, get aur delete karo; badi files resumable parts mein upload karo; temporary upload ya download permission do; purane objects apne aap saste tiers mein bhejo.

Non-functional: objects disk aur machine failures se bachein (durability), store lagbhag hamesha jawab de (availability), aur data purana hone par per-GB kharcha ghate. Attributes se query ("500 se badi saari receipts") iska kaam nahi hai; woh database ka hai jo keys rakhta hai.

### Kaise kaam karta hai

Durability redundancy se aati hai, machines aur aam taur par availability zones mein faili hui. Replication poori copies rakhta hai: 3 copies ka kharcha 3x storage, aur 2 khone tak chal jaata hai. Erasure coding object ko data shards aur parity shards mein baantta hai; 10+4 scheme 14 shards rakhta hai, kharcha 1.4x, aur kisi bhi 10 se dobara ban jaata hai, isliye koi bhi 4 shard losses chal jaate hain. Sauda rebuild ka hai: ek khoya shard dobara banane mein 10 shards padhne aur compute karna padta hai, jabki replica rebuild seedhi copy hai. Erasure coding bade, cold objects ke liye hai; replication chhote ya hot objects ke liye, jahan rebuild speed aur read latency matter karti hai. Chhote objects par per-object metadata overhead bhi padta hai, isliye tiny files ko jodkar rakhna alag-alag rakhne se behtar ho sakta hai.

Eleven nines (99.999999999% saalana durability) ek model hai, naap nahi. Yeh kehta hai ek object ke ek saal mein khone ka chance lagbhag 100 billion mein 1 hai, yeh maankar ki failures independent hain, repair tez hai, aur shards alag failure domains mein hain. 100 billion objects rakhe hon toh yeh model phir bhi saal mein lagbhag ek object khona expect karta hai. Correlated failures (software bug, galat delete script, poora region event) independence wali baat tod dete hain, isiliye versioning, object lock aur cross-region copies hote hain. Durability availability bhi nahi hai: 99.99% availability par bhi saal mein lagbhag 52.6 minute downtime chal sakta hai, jab objects hain lekin mil nahi rahe.

Consistency par imaandaari chahiye kyunki yeh samay ke saath badli hai. Purane object stores aksar eventually consistent the: write ke turant baad read purana version de sakta tha. Aaj ke bade stores, S3 samet, puts aur deletes par strong read-after-write consistency dete hain. Ek slogan yaad mat karo; jo store use kar rahe ho use check karo, aur jahan do writers ek doosre ko overwrite kar sakte hon wahan ETag conditions (If-Match) ya versioned keys use karo, taaki lost update chupke na ho, zor se fail ho.

Multipart upload badi file ko parts mein baantta hai jo parallel jaate hain, har part fail hone par akela retry hota hai, phir ek call object jod deti hai. Upload hue lekin complete na hue parts storage gherte hain aur bill bhi ho sakte hain, isliye lifecycle rule ko kuch din baad incomplete uploads abort karna chahiye. Presigned URLs permission kas kar baandhti hain: ek key, ek action, chhoti expiry. Leak hui presigned URL expiry tak kisi ke liye bhi kaam karti hai, isliye TTL chhota aur scope tang rakho.

Lifecycle tiering objects ko umar ya access se ghumaati hai: baar-baar padhne ke liye hot tier, kabhi-kabhi ke liye infrequent-access, lagbhag kabhi nahi ke liye archive. Archive per-GB sabse sasta hai lekin retrieval mein minutes se ghante lag sakte hain, per-request kharcha pad sakta hai, aur kuch tiers minimum storage duration lete hain. Laakhon tiny objects ghumaane ka transition kharcha bachat se zyada ho sakta hai; tiering hisaab ka faisla hai, aadat nahi. Saamne CDN hot objects edge par cache karta hai; versioned ya content-hashed keys use karo taaki updated object cache se purana na mile.

### Trade-offs

| Chunav | Fayda | Kharcha | Kab chunein |
| --- | --- | --- | --- |
| 3x replication | Tez simple rebuild, kam read latency | 3x storage | Chhote, hot objects |
| Erasure coding 10+4 | 1.4x storage, 4 losses chal jaate hain | Rebuild 10 shards padhta hai, zyada CPU | Bade, cold objects |
| Versioning on | Delete aur overwrite wapas mil sakte hain | Purane versions storage khaate rehte hain | User data, backups |
| Archive tier | Per-GB sabse sasta | Dheema, paid retrieval; minimum duration | Kam padha jaane wala, saalo rakhna ho |
| Usi key par overwrite | Simple URLs | CDN purana de sakta hai; lost updates | Kabhi-kabhi; versioned keys behtar |

Kaunsa chunein? User data ke liye erasure-coded storage aur versioning default rakho, uploads ke liye presigned multipart, aur lifecycle rules retrieval pattern dekhne ke baad hi lagao.

### Failure modes aur bachaav

Galti se ya jaan-bujhkar delete asal data loss ki sabse aam wajah hai, aur durability ka hisaab use cover nahi karta. Bachaav: versioning, backups ke liye object lock ya retention, aur delete permission ko write permission se alag rakhna.

Incomplete multipart uploads chupke se billed parts jama karte rehte hain. Bachaav: kuch din baad lifecycle abort rule, aur incomplete upload count par alerts.

Leak hui presigned URL expiry tak apna ek action kisi ko bhi de deti hai. Bachaav: chhota TTL, ek key aur ek action, aur ek object kaafi ho toh poora prefix kabhi presign mat karo.

Erasure coding mein rebuild kamzor samay hai: repair poora hone se pehle aur shards fail hon toh data ja sakta hai, khaas kar failures correlated hon toh. Bachaav: shards zones mein failao, tez repair karo, aur utni parity rakho jitne failure se asal mein dar hai.

CDN cache kar raha ho aur usi key par overwrite karo toh purana content milta hai. Bachaav: versioned ya content-hashed keys, ya update par saaf invalidation.

Bahut tez lifecycle rules woh data archive kar deti hain jo log abhi padhte hain, aur retrieval fees bachat kha jaati hai. Bachaav: pehle access naapo, aur sirf per-GB daam nahi, transition aur retrieval kharcha bhi gino.

## Example

### Estimation: overhead, durability, egress

1 PB logical data par 3x replication 3 PB store karta hai. Erasure coding 10+4 1.4 PB store karta hai, 1.6 PB bachaata hai, aur 2 copy losses ki jagah 4 shard losses jhelta hai. 6+3 scheme 1.5 PB store karke 3 losses jhelta hai. Zyada parity har jhele gaye loss par overhead ghataati hai lekin rebuild reads badhaati hai.

Durability ka hisaab: eleven nines matlab har object par saalana loss probability lagbhag 10^-11. 10 billion objects par expected loss 10,000,000,000 × 10^-11 = 0.1 objects per year hai, model ke andar. Yeh independence assumptions ke saath ek expectation hai, vaada nahi ki kabhi kuch nahi khoyega.

Egress: 25 MB object ke 1 million downloads 25 TB ghumaate hain. 90% CDN hit ratio par origin 10% deta hai, matlab 2.5 TB. Multipart size: (25,000,000 + 8,000,000 − 1) / 8,000,000 = 4 parts, teen 8 MB ke aur ek 1 MB ka.

### Code mein erasure coding overhead

Pehle andaaza lagao: 1,000 TB par kaunsi scheme sabse kam store karegi, aur kitne losses jhelegi?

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

### Code mein multipart aur presign ka samay

Doosra program 25 MB file baantta hai aur presigned URL ki ghadi check karta hai.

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

ErasureDemo mein overhead kul shards bante data shards hai: 6+3 par 9/6 = 1.50, 10+4 par 14/10 = 1.40, 16+4 par 20/16 = 1.25, teen copies ke 3.00 ke mukable. 1,000 TB logical se guna karne par stored sizes 3,000, 1,500, 1,400 aur 1,250 TB hain. Jhele gaye losses erasure coding mein parity ke barabar hain (3, 4, 4) aur replication mein copies minus ek (2). Chaudi stripes kam store karti hain lekin rebuild mein zyada shards padhti hain.

MultipartPresignDemo mein ceiling formula 4 parts deta hai: teen poore 8,000,000-byte parts aur aakhri 1,000,000-byte part. Presigned URL 100 + 60 = 160 par expire hoti hai, isliye second 150 par 10 second bache hain aur upload accept hota hai; second 161 par bacha samay −1 hai aur reject hota hai.

## Common mistakes

- Beech ke bytes in-place edit karne ki koshish; PUT poora object badal deta hai.
- Eleven nines ko guarantee bolna, correlated failures aur galti wale deletes bhoolkar.
- Har object store ko eventually consistent maan lena, ya bina check kiye strong consistency maan lena.
- Incomplete multipart uploads abort karna bhoolna, phir orphan parts ka bill dena.
- Lambe samay wali, bade scope wali presigned URLs, ya account key browser ko bhej dena.
- Sirf umar dekhkar archive karna, phir logon ke padhe jaane wale data par retrieval fees dena.

## Summary

- **Key se poore objects.** Bytes aur metadata, ek unit mein badle jaate hain; searchable attributes database mein rehte hain, store mein nahi.
- **Erasure coding storage bachaata hai.** 10+4 ka kharcha 1.4x hai aur 4 losses jhelta hai, 3x replication ke 2 ke mukable, badle mein bhaari rebuilds milte hain.
- **Eleven nines ek model hai.** Yeh independent failures aur tez repair maanta hai; versioning aur object lock un deletes ko sambhalte hain jinhe yeh chhod deta hai.
- **Consistency check karo, slogan mat bolo.** Bade stores ab strong read-after-write dete hain, lekin ETag conditions lost updates se ab bhi bachaati hain.
- **Uploads seedha jaate hain.** Multipart parts aur chhoti presigned URLs bytes ko app servers se door rakhte hain; incomplete uploads abort karo aur naape gaye access se tier karo.

Agla chapter sql-vs-nosql hai, jahan tay hoga ki in objects ka searchable metadata kahan rahe.

## Practice

1. 8+2 erasure scheme 2 PB logical data bachaati hai. Kitna store hoga, aur 3x replication se kaisa mukabla hai?

:::answer
Overhead 10/8 = 1.25x hai, isliye stored data 2 × 1.25 = 2.5 PB hai, 2 shard losses jhelkar. Replication 2 × 3 = 6 PB store karta hai aur woh bhi 2 copy losses jhelta hai, isliye erasure coding yahan 3.5 PB bachaata hai.
:::

2. 40,000,000-byte file 6,000,000-byte parts mein jaati hai. Kitne parts, aur aakhri kitna bada?

:::answer
40,000,000 / 6,000,000 ka ceiling 7 parts hai. Chhe poore parts 36,000,000 bytes rakhte hain, isliye saatvaan part bache 4,000,000 bytes rakhta hai.
:::

3. Ek store mein eleven-nines durability par 10 billion objects hain. Model saal mein kya expect karta hai, aur kya cover nahi karta?

:::answer
Expected loss 10,000,000,000 × 10^-11 = 0.1 objects per year hai, independent-failure aur tez-repair assumptions ke saath. Yeh galti wale deletes, bugs ya correlated failures cover nahi karta, jinhe versioning aur object lock chahiye.
:::

4. Presigned URL second 200 par 90-second TTL ke saath di gayi. Second 260 par kya hoga?

:::answer
Woh 200 + 90 = 290 par expire hoti hai. Second 260 par 30 second bache hain, isliye request ab bhi accept hogi; 290 ke baad reject hogi.
:::

## Interview Q&A

:::qa
Erasure coding ya replication: kaunsa chuneinge?
---
Bolo: "Replication simple hai aur copy karke rebuild hota hai, lekin 3 copies ka kharcha 3x storage hai. 10+4 jaisi erasure coding 1.4x kharch karke 4 losses jhelti hai, lekin rebuild 10 shards padhta hai. Main bade cold objects par erasure coding aur chhote hot objects par replication use karta hoon."
:::

:::qa
Eleven-nines durability ka asal matlab kya hai?
---
Bolo: "Yeh ek model hai jo kehta hai ek object ke khone ka chance saal mein lagbhag 100 billion mein 1 hai, independent failures aur tez repair maankar. Yeh galti wale deletes ya correlated failures cover nahi karta. Isiliye versioning aur object lock ab bhi matter karte hain."
:::

:::qa
Kya object stores eventually consistent hote hain?
---
Bolo: "Purane stores aksar the, isliye reads purane versions de sakte the. Aaj ke bade stores, S3 samet, puts aur deletes par strong read-after-write dete hain. Main slogan dohrane ki jagah asal store check karta hoon, aur lost updates ke khilaf ETag conditions use karta hoon."
:::

:::qa
Badi files ke liye multipart upload kyun?
---
Bolo: "Parts parallel jaate hain aur akele retry hote hain, isliye aakhir ke paas network girne se poori file restart nahi hoti. 8 MB parts mein 25 MB file 4 parts hai, aur sirf fail hua part dohrata hai. Main incomplete uploads abort bhi karta hoon taaki orphan parts hamesha bill na karein."
:::

:::qa
Presigned URLs security aur scale mein kaise madad karti hain?
---
Bolo: "Browser ko ek key, ek action aur chhoti expiry wali signed permission milti hai, account key kabhi nahi. Bytes seedha store jaate hain, isliye app servers unhe proxy nahi karte. Leak hui URL expiry tak kaam karti hai, isliye TTL chhota rakha jaata hai."
:::

:::qa
Lifecycle tiers users ko nuksaan kiye bina paisa kaise bachaate hain?
---
Bolo: "Rules access girne par objects ko hot se infrequent se archive tiers mein ghumaati hain, aur archive per-GB sabse sasta hai. Lekin wahan retrieval dheema aur paid hai, minimum durations ke saath. Main pehle access naapta hoon aur sirf storage daam nahi, transition aur retrieval kharcha bhi ginta hoon."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [Amazon S3 presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)
2. [Amazon S3 multipart upload](https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html)
3. [Amazon S3 lifecycle management](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html)
4. [Amazon S3 consistency](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html)
5. [HTTP ETag header (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html#name-etag)
6. [PostgreSQL indexes](https://www.postgresql.org/docs/current/indexes-intro.html)

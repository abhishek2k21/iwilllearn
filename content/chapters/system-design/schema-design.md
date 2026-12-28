---
title: "Schema design"
slug: schema-design
section: system-design
description: "Normalization versus denormalization, access-pattern-first keys, hot partitions, expand-contract migrations aur soft-delete ki galtiyaan, copy aur backfill hisaab ke saath."
tags: ["schema","normalization","partition-key","migration"]
code: java
interview:
  prompt: "You are designing tables for posts, authors and a feed that must rename authors and survive a celebrity. In 90 seconds: what keys, copies and migration plan do you choose?"
  junior: "Design clean entities first, partition by date for recent posts, and copy the author name everywhere so reads never join. Rename with one big ALTER later."
  senior: "Start from access patterns, then pick a high-cardinality partition key: at 20,000 writes/s, a date key sends all 20,000 to one partition, twenty times a comfortable 1,000 writes/s, while user_id across 100 partitions gives about 200 each. Copy the author name only as a snapshot that may stay old; if it must stay current, a rename touches up to 2,000,000 post copies instead of 1 row. Migrate by expand-contract with batched backfill, 50,000,000 rows in batches of 10,000 taking about 42 minutes at 2 batches/s, and enforce soft-delete filters in one data-access layer."
---

## Why it matters

Type se lagi almaari "saari shirts" aasan, "kal ka outfit" dheema karti hai; outfit se lagi ulta. Dono galat nahi — har ek ek sawaal tez, doosra dheema. Schema data ke liye wahi arrangement hai: kaun sa fact kahan, kis key ke neeche.

Galat arrangement ki keemat har request par dohraati hai: hot path par joins, ek partition par saari writes, ya rename jo hazaaron copies ke peeche bhaage. Interviewer pehle access patterns sunta hai, tables baad mein. Asli job mein yeh har table, key aur migration mein dikhta hai jo aap ship karte ho.

## Definition

Schema design yeh tay karna hai ki kaun se facts saath rahenge, kaunsi key unhe dhoondhegi, aur shape baad mein bina chalte code tode kaise badlegi. Normalization har fact ek baar rakhta hai aur read par join karta hai; denormalization facts copy karta hai taaki read ko join na chahiye. Primary key row ko pehchaanti hai; partitioned store mein partition key yeh bhi tay karti hai ki row kis machine par rahegi (yeh sharding chapter mein seekhoge).

Chhota example: `author_id` rakhti post row normalized hai; wahi row `author_name` bhi copy kare toh denormalized hai. Copy feed read aasan aur rename mushkil karti hai.

### Teen shapes, ek table

| Row | Normalized | Denormalized | Access-pattern-first (NoSQL) |
| --- | --- | --- | --- |
| Shape | Ek fact, ek table, foreign keys | Copies wahan jahan reads ko chahiye | Jaani hui queries ke gird items, key pehle |
| Read ki keemat | Join current facts jodta hai | Ek row ya document, join nahi | Ek partition fetch, design se |
| Write ki keemat | Ek row update | Har copy update, ya drift qubool | Item likho; nayi query shape ko naya item chahiye |
| Consistency | Ek update ke baad har jagah current | Copies theek hone tak alag baat kar sakti hain | Items ke paar copies alag ho sakti hain |
| Kab use karein | Facts badalte hain, sawaal badalte hain, sahi hona pehle | Read-heavy, copied fact kam badle | Queries pehle se jaani hui, bahut key-based traffic |
| Aam galti | Har hot read par join | Rename hazaaron copies ke peeche | Nayi query jiska jawab key de hi nahi sakti |

Kaunsa chunein? Default mein normalize karo, naapi hui keemat par ek naam wali hot read denormalize karo, aur access-pattern-first tabhi jaao jab store maange (yeh sql-vs-nosql chapter mein seekhoge). Denormalization ek udhaar hai: reads saste hote hain, writes byaaj dete hain.

### Tables se pehle access patterns

Entities se nahi, screens aur jobs se shuru karo. Har query ki list banao: kaunsa filter, kaunsa sort, kitni baar, kitna fresh. "Author ki posts, nayi pehle" author se shuru hoti key ya index chahti hai; "id se post" id chahti hai. Jo schema apni top paanch queries ke naam nahi le sakta, woh andaaza laga raha hai.

Relational database mein nayi query ke liye baad mein index jod sakte ho (yeh indexing chapter mein seekhoge), isliye entity-first design bach jaata hai. Partitioned store mein key tay karti hai data kahan rahega; jo query usse shuru nahi hoti woh sab scan karti hai ya doosri copy maangti hai. Wahan access-pattern-first style nahi hai, query ke chalne ka ekmatra tareeka hai.

Hot row ko chhota bhi rakho. Sirf code aur long URL rakhti redirect row har click ek chhoti read mein deti hai; usi row par click counter har read ko write bana deta hai jo row lock karta hai. Counts alag stream ya table mein rahein jo ek minute peeche chal sakti hai; redirect nahi chal sakta.

### Keys: cardinality aur hot partitions

Partition key writes ko partitions mein failaaye aur query bhi serve kare. Do baatein matter karti hain: cardinality (kitni alag values) aur uniformity (traffic kitna barabar padta hai). `user_id` mein aam taur par dono hote hain. Aaj ki date ki cardinality roz ek hai: har write ek partition par, baaki khaali — hot partition. Celebrity id table mein barabar hai aur traffic mein garam, wahi failure hai.

Timestamp jaisi sequential keys range-partitioned stores mein writes naye sire par jama karti hain. Random ya hashed keys writes failaati hain lekin range scans kho deti hain. Koi key muft nahi hai; aap chunte ho kaunsi query tez hogi.

### Schema evolution aur migrations

Schemas tab badalte hain jab purana-naya code saath chalta hai, isliye har step backward compatible ho. Safe pattern expand and contract hai: naya column nullable jodo, dono shapes likhne wala code deploy karo, purani rows chhote batches mein backfill karo, reads nayi shape par le jaao, aur purana column baad ke deploy mein girao.

Ek step mein column rename ya drop karna deploy ke dauraan chalta purana code tod deta hai. Laakhon rows ek transaction mein backfill karna rows lock karta hai, replication lag badhata hai, aur roka nahi ja sakta. Beech mein pause wale chhote batches kagaz par dheeme hain aur production mein poore hote hain.

### Soft delete, imaandaari se

Soft delete row ko hatane ki jagah deleted mark karta hai (`deleted_at`). Isse undo aur audit history milti hai. Yeh har query par hamesha ka tax bhi hai: har read ko `deleted_at IS NULL` filter yaad rakhna padta hai, aur jo query bhool gayi woh deleted data screen ya search mein leak kar deti hai.

Unique constraints takraate hain: soft-deleted `a@x.com` us email ko dobara register hone se rokta hai, jab tak unique index partial na ho (indexing chapter). Dead rows storage badhaati rehti hain. Aur soft delete erasure nahi hai: data wahan hai hi. Sirf asli undo ya audit zaroorat par use karo; warna delete karo ya archive table mein daalo.

### Failure modes aur unke ilaaj

**Hot partition.** Date ya celebrity key saari writes ek partition par bhejti hai; woh throttle hota hai, cluster khaali baitha hai. Ilaaj: high-cardinality key, ya hot key ko suffix do (`celeb:1` se `celeb:8`) aur read par merge karo.

**Denormalized drift.** 30,000 posts mein copied author naam sirf user row mein badla; purani posts purana naam dikhati hain. Ilaaj: sirf woh facts copy karo jo purane chal sakte hain, ya copies tracked background job se theek karo.

**Bina seema ki embedded list.** Post document mein embedded comments bina ruke badhte hain; document bahut bada ho jaata hai aur har read saare comments ghaseet-ta hai. Ilaaj: embedded list cap karo (taaza 20), baaki post se keyed alag items rakho.

**Migration lock.** Ek vishaal `ALTER` ya backfill transaction minutes tak writes rokta hai. Ilaaj: expand-contract, batched backfill, aur jahan database support kare wahan indexes concurrently banao.

**Soft-delete leak.** Ek query deleted filter bhool gayi aur deleted user search mein wapas aa gaya. Ilaaj: filter ek data-access layer mein enforce karo, test karo, aur schedule par hard-delete ya archive karo.

**Woh key jo badal nahi sakti.** Launch par chuni partition key nayi query serve nahi kar sakti, aur re-key karna matlab saara data copy karna. Ilaaj: design ke time bhavishya ki queries imaandaari se likho aur jin shapes ko key serve nahi karti unke liye synced copy rakho.

## Example

### Estimation: copies, partitions, backfill

Copy hisaab: lagbhag 20 bytes ka author naam 2,000,000 posts mein copy karna lagbhag 40 MB jodta hai, aur rename ko har woh copy update karni padti hai jo current rehni chahiye — 2,000,000 writes tak, normalized 1 row update ke muqable. Naam post ke time jaisa reh sakta hai toh copy snapshot hai aur rename ki keemat zero hai; batao aapka matlab kaunsa hai.

Partition hisaab: maano ek partition aaram se lagbhag 1,000 writes per second leta hai (yeh kahi hui assumption hai, vendor limit nahi). Date se keyed 20,000 writes per second par ek partition saare 20,000 leta hai — aaram wali rate ka bees guna — jabki 99 khaali baithe hain. 100 partitions par barabar traffic ke saath `user_id` se keyed har partition lagbhag 200 writes per second leta hai.

Backfill hisaab: 10,000 ke batches mein 50,000,000 rows matlab 5,000 batches. 2 batches per second par yeh 2,500 seconds hai, lagbhag 42 minutes. Yeh number migration plan mein kisi ke chalane se pehle hona chahiye.

Expand-contract aur partial unique index ke liye asli SQL aisa dikhta hai. Yeh page database server nahi chalata, isliye fence ko copy-ready code samjho, live result nahi.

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

### Code mein hot partition

Yeh program date se keyed 1,000 writes bhejta hai, phir 10 partitions par user se keyed 1,000. Guess karo har case mein sabse vyast partition kitna lega.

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

Doosra program soft delete ke do tax dikhata hai: bhoola hua filter aur ruka hua re-register.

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

Pehla program: aaj ki date se keyed 1,000 writes sab partition 0 chunte hain, isliye sabse vyast partition 1,000 writes rakhta hai aur baaki nau kuch nahi. User id se keyed, ids 1 se 1,000 `id % 10` buckets mein barabar girte hain, har ek mein 100, isliye sabse vyast partition 100 rakhta hai. Wahi writes, wahi partitions; sirf key badli. Yeh 20,000-writes-per-second date-key hisaab chhote scale par hai.

Doosra program: ek user register hota hai aur soft-delete hota hai, isliye row `deleted` true ke saath maujood hai. Filter bhoolne wali query 1 gin-ti hai aur deleted user leak karti hai; filtered query 0 gin-ti hai. Email par plain unique check row ko phir bhi dhoondh leta hai, isliye re-register ruka hai (`true`). Partial-index check deleted rows ko nazarandaaz karta hai, isliye re-register allowed hai (`false`).

## Common mistakes

- Entities se tables design karna, phir pata chalna ki top query key use hi nahi kar sakti.
- Speed ke liye denormalize karna bina bataye ki rename ke baad copies kaun theek karega.
- Date, status ya country ko partition key chunna: kam cardinality, ek hot partition.
- Bina seema ki list, jaise saare comments, ek document mein embed karna.
- Column usi deploy mein rename ya drop karna jo nayi shape ki ummeed wala code bhej raha hai.
- Aadat se sab soft-delete karna, phir ek bina-filter query se deleted rows leak karna.

## Summary

- **Pehle access patterns.** Top queries filter, sort aur frequency ke saath likho; schema woh arrangement hai jo unhe serve kare, aur partitioned key baad mein saste mein theek nahi hoti.
- **Normalization default hai.** Ek fact, ek jagah, read par joins; naapi hui hot read denormalize karo aur copy repair ko byaaj maano.
- **Key ka chunaav load ka chunaav hai.** Date keys kahi hui 1,000-per-partition assumption par 20,000 writes per second ek partition par daalti hain; barabar `user_id` keys 100 partitions mein har ek ko lagbhag 200 deti hain.
- **Expand-contract se migrate karo.** Nullable jodo, dual-write karo, batches mein backfill karo (10,000 per batch aur 2 batches per second par 50,000,000 rows lagbhag 42 minutes), reads badlo, phir girao.
- **Soft delete tax hai, default nahi.** Har query filter karti hai, partial index bina unique emails takraate hain, aur data erase nahi hota; sirf asli undo ya audit zaroorat par use karo.

Aage url-shortener chapter is schema soch ko ek chhoti row par rakhega: ek code, ek long URL, aur ek counter jo redirect path par nahi baithna chahiye.

## Practice

1. Backfill ko 5,000 ke batches mein 12,000,000 rows update karni hain, 4 batches per second par. Kitne batches, aur kitna samay lagega?

:::answer
12,000,000 / 5,000 = 2,400 batches. 4 per second par yeh 600 seconds hai, theek 10 minutes. Window ka vaada karne se pehle batch size aur rate batao.
:::

2. Writes 9,000 per second aati hain. Chapter ki lagbhag 1,000 writes per second per partition assumption par date key se kya hota hai, aur 30 partitions par barabar `user_id` key se kya badalta hai?

:::answer
Date key saari 9,000 writes per second ek partition par bhejti hai, aaram wali rate ka nau guna, isliye woh throttle hoti hai. 30 partitions par barabar `user_id` key har ek ko lagbhag 300 writes per second bhejti hai, maani hui rate ke andar.
:::

3. Feed har post par author ka current naam padhti hai, aur authors kam naam badalte hain. Saathi naam har post mein copy karta hai. Design mein aur kya hona chahiye?

:::answer
Rename ke liye repair ka raasta: copies update karta tracked background job, ya saaf faisla ki purani posts purana naam snapshot ki tarah rakhenge. In dono bina copies bhatakti hain aur screens alag baat karti hain. Copy size aur rename write count estimate mein hone chahiye.
:::

4. Deleted user wahi email se dobara register nahi kar sakta, aur deleted profile search mein aa gaya. Do soft-delete tax aur har ek ka ek ilaaj batao.

:::answer
Plain unique index soft-deleted row ko phir bhi dekhta hai; sirf active rows par partial unique index se theek karo. Search query `deleted_at IS NULL` filter bhool gayi; filter ek data-access layer mein enforce karke test karo.
:::

## Interview Q&A

:::qa
Naye feature ke liye schema kaise design karte ho?
---
Bolo: "Main pehle access patterns ki list banata hoon: har query ka filter, sort, frequency aur freshness. Phir woh tables aur keys chunta hoon jo un queries ko serve karein. Partitioned store mein key tay karti hai data kahan rahega, isliye jo query key se shuru nahi ho sakti woh design ki galti hai, tuning ki problem nahi."
:::

:::qa
Normalization ya denormalization: kaunsa aur kyun?
---
Bolo: "Main default mein normalize karta hoon taaki har fact ek jagah update ho. Naam wali hot read tab denormalize karta hoon jab join ki keemat naapi ho, copied fact kam badle, ya copy snapshot ho. Keemat copy repair hai, aur main batata hoon woh kaun deta hai."
:::

:::qa
Buri partition key kya banati hai?
---
Bolo: "Kam cardinality ya teda traffic: date, status ya ek celebrity id zyadaatar writes ek partition par bhejti hai jabki baaki khaali baithe hain. Mujhe barabar traffic wali bahut si alag values chahiye, jaise user_id. Hot key majboori ho toh use suffix se shard karke read par merge karta hoon."
:::

:::qa
Production mein schema surakshit kaise badalte ho?
---
Bolo: "Expand and contract: naya column nullable jodo, dono shapes likhne wala code deploy karo, chhote batches mein backfill karo, reads badlo, phir purana column baad ke deploy mein girao. Purana aur naya code saath chalta hai, isliye har step backward compatible rehta hai."
:::

:::qa
Delete ki jagah soft-delete kab karte ho?
---
Bolo: "Sirf jab undo ya audit asli zaroorat ho. Soft delete har query par filter ka tax lagata hai, partial index bina email jaisi unique values rokta hai, aur data erase nahi karta. Warna main delete karta hoon, ya row kahin aur archive karta hoon."
:::

## Problems

Is course ke peeche ke official docs:

1. [DynamoDB partition key design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)
2. [DynamoDB NoSQL modeling](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-modeling-nosql.html)
3. [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
4. [PostgreSQL partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html)
5. [PostgreSQL indexes introduction](https://www.postgresql.org/docs/current/indexes-intro.html)
6. [DynamoDB partition key sharding](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html)

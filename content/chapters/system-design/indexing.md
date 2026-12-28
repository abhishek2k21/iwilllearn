---
title: "Indexing"
slug: indexing
section: system-design
description: "B-tree versus LSM, composite aur covering aur partial indexes, selectivity, write cost aur UUID locality, 40 million rows ke depth aur size hisaab ke saath."
tags: ["index","b-tree","lsm","uuid"]
code: java
interview:
  prompt: "A tenant orders query over 40 million rows got slow, and someone proposes indexing every column. In 90 seconds: which index do you build, and what does it cost writes?"
  junior: "I will add indexes on tenant, status, and created_at so the database can find rows quickly. More indexes should make reads faster, and storage is cheap."
  senior: "One composite index in equality-before-range order, such as tenant_id, status, created_at, optionally covering amount, so the query reads one contiguous ordered range. With fanout 200, 40 million rows need only about 4 page reads, but each index is roughly 1.28 GB at 32 bytes per entry, and 5 indexes turn 10,000 inserts per second into 50,000 extra index writes. I verify with EXPLAIN, use a partial index for a 1% pending slice, and prefer UUIDv7 over UUIDv4 to avoid scattered page splits."
---

## Why it matters

Bina thumb tabs wali dictionary ek shabd ke liye har page palatwati hai; tabs ke saath aap paas kood kar kuch entries scan karte ho. Database index wahi tabs hain: sorted side structure jo rows ki taraf ishaara karta hai, taaki lookup kuch pages chhue, poori table nahi.

Tabs muft nahi hain. Har insert ko har index mein bhi likhna padta hai, aur index khud disk aur memory leta hai. Interviewer dono numbers chahta hai: read kitna tez hua, aur har write kya deta hai. Asli job mein yeh slow queries, `EXPLAIN` output aur migration reviews mein dikhta hai.

## Definition

Index chune hue columns ki sorted copy aur har row ka pointer hai, jo database rakhta hai taaki matching rows bina table scan kiye mil jaayein. Primary key ke paas pehle se ek hai. Secondary index woh hai jo aap doosre column ya column combination ke liye jodte ho.

Chhota example: million-row users table par `WHERE email = 'a@x.com'` bina `email` index ke million rows scan karta hai, aur index ke saath kuch index pages chalta hai.

### B-tree versus LSM, ek table

Zyadaatar relational indexes B-trees hain. Bahut se write-heavy stores uski jagah LSM tree (log-structured merge tree) use karte hain. Dono ulte saude karte hain.

| Row | B-tree | LSM tree |
| --- | --- | --- |
| Write path | Sorted page wahi update; page split ho sakta hai | Memory mein append (memtable), sorted files flush, baad mein merge (compaction) |
| Read path | Root se leaf tak chalo, kuch pages, current data | Memtable aur kai files check karo; sabse nayi version jeet-ti hai |
| Write amplification | Beech ka: page splits aur random page writes | Samay ke saath zyada: compaction data baar-baar likhta hai |
| Read amplification | Kam: row tak ek raasta | Zyada: kai files check ho sakti hain, bloom filters madad karte hain (yeh bloom-filters chapter mein seekhoge) |
| Range scan | Natural: leaves sorted aur jude hain | Mumkin, lekin files ke paar merge mehenga hai |
| Kab use karein | Read-heavy, mili-juli queries, relational default | Write-heavy ingestion jahan reads zyadaatar key se hon |
| Aam galti | Random keys writes ko pages par bikhra deti hain | Compaction ka karz: merges peeche padein toh writes rukti hain |

Kaunsa chunein? Aam taur par store aapke liye chunta hai: Postgres aur MySQL indexes B-trees hain; Cassandra aur RocksDB LSM-based hain. Aapka kaam jaanna hai ki aap kaunsa bill de rahe ho — read amplification, write amplification, ya dono.

### Depth, fanout, aur lookup chhota kyun rehta hai

B-tree page mein bahut si keys hoti hain, do nahi. Woh ginti fanout hai. Fanout 200 par har level pahunchaav ko 200 guna karta hai, isliye depth dheere badhti hai: karodon rows ko bhi mutthi bhar page reads chahiye, aur upar wale levels aam taur par memory mein baithe hote hain.

Isliye "O(log n)" kam kehta hai: log ka base fanout hai, 2 nahi. Mehenga hissa chaal ke baad bikhri matching rows laana hai.

### Composite indexes: equality pehle, range baad mein

Composite index apne columns ke order mein sort karta hai: `(tenant_id, created_at)` pehle tenant se, phir har tenant ke andar time se sort karta hai. Queries leftmost prefix use kar sakti hain: `tenant_id = 7` chalta hai, `tenant_id = 7 AND created_at > X` aur behtar chalta hai, lekin akela `created_at > X` is index ko achhe se use nahi kar sakta, kyunki times sirf har tenant ke andar sorted hain.

Column order ka rule: equality columns pehle, phir zyada se zyada ek range column, phir sort columns. `(tenant_id, status, created_at)` "tenant 7, status open, nayi pehle" ko order mein ek contiguous range ki tarah serve karta hai. Order ulta karo toh wahi query kahin zyada scan karti hai. Ek achha composite index aksar kai single-column indexes ki jagah le leta hai.

### Covering aur partial indexes

Covering index mein woh har column hota hai jo query ko chahiye, isliye database sirf index se jawab deta hai aur table row kabhi nahi laata. `INCLUDE` se payload columns jodna (Postgres) index ko chauda aur writes ko mehenga karta hai, isliye hot query ko cover karo, har query ko nahi.

Partial index sirf condition se milti rows ko index karta hai, jaise `WHERE deleted_at IS NULL` ya `WHERE status = 'pending'`. Pending rows table ka 1% hain toh index lagbhag 1% size ka hai aur maintain karna tez rehta hai. Planner ke use karne ke liye query ko wahi condition kehni padti hai.

### Selectivity aur cardinality

Cardinality hai column ki kitni alag values hain; selectivity hai ek value rows ke kitne hisse se milti hai. Email ki cardinality zyada hai aur har value lagbhag ek row chunti hai: perfect index candidate. Boolean `is_active` jahan 90% rows true hain, 1,000,000 mein se 900,000 rows chunta hai; unhe index se laana scan se dheema hai, aur achha planner us index ko nazarandaaz kar dega.

Index tab madad karta hai jab jawab chhota tukda ho; zyadaatar table ho toh scan sahi plan tha.

### Write cost aur UUID locality

Har index har insert aur indexed-column update par maintain hota hai. Paanch indexes ek insert ko row plus paanch index writes banate hain; har entry disk-cache bhi leti hai. Bina use ke indexes shudh tax hain; usage statistics dekho, jo kuch nahi padhta use gira do.

Key ki shape tay karti hai inserts B-tree mein kahan girenge. Sequential ids dahine sire par append hote hain: ek garam page, behtareen cache locality. Random UUIDv4 keys kahin bhi girti hain, isliye inserts bikhre pages chhute hain, unhe split karte hain, aur cached pages bahar karte hain. UUIDv7 timestamp pehle rakhta hai, isliye nayi keys sequential ids ki tarah dahine sire ke paas sort hoti hain aur globally unique bhi rehti hain (yeh id-generation chapter mein seekhoge). Sauda: v7 lagbhag creation time bata deta hai, aur koi UUID 8-byte integer key jitna chhota nahi hai.

### Failure modes aur unke ilaaj

**Bahut zyada indexes.** Har ek har insert aur update par tax lagata hai; write throughput girta hai, reads mushkil se sudharte hain. Ilaaj: naam wali queries ke liye index karo, `EXPLAIN` se naapo, bina use ke indexes gira do.

**Kam-selectivity index.** 90%-true boolean par index planner nazarandaaz karta hai lekin writes par phir bhi maintain hota hai. Ilaaj: chhota tukda chunta composite ya partial index, ya koi index nahi.

**Galat composite order.** `(created_at, tenant_id)` "tenant 7, pichhla hafta" ko ek range ki tarah serve nahi kar sakta. Ilaaj: equality columns pehle, range column aakhir mein.

**Index use nahi hua.** Column par function (`WHERE lower(email) = ...` bina matching expression index ke), type mismatch, ya aage wildcard `LIKE '%x'` sorted order ko hara deta hai. Ilaaj: jis expression ko query karte ho use index karo, types milao, aur substring search ke liye doosri structure use karo.

**UUIDv4 fragmentation.** Random keys inserts bikhraati hain, pages split karti hain, index phulaati hain. Ilaaj: insert locality matter kare toh primary key ke liye UUIDv7 ya sequential ids.

**Purane statistics.** Planner statistics se row counts ka andaaza lagata hai; purane stats wahan scan chunte hain jahan index jeet-ta, ya ulta. Ilaaj: auto-analyze chalu rakho aur sirf query nahi, plan dekho.

## Example

### Estimation: depth, size, write cost

40,000,000 rows aur fanout 200 lo. Leaf pages: 40,000,000 / 200 = 200,000. Unke parents: 200,000 / 200 = 1,000. Agla level: 1,000 / 200 = 5. Phir ek root. Isliye lookup lagbhag 4 pages chalta hai, root se leaf, aur root aur upar wale levels lagbhag hamesha cached hote hain.

Index size: lagbhag 32 bytes per entry maano (key, pointer, overhead). 40,000,000 × 32 bytes ek index ke liye lagbhag 1.28 GB hai. Aise paanch indexes table se pehle lagbhag 6.4 GB hain.

Write cost: 5 secondary indexes ke saath 10,000 inserts per second par simple model 10,000 row writes plus 50,000 index-entry writes per second gin-ta hai. Read ki tez raftaar ko yahi bill haraana hai.

Composite, covering aur partial cases ke liye asli SQL aisa dikhta hai. Yeh page database server nahi chalata, isliye fence ko copy-ready code samjho, live result nahi.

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

### Code mein composite index

Yeh program `(tenant, day)` se sorted 12 entries rakhta hai, index leaves ki tarah, aur examined leaf entries gin-ta hai. Guess karo har query kitni examine karegi.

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

Doosra program insert locality model karta hai. Random-jaisi keys 100 pages ke beech koodti hain; time-ordered keys 10 inserts ek page par rehti hain, phir aage badhti hain.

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

Pehla program: entries tenant-dar-tenant rakhi hain, har ek ke andar days 1 se 4, bilkul `(tenant, day)` sort. Tenant 2 aur day kam se kam 3 wali query contiguous jodi (2,3) aur (2,4) se milti hai, isliye 2 entries examine karti hai aur 2 match karti hai. Akeli day 4 wali query ke paas shuru karne ko leftmost prefix nahi hai, isliye model 3 matches dhoondhne ke liye saari 12 entries examine karta hai, har tenant se ek. Wahi index, wahi data; sirf query ki shape badli.

Doosra program: 1,000 inserts. Random-jaisa page `(i * 37) % 100` pichhla page kabhi dohraata nahi (37 aur 100 ka saajha factor nahi), switches 999. Time-ordered `i / 10` har 10 inserts par badalta hai, switches 99. Model saral hai, disha asli: bikhre inserts thande pages chhute hain, ordered garam page dobara use karte hain.

## Common mistakes

- Har column ko "bas in case" index karna, phir sochna inserts dheeme kyun hue.
- Range column ko composite index mein pehle rakhna, taaki equality range ko tang hi na kar sake.
- Kam-cardinality flag ko akela index karke ummeed karna ki planner use 90% rows ke liye use karega.
- `WHERE` mein column ko function mein lapetna aur ummeed karna ki plain index milega.
- Write-heavy table par random UUIDv4 primary keys use karke page scatter ko nazarandaaz karna.
- Primary key par duplicate index jodna, jo pehle se indexed hai.

## Summary

- **Index writes dekar reads leta hai.** Sorted entries aur row pointers table scan ko kuch page reads bana dete hain, aur har insert har index maintain karta hai.
- **B-tree versus LSM amplification ka chunaav hai.** B-trees ek raaste se padhte hain aur pages wahi update karte hain; LSM trees writes append karte hain aur compaction aur multi-file reads dete hain.
- **Composite order matter karta hai.** Equality columns pehle, ek range column aakhir mein, leftmost prefix usable; `(tenant_id, created_at)` tenant-plus-time ko ek contiguous range ki tarah serve karta hai.
- **Selectivity upyogita tay karti hai.** Ek-row email lookups ko indexes pasand hain; 90%-true flag ko nahi, aur covering ya partial indexes garam tukde ko aur chhota karte hain.
- **Key ki shape locality hai.** 40,000,000 rows aur fanout 200 par lookup lagbhag 4 pages chalta hai aur ek index lagbhag 1.28 GB hai; UUIDv7 inserts ko dahine sire ke paas rakhta hai jahan UUIDv4 unhe bikhra deta hai.

Aage databases-replication chapter is data ko doosri machines par copy karega, aur poochega ki copies ke pakadne ke dauraan readers kya dekhte hain.

## Practice

1. Table mein 8,000,000 rows hain aur index fanout 200 hai. Kitne leaf pages, aur lookup lagbhag kitne levels chalta hai?

:::answer
Leaf pages: 8,000,000 / 200 = 40,000. Parents: 40,000 / 200 = 200, phir 200 / 200 = 1 root. Isliye lagbhag 3 levels, root se leaf, upar wale levels aam taur par cached.
:::

2. Index entry lagbhag 40 bytes ki hai aur table mein 25,000,000 rows hain. Ek index kitna bada hai, aur aise 4 indexes storage mein kitna lete hain?

:::answer
25,000,000 × 40 bytes = 1,000,000,000 bytes, ek index ke liye lagbhag 1 GB. Chaar lagbhag 4 GB lete hain, table se pehle, aur har ek har insert par maintain bhi hota hai.
:::

3. Queries ek `tenant_id` ke liye `status = 'open'` (rows ka 2%) filter karti hain, `created_at` se sorted. Ek index design karo aur column order samjhao.

:::answer
`(tenant_id, status, created_at)`: dono equality columns pehle, phir sort column, taaki query time order mein ek contiguous range padhe. Open rows 2% ke paas rahein toh `WHERE status = 'open'` partial index doosra raasta hai.
:::

4. Inserts 6,000 per second chalte hain aur table mein 3 secondary indexes hain. Simple model mein kitni index-entry writes per second, aur kaunsa sawaal tay karta hai ki woh keemat ke layak hain?

:::answer
6,000 × 3 = 18,000 index-entry writes per second, plus 6,000 row writes. Woh tabhi layak hain jab naam wali queries har index ko itna use karein ki read ki bachat is write aur storage keemat ko hara de; usage statistics dekho.
:::

## Interview Q&A

:::qa
B-tree index lookup ko tez kaise karta hai?
---
Bolo: "Entries zyada fanout wale pages mein sorted hain, isliye har level pahunchaav ko guna karta hai. Fanout 200 par 40 million rows ko lagbhag 4 page reads chahiye, aur upar wale levels cached rehte hain. Keemat har write par sorted structure maintain karna hai."
:::

:::qa
B-tree ya LSM tree: asli farq kya hai?
---
Bolo: "B-tree sorted pages wahi update karta hai, isliye reads ek raasta chalte hain aur writes bikhar sakti hain. LSM tree writes ko memory aur sorted files mein append karta hai, isliye writes tez hain lekin compaction data dobara likhta hai aur reads kai files check kar sakte hain. Yeh read amplification versus write amplification hai."
:::

:::qa
Composite index mein columns ka order kaise rakhte ho?
---
Bolo: "Equality columns pehle, phir zyada se zyada ek range column, phir sort columns. Index baayein se daayein sort karta hai, isliye sirf leftmost prefix search ko tang karta hai. Tenant equals, status equals, created_at range ek contiguous, ordered tukda hai."
:::

:::qa
Index kab madad nahi karta?
---
Bolo: "Jab selectivity kharaab ho: value 90% rows se mile toh scan index se laane ko hara deta hai aur planner use nazarandaaz kar deta hai. Query column ko function mein lapete ya wildcard se shuru ho tab bhi fail hota hai. Aur har bina-use ka index phir bhi writes par tax lagata hai."
:::

:::qa
Primary key ke liye UUIDv4 ya UUIDv7?
---
Bolo: "UUIDv4 random hai, isliye inserts B-tree pages par bikharte hain, unhe split karte hain aur cache locality bigaadte hain. UUIDv7 timestamp se shuru hota hai, isliye inserts sequential ids ki tarah dahine sire ke paas girte hain aur unique bhi rehte hain. Main qubool karta hoon ki v7 lagbhag creation time bata deta hai."
:::

## Problems

Is course ke peeche ke official docs:

1. [PostgreSQL indexes introduction](https://www.postgresql.org/docs/current/indexes-intro.html)
2. [PostgreSQL B-tree indexes](https://www.postgresql.org/docs/current/btree.html)
3. [PostgreSQL multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html)
4. [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html)
5. [PostgreSQL UUID type](https://www.postgresql.org/docs/current/datatype-uuid.html)
6. [DynamoDB secondary indexes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/SecondaryIndexes.html)

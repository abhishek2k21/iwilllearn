---
title: "Sharding"
slug: sharding
section: system-design
description: "Shard key ka chunav, range vs hash vs directory sharding, hot shard aur celebrity problem, resharding ki takleef, aur cross-shard joins aur transactions."
tags: [shard, shard-key, hot-shard]
code: java
interview:
  prompt: "A user table outgrew one database at 500 million rows and 20,000 writes per second. In 90 seconds, pick a shard key and explain which queries get expensive."
  junior: "We can shard the database by country or by date so data is divided among servers. Each server handles its part, and we can add more shards when data grows in future."
  senior: "I shard by user_id with hashing, because it has high cardinality, writes spread evenly, and my hot queries already carry user_id, so they route to one shard. The trade-off is email lookup and cross-user joins become scatter-gather across all shards. I avoid timestamp, which sends every new write to one hot shard, and I plan resharding with virtual shards before I need it."
---

## Why it matters

Ek library room saari kitaabein rakhta hai, jab tak shelves aur counter saturate na hon. Sharding kai rooms kholta hai aur reader ko sahi room bhejta hai — sirf tab, jab reader ko room pata ho.

Replication copies banata hai; writes nahi baantta. Jab ek leader ki disk, IOPS, ya write rate ceiling ho, data khud machines par bantna padega. Sahi kiya toh har machine ek hissa uthata hai; laparwahi se ek hissa pighalta hai, baaki khaali, aur simple queries har machine par jaati hain. Asli job mein yeh user tables aur tenant data par dikhta hai.

## Definition

**Sharding** (horizontal partitioning) ek table ki rows ko independent database nodes par baant deta hai, jinhe **shards** kehte hain. Ek **shard key** — ek column jaise `user_id` ya `tenant_id` — tay karta hai har row kis shard ki hai. Jis query mein shard key ho woh seedha ek shard par jaati hai; jis query mein shard key na ho use har shard se poochhkar jawab jodne padte hain, jise **scatter-gather** kehte hain.

Chhota example: 4 shards aur `user_id % 4` rule ke saath user 42 shard 2 par jaata hai, kyunki 42 % 4 = 2. Email se search, jab key `user_id` hai, ke paas routing ka koi clue nahi hai aur woh saare 4 shards par fail jaati hai.

Is chapter ka golden rule: **shard key hi design hai.** Wahi load balance, kaunsi queries sasti rahengi, aur growth kitni takleef degi, tay karta hai. Baaki sab usi ek chunav ke aas-paas ki bookkeeping hai.

### Rows rakhne ke teen tareeke

| Row | Range | Hash | Directory |
| --- | --- | --- | --- |
| Kaise kaam karta hai | Key ranges shards se map hoti hain: users 1–1,000,000 shard 0 par, agla million shard 1 par. | Key ka hash, ya `key % N`, shard chunta hai. | Lookup table har key ko shard se map karti hai; router use dekhta hai. |
| Kab use karein | Range scans important hon: "March ke orders" kam shards chhoote hain. | Point lookups zyada hon aur load barabar failna chahiye. | Placement flexible chahiye: ek tenant ko bina sabko rehash kiye hilao. |
| Load balance | Risky: nayi keys upar wali range mein girti hain; naya shard zyadaatar writes leta hai. | Kai keys ke liye barabar, agar key achhi faili ho. | Jo assign karo; balance tumhari zimmedari hai. |
| Aam galti | Time-based key lagbhag saare naye writes ek hot shard par bhej deta hai. | Range scans har shard par fail jaate hain; `N` badalna zyadaatar keys remap kar deta hai. | Directory ab critical infrastructure hai: tez, cached, aur kabhi galat nahi honi chahiye. |

Kaunsa chunein? High-cardinality key par hash aam default hai. Range time-series scans ke liye fit hai, agar hot newest shard maano aur ranges pehle split karo. Directory (kai logical shards, kam physical nodes) bina rehash future movement deta hai.

### Shard key chunna

Achhi shard key ki teen khaasiyat hoti hain. **High cardinality:** bahut saari alag values, taaki load fail sake — `user_id` haan, `country` aam taur par nahi. **Writes ka barabar failaav:** writes values par bantein, ek par dher na lagein; timestamp ismein fail hai kyunki har naya write sabse nayi value rakhta hai. **Tumhari hot queries mein maujood:** zyadaatar queries `user_id` se filter karti hain toh `user_id` par shard karna unhe ek shard par rakhta hai; `created_at` par shard karna un sabko faila dega.

Yeh khaasiyat ladti hain. `tenant_id` customer data saath rakhta hai, lekin bada tenant sab bigaad deta hai. `user_id` barabar failta hai lekin "tenant X ke orders" scatter-gather banata hai. Ek sahi key nahi hoti — woh hoti hai jo dominant query aur skew se mel khaaye.

### Failure modes aur unke ilaaj

**Hot shard aur celebrity problem.** Ek shard baakiyon se kahin zyada traffic leta hai: ya key values jama hon (range ka naya shard), ya ek key mashhoor ho — celebrity account ya vishal tenant. Hashing doosri kism theek nahi karta: deterministic hash us key ko har baar ek shard par bhejta hai. Ilaaj: key salt karo (`celeb_id#0`–`#9`) taaki writes bantein, maan kar ki reads tukde jodenge; ya tenant ko apne shard par alag karo. Salting read saadgi ke badle write failaav deta hai.

**Resharding ki takleef.** Raw `key % N` se 4 se 5 shards jaana zyadaatar keys remap karta hai, kyunki modulus badal gaya. Surakshit raasta pehle banta hai: kai logical shards (maan lo 1,024) 4 physical nodes par mapped rakho, badhne par poore logical shards hilao. Consistent hashing alag hamla karta hai — `N` mein ek node jodne par lagbhag `1/(N+1)` keys hilti hain (yeh consistent-hashing chapter mein seekhoge). Live resharding matlab backfill, dual-write/replay, phir cut over — flag flip kabhi nahi.

**Cross-shard joins aur transactions.** Alag shards ki tables ka join ek engine ke andar nahi chalta; do shards wale transaction ke paas local commit nahi hota. Ilaaj, pasand ke order mein: jude rows ek shard par rakho (user ke orders user ke shard par); kuch fields denormalize karo; chhota result application mein join karo. Cross-shard writes ko compensating actions wala pattern chahiye (yeh two-phase-and-saga chapter mein seekhoge). Foreign keys aur unique constraints bhi application mein enforce karo, ya design se hatao.

**Scatter-gather tail latency.** Shard key ke bina wali query saare shards mein sabse dheeme ka wait karti hai, isliye uski latency maximum hoti hai, average nahi, aur woh har jagah read capacity kharch karti hai. Ilaaj: aam alternate key ke liye secondary lookup table (`email -> user_id`), khud email par sharded, jo search ko do single-shard hops bana deti hai. Woh lookup ek aur copy hai jise updated rakhna padta hai, isliye woh peeche reh sakti hai — pichhle chapter wali replica-delay imaandaari yahan bhi hai.

**Ek shard down.** Blast radius bandha hai — 4 mein se 1 shard ke users affected, sab nahi — lekin woh poori tarah down hain, jab tak har shard ke replicas na hon. Production shards replicated hote hain; sharding aur replication judte hain, jagah nahi lete.

## Example

### Estimation: capacity aur skew

Maan lo 800 GB user data aur har second 20,000 writes hain, 4 shards par barabar bante hue. Har shard 800 / 4 = 200 GB rakhta hai aur 20,000 / 4 = 5,000 writes per second leta hai. Yahi sharding ka vaada hai, aur woh tab tak nibhta hai jab tak failaav barabar rahe.

Ab celebrity tenant 20,000 mein se 8,000 writes per second banata hai, saare shard 1 par. Baaki 12,000 barabar bante hain, 3,000 har shard par. Shard 1 ab 11,000 leta hai, baaki 3,000-3,000. Total nahi badla; ek machine padosiyon ke chaar guna load par pighal rahi hai. Wahi gap, average nahi, shard size tay karta hai.

### Code mein routing aur skew

Yeh program aath users ko `user_id % 4` se route karta hai aur ginta hai kaun kahan gira. Guess karo: kaunsi shard sabse hot hai, aur kitne users ke saath?

```java ShardRouterDemo.java run
// Routing by user_id % 4: one shard collects more users than others.
public class ShardRouterDemo {
    public static void main(String[] args) {
        int[] userIds = {1, 2, 3, 4, 5, 9, 42, 55};
        int[] counts = new int[4];
        for (int id : userIds) {
            int shard = id % 4;
            counts[shard]++;
            System.out.println("user " + id + " -> shard " + shard);
        }
        for (int s = 0; s < 4; s++) {
            System.out.println("shard " + s + " holds " + counts[s] + " users");
        }
    }
}
```

**Expected output**

```output
user 1 -> shard 1
user 2 -> shard 2
user 3 -> shard 3
user 4 -> shard 0
user 5 -> shard 1
user 9 -> shard 1
user 42 -> shard 2
user 55 -> shard 3
shard 0 holds 1 users
shard 1 holds 3 users
shard 2 holds 2 users
shard 3 holds 2 users
```

Doosra program ginta hai ki raw modulo ke neeche shard count badhne par 100 keys mein se kitni shard badalti hain.

```java ReshardDemo.java run
// Raw modulo resharding: changing N remaps most keys.
public class ReshardDemo {
    static int moved(int from, int to) {
        int count = 0;
        for (int key = 0; key < 100; key++) {
            if (key % from != key % to) {
                count++;
            }
        }
        return count;
    }

    public static void main(String[] args) {
        System.out.println("4 -> 5 shards: " + moved(4, 5) + " of 100 keys move");
        System.out.println("4 -> 8 shards: " + moved(4, 8) + " of 100 keys move");
    }
}
```

**Expected output**

```output
4 -> 5 shards: 80 of 100 keys move
4 -> 8 shards: 48 of 100 keys move
```

## Dry run

Route karo: 1, 5, 9 shard 1 par; 2, 42 shard 2 par; 3, 55 shard 3 par; 4 shard 0 par. Counts [1, 3, 2, 2] hain. Aath users mein yeh chhote sample ka jama hona hai, toota hash nahi; lakhon faili ids par counts barabar hote hain. Celebrity problem alag hai: perfect counts par bhi ek user ka traffic shard par haavi ho sakta hai.

Resharding mein 4 → 5 jaana 80 keys hilata hai, kyunki `key % 5` kam hi `key % 4` ke barabar hota hai. Dugna 4 → 8, 48 hilata hai: remainder mod 8, 4 se kam wali rehti hain, baaki hilti hain. Exactly aadha nahi hai kyunki 100, 8 ka multiple nahi hai — residues 0–3, 13-13 baar aate hain (extra keys 96–99), isliye 52 keys rehti hain aur 48 hilti hain. Modulo ke liye "ek shard jodna" takleef wala case hai — wahi jise consistent hashing ya logical shards naram karte hain: wahan 4 mein ek node jodne par lagbhag 1/5 keys hilti hain, 4/5 nahi.

## Common mistakes

- Timestamp ya auto-increment id range par shard karna, taaki har naya write sabse nayi shard par gire.
- Bahut jaldi shard karna: indexes, caching, read replicas, aur badi machine khatm hone se pehle tumne woh operational takleef khareed li jiski capacity tumhe chahiye hi nahi thi.
- Maan lena ki joins, foreign keys, aur unique constraints shards ke paar ab bhi chalte hain.
- Bina logical-shard layer ke `key % N` plan karna, phir pata chalna ki growth matlab zyadaatar data hilana hai.
- Bhoolna ki har shard ko ab bhi replicas, backups, aur schema migrations chahiye — ab shard count se guna hokar.
- `country` jaisi low-cardinality key chunna aur pata chalna ki teen shards lagbhag sab kuch rakhe hain.

## Summary

- **Shard key hi design hai.** High cardinality, writes ka barabar failaav, aur tumhari hot queries mein maujoodgi tay karti hai ki sharding madad karega ya nahi.
- **Range, hash, directory alag trade karte hain.** Range scans serve karta hai lekin sabse nayi shard garam karta hai; hash point lookups failata hai; directory flexible placement deta hai, critical lookup infrastructure ki keemat par.
- **Hot shards ki do wajah hain.** Jama hui key values, aur ek celebrity key jise koi hash nahi faila sakta — use salt karo ya alag karo.
- **Growth pehle se plan honi chahiye.** Raw modulo 4 → 5 shards jaane par 100 mein se 80 keys hilata hai; logical shards ya consistent hashing kahin kam hilate hain.
- **Cross-shard features kho jaate hain, phir dobara bante hain.** Joins aur transactions co-location, denormalization, application joins, ya saga-style coordination ban jaate hain.

Agla, consistent-hashing chapter woh ring dikhata hai jo ek node jodne par sirf lagbhag `1/(N+1)` keys hilata hai.

## Practice

1. `user_id % 4` ke saath 4 shards hon toh user 71 kis shard ka hai? Raw modulo se 5 shards par badho toh user 71 kahan jaata hai?

:::answer
71 % 4 = 3, isliye shard 3. 5 shards ke saath 71 % 5 = 1, isliye shard 1 — user 71 ki rows hilni padengi, us growth step mein har 100 keys mein se 80 ki tarah.
:::

2. Kul writes har second 30,000 hain, 6 shards par, barabar bante hue, bas ek tenant shard 2 par 9,000 writes per second banata hai. Shard 2 kitna load uthata hai, aur baaki kitna?

:::answer
Baaki 21,000 writes barabar bante hain: 21,000 / 6 = 3,500 har shard par. Shard 2, 9,000 + 3,500 = 12,500 writes per second uthata hai; har doosri shard 3,500 uthata hai.
:::

3. Tumhari table `user_id` par sharded hai, lekin support din bhar users ko email se search karta hai. Tum kya banaoge, aur woh kaunsi nayi problem laata hai?

:::answer
Ek lookup table jo `email -> user_id` map kare, email par sharded, taaki search scatter-gather ki jagah ek hop lookup tak aur ek hop user ke shard tak ho. Lookup ek copy hai jise email badalne par update karna padta hai aur woh peeche reh sakti hai, isliye use replica jaisi hi dekhbhaal chahiye.
:::

4. Hashing celebrity hot shard ko kyun nahi theek karta, aur do standard ilaaj kya hain?

:::answer
Deterministic hash ek hi key ko hamesha ek hi shard par bhejta hai, isliye celebrity ka traffic wahi jama hota hai, key counts kitne bhi barabar hon. Key ko suffix wale tukdon mein salt karke writes failao (reads phir jodte hain), ya us tenant ko dedicated shard par alag kar do.
:::

## Interview Q&A

:::qa
Achhi shard key kya banati hai?
---
Say: "High cardinality taaki load fail sake, writes uski values par barabar aayein, aur woh meri sabse hot queries mein aaye taaki woh ek shard par route hon. Timestamp failaav test mein fail hai aur country cardinality mein. Main key ko dominant query se milata hoon aur woh queries maan leta hoon jinhe woh mehengi banati hai."
:::

:::qa
Range, hash, ya directory sharding?
---
Say: "Achhi faili key par hash point lookups ke liye mera default hai. Range range scans serve karta hai lekin sabse nayi range hot shard ban jaati hai. Directory ya logical-shard map lookup infrastructure ki keemat leta hai aur flexible placement aur naram growth deta hai. Query pattern tay karta hai, aadat nahi."
:::

:::qa
Zyadaatar data hilaye bina 4 shards se 5 par kaise badhte ho?
---
Say: "Raw key modulo N se nahi — woh lagbhag 80 percent keys hilata hai. Main pehle kai logical shards mein baantta hoon jo physical nodes par mapped hon, phir poore logical shards hilata hoon, ya consistent hashing use karta hoon jahan ek node jodne par lagbhag ek-panchwaai keys hilti hain. Move khud backfill, changes replay, phir cut over hai."
:::

:::qa
Sharding ke baad joins aur transactions ka kya hota hai?
---
Say: "Cross-shard joins database engine se bahar nikal jaate hain, isliye main jude rows saath rakhta hoon, chhote fields denormalize karta hoon, ya chhote results ke liye application mein join karta hoon. Cross-shard writes ek local commit kho dete hain aur unhe compensating actions ke saath saga-style coordination chahiye. Sharding un features ko write scale ke badle deta hai."
:::

:::qa
Shard karne se kab mana karte ho?
---
Say: "Jab tak indexes, query fixes, caching, read replicas, aur badi machine sach mein khatm na ho jaayein. Sharding backups, migrations, aur failure modes ko shard count se guna kar deta hai. Main tab shard karta hoon jab ek leader ki write ya storage ceiling naapi hui ho, dari hui nahi."
:::

## Problems

Is course ke peeche ke official docs:

1. [PostgreSQL table partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
4. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
6. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)

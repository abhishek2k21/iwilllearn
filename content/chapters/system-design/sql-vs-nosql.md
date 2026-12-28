---
title: "SQL aur NoSQL"
slug: sql-vs-nosql
section: system-design
description: "Relational, document, key-value, wide-column aur graph stores ka access pattern, joins, transactions aur scaling par muqabla, join-versus-embed hisaab ke saath."
tags: ["sql","nosql","postgres","jsonb"]
code: java
interview:
  prompt: "An orders screen lists 100 orders with buyer names, product names get renamed, and money moves between accounts. In 90 seconds: SQL, document store, or both, and why?"
  junior: "NoSQL scales and SQL does not, so embed buyer and product data in every order document. Reads become one lookup and there is no schema to manage."
  senior: "Choose by access pattern. A SQL join lists 100 orders with buyer names in 1 query, embedding also reads in 1, but a naive app-side join makes 101 queries; embedding loses on writes, because renaming a product copied into 50,000 order documents needs 50,000 updates versus 1 row, and 10,000,000 copies of a 20-byte name add about 200 MB. Keep joins, ad-hoc queries and multi-row money transactions relational, use document or key-value stores for one known key path, consider Postgres JSONB as the middle path, and embed only snapshots that may stay old."
---

## Why it matters

Ek school office har fact ka alag register rakhta hai: student, fee, receipt, roll number se mila kar. Doosra har student ki ek folder rakhta hai, saari slips usi mein. Pehla har naya sawaal registers mila kar jawab deta hai; doosra ek folder kholta hai, lekin naam badle toh har copy wali folder theek karni padti hai.

SQL versus NoSQL ka faisla bilkul yahi tasveer hai. Galat chunaav har screen par keemat leta hai: ya woh joins jo chahiye nahi the, ya woh copies jinhe haath se sync rakhna padta hai. Interviewer "NoSQL scale karta hai, SQL nahi" nahi sunna chahta; woh line jhoothi hai aur use pata hai. Woh aapke access patterns, transaction ki zaroorat aur har shape ki keemat sunna chahta hai. Asli job mein yeh orders, profiles, sessions aur feeds ke liye store chunte waqt dikhta hai.

## Definition

Relational (SQL) database facts ko tables ki rows aur columns mein rakhta hai, ek fact ek jagah, aur query ke time tables ko join karta hai. NoSQL ek database nahi hai; woh stores ka parivaar hai — document, key-value, wide-column aur graph — jo aam taur par general joins chhod kar ek jaane hue access path ko tez aur partition karne layak banata hai. Chunaav isse hota hai ki data kaise padha aur likha jaata hai, fashion se nahi.

Chhota example: buyer ka naam dikhane wali order screen SQL mein `orders` ko `users` se join kar sakti hai, ya ek order document padh sakti hai jismein naam pehle se embedded hai. Join current data padhta hai; embed ek copy padhta hai.

### Paanch families, ek table

Table ko column se padho. Har family ek alag shape hai, doosri ka behtar ya badtar version nahi.

| Row | Relational (SQL) | Document | Key-value | Wide-column | Graph |
| --- | --- | --- | --- | --- | --- |
| Shape | Tables, rows, foreign keys | Id ke neeche nested documents | Ek key par ek opaque value | Partition-keyed rows, sparse columns | Properties wale nodes aur edges |
| Query ki taakat | Joins, aggregates, ad-hoc sawaal | Documents fetch ya filter; limited joins | Sirf exact key se get ya put | Ek partition, uske andar sorted | Traversals: doston ke dost |
| Transactions | Multi-row ACID iska ghar hai | Per document atomic; kuch stores mein multi-document, limits ke saath | Aam taur par per key atomic | Aam taur par per row ya partition atomic | Store par depend karta hai |
| Scaling ki kahani | Badi machine, replicas, phir sharding (yeh sharding chapter mein seekhoge) | Document key se partition | Key se partition; failaana sabse aasan | Row key se partition; bahut zyada writes | Partition sabse mushkil; edges machines paar karte hain |
| Schema | Declared; database enforce karta hai | Flexible; app shape enforce karta hai | Value ke andar koi nahi | Flexible columns; key hi schema hai | Flexible properties |
| Aam galti | Ek primary saari writes le le | Copies bhatak jaayein; bina plan ke queries | Woh query jo key se nahi hai | Bure key se hot partition | Simple lookups jo table saste mein karta hai |

Kaunsa chunein? Relational se shuru karo, jab tak koi naam wala pattern use tode na: single-key traffic jo ek primary na sambhale, sach mein badalti shape, ya traversal. "Kabhi scale karna pad sakta hai" woh pattern nahi hai.

### Scaling, imaandaari se

Dono scale karte hain, alag tareeke se. Relational reads replicas se scale hote hain (yeh databases-replication chapter mein seekhoge); writes badi machine se, phir sharding se, jiski keemat cross-shard joins aur transactions hain. Partitioned NoSQL pehle din se writes faila deta hai, lekin sirf apni partition key ke saath: doosri queries scan karti hain, har partition par jaati hain, ya aapke maintain kiye index par nirbhar hain.

Imaandaar line: NoSQL query ki aazaadi dekar partition-first scaling leta hai; SQL aazaadi rakhta hai aur extreme writes par zyada mehnat karata hai. Bahut se systems dono chalate hain: orders-paise ke liye SQL, sessions ke liye key-value, traversal ke liye graph.

### Joins, embedding aur duplication

Join read ke time current facts jodta hai, isliye naam badla user ek row update ke baad har jagah sahi dikhta hai. Embedding fact ko har document mein copy kar deta hai: read ek fetch hai, lekin copy ek snapshot hai jo baad ke updates nahi dekhti, jab tak aap har copy dobara na likho.

Dono muft nahi hain. Naive app-side join sabse bura hai: 100 orders lao, har ek ke liye user query karo, aur 1 query 101 ho gayi. SQL join database ke andar 1 query mein mila deta hai; embedded document 1 read mein jawab deta hai lekin writes aur storage par keemat leta hai (hisaab Example mein hai).

Ek baat embedding ko aksar bachaati hai: kuch copies snapshot honi hi chahiye. Order woh price aur naam rakhe jo khareed ke time tha, product badalne ke baad bhi. Woh copy purana data nahi, history hai.

### Transactions aur consistency

Multi-row transaction saare changes commit karta hai ya ek bhi nahi: debit, credit, aur beech mein crash dono ko rollback kar deta hai. Relational databases yeh tables ke paar default mein dete hain. Zyadaatar NoSQL stores mein mazboot guarantee tang hai — ek document, key ya row — aur cross-key atomicity limited, dheemi ya gayab hai, isliye app ko partial writes khud theek karne padte hain (yeh two-phase-and-saga chapter mein seekhoge).

Reads bhi alag hain: ek primary writer ko uska apna write turant dikhata hai; replicated store thodi der purani copy de sakta hai, jab tak aap mazboot read ki keemat na do (yeh consistency chapter mein seekhoge). Paise mazboot guarantee khareedte hain; like counter aam taur par nahi.

### Postgres JSONB kab kaafi hai

Postgres ek column mein JSONB document rakhta hai, uske andar index karta hai, aur table ke saath join aur transact bhi karta hai. Yeh aam beech wale case ko sambhalta hai: zyadaatar relational data, ek flexible hissa, jaise per-category product attributes.

JSONB tab kaafi hai jab flexible hissa apni row ke saath padha-likha jaaye, queries relational columns se shuru hon, aur ek primary plus replicas writes sambhal lein. Partition-first, bahut zyada write volume par yeh kaafi nahi rehta. JSONB ke fail hone se pehle doosra database jodna ek sync problem khada kar deta hai jo pehle tha hi nahi.

### Failure modes aur unke ilaaj

**Bina plan ki query.** Aapne order screen ke liye embed kiya; baad mein support poochta hai "is mahine Pune ke orders", aur store scan karta hai ya app haath se join karta hai. Ilaaj: pehle asli queries ki list banao, admin aur reporting samet; reporting SQL ya synced copy par rakho.

**Copy drift.** 50,000 documents mein naam kuch jagah badla, kuch jagah reh gaya; screens alag baat karti hain. Ilaaj: sirf woh snapshot embed karo jo purana chal sakta hai, jo fact current rehna chahiye use reference karo, aur copies tracked background job se update karo.

**Partial cross-key write.** Debit safal, credit crash, paisa gayab (doosra program). Ilaaj: paise ke liye ek transaction, ya compensation idempotent retries ke saath (idempotency chapter).

**Hot partition.** Aaj ki date ya ek celebrity id key ban jaaye toh saara load ek partition par jaata hai. Ilaaj: high-cardinality key, ya hot key ko suffix se shard karo (schema-design chapter).

**Schema-less kachra.** Field aaj string, kal number; readers purani shapes par crash hote hain. Ilaaj: app mein validate karo, documents version karo.

**Single-primary saturation.** Writes ek primary par queue hote hain; latency badhti hai. Ilaaj: pehle barbaadi hatao (indexes, lambe transactions), reads ke liye replicas, hot reads cache karo (caching chapter), measurements kahein tab shard karo.

## Example

### Estimation: join versus embed

Buyer ke naam ke saath 100 orders ki list: SQL join 1 query hai; embedded document list 1 read hai; naive app-side join 1 + 100 = 101 queries hai. Naive version hi ekmatra saaf galat hai.

Write side: 50,000 documents mein embedded naam badalna 50,000 updates hai, SQL ke 1 row update ke muqable. 20-byte naam 10,000,000 orders mein lagbhag 200 MB copies jodta hai. Embedding tab jeet-ta hai jab reads baar-baar hon, copied fact kam badle, ya copy snapshot honi ho. Woh tab haarta hai jab fact aksar badle aur har jagah current chahiye ho.

Join ke liye, aur JSONB beech wale raaste ke liye, asli SQL aisa dikhta hai. Yeh page database server nahi chalata, isliye fence ko copy-ready code samjho, live result nahi.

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

### Code mein join versus embed

Yeh program dono shapes ko maps se model karta hai. Guess karo: Asha ke naam badalne ke baad har shape ko kitne updates chahiye?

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

Doosra program dikhata hai ki cross-key writes mushkil hissa kyun hain. Transfer ek document debit karta hai, phir credit se pehle crash ho jaata hai. SQL version poora transaction rollback kar deta hai.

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

Pehla program: orders 101, 102, 104 Asha ke; 103 Ravi ka. Har order par ek lookup 4 gin-ta hai — 101-query join ka chhota version. Embedded list mein "Asha" 3 baar hai, isliye rename SQL mein 1 row update, embedded mein 3 document updates: 50,000-copy hisaab chhote scale par.

Doosra program: A=1000, B=500, total 1500. Two-key debit commit karta hai (A=900), credit se pehle crash hota hai, B 500 rehta hai, total 1400: 100 gayab. Transaction dono values stage karta hai, ek bhi commit nahi karta, isliye 1000 aur 500 bane rehte hain aur total 1500 rehta hai.

## Common mistakes

- "NoSQL scale karta hai, SQL nahi" kehna: dono scale karte hain, alag dishaon mein aur alag keemat par.
- Flexibility ke liye document store chunna, phir woh joins aur reports maangna jo bina scan ke nahi hote.
- Woh fact embed karna jo har jagah current rehna chahiye, phir har rename ke baad copy drift ke peeche bhaagna.
- Join app code mein ek-ek row karke karna: 100 orders chupchaap 101 queries ban jaate hain.
- Flexible schema ko no schema samajhna: shape phir bhi hai, ab har reader use enforce karta hai.
- Paise do alag writes se keys ke paar bhejna, beech ke crash ka koi compensation plan bina.

## Summary

- **Access pattern se chuno.** Joins, ad-hoc queries aur multi-row transactions ke liye relational; ek jaane hue key path ke liye document, key-value ya wide-column; traversals ke liye graph.
- **Scaling ek sauda hai, slogan nahi.** NoSQL shuru se key se partition karta hai aur query ki aazaadi deta hai; SQL aazaadi rakhta hai aur extreme write volume par replicas, phir sharding maangta hai.
- **Embedding keemat writes par daalta hai.** Join ki jagah ek read, lekin rename ke liye 50,000 copies aur 10,000,000 orders par lagbhag 200 MB dohre naam; purchase price jaise snapshots achha case hain.
- **Atomicity ki ek seema hai.** SQL rows ke paar transact karta hai; zyadaatar NoSQL stores ek document, key ya row ki guarantee dete hain, isliye cross-key writes ko compensation design chahiye.
- **JSONB beech ka raasta hai.** Postgres ke andar flexible attributes joins aur transactions bachaate hain; doosra store tabhi jodo jab naapa hua access pattern maange.

Aage indexing chapter dikhayega ki ek extra structure lookup ko tez kaise karta hai, aur har insert uske liye kya deta hai.

## Practice

1. Ek screen buyer ke naam ke saath 250 orders dikhati hai. Naive app-side join kitni queries chalata hai, aur SQL join kitni?

:::answer
Naive: 1 + 250 = 251 queries. SQL join database ke andar milata hai: 1 query. Embedded documents bhi 1 read mein jawab dete hain, copies ki keemat par.
:::

2. Seller ka naam 12,000 product documents mein embedded hai aur seller naam badalta hai. Har shape ko kitne updates chahiye, aur zero updates kab theek hai?

:::answer
Embedded: 12,000 updates; relational: 1 row update, joins naya naam padhte hain. Zero sirf jaanboojh kar rakhe snapshot ke liye theek hai, jaise purani invoice par naam.
:::

3. Aapka app relational hai, lekin har product category ke attributes alag hain. Saathi products ke liye alag document database chahta hai. Aap pehle kya sujhaoge, aur kyun?

:::answer
Postgres mein JSONB attributes column, un filters par indexed jo aap sach mein chalate ho. Orders ke saath joins aur transactions bane rehte hain, do stores ka sync nahi. Bahar tabhi jaao jab naapa hua pattern ek primary tode.
:::

4. Kaunsi family kis zaroorat ke liye hai: token se session lookup, "doston ke dost jinhone yeh like kiya", aur sheher ke hisaab se monthly sales report?

:::answer
Session: key-value, ek exact-key get. Doston ke dost: graph traversal. Grouped report: relational filters aur aggregates.
:::

## Interview Q&A

:::qa
Naye product ke liye SQL ya NoSQL: faisla kaise karte ho?
---
Bolo: "Main pehle access patterns ki list banata hoon: queries, writes, aur kya saath commit hona chahiye. Joins, ad-hoc reporting ya multi-row transactions chahiye toh relational se shuru karta hoon. NoSQL family tab chunta hoon jab ek key path us volume ya shape par haavi ho jise SQL buri tarah sambhalta hai."
:::

:::qa
Kya NoSQL SQL se behtar scale karta hai?
---
Bolo: "Slogan ke roop mein nahi. Partitioned NoSQL writes ko key se shuru se failata hai lekin general joins chhod deta hai. SQL reads ko replicas se aur writes ko bade primary se scale karta hai, phir asli keemat par sharding. Sawaal yeh hai ki mera access pattern kaunsi keemat de sakta hai."
:::

:::qa
Data document mein kab embed karte ho, reference kab?
---
Bolo: "Main tab embed karta hoon jab data saath padha jaaye, kam badle, ya snapshot rehna ho, jaise placed order par price. Jab fact har jagah current chahiye toh reference karta hoon, kyunki rename tab har copy dobara likhne ki jagah ek row update hai."
:::

:::qa
NoSQL store mein write do keys par jaaye toh kya tootta hai?
---
Bolo: "Atomicity aam taur par ek document ya key par rukti hai, isliye debit aur credit ke beech crash partial write chhod deta hai. Main ya toh woh data ek transaction mein rakhta hoon, ya idempotent retries ke saath compensation design karta hoon. Paise ki harkat par main mazboot guarantee khareedta hoon."
:::

:::qa
Document database ki jagah Postgres JSONB kab kaafi hai?
---
Bolo: "Jab data zyadaatar relational ho aur sirf ek hissa flexible ho, jaise per-category product attributes. JSONB joins aur transactions bachaata hai aur index ho sakta hai. Doosra store tabhi jodta hoon jab naapa hua pattern, jaise bahut zyada partition-first writes, ek primary tode."
:::

## Problems

Is course ke peeche ke official docs:

1. [PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html)
2. [PostgreSQL JSONB and GIN indexes](https://www.postgresql.org/docs/current/gin.html)
3. [DynamoDB NoSQL design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-modeling-nosql.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)
6. [Redis sorted sets](https://redis.io/docs/latest/develop/data-types/sorted-sets/)

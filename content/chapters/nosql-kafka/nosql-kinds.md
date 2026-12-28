---
title: "NoSQL ke chaar roop"
slug: nosql-kinds
section: nosql-kafka
description: "Document, key-value, wide-column, aur graph alag sawal ke liye hain. Shape sawal se chuno."
tags: ["nosql", "document", "key-value", "graph"]
code: none
template: concept
interview:
  prompt: "You must store product catalogs, sessions, per-user event history, and friend-of-friend recommendations. In 90 seconds: which NoSQL shape for each and what question decides?"
  junior: "NoSQL means no schema, so I will pick MongoDB for all four. It stores JSON, which can represent catalog, session, events, and friends equally well."
  senior: "Name the daily question first, then the shape, then the product. Catalog is one JSON record read whole, so document with findOne filtering on fields. Session is one key to one value with TTL, so key-value GET, which cannot search inside the value. Per-user events are many rows under one key in time order, so wide-column with partition key picking the node and clustering ordering rows. Friend-of-friend is a relationship traversal, so graph edges with MATCH, but a graph is waste for a simple key lookup. One store for all four forces one question into the wrong shape."
---

## Why it matters

Har tarah ka data relational tables aur joins mein aasani se nahi baithta. Login session ek key se milta hai, restaurant menu ek hi record mein rehta hai, aur dosti ya connections edges ke zariye chalte hain. Galat shape chunne par aapko poori list scan karni padti hai, jabki sahi shape par wahi query seedhi aur tez ho jaati hai. Interviews mein chaaron NoSQL shapes aur ek galat use-case ke baare mein poocha jaata hai, aur asli kaam mein naye feature ke liye pehle data shape chuna jaata hai aur product ka naam uske baad aata hai.

## Definition

Ek analogy se shuru karte hain: almari mein kapde teh karke rakhna, khaane ki thali ek saath sajana, aur doston ka jaal — teeno alag sajawat hain kyunki nikaalne ka tareeka alag hai. Database mein bhi pehle yeh tay hota hai ki data kis sawal se nikaaloge, use *access pattern* kehte hain. Shape usi sawal ke hisaab se banti hai, product ka naam sabse baad mein aata hai.

NoSQL ka matlab hai aise data models jo har sawal ko table join mein baandhne ke bajay access pattern ke hisaab se data rakhte hain. Iske chaar common shapes hain: *document*, *key-value*, *wide-column*, aur *graph*. Document ek JSON jaisa record hai (jaise menu aur uski prices), key-value ek key ko ek value se jodta hai (jaise session ID se user ID), wide-column ek partition key ke neeche ordered rows rakhta hai, aur graph nodes aur edges ko store karta hai.

Chhote example se samjhein: `{ "name": "thali", "price": 180 }` ek document hai, jabki `session:s1` se `user42` ek key-value entry hai.

## How it works

### Document ek record hai

Document database collections mein documents rakhta hai, jahan ek hi document ke andar nested fields aur arrays aa sakte hain. Annapurna ka idli-dosa menu ek hi document mein fit ho jaata hai kyunki woh chhota hai aur sirf usi restaurant ka hai—isliye `findOne` bina kisi join ke ek hi read mein poora record le aata hai.

Document tab dikkat deta hai jab kai documents ek hi shared fact ko duplicate karte hain: agar aap shehar ka naam sau restaurants mein copy kar dein, to rename karne par sau jagah likhna padega. Isliye shared data ko alag collection mein rakh kar ID se point karein (jo agle chapter mein hai), aur document tab chunein jab ek screen ek poora record padhti ho.

### Key-value ek slot hai

Key-value store ek key ko seedha ek value se jodta hai, isliye sessions, caches, aur counters yahan sabse tez chalte hain. `GET session:s1` seedha `user42` laata hai bina beech ke fields query kiye. Aap value ke andar apna structure rakh sakte hain, par store use sirf bytes ki tarah rakhta hai aur andar ka structure nahi samajhta.

Key-value tab galat choice hai jab aapko `city = Pune` jaisi condition par keys dhoondhni hon. Yeh store sirf key se value tak jaata hai—value ke andar search, range queries, joins, ya reports ke liye doosra shape chahiye.

### Wide-column aur graph

Wide-column store partition key se node chunta hai aur clustering columns se us partition ki rows ko order karta hai, jo time-series aur bade event streams ke liye best hai. Ismein joins kamzor hote hain, isliye agar aapka sawal kai tables ko jodna hai to yeh sahi nahi hai; Cassandra isi family ka hissa hai jiska CQL aage aayega.

Graph database relationships dikhane ke liye nodes aur edges rakhta hai—sawal yeh hota hai ki kaun kis se juda hai. `MATCH (a)-[:ORDERED]->(b)` seedha connections par chalta hai jabki table mein yahi sawal kai joins maangta hai, isliye graph tabhi lein jab relationships hi main data hon, na ki menu ki price ke liye.

| | Document | Key-value | Wide-column | Graph |
| --- | --- | --- | --- | --- |
| Kya hai | JSON jaisa record | Ek key, ek value | Partition ki ordered rows | Nodes aur edges |
| Syntax | `findOne` | `GET key` | `SELECT` partition key se | `MATCH` edge |
| Kab use karo | Ek screen, ek record | Session, cache, counter | Bahut events, ek key | Rishte ka sawal |
| Speed ya memory | Ek read mein poora document | Ek key seedha | Ek partition seedha | Neighbours seedhe |
| Common pitfall | Shared fact copy kar dena | Value ke andar search | Join maangna | Menu ko graph bana dena |

Kaun sa chunoon? Jo sawal roz chalta hai, uski shape lo. Product ka naam us shape ke baad aata hai.

### Failure modes aur bachaav

Access pattern pehle na likhna sabse badi galti hai. Table ya collection pehle bana liya, sawal baad mein aaya, to har read poori list scan karti hai. Hisab dekho: 1,00,000 sessions mein se ek dhoondhna scan mein 1,00,000 records padhta hai, jabki `GET session:s1` seedha ek key par jaata hai. Bachaav simple hai: pehle roz wale 3-4 sawal aur unki command likho, phir shape chuno.

Har shape ka apna failure hai. Document mein shared fact copy karne se rename par sau jagah likhna padta hai; bachaav reference hai, jo agle chapters mein hai. Key-value mein value ke andar search maangna scan ban jaata hai; bachaav hai ki search wala sawal document ya table ko do — haan, kuch key-value stores search ke alag module dete hain, par woh core `GET` ka kaam nahi hai. Wide-column mein join wala sawal har node se poochta hai; bachaav hai har roz wale sawal ke liye alag table banana, kyunki yahan table query ke hisaab se banti hai. Graph mein bina limit ke traversal phat sakta hai: har node ke 10 dost hon to 3 kadam mein 10 x 10 x 10 = 1,000 nodes aa jaate hain. Bachaav hai depth aur result par limit lagana.

Ek aur sach: NoSQL ka matlab "schema nahi hai" nahi hota. Schema code aur data ki shape mein chhupa hota hai. Galat shape ka data ek baar likh gaya to use badalna har purane record ko chhoota hai, isliye pehla design sawal se banta hai.

## Example

Neeche chaar shapes ke asal commands hain. Pehle socho kaun sa sawal kis command se seedha hota hai.

Document. `mongosh` mein ek restaurant aur uska menu.

```javascript
db.restaurants.insertOne({
  _id: "r1",
  name: "Annapurna",
  menu: [
    { name: "idli", price: 40 },
    { name: "dosa", price: 70 }
  ]
})
db.restaurants.findOne({ _id: "r1" }, { name: 1, menu: 1 })
```

Sample result:

```output
{
  _id: "r1",
  name: "Annapurna",
  menu: [
    { name: "idli", price: 40 },
    { name: "dosa", price: 70 }
  ]
}
```

Key-value. `redis-cli` session ko ek string mein rakhta hai.

```sh
SET session:s1 user42
GET session:s1
```

```output
OK
user42
```

Wide-column. Partition key `user_id` hai. Clustering `event_time` rows ko order karti hai.

```cql
CREATE TABLE lesson.events (
  user_id text,
  event_time timestamp,
  action text,
  PRIMARY KEY ((user_id), event_time)
);
```

Graph. Kaun si customer ne kaun sa order kiya.

```cypher
MATCH (c:Customer {id: "u1"})-[:PLACED]->(o:Order)
RETURN o.id
```

```output
o1
```

`findOne` poora menu ek read mein laata hai. `GET` sirf session ki value laata hai. CQL table ek partition ke events ke liye banti hai. `MATCH` rishte ko follow karti hai. Chaaron commands alag sawal poochti hain.

Khud try karo. Login session ko document collection mein kyun nahi rakhte, jabki menu ko rakhte hain?

:::answer
Session ek key se ek user id maangta hai. `GET session:s1` seedha hai. Menu ek screen par naam aur prices ek saath maangta hai, isliye document theek hai. Session ko document banaoge to aap ek key ke liye poora query language khol rahe ho.
:::

## Common mistakes

- Product ka naam pehle bolna aur shape baad mein sochna.
- Shared shehar ka naam har document mein copy kar dena.
- Key-value store se `city = Pune` dhoondhna.
- Events ki lambi list ko graph bana dena.
- Naye project par chaar databases ek saath khol dena.

## Summary

- **Chaar shapes.** Document, key-value, wide-column, aur graph alag sawal ke liye hain.
- **Document.** Ek screen ek JSON record padhti hai, jaise Annapurna ka menu.
- **Key-value.** `GET session:s1` seedha `user42` deta hai. Value ke andar search nahi hota.
- **Wide-column.** Partition key node chunti hai. Clustering us partition ki rows ko order karti hai.
- **Graph.** `MATCH` edges follow karti hai. Rishte ka sawal yahan seedha hai.

Agla chapter Document aur embed hai, jahan chhota menu document ke andar rahega aur shared city id se judi hogi.

## Practice

1. Ek OTP sirf 5 minute zinda rehta hai aur phone number se milta hai. Ek blog post title, body aur tags ke saath ek screen par khulta hai. Dono ki shape aur command batao.

:::answer
OTP key-value hai: `SET otp:98765 482913 EX 300`, phir `GET otp:98765`. Ek key, ek value, aur expiry khud saaf karti hai. Blog post document hai: ek `findOne` title, body aur tags ek saath laata hai. OTP ko document banana ek key ke liye poora query bojh hai.
:::

2. "Mere doston ke dost jo Pune mein hain" — yeh sawal kis shape mein seedha hai, aur bina limit ke kya bigad sakta hai?

:::answer
Graph mein, kyunki sawal rishte par chalta hai: dost se dost tak edge follow hota hai. Bina limit ke har kadam nodes ko guna kar deta hai — 10 doston wale 3 kadam 1,000 nodes tak ja sakte hain. Depth aur result dono par limit lagao.
:::

## Interview Q&A

:::qa
NoSQL ka matlab kya hai?
---
Har sawal table join nahi maangta. Chaar common shapes hain: document, key-value, wide-column, aur graph. Aap pehle roz wala sawal bolte ho, phir shape, phir product ka naam. Ek hi database har sawal ke liye theek nahi hota.
:::

:::qa
Document aur key-value mein farak kya hai?
---
Document ek JSON record hai. `findOne` naam aur menu ek saath laata hai. Key-value ek key se ek value hai. `GET session:s1` user id laata hai. Key-value value ke andar search nahi karta. Document field se filter kar sakta hai.
:::

:::qa
Wide-column kab loge?
---
Jab bahut saare events ek key ke neeche hon aur aap unhe order mein padhna chahte ho. Partition key node chunti hai. Clustering rows ko order karti hai. Join kamzor hota hai, isliye kai tables wala sawal yahan mushkil hai.
:::

:::qa
Graph kab loge, aur kab nahi?
---
Jab sawal rishte ka ho, jaise kaun si customer ne kaun sa order kiya. MATCH edge follow karti hai. Menu ki price ke liye graph mat kholo. Woh ek document ya table ka sawal hai. Graph tab mehnga padta hai jab aap sirf ek record padhna chahte ho.
:::

**Interview mein bolo:** "Main pehle access pattern likhta hoon, phir shape chunta hoon — document ek screen ke record ke liye, key-value ek key lookup ke liye, wide-column ek key ke neeche ordered rows ke liye, aur graph rishte wale sawal ke liye."

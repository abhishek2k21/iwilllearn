---
title: "Cassandra"
slug: cassandra
section: nosql-kafka
description: "Partition key node chunti hai. Clustering columns usi partition ke andar rows ko order karti hain."
tags: ["cassandra", "partition-key", "clustering"]
code: none
template: concept
interview:
  prompt: "You store user events in Cassandra and one celebrity user partition keeps growing while queries without user id time out. In 90 seconds: how do partition and clustering keys explain both?"
  junior: "Cassandra scales by adding nodes, so I will add more nodes and create an index on event_time. Queries will become fast and the big partition will spread across nodes."
  senior: "The partition key hashes to a token that picks the node, so every row for one user stays in one partition; a hot user makes one huge partition no extra node splits. Clustering columns order rows inside that partition on disk, for example event_time DESC, so the read is a slice, not a sort. A query without the partition key cannot pick a node and becomes a scatter-gather or ALLOW FILTERING scan. I bucket hot keys, say user plus month, cap partition size, and remember deletes write tombstones that hurt reads until compaction and gc_grace pass."
---

## Why it matters

Bina partition key ke aap yeh nahi bata sakte ki `user42` ke events kis node par rakhe hain. Clustering columns usi partition ke andar rows ka sort order disk par likh deti hain, isliye padhte waqt alag se sort karne ki zaroorat nahi padti. Interviewer in dono hisson ko alag-alag poochta hai, aur saath hi `ONE` aur `QUORUM` ka farak bhi poochta hai. Asli kaam mein ek user ki timeline usi node se aati hai jise partition key chunti hai, aur `DESC` order mein sabse naya event pehli row hota hai.

## Definition

Ek analogy se shuru karte hain: bade godown mein pehle woh hissa chunte ho jahan tumhara saaman rakha hai, phir us hisse ke andar tareekh ke order mein lage dabbe dekhte ho. Partition key godown ka hissa chunti hai, clustering us hisse ke andar dabbon ka order hai. Hissa galat chuna to poora godown ghoomna padega.

Cassandra ek wide-column database hai. Partition key woh column hota hai jo decide karta hai ki row kis node par jayegi, jabki clustering columns usi partition ke andar rows ko sort karti hain. Clustering ek row ke andar cells ya columns ko order nahi karti—yahan ek row ek event hai, isliye do events ek hi `user_id` ke neeche do rows bante hain.

Chhote example se samjhein: `user42` ki login row aur uske baad ki logout row ek hi partition mein rehti hain, aur `event_time DESC` logout ko upar rakhta hai kyunki baad wala timestamp bada hota hai.

## How it works

### Partition key node chunti hai

Primary key ke andar wale parentheses partition key batate hain. `PRIMARY KEY ((user_id), event_time)` mein `user_id` poori partition key hai. Cassandra is value ka token banati hai aur token ring us token ko ek owner node de deti hai—aap query mein IP address nahi likhte, key khud node chunti hai. `user42` ki saari rows usi owner node par jaati hain, jabki `user99` ka token alag ho sakta hai aur woh kisi doosre node par ja sakta hai. Do users kis machine par baithenge yeh aapka `INSERT` nahi, balki ring decide karti hai.

Andar wale parentheses tab aur zaroori ho jaate hain jab partition key mein ek se zyada columns hon. `((user_id, day), event_time)` mein `user_id` aur `day` mil kar node chunte hain; bina andar wale parentheses ke sirf pehla column partition key rehta aur baaki clustering columns ban jaate. Is table mein `user_id` akeli partition key hai, isliye parentheses usi ko gherte hain, aur galat parentheses lagane se node ka hisaab badal kar query toot jaati hai.

Replication factor batata hai ki cluster ek partition ki kitni copies rakhega. Lesson keyspace mein `SimpleStrategy` aur factor `1` hai kyunki sample ek copy ki baat karta hai, jabki asli clusters aksar factor `3` rakhte hain taaki ek node girne par bhi data surakshit rahe. Factor sirf copies ginta hai, row order nahi—order ka kaam clustering column ka hai.

### Clustering rows ko order karti hai

`event_time` clustering column hai. Yeh node nahi chunti, balki `user42` ki rows ko `event_time` ke hisaab se disk par sort kar ke rakhti hai. `CLUSTERING ORDER BY (event_time DESC)` bada timestamp upar rakhta hai: login `10:00` par hua aur logout `11:05` par, isliye `DESC` logout ko upar aur login ko neeche rakhta hai. Insert ka order result ka order nahi hota—login pehle insert hone ke baad bhi neeche rehta hai kyunki store likhte waqt hi sort kar deta hai aur `SELECT` wahi stored order lautata hai.

Yeh rows ka order hai, cells ka nahi. Ek row ke andar `action` ek column hai, aur `login` ya `logout` do alag rows ki `action` values hain jinhe clustering sajati hai. Iska matlab ek line mein name cell aur city cell ko sajana nahi hai; yahan sawal yeh hai ki kaun si event row pehle aati hai, aur uska jawab `event_time` deta hai.

Range queries bhi isi on-disk sort ki wajah se tez chalti hain. Jab `user_id` fix ho, to `event_time > 10:30` sirf us partition ke sorted rows ka ek hissa padhta hai, jabki bina `user_id` ke wahi range har node se poochta. Table hamesha roz chalne wali query ke hisaab se banti hai: roz `user42` ki timeline chahiye, isliye `user_id` partition key hai aur time clustering. Agar roz sirf `action = login` dekhna hota, to yeh table seedha jawab nahi de paati aur uske liye ek doosri table banani padti.

Hot partition tab banta hai jab ek hi key par bahut zyada data aa jaaye, jaise ek `user_id` par karodon events ek hi node par bhar daal dein. Isliye partition key utni hi patli rakhein jitni aapki read query hai—partition ek chhoti timeline honi chahiye, poore desh ka traffic nahi.

Reads mein `ONE` ek replica ka jawab milte hi return kar deta hai, jo tez hai par purani row de sakta hai. Wahin `QUORUM` majority replicas ka wait karta hai, isliye thoda zyada time le kar naya data laata hai.

Delete karne par row turant disk se nahi mit-ti, balki ek marker likha jaata hai jise tombstone kehte hain; yeh compaction tak rehta hai taaki koi purana replica us row ko wapas zinda na kar de.

| | Partition key | Clustering column |
| --- | --- | --- |
| Kya hai | Node chunti hai | Partition ke andar rows ka order |
| Syntax | `PRIMARY KEY ((user_id), event_time)` | `CLUSTERING ORDER BY (event_time DESC)` |
| Kab use karo | Jis column se roz dhoondhte ho | Jis column se wahi rows sajni hon |
| Speed ya memory | Ek token, ek owner | Sorted rows, read par naya sort nahi |
| Common pitfall | Bahut badi key, hot partition | Cells ya columns ka order samajh lena |

Lookup column ko partition key banao aur sort column ko clustering banao, kyunki pehli node chunti hai aur doosri sirf us partition ki rows ko order karti hai.

Is page par Cassandra process start nahi hota.

### Failure modes aur bachaav

Hot partition sabse bada failure hai: ek hi key par saara traffic, jaise `country = "IN"` partition key ho aur karodon rows ek node par bhar jaayein. Hisab dekho: ek event 100 bytes ka ho aur ek user ke 10,00,000 events hon to partition 100 x 10,00,000 = 10,00,00,000 bytes, lagbhag 95 MB — ek hi partition ke liye bahut bada. Bachaav hai key ko bucket mein baantna, jaise `((user_id, day), event_time)`, taaki har din ki partition chhoti rahe. Partition kuch MB ke aas-paas rakho, hazaaron rows tak theek hai, karodon nahi.

Consistency ka hisab bhi samjho. Replication factor 3 ho, write `QUORUM` yani 2 copies par pakka, read `QUORUM` yani 2 copies se poochho, to 2 + 2 = 4 > 3, isliye read ko kam se kam ek nayi copy milegi hi. `ONE` par yeh guarantee nahi hai: woh ek purani copy se bhi jawab de sakta hai. `LOCAL_QUORUM` wahi majority hai par sirf apne datacenter ke andar, taaki doosre shehar ki der na lage. Aur `ALL` sab copies ka wait karta hai — ek node gira to query fail.

Scope bhi sach bolo: Cassandra mein join nahi hota, isliye har sawal ke liye alag table banti hai. Transaction bhi relational jaisa nahi hai: ek partition ke andar halka transaction (lightweight transaction) mumkin hai par mehnga hai, aur kai partitions par atomicity nahi milti — `BATCH` bhi woh guarantee nahi deta, woh sirf ek saath bhejna hai. Tombstone ka dard bhi yaad rakho: bahut saare delete padhne ko slow karte hain, kyunki read ko marker ke paar asli row dhoondhni padti hai, aur `gc_grace_seconds` se pehle compaction marker nahi hata sakta, warna purani copy row ko zinda kar degi. `ALLOW FILTERING` likhna aksar is baat ka sanket hai ki table sawal ke hisaab se bani hi nahi.

## Example

Login pehle insert hota hai aur logout baad mein. Upar wali row login hogi ya logout, yeh pehle guess karo.

```cql
CREATE KEYSPACE lesson WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};
CREATE TABLE lesson.events (
  user_id text,
  event_time timestamp,
  action text,
  PRIMARY KEY ((user_id), event_time)
) WITH CLUSTERING ORDER BY (event_time DESC);
INSERT INTO lesson.events (user_id, event_time, action)
VALUES ('user42', '2026-12-09 10:00:00', 'login');
INSERT INTO lesson.events (user_id, event_time, action)
VALUES ('user42', '2026-12-09 11:05:00', 'logout');
SELECT event_time, action FROM lesson.events WHERE user_id = 'user42';
```

Neeche ka result sample hai.

```output
2026-12-09 11:05:00 | logout
2026-12-09 10:00:00 | login
```

`user_id` `user42` node chunti hai. Dono rows usi partition mein hain. Logout ka time bada hai, isliye DESC use upar rakhta hai. Login pehle insert hui thi, phir bhi woh neeche hai. `action` row ka column hai. Clustering us column ke andar letters ko nahi sajati.

`10:30` ke baad kaun si row bachegi, yeh pehle guess karo.

```cql
SELECT event_time, action FROM lesson.events
WHERE user_id = 'user42' AND event_time > '2026-12-09 10:30:00';
```

```output
2026-12-09 11:05:00 | logout
```

Partition key pehle likhi hai, isliye Cassandra ek partition kholti hai. Clustering column sorted hai, isliye `10:30` ke baad sirf logout rehti hai. Login `10:00` par hai, isliye range use chhod deti hai. Bina `user_id` ke yeh `WHERE` node nahi chun paati.

Khud try karo. `user99` par ek login daal do aur `user42` wali query dubara chalao. `user99` ki row is result mein kyun nahi aati?

:::answer
`user99` doosri partition key hai, isliye woh doosra node ho sakta hai. `WHERE user_id = 'user42'` sirf `user42` ki rows kholti hai. Clustering `user99` ko `user42` ki list mein nahi khinchti. Doosre user ki timeline ke liye doosri query chahiye, jiski partition key `user99` ho.
:::

## Common mistakes

- Clustering ko cells ya columns ka order samajh lena. Woh ek partition ke andar rows ko sajati hai.
- Insert order ko result ka order maan lena. DESC bada `event_time` upar rakhta hai.
- `WHERE` mein sirf `action` likhna. Bina partition key ke node nahi chunta.
- Delete ko turant gayab samajhna. Tombstone compaction tak rehta hai.
- ONE ko hamesha naya data maan lena. Ek replica purani row de sakta hai.

## Summary

- **Partition key.** `user_id` node chunti hai, aur `user42` ki dono rows usi owner par rehti hain.
- **Clustering.** `event_time DESC` rows ko sajata hai, isliye baad wala logout upar hai aur login neeche hai.
- **Range.** Partition key ke baad time ki range usi sorted partition ko chhoti karti hai.
- **ONE aur QUORUM.** ONE ek replica par rukta hai. QUORUM majority ka wait karta hai.
- **Tombstone.** Delete marker likhta hai, aur purani copy compaction tak dabi reh sakti hai.

Agla chapter RabbitMQ hai, jahan exchange queue tak route karta hai aur `basicAck` message ko acknowledge karta hai.

## Practice

1. `user77` ke events hain: `09:15` par `view`, `09:40` par `buy`, `09:05` par `login`. Table ka clustering order `DESC` hai. Result ka order kya hoga?

:::answer
`buy` (09:40), phir `view` (09:15), phir `login` (09:05). Clustering bada `event_time` upar rakhti hai, insert ka order matter nahi karta. Teeno rows ek hi partition `user77` mein hain.
:::

2. Replication factor 3 hai. Write `ONE` par hua aur read `QUORUM` par hai. Kya read ko nayi value pakki milegi? Hisab batao.

:::answer
Nahi. Guarantee tab milti hai jab write copies + read copies > replication factor. Yahan 1 + 2 = 3, jo 3 se bada nahi hai, isliye read dono purani copies se jawab le sakta hai. Write bhi `QUORUM` karo: 2 + 2 = 4 > 3, tab guarantee banti hai.
:::

## Interview Q&A

:::qa
Partition key aur clustering column ka farak kya hai?
---
Partition key token se node chunti hai. `user42` ki saari event rows usi owner par rehti hain. Clustering column us partition ke andar rows ka order disk par likhti hai. `event_time DESC` baad wali logout ko upar rakhta hai. Woh cells ko order nahi karta. Bina partition key ke query node nahi chun paati.
:::

:::qa
DESC mein pehle insert hui login upar kyun nahi rehti?
---
Store rows ko `event_time` se sajata hai, insert ki line se nahi. Login `10:00` hai aur logout `11:05` hai. DESC bada time pehle rakhta hai, isliye logout upar hai. `SELECT` wahi stored order lautata hai. Ulta order chahiye ho to table ka clustering order badalna padta hai, read par ek badi sort se nahi.
:::

:::qa
Tombstone kya karta hai?
---
Delete row ko usi second disk se nahi mitaata. Woh tombstone naam ka marker likhta hai. Marker compaction tak rehta hai, taaki baad ki read purani value wapas na le aaye. Isliye delete ke turant baad bhi purani copy thodi der dikh sakti hai, jab tak compaction us marker ko saaf na kare.
:::

:::qa
ONE aur QUORUM interview mein kaise bolo?
---
ONE ek replica ke jawab par laut aata hai. Read tez hoti hai, aur woh replica purana data de sakta hai. QUORUM majority ka wait karta hai, isliye jawab naye likhe data ke kareeb hota hai aur wait lamba hota hai. Yeh farak tab matlab rakhta hai jab partition ki ek se zyada copies hon.
:::

**Interview mein bolo:** "Partition key node chunti hai aur clustering us partition ke andar rows ka order hai; main table sawal ke hisaab se banata hoon, partition chhoti rakhta hoon, aur consistency ka hisab rakhta hoon — write quorum aur read quorum ka jod replication factor se bada ho tabhi nayi value pakki milti hai."

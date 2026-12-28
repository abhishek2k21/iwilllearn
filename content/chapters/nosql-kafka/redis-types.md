---
title: "Redis ke types"
slug: redis-types
section: nosql-kafka
description: "String, hash, list, aur sorted set alag commands maangte hain. INCR string par chalta hai, HSET hash par."
tags: ["redis", "string", "hash", "sorted-set"]
code: none
template: concept
interview:
  prompt: "Design Redis keys for a visit counter, user profile, job queue, unique visitors, and a leaderboard. In 90 seconds: which type and command for each, and why not strings for everything?"
  junior: "I will store everything as JSON strings and parse in the application. Redis is key-value, so string type is enough for counter, profile, queue, and leaderboard."
  senior: "Shape follows the operation: counter is a string with atomic INCR, so concurrent clients never lose an update like read-then-write would. Profile is a hash, HSET user:7 city Pune changes one field without rewriting the rest. Queue is a list, LPUSH and LPOP, noting pop deletes so only one worker gets the job. Unique visitors are a set, leaderboard is a sorted set with ZADD score and ZRANGE for rank order, and a stream XADD keeps a log that reading does not delete. Wrong type commands error, and JSON strings force full read-modify-write races."
---

## Why it matters

Redis ek key-value store hai, par value ki shape tay karti hai ki kaun si command chalegi. Counter `INCR` maangta hai, user ka naam aur city `HSET` maangte hain, queue `LPUSH` maangti hai, aur leaderboard score `ZADD` maangta hai—agar aapne list par `GET` chala diya to error aayega. Interviews mein chhah types aur unki ek-ek command poochi jaati hai, aur asli kaam mein session string hota hai, profile hash hota hai, aur leaderboard sorted set hota hai.

## Definition

Ek analogy se shuru karte hain: jeb mein sikka, almari mein khaane, line mein khade log, aur race ki list — har cheez ki sajawat uske kaam se banti hai. Redis mein bhi value ki shape kaam se banti hai: ginna hai to string, fields hain to hash, line hai to list, score hai to sorted set.

Redis type batata hai ki ek key ke neeche value kis structure mein rakhi hai: *string*, *hash*, *list*, *set*, ya *sorted set*. String ek akeli value rakhta hai jaise `visits` counter, hash `user:7` ke `name` aur `city` jaise fields ka map hai, list dono ends se push aur pop karti hai, aur sorted set members ko score ke hisaab se sort karta hai.

Chhote example se samjhein: `INCR visits` `1` ko `2` karta hai, jabki `HGETALL user:7` `name` aur `city` dono laata hai—dono alag types hain.

## How it works

### String counter aur expiry

`SET visits 1` key banata hai aur `INCR visits` use `2` kar deta hai. `INCR` atomic hai, isliye do clients ek saath call karein tab bhi ginti bina update khoye ek-ek badhti hai, aur `GET visits` wahi number string ke roop mein laata hai.

`EXPIRE visits 60` key ko 60 second ka TTL deta hai aur `TTL visits` bacha hua time dikhata hai; time poora hote hi key gayab ho jaati hai, aur sessions isi tarah expire hote hain. Bina `EXPIRE` ke key tab tak rehti hai jab tak aap `DEL` na karein ya memory policy use hata na de.

### Hash, list, aur sorted set

`HSET user:7 name Asha city Pune` ek key mein do fields likhta hai, `HGET user:7 name` sirf `Asha` laata hai, aur `HGETALL` dono fields dikhata hai. Hash tab chunein jab ek key mein kuch fields hon aur aapko poori JSON string dubara `SET` karne ke bajay sirf ek field update karna ho.

`LPUSH queue:orders fee` list ke left mein daalta hai aur `LPOP` left se nikaal kar item ko mita deta hai. Kyunki pop item ko hata deta hai, do consumers ek hi item nahi padh sakte—yeh Kafka log (jo aage aayega) se alag hai jahan padhne par message bana rehta hai.

`ZADD scores 86 Meera` member `Meera` ko score `86` deta hai, aur `ZRANGE scores 0 -1 WITHSCORES` sabhi members ko score ke order mein laata hai (`0` se `-1` poori list hai). Bina score wala set sirf unique members rakhta hai, jabki leaderboard ke liye sorted set chahiye.

| | String | Hash | List | Sorted set |
| --- | --- | --- | --- | --- |
| Kya hai | Ek value | Fields ka map | Ordered queue | Score se ordered members |
| Syntax | `INCR`, `GET` | `HSET`, `HGETALL` | `LPUSH`, `LPOP` | `ZADD`, `ZRANGE` |
| Kab use karo | Counter, session | Profile ki fields | Queue jo mita de | Leaderboard |
| Speed ya memory | Ek key | Ek field ka update | Ends par sasta | Score se order |
| Common pitfall | List par `GET` | Poori string SET | Pop ko log samajhna | Score bhoolna |

Kaun sa chunein? Counter ke liye string, profile ke liye hash, queue ke liye list, aur leaderboard ke liye sorted set—aur `TYPE key` se kisi bhi key ka exact type check kiya ja sakta hai.

`visits`, `user:7`, `queue:orders`, aur `scores` jaise naam sirf aapki convention hain taaki type pehchana ja sake—Redis naam se type force nahi karta, aur agar aapne `SET` ki hui key par `LPUSH` chalaya to `DEL` karne tak wrong-type error aayega. Streams aur bitmaps bhi ordered logs aur bit arrays ke liye exist karte hain, par roz ki screens ke liye yeh chaar types kaafi hain. Yaad rakhein ki `EXPIRE` time poora hone par key hatata hai, jabki `maxmemory` eviction policy RAM bharne par keys hatati hai—isliye sessions ke liye `EXPIRE` lagayein aur cache pressure ke liye eviction policy ko alag se configure karein taaki zaroori keys achanak gayab na hon. Production mein keys dhoondhne ke liye `KEYS *` ki jagah `SCAN` use karein kyunki `KEYS *` Redis ke main command thread ko der tak rok sakta hai aur baaki requests ko rok deta hai.

::::diagram
title: Key se type, type se command
caption: Har key ke neeche ek type hota hai aur command usi type se milni chahiye. visits string hai isliye INCR chalta hai, queue:orders list hai isliye LPOP chalta hai, GET wahan error dega.
lane: visits | string | INCR, GET
lane: user:7 | hash | HSET, HGETALL
lane: queue:orders | list | LPUSH, LPOP
lane: scores | sorted set | ZADD, ZRANGE
:::

### Set, stream, aur failure modes

Set bina score ke unique members rakhta hai: `SADD tags:post1 java redis` aur `SISMEMBER tags:post1 java` jawab `1` deta hai. Stream ek append-only log hai: `XADD events * action login` har entry ko ek id deta hai, aur consumer group se kai readers apni-apni jagah se padh sakte hain — list ke `LPOP` se ulta, padhne par entry mit-ti nahi. Queue jo mita de woh list hai; log jo dobara padha jaaye woh stream hai.

Failure modes bhi jaano. Big key: ek hash mein 10,00,000 fields bhar doge to use padhna aur mitana server ko der tak roke rakhta hai, kyunki commands ek ke baad ek chalti hain. Bachaav hai bade collection ko chhote keys mein baantna aur `HSCAN` jaise cursor wale commands use karna. Hot key: ek hi key par saara traffic aaye to ek node garam hota hai; bachaav hai copy ko kai keys mein baantna ya local cache.

Memory bharne par eviction policy tay karti hai kya mitega. `allkeys-lru` kisi bhi key ko hata sakta hai jo haal mein kam use hui ho — cache ke liye theek, par session bhi ud sakta hai. `volatile-ttl` sirf un keys ko hatata hai jinpar expiry lagi hai, aur woh bhi jo pehle marne wali hain. `noeviction` kuch nahi hatata, balki nayi write par error deta hai — data pakka chahiye to yahi, par app ko error sambhalna padega. Persistence mein `RDB` samay-samay par poora snapshot leta hai: restart tez, par aakhri snapshot ke baad ka data ja sakta hai. `AOF` har write ko log mein likhta hai: data kam khota hai, par file badi hoti hai aur restart dheere ho sakta hai. Cache ke liye dono halke chal sakte hain; source of truth ke liye hisab alag hai, aur Redis ko wahan rakhna hi soch kar karo.

## Example

Pehle socho: doosri `INCR` ke baad visits kya hogi.

```sh
SET visits 1
INCR visits
GET visits
EXPIRE visits 60
TTL visits
```

Sample:

```output
OK
(integer) 2
"2"
(integer) 1
(integer) 60
```

`TTL` sample mein 60 hai jab expire abhi laga ho. Thodi der baad number chhota hota hai.

Hash, list, aur sorted set.

```sh
HSET user:7 name Asha city Pune
HGETALL user:7
LPUSH queue:orders fee
LPUSH queue:orders tax
LPOP queue:orders
ZADD scores 86 Meera
ZADD scores 91 Asha
ZRANGE scores 0 -1 WITHSCORES
```

Sample:

```output
(integer) 2
name
Asha
city
Pune
(integer) 1
(integer) 2
tax
1) "Meera"
2) "86"
3) "Asha"
4) "91"
```

`LPUSH` left mein daalta hai, isliye doosra item `tax` pehle pop hota hai. `ZRANGE` score ke order mein Meera phir Asha dikhata hai. `HGETALL` fields ke joode laata hai.

Khud try karo. `GET queue:orders` kyun galat hai?

:::answer
queue:orders ek list hai. GET string maangta hai. Redis wrong type ka error deta hai. List ko LPOP ya LRANGE se padho. GET visits par theek hai, kyunki visits string hai.
:::

## Common mistakes

- List key par `GET` chalana.
- `LPOP` ko log samajhna. Pop item mita deta hai.
- Profile ki ek field ke liye poori string dubara `SET` karna.
- `ZADD` mein score bhoolna aur set se kaam chalana jab order chahiye.
- `EXPIRE` na lagana aur session ko hamesha zinda chhod dena.

## Summary

- **String.** `INCR visits` 1 ko 2 banata hai. `EXPIRE` aur `TTL` jeewan dikhate hain.
- **Hash.** `HSET user:7` name aur city rakhta hai. `HGETALL` dono laata hai.
- **List.** `LPUSH` left mein daalta hai. `LPOP` us item ko mita kar laata hai.
- **Sorted set.** `ZADD` score rakhta hai. `ZRANGE` order mein laata hai.
- **Galat type.** List par `GET` error hai. Command value ki shape se milni chahiye.

Agla chapter Cache, lock, rate hai, jahan pehli read miss hoti hai aur doosri request busy sun-ti hai.

## Practice

1. Ek post ke tags unique chahiye, aur ek activity feed dobara padhni hai bina mitaye. Kaun se types loge aur command kya hogi?

:::answer
Tags set mein: `SADD tags:post9 java redis`, check `SISMEMBER tags:post9 java` se. Feed stream mein: `XADD feed:u5 * action liked`, aur readers consumer group se padhenge. List ka `LPOP` feed ko mita deta, isliye woh galat hai.
:::

2. Redis sirf cache hai aur memory bhar gayi. `allkeys-lru` aur `noeviction` mein se kya chunoge, aur session bhi wahi Redis par ho to kya badlega?

:::answer
Sirf cache ho to `allkeys-lru`: purani kam-use keys mitengi aur cache miss par database se dobara bhar jaayega. `noeviction` nayi writes par error dega, jo cache ke liye bekaar rukawat hai. Session bhi wahi ho to `allkeys-lru` session uda sakta hai; tab `volatile-ttl` socho ya session ko alag Redis par rakho.
:::

## Interview Q&A

:::qa
Redis ke chhah types kaun se hain?
---
String, hash, list, set, sorted set, aur stream. String ek value hai, INCR us par chalta hai. Hash fields rakhta hai, HSET aur HGETALL. List LPUSH aur LPOP se queue banati hai. Set unique members rakhta hai. Sorted set ZADD se score rakhta hai aur ZRANGE se order laata hai. Stream XADD se log rakhta hai aur padhne par mit-ta nahi.
:::

:::qa
INCR atomic kyun kehte hain?
---
Do clients ek saath INCR karen to har call ek jodti hai. Ek client purana number padh kar doosre ka update nahi mitaata. GET baad mein wahi total dikhata hai. Aap khud padhna aur likhna alag commands se mat karo, kyunki woh race hai.
:::

:::qa
Hash kab string se behtar choice hai?
---
Jab ek key ke neeche kuch fields hon aur aap ek field badalna chahte ho. HSET user:7 city Pune sirf city badalta hai. Poori profile ko SET se dubara likhna baaki fields ko bhi chhoo leta hai. Ek hi value ho to string kaafi hai.
:::

:::qa
List aur log mein farak kya hai?
---
LPOP item ko mita deta hai. Doosra client wahi item nahi padhta. Log, jaise Kafka ka topic, padhne par message nahi mitaata. Offset se aap dubara padh sakte ho. Queue ke liye list lo. Dubara padhne ke liye log lo.
:::

**Interview mein bolo:** "Value ki shape sawal se banti hai — counter string, profile hash, mitne wali queue list, unique members set, leaderboard sorted set, aur dobara padha jaane wala log stream; memory bharne par eviction policy aur restart par RDB ya AOF ka hisab pehle se tay rakhta hoon."

---
title: "Caching"
slug: caching
section: system-design
description: "Cache-aside aur baaki cache patterns, TTL aur eviction, stampede, penetration aur avalanche se bachaav, hit-ratio aur memory ka hisaab."
tags: ["cache","ttl","invalidation"]
code: java
interview:
  prompt: "Your product page reads are hammering the database. In 90 seconds: where do you put a cache, which pattern, and how do you stop stale prices and a stampede when a hot key expires?"
  junior: "We will add Redis cache so reads become fast. We set TTL of some minutes and delete cache on update. If many requests come together, database might get load but cache will fill again quickly."
  senior: "Cache-aside in Redis for product reads, delete-on-write with a short TTL as backstop, so staleness is bounded. For hot keys I add TTL jitter plus single-flight request coalescing, so expiry causes one database load, not a stampede; I would watch hit ratio and origin QPS to prove it worked."
---

## Why it matters

Desk ki notebook tez padhi jaati hai lekin purani ho sakti hai; door ka store room dheema hai lekin wahan asli, current cheez milti hai. Cache wahi notebook hai, aur database source of truth rehta hai.

Cache na ho toh har read database par jaata hai, isliye traffic ke saath load aur latency badhte hain. Cache laparwahi se lagao toh database badalne ke baad bhi user purani price dekhta hai. Interviewer dono baatein chahta hai: cache load kaise kam karta hai, aur stale data kaise rokte ho. Asli job mein yeh product page, menu aur profile reads par dikhta hai.

## Definition

Cache ek chhoti, tez, in-memory copy hai un results ki jo aap pehle fetch kar chuke ho, taaki agla read database ko chhue hi na.

Hit matlab key memory mein fresh mili; koi database query nahi chali. Miss matlab key missing ya expired thi, isliye app database padhkar copy cache mein store karta hai. TTL (time-to-live) batata hai copy kitni der valid rahegi. Invalidation matlab copy ko pehle delete kar dena, aam taur par write ke turant baad, taaki koi purani value na padhe.

Chhota example: `menu` ka pehla read miss, query chalti hai; agle sau reads hit, koi query nahi.

### Paanch patterns, ek table

Patterns mein farq hai: cache se kaun baat karta hai, database kab likha jaata hai.

| Row | Cache-aside | Read-through | Write-through | Write-behind (write-back) | Write-around |
| --- | --- | --- | --- | --- | --- |
| Kaise kaam karta hai | App cache check karta hai; miss par database padhkar cache bharta hai. Write par database update karke key delete karta hai. | App sirf cache se maangta hai; miss par cache library khud load karke store karti hai. | App cache mein likhta hai; cache jawab se pehle database ko synchronously likhta hai. | App cache likhkar turant jawab deta hai; cache database ko background mein baad mein likhta hai. | App sirf database likhta hai; agla read miss hokar cache bharta hai. |
| Kab use karein | Read-heavy data jo kabhi-kabhi badalta hai. Aam default. | Wahi reads, jab loading logic har app ki jagah ek library mein ho. | Data jo agle read par fresh chahiye aur likhte hi padha jaata hai. | Bahut write-heavy data, jahan write latency durability se zyada important hai. | Write-heavy, kam padha jaane wala data. |
| Consistency ka risk | Chhoti stale window: race delete ke baad purani value bhar sakti hai (neeche). TTL bandh deta hai. | Wahi stale window; loader chhupata hai, khatm nahi karta. | Kam, lekin dono writes ke beech crash cache-database alag kar sakta hai. | Sabse zyada: database peeche rehta hai, uske readers ko purana data dikhta hai. | Pehle se cached copy TTL tak stale rehti hai, jab tak delete na ho; uncached key ka pehla read dheema miss hai. |
| Failure par kya hota hai | Cache down: reads database par girte hain; sahi, bas dheeme. | Loader ya cache down: reads fail ya database par, library par depend. | Ek write fail ho toh cache-database alag baat karte hain, jab tak TTL ya delete theek na kare. | Background write se pehle crash confirm writes kho deta hai: speed ki keemat. | Cache down se writes par khaas farq nahi; reads zyada miss hote hain. |

Kaunsa pattern chunein? Cache-aside se shuru karo: app tay karta hai kya cache hoga aur kitni der, cache fail hone par reads sirf dheeme hote hain, aur confirm write cache se kho nahi sakta.

### TTL, eviction aur invalidation

TTL clock wali expiry hai: 60 second TTL wali entry 60 second baad missing maani jaati hai. Lamba TTL hit ratio badhata aur database load kam karta hai, lekin stale window bhi badhata hai. Chhota TTL ulta karta hai. Koi ek sahi TTL nahi hota; data kitna purana chal sakta hai, yahi tay karta hai.

Memory bounded hai; cache bharne par kya bahar jaayega, yahi eviction policy hai. LRU (least recently used) sabse lambe samay se untouched entry bahar karta hai, popularity badalti ho toh kaam aata hai. LFU (least frequently used) sabse kam padhi entry bahar karta hai, stable hot set ke liye achha hai lekin kal ki hot key zyada der rok sakta hai. FIFO sabse purani daali entry bahar karta hai, simple hai, popularity nahi dekhta. Random koi bhi entry girata hai; sasta hai, entries ek jaisi hon toh kabhi kaafi hai.

Invalidation (write ke turant baad key delete) agla read lagbhag turant fresh karta hai, lekin har writer ko delete yaad rakhna padta hai aur delete fail bhi ho sakta hai. TTL ko sahyog nahi chahiye aur woh aakhir mein hamesha fire hota hai, lekin tab tak purani value serve ho sakti hai. Production mein aam taur par dono chalte hain: freshness ke liye delete, safety net ke liye TTL.

### Failure modes aur unke ilaaj

Stampede (thundering herd) matlab ek hot key expire ho aur bahut saari concurrent requests ek saath miss karke database par toot padein. Ilaaj: single-flight, jismein ek leader load karta hai aur baaki result wait karke share karte hain; ya probabilistic early refresh, jismein koi request expiry se thoda pehle kabhi-kabhi refresh kar deti hai taaki entry load ke beech expire na ho.

Cache penetration matlab requests un keys ko maangein jo exist hi nahi karti, isliye har request miss hokar database jaati hai; attacker ya bug aisi keys bina ruke bana sakta hai. Ilaaj: null result chhote TTL ke liye cache karo taaki repeat maang hit ho (chhota, kyunki key baad mein ban bhi sakti hai); aur pehle bloom filter check karo (yeh bloom-filters chapter mein seekhoge).

Cache avalanche matlab bahut saari keys ek saath expire hon, ya cache node mar jaaye, aur misses ki baadh database par gire. Ilaaj: TTL mein jitter jodo (60 second + random 0 se 10) taaki saath load hui keys saath expire na hon; node marne ke liye replica rakho, aur restart ke baad warm-up stagger karo.

Hot key par traffic ka bahut bada hissa aata hai, isliye uska akela cache node bottleneck banta hai, baaki cluster khaali baitha hai. Ilaaj: key ko suffix wali copies (`menu:1` se `menu:8`) mein split karke kai nodes par rakho, taaki routing reads ko faila de; ya chhote TTL wala local in-process cache rakho, taaki staleness bandhi rahe.

Stale reads caching ki keemat hain: TTL ke andar purani value mil sakti hai. Ilaaj chunav hai, fix nahi: TTL chhota karo, write par delete karo, ya woh data cache mat karo jo kabhi stale nahi hona chahiye, jaise payment se pehle balance check.

Cache-database inconsistency staleness ka gehra roop hai. Delete-after-write (pehle database update, phir key delete) standard order hai, lekin chhoti race window imaandaari se bachti hai: reader miss karke purani value padhe, aur writer ke update-delete ke baad use cache mein wapas store kar de. Woh stale copy TTL tak zinda rehti hai. Chhota TTL ya der se doosra delete window chhota karta hai, zero nahi.

## Example

### Estimation: hit ratio aur memory

Maan lo service har second 10,000 baar padhti hai, hit ratio 95% hai. Hits: 10,000 × 0.95 = 9,500 per second memory se. Misses: 10,000 × 0.05 = 500 per second database tak, matlab 20 guna kam load. 90% par misses dugne, 1,000 QPS: upar ke paas chhoti girawat bahut chot deti hai.

Memory sizing bhi wahi guna hai: 200,000 entries, har entry key, value aur overhead milakar lagbhag 1 KB, toh 200,000 × 1 KB = 200 MB. 5 KB entry par lagbhag 1 GB lagega; fit hona value size tay karta hai, sirf count nahi.

### Code mein cache-aside

Yeh program plain Java mein cache-aside hai: database ek map, clock simulated counter, jitter seeded random taaki output na badle. Paanch requests ki bheed sequence mein hai; asli system mein per-key lock ya future yahi karta hai. Guess karo: kul kitni database queries chalengi?

```java CacheAsideDemo.java run
import java.util.HashMap;
import java.util.Map;
import java.util.Random;

// Cache-aside with single-flight: many misses, one database query.
public class CacheAsideDemo {
    static Map<String, Integer> db = new HashMap<>(Map.of("menu", 40));
    static Map<String, Integer> cache = new HashMap<>();
    static Map<String, Integer> expiresAt = new HashMap<>();
    static int now = 0; // simulated clock, in seconds
    static int dbQueries = 0;
    static Random jitter = new Random(42); // seeded: fixed output

    static Integer load(String key) {
        dbQueries++;
        Integer value = db.get(key);
        int ttl = value == null ? 10 : 60 + jitter.nextInt(11);
        cache.put(key, value); // a null marker stops repeat misses
        expiresAt.put(key, now + ttl);
        System.out.println("MISS " + key + " -> db query " + dbQueries + ", ttl " + ttl + "s");
        return value;
    }

    static Integer get(String key) {
        if (expiresAt.getOrDefault(key, -1) > now) {
            System.out.println("HIT " + key + " -> " + cache.get(key));
            return cache.get(key);
        }
        return load(key);
    }

    public static void main(String[] args) {
        get("menu");
        get("menu");
        db.put("menu", 50);
        cache.remove("menu"); // delete-after-write invalidation
        expiresAt.remove("menu");
        System.out.println("WRITE menu=50, key deleted");
        get("menu");
        now += 100; // the entry has expired
        Integer shared = load("menu"); // leader of the burst
        for (int i = 0; i < 4; i++) {
            System.out.println("WAIT menu -> shared " + shared);
        }
        get("pizza");
        get("pizza");
        System.out.println("db queries: " + dbQueries);
    }
}
```

**Expected output**

```output
MISS menu -> db query 1, ttl 67s
HIT menu -> 40
WRITE menu=50, key deleted
MISS menu -> db query 2, ttl 64s
MISS menu -> db query 3, ttl 68s
WAIT menu -> shared 50
WAIT menu -> shared 50
WAIT menu -> shared 50
WAIT menu -> shared 50
MISS pizza -> db query 4, ttl 10s
HIT pizza -> null
db queries: 4
```


Doosra program LRU eviction dikhata hai, teen entries ki jagah ke saath. Guess karo: har baar kaunsi key bahar jaayegi?

```java LruDemo.java run
import java.util.LinkedHashMap;
import java.util.Map;

// LRU eviction: the least recently used entry leaves first.
public class LruDemo {
    public static void main(String[] args) {
        Map<String, Integer> cache = new LinkedHashMap<>(16, 0.75f, true) {
            protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) {
                return size() > 3; // capacity is three entries
            }
        };
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("c", 3);
        System.out.println("put a,b,c -> " + cache.keySet());
        System.out.println("get a -> " + cache.get("a"));
        cache.put("d", 4);
        System.out.println("put d -> " + cache.keySet());
        System.out.println("get c -> " + cache.get("c"));
        cache.put("e", 5);
        System.out.println("put e -> " + cache.keySet());
    }
}
```

**Expected output**

```output
put a,b,c -> [a, b, c]
get a -> 1
put d -> [c, a, d]
get c -> 3
put e -> [d, c, e]
```

## Dry run

Clock 0 hai, cache khaali hai, isliye pehla `get("menu")` miss hota hai: query 1, aur 40 store hota hai 60 + 7 = 67 second TTL ke saath. Doosra `get("menu")` entry fresh paata hai (expiry 67, now 0), hit hokar bina query 40 print karta hai. Write database 50 karke key delete karta hai, isliye agla get phir miss hoga: query 2 se 50, TTL 64 second. Clock 100 second kudta hai, expiry 64 ke paar, entry stale hai. Paanch requests saath aati hain: leader query 3 se 50 laata hai (TTL 68), chaar waiters shared 50 print karte hain. `pizza` database mein hai hi nahi: pehli maang miss (query 4), 10 second ka null marker; doosri usi par hit, null print. Kul: 10 requests, 4 queries, delete ke baad purani price kisi ko nahi mili.

LRU program mein `a`, `b`, `c` cache bharte hain. `a` padhna use most recently used banata hai, isliye `d` daalne par `b` bahar jaata hai: `[c, a, d]`. `c` padhna use refresh karta hai, isliye `e` daalne par `a` bahar jaata hai: `[d, c, e]`. Read bhi tay karta hai kaun bachega.

## Common mistakes

- Lamba TTL, invalidation bhool gaye: users ghanton kal ki price dekhte hain.
- Har key ko ek jaisa TTL: saath load hui keys saath expire hokar avalanche banati hain.
- Per-user data shared key `menu` par, `user:12:menu` ki jagah: ek ka data doosre ko leak hota hai.
- Database commit se pehle cache update, ya delete ki jagah update: fail ya ulta-pulta write woh value chhod sakta hai jo database ne commit hi nahi ki.
- Cache ko storage samajhna: cache khone se data khoye toh design galat hai; eviction aur restart entries kabhi bhi girate hain.
- Sab kuch cache karna: hot entries bekaar data ke liye bahar hoti hain.

## Summary

- **Cache-aside hi default hai.** Cache check karo, miss par bharo, write ke baad key delete karo; baaki patterns freshness, write speed ya durability ka sauda karte hain.
- **Hit ratio database load tay karta hai.** 10,000 reads per second aur 95% hit ratio par sirf 500 QPS database tak jaate hain; 90% par misses dugne hokar 1,000 QPS ho jaate hain.
- **TTL aur invalidation saath chalte hain.** Delete freshness deta hai, jitter wala TTL safety net hai, eviction (LRU, LFU, FIFO, random) tay karta hai memory bharne par kya bahar jaayega.
- **Naam wale failures, naam wale ilaaj.** Single-flight ya early refresh (stampede), null caching ya bloom filter (penetration), TTL jitter aur replica (avalanche), key splitting ya local cache (hot key).
- **Consistency bandhi hai, perfect nahi.** Delete-after-write ke baad bhi chhoti race window bachti hai; TTL bandh deta hai stale copy kitni der zinda rahegi.

Agla chapter, cdn, isi soch ko user ke paas, network edge par, le jaata hai.

**Break & Fix Lab:** [Redis cache stampede](https://github.com/abhishek2k21/iwilllearn/tree/main/labs/redis-cache-stampede) — Docker par todo, SET NX lock se theek karo.

## Practice

1. Ek service har second 8,000 baar padhti hai aur cache hit ratio 90% hai. Har second kitni queries database tak jaayengi, aur hit ratio 95% ho jaaye toh kya hoga?

:::answer
Misses 8,000 ka 10% hain, isliye 800 QPS database tak jaate hain. 95% hit ratio par misses 8,000 ka 5% hain, isliye 400 QPS database tak jaate hain. Hit ratio ke paanch point ne database load aadha kar diya.
:::

2. Aap 50,000 entries cache karte ho aur har entry key, value aur overhead milakar lagbhag 2 KB ki padti hai. Cache ko kitni memory lagegi? Entry count dugna ho jaaye toh?

:::answer
50,000 × 2 KB = 100 MB. Entries dugni hokar 100,000 ho jaayein toh lagbhag 200 MB lagega, basharte entry size wahi rahe.
:::

3. Dopahar ko `product:123` key expire hoti hai, aur usi second uske liye 2,000 requests aati hain. Failure ka naam batao. Single-flight ke saath kitni database queries chalengi, aur uske bina kitni chal sakti hain?

:::answer
Yeh stampede hai: ek hot key load ke beech expire ho gayi. Single-flight ke saath 1 leader database query chalata hai aur 1,999 requests uska result share karti hain. Uske bina, refill se pehle miss karne wali har request query chalati hai — 2,000 queries tak.
:::

4. Capacity-3 LRU cache mein `x`, `y`, `z` hain, aur `x` sabse kam recently used hai. Aap `x` padhte ho, phir `w` daalte ho, phir `v` daalte ho. Kaunsi keys bacheingi, kis order mein?

:::answer
`x` padhne se order `y`, `z`, `x` ho jaata hai. `w` daalne par `y` bahar jaata hai, bachta hai `z`, `x`, `w`. `v` daalne par `z` bahar jaata hai, isliye `x`, `w`, `v` bachte hain.
:::


## Interview Q&A

:::qa
Write ke baad cache key update karne ki jagah delete kyun karte hain?
---
Bolo: "Update race kar sakta hai: do writes cache mein database ke ulte order mein land kar sakte hain, aur purani value cache mein reh jaayegi. Delete zyada safe hai kyunki agla read latest committed value dobara load karta hai. Ek chhoti race window phir bhi bachti hai, aur TTL bandh deta hai ki stale copy kitni der zinda reh sakti hai."
:::

:::qa
Cache stampede kya hota hai aur use kaise rokte hain?
---
Bolo: "Stampede tab hota hai jab ek hot key expire ho jaaye aur bahut saari requests ek saath miss karke database par toot padein. Main single-flight use karta hoon taaki ek leader load kare aur baaki uska result share karein. Probabilistic early refresh ya refresh ke dauraan stale serve karna bhi kaam karta hai."
:::

:::qa
LRU ya LFU: kaunsi eviction policy chuneinge?
---
Bolo: "LRU use bahar karta hai jise sabse lambe samay se chhua nahi gaya, isliye popularity badle toh woh dhal jaata hai. LFU use bahar karta hai jo sabse kam padha gaya, jo stable hot set ko bachaata hai lekin kal ki hot key ko zyada der rok sakta hai. Main LRU se shuru karta hoon, jab tak hot set pakka aur stable na ho."
:::

:::qa
Cache ka size aur database load ka andaaza kaise lagate hain?
---
Bolo: "Database QPS barabar hai kul reads guna miss ratio, isliye 95% hits par 10,000 reads per second ka matlab hai 500 database QPS. Memory barabar hai entry count guna entry size, overhead ke saath, isliye 1 KB ki 200,000 entries lagbhag 200 MB hain. TTL chunne se pehle main dono numbers check karta hoon."
:::

:::qa
Kya cache database ki jagah le sakta hai?
---
Bolo: "Nahi. Cache ek volatile copy hai jo evict ho sakti hai ya restart par kabhi bhi kho sakti hai. Database hi durable source of truth rehta hai. Cache khone se reads sirf dheeme hone chahiye, data kabhi nahi khona chahiye."
:::

## Problems

Is course ke peeche ke official docs:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
3. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

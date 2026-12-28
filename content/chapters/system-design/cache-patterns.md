---
title: "Cache patterns"
slug: cache-patterns
section: system-design
description: "Cache-aside, read-through, write-through, write-behind ya write-around ka chunav, aur stampede, penetration, avalanche aur hot key se bachaav."
tags: ["cache","patterns","stampede"]
code: java
interview:
  prompt: "Product reads are 20,000 per second and the database is melting whenever a popular key expires. In 90 seconds: which cache pattern do you pick, and how do you survive expiry?"
  junior: "I will put Redis in front with cache-aside and a TTL. On update we delete the key, and when it expires the next request will refill it from the database."
  senior: "Cache-aside with delete-on-write and TTL as backstop, because reads are heavy and a cache outage then only slows reads. At 20,000 reads per second, a hit-ratio slip from 96% to 92% doubles database load from 800 to 1,600 QPS, so expiry needs single-flight: 2,000 requests for one expired key become 1 leader query and 1,999 shared results. Add TTL jitter, say 300 seconds plus 0-60, so 12,000 keys do not avalanche in one second, and split hot keys into suffixed copies."
---

## Why it matters

Dukaan wala tez bikne wali cheezein front counter par rakhta hai aur baaki sab peeche godown mein. Counter tez hai lekin chhota hai, aur uska stock kuch der godown ke register se alag ho sakta hai. Cache pattern wahi niyam hai: counter kaun bharega, kaun update karega, aur register kab likha jaayega.

Caching chapter mein counter khud introduce hua tha. Yeh chapter niyam chunne par hai, kyunki galat niyam writes kho deta hai, purani price serve karta hai, ya ek expired key ko database par baadh ki tarah bhej deta hai. Interviewer pattern ka naam, uska trade-off, aur failure ka plan chahta hai. Asli job mein yeh product price, view count aur session lookup par dikhta hai.

## Definition

Cache pattern batata hai ki read aur write par cache se kaun baat karega, aur database — source of truth — kab update hoga.

Chhota example: price ka read miss hua, app ne database se load karke cache bhar diya; yeh cache-aside hai. Agar write khud cache aur database dono saath update kare, toh woh write-through hai. Cache wahi, niyam alag, risk alag.

### Paanch patterns, ek table

Table ko column ke hisaab se padho. Koi pattern aam taur par best nahi hota; har pattern freshness, write speed aur durability ka alag sauda karta hai.

| Row | Cache-aside | Read-through | Write-through | Write-behind (write-back) | Write-around |
| --- | --- | --- | --- | --- | --- |
| Kaise kaam karta hai | App cache check karta hai; miss par database padhkar cache bharta hai. Write par database update karke key delete karta hai. | App sirf cache se maangta hai; miss par cache library database se load karke store karti hai. | App cache mein likhta hai; cache jawab se pehle database ko synchronously likhta hai. | App cache likhkar turant jawab deta hai; cache database ko background mein baad mein likhta hai. | App sirf database likhta hai, cache nahi bharta; agla read miss hokar cache bharta hai. |
| Kab use karein | Read-heavy data jo kabhi-kabhi badalta hai. Aam default. | Wahi reads, jab loading logic har app ki jagah ek library mein ho. | Data jo likhte hi padha jaata hai aur agla read fresh chahiye. | Bahut write-heavy data, jahan write latency turant durability se zyada important hai. | Write-heavy, kam padha jaane wala data, taaki cache pollute na ho. |
| Consistency ka risk | Chhoti stale window: race delete ke baad purani value bhar sakti hai. TTL bandh deta hai. | Wahi stale window; loader chhupata hai, khatm nahi karta. | Kam, lekin dono writes ke beech crash cache-database alag kar sakta hai. | Sabse zyada: database peeche rehta hai, flush tak uske readers ko purana data dikhta hai. | Pehle se cached copy TTL tak stale rehti hai, jab tak writer use delete na kare. |
| Failure par kya hota hai | Cache down: reads database par girte hain; sahi, bas dheeme. | Loader ya cache down: reads fail ya database par, library par depend karta hai. | Ek write fail ho toh cache-database alag baat karte hain, jab tak TTL ya delete theek na kare. | Flush se pehle crash confirm writes kho deta hai. Yahi speed ki keemat hai. | Cache down se writes par khaas farq nahi; reads zyada miss hote hain. |

Kaunsa pattern chunein? Cache-aside se shuru karo: app tay karta hai kya cache hoga aur kitni der, cache fail hone par reads sirf dheeme hote hain, aur confirm write cache se kho nahi sakta. Write-through tab lo jab read-after-write freshness dheeme writes ke layak ho, aur write-behind tabhi jab aakhri kuch writes khona chal sakta ho, jaise view counter — payment ya seat booking kabhi nahi.

### Chaar failures aur unke ilaaj

Stampede (thundering herd) matlab ek hot key expire ho aur bahut saari concurrent requests ek saath miss karke database par toot padein. Ilaaj: single-flight, jismein ek leader load karta hai aur baaki result wait karke share karte hain; expiry se pehle probabilistic early refresh; ya refresh ke dauraan thodi der stale value serve karna.

Cache penetration matlab requests un keys ko maangein jo exist hi nahi karti, isliye har request miss hokar database jaati hai; bug ya attacker aisi keys bina ruke bana sakta hai. Ilaaj: negative caching — null result chhote TTL ke liye cache karo taaki repeat maang hit ho, query na chale. Chhota, kyunki key baad mein ban bhi sakti hai, aur lambi negative entry asli key ko bhi "not found" bolti rahegi. Saamne bloom filter bhi kaam karta hai (yeh bloom-filters chapter mein seekhoge).

Cache avalanche matlab bahut saari keys ek saath expire hon, ya cache node mar jaaye, aur misses ki baadh database par gire. Ilaaj: TTL jitter, taaki saath load hui keys saath expire na hon — jaise base TTL 300 second aur random 0 se 60 aur. Node marne ke liye replica rakho aur restart ke baad warm-up stagger karo, taaki har key ek saath database par na gire.

Hot key par traffic ka bahut bada hissa aata hai, isliye use rakhne wala akela cache node bottleneck banta hai, baaki cluster khaali baitha hai. Ilaaj: key ko suffix wali copies (`menu:1` se `menu:8`) mein split karke kai nodes par rakho, taaki reads fail jaayein, lekin writes ko har copy update ya delete karni hogi; ya chhote TTL wala local in-process copy rakho, taaki staleness bandhi rahe.

### Consistency window, imaandaari se

Yahan koi pattern muft mein perfect consistency nahi deta. Delete-after-write mein bhi chhoti race bachti hai: reader miss karke purani value padhe, aur writer ke database update aur key delete ke baad use cache mein wapas store kar de. Woh stale copy TTL tak zinda rehti hai. Write-behind window jaan-bujhkar badhata hai: background flush land hone tak database khud peeche hai. Chhota TTL, der se doosra delete, ya write-through window chhota karte hain; jab tak cache copy hai, koi use zero nahi karta. Jo value kabhi stale nahi honi chahiye — payment se pehle balance check — use cache se serve hi mat karo.

## Example

### Estimation: misses, stampede, avalanche

Maan lo service har second 20,000 baar padhti hai, hit ratio 96% hai. Misses 20,000 ka 4% hain, isliye har second 800 queries database tak jaati hain. Hit ratio 92% par fisle toh misses dugne, 1,600 QPS, jabki hit ratio sirf chaar point hila.

Stampede ke liye maan lo ek key ke expire hone wale second mein 2,000 requests aati hain. Bina coordination ke ek value ke liye 2,000 tak database queries chal sakti hain. Single-flight se 1 leader query karta hai aur 1,999 requests uska result share karti hain.

Avalanche ke liye maan lo 12,000 keys ek saath ek hi 300-second TTL ke saath load hui, isliye saari 12,000 ek hi second mein expire hoti hain. Jitter expiry ko 60-second window mein faila de toh average refill rate 12,000 ÷ 60 = 200 keys per second hoga, ek 12,000-key spike ki jagah. Jitter load failata hai; kul refills kam nahi karta.

### Code mein patterns

Yeh program write patterns ko do maps se model karta hai: ek database hai, ek cache hai, aur ek queue write-behind flushes rakhti hai. Yeh sequence mein chalta hai, isliye writes ka order dikhata hai, asli concurrency nahi. Pehle guess karo: crash wali line ke baad database mein `views` kya hoga?

```java WritePatternsDemo.java run
import java.util.HashMap;
import java.util.Map;

// Write patterns: who writes the database, and when.
public class WritePatternsDemo {
    static Map<String, Integer> db = new HashMap<>();
    static Map<String, Integer> cache = new HashMap<>();
    static Map<String, Integer> pending = new HashMap<>(); // write-behind queue

    public static void main(String[] args) {
        // Write-through: cache and database together, before replying.
        cache.put("price", 499);
        db.put("price", 499);
        System.out.println("write-through price: cache=" + cache.get("price")
                + " db=" + db.get("price"));

        // Write-around: database only; the cache is not polluted.
        db.put("invoice", 77);
        System.out.println("write-around invoice: cache=" + cache.get("invoice")
                + " db=" + db.get("invoice"));

        // Cache-aside read: miss fills the cache, next read hits.
        System.out.println("read invoice (miss) -> " + db.get("invoice"));
        cache.put("invoice", db.get("invoice"));
        System.out.println("read invoice (hit) -> " + cache.get("invoice"));

        // Write-behind: reply now, flush later. A crash loses it.
        cache.put("views", 1000);
        pending.put("views", 1000);
        System.out.println("write-behind views: cache=" + cache.get("views")
                + " db=" + db.get("views") + " pending=" + pending.size());
        cache.clear(); // crash before the flush runs
        pending.clear();
        System.out.println("after crash: views in db=" + db.get("views"));

        // Write-behind that survives: the flush reaches the database.
        cache.put("views", 1001);
        pending.put("views", 1001);
        db.putAll(pending); // background flush
        pending.clear();
        System.out.println("after flush: views in db=" + db.get("views"));
    }
}
```

**Expected output**

```output
write-through price: cache=499 db=499
write-around invoice: cache=null db=77
read invoice (miss) -> 77
read invoice (hit) -> 77
write-behind views: cache=1000 db=null pending=1
after crash: views in db=null
after flush: views in db=1001
```

Doosra program teen guards dikhata hai: stampede ke liye single-flight, penetration ke liye negative caching, aur avalanche aur hot key ke liye TTL jitter aur key splitting. Bheed sequence mein hai; asli system mein per-key lock ya future se waiters sach mein wait karte hain. Guess karo kul kitni database queries chalengi.

```java StampedeGuardDemo.java run
import java.util.HashMap;
import java.util.Map;

// Guards: single-flight, negative caching, jitter, hot-key split.
public class StampedeGuardDemo {
    static Map<String, Integer> db = new HashMap<>(Map.of("menu", 40));
    static Map<String, Integer> cache = new HashMap<>();
    static int dbQueries = 0;

    static Integer load(String key) {
        dbQueries++;
        Integer value = db.get(key);
        cache.put(key, value); // null marker = negative cache entry
        return value;
    }

    public static void main(String[] args) {
        // Stampede: 5 requests, one expired key, one leader loads.
        Integer shared = load("menu");
        System.out.println("leader loaded menu=" + shared);
        for (int i = 0; i < 4; i++) {
            System.out.println("waiter shared menu=" + shared);
        }

        // Penetration: a missing key is asked twice, queried once.
        System.out.println("get ghost -> " + load("ghost"));
        System.out.println("get ghost (negative hit) -> " + cache.get("ghost"));

        // Avalanche guard: jitter spreads expiry over 60 seconds.
        for (int i = 0; i < 5; i++) {
            int ttl = 300 + (i * 13) % 61; // deterministic stand-in for random
            System.out.println("key" + i + " ttl=" + ttl + "s");
        }

        // Hot key: 800 reads split over 8 copies, 100 reads each.
        int[] copies = new int[8];
        for (int i = 0; i < 800; i++) {
            copies[i % 8]++;
        }
        System.out.println("hot key copies: " + copies[0] + " reads each, "
                + copies.length + " copies");
        System.out.println("db queries: " + dbQueries);
    }
}
```

**Expected output**

```output
leader loaded menu=40
waiter shared menu=40
waiter shared menu=40
waiter shared menu=40
waiter shared menu=40
get ghost -> null
get ghost (negative hit) -> null
key0 ttl=300s
key1 ttl=313s
key2 ttl=326s
key3 ttl=339s
key4 ttl=352s
hot key copies: 100 reads each, 8 copies
db queries: 2
```

## Dry run

Pehle program mein write-through jawab se pehle 499 dono maps mein daalta hai, isliye cache aur database ek baat karte hain. Write-around invoice sirf database mein daalta hai, isliye cache null print karta hai; phir cache-aside read miss hokar 77 load karta hai, cache bharta hai, aur agla read hit hota hai. Write-behind views=1000 cache aur pending queue mein daalta hai jabki database abhi null print karta hai, aur simulated crash dono saaf kar deta hai, isliye woh confirm write kho gaya. Doosra write-behind value, 1001, bach gaya kyunki flush ne crash se pehle pending queue database mein copy kar di.

Doosre program mein leader ekmatra menu query chalata hai aur chaar waiters 40 share karte hain, isliye paanch requests ki keemat ek query hai. Missing `ghost` key ek baar query karke null marker store karti hai, isliye doosri maang negative hit hai, bina query ke. Jitter paanch keys ko 300, 313, 326, 339 aur 352 second ke TTL deta hai, isliye woh ab saath expire nahi hoti. 800 hot-key reads 8 copies par round-robin hoti hain, har copy par 100 reads. Kul database queries: 2.

## Common mistakes

- Paise ya booking ke liye write-behind chunna: flush se pehle crash confirm writes kho deta hai.
- Null results lambi TTL ke saath cache karna: baad mein bani key negative entry expire hone tak "not found" bolti rehti hai.
- Har key ko bilkul ek jaisi TTL dena: saath load hui keys saath expire hokar avalanche karti hain.
- Hot key ko copies mein split karke write par sirf ek copy update karna: baaki copies ke readers ko stale value milti hai.
- Delete-after-write ko poori tarah consistent samajhna: refill race stale window chhodti hai jise sirf TTL bandhta hai.
- Write-around use karke maan lena ki cached copy khud update ho jaayegi: key pehle se cached thi toh TTL ya delete tak stale rahegi.

## Summary

- **Pattern matlab kaun kya kab likhta hai.** Cache-aside aur read-through miss par bharte hain; write-through dono jagah synchronously likhta hai; write-behind database write taal deta hai; write-around cache chhod deta hai.
- **Default cache-aside rakho.** Cache fail hone par reads sirf dheeme hote hain, aur confirm write cache se kho nahi sakta; baaki patterns ko apni jagah kamaani hogi.
- **Miss ka hisaab tez hai.** 20,000 reads per second par 96% hit ratio matlab 800 database QPS, aur 92% par fisalna use dugna karke 1,600 QPS kar deta hai.
- **Naam wale failures, naam wale guards.** Single-flight (stampede), chhote TTL ki negative caching (penetration), TTL jitter (avalanche), aur key splitting ya local copy (hot key).
- **Consistency window hai, vaada nahi.** Har pattern kuch stale window chhodta hai; TTL use bandhta hai, aur jo data kabhi stale nahi hona chahiye use cache mat karo.

Agla chapter object-storage hai, jahan memory ki copies se aage badhkar files aur blobs durable storage mein jaate hain.

## Practice

1. Ek service har second 15,000 baar padhti hai, hit ratio 94% hai. Har second kitni queries database tak jaati hain, aur hit ratio 88% par gir jaaye toh kya hoga?

:::answer
Misses 15,000 ka 6% hain, isliye 900 QPS database tak jaate hain. 88% hits par misses 15,000 ka 12% hain, isliye 1,800 QPS database tak jaate hain — load dugna ho gaya.
:::

2. 9,000 keys ek saath load hui. Ek shared TTL se woh ek hi second mein expire hoti hain; jitter expiry ko 45 second mein faila de toh average refill rate kya hoga?

:::answer
Bina jitter ke 9,000 tak refills ek second mein girte hain. 45 second mein jitter se average 9,000 ÷ 45 = 200 refills per second hoga. Kul refills wahi rehte hain; sirf spike fail jaata hai.
:::

3. Ek hot key ko ek cache node par 4,800 reads per second milti hain. Tum use 12 suffix wali copies mein split karte ho aur reads barabar failti hain. Har copy ko kitni reads per second milengi, aur write ko kya karna hoga?

:::answer
Har copy ko 4,800 ÷ 12 = 400 reads per second milengi. Write ko saari 12 copies update ya delete karni hongi; sirf ek update karne se baaki 11 stale value serve karti rahengi.
:::

4. Tumhari team checkout tez karne ke liye seat booking par write-behind propose karti hai. Woh failure batao jo ise reject karta hai, aur ek surakshit pattern ka naam lo.

:::answer
Cache background flush se pehle crash ho jaaye toh confirm bookings kho jaati hain, jabki users ko success bola ja chuka tha. Write-through use karo, ya cache-aside jismein database pehle likha jaaye, taaki confirm booking jawab se pehle durable ho.
:::

## Interview Q&A

:::qa
Cache-aside ya read-through: asal farq kya hai?
---
Bolo: "Cache-aside mein app cache check karta hai, miss par load karke bharta hai. Read-through mein app sirf cache se maangta hai aur library miss par load karti hai. Stale window wahi rehti hai; sirf loading code ka malik badalta hai."
:::

:::qa
Write-behind kab chal sakta hai, aur kab nahi?
---
Bolo: "Write-behind database likhne se pehle jawab deta hai, isliye tez hai lekin flush se pehle crash confirm writes kho deta hai. Main ise sirf wahan use karta hoon jahan aakhri kuch writes khona chal sakta ho, jaise view counts. Payment aur booking mein jawab se pehle database likhna zaroori hai."
:::

:::qa
Stampede, penetration aur avalanche kaise rokte ho?
---
Bolo: "Single-flight stampede rokta hai: ek leader load karta hai, baaki share karte hain. Chhote TTL ki negative caching missing keys ki penetration rokti hai. TTL jitter avalanche rokta hai, kyunki expiry fail jaati hai, saari keys saath expire nahi hoti."
:::

:::qa
Kya delete-after-write poori tarah consistent hai?
---
Bolo: "Nahi. Reader miss karke purani value padh sakta hai aur writer ke database update aur key delete ke baad cache phir bhar sakta hai. Woh stale copy TTL expire hone tak zinda rehti hai. Chhota TTL ya der se doosra delete window chhota karta hai, khatm nahi."
:::

:::qa
Ek hot key kaise handle karte ho?
---
Bolo: "Main use suffix wali copies mein split karke kai nodes par rakhta hoon taaki reads fail jaayein, aur writes har copy update ya delete karti hain. Ya chhote TTL wala local in-process copy rakhta hoon. Dono haal mein split se aayi staleness bandhi rehti hai."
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

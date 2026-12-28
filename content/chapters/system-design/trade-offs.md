---
title: "Trade-offs"
slug: trade-offs
section: system-design
description: "Gain vs loss ka decision framework: latency, consistency, cost aur complexity ke axes, reversible vs one-way decisions, cache ke hisaab ke saath (960 ms vs 4,000 ms)."
tags: ["trade-off","decision","latency","consistency"]
code: java
interview:
  prompt: "A teammate proposes caching and read replicas to make everything faster. In 90 seconds: how do you judge the trade, put numbers on both sides, and know when to revisit?"
  junior: "Caching and replicas are standard wins, so add both everywhere. Faster reads are the goal and stale data is a minor detail users will not notice."
  senior: "Name the gain, the loss and the requirement each side serves. For 100 reads at 40 ms origin and 2 ms cache, an 80% hit rate cuts total read work from 4,000 ms to 960 ms, an average of 9.6 ms, but a 30-second TTL permits reads up to 30 seconds stale, so never cache balances or seat locks. Prefer reversible choices until measurement forces a one-way door like a shard key, measure stale complaints as well as hit rate after shipping, and set a revisit trigger for when load or team size flips the trade."
---

## Why it matters

Gali wala shortcut das minute bachaata hai, lekin baarish mein woh keechad ban jaata hai aur joote keemat chukaate hain. Main road dheemi hai aur hamesha sookhi rehti hai. Koi raasta "better" nahi hai; har raasta time ko risk se badalta hai, aur sahi choice din par depend karti hai. System design ki choices bhi aise hi kaam karti hain, bas keemat stale data, paiso, ya raat 3 baje ke page mein chukaani padti hai.

Yeh frame na ho toh jawab vigyapan jaise lagte hain: "caching se tez ho jaata hai." Yeh frame ho toh aap gain, loss, aur woh shart batate ho jo jawab palat deti hai, aur interviewer asal mein yahi score karta hai. Asli job mein yeh har design review mein dikhta hai, jahan kisi ko bolna padta hai ki team kya chhod rahi hai.

## Definition

Trade-off woh choice hai jisme ek property behtar karne se dusri bigadti hai, isliye aap woh chunte ho jo aapke workload ko sabse zyada keemti hai.

Jin axes par aap sabse zyada trade karte ho: latency (ek request kitni tez lagti hai), throughput (per second kitni), consistency ya freshness (data kitna current hai), availability (jawab milta bhi hai ya nahi), durability (confirm kiya data kho sakta hai ya nahi), cost (machines aur paisa), aur complexity (banana aur chalaana kitna mushkil hai). Achha jawab kam se kam do axes ka naam leta hai aur dono taraf number rakhta hai.

Chhota example: menu cache karne se read 40 ms se 2 ms ho jaata hai, aur badle mein reader 30 second tak purani price dekh sakta hai. Tez, lekin shayad stale: yahi sentence ek trade-off hai.

### Classic trade-offs, ek table

| Choice | Aapko milta hai | Aap khote ho | Kab chunein |
| --- | --- | --- | --- |
| TTL wala cache | Latency aur database load girta hai | Freshness: TTL ke andar stale reads | Data dheere badle aur staleness chal sake, jaise menu |
| Read replicas (async) | Read throughput, analytics alag | Read-your-own-write: replica lag purana data dikhaata hai | Reads zyada hon aur thoda lag chal sake |
| Key se sharding | Per node write aur storage scale | Bina key wali queries shards par bikharti hain; joins mushkil ho jaate hain | Ek database data ya write rate mein fit na ho |
| Services ke beech queue | Bursts sambhal jaate hain, producers tez rehte hain | Kaam baad mein hota hai; ordering aur duplicates sambhaalna padta hai | Result usi request mein na chahiye ho |
| Database index | Us column par reads tez ho jaate hain | Writes dheeme padte hain aur storage badhta hai | Woh column aksar padha jaye, kam likha jaye |
| Data denormalize karna | Ek read sab de deta hai, join nahi | Updates ko copies chhuna padta hai; copies alag baat kar sakti hain | Read ki shakal fixed ho aur reads writes se kahin zyada hon |
| Synchronous call | Simple flow, turant jawab | Caller rukta hai; callee ki failure caller ki failure ban jaati hai | Jawab abhi chahiye ho aur callee bharosemand ho |

Kaunsa chunein? Inme se koi akela achha ya bura nahi hai. Workload tay karta hai: data kitna purana chal sakta hai, kitna load hai, kitna paisa hai, team kitni badi hai.

### Ek decision framework jo dobara use ho

1. Requirement number ke saath bolo: "menu 30 second purana chalega; seat status bilkul purana nahi chalega."
2. Do ya teen asli options likho, kuch na karna bhi shaamil karke.
3. Har option ke liye, jo axes maayne rakhte hain unpar gain aur loss likho, jahan ho sake numbers ke saath.
4. Poochho har option fail kaise hoga: kya tootega, kise pata chalega, recovery kaise hogi.
5. Faisla karo, aur revisit trigger likho: "hit rate 50% se neeche gire ya staleness ki shikaayatein aayein toh hum dobara dekhenge."

Step 5 juniors chhod dete hain. Trade-off aaj ke workload par ek shart hai; trigger batata hai shart kab khatm hoti hai.

### Reversible vs one-way decisions

Kuch decisions two-way doors hain: palatna sasta hai. Cache TTL, replica count, feature flag, instance size. Inhe tez tay karo, naapo, badlo. TTL par ek hafta behes karna khud ek bura trade hai.

Dusre one-way doors hain: palatna dheema ya dardnaak hai. Public API ki shakal jispar clients pehle se depend karte hain, stored data mein ghusi shard key, paiso ke movement par diya consistency ka vaada, laakhon rows mein likha data format. Inhe dheere sochna, likhit note, aur kabhi-kabhi prototype chahiye, kyunki galat hone ki keemat migration hai, config change nahi.

Imaandaari ki baat: kam hi decisions sach mein irreversible hote hain. "One-way" matlab palatne ki keemat itni zyada hai ki aapko aise tay karna chahiye jaise woh permanent ho.

### Cost aur complexity bhi axes hain, baad ki baat nahi

Har option paisa aur team ka dhyaan bhi kharch karta hai. Teen replicas us database ka bill teen guna kar dete hain. Queue ek aur system jodti hai jise monitor karna, backup lena aur raat ko debug karna padta hai. Jo design 20 ms bachaaye lekin chalaane ke liye specialist maange, woh chhoti team ke liye net loss ho sakta hai. Interview mein operational cost ka naam lena ("ek aur system chalaana padega") senior soch dikhaata hai, basharte aap yeh bhi bolo ki woh keemat kab dena sahi hai.

### Failure modes aur unke ilaaj

Galat axis optimize karna. Us report ki latency ghataana jiska koi intezaar nahi karta, jab checkout path timeout ho raha ho. Ilaaj: har optimization ko boli hui requirement aur number se jodo.

Waqt se pehle trade. Load aane se pehle sharding ya queue jodna, us problem ki complexity chukaana jo shayad kabhi aaye hi na. Ilaaj: naap bolne tak reversible, simple option rakho.

One-way door ko two-way samajhna. Shard key ya public API laparwahi se chunna, phir migration chukaana. Ilaaj: exactly wahan dheere ho jao jahan palatna mehanga hai; faisla aur uski wajah likh do.

Chhupa kharcha. Gain naapa gaya, loss nahi: cache hit rate ka jashn, stale-price ki shikaayatein bina ginti ke. Ilaaj: ship karne ke baad dono taraf naapo, sirf woh taraf nahi jo optimize ki thi.

Trade scale par palat jaata hai. Jo 100 req/s par sahi tha (ek database, no cache) woh 10,000 par galat hai, aur ulta bhi hota hai. Ilaaj: framework ka revisit trigger, load ya team size badalne par check kiya hua.

## Example

### Estimation: cache ka trade numbers mein

100 sequential reads lo. Origin read 40 ms leta hai; cache hit 2 ms leta hai. Cache nahi: 100 x 40 = 4,000 ms total read work. 80% hit rate par: 80 x 2 + 20 x 40 = 160 + 800 = 960 ms, 3,040 ms ki bachat. 50% par: 50 x 2 + 50 x 40 = 2,100 ms. Dhyaan do yeh number kya hai: 100 reads ka total kaam, ek user ka intezaar nahi. Ek user ko hit par 2 ms ya miss par 40 ms dikhta hai; 80% par average 9.6 ms hai.

Loss wali taraf: 30-second TTL par, entry cache hone ke 10 second baad aayi read TTL ke andar hai (10 < 30), isliye woh cache se milti hai aur 30 second tak purani ho sakti hai. Age 30 ya zyada par entry expire hoti hai aur read origin par wapas jaati hai.

### Code mein decision score karna

Wahi do options, cache ya no cache, do workloads ke neeche score kiye hue. Scores 0 se 10 tak ke judgement inputs hain; weights workload ki awaaz hain. Pehle guess karo: menu aur seat lock ke beech winner badlega?

```java TradeoffDemo.java run
// Same options, different weights: the workload flips the decision.
public class TradeoffDemo {
    static double score(double wLatency, double wFresh, double wCost,
                        int latency, int fresh, int cost) {
        return wLatency * latency + wFresh * fresh + wCost * cost;
    }

    public static void main(String[] args) {
        int reads = 100, hitMs = 2, missMs = 40;
        for (int hitRate : new int[]{0, 50, 80, 95}) {
            int hits = reads * hitRate / 100;
            int total = hits * hitMs + (reads - hits) * missMs;
            System.out.println("hit rate " + hitRate + "% -> total " + total + " ms");
        }
        // Cache scores: latency 9, freshness 5, cost 7.
        // No cache:     latency 4, freshness 10, cost 9.
        System.out.printf("menu (latency-heavy): cache %.1f vs no cache %.1f%n",
                score(0.5, 0.2, 0.3, 9, 5, 7), score(0.5, 0.2, 0.3, 4, 10, 9));
        System.out.printf("seat lock (freshness-heavy): cache %.1f vs no cache %.1f%n",
                score(0.2, 0.7, 0.1, 9, 5, 7), score(0.2, 0.7, 0.1, 4, 10, 9));
    }
}
```

**Expected output**

```output
hit rate 0% -> total 4000 ms
hit rate 50% -> total 2100 ms
hit rate 80% -> total 960 ms
hit rate 95% -> total 390 ms
menu (latency-heavy): cache 7.6 vs no cache 6.7
seat lock (freshness-heavy): cache 6.0 vs no cache 8.7
```

Dusra program index ki keemat bhi aise hi lagata hai: woh per read 20 ms bachaata hai aur per write 0.5 ms leta hai, 1,000 writes per second par. Guess karo woh keemat dena kahan band karta hai.

```java IndexTradeoffDemo.java run
// An index trades write cost for read speed; volume decides.
public class IndexTradeoffDemo {
    public static void main(String[] args) {
        int writesPerSec = 1000;
        double writeCostMs = 0.5;   // extra cost per write
        double readSavingMs = 20;   // saved per read
        for (int readsPerSec : new int[]{50, 10}) {
            double saved = readsPerSec * readSavingMs;
            double paid = writesPerSec * writeCostMs;
            System.out.printf("reads %d/s: saved %.0f ms/s, paid %.0f ms/s, net %+.0f ms/s%n",
                    readsPerSec, saved, paid, saved - paid);
        }
    }
}
```

**Expected output**

```output
reads 50/s: saved 1000 ms/s, paid 500 ms/s, net +500 ms/s
reads 10/s: saved 200 ms/s, paid 500 ms/s, net -300 ms/s
```

## Dry run

Pehle latency loop: 0% hits par saari 100 reads 40 ms chukaati hain, total 4,000. 80% par hits 80 hain, isliye 80 x 2 = 160 aur 20 misses x 40 = 800, total 960. 95% par 95 x 2 = 190 aur 5 x 40 = 200, total 390: aakhiri misses haavi rehte hain, isiliye upar ke paas hit-rate girna chubhta hai. Phir scoring: menu ke liye weights latency ko pasand karte hain (0.5), isliye cache 0.5x9 + 0.2x5 + 0.3x7 = 4.5 + 1.0 + 2.1 = 7.6 score karta hai, no-cache ke 2.0 + 2.0 + 2.7 = 6.7 ke saamne, aur cache jeet-ta hai. Seat lock ke liye freshness ka weight 0.7 hai, isliye cache 1.8 + 3.5 + 0.7 = 6.0 score karta hai, 0.8 + 7.0 + 0.9 = 8.7 ke saamne, aur no-cache jeet-ta hai. Technology ke baare mein kuch nahi badla; weights ne, matlab requirement ne, jawab palat diya. Scores khud judgement hain, measurement nahi: code sirf judgement ko saaf aur compare karne layak banaata hai. Index program bhi wahi shakal hai: 50 reads per second par woh 50 x 20 = 1,000 ms/s bachaata hai aur 1,000 x 0.5 = 500 ms/s chukaata hai, net +500; 10 reads par woh sirf 200 bachaata hai aur phir bhi 500 chukaata hai, net -300. Wahi index, ulta faisla, kyunki volume badal gaya.

## Common mistakes

- Sirf upside bolna: "cache tez kar deta hai," bina staleness window bole.
- 960 ms ko ek user ka intezaar padhna; woh 100 reads ka total kaam hai, average 9.6 ms har ek.
- Freshness-critical data (seat locks, balances) hit rate ke peeche cache karna.
- Reversible choice (TTL) par dinon behes karna aur one-way choice (shard key) mein jaldi karna.
- Load aane se pehle replicas, queues ya shards jodna, complexity pehle chukaana.
- Kabhi dobara na dekhna: workload badal gaya, purana trade reh gaya.

## Summary

- **Gain, loss, shart.** Trade-off wala jawab batata hai kya behtar hota hai, kya bigadta hai, aur har taraf kab jeet-ti hai, numbers ke saath.
- **Axes.** Latency, throughput, freshness, availability, durability, cost aur complexity mudraayein hain; workload exchange rate tay karta hai.
- **Framework.** Number wali requirement, asli options, har option ka gain aur loss, failure case, faisla aur revisit trigger.
- **Door ki type speed tay karti hai.** Reversible decisions (TTL, replica count) tez jaate hain; one-way wale (public API, shard key) dheere soche jaate hain.
- **Wahi tech, ulte jawab.** Cache menu ke liye jeet-ta hai (7.6 vs 6.7) aur seat lock ke liye haarta hai (6.0 vs 8.7) kyunki weights alag hain.

Aage api-design chapter is soch ko us contract par lagaata hai jispar clients depend karte hain, jahan badlaav palatna sabse mushkil hota hai.

## Practice

1. Cache hit 3 ms leta hai, origin miss 50 ms. 90% hit rate par 200 reads ka total read work kitna hai, aur bina cache ke kitna?

:::answer
Hits 180 hain, misses 20. Total: 180 x 3 + 20 x 50 = 540 + 1,000 = 1,540 ms. Cache nahi: 200 x 50 = 10,000 ms. Bachat 8,460 ms total kaam ki hai; ek user ko phir bhi ya 3 ms ya 50 ms dikhta hai, average 7.7 ms.
:::

2. Har decision ko two-way ya one-way bolo, ek line ke saath: 60 second ka cache TTL; user data ki shard key; ek read replica jodna; public API ke field names.

:::answer
TTL: two-way, config change hai. Shard key: one-way, badalne matlab stored data hilana. Read replica: two-way, load badalne par jodo ya hatao. Public API field names: one-way, clients pehle se unpar depend karte hain, isliye naam badalna unhe todta hai.
:::

3. Ek table par ek column ke liye 1,000 writes per second aur 50 reads per second aate hain. Saathi us column par "speed ke liye" index chahta hai. Trade-off frame se jawab do.

:::answer
Gain: 50 reads per second tez ho jaate hain. Loss: 1,000 writes per second mein se har ek ko index bhi update karna padta hai, aur storage badhta hai. Writes reads se 20 guna zyada hon toh loss shayad gain se bada hai, jab tak woh reads latency requirement wale critical path par na hon. Pehle read latency ka number maango; wahi requirement tay karti hai.
:::

4. Aapki team ne bursts sambhaalne ke liye queue jodi. Gain, do losses, aur ek revisit trigger batao.

:::answer
Gain: spikes mein producers tez rehte hain aur kaam girta nahi. Losses: results der se aate hain, isliye users ko apna badlaav turant nahi dikh sakta; aur queue monitor karne ke liye ek aur system hai, duplicates aur ordering sambhaalni padti hai. Revisit trigger: queue ka intezaar product ke vaade wali freshness se aksar zyada ho, ya bursts aana band ho jaayein, toh dobara dekho queue ab bhi keemat deti hai ya nahi.
:::

## Interview Q&A

:::qa
Interview mein trade-off saaf kaise bolte ho?
---
Bolo: "Main gain, loss, aur dono ke liye number bolta hoon. Menu ko 80% hit rate par cache karne se 100 reads 4,000 ms se 960 ms total kaam par aa jaati hain. Badle mein reads 30 second tak purani ho sakti hain, jo menu ke liye theek hai aur seat lock ke liye nahi."
:::

:::qa
Cache galat choice kab hai?
---
Bolo: "Jab freshness latency se zyada maayne rakhe: seat locks, balances, woh sab jahan purana jawab galat action kara de. Aur jab hit rate kam ho, kyunki tab aap complexity aur staleness chukaate ho aur speed kam milti hai. Main pehle stale-tolerant, read-heavy data cache karta hoon."
:::

:::qa
One-way door decision kya hai? Ek example do.
---
Bolo: "Woh faisla jo palatna mehanga hai, isliye main use dheere tay karta hoon. Shard key ya public API ki shakal one-way hai kyunki badalne matlab data migrate karna ya clients todna. Cache TTL two-way hai, isliye main use tez tay karke measurement se badalta hoon."
:::

:::qa
Cache ke alawa ek trade-off batao.
---
Bolo: "Async read replicas read throughput badhaate hain aur analytics ko primary se alag rakhte hain. Keemat replication lag hai, isliye user ko apna hi write thodi der nahi dikh sakta. Yeh maayne rakhe toh main us user ki reads kuch der primary par bhejta hoon."
:::

:::qa
Cost aur complexity aapke faisle mein kaise aate hain?
---
Bolo: "Har option sirf milliseconds nahi, paisa aur team ka dhyaan bhi kharch karta hai. Teen replicas woh bill teen guna kar dete hain, aur queue raat ko chalaane ke liye ek aur system hai. Chhoti team ke liye main simple option rakhta hoon, jab tak measurement na bole ki load ko zyada chahiye."
:::

## Problems

HTTP caching, replication trade-offs aur Redis eviction/TTL policies par yeh official references padho:

1. [HTTP Caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)
2. [HTTP Cache-Control Header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
3. [Redis Client-Side Caching](https://redis.io/docs/latest/develop/use/client-side-caching/)
4. [Redis Key Expiration (EXPIRE)](https://redis.io/docs/latest/commands/expire/)
5. [PostgreSQL Streaming Replication](https://www.postgresql.org/docs/current/warm-standby.html#STREAMING-REPLICATION)
6. [CloudFront Cache Behavior](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Expiration.html)

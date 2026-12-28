---
title: "Latency aur throughput"
slug: latency-throughput
section: system-design
description: "Latency percentiles aur tail latency, throughput, Little's Law, bandwidth-delay product, aur har engineer ke approximate numbers."
tags: ["latency","throughput","capacity"]
code: java
interview:
  prompt: "Average latency looks fine but users complain the page is slow, and adding servers did not raise throughput as expected. In 90 seconds: which numbers do you look at and why?"
  junior: "I will check average response time and add more servers or threads to increase throughput. If the average is low, most users should be having a fast experience."
  senior: "I look at p50, p95, and p99, because fan-out amplifies the tail: a page calling 100 services each with a 1% slow chance has about a 63% chance at least one call is slow. Little's law links the rest: at 500 requests per second and 200 ms latency, 100 requests are in flight, so throughput needs concurrency or lower latency, not just more boxes. If arrivals run at 720 per second against 500 served, the backlog grows 220 per second, so I bound queues and shed load before latency explodes."
---

## Why it matters

Highway par ek car ka travel time aur har ghante guzarne wali cars ki ginti alag measurements hain. Lanes badhane se cars per hour badhti hain, kisi ek trip ka time nahi ghatta; tez sadak trip chhoti karti hai, lanes nahi badhati.

Systems dono ko milate rehte hain: dashboard requests per second theek dikhata hai jabki users seconds wait karte hain, kyunki throughput theek hai aur tail latency nahi. Interviewer yahi farq khodta hai. Asli job mein yeh latency budget, capacity planning, aur har "service up hai lekin dheemi hai" incident mein dikhta hai.

## Definition

**Latency** matlab ek request shuru se aakhir tak kitna time leti hai. **Throughput** matlab system har second kitni requests poori karta hai. Dono jude hain, lekin ek se zyada request ek saath chale toh koi dusre ka seedha ulta nahi hai.

Chhota example: 20, 40 aur 15 ms ke teen sequential hops ek request ko 75 ms latency dete hain. Aisi 100 requests ek saath chalein toh throughput 100 / 0.075 ≈ 1,333 per second ke paas ja sakta hai — wahi 75 ms latency, kahin zyada completions. Concurrency dono numbers ke beech ka pul hai, aur neeche Little's Law use pakka karta hai.

### Percentiles aur tail latency

Average un users ko chhupata hai jinhone takleef uthayi. Percentiles distribution batate hain: p50 (median) woh value hai jise aadhi requests hara deti hain; p95 matlab 95% requests us time par ya usse pehle khatm huin, matlab 20 mein 1 dheemi thi; p99 mein 100 mein 1 dheemi bachti hai. Exact definitions thodi badalti hain (nearest-rank banam interpolation), isliye zaroori ho toh apni bolo; yeh chapter sorted samples par nearest-rank leta hai.

Dheema sira **tail** hai. Tail latency isliye zaroori hai kyunki asli pages fan out karte hain: ek page 100 services ko bulaye aur har ek ke p99 threshold se upar jaane ka 1% chance ho, toh — independence maan kar — kam se kam ek call ke dheeme hone ka chance 1 − 0.99^100 ≈ 63% hai. Har service ke liye durlabh ghatna har page ke liye aam baat ban jaati hai. Isliye latency budget aam taur par p99 par hota hai, average par nahi.

Sequential hops judte hain; parallel hops sabse dheemi branch lete hain, yog nahi. Numbers jodne se pehle diagram padho.

:::diagram
title: Sequential hops judte hain
caption: Yeh path app, phir database, phir network chalata hai, isliye ek request 20 + 40 + 15 = 75 ms wait karti hai. Throughput ginata hai aise kitne paths har second khatm hote hain.
lane: app 20 ms | database 40 ms | network 15 ms
:::

### Little's Law aur queues

Little's Law teeno quantities ko jodta hai: **L = λ × W**, jahan L in-flight requests hain, λ throughput per second hai, aur W latency seconds mein hai. 500 requests per second aur 200 ms latency par L = 500 × 0.2 = 100 requests har pal in flight hain — yahi threads, connections aur memory hai jo aapko provision karni hai. Latency dugni hokar 400 ms ho jaaye aur throughput wahi rahe toh in-flight dugna hokar 200 ho jaata hai. Dheemi dependencies sirf users ko nahi satati; woh aapka concurrency budget khaati hain.

Queues latency dekar stability khareedti hain. 720 requests per second aayein aur workers 500 khatm karein toh backlog har second 220 badhta hai; 10 seconds baad 2,200 requests wait karti hain. Phir arrivals girkar 300 per second ho jaayein toh bache 200 per second backlog ko 2,200 / 200 = 11 seconds mein drain karte hain. Unbounded queue overload ko unbounded waiting aur memory growth bana deti hai, isliye production queues bounded hoti hain, bound ke baad load shedding ya rejection ke saath.

### Bandwidth-delay product

Bandwidth aur latency link par bhi judte hain. Bandwidth-delay product batata hai pipe bharne ke liye kitna data in flight chahiye: bandwidth × round-trip time. 80 ms round-trip wali 1 Gbit/s link 1,000,000,000 × 0.08 = 80 million bits, matlab 10 MB, in flight rakhti hai. Sender ko ek baar mein sirf 64 KB unacknowledged rakhne ki ijaazat ho toh throughput 64,000 / 0.08 = 800,000 bytes per second ke paas ruk jaata hai, lagbhag 6.4 Mbit/s — tez link rengti hui, kyunki limit window hai, bandwidth nahi. Isliye lambi doori ko bade windows aur parallel streams chahiye, sirf badi link nahi.

### Har engineer ke numbers

Aam modern hardware ke approximate orders of magnitude, approximate bole gaye kyunki hardware aur load inhe hilate hain; kisi row ke aas-paas design karne se pehle apna system naapo.

| Operation | Approximate latency | Note |
| --- | --- | --- |
| CPU cycle (3 GHz) | lagbhag 0.3 ns | Woh ghadi jisse baaki sab tulte hain |
| L1 cache access | lagbhag 1 ns | Kuch cycles |
| Main memory (RAM) access | lagbhag 80–100 ns | L1 se takreeban 100 guna |
| NVMe SSD random read | lagbhag 20–100 µs | Queue depth aur device se badalta hai |
| Spinning disk seek | lagbhag 5–10 ms | Mechanical movement haavi hai |
| Same-datacenter round trip | lagbhag 0.2–1 ms | Switching aur stack overhead shamil |
| Intercontinental round trip | lagbhag 100–250 ms | Fibre mein light speed se bandha; koi code nahi hatata |

Yaad rakhne wala pattern farq hai: memory cache se lagbhag 100 guna dheemi hai, disk seek SSD read se lagbhag 100 guna dheemi hai, aur samundar paar karna saikdon milliseconds kharch karta hai jo koi optimisation wapas nahi la sakti. Design data ko paas laata hai (caching, replicas, edge) bilkul isliye kyunki doori hi latency hai.

### Trade-offs

| Choice | Throughput par asar | Latency par asar | Cost |
| --- | --- | --- | --- |
| Requests ki batching | Badhta hai: fixed costs bant-te hain | Har item batch ka wait karta hai | Complexity; partial failures |
| Queue jodna | Completions worker speed par rehte hain | Wait karti requests dheemi hoti hain | Memory; unbounded ho toh stale kaam |
| Parallel fan-out | Har second zyada kaam | Sabse dheemi branch tay karti hai; tail badhta hai | Load services mein guna ho jaata hai |
| Hot reads cache karna | Database load girta hai | Hits memory time mein jawab dete hain | Expiry tak stale values |
| Compression | Har link-second mein zyada payload | Har request mein CPU time judta hai | CPU budget; chhote payloads shayad na sikudein |

### Failure modes aur unke ilaaj

- **Sirf average wale dashboards.** Mean latency theek lagti hai jabki p99 users timeout hote hain. Ilaaj: averages ke average par nahi, histograms se p95/p99 par alert karo.
- **Fan-out se tail amplification.** Ek dheemi branch poora page rok deti hai. Ilaaj: har call par timeout, tail ke liye hedged requests (extra load ki cost par), aur zaroorat se zyada fan-out nahi.
- **Unbounded queue.** Overload minutes ki waiting aur phir memory failure ban jaata hai. Ilaaj: queue ko bound karo; bound ke baad load shed ya reject karo taaki kuch requests jaldi fail hon, sab dheeme nahi.
- **Retry storms.** Timeouts retries chalate hain jo pehle se saturated service par load jodti hain. Ilaaj: backoff aur jitter ke saath bounded retries, aur retry budget.
- **Head-of-line blocking.** Ek dheemi request shared connection ya thread par peeche ka sab rok deti hai. Ilaaj: dheeme paths ko alag pools (bulkheads) se alag karo aur har dependency par concurrency cap karo.
- **Saturation par chalna.** 100% utilisation ke paas queueing delay tez badhta hai, isliye chhoti load badhotri badi latency chhalang laati hai. Ilaaj: headroom targets aur saturation se pehle autoscaling, baad mein nahi.

## Example

Bees sampled request latencies, milliseconds mein, pehle se sorted: 12, 15, 18, 20, 22, 25, 28, 30, 34, 38, 42, 47, 52, 58, 65, 74, 85, 95, 140, 300. Mean hai 1,200 / 20 = 60 ms. Nearest-rank se p50 dasvi value hai, 38 ms; p95 unneesvi hai, 140 ms; p99 beesvi hai, 300 ms. "60 ms average" bolna chhupata ki sabse dheeme user ne uska paanch guna wait kiya. Pehle program ka output dekhne se pehle har percentile guess karo.

```java PercentileDemo.java run
import java.util.Arrays;

// Percentiles by nearest-rank on sorted samples.
public class PercentileDemo {
    static int percentile(int[] sorted, int p) {
        int rank = (int) Math.ceil(p / 100.0 * sorted.length);
        return sorted[Math.max(0, rank - 1)];
    }

    public static void main(String[] args) {
        int[] ms = {12, 15, 18, 20, 22, 25, 28, 30, 34, 38,
                42, 47, 52, 58, 65, 74, 85, 95, 140, 300};
        Arrays.sort(ms);
        int sum = 0;
        for (int v : ms) sum += v;
        System.out.println("n = " + ms.length);
        System.out.printf("mean = %.1f ms%n", sum / (double) ms.length);
        System.out.println("p50 = " + percentile(ms, 50) + " ms");
        System.out.println("p95 = " + percentile(ms, 95) + " ms");
        System.out.println("p99 = " + percentile(ms, 99) + " ms");
    }
}
```

**Expected output**

```output
n = 20
mean = 60.0 ms
p50 = 38 ms
p95 = 140 ms
p99 = 300 ms
```

Dusra program Little's Law, fan-out tail probability, aur upar wale sections ka queue backlog chalata hai.

```java LittleLawDemo.java run
// Little's Law, fan-out tail risk, and queue drain time.
public class LittleLawDemo {
    public static void main(String[] args) {
        double throughput = 500;              // requests per second
        System.out.println("in flight at 200 ms: " + (int) (throughput * 0.2));
        System.out.println("in flight at 400 ms: " + (int) (throughput * 0.4));
        double slowPage = 1 - Math.pow(0.99, 100);
        System.out.printf("page with a slow call: %.1f%%%n", slowPage * 100);
        int backlog = (720 - 500) * 10;
        System.out.println("backlog after 10 s: " + backlog);
        System.out.println("drain seconds at 200/s spare: " + backlog / 200);
    }
}
```

**Expected output**

```output
in flight at 200 ms: 100
in flight at 400 ms: 200
page with a slow call: 63.4%
backlog after 10 s: 2200
drain seconds at 200/s spare: 11
```

## Dry run

Dono programs trace karo. Percentiles: 20 values ka yog 1,200 hai, isliye mean 60.0 print hota hai. p50 ka nearest-rank ceil(0.50 × 20) = 10 hai, aur dasvi sorted value 38 hai. p95 ke liye ceil(0.95 × 20) = 19, aur unneesvi value 140 hai. p99 ke liye ceil(0.99 × 20) = 20, aur beesvi value 300 hai — sirf 20 samples par p99 bas maximum hai, isliye asli p99 ko kahin zyada samples chahiye. Little's Law: 500 × 0.2 = 100 in flight, aur latency dugni hokar 0.4 s hone se 200 ho jaata hai. Fan-out: 0.99^100 ≈ 0.366, isliye 1 − 0.366 ≈ 0.634, 63.4% print hota hai. Queue: (720 − 500) × 10 = 2,200 wait karti hain, aur 2,200 / 200 = 11 seconds drain mein.

## Common mistakes

- p99 users ke timeout hote hue average latency bolna.
- Parallel hops ko sequential ki tarah jodna, ya sequential ka max lena.
- Kai requests ek saath chalte hue throughput ko 1 / latency ginna.
- Queue ko unbounded badhne dena aur us waiting ko "reliability" kehna.
- Timeout hui requests ko turant retry karke saturated service par load jodna.
- Hardware latency numbers ko exact bolna, approximate aur load-dependent ki jagah.

## Summary

- **Do alag sawaal.** Latency ek request ka wait hai; throughput completions per second hai; concurrency dono ko jodti hai.
- **Percentiles tail ko dikhate hain.** Sample mein mean 60 ms ne p50 38 ms, p95 140 ms aur p99 300 ms chhupaye.
- **Fan-out tail ko badhata hai.** 1% dheemi har ek ke saath 100 calls par lagbhag 63% pages dheemi call se takraate hain, independence maan kar.
- **Little's Law concurrency size karta hai.** L = λ × W: 200 ms par 500 per second matlab 100 in flight, aur dugni latency matlab 200.
- **Doori hi latency hai.** Memory, SSD, disk, datacenter aur samundar orders of magnitude se alag hain; windows chhote hon toh bandwidth-delay product throughput cap karta hai.

Aage networking chapter ek request ke peeche DNS, TCP aur TLS tak jaata hai.

## Practice

1. Das sorted latencies ms mein: 10, 20, 30, 40, 50, 60, 70, 80, 90, 500. Nearest-rank se mean, p50 aur p95 do.

:::answer
Yog 950 hai, isliye mean 95 ms hai. p50 rank ceil(0.50 × 10) = 5 hai, paanchvi value, 50 ms. p95 rank ceil(0.95 × 10) = 10 hai, dasvi value, 500 ms. Mean median se upar hai kyunki ek 500 ms request use kheenchti hai, aur 10 samples par p95 bas maximum hai.
:::

2. Ek service 250 ms average latency par har second 800 requests poori karti hai. Kitni requests in flight hain, aur latency aadhi ho jaaye toh kya hota hai?

:::answer
Little's Law: L = 800 × 0.25 = 200 requests in flight. Latency aadhi hokar 125 ms ho toh wahi throughput par 800 × 0.125 = 100 in flight. Bachi hui concurrency woh threads aur connections hain jo ab provision nahi karne.
:::

3. Ek link 40 ms round-trip time ke saath 500 Mbit/s chalti hai. Uska bandwidth-delay product kya hai?

:::answer
500,000,000 bits/s × 0.04 s = 20,000,000 bits, matlab pipe bharne ke liye 2.5 MB in flight. Usse kam unacknowledged rakhne wala sender link ko saturate nahi kar sakta, woh kitna bhi tez ho.
:::

4. Arrivals 20 seconds tak 600 per second capacity ke saamne 900 per second chalte hain, phir girkar 400 per second ho jaate hain. Backlog kitna bada hai, aur drain hone mein kitna lagega?

:::answer
Backlog 900 − 600 = 300 per second badhta hai, 300 × 20 = 6,000 requests tak. Girne ke baad bachi capacity 600 − 400 = 200 per second hai, isliye drain mein 6,000 / 200 = 30 seconds lagte hain — jinme queued requests wait karti rehti hain.
:::

## Interview Q&A

:::qa
Latency ya throughput: pehle kya optimise karte hain?
---
Bolo: "Main poochta hoon user kya mehsoos karta hai aur business kiski keemat deta hai. Users latency mehsoos karte hain, khaas taur par p95 aur p99; capacity cost throughput ke peeche chalta hai. Main dono ka budget alag rakhta hoon, kyunki batching ya queues se throughput badhana aksar ek request ki latency bigaadta hai."
:::

:::qa
Average latency ki jagah p99 kyun bolte hain?
---
Bolo: "Average tail ko chhupata hai: mere sample mein mean 60 ms tha jabki p99 300 ms tha. Scale par sabse dheema 1% bhi asli users ki badi ginti hai. Main histograms se percentiles par alert karta hoon aur mean ko sirf rough sanity check rakhta hoon."
:::

:::qa
Fan-out tail latency ko kaise badalta hai?
---
Bolo: "Page apni sabse dheemi branch ka wait karta hai, isliye durlabh dheemapan jud jaata hai. Har ek 1% dheemi hone ke chance ke saath 100 calls par lagbhag 63% pages dheemi call se takraate hain, independence maan kar. Timeouts, hedged requests aur chhota fan-out ilaaj hain, har ek load ki cost ke saath."
:::

:::qa
Little's Law practice mein kya batata hai?
---
Bolo: "In-flight requests barabar hain throughput guna latency, L = λ × W. 200 ms par 500 requests per second matlab provision karne ke liye 100 concurrent requests. Dependency dheemi ho toh throughput rukne par bhi concurrency kharch badhta hai, yahi hai ki dheemi services thread pools kaise khaali karti hain."
:::

:::qa
Throughput flat rehte latency kaise badh sakti hai?
---
Bolo: "Workers har second fixed ginti khatm karte hain jabki extra arrivals queue hoti hain. Completions per second flat rehte hain, lekin har queued request zyada wait karti hai. Load shedding wali bounded queue us wait ko finite rakhti hai, use bina limit badhne dene ki jagah."
:::

:::qa
Bandwidth-delay product kya hai aur parwah kyun karein?
---
Bolo: "Yeh bandwidth guna round-trip time hai: woh data jo link bharne ke liye in flight chahiye. 80 ms par 1 Gbit/s ko 10 MB in flight chahiye, isliye 64 KB window throughput ko lagbhag 6.4 Mbit/s par cap karta hai. Doori bade windows aur parallel streams maangti hai, sirf badi links nahi."
:::

## Problems

Official docs:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
3. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

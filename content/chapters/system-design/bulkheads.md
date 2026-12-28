---
title: "Bulkheads"
slug: bulkheads
section: system-design
description: "Per-dependency thread-pool aur semaphore bulkheads, Little's-law sizing, bounded queues aur rejection, aur connection-pool isolation."
tags: ["bulkhead","pool","permits"]
code: java
interview:
  prompt: "The payments provider slows to timeouts and suddenly search, which is healthy, also stops responding. In 90 seconds: why did one slow dependency eat the whole service, and how do you isolate it?"
  junior: "I will increase the thread pool and add timeouts so slow payment calls finish eventually. More threads should give search enough capacity to keep working."
  senior: "Slow calls hold threads: payments at 40 per second and 50 ms need only 2 concurrent calls, but at a 2-second timeout they want 80, swallowing a shared 60-thread pool that search needs just 6 of. I give each dependency its own bounded pool or semaphore sized from p99 latency, say 16 payment permits, with a short queue and fast 503 rejection. The cost is idle fragmented capacity, but a payment stall then rejects payments only, and I alert on pool saturation."
---

## Why it matters

Ship ka hull paani-band compartments (bulkheads) mein banta hota hai: ek bhare toh baaki sookhe. Shared thread pool wale server mein compartments nahi: ek slow payment provider saare threads pakad leta hai, phir healthy search/health checks bhi fail hote hain.

Bulkhead har dependency ko threads/permits ka apna limited hissa deta hai, taaki failure apne compartment mein rahe — har us service mein jo bahar ki dependencies call karti hai.

## Definition

**Bulkhead** shared resource (threads, concurrent calls, connections) ko har dependency/workload ke bounded pools mein baant-ta hai. Ek pool bhare toh sirf usi ki extra calls reject/queue hoti hain; baaki apna hissa rakhti hain. Example: payments max 16 concurrent calls, search 30 — payment stall search ke 30 nahi le sakta.

### Slow dependencies pools kyun khaati hain: Little's law

Little's law kehta hai average concurrency L = λ × W, jahan λ arrival rate aur W har call ka average samay hai. Payments 40 requests per second aur 50 ms latency par L = 40 × 0.05 = 2 concurrent calls maangta hai. Provider bigde aur calls 2-second timeout tak jaayein toh L = 40 × 2 = 80. Traffic nahi badha; sirf dheemepan ne pakde hue threads 40 guna kar diye.

Shared 60-thread pool mein woh 80 chahe hue slots saare 60 le lete hain aur baaki queue karte hain. Search ko sirf 300 × 0.02 = 6 concurrent calls chahiye, lekin use ek bhi nahi milta, kyunki payments sab pakde hue hai. Yeh chain — slow dependency, pakde threads, queueing, timeouts, retries se aur load, upstream pools bharna — **cascading failure** hai. Bulkhead ise pehle step par todta hai: payments 16 par cap, har call 2 second ki toh zyada se zyada 16 / 2 = 8 payment calls per second complete, baaki 32 per second tez reject, aur search chalta rehta hai.

### Bulkhead ka size

Size support karne wale rate aur latency se rakho: permits ≈ target λ × p99 latency, plus headroom. Payments 40 per second aur 250 ms p99 par 10 chahiye, toh 16 permits headroom dete hain. Mean latency se size pool chhota kar deta hai, kyunki slow-tail calls permits sabse lambi pakadti hain.

Phir total host limits — threads, memory, file descriptors, downstream capacity — se check karo. Ek thread ka reserved stack aam taur par 512 KB se 1 MB hota hai (configurable, saara resident nahi), toh 100 pool threads heap se pehle lagbhag 50–100 MB reserve karte hain.

### Semaphore bulkhead banam thread-pool bulkhead

**Semaphore bulkhead** counter hai: call permit lekar shuru, baad mein wapas. Caller thread kaam karta hai — overhead kam, extra queue nahi. Pakad: atki call ko koi chhod nahi sakta; client timeout na maane toh caller thread/permit pakde rehte hain. Bharosemand client timeouts wali calls ke liye sahi hai.

**Thread-pool bulkhead** dependency ko dedicated threads/bounded queue deta hai. Caller timeout par intezaar chhod sakta hai; blocking kaam caller threads se alag. Keemat: threads, queueing delay, context switches. Trap: `Future` timeout task rukne ki guarantee nahi, khaas kar interrupts na maane toh.

### Queue bounds aur rejection

Bulkhead queue ka intezaar tabhi kaam ka hai jab call deadline se pehle khatam ho sake. 16 threads har ek 2 second busy hon toh throughput 8 per second hai; 32 queued calls mein aakhri lagbhag 4 second intezaar karti hai — 2-second timeout se aage. Aisi queue failure der karti hai. Queue chhoti ya zero rakho, extra ko `Retry-After` ke saath 503 tez reject karo.

Rejection policy matter karti hai. Abort (throw / 503) dikhai dete hue fail karta hai aur pool bachata hai. Caller-runs load upstream dhakelta hai lekin isolation aadha tod deta hai, kyunki caller threads phir kharch hote hain. Discard kaam chupchaap girata hai, sirf wahan theek jahan loss harmless ho, jaise kuch telemetry. `ThreadPoolExecutor` ka trap bhi yaad rakho: unbounded queue ke saath pool aam taur par core size se aage nahi badhta, kyunki tasks naye threads trigger karne ki jagah queue hoti hain — toh unbounded queue ke saath bada maximum pool size zyada-tar sajawat hai.

### Per-dependency pools aur connection pools

Har important dependency ko apna bulkhead do: payments, search aur recommendations alag fail hoti hain, toh ek budget share na karein. Milti-julti kam-risk dependencies threads bachane ke liye pool share kar sakti hain.

Connections ko bhi bulkheads chahiye. Batch/checkout ek 50-connection pool share karein toh reporting saare 50 pakad checkout bhooka rakh sakti hai; alag pools (40 checkout, 10 batch) nuksaan cap karte hain. Par pools per instance multiply hote hain: 10 × 20 = 200 connections, database limit 150. Per-instance pool total limit ÷ instance count, headroom ke saath rakho.

### Trade-offs

| Row | Shared pool | Semaphore bulkhead | Thread-pool bulkhead | Alag connection pools |
| --- | --- | --- | --- | --- |
| Kya cap karta hai | Dependency ke hisaab se kuch nahi | Har dependency ki concurrent calls | Har dependency ke threads + queue | Har workload ki DB connections |
| Overhead | Sabse kam | Ek counter; lagbhag zero | Threads, queue, context switches | Tune karne ko zyada pools |
| Atki call | Shared threads pakadti hai | Caller thread + permit pakadti hai | Pool thread pakadti hai; caller intezaar chhod sakta hai | Timeout tak connection pakadti hai |
| Kab use karein | Chhoti services, ek dependency | Timeout-guarded client calls | Blocking ya CPU-heavy dependency kaam | Ek database par checkout banam batch |
| Aam galti | Ek slow dependency sabko bhooka rakhti hai | Bina asli timeout wala client | Badi queue failure der karti hai; task interrupt nahi maanta | Instances × pool size DB limit se aage |

Chunein: aam timeout-guarded HTTP calls par semaphore, blocking/CPU isolation par thread-pool, ek database par ladte workloads par alag connection pools. Shared pool sirf tab jab asal mein ek hi dependency ho.

### Failure modes aur unke ilaaj

**Shared pool se cascading failure.** Ek slow dependency saare threads pakadti hai; healthy endpoints queue, timeout, aur retries load badhati hain. Ilaaj: per-dependency bulkheads, tight timeouts, aur circuit breaker (circuit-breaker chapter) taaki tooti dependency ki calls jaldi ruken.

**Badi queue, der se failure.** Queued calls deadline ke baad intezaar karti hain, phir un jawabon par capacity kharch karti hain jo koi nahi chahta. Ilaaj: queue ko deadline ke hisaab se baandho, ya queue rakho hi mat aur `Retry-After` ke saath 503 tez reject karo.

**Bina enforced timeout wala semaphore.** Permits atki calls mein leak hote hain aur dependency theek hone ke baad bhi bulkhead bhara rehta hai. Ilaaj: client mein connect aur read timeouts enforce karo, aur permit saturation aur call duration par alert karo.

**Fragmentation aur khaali capacity.** Payments 16 par reject karta hai jabki search ka pool khaali hai; isolation peak utilization ghata-ti hai. Ilaaj: kuch fragmentation maano, p99 plus headroom se size rakho, saturation metrics se phir dekho.

**Pool total host ya database se aage.** Mil kar theek pools threads, memory ya DB limit se aage nikal jaate hain. Ilaaj: pools aur instances ke paar total budget rakho; total load-test karo.

**Chup rejection.** Bina monitor wali bulkhead-full rejections bigadti dependency chhupa deti hain. Ilaaj: rejections, active permits aur queue wait par alert rakho.

## Example

### Estimation: Little's law se sizing

Payments: healthy mein 40 per second × 0.05 second = 2 concurrent calls; timeout par 40 × 2 second = 80, shared 60-thread pool se zyada. Search: 300 × 0.02 = 6. Payments ko 16 permits par cap karne se stall ke dauran 16 / 2 = 8 completions per second hote hain aur 40 − 8 = 32 per second tez reject hote hain, jabki search ka apna pool chhua nahi jaata.

Pehla program yahi sizing hisaab karta hai. Output padhne se pehle degraded concurrency guess karo.

```java BulkheadSizingDemo.java run
// Little's law sizing: slowness, not traffic, eats the shared pool.
public class BulkheadSizingDemo {
    static int concurrency(int ratePerSec, int latencyMs) {
        return ratePerSec * latencyMs / 1000; // L = lambda x W
    }

    public static void main(String[] args) {
        int payHealthy = concurrency(40, 50);
        int payDegraded = concurrency(40, 2000);
        int search = concurrency(300, 20);
        int sharedPool = 60;
        int payPermits = 16;
        int payDonePerSec = payPermits * 1000 / 2000; // permits / latency
        System.out.println("payments healthy concurrency=" + payHealthy);
        System.out.println("payments degraded concurrency=" + payDegraded
            + " shared pool=" + sharedPool);
        System.out.println("search concurrency=" + search);
        System.out.println("bulkhead permits=" + payPermits
            + " completed per sec=" + payDonePerSec
            + " rejected per sec=" + (40 - payDonePerSec));
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
payments healthy concurrency=2
payments degraded concurrency=80 shared pool=60
search concurrency=6
bulkhead permits=16 completed per sec=8 rejected per sec=32
```

Dusra program asli semaphores use karta hai, single-threaded taaki result exact ho: payments 4 concurrent calls allow karta hai, search 3, aur ek permit release hone ke baad rejected payment call succeed hoti hai.

```java SemaphoreBulkheadDemo.java run
import java.util.concurrent.Semaphore;

// Semaphore bulkheads: each dependency has its own permit count.
public class SemaphoreBulkheadDemo {
    public static void main(String[] args) {
        Semaphore payments = new Semaphore(4);
        Semaphore search = new Semaphore(3);
        int payOk = 0, payRejected = 0;
        for (int i = 1; i <= 6; i++) {
            if (payments.tryAcquire()) {
                payOk++;
            } else {
                payRejected++; // fail fast, do not queue
            }
        }
        int searchOk = 0;
        for (int i = 1; i <= 2; i++) {
            if (search.tryAcquire()) {
                searchOk++;
            }
        }
        System.out.println("payments accepted=" + payOk
            + " rejected=" + payRejected);
        System.out.println("search accepted=" + searchOk
            + " while payments is full");
        payments.release(); // one payment call finished
        System.out.println("after one release, retry accepted="
            + payments.tryAcquire());
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
payments accepted=4 rejected=2
search accepted=2 while payments is full
after one release, retry accepted=true
```

## Dry run

Pehla program: healthy mein 2 calls in flight; 2,000 ms timeout par 80, shared 60-thread pool se zyada, toh search ki 6 calls ko thread nahi milega. 16 permits ke saath 8 complete aur 32 reject per second hote hain.

Dusra program: 4 permits ke saamne chhah koshishein 4 accept, 2 reject karti hain. Search ke apne permits se dono search calls succeed hoti hain jab payments bhara hai. Ek release ke baad retry accept hoti hai.

## Common mistakes

- Har dependency ke liye ek shared thread ya connection pool, taaki sabse slow wali sabki availability tay kare.
- Permits p99 ki jagah mean latency se size karna, phir hairaan hona ki pool slow tail par kyun saturate hota hai.
- Badi bulkhead queue jiska intezaar call deadline se aage hai, tez rejection ko der se failure mein badal kar.
- Bina enforced timeout wale client ke chaaron or semaphore bulkhead, taaki atki calls permits hamesha pakdein.
- Caller-runs rejection jo chupchaap un caller threads ko kharch kare jinhe bulkhead bachana tha.
- Har pool akela size karna jabki pools aur instances ka total host threads ya database connection limit se aage hai.

## Summary

- **Compartments failure rokte hain.** Per-dependency pools cap karte hain ki ek slow dependency service ka kitna hissa pakad sakti hai.
- **Little's law saturation samjhata hai.** Payments latency timeout tak jaane par 40 × 0.05 = 2 se 40 × 2 = 80 concurrent calls ho jaata hai, traffic badhe bina.
- **p99 plus headroom se size rakho.** Permits ≈ target rate × p99 latency; phir pools aur instances ka total host aur database limits se check karo.
- **Semaphore sasta hai, thread pool alag karta hai.** Semaphores ko enforced client timeouts chahiye; thread pools threads aur queue delay lete hain, aur intezaar karta caller timeout ho jaaye toh task rukna zaroori nahi.
- **Tez, dikhai dete hue reject karo.** Chhoti ya zero queues, `Retry-After` ke saath 503, aur rejections par alerts deadline ke baad chup queueing se behtar hain.

Agla, observability chapter un metrics aur alerts ko dekhta hai jo bulkhead bharna dikhate hain.

## Practice

1. Recommendations dependency ko 60 requests per second milti hain. Healthy latency 100 ms hai; incident mein calls 1.5-second timeout tak jaati hain. Har haal mein woh kitni concurrency chahti hai, aur bulkhead 12 permits allow kare toh incident mein kitni calls per second complete aur kitni reject hongi?

:::answer
Healthy: 60 × 0.1 = 6 concurrent calls. Degraded: 60 × 1.5 = 90. 12 permits har ek 1.5 second ke saath completions 12 / 1.5 = 8 per second hain, toh 60 − 8 = 52 per second shared threads pakadne ki jagah tez reject hoti hain.
:::

2. Thread-pool bulkhead mein 10 threads hain, har call 500 ms leti hai, aur queue 40 rakhti hai. Aakhri queued call shuru hone se pehle lagbhag kitna intezaar karti hai, aur call deadline 1 second ho toh queue samajhdari hai?

:::answer
Throughput 10 / 0.5 = 20 calls per second hai, toh 40 queued calls drain hone mein lagbhag 40 / 20 = 2 second lete hain; aakhri shuru hone se pehle lagbhag 2 second intezaar karti hai, 1-second deadline se aage. Queue bahut badi hai: use itna chhota karo ki intezaar plus service deadline mein aaye, aur baaki tez reject karo.
:::

3. Baarah instances har ek 25-connection database pool configure karte hain. Database total 200 connections allow karta hai. Kya galat hai, aur headroom ke liye per-instance pool size kitna ho?

:::answer
12 × 25 = 300 sambhav connections 200 ki limit ke saamne hain, toh load par instances connect fail honge. Per instance budget: 200 / 12 ≈ 16, toh admin aur failover connections ke headroom ke liye lagbhag 12–14 per instance rakho.
:::

4. Semaphore bulkhead sasta hote hue bhi kab galat chunav hai?

:::answer
Jab call bina enforced timeout ke block ho sakti ho, ya CPU-heavy ho: caller ka thread kaam karta hai, toh atki ya bhaari call caller threads kharch karti rehti hai. Thread-pool bulkhead woh kaam dedicated threads par alag karta hai aur caller ko intezaar chhodne deta hai, haalaanki neeche wala task interrupts na maane toh chalta reh sakta hai.
:::

## Interview Q&A

:::qa
Bulkhead kya hai, aur woh kaunsi failure rokta hai?
---
Say: "Bulkhead har dependency ko threads/permits/connections ka bounded pool deta hai, ship compartments ki tarah. Yeh cascading failure rokta hai: slow dependency sirf apna pool bharti hai, extra calls reject, healthy endpoints apna hissa rakhte hain."
:::

:::qa
Bulkhead ka size kaise rakhte ho? Numbers do.
---
Say: "Little's law se: permits lagbhag target rate guna p99 latency, plus headroom. 40 requests per second aur 250 ms p99 par woh 10 hai, toh main 16 allow kar sakta hoon. Latency 2-second timeout tak bigde toh dependency 80 concurrent calls chahti hai, lekin bulkhead use 16 par cap karta hai, 8 per second complete karke baaki tez reject karta hai."
:::

:::qa
Semaphore bulkhead ya thread-pool bulkhead?
---
Say: "Semaphore sirf permit counter hai; caller ka thread kaam karta hai, toh woh lagbhag muft hai, lekin use enforced client timeouts chahiye warna atki calls permits aur caller threads pakadti hain. Thread pool blocking ya CPU-heavy kaam dedicated threads par bounded queue ke saath alag karta hai, threads aur context switches ki keemat par — aur intezaar mein timeout hona task rukne ki guarantee nahi deta."
:::

:::qa
Bulkhead queue chhoti ya zero kyun rakhein?
---
Say: "Queued calls bhi purani hoti hain. 16 threads har ek 2 second lein toh throughput 8 per second hai, toh 32 queued calls shuru hone se pehle lagbhag 4 second intezaar karti hain — deadline se aage. Retry-After ke saath tez 503 rejection wali chhoti queue accept hue kaam ko bachati hai, failure der karne ki jagah."
:::

:::qa
Bulkheads database connection pools par kaise lagte hain?
---
Say: "Har workload ke alag pools: checkout ko reserved connections, batch reporting ko capped pool, taaki reporting ki bheed checkout ko bhooka na rakhe. Main total bhi check karta hoon: instances guna per-instance pool size database connection limit ke neeche headroom ke saath rahe."
:::

## Problems

Is course ke peeche ke official docs:

1. [Semaphore (Java SE API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/Semaphore.html)
2. [ThreadPoolExecutor (Java SE API)](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html)
3. [503 Service Unavailable (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/503)
4. [Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [PostgreSQL connection settings](https://www.postgresql.org/docs/current/runtime-config-connection.html)

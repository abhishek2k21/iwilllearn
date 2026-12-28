---
title: "Circuit breaker"
slug: circuit-breaker
section: system-design
description: "Services ke liye ghar wala MCB: CLOSED, OPEN aur HALF_OPEN states, window ka hisaab, half-open permits, imaandaar fallback aur retry ka rishta."
tags: ["breaker","failure","half-open"]
code: java
interview:
  prompt: "A recommendations service starts timing out and is exhausting your API threads. In 90 seconds, design the circuit breaker and its fallback."
  junior: "We will add a circuit breaker with Resilience4j. If the service fails many times, the breaker opens and we return a default response until the service becomes healthy again."
  senior: "I open the breaker when failures exceed 50 percent over a 20-call window, with a minimum call count so 4 early failures do not trip it, and I count timeouts and 5xx, not client 400s. While open, calls fast-fail to a cached or empty recommendation instead of holding threads. After cooldown, only 3 half-open probes test recovery, so a still-broken service is not flooded."
---

## Why it matters

Ghar ke fuse box wale MCB ki picture rakho: short circuit ho toh woh turant trip karke power kaat deta hai, taaron ko garam hone dene ki jagah. Fault theek karo, MCB reset karo, aur pehle ek appliance se test karo.

Software circuit breaker failing dependency ke saath yahi karta hai. Uske bina caller poora timeout jhelta hai, threads jam jaate hain, aur retries pehle se giri service par load jodti hain. Uske saath calls kuch der locally fast-fail hoti hain, dependency ko saans milti hai, aur kuch probe calls recovery parakhti hain. Asli job mein yeh Spring services mein Resilience4j aur gateway ya mesh outlier detection mein dikhta hai.

## Definition

**Circuit breaker** dependency ki calls dekhta hai aur failures threshold paar kar jaayein toh kuch cooldown ke liye calls bhejna band kar deta hai, phir kuch probes se recovery parakhta hai. Yeh teen states wali state machine hai: **CLOSED** (calls jaati hain, nateeje gine jaate hain), **OPEN** (calls locally fast-fail hoti hain, downstream kuch nahi jaata), aur **HALF_OPEN** (gini-chuni probe calls parakhti hain ki dependency theek hui ya nahi).

Chhota example: 20 calls ki window aur 50% failure threshold par 12 failures matlab 60% failure rate, isliye breaker khul jaata hai. Cooldown ke baad 3 probes chalte hain; pass hon toh band, fail hon toh phir khul jaata hai.

### How it works

### CLOSED: window mein nateeje gino

CLOSED state mein nateeje sliding window mein bharte hain — pichli N calls (count-based) ya pichle T seconds (time-based) — aur failure rate threshold, jaise 50%, tak pahunche toh breaker khul jaata hai. Do chaukasiyan zaroori hain. **Minimum calls** chhote sample ko trip karne se rokti hai: 4 calls mein 4 failures matlab 100%, par minimum 10 se neeche breaker band rehta hai, kyunki chaar calls kuch khaas saabit nahi karti. Aur sirf dependency failures gino: timeouts, connection errors, aam taur par 5xx. 400 ya 404 jaisi client galtiyon ka matlab kharab input hai, giri dependency nahi.

Slow calls bhi gin sakti hain: 4 second mein jawab dene wali dependency threads waise hi khaati hai jaise fail hone wali, isliye kai breakers slow-call rate bhi dekhte hain — "gray failure", error koi nahi par sab reng raha hai. Window size raftaar aur sthirta ka sauda hai: 20 calls tez par blip se bhar sakti hai; 200 sthir aur dheere trip hoti hai.

### OPEN: fast fail karo, kuch mat bhejo

Khulte hi calls bina network round trip ke locally reject hoti hain, caller thread azaad ho jaata hai. 400 requests per second, 2-second timeout aur atki dependency par lagbhag 400 × 2 = 800 threads intezaar mein atke rehte hain (Little's law); 200-thread pool ho toh bina sambandh wala kaam unke peeche bhooka rehta hai. Open hone par is caller se downstream load lagbhag zero ho jaata hai.

Keemat false-open khidki hai: 30-second cooldown ke 5 second par recovery ho jaaye, phir bhi 25 second fast-fail chalta hai. Chhota cooldown jaldi recover karta hai par beemar dependency ko zyada parakhta hai; sahi number aam recovery samay aur probe ki keemat par nirbhar hai.

### HALF_OPEN: bandhe hue probes, aur permit leak

Cooldown ke baad HALF_OPEN sirf kuch probe calls deta hai, maano 3 permits. Probes theek rate se pass hon toh breaker band ho jaata hai; fail hon toh phir khul jaata hai. Yeh bandhan abhi theek hui service ko poore traffic se phir girne se bachata hai. Fleet ka guna bhi gino: 20 pods par har ek ke 3 permits matlab ek saath 20 × 3 = 60 probes ja sakte hain.

Permit har raste se wapas aana chahiye. Mashhoor bug: permit liya, call ne exception phenka ya thread interrupt hua, aur release — call ke baad rakha tha, `finally` mein nahi — chhoot gaya. Teen leak aur koi probe chal hi nahi sakta; half-open atka rehta hai. Nateeja record na ho toh faisla bhi atakta hai. Isliye `try` mein call, nateeja record, `finally` mein release, interrupt par flag wapas.

### Timeout aur breaker: alag kaam

**Timeout** ek call ko baandhta hai: "is attempt ke liye zyada se zyada 2 second ruko." **Circuit breaker** baar-baar ki calls ko baandhta hai: "yeh dependency kaafi fail ho chuki, kuch der koshish band karo." Ek doosre ki jagah nahi leta. Bina timeout ke pehli calls atki rehti hain aur breaker koi nateeja record nahi karta. Bina breaker ke har request hamesha poora 2-second intezaar bhugatti hai. Timeout failure ka sanket deta hai; breaker us pattern par kaam karta hai.

### Fallback imaandaar hona chahiye

Open breaker fallback de sakta hai: cached recommendations, default avatar, khaali review list — tabhi surakshit jab degraded ya stale saaf likha ho, umar ke saath. Kal ki keemat aaj ki batana, ya na chale payment ko safal batana, outage ko galat data bana deta hai. Zaroori mutations saaf error se fast fail hon; optional content degrade ho sakta hai. Fallback ka load bhi dekho — har breaker ek cache par gire toh wahi bottleneck hai.

### Retry aur bulkhead: padosi patterns

Retry soch kar jodo. Breaker ke andar retry attempts ko usse chhupa deti hai, isliye storm band breaker ke neeche chal sakta hai. Retry loop ke andar breaker har attempt parakhta hai aur khulte hi fast-fail karta hai — par "circuit open" non-retryable hona chahiye, warna loop local rejection par ghoomta rahega. Dono haal mein attempts cap karo aur jitter ke saath backoff rakho (retries chapter).

**Bulkhead** padosi pattern hai: woh cap karta hai ki ek dependency kitne threads ya permits kha sakti hai, taaki slow dependency healthy calls ko bhooka na rakhe. Breaker samay ke saath calls baandhta hai; bulkhead ek pal ki concurrency. Agla chapter bulkheads par hai.

### Trade-offs

| Row | Sirf timeout | Breaker + fast error | Breaker + labelled fallback |
| --- | --- | --- | --- |
| Outage mein caller threads | Har request poora timeout atki | Turant azaad | Turant azaad |
| Downstream load | Poora traffic, retries ke saath | Cooldown mein lagbhag zero | Lagbhag zero; fallback raste par load |
| User ka anubhav | Dheemi failures | Tez, imaandaar failures | Degraded par chalta hua, agar label ho |
| Recovery | Dependency lautte hi turant | Cooldown aur probes ke baad | Cooldown aur probes ke baad |
| Aam galti | Thread-pool khatam hokar cascade | Jaldi recovery par false-open khidki | Purana data taza bata kar dena |

Kaunsa chunein? Timeout hamesha; breaker har us dependency ke liye jiski failure cascade kar sakti hai; fallback sirf wahan jahan purana ya aadha jawab sach mein chal sake aur label ho sake.

### Failure modes aur unke ilaaj

**Client galtiyon par trip.** Kharab requests failures gin kar sab ke liye circuit khol deti hain. Ilaaj: timeouts, connection errors aur 5xx gino; zyadaatar 4xx chhodo.

**Chhoti window, minimum nahi.** Do blip breaker khol dein. Ilaaj: rate parakhne se pehle minimum calls, aur traffic ke hisaab ki window.

**Half-open thundering herd.** Poora traffic, ya fleet bhar ke 60 probes, theek hoti service ko phir gira dein. Ilaaj: per instance kam permits, aur fleet ka guna gino.

**Permit leak.** Exception ya interrupt release chhuda de, half-open band atka rahe. Ilaaj: `finally` mein release, har nateeja record, interrupt flag wapas.

**Be-imaan fallback.** Purana ya gadha jawab asal bata kar dena. Ilaaj: degraded data umar ke saath label karo; payments aur mutations fast fail karo.

**Band breaker ke neeche retry storm.** Attempts badhte rahein, breaker ek nateeja dekhe. Ilaaj: attempts cap, jitter ke saath backoff, open-circuit rejection non-retryable rakho.

## Example

### Estimation: threads hi mudra hain

400 requests per second par healthy 50 ms dependency lagbhag 400 × 0.05 = 20 threads rakhti hai; atki hui, 2-second timeout wali lagbhag 800 — chaalis guna, zero kaam ke liye. Ek dependency par atke threads un requests ko nahi chala sakte jo use chhooti bhi nahi; yahi faasla cascade karta hai.

Pehla program window ka niyam dikhata hai: minimum 10 calls, threshold 50%, aur ek tay nateeja sequence. Output se pehle andaza lagao breaker kis call par khulega.

```java BreakerWindowDemo.java run
// The failure rate is judged only after a minimum number of calls.
public class BreakerWindowDemo {
    public static void main(String[] args) {
        String outcomes = "FFFFSSFFSF"; // F = failure, S = success
        int minimumCalls = 10;
        int thresholdPercent = 50;
        int failures = 0;
        for (int call = 1; call <= outcomes.length(); call++) {
            if (outcomes.charAt(call - 1) == 'F') {
                failures++;
            }
            int rate = failures * 100 / call;
            boolean judged = call >= minimumCalls;
            boolean open = judged && rate >= thresholdPercent;
            System.out.println("call " + call + ": failures=" + failures
                + "/" + call + ", rate=" + rate + "%, judged=" + judged
                + ", state=" + (open ? "OPEN" : "CLOSED"));
        }
    }
}
```

**Expected output** (haath se trace kiya; build is program ko chalata hai)

```output
call 1: failures=1/1, rate=100%, judged=false, state=CLOSED
call 2: failures=2/2, rate=100%, judged=false, state=CLOSED
call 3: failures=3/3, rate=100%, judged=false, state=CLOSED
call 4: failures=4/4, rate=100%, judged=false, state=CLOSED
call 5: failures=4/5, rate=80%, judged=false, state=CLOSED
call 6: failures=4/6, rate=66%, judged=false, state=CLOSED
call 7: failures=5/7, rate=71%, judged=false, state=CLOSED
call 8: failures=6/8, rate=75%, judged=false, state=CLOSED
call 9: failures=6/9, rate=66%, judged=false, state=CLOSED
call 10: failures=7/10, rate=70%, judged=true, state=OPEN
```

Doosra program half-open permits dikhata hai. Teen probes exception phenkte hain; ek version permit wapas karna bhool jaata hai, doosra `finally` mein release karta hai. Pehle permit counts ka andaza lagao.

```java HalfOpenPermitDemo.java run
// A probe permit must be released in finally, even when the probe throws.
public class HalfOpenPermitDemo {
    static void probe() {
        throw new RuntimeException("dependency still down");
    }

    public static void main(String[] args) {
        int leakyPermits = 3;
        for (int i = 1; i <= 3; i++) {
            leakyPermits--;
            try {
                probe();
            } catch (RuntimeException e) {
                // BUG: no release on the exception path.
            }
        }
        System.out.println("leaky version: permits left=" + leakyPermits
            + ", next probe allowed=" + (leakyPermits > 0));

        int fixedPermits = 3;
        int probeFailures = 0;
        for (int i = 1; i <= 3; i++) {
            fixedPermits--;
            try {
                probe();
            } catch (RuntimeException e) {
                probeFailures++;
            } finally {
                fixedPermits++;
            }
        }
        System.out.println("fixed version: permits left=" + fixedPermits
            + ", probe failures=" + probeFailures
            + ", decision=" + (probeFailures > 0 ? "reopen" : "close"));
    }
}
```

**Expected output** (haath se trace kiya; build is program ko chalata hai)

```output
leaky version: permits left=0, next probe allowed=false
fixed version: permits left=3, probe failures=3, decision=reopen
```

## Dry run

Pehla program: shuru ki chaar failures 100% rate hain, phir bhi CLOSED rehta hai kyunki 4 minimum 10 se neeche hai. Faisla call 10 par shuru hota hai: 7/10 matlab 70%, threshold par ya upar, isliye OPEN. Integer division se 4/6, 67% nahi, 66% chhapta hai.

Doosra: leaky version permit wapas nahi karta, 0 par khatam hota hai, agla probe allowed nahi — half-open atak gaya. Fixed version `finally` mein release karta hai, permits 3 par lautte hain, aur 3 record failures sahi faisla dete hain: phir kholo. Release aur record alag farz hain; dono chahiye.

## Common mistakes

- 400 aur 404 jawabon ko dependency failures ginna, jisse kharab input breaker trip kar de.
- Minimum calls na rakhna, jisse din ki pehli kuch failures circuit khol dein.
- Bina seema ke half-open probes, ya bhoolna ki 20 pods 3 permits ko 60 probes bana dete hain.
- Probe permit sirf success wale raste par release karna, exceptions aur interrupts par leak karna.
- Purana fallback taza bata kar dena, ya payment ki nakli safalta dikhana.
- Open-circuit rejection ko retry karna, ya retry storm ko band breaker ke andar chhupana.

## Summary

- **Teen states.** CLOSED nateeje ginata hai, OPEN fast-fail karke kuch nahi bhejta, HALF_OPEN bandhe permits se parakhta hai.
- **Window ke hisaab ko minimum chahiye.** 4 calls mein 4 failures 100% hai par kuch khaas saabit nahi karta; rate kaafi calls ke baad parakho.
- **Timeout ek call baandhta hai, breaker baar-baar ki calls.** Timeout failure ka sanket deta hai; breaker pattern par kaam karta hai.
- **Permit `finally` mein release hota hai.** Leak hua permit half-open ko atka deta hai; nateeja record karo aur har raste par release karo, interrupt samet.
- **Fallback par label zaroori hai.** Purana ya degraded jawab label ke saath theek hai; zaroori mutations imaandaari se fast fail hon.

**Break & Fix Lab:** Atke hue [HALF_OPEN circuit breaker permit leak](https://github.com/abhishek2k21/iwilllearn/tree/main/labs/half-open-circuit-breaker) ko local Docker par khud tod kar theek karo.

Aage bulkheads chapter padosi chaukasi dikhata hai: ek dependency kitni concurrency kha sakti hai, is par cap.

## Practice

1. Breaker ki window 40 calls, minimum 20 calls, aur threshold 60% failure hai. 20 calls ke baad 13 fail hui hain. Kya woh khulega? Aur sirf 8 calls hui hon aur aathon fail hon toh?

:::answer
13/20 matlab 65%, 60% par ya upar, aur minimum poora hai, isliye khulega. 8 calls par rate 100% hai par minimum 20 se neeche, isliye kaafi calls parkhe jaane tak band rahega.
:::

2. Service 25 pods par chalti hai, har breaker 4 half-open probe permits deta hai. Dependency theek hona shuru karti hai. Ek saath kitne probes us par pad sakte hain, aur use naram karne ka ek tarika batao.

:::answer
25 × 4 = 100 probes. Naram karo per pod kam permits se, cooldowns mein jitter daal kar taaki pods ek saath na parakhein, ya fleet ke liye shared gateway-level breaker se.
:::

3. Traffic 600 requests per second hai aur dependency 2.5-second timeout tak atki rehti hai. Lagbhag kitne caller threads intezaar mein atke hain, aur breaker khulne par kya badalta hai?

:::answer
Lagbhag 600 × 2.5 = 1,500 threads atke hain. Khulte hi calls locally reject hoti hain, isliye threads dependency ka intezaar band kar dete hain aur cooldown mein in callers se downstream load lagbhag zero ho jaata hai.
:::

4. Recommendations ka breaker khul gaya, aur payments ka breaker bhi. Har ek ke liye kaunsa fallback chalega, aur use kaise pesh karna hoga?

:::answer
Recommendations cached list de sakti hain, stale ya degraded label aur umar ke saath. Payments ko saaf error ke saath fast fail hona chahiye; jo charge chala hi nahi use safal kabhi mat batao.
:::

## Interview Q&A

:::qa
Teen circuit breaker states samjhao.
---
Bolo: "CLOSED aam haal hai: calls jaati hain, nateeje window bharte hain. Failure threshold aur minimum call count ke paar jaate hi woh khul jaata hai: cooldown bhar calls locally fast-fail hoti hain. Phir HALF_OPEN kuch probes jaane deta hai; safalta band karti hai, failure phir kholta hai. Bandhe probes theek hoti service ko poore traffic se bachate hain."
:::

:::qa
Circuit breaker timeout se kaise alag hai?
---
Bolo: "Timeout ek call baandhta hai — zyada se zyada do second ruko. Breaker baar-baar ki calls baandhta hai — dependency lagataar fail ho rahi hai, kuch der koshish band karo. Bina timeout ke calls atki rehti hain; bina breaker ke har request poora timeout bhugatti hai."
:::

:::qa
HALF_OPEN mein kya gadbad ho sakti hai?
---
Bolo: "Do cheezein. Bahut zyada probes, khaas kar pods mein guna hokar — 20 pods ke 3 permits matlab 60 probes — theek hoti service ko phir gira sakte hain. Aur permits leak ho sakte hain: probe exception phenke ya interrupt ho aur release `finally` mein na ho, toh permits zero ho jaate hain aur half-open band atak jaata hai. `finally` mein release karo, har nateeja record karo."
:::

:::qa
Retries aur circuit breakers aapas mein kaise chalte hain?
---
Bolo: "Dhyaan se, kyunki kram tay karta hai breaker kya dekhta hai. Breaker ke andar retries attempts chhupa deti hain, isliye storm band breaker ke neeche chal sakta hai. Retry loop ke andar breaker har attempt parakhta hai, par tab open-circuit rejection non-retryable hona chahiye. Dono haal mein attempts cap karo, jitter ke saath backoff rakho, aur local rejection ko network galti ki tarah retry mat karo."
:::

:::qa
Fallback kab chal sakta hai?
---
Bolo: "Jab jawab imaandaari se degraded ya stale label ho sake — umar ke saath cached recommendations, khaali review list. Jab sahi hona zaroori ho tab nahi: payment saaf error ke saath fast fail ho, nakli safalta kabhi nahi. Fallback raste ki apni capacity bhi parakho, kyunki saare breaker ek saath gir kar peeche wale cache ko overload kar sakte hain."
:::

## Problems

Is course ke peeche ke official docs:

1. [Resilience4j circuit breaker](https://resilience4j.readme.io/docs/circuitbreaker)
2. [Martin Fowler: Circuit Breaker](https://martinfowler.com/bliki/CircuitBreaker.html)
3. [Envoy outlier detection](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/outlier)
4. [AWS Builders' Library: timeouts, retries, backoff](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
5. [Release It! pattern summary (Microsoft)](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)
6. [503 Service Unavailable (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/503)
7. [Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
8. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
9. [ALB target group health checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html)
10. [SNS message delivery retries](https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html)

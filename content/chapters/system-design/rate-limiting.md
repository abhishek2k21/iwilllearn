---
title: "Rate limiting"
slug: rate-limiting
section: system-design
description: "Token bucket, leaky bucket aur fixed vs sliding windows burst ke hisaab ke saath, 429 aur Retry-After, per-user/IP/API-key fairness, aur edge vs app placement."
tags: ["rate-limit","token-bucket","leaky-bucket"]
code: java
interview:
  prompt: "One API client is starving everyone and your backend safely handles 6,000 requests/s. In 90 seconds: which algorithm, which fairness keys, and where does the limiter live?"
  junior: "Allow 100 requests per minute per IP in a fixed window on each server. Return an error when the counter is full and clients will slow down."
  senior: "Use a token bucket so burst and sustained rate are separate knobs: capacity 10 refilling 2/s allows 10 instantly, then 2/s. Layer per-user, per-IP and per-API-key limits over a global ceiling, because 5,000 users at 2/s is 10,000 requests/s against a 6,000 requests/s backend. Keep the shared counter atomic, reject cheaply at the edge and with identity in the app, answer 429 with Retry-After, and choose failure mode per endpoint: fail open with a local fallback for user APIs, fail closed for login attempts."
---

## Why it matters

Darwaaze ke paas tokens ka ek jar rakha hai: har request andar jaane ke liye ek token leti hai, aur jar ek tay rate se phir bharta hai. Jar khaali ho toh requests bahar rukti hain. Rate limiter wahi jar hai, aur refill rate woh traffic hai jo aapka system lene ko taiyaar hai.

Limiter na ho toh ek shor machata client ya retry storm har thread aur database connection kha sakta hai, achhe users ko bhi errors milte hain. Limiter ho toh zyada requests saste mein, asli kaam kharch hone se pehle reject hoti hain. Interviewer algorithm ka chunav, burst ka hisaab, aur limit kahan rehti hai, yahi chahta hai. Asli job mein yeh API gateways, login endpoints aur SaaS product ke per-plan quotas par dikhta hai.

## Definition

Rate limiting tay karta hai ek caller ek samay mein kitni requests kar sakta hai, aur zyada ko backend tak jaane dene ke bajaye reject karta hai — aam taur par HTTP 429 ke saath.

Cap har caller ke liye hai, global nahi: har user, IP ya API key ka apna budget hai, taaki ek caller doosre ka budget na kharch kare. Chhota example: 5 tokens wala bucket, 1 per second refill ke saath, ek saath 5 ki burst leta hai, 6th ko reject karta hai, aur ek second baad ek aur leta hai.

### Chaar algorithms, ek table

| Row | Token bucket | Leaky bucket | Fixed window | Sliding window |
| --- | --- | --- | --- | --- |
| Kaise kaam karta hai | `capacity` tak tokens, tay rate se refill. Request 1 token kharch kare ya reject. | Tay size ki queue constant rate se drain hoti hai; bhari queue par spill (reject). | Har caller, har window ek counter; boundary par zero. | Log: har request ka timestamp. Counter: pichhli window ko overlap se weight. |
| Burst par vyavhaar | `capacity` tak burst, phir refill rate; dono alag tay hote hain. | Bursts steady outflow bante hain; rejections ki jagah latency badhti hai. | Sabse buri burst 2×: window ke aakhir aur agle ke shuru mein poori limit. | Log exact, spike nahi. Counter lagbhag exact, barabar failaav maanta hai. |
| Har caller ki memory | Do numbers: token count aur last-refill time. | Queue ka samaan, capacity tak. | Ek counter. | Log: window ki har request ka ek timestamp. Counter: do counters. |
| Kab use karein | User-facing APIs, chhoti bursts jaayaz. Aam default. | Nazuk downstream, steady rate, delay chal sakta hai. | Rough quotas jahan 2× burst se nuksaan nahi. | Sakht limits (login, billing) jahan spike maayne rakhta hai. |

Kaunsa chunein? Zyadaatar APIs ke liye token bucket: capacity aur refill "10 ki burst, phir 2 per second" seedha bolte hain. Output smooth chahiye toh leaky, exact limit chahiye toh sliding, fixed sirf jab boundary spike chal sakta hai.

Do imaandaar baatein. "Leaky bucket" ke do roop hain: queue roop requests ko der karta hai, meter roop zyada ko turant reject karta hai aur token bucket jaisa hai — kaunsa matlab hai, bolo. Refill lazily gina jaata hai: har request par tokens = min(capacity, stored + elapsed × rate). Background timer nahi chahiye.

### Burst ka hisaab, numbers ke saath

Capacity 10, refill 2 per second wala bucket 10 turant leta hai, phir sustained 2 per second. Bhara shuru ho toh 60 seconds mein sabse zyada 10 + 2 × 60 = 130. Capacity woh burst hai jo maaf karte ho; refill woh load jiske liye provision karte ho.

100 per minute ki fixed window mein caller 11:59:59 par 100 aur 12:00:01 par 100 aur bhej sakta hai — lagbhag 2 seconds mein 200, har window kaanooni. Sliding-window counter andaaza lagata hai: pichhli window 80, current 20, 60 mein se 15 seconds beete, toh 80 × 0.75 + 20 = 80, limit 100 se neeche, request jaati hai. Yeh maanta hai woh 80 barabar faile the; sab aakhri second mein aaye hon toh asli count zyada hai. Log version exact hai lekin har request ka timestamp rakhta hai: 100,000 users, 1,000 per hour matlab 100 million timestamps tak, overhead se pehle kam-se-kam 800 MB.

### Na kehna: 429 aur headers

429 Too Many Requests se reject karo, 500 se nahi: 500 kehta hai "hum toote", jo turant retries bulata hai; 429 kehta hai "budget se upar ho, dheere karo". `Retry-After` kami se gino: 0.25 tokens bache, 1 chahiye, rate 2 per second, toh rukna 0.75 / 2 = 0.375 seconds, poore seconds mein `Retry-After: 1`. Limit aur remaining headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`) aam rivaj hain, tay standard nahi; apne document karo. Chupchaap drop sabse bura hai: clients throttling aur outage mein farq nahi kar paate. Achhe clients jitter ke saath back off karte hain; headers hi unhe yeh karne dete hain.

### Caller kaun hai: fairness keys

Per-user limits logged-in traffic ke liye sabse fair hain, lekin anonymous traffic ke paas user nahi hai. Per-IP limits anonymous abuse pakadti hain, phir bhi ek NAT ke peeche sab ek budget baant-te hain, aur ek user kai IPv6 addresses ghuma sakta hai. Per-API-key limits tenant quotas ke liye hain, har plan ka alag budget, lekin share hui key kai callers ke liye ek budget kharch karti hai. Production mein paratein hoti hain: edge par moti per-IP limit, fairness ke liye per-user ya per-key, aur global ceiling. Mehnge endpoints 1 token se zyada kharch kar sakte hain.

### Limit kahan rehti hai: edge vs app

Edge ya gateway par rejection sasta hai aur servers ke kharch se pehle hota hai, flood ke khilaaf yahi chahiye — lekin edge ko user, plan ya request ki keemat pata nahi hoti. App mein limiter identity jaanta hai, lekin request connection aur CPU kharch kar chuki hoti hai. Aam bantwaara: edge par moti IP aur global limits, authentication ke baad sahi per-user limits.

State kahan hai, yeh bhi maayne rakhta hai. 10 instances ka local limiter limit ko 10 guna tak laagu karta hai — "100 per minute" 1,000 tak ban jaata hai. Shared store (jaise Redis) yeh theek karta hai, lekin check atomic hona chahiye: read-modify-write race karta hai, isliye atomic increment ya chhota script use karo. Store ek hop aur dependency jodta hai, jo neeche wala failure sawaal khada karta hai.

### Failure modes aur unke ilaaj

Limiter store band ho jaaye: fail open karo toh traffic bina limit ke behta hai, ya fail closed karke sab reject karo (backend bacha, lekin limiter ki outage poori outage ban gayi). Zyadaatar user-facing APIs local fallback ke saath fail open karti hain; login attempts jaise sakht quotas fail closed kar sakte hain. Har endpoint ke liye chuno aur wajah bolo.

Retry storms: reject hue clients turant retry karke load guna karte hain; `Retry-After`, jitter ke saath backoff, aur edge par sasta rejection ilaaj hai. Saare traffic ke liye ek global bucket hotspot bhi hai aur unfair bhi. Instances ke beech clock skew store ki clock ya elapsed-time hisaab ki taraf ishara karta hai. Aur limits tay karne se pehle asli per-caller rates naapo: andaaze ki limit paying users ko rokti hai ya kuch bachati hi nahi.

## Example

### Estimation: numbers aapko kis par baandhte hain

Capacity 10 aur refill 2 per second per user wala plan, 5,000 ek saath active users sab apni limit par hon, toh 5,000 × 2 = 10,000 requests per second sustained hai, bursts alag. Backend surakshit roop se 6,000 sambhalta ho toh akeli per-user limit use nahi bachati; global ceiling ya kam rates bhi chahiye. Rate limits capacity ka hisaab hain, sirf abuse ka nahi.

### Code mein token bucket

Yeh program Alice aur Bob ko alag buckets deta hai, capacity 5, refill 1 per second, simulated clock par. Alice t=0 par 7 requests ki burst bhejti hai, Bob t=0 par 1 bhejta hai, phir Alice t=2 par 3 bhejti hai. Guess karo kise 429 milega.

```java TokenBucketDemo.java run
import java.util.HashMap;
import java.util.Map;

// Per-user token bucket: capacity 5, refill 1 token per second.
public class TokenBucketDemo {
    static final double CAPACITY = 5, REFILL_PER_SEC = 1;
    static Map<String, double[]> buckets = new HashMap<>(); // tokens, lastTime

    static void request(String user, double now) {
        double[] b = buckets.computeIfAbsent(user, k -> new double[]{CAPACITY, now});
        b[0] = Math.min(CAPACITY, b[0] + (now - b[1]) * REFILL_PER_SEC); // lazy refill
        b[1] = now;
        if (b[0] >= 1) {
            b[0] -= 1;
            System.out.println(user + " t=" + (int) now + " ALLOW remaining=" + (int) b[0]);
        } else {
            System.out.println(user + " t=" + (int) now + " 429 remaining=0");
        }
    }

    public static void main(String[] args) {
        for (int i = 0; i < 7; i++) request("alice", 0);
        request("bob", 0);
        for (int i = 0; i < 3; i++) request("alice", 2);
    }
}
```

**Expected output**

```output
alice t=0 ALLOW remaining=4
alice t=0 ALLOW remaining=3
alice t=0 ALLOW remaining=2
alice t=0 ALLOW remaining=1
alice t=0 ALLOW remaining=0
alice t=0 429 remaining=0
alice t=0 429 remaining=0
bob t=0 ALLOW remaining=4
alice t=2 ALLOW remaining=1
alice t=2 ALLOW remaining=0
alice t=2 429 remaining=0
```

Doosra program leaky bucket queue hai: capacity 4, har tick 1 drain, arrivals 3, 3, 3. Har tick pehle drain hota hai, phir jo fit ho woh leta hai.

```java LeakyBucketDemo.java run
// Leaky bucket queue: capacity 4, drains 1 per tick, excess spills.
public class LeakyBucketDemo {
    public static void main(String[] args) {
        int capacity = 4, held = 0, spilled = 0;
        int[] arrivals = {3, 3, 3};
        for (int tick = 0; tick < arrivals.length; tick++) {
            held = Math.max(0, held - 1); // leak first
            int accepted = Math.min(capacity - held, arrivals[tick]);
            held += accepted;
            spilled += arrivals[tick] - accepted;
            System.out.println("tick " + (tick + 1) + ": arrived " + arrivals[tick]
                    + " accepted " + accepted + " spilled " + (arrivals[tick] - accepted)
                    + " held " + held);
        }
        System.out.println("total spilled " + spilled + " held " + held);
    }
}
```

**Expected output**

```output
tick 1: arrived 3 accepted 3 spilled 0 held 3
tick 2: arrived 3 accepted 2 spilled 1 held 4
tick 3: arrived 3 accepted 1 spilled 2 held 4
total spilled 3 held 4
```

## Dry run

Alice ka bucket 5 tokens se bhara hai. T=0 par pehli paanch requests remaining 4, 3, 2, 1, 0 karti hain, sab allowed. Requests 6 aur 7 ko 0 tokens par 429 milta hai; samay beeta nahi, refill bhi nahi. Bob ka bucket alag aur bhara hai, uski request 4 remaining ke saath allowed hai — yahi fairness hai. T=2 par lazy refill 2 tokens jodta hai; pehli do requests woh kharch karti hain, teesri ko 429 milta hai.

Leaky bucket khaali hai. Tick 1 teeno arrivals leta hai, held 3. Tick 2 leak karke held 2, jagah 2: 2 leta hai, 1 spill, held 4. Tick 3 leak karke held 3, jagah 1: 1 leta hai, 2 spill, held 4. Kul spilled 3, outflow kabhi 1 per tick se upar nahi gaya.

## Common mistakes

- 429 aur `Retry-After` ki jagah 500 dena ya chupchaap drop karna, taaki clients turant aur zor se retry karein.
- Sabke liye ek global bucket, taaki ek shor machata caller baaki sabko bhukha rakhe.
- Sirf per-IP limits, NAT ke peeche sabko sazaa aur ek user ko addresses ghumane ki chhoot.
- Har instance par local limiter bina shared state ke, limit ko chupchaap instance count se guna karna.
- Shared counter par non-atomic read-modify-write, taaki concurrent requests dono pass ho jaayein.
- Sakht limit par fixed windows, boundary ke paar 2× burst bhoolkar.

## Summary

- **Capacity burst hai, refill sustained rate.** Capacity 10, rate 2 per second matlab 10 turant, phir 2 per second, bhare se pehle minute mein 130.
- **Algorithms burst, smoothness, exactness aur memory ka sauda karte hain.** Token bucket burst maaf karta hai, leaky bucket output smooth karta hai, fixed window sasta hai 2× boundary spike ke saath, sliding log exact aur memory-bhaari hai, sliding counter do counters se andaaza lagata hai.
- **Saaf reject karo.** Token ki kami se gina `Retry-After` ke saath 429, document kiye limit/remaining headers ke saath; kabhi 500 ya chupchaap drop nahi.
- **Key ka chunav fairness hai.** Per-user, per-IP aur per-API-key budgets alag-alag tareeke se fail hote hain; paratein banao, aur asli capacity se bandhi global ceiling jodo.
- **Placement aur failure design hain.** Edge limits saste mein reject karti hain, app limits identity jaanti hain; shared state atomic hona chahiye, aur store failure ka matlab hai saaf fail-open ya fail-closed chunav.

Agla chapter rate-limiter-design hai, jo is limiter ko poora system banakar khada karta hai.

## Practice

1. Ek token bucket ki capacity 8 hai aur refill 2 tokens per second hai, bhara shuru hota hai. Caller 11 requests turant bhejta hai. Kitni jaayengi, aur agli request kab ja sakegi?

:::answer
8 jaayengi, saare 8 tokens kharch karke; 3 ko 429 milega. Agla token 1 / 2 = 0.5 seconds baad aayega, isliye poore seconds mein `Retry-After: 1`.
:::

2. Fixed window 50 requests per minute deti hai. Boundary ke paar sabse buri burst dikhao, requests aur samay mein.

:::answer
11:59:59 par 50 requests aur 12:00:01 par 50 aur: lagbhag 2 seconds mein 100 requests, chaahi rate ki dugni, har window alag se kaanooni.
:::

3. Sliding-window counter ki limit 200 per minute hai. Pichhli window: 160. Current window ab tak: 30. Current window ke 30 seconds beet chuke hain. Agli request jaayegi?

:::answer
Andaaza = 160 × 0.5 + 30 = 110, kyunki pichhli window ka aadha hissa ab bhi overlap karta hai. 110, 200 se neeche hai, isliye request jaayegi. Yeh andaaza hai: yeh maanta hai 160 barabar faile the.
:::

4. Aapki limit 100 per minute per user hai, balancer ke peeche 6 app instances par locally laagu. Effective limit kya hai, aur theek kaise karoge?

:::answer
600 per minute tak, agar user ki requests saare 6 instances par barabar failein. Shared atomic state se theek karo (jaise Redis counter ya script), ya local limit ko instance count se baant do aur failaav barabar na ho toh andaaza sweekar karo.
:::

## Interview Q&A

:::qa
Token bucket ya leaky bucket?
---
Say: "Token bucket capacity tak burst deta hai aur phir refill rate laagu karta hai, isliye burst aur sustained rate alag ghundiyan hain; yeh user-facing APIs par fit hai. Leaky bucket queue constant rate se drain hoti hai, bursts ko steady output mein badalti hai queueing delay ki keemat par. Main default mein token bucket chunta hoon aur downstream ko smoothness chahiye toh leaky bucket."
:::

:::qa
Fixed window kaafi kyun nahi hai?
---
Say: "Uska counter boundary par reset hota hai, isliye caller ek window ke aakhir mein poori limit aur agle ke shuru mein poori limit bhej sakta hai: lagbhag do seconds mein chaahi rate ki dugni. Sliding-window log yeh exact theek karta hai lekin har request ka timestamp rakhta hai. Sliding counter do counters se andaaza lagata hai aur aam taur par kaafi paas hota hai."
:::

:::qa
Caller limit se upar ho toh kya lautate ho?
---
Say: "HTTP 429, token ki kami ko refill rate se baantkar gina Retry-After ke saath, aur document kiye limit aur remaining headers ke saath. 500 ya chupchaap drop client ko kuch nahi batata aur turant retries bulata hai. Saaf rejection achhe clients ko jitter ke saath back off karne deta hai."
:::

:::qa
Per user, per IP, ya per API key?
---
Say: "Har ek alag tareeke se fail hota hai: per-user ko authentication chahiye, per-IP NAT ke peeche sabko ek budget mein daalta hai, aur per-key key baantne wale sabke liye ek budget kharch karta hai. Main paratein banata hoon: flood ke khilaaf edge par moti per-IP, fairness aur plan quotas ke liye per-user ya per-key. Global ceiling kul capacity ko phir bhi bachati hai."
:::

:::qa
Limiter kahan rehta hai, aur uska store mar jaaye toh?
---
Say: "Moti limits edge par flood saste mein reject karti hain, aur sahi per-user limits authentication ke baad chalti hain jahan identity aur plan pata hain. Shared state atomic roop se update hona chahiye, warna concurrent requests limit ke paar race kar jaati hain. Store mar jaaye toh user APIs ke liye main local fallback ke saath fail open karta hoon, aur fail closed sirf wahan jahan quota khud suraksha hai, jaise login attempts."
:::

## Problems

Is course ke peeche ke official docs:

1. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
2. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
3. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
4. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)
5. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
6. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)

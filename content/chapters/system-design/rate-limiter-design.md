---
title: "Rate limiter design"
slug: rate-limiter-design
section: system-design
description: "Distributed rate limiting: local counters 4 x 10 = 40 leak karte hain, ek shared atomic counter 10 par rokta hai, saath mein race, clock skew, hot key aur fail-open banam fail-closed ke faisle."
tags: ["rate-limit", "redis", "distributed"]
code: java
interview:
  prompt: "Design a distributed rate limiter for an API running on 20 instances. In 90 seconds: algorithm, where state lives, and what happens when that store is down."
  junior: "We use token bucket in Redis so all instances share the count. Each request checks Redis and rejects if limit crossed. If Redis is down, we can allow requests so users are not blocked."
  senior: "Token bucket state lives in Redis, updated atomically with a Lua script so 20 instances cannot race past the limit. On Redis failure I fail closed for payment endpoints and fail open with local buckets for reads \u2014 the choice depends on what abuse costs more than downtime."
---

## Why it matters

Ek building socho jiske chaar entry gate hain. Har guard apni private notebook rakhta hai aur ek hi visitor ko 10 baar andar aane deta hai. Visitor bas gate badal-badal kar 40 baar andar aa jaata hai. Chaaron gates par ek shared notebook ho, toh visitor 10 par ruk jaata hai. Yeh picture bilkul exact hai: algorithm se zyada matter karta hai ki counter kahan baitha hai.

Token bucket jaise algorithms pehle aa chuke hain. Yeh chapter distributed design hai: shared state, races, clock skew, hot keys, store failure. Job mein: API quotas, login protection, paid API budgets.

## Definition

Distributed rate limiter har request par decide karta hai ki caller abhi budget ke andar hai ya nahi, jaise 10 requests per minute, chahe requests alag-alag machines par girti hon. Caller ki key aam taur par user ID, API key ya tenant ID hoti hai. Allowed request aage badhti hai; rejected request ko HTTP `429 Too Many Requests` milta hai, behtar hai `Retry-After` ke saath, taaki client turant retry karne ke bajaye ruk kar aaye.

Is chapter ka golden rule: **jo machine request allow kar sakti hai, use usi ek budget mein ginti karni hogi, warna budget machine count se guna ho jaata hai.**

Chhota example: 4 gateway nodes, har ek ka private cap 10, toh round-robin caller ko `4 x 10 = 40` requests milti hain. Caller par bana ek shared counter 10 hi deta hai, request chahe kisi node par jaaye.

### How it works

### Local, shared ya leased: trade-off

| Point | Har node par local counter | Shared counter (jaise Redis) | Leased local allowance |
| --- | --- | --- | --- |
| Accuracy | Cap node count se guna ho jaata hai: 4 x 10 = 40 | Har node ek hi budget dekhta hai | Budget blocks mein reserve hota hai, isliye total paar nahi hota, lekin unused tokens shaant node par phanse reh sakte hain |
| Latency | Koi network hop nahi | Har request par ek network round trip | Zyada tar local; store sirf lease ke time chhoota hai |
| Store load | Kuch nahi | Har request par ek operation: 50,000 requests/s matlab lagbhag 50,000 store operations/s | Ek baar mein 10 lease karne se yeh lagbhag 5,000 leases/s reh jaata hai |
| Failure behaviour | Node restart par uski ginti reset | Store down ya slow ho toh fail-open ya fail-closed chunna padta hai | Maujooda leases khatm hone tak kaam karte rehte hain |

Kaunsa chunein? Jab cap ka matlab hona chahiye, jaise paid quota ya login attempts, toh shared counter se shuru karo. Local counting sirf ek moti safety net ki tarah rakho, ya jab store load ya latency naapi hui problem ban jaaye tab allowance lease karo, aur phanse hue tokens ko uski keemat samjho.

Sticky routing (ek caller hamesha ek node par) local counting ko sahi dikhata hai, lekin node restart, autoscaling rebalance ya heavy caller par chup-chaap toot jaata hai. Yeh routing choice hai, correctness ka saboot nahi.

### Atomicity: race aur Lua wala fix

Khatarnak pattern hai read, decide, write alag-alag steps mein karna. Do concurrent requests dono count 9 padhti hain, limit 10 hai, dono "allow" decide karti hain aur dono 10 likh deti hain. Gyarah requests allow ho gayin, aur stored count 10 bolta hai, isliye leak baad mein dikhta bhi nahi.

Fix yeh hai ki check-and-increment ek atomic step ho. Redis mein Lua script key wale node par poora chalta hai; beech mein doosre commands nahi ghuste, isliye koi request aadhi-updated ginti nahi padh sakti. Script ko expiry bhi usi step mein set karni chahiye. Alag `INCR`/`EXPIRE` mein beech ka crash counter bina expiry chhod sakta hai, caller key delete hone tak blocked.

Yeh raha is repo ke `api/` backend ka asal Lua script — refill, consume, aur expiry ek hi atomic step mein.

:::code-ref api/src/main/java/com/iwilllearn/api/ratelimit/RateLimiterService.java#L37-L62 "HMGET"

Do imaandar limits: clustered store mein script ki saari keys ek hi shard par honi chahiye, isliye ek caller, ek key. Aur atomicity durability nahi hai: asynchronous replication mein failover par naye increments kho sakte hain, budget thodi der dobara bhar jaata hai. Zyada tar quotas mein yeh chal jaata hai; exactness ka vaada mat karo.

### Clock skew: "abhi" kiski ghadi ka hai?

Token refill aur window boundaries time par depend karte hain. Har gateway apni ghadi use kare aur ek gateway 5 seconds aage, doosra 5 seconds peeche ho, toh dono mein 10 seconds ka farq hai. Refill rate 10 tokens per second ho, toh ek hi caller par 100 tokens ki asahmati ban jaati hai. Fix yeh hai ki time ek hi jagah se lo: counter update karne wale script ke andar store ki apni ghadi padho, taaki har faisla ek hi timeline par ho. Client ke bheje timestamp par faisla kabhi mat karo; limit client par hi lag rahi hai.

### Hot key: ek caller, ek shard

Sharding callers ko baant deta hai, lekin heavy tenant phir bhi ek key, ek shard par rehta hai. Traffic 50,000 requests/s aur ek tenant 20% ho, toh akeli key 10,000 operations/s jhelti hai, baaki shards khaali. Bachaav: gateways ko allowance lease karo; counter ko `rl:tenant:0` se `rl:tenant:7` sub-counters mein baant kar approximate sum accept karo; ya heavy tenant ko alag path do. Baantna exactness ke badle spread hai, interview mein naam lekar bolo.

### Estimation: users guna counters

Memory matlab callers guna entry size. Maan lo ek window mein 5 million callers active hain aur ek counter entry key aur overhead milakar lagbhag 100 bytes ki hai: `5,000,000 x 100 = 500 MB`. Sliding-window log har request ka timestamp rakhta hai: limit 100 par 100 timestamps, har ek 8 bytes, overhead milakar lagbhag 900 bytes per caller, matlab `5,000,000 x 900 = 4.5 GB`. Limit wahi, memory lagbhag nau guna. Isiliye counters aur token buckets, jo per caller do numbers rakhte hain, scale par aam default hain; logs chhote, sakht cases ke liye. Entries window ke saath expire hon, taaki memory active callers par tike.

### Failure modes aur bachaav

- **Store down.** Har endpoint ke liye pehle se chuno. Fail-open bina limit ke traffic jaane deta hai: availability bachi, protection gayi. Fail-closed traffic reject karta hai: protection bachi, aur store ki outage aapki outage ban jaati hai. Beech ka raasta hai ek bada local emergency cap, taaki traffic chale lekin flood phir bhi ruk jaaye.
- **Store slow.** Down se bhi bura, agar har request intezaar kare. Check ko chhota timeout budget do, jaise kuch milliseconds, phir fail-open ya fail-closed policy lagao. Timeout na ho toh limiter apni sabse buri latency har request mein jod deta hai.
- **Failover mein counts kho jaana.** Asynchronous replication haal ke increments gira sakti hai, budget thodi der ke liye dobara bhar jaata hai. Quotas ke liye accept karo; sakht security limits ke liye limit itni kam rakho ki refill jhel sake, aur failover par alert lagao.
- **Galat key.** Sirf IP par limit lagana ek NAT ya office network ke peeche sabko saza deta hai, aur IP badalne wale caller ko chhod deta hai. API key ya user ID pehle rakho, IP ko bina-login wale traffic ke liye ek moti extra layer ki tarah.
- **Retry storm.** Bina `Retry-After` wala `429`, ya ek saath retry karte clients, rejection ko extra load bana dete hain. `Retry-After` bhejo, aur achhe clients se jitter ki ummeed rakho.

Login/OTP fail closed: bina-limit attempts hi attack hai. Public reads local cap ke saath fail open: har reader rokna chhote leak badle poori outage hai. Faisla abuse ki keemat banam downtime hai.

## Example

:::diagram
title: Shared counter cap ko 10 par rokta hai
caption: Chaar gateway nodes caller par bane ek shared counter se poochte hain. Node badalne wala caller wahi ginti dekhta hai aur 10 ke baad reject ho jaata hai.
lane: caller | gateway nodes | shared counter | backend
:::

Yeh program limit 10 ke saath 4 nodes par round-robin 44 requests bhejta hai, pehle private counters ke saath, phir ek shared counter ke saath. Output padhne se pehle dono allowed counts guess karo.

```java LocalVsShared.java run
import java.util.Arrays;

// Private counters leak by node count; one shared counter holds the cap.
public class LocalVsShared {
    public static void main(String[] args) {
        int limit = 10;
        int nodes = 4;
        int requests = 44;

        int[] local = new int[nodes];
        int localAllowed = 0;
        for (int i = 0; i < requests; i++) {
            int node = i % nodes; // round-robin caller
            if (local[node] < limit) {
                local[node]++;
                localAllowed++;
            }
        }
        System.out.println("local per-node counts: " + Arrays.toString(local));
        System.out.println("local allowed: " + localAllowed
                + ", rejected: " + (requests - localAllowed));

        int shared = 0;
        int sharedAllowed = 0;
        for (int i = 0; i < requests; i++) {
            if (shared < limit) {
                shared++;
                sharedAllowed++;
            }
        }
        System.out.println("shared count: " + shared);
        System.out.println("shared allowed: " + sharedAllowed
                + ", rejected: " + (requests - sharedAllowed));
    }
}
```

**Expected output**

```output
local per-node counts: [10, 10, 10, 10]
local allowed: 40, rejected: 4
shared count: 10
shared allowed: 10, rejected: 34
```

Doosra program race ko step by step chalata hai. Count 9 se shuru hai, limit 10 hai, aur do requests saath aati hain. Pehle woh alag-alag read aur write karti hain; phir check-and-increment ek atomic step mein chalta hai, jaise Lua script chalta hai.

```java RaceDemo.java run
// Read-decide-write leaks; atomic check-and-increment does not.
public class RaceDemo {
    public static void main(String[] args) {
        int limit = 10;

        // Non-atomic: both requests read before either writes.
        int count = 9;
        int allowed = 9; // requests already allowed in this window
        int readByA = count;
        int readByB = count;
        if (readByA < limit) { allowed++; count = readByA + 1; }
        if (readByB < limit) { allowed++; count = readByB + 1; }
        System.out.println("non-atomic allowed: " + allowed + ", stored count: " + count);

        // Atomic: check and increment cannot be split by another request.
        count = 9;
        allowed = 9;
        for (String who : new String[] {"A", "B"}) {
            if (count < limit) {
                count++;
                allowed++;
                System.out.println(who + " allow, count " + count);
            } else {
                System.out.println(who + " reject 429, count " + count);
            }
        }
        System.out.println("atomic allowed: " + allowed + ", stored count: " + count);
    }
}
```

**Expected output**

```output
non-atomic allowed: 11, stored count: 10
A allow, count 10
B reject 429, count 10
atomic allowed: 10, stored count: 10
```

## Dry run

Pehle program mein requests 1 se 40 har node ke private counter ko baari-baari 10 tak bhar deti hain, isliye 40 allow hoti hain aur sirf aakhri 4 reject. Shared counter ke saath pehli 10 requests ek hi count ko 10 tak le jaati hain; requests 11 se 44 sab wahi bhara budget dekhkar reject ho jaati hain, matlab 10 allowed aur 34 rejected. Caller ne kuch chaalaaki nahi ki; counter ki jagah ne result decide kiya.

Race mein dono 9 padhkar `9 < 10` pass karti hain aur 10 likhti hain: allowed 11, stored count 10. Atomic mein A 10 par allow, B 10 dekhkar reject. Allowed 10, stored count sach se milta hai.

## Common mistakes

- Limiter ko gateway par le jaana lekin har gateway replica par private counters chhod dena: 4 x 10 wala leak edge par waisa ka waisa pahunch jaata hai.
- Alag store commands mein read-decide-write karna, jo concurrency mein leak karta hai aur leak ko stored count mein chhupa bhi deta hai.
- `INCR` ke baad `EXPIRE` do commands mein karna, jisse beech mein process mar jaaye toh counter bina expiry ke reh jaata hai.
- Refill aur window ke hisaab ke liye har gateway ki apni ghadi, ya usse bhi bura, client ka timestamp use karna.
- Har endpoint ke liye ek global fail-open ya fail-closed setting, route ke abuse cost se faisla karne ke bajaye.
- Store check par timeout na rakhna, jisse slow store har request ko dheema kar deta hai, failure policy chalne ke bajaye.
- Sirf IP par limit lagana, jo NAT ke peeche poore office ko rok deta hai jabki IP badalne wala caller nikal jaata hai.

## Summary

- **Placement hi design hai.** Private counters cap ko node count se guna kar dete hain (4 x 10 = 40); caller par bana ek shared counter use 10 par rokta hai.
- **Check-and-increment atomic hona chahiye.** Expiry samet Lua script read-decide-write race ko rokta hai; failover phir bhi haal ke increments kho sakta hai, isliye exactness ki hadd hai.
- **Ek ghadi.** Script ke andar store ka time lo; 10 tokens/s par 10 seconds ki gateway clock skew 100 tokens ki asahmati hai.
- **Hot keys ka plan chahiye.** Allowance lease karo, approximate sum ke saath sub-counters baanto, ya heavy tenant ko alag path do.
- **Failure policy per endpoint hai.** Jahan abuse hi attack hai wahan fail closed, jahan downtime mehenga hai wahan local cap ke saath fail open, aur check hamesha timeout se bandha rakho.

Agla chapter edge-and-gateway hai, woh tier jahan yeh limiter aam taur par baithta hai.

## Practice

1. Chhah gateway replicas har ek private cap 15 requests per minute rakhti hain. Caller sab chhah par barabar ghumta hai. Caller ek minute mein kitni requests kar sakta hai, aur kaunsa ek badlaav use 15 par rokega?

:::answer
`6 x 15 = 90` requests, kyunki har replica sirf wahi ginti hai jo woh dekhti hai. Caller ko 15 par rokne ke liye ek shared store mein caller par ginti karo, atomic check-and-increment ke saath, taaki har replica wahi budget dekhe.
:::

2. Ek limiter 2 million active callers track karta hai. Counter entry lagbhag 120 bytes ki hai; sliding-window log entry lagbhag 1,000 bytes ki. Dono ki memory estimate karo, aur batao public API quota ke liye kaunsa bhejoge.

:::answer
Counter: `2,000,000 x 120 = 240 MB`. Log: `2,000,000 x 1,000 = 2 GB`. Public quota ke liye counter (ya token bucket) bhejo: woh per caller do numbers rakhta hai, aur log ki extra precision lagbhag aath guna memory ke layak aam taur par nahi hoti. Logs chhoti, sakht limits ke liye rakho.
:::

3. Counter store timeout hone lagta hai. Aapke routes hain `POST /login`, `POST /otp/verify` aur `GET /products`. Har ek ki failure policy aur wajah batao, saath mein yeh bhi ki store down rehne par system ko kya bachata hai.

:::answer
Login aur OTP par fail closed: bina-limit attempts credential stuffing aur OTP guessing hain, isliye allow karne ke bajaye saaf error ke saath reject karo. Product reads par per node bade local emergency cap ke saath fail open: readers chalte rehte hain, aur local cap flood ko phir bhi rokta hai. Teeno ko store check par chhota timeout chahiye taaki requests slow store ke peeche line na laga lein.
:::

## Interview Q&A

:::qa
Local in-memory rate limiter scale par kyun fail hota hai?
---
Bolo: "Har node sirf wahi requests ginti hai jo use dikhti hain, isliye effective cap local cap guna node count hai: 10 par 4 nodes 40 allow karte hain. Main caller par bane ek shared store mein ginti karta hoon, taaki har node wahi budget lagaye."
:::

:::qa
Concurrent requests ko limit paar karne se kaise rokte ho?
---
Bolo: "Check-and-increment ek atomic step hona chahiye. Redis mein main use expiry samet Lua script ki tarah chalata hoon, taaki koi request aadhi-updated ginti na padhe. Main hadd bhi maanta hoon: asynchronous replication failover par haal ke increments kho sakti hai, budget thodi der ke liye dobara bhar jaata hai."
:::

:::qa
Gateway nodes ke beech clock skew kaise handle karte ho?
---
Bolo: "Refill ke hisaab ke liye main gateway ya client ki ghadi par kabhi bharosa nahi karta. Script store ka apna time padhta hai, taaki saare faisle ek timeline par hon. Das tokens per second par das seconds ki skew warna sau tokens ki asahmati ban jaati."
:::

:::qa
Ek tenant traffic ka 20% hai. Kya tootta hai, aur aap kya karte ho?
---
Bolo: "Us tenant ka counter ek shard par hot key hai, 50,000 total par 10,000 operations per second jhelta hua, jabki baaki shards khaali hain. Main pehle gateways ko allowance lease karta hoon; woh kaafi na ho toh counter ko sub-counters mein baant kar approximate sum accept karta hoon."
:::

:::qa
Rate-limit store down hai. Fail open ya fail closed?
---
Bolo: "Yeh endpoint par depend karta hai. Login aur OTP fail closed, kyunki bina-limit attempts hi attack hai. Public reads local emergency cap ke peeche fail open, kyunki sabko rokna thodi der ke leak se mehenga hai. Dono haal mein store check ko chhota timeout milta hai."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [Redis rate limiting pattern](https://redis.io/glossary/rate-limiting/)
2. [Redis Lua scripting](https://redis.io/docs/latest/develop/interact/programmability/eval-intro/)
3. [AWS API Gateway throttling](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html)
4. [HTTP 429 Too Many Requests (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429)
5. [HTTP Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
6. [Redis sorted sets](https://redis.io/docs/latest/develop/data-types/sorted-sets/)

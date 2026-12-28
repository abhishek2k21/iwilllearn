---
title: "Monolith and services"
slug: monolith-and-services
section: system-design
description: "Pehle modular monolith; microservices tab keemat dete hain jab teams aur deploy cadences alag ho jaayein. Hop ka hisaab (1 vs 2), availability ka guna, distributed monolith ka jaal, strangler fig."
tags: ["monolith","microservices","modular-monolith"]
code: java
interview:
  prompt: "One team is launching a new product and wants ten microservices on day one. In 90 seconds: what do you build first, when do you split, and what costs appear after the split?"
  junior: "Microservices scale and deploy better, so split every feature into its own service now. Keep one shared database so joins stay easy, and call services whenever data is needed."
  senior: "Start with a modular monolith: one deploy, in-memory calls, strict module boundaries and owned data. A four-service chain adds 4 hops x 4 ms = 16 ms before work, and five 99.9% services multiply to about 99.50%, roughly 43.7 hours down a year. Split by strangler fig only when team, deploy cadence or scaling pressure is real; guard partial failure with timeouts, idempotent retries and circuit breakers."
---

## Why it matters

Ek dukaan, saare counter ek chhat ke neeche: customer ek baar andar aata hai, aur dukaan-daar kamre ke paar muft mein awaaz de deta hai. Bazaar mein alag-alag dukaanen: har dukaan apne time khulti hai aur apna staff rakhti hai, lekin customer ko ab dukaanon ke beech chalna padta hai, aur ek dukaan band ho toh kaam atak jaata hai. Program ko services mein baantna exactly yahi trade hai.

Yeh frame na ho toh teams pehle din hi baant deti hain kyunki "microservices" modern lagta hai, aur bina wajah network aur operations ki keemat chukaati hain. Frame ho toh aap tab baant-te ho jab team size ya deploy cadence maange. Asli job mein yeh har badhti product team ki architecture behes mein dikhta hai.

## Definition

Monolith ek program hai, ek unit ki tarah deploy hota hai. Service (microservices style mein) alag program hai, apne deployment ke saath, network par milti hai. Modular monolith ek deployable program hai jiska andar saaf boundaries wale modules mein baanta hai: har module apna data rakhta hai aur dusron se defined interfaces se baat karta hai, unki tables mein haath daalkar nahi.

Chhota example: fee aur card modules ek program mein: gateway program tak 1 network hop mein pahunchta hai, aur fee card ko memory mein call karta hai, 0 network hops. Do services mein baanto toh raasta gateway se fee se card hai: 2 hops. Maane hue 4 ms per hop par, yeh 4 ms vs 8 ms hai. Hop count fact hai; 4 ms lesson ki assumption hai jo aap badal sakte ho.

### Teen shapes, ek table

| Row | Monolith (unstructured) | Modular monolith | Microservices |
| --- | --- | --- | --- |
| Yeh kya hai | Ek program, code aazaadi se mila hua | Ek program, sakht module boundaries | Kai programs, har ek akela deploy hota hai |
| Deploy | Sab saath | Sab saath | Har service apne schedule par |
| Hisson ke beech calls | Memory mein, 0 hops | Memory mein, 0 hops, interfaces se | Network calls, har hop latency leta hai aur fail ho sakta hai |
| Data | Ek database, koi kuch bhi query kare | Ek database, lekin har module apni tables ka maalik | Har service apne data ki maalik; shared tables nahi |
| Failure | Ek bug sab gira sakta hai | Wahi shared fate, lekin boundaries nuksaan rokti hain | Service akeli fail ho sakti hai, lekin callers ko phir bhi mehsoos hota hai |
| Kab fit hai | Prototype jo aap phenk doge | Ek team, ek product, badhta code | Kai teams, independent deploy aur scaling ki zaroorat |
| Aam jaal | Big ball of mud ban jaata hai | Boundaries ignore hote hain jab tak woh phir unstructured na ho jaye | Distributed monolith: baanta code, atke deploys |

Kaunsa chunein? Modular monolith se shuru karo. Woh 1-hop ki saadgi aur ek deploy rakhta hai, aur uski boundaries aage ka split mumkin rakhti hain. Services par tab jao jab neeche wali taakatien asli hon, kalpana ki hui nahi.

### Microservices asal mein keemat kab dete hain

Independent deploy cadence. Ek program mein ship karti kai teams ek dusre ki releases aur merge conflicts ke peeche line lagati hain. Alag services har team ko apne schedule par ship karne deti hain. Yeh pehle organizational fayda hai, technical dusra.

Independent scaling. Ek module (maan lo image processing) ko 20 machines chahiye aur baaki ko 2. Service hone par sirf wahi hissa scale hota hai; monolith mein aap sab kuch replicate karte ho.

Fault aur change isolation. Risky module poora product giraye bina crash ya dobara likha ja sakta hai, aur khaas zaroorat wala module (alag language, sakht compliance) alag reh sakta hai.

Team-size ki imaandaari: das services chalaati ek chhoti team apna hafta features ke bajaye pipelines, dashboards aur cross-service debugging mein lagati hai. Motte taur par, kanoon nahi: jab tak ek team poora product rakhti hai, modular monolith jeet-ta hai; services tab keemat deti hain jab kai teams ko independently ship karna pade.

### Distributed monolith ka jaal

Sabse buri shakal hai baanta code atke behaviour ke saath: services jinhe saath deploy hona pade, jo ek database share karke ek dusre ki tables query karein, aur lambi chains mein synchronously ek dusre ko call karein. Aap distribution ki har keemat chukaate ho (network hops, partial failure, operations) aur independence kuch nahi milti. Nishaan: release ko paanch services order mein deploy karni padein; ek team ka schema change dusri service tod de; ek request chhah synchronous calls mein bikhar jaye. Ilaaj aur services nahi hai; boundaries wapas laana hai, ya imaandaari se modular monolith mein wapas mil jaana hai.

Availability ka guna dikhaata hai chains kyun chubhti hain: request ko ek ke baad ek 5 services chahiye hon aur har ek 99.9% time up ho, toh chain lagbhag 0.999^5 = 99.50% time up rehti hai, saal mein lagbhag 43.7 ghante downtime, ek ke 8.8 ke bajaye. Har synchronous hop failure ke chances guna kar deta hai, chahe har service akeli bharosemand lage.

### Strangler fig: surakshit baantna kaise

Sab kuch ek saath dobara mat likho. Strangler fig pattern naya system purane ke aas-paas, tukde-tukde karke badhaata hai:

1. Seam dhoondho: monolith mein saaf boundary wala module, ho sake toh asli pressure ke neeche wala (deploy conflicts, scaling).
2. Saamne routing layer rakho (gateway ya facade) taaki us hisse ka traffic kahin bhi bheja ja sake.
3. Us ek module ko service mein nikaalo, uske apne data ke saath; behaviour waisa hi rakho.
4. Traffic ka chhota hissa uspar bhejo, results compare karo, phir poora shift karke purana code path delete kar do.
5. Agle module ke liye tabhi dohrao jab pressure sahi thahraye.

Purana path delete hone tak har step reversible hai, aur product poore time ship hota rehta hai. Big-bang rewrite mein inme se koi baat nahi hoti.

### Failure modes aur unke ilaaj

Partial failure. Monolith mein call ya toh jawab deti hai ya process mar jaata hai; services ke paar call timeout ho sakti hai jab dusri taraf kaam kar chuki ho. Ilaaj: har call par timeouts, retries sirf wahan jahan dohraana surakshit ho (idempotency, baad ka chapter), aur circuit breakers taaki beemar service jaldi fail ho.

Services ke paar data consistency. Ek database transaction do services ke databases par nahi phail sakta, isliye update aadha poora ho sakta hai. Ilaaj: har service apna data rakhe aur compensating actions ke saath eventual consistency maane (yeh aap two-phase-and-saga chapter mein seekhoge); yeh dikhaava mat karo ki transaction ab bhi hai.

Chatty calls. Ek in-memory loop ki jagah pachaas network calls rakhne se latency phat jaati hai. Ilaaj: coarse-grained APIs jo caller ko chahiye woh ek call mein dein, aur batching.

Operations ka kharcha. Har service ko pipeline, logs, metrics, alerts aur on-call chahiye. Ilaaj: baantne se pehle yeh keemat gino; shared tooling, aur kam, badi services.

Shared database ki bandish. Ek dusre ki tables padhti services schemas independently nahi badal sakti. Ilaaj: har service apna data rakhe aur API se de; koi aur uski tables query na kare.

## Example

:::diagram
title: Ek chhat, phir do dukaanen
caption: Ek program mein gateway fee aur card tak 1 hop mein pahunchta hai. Split ke baad fee card ko network par call karta hai: 2 hops, aur har hop apne aap fail ho sakta hai.
lane: gateway | monolith (fee + card)
lane: gateway | fee service | card service
:::

### Estimation: hops aur availability

Hop ka hisaab: monolith raasta 1 hop x 4 ms = 4 ms network time; baanta raasta 2 hops x 4 ms = 8 ms; 4 services ki chain 4 hops, 16 ms hai, asli kaam se pehle. In-memory calls CPU mein muft nahi hain, lekin woh 0 network hops jodti hain aur timeout nahi ho sakti.

Availability ka hisaab: 99.9% wali ek service saal mein lagbhag 8.8 ghante down rehti hai. Synchronous chain guna karti hai: do services 0.999 x 0.999 = 99.80% deti hain, lagbhag 17.5 ghante; paanch lagbhag 99.50% deti hain, lagbhag 43.7 ghante. Chain utni hi available hai jitna guna hai, average kabhi nahi.

### Code mein availability chain

Pehle guess karo: 99.9% wali paanch services, synchronously chained. Chain 99.9% ke paas hai, ya saaf neeche?

```java AvailabilityDemo.java run
// Synchronous chains multiply availability; hops add latency.
public class AvailabilityDemo {
    public static void main(String[] args) {
        int hopMs = 4;
        System.out.println("monolith path: 1 hop -> " + hopMs + " ms");
        System.out.println("split path: 2 hops -> " + 2 * hopMs + " ms");
        double each = 0.999;
        for (int n = 1; n <= 5; n++) {
            double chain = Math.pow(each, n);
            double downHours = (1 - chain) * 8760;
            System.out.printf("chain of %d at 99.9%% -> %.2f%% up, %.1f h down/year%n",
                    n, chain * 100, downHours);
        }
    }
}
```

**Expected output**

```output
monolith path: 1 hop -> 4 ms
split path: 2 hops -> 8 ms
chain of 1 at 99.9% -> 99.90% up, 8.8 h down/year
chain of 2 at 99.9% -> 99.80% up, 17.5 h down/year
chain of 3 at 99.9% -> 99.70% up, 26.3 h down/year
chain of 4 at 99.9% -> 99.60% up, 35.0 h down/year
chain of 5 at 99.9% -> 99.50% up, 43.7 h down/year
```

Dusra program strangler shift chhoti shakal mein hai: 100 requests mein se badhta hissa nayi service par jaata hai aur monolith baaki rakhta hai, isliye koi bhi hissa wapas liya ja sakta hai.

```java StranglerDemo.java run
// Strangler fig: shift traffic to the new service in slices.
public class StranglerDemo {
    public static void main(String[] args) {
        for (int percent : new int[]{0, 10, 50, 100}) {
            int toNew = 0;
            for (int req = 1; req <= 100; req++) {
                if (req <= percent) {
                    toNew++;
                }
            }
            System.out.println(percent + "% rollout: " + toNew
                    + " of 100 requests to new service, " + (100 - toNew) + " to monolith");
        }
    }
}
```

**Expected output**

```output
0% rollout: 0 of 100 requests to new service, 100 to monolith
10% rollout: 10 of 100 requests to new service, 90 to monolith
50% rollout: 50 of 100 requests to new service, 50 to monolith
100% rollout: 100 of 100 requests to new service, 0 to monolith
```

## Dry run

Hop wali lines seedha guna hain: 1 x 4 = 4 ms, 2 x 4 = 8 ms, isliye split ne 1 hop aur, is assumption par, 4 ms jode. Phir loop 0.999 ko chain ki lambai tak uthaata hai. n = 2 par: 0.999^2 = 0.998001, jo 99.80% up print hota hai, aur downtime (1 - 0.998001) x 8760 = lagbhag 17.5 ghante hai. n = 5 par: 0.999^5 lagbhag 0.99501 hai, 99.50% aur lagbhag 43.7 ghante down print karta hai. Har judi synchronous service yahan saal mein lagbhag aur 8.8 ghante leti hai, kyunki har ek apna 0.1% failure chance har request mein jodti hai. Seekh hai: wahan baanto jahan independence us keemat ke layak ho, aur jahan jawab turant na chahiye wahan asynchronous calls rakho. Rollout program mein threshold bas percent tak requests ginta hai: 10% par requests 1 se 10 nayi service par jaati hain aur 90 rukti hain; 100% par koi nahi rukti, aur tabhi purana path delete hota hai.

## Common mistakes

- Ek team ke saath pehle din baant dena, kyunki microservices modern lagte hain.
- Distributed monolith banana: kagaz par alag deploys, lekin shared database aur lockstep releases.
- Lambi synchronous chains, bhool jaana ki availability guna hokar girti hai (99.9% wali paanch services lagbhag 99.50% deti hain).
- Services ka ek dusre ki tables query karna, isliye koi schema independently nahi badal sakta.
- Strangler fig extraction ke bajaye big-bang rewrite, ek module ek baar mein.
- Sirf code ke fayde ginna aur per-service operations bhool jaana: pipelines, alerts, on-call.

## Summary

- **Pehle modular monolith.** Ek deploy, 1-hop calls, sakht module boundaries; woh ek team ko fit hai aur aage ka split mumkin rakhta hai.
- **Services independence ki keemat dete hain.** Kai teams ke liye alag deploy cadence, independent scaling, aur fault isolation asli fayde hain.
- **Team size tay karta hai.** Das services wali ek chhoti team operations mein doob jaati hai; split organization se milna chahiye.
- **Distributed monolith jaal hai.** Atke deploys aur shared database distribution ki keemat chukaate hain, independence kuch nahi milti.
- **Baantne ke liye strangler fig.** Pressure wala ek module routing layer ke peeche nikaalo, traffic dheere-dheere shift karo, purana path delete karo, sirf pressure par dohrao.

Aage service-discovery chapter woh sawaal jawab deta hai jo services paida karti hain: ek service dusri ko kaise dhoondhe jab instances aate-jaate rehte hain?

## Practice

1. Ek request synchronously 4 services chain karti hai, har ek 99.95% available. Chain availability lagbhag kitni hai?

:::answer
Guna karo: 0.9995^4 lagbhag 0.99800 hai, isliye lagbhag 99.80% up. Har service akeli shandaar lagti hai, lekin chain lagbhag 0.05% chaar baar khoti hai. Chain chhoti karna ya kuch calls asynchronous karna availability wapas khareedta hai.
:::

2. Ek startup mein 4 developers aur ek product hai. Saathi "scale ke liye" 8 microservices rakhta hai. Is chapter se jawab do.

:::answer
Ek chhoti team ko deploy independence kuch nahi milti, kyunki wahi 4 log sab ship karte hain. Woh 8 pipelines, 8 dashboards, network hops aur partial-failure handling chukaayenge. Modular monolith aage ke split ke liye boundaries rakhta hai aur abhi tez ship karta hai; jab team count ya scaling hotspot asli ho tab dobara dekho.
:::

3. Aapke monolith ke payments module ko compliance fixes ke liye roz deploy hona padta hai, jabki baaki mahine mein ship hota hai, aur uski boundary saaf hai. Use nikaalne ke strangler fig steps batao.

:::answer
Saamne routing rakho taaki payment traffic monolith ya nayi service par ja sake. Payments ko uske apne data ke saath nikaalo, behaviour waisa hi rakho. Traffic ka chhota hissa bhejo, results compare karo, phir poora shift karke purana module delete kar do. Baaki monolith poore time mahine mein ship hota rehta hai.
:::

4. Ek raasta gateway, phir synchronous chain mein 3 services jaata hai, maane hue 3 ms per hop par. Kitne hops aur kitna network time? Aakhiri call asynchronous ho jaye toh kya badalta hai?

:::answer
Gateway se pehli, pehli se dusri, dusri se teesri: 3 hops, assumption par 3 x 3 = 9 ms network time. Aakhiri call asynchronous karne se woh caller ke intezaar se aur us request ke availability guna se nikal jaati hai, is keemat par ki result der se aata hai aur duplicates sambhaalna padta hai.
:::

## Interview Q&A

:::qa
Naye product ke liye monolith ya microservices?
---
Bolo: "Main modular monolith se shuru karta hoon: ek deploy, in-memory calls, sakht module boundaries. Woh ek team ke liye tez ship karta hai aur aage ka split mumkin rakhta hai. Main tab baant-ta hoon jab deploy cadence, scaling ya team count asli pressure banaye, pehle din nahi."
:::

:::qa
Microservices asal mein keemat kab dete hain?
---
Bolo: "Jab kai teams ko independently deploy karna pade, jab ek hissa baaki se bahut alag scale ho, ya jab fault isolation maayne rakhe. Fayda independence hai. Keemat network hops, partial failure, aur kai services chalaana hai, isliye organization itna bada hona chahiye ki woh keemat de sake."
:::

:::qa
Distributed monolith kya hai?
---
Bolo: "Woh services jo code mein baanti hain lekin behaviour mein atki hain: lockstep deploys, shared database, lambi synchronous chains. Woh distribution ki har keemat chukaata hai, independence kuch nahi milti. Main boundaries wapas launga ya modular monolith mein wapas mil jaunga."
:::

:::qa
Monolith surakshit kaise baant-te ho?
---
Bolo: "Strangler fig: asli pressure wala ek module chuno, traffic us layer se bhejo jo use kahin bhi bhej sake, use uske apne data ke saath nikaalo, traffic dheere-dheere shift karo, phir purana path delete kar do. Big-bang rewrite nahi, aur product ship hota rehta hai."
:::

:::qa
Synchronous chain availability ke saath kya karti hai?
---
Bolo: "Woh guna karti hai: 99.9% wali paanch services chain ke liye lagbhag 99.50% deti hain, saal mein lagbhag 43.7 ghante down, 8.8 ke bajaye. Isliye main chains chhoti rakhta hoon aur jahan jawab turant na chahiye wahan calls asynchronous karta hoon."
:::

## Problems

Service boundaries, availability, aur woh building blocks jo services use karti hain, unpar yeh official references padho:

1. [Strangler Fig Pattern (Azure Architecture Center)](https://docs.microsoft.com/en-gb/azure/architecture/patterns/strangler-fig)
2. [Google SRE Book: Availability Table](https://sre.google/sre-book/availability-table/)
3. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
4. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
5. [PostgreSQL High Availability and Load Balancing](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP Status Codes (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis Client-Side Caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

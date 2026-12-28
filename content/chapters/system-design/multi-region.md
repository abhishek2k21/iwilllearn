---
title: "Multi-region and active-active"
slug: multi-region
section: system-design
description: "Active-passive banam active-active, write conflicts, RPO aur RTO ka hisaab, DNS failover ki limits, split-brain, data residency, aur doosre region ki imaandaar keemat."
tags: ["multi-region", "active-active", "rpo", "rto"]
code: java
interview:
  prompt: "Far users wait 150 ms and leadership wants active-active with zero data loss. In 90 seconds: which topology do you pick, and what RPO and RTO can you honestly promise?"
  junior: "Put active servers in both regions and replicate everything. Use last-write-wins for conflicts and DNS failover, so users move instantly and no write is ever lost."
  senior: "Choose active-passive unless local writes everywhere justify conflict handling. Local ack can be 20 ms, but synchronous cross-region confirmation waits about an 80 ms round trip; async instead risks 2 seconds of lag, which at 10,000 writes/s is up to 20,000 writes. Promise RTO from its parts, about 110 seconds for detection, promotion and 60-second DNS TTL, and fence the old primary with quorum or leases so failover cannot split-brain."
---

## Why it matters

Ek sheher mein ek dukaan simple hai, jab tak sheher mein baadh na aaye ya customer duniya ke doosre kone jaaye aur har kharid lamba safar kare. Do dukaanen, har customer ke paas ek, doori aur aapda theek karti hain, lekin ab dono dukaanen aakhri cheez ek hi pal bech sakti hain.

Multi-region kam latency aur region failure se bachaav deta hai; keemat replication lag, write conflicts aur lagbhag double bill hai. Asli job mein yeh global products aur disaster-recovery plans mein dikhta hai.

## Definition

Region ek geographic area mein independent cluster hai, apni power aur network ke saath, doosre regions se itna door ki ek aapda dono ko na le jaaye. Multi-region matlab do ya zyada regions mein chalana aur unke beech data replicate karna.

Active-passive: ek primary region writes leta hai; standby replicated copy lekar intezaar karta hai, aur primary gire toh failover use promote karta hai. Active-active: har region local writes leta hai aur doosron ko replicate karta hai. Geo-routing har user ko ek region bhejti hai, aam taur par measured latency aur health se.

Do recovery numbers vaada tay karte hain. RPO (recovery point objective) batata hai kitna data kho sakte ho, time mein: RPO 2 seconds matlab failure se pehle ke aakhri 2 seconds ki writes ja sakti hain. RTO (recovery time objective) batata hai service kitni der mein wapas aayegi. RPO data hai, RTO time; dono ko uljhaana classic interview galti hai.

### Requirements pehle

Functional: users sabse paas ke healthy region se padhein-likhein; region gire toh traffic hate aur service chale; user ko apni write turant dikhe, kam se kam apne session mein (read-your-own-writes). Non-functional, is chapter ke liye: ek user ki region latencies 20, 80 aur 150 ms round-trip hain; kul writes 10,000 per second; replication asynchronous hai, lag aam taur par lagbhag 80 ms aur tail par lagbhag 2 seconds tak; law ya contract se geography mein bandha data wahin rahe.

### Estimation, hisaab ke saath

Latency: active-active 20 ms wale region mein likhne deta hai, 150 ms primary ki jagah. Synchronous confirmation jawab ko lagbhag 80 ms inter-region trip tak rokegi; tez local ack aur zero data loss ulta kheench te hain.

RPO writes mein: 10,000 writes per second par 2 seconds lag matlab 20,000 tak writes sirf gire hue region mein hain. "RPO 2 seconds" aur "lagbhag 20,000 writes khatre mein" ek hi baat hai do units mein; dono bolo.

RTO hisso mein: detection 30 seconds (teen failed health checks, 10-10 seconds par), promotion 20 seconds, DNS jawab unke 60-second TTL tak cached. Kul lagbhag 110 seconds, tab zyadatar clients naye region pahunchenge; kuch resolvers aur connection pools zyada der pakde rehte hain. Apne hisso ke jod se chhota RTO kalpana hai.

Conflict window: 10 baar per second update hone wali hot key 80 ms window mein 10 × 0.08 = 0.8 takraati writes dekhti hai; conflicts aam hain. Roz wali key lagbhag kabhi nahi takraati.

Keemat: 10,000 writes per second, 1 KB replication payload har ek par, matlab 10 MB per second, ek disha mein lagbhag 864 GB per day. 5 TB dataset do regions mein backups se pehle 10 TB hai; replicated tier lagbhag double ho jaata hai. Availability imaandaari: do independent 99.9% regions 99.9999% combined tabhi dete hain jab failures sach mein independent hon aur failover perfect ho; dono par gaya kharab deploy yeh tod deta hai.

### Active-active write conflicts

Jab dono regions replication aane se pehle ek hi key likh dein, kisi ne doosre ko nahi dekha: yeh write conflict hai, aur kuch tay karega aakhri value kya hogi. Last-write-wins (LWW) baad wala timestamp rakhta hai aur doosri write gira deta hai. Yeh chupchaap updates khota hai, aur clock skew se "baad wala" timestamp asal mein pehle wali write ka ho sakta hai. Hybrid logical clocks order ki galtiyan kam karte hain lekin phir bhi ek winner chunte hain.

Counters, sets aur carts merge ho sakte hain: quantity 1, ek region 2 jode, doosra 3, merged jawab 6. CRDTs aise merges ke liye bane hain. Username ya do baar kharch balance merge nahi hota; use home region se baandho.

Read-your-own-writes: A mein likhne ke baad B mein read purani value dekh sakta hai. Session ko thodi der A par pin karo, ya version token rakho jise B jawab se pehle paa le.

### Failover, DNS TTL aur split-brain

Failover ek chain hai: detect, decide, promote, redirect. DNS aam redirect hai, aur TTL jaal hai. 300-second TTL par clients mare hue region ka address 5 minute tak cache kar sakte hain, aur incident ke dauraan TTL ghataana pehle se cached copies ko madad nahi karta. Kam TTL, 30 se 60 seconds, incident se pehle rakho, extra DNS load maano, aur yaad rakho kuch resolvers TTL ignore karte ya connections pin karte hain, isliye akela DNS chhota RTO kam hi deta hai.

Split-brain: partition har region ko samjhaata hai doosra mar gaya; dono primary bankar likhte hain aur itihaas alag ho jaate hain. Bachaav: quorum witness, leases, aur fencing tokens jo purane primary ki writes reject karein.

### Data residency aur GDPR

Kuch data aazaadi se nahi ghoom sakta. GDPR personal data ke EEA se bahar transfers ko rokta hai jab tak lawful transfer mechanism na ho, aur contracts ya sector rules named geography maang sakte hain jahan GDPR transfer ki ijazat deta bhi ho. "GDPR matlab EU data EU mein hi rahe" ko absolute mat bolo; residency legal aur contractual bandish hai, har data type aur customer par check hoti hai.

Tenants ko home region se baandho: data, backups, logs aur analytics allowed geography mein rahein, chahe doosra region paas ho. Sab kuch globally replicate karna pinning ko backups aur log shipping se tod sakta hai, sirf main database se nahi, aur deletions har jagah pahunchni chahiye.

### Trade-offs ek table mein

| Row | Single region | Active-passive | Active-active |
| --- | --- | --- | --- |
| Write latency | Door wale users yahan 150 ms tak dein | Door wale primary ki doori dein, 150 ms tak | Sabse paas region, yahan 20 ms, ack local ho toh |
| Region failure | Recovery tak outage | Failover pause; yahan RTO lagbhag 110 s | Bache regions chalte rahein; capacity gire |
| Data loss | Backups jo dein | Async lag: RPO lagbhag 2 s, 20,000 tak writes | Wahi lag khatra, upar se conflicts |
| Write conflicts | Koi nahi | Koi nahi, primary sahi fence ho toh | Asli; merge rules ya home-region pinning chahiye |
| Keemat | Baseline | Standby compute aur storage | Replicated tier lagbhag double, yahan lagbhag 864 GB/day extra |

Kaunsa chunein? Single region, jab tak latency ya recovery majboor na kare; active-passive jab ek writer aur simple correctness important ho; active-active tabhi jab har jagah local writes conflict handling aur double bill ke layak hon.

### Failure modes aur bachaav

Region khone par async lag window jaata hai: RPO bolo; synchronous replication sirf us data ke liye jo kho hi nahi sakta. Partition split-brain karta hai: quorum, leases, fencing. Failover aur standby capacity rehearsed rakho; 20% traffic ke liye bana standby 100% nahi sambhaal sakta. Deploys region-dar-region stagger karo. Replication lag par alert rakho; RPO average lag se kabhi mat bolo jab failure tail ko sample karta hai.

## Example

Ek user ki latencies 20, 80 aur 150 ms hain, isliye geo-routing 20 ms wala region chunti hai. Woh wahan cart update karta hai; write local acknowledge hokar asynchronously replicate hoti hai. Lagbhag usi pal uska phone, kahin aur routed, wahi cart update karta hai. Kisi write ne doosri nahi dekhi, isliye replication ko merge ya chunna padega. Mergeable counter dono jod rakhta hai; payment ke paas home-region authority hoti jo doosre writer ko rok ti.

Pehla program health aur residency ke saath geo-routing hai. Pehle har pick ka andaaza lagao.

```java GeoRouterDemo.java run
// Geo-routing: nearest healthy region, unless residency pins the tenant.
public class GeoRouterDemo {
    static int pick(int[] rttMs, boolean[] healthy, int pinnedRegion) {
        if (pinnedRegion >= 0) {
            return pinnedRegion; // residency beats latency
        }
        int best = -1;
        for (int i = 0; i < rttMs.length; i++) {
            if (healthy[i] && (best < 0 || rttMs[i] < rttMs[best])) {
                best = i;
            }
        }
        return best;
    }

    public static void main(String[] args) {
        int[] rtt = {20, 80, 150};
        boolean[] allHealthy = {true, true, true};
        boolean[] nearestDown = {false, true, true};
        System.out.println("nearest healthy: region " + pick(rtt, allHealthy, -1));
        System.out.println("nearest down:    region " + pick(rtt, nearestDown, -1));
        System.out.println("pinned tenant:   region " + pick(rtt, allHealthy, 1));
    }
}
```

**Expected output**

```output
nearest healthy: region 0
nearest down:    region 1
pinned tenant:   region 1
```

Doosra program dikhaata hai last-write-wins data khota hai jahan mergeable counter nahi khota. Quantity 1 se shuru hai; region A 2 jodta hai, region B 3, ek saath, aur B ka timestamp baad ka hai. Dono aakhri values ka andaaza lagao.

```java ConflictMergeDemo.java run
// Same concurrent writes: last-write-wins drops one, merge keeps both.
public class ConflictMergeDemo {
    public static void main(String[] args) {
        int base = 1;
        int regionAValue = base + 2; // A adds 2 -> 3, timestamp 100
        int regionBValue = base + 3; // B adds 3 -> 4, timestamp 101
        int timestampA = 100;
        int timestampB = 101;

        int lww = timestampB > timestampA ? regionBValue : regionAValue;
        int merged = base + (regionAValue - base) + (regionBValue - base);

        System.out.println("region A wrote " + regionAValue + " at t=" + timestampA);
        System.out.println("region B wrote " + regionBValue + " at t=" + timestampB);
        System.out.println("last-write-wins keeps: " + lww);
        System.out.println("merged counter keeps:  " + merged);
    }
}
```

**Expected output**

```output
region A wrote 3 at t=100
region B wrote 4 at t=101
last-write-wins keeps: 4
merged counter keeps:  6
```

## Dry run

Latencies 20, 80, 150 ms, sab healthy: scan region 0 rakhta hai, kyunki na 80 na 150, 20 se chhota hai. Region 0 unhealthy: sabse paas hone par bhi chhoot jaata hai, aur 80 ms wala region 1, 150 ms wale region 2 ko haraata hai. Region 1 par pinned: pin turant laut ta hai aur latency compare hi nahi hoti, isliye user 20 ms ki jagah 80 ms deta hai kyunki data region 0 mein reh hi nahi sakta.

Dono regions quantity 1 se shuru karte hain. A 2 jodkar time 100 par 3 likhta hai; B, A ko dekhe bina, 3 jodkar time 101 par 4 likhta hai. Last-write-wins B ka 4 rakhta hai aur A ka jod chupchaap gayab ho jaata hai; asli kul 1 + 2 + 3 = 6 hai. Merged counter dono deltas base mein jodkar 6 rakhta hai. Jod merge hota hai; liya gaya username ya kharch balance ek authority maangta hai.

## Common mistakes

- Async replication par zero data loss ka vaada; lag window hi RPO hai, yahan lagbhag 2 seconds aur 20,000 writes tak.
- RTO detection, promotion aur DNS TTL ke jod se chhota bolna, ya beech incident TTL ghataakar cached jawab badalne ki ummeed.
- Har jagah wall-clock last-write-wins, ek-saath updates chupchaap giraana, clock skew par aur bura.
- Purane primary ko fence kiye bina standby promote karna, split-brain banaana.
- Sab kuch globally replicate karke residency pinning backups, logs ya analytics se todna.
- Saare regions par ek saath deploy, jisse ek kharab release kharidi hui geography ko hara de.

## Summary

- **Latency banam nuksaan.** Local active-active writes yahan lagbhag 20 ms mein ack hote hain, lekin async replication lag window gira sakti hai; synchronous confirmation lagbhag 80 ms ka inter-region safar leti hai.
- **RPO data hai, RTO time.** 10,000 writes per second par RPO 2 seconds matlab lagbhag 20,000 writes khatre mein; yahan RTO 30 + 20 + 60 = 110 seconds hai, DNS TTL ke saath.
- **Conflicts ko har data type ka rule chahiye.** Mergeable counters 6 rakhte hain jahan last-write-wins 4 rakhta hai; usernames aur balances home-region authority maangte hain.
- **Failover fenced aur rehearsed ho.** Quorum, leases aur fencing tokens split-brain rokte hain; bina test kiya chhota standby recovery plan nahi hai.
- **Residency aur keemat bandishen hain.** Pinning sabse paas region ko hara sakti hai, aur replicated tier lagbhag double hota hai, yahan lagbhag 864 GB per day replication ke saath.

Agla chapter retries-and-backoff hai, isi dikkat ka chhota roop: ek client call fail hone par kya kare.

## Practice

1. System 25,000 writes per second leta hai; failure par replication lag 4 seconds hai. RPO kitna, aur lagbhag kitni writes khatre mein?

:::answer
RPO 4 seconds ka data hai. Lagbhag 25,000 × 4 = 100,000 writes sirf gire hue region mein ho sakti hain.
:::

2. Detection 45 seconds, promotion 30, DNS TTL 120. Kaunsa RTO bologe, aur incident se pehle kya badalna chahiye?

:::answer
Zyadatar clients ke liye lagbhag 45 + 30 + 120 = 195 seconds, kuch ke liye zyada. DNS TTL pehle se ghatao, kyunki incident ke dauraan ghataana cached jawab nahi badalta, aur detection-promotion rehearsed rakho.
:::

3. Ek key globally 50 baar per second update hoti hai; lag 100 ms hai. Ek replication window mein kitni takraati writes, aur kaunsa design sahi hai?

:::answer
50 × 0.1 = 5 takraati writes per window, conflicts lagataar hain. Data ijazat de toh mergeable type use karo, ya key ko ek writer wale home region se baandho; last-write-wins zyadatar updates gira dega.
:::

4. EU tenant 80 ms wale region se bandha hai; paas wala region 20 ms mein jawab deta hai. Saathi wahan replicate karne ko kehta hai, nightly backups ke saath. Pehle kya check karoge?

:::answer
Kya law, contract ya sector rules us data ko, backups aur logs ke saath, bandhi geography se bahar jaane dete hain, aur kis transfer mechanism se. Pinning lagu ho toh tenant 80 ms par rahega; latency use nahi haraati.
:::

## Interview Q&A

:::qa
Active-passive ya active-active: kaise chunte ho?
---
Bolo: "Active-passive ek writer rakhta hai, isliye conflicts nahi, lekin door wale users primary ki doori dete hain aur failover writes rokta hai. Active-active local writes deta hai, yahan 150 ms ki jagah lagbhag 20 ms, lekin saajhi keys ko conflict rule chahiye. Main latency ki zaroorat aur data merge ho sakta hai ya nahi, isse chunta hoon."
:::

:::qa
RPO aur RTO ka matlab kya hai, numbers ke saath?
---
Bolo: "RPO time mein data loss hai: 10,000 writes per second par 2 seconds lag lagbhag 20,000 writes khatre mein daalta hai. RTO recovery ka time hai: detection 30, promotion 20 aur DNS TTL 60 milakar lagbhag 110 seconds. RPO data hai, RTO time."
:::

:::qa
Active-active write conflicts kaise suljhaate ho?
---
Bolo: "Data type ke hisaab se. Counters aur carts dono deltas merge karte hain, 6 rakhte hain jahan last-write-wins 4 rakhta hai. Usernames aur balances merge nahi hote, isliye unhe home region se baandhta hoon. Saada timestamp last-write-wins updates chupchaap giraata hai aur clock skew se pareshaan hota hai."
:::

:::qa
DNS failover ki raftaar kyun rokta hai?
---
Bolo: "Clients jawab TTL tak cache karte hain, isliye 60 seconds par woh mare region ko ek minute tak bula sakte hain, aur kuch resolvers zyada der pakde rehte hain. Incident ke dauraan TTL ghataana cached copies theek nahi karta, isliye main use pehle se kam rakhta hoon aur RTO mein gin ta hoon."
:::

:::qa
Split-brain kya hai aur use kaise rokte ho?
---
Bolo: "Partition dono regions ko samjhaata hai doosra mar gaya, isliye dono primary bankar likhte hain aur itihaas alag ho jaate hain. Quorum witness sirf majority taraf ko promote karne deta hai, leases alag pade primary ko hataati hain, aur fencing tokens purane primary ki writes reject karte hain."
:::

:::qa
Data residency aur keemat design kaise badalte hain?
---
Bolo: "Bandhe tenants home region mein rehte hain, backups aur logs ke saath, 20 ms ki jagah 80 ms par bhi, aur GDPR transfer rules har data type par check hote hain, maane nahi jaate. Replicated tier ki keemat lagbhag double hoti hai, replication traffic ke saath, mere example mein lagbhag 864 GB per day."
:::

## Problems

Official references:

1. [Amazon DynamoDB Global Tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)
2. [Amazon Route 53 latency-based routing](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-latency.html)
3. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
4. [PostgreSQL warm standby and replication](https://www.postgresql.org/docs/current/warm-standby.html)
5. [Redis Active-Active geo-distribution](https://redis.io/docs/latest/operate/rs/databases/active-active/)
6. [HTTP caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)

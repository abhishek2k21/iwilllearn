---
title: "Back-of-the-envelope estimation"
slug: estimation
section: system-design
description: "Boli hui assumptions se QPS, storage, bandwidth aur machines ka estimate, powers of two aur ten ke saath, ek worked example mein."
tags: ["estimation","assumption","storage"]
code: java
interview:
  prompt: "Estimate capacity for a photo app with 10 million daily users uploading 2 photos a day. In 90 seconds, give QPS, storage per year, and machines, stating every assumption."
  junior: "10 million users means a lot of traffic, so we will need many servers and a big database. We can add more servers later when load increases and use cloud auto-scaling."
  senior: "I state assumptions first: 10M daily users, 2 uploads each, 2 MB per photo. That is 20M uploads a day, about 230 per second average and maybe 700 at peak, and 40 TB a day before replication, roughly 15 PB a year, so object storage with 3 copies, not the database. If an assumption is challenged, I redo the multiplication instead of defending the answer."
---

## Why it matters

Shaadi ka khana guests se plan hota hai: guests × plates × plate ka khana batata hai kya khareedna hai. System sizing bhi wahi guna hai — users × actions × bytes — aur yahi disk, bandwidth aur machine count tay karta hai.

Numbers na hon toh "aur servers jodo" guess hai, aur ek galat power of ten matlab das guna zyada khareedna ya launch par girna. Interviewer check karta hai ki hisaab follow aur challenge ho sakta hai. Asli job mein yeh capacity review aur cloud budget mein dikhta hai.

## Definition

Back-of-the-envelope estimation matlab boli hui assumptions se rough, check ho sakne wale hisaab se scale nikaalna: daily active users, har user ki actions, har item ke bytes, rakhi hui copies, aur rakhe hue din.

Chhota example: roz ke 10 million users, har ek 20 reads, matlab roz 200 million reads; 86,400 se divide karne par average lagbhag 2,300 per second. Peak, storage, bandwidth, machines — har ek boli assumptions se ek aur guna ya divide hai. Assumption badlo toh jawab badalta hai; yahi method hai.

### Powers of two aur ten

Gol numbers hisaab check karne layak rakhte hain. Yeh approximations yaad kar lo; 1,024 bilkul 1,000 nahi hota.

| Power | Exact | Bolo |
| --- | --- | --- |
| 2^10 | 1,024 | lagbhag 1 thousand (1 KB ≈ 10^3 bytes) |
| 2^20 | 1,048,576 | lagbhag 1 million (1 MB ≈ 10^6 bytes) |
| 2^30 | 1,073,741,824 | lagbhag 1 billion (1 GB ≈ 10^9 bytes) |
| 2^40 | lagbhag 1.1 × 10^12 | lagbhag 1 trillion (1 TB ≈ 10^12 bytes) |

Time bhi round hota hai: ek din 86,400 seconds, lagbhag 10^5; ek saal lagbhag 31.5 million seconds. Disks decimal bikti hain, systems binary GiB dikhate hain — saikdon GB par lagbhag 7% farq. Decimal chalega agar label kar do.

### Paanch formulas

| Quantity | Formula | Dhyaan do |
| --- | --- | --- |
| Daily actives (DAU) | registered users × active fraction | Registered matlab active nahi; fraction ek assumption hai |
| Average QPS | requests per day / 86,400 | Average peak ko chhupata hai |
| Peak QPS | average QPS × peak factor | Factor (examples mein aksar 2–3) maana hua hai, kanoon nahi |
| Storage | writes/day × bytes/item × retention days × copies × (1 + index overhead) | Copies, retention ya indexes bhoolna bahut kam ginata hai |
| Bandwidth | QPS × bytes per response | Bits banam bytes: links bits mein bole jaate hain, isliye 8 se guna karo |
| Machines | peak QPS / QPS per machine, upar round, phir target utilisation se divide | Per-machine QPS load test ya boli hui assumption se aaye |

Reads aur writes alag estimate karo: size alag, serve karne wale hisse alag. Ratio design input hai — 100-to-1 reads caching ki taraf, 1-to-1 write capacity ki taraf.

### Estimate karne ke trade-offs

| Choice | Kya milta hai | Kya dena padta hai |
| --- | --- | --- |
| Rough powers of ten | Tezi; koi bhi live check kar sakta hai | Dasiyon percent ki galti, sizing ke liye theek, billing ke liye nahi |
| Peak ke liye size karna | Sabse bheed wala ghanta sambhal jaata hai | Baaki din khaali machines, jab tak autoscale na ho |
| Zyada copies (replication) | Node girne par bachaav; zyada read capacity | Storage aur bandwidth copy count se guna ho jaate hain |
| Headroom (70% utilisation target) | Spike aur mari machine ki jagah | Bare minimum se lagbhag 43% zyada machines (1 / 0.7 ≈ 1.43) |
| Lambi retention | History, audits, dobara processing | Storage rakhe dinon ke saath seedha badhta hai |

### Failure modes aur unke ilaaj

- **Average ke liye size karna.** System peak hour par girta hai, roz. Ilaaj: peak factor bolo aur peak ke liye size karo; average cost estimate ke liye rakho.
- **Registered users ko daily users ginna.** Capacity inactive hisse se zyada ban jaati hai. Ilaaj: pehle active fraction lagao, aur use bolo.
- **Bits aur bytes milana.** Bandwidth bilkul 8 guna galat hoti hai. Ilaaj: bytes per second nikaalo, link speed bits mein bolte waqt hi 8 se guna karo.
- **Copies aur indexes bhoolna.** Storage do-teen guna kam aata hai. Ilaaj: storage formula mein copies aur overhead factor saaf terms hain.
- **Retention bhoolna.** Ek din ka data size hota hai; paanch saal aa jaata hai. Ilaaj: retention days formula ka term hai, baad ki soch nahi.
- **Invented per-machine capacity, har step par rounding.** Count ek bina-naape number aur badhti galti par tika hai. Ilaaj: assumption label karo, use badalne wala load test batao, aur sirf aakhir mein round karo.

## Example

Ek poora system, shuru se aakhir tak. Assumptions sab boli hui: 50 million registered, roz 20% active, har active roz 20 reads aur 2 writes, har write lagbhag 1 KB, data 5 saal, 3 copies, 30% index overhead, read response lagbhag 10 KB, peak average ka 3 guna, ek server 500 QPS.

Step by step: DAU hai 50 million × 20% = 10 million. Reads roz 200 million hain, average 200,000,000 / 86,400 ≈ 2,315 per second, peak lagbhag 6,944 ke paas. Writes roz 20 million hain, average lagbhag 231, peak lagbhag 694 ke paas — 10-to-1 ratio. Storage roz 20 GB raw badhta hai; 5 saal mein, × 3 copies × 1.3 indexes ke liye, lagbhag 142 TB banta hai. Read bandwidth average lagbhag 23 MB/s (185 Mbit/s) hai, peak lagbhag 69 MB/s (556 Mbit/s) ke paas. Peak kul lagbhag 7,639 QPS hai: 500 QPS har ek par 16 machines bare, 70% target par 22.

:::diagram
title: Users se machines tak
caption: Registered users daily actives bante hain, actives requests per second bante hain, aur peak requests per-machine capacity se divide hokar machine count bante hain.
lane: 50M registered | 10M daily actives | lagbhag 7,600 peak QPS | 70% par 22 machines
:::

Dusre program ka output dekhne se pehle machine count guess karo.

```java PowersDemo.java run
// Powers of two and time constants, rounded for estimation.
public class PowersDemo {
    public static void main(String[] args) {
        System.out.println("2^10 = " + (1 << 10) + " ~ 1 thousand");
        System.out.println("2^20 = " + (1 << 20) + " ~ 1 million");
        System.out.println("2^30 = " + (1 << 30) + " ~ 1 billion");
        System.out.println("seconds/day = " + 24 * 3600);
        System.out.println("seconds/30-day month = " + 30L * 24 * 3600);
        System.out.println("seconds/year = " + 365L * 24 * 3600);
    }
}
```

**Expected output**

```output
2^10 = 1024 ~ 1 thousand
2^20 = 1048576 ~ 1 million
2^30 = 1073741824 ~ 1 billion
seconds/day = 86400
seconds/30-day month = 2592000
seconds/year = 31536000
```

```java EstimationDemo.java run
// One system estimated end to end from stated assumptions.
public class EstimationDemo {
    public static void main(String[] args) {
        long dau = 50_000_000L * 20 / 100;          // 20% active
        long readsPerDay = dau * 20;
        long writesPerDay = dau * 2;
        double readAvg = readsPerDay / 86400.0;
        double writeAvg = writesPerDay / 86400.0;
        double peakFactor = 3.0;
        double storageTb = writesPerDay * 1000.0   // 1 KB per write
                * 365 * 5 * 3 * 1.3 / 1e12;        // 5y, 3 copies, +30% index
        double readMbPerSec = readAvg * 10_000 / 1e6; // 10 KB response
        double peakQps = (readAvg + writeAvg) * peakFactor;
        long bare = (long) Math.ceil(peakQps / 500);
        long withHeadroom = (long) Math.ceil(peakQps / (500 * 0.7));
        System.out.println("DAU: " + dau);
        System.out.printf("reads/day %d, avg %.0f QPS, peak %.0f QPS%n",
                readsPerDay, readAvg, readAvg * peakFactor);
        System.out.printf("writes/day %d, avg %.0f QPS, peak %.0f QPS%n",
                writesPerDay, writeAvg, writeAvg * peakFactor);
        System.out.printf("storage after 5 years: %.0f TB%n", storageTb);
        System.out.printf("read bandwidth avg %.1f MB/s = %.0f Mbit/s%n",
                readMbPerSec, readMbPerSec * 8);
        System.out.printf("read bandwidth peak %.1f MB/s = %.0f Mbit/s%n",
                readMbPerSec * peakFactor, readMbPerSec * peakFactor * 8);
        System.out.println("machines bare: " + bare + ", at 70% target: " + withHeadroom);
    }
}
```

**Expected output**

```output
DAU: 10000000
reads/day 200000000, avg 2315 QPS, peak 6944 QPS
writes/day 20000000, avg 231 QPS, peak 694 QPS
storage after 5 years: 142 TB
read bandwidth avg 23.1 MB/s = 185 Mbit/s
read bandwidth peak 69.4 MB/s = 556 Mbit/s
machines bare: 16, at 70% target: 22
```

## Dry run

Dusre program ko haath se trace karo. DAU: 50,000,000 × 20 / 100 = 10,000,000. Reads: 10,000,000 × 20 = 200,000,000 roz; 86,400 se divide karne par 2,314.8 aata hai, 2315 print hota hai, aur peak ke liye tiguna, 6,944.4, 6944 print hota hai. Writes: 10,000,000 × 2 = 20,000,000 roz; average 231.48 hai, 231 print hota hai, aur peak 694. Storage: 20,000,000 × 1,000 bytes roz 20 GB hai; × 365 × 5 se 36.5 TB raw, × 3 copies se 109.5 TB, × 1.3 se 142.35 TB, round hokar 142 print hota hai. Bandwidth: 2,314.8 × 10,000 bytes lagbhag 23.1 MB/s hai, aur × 8 se 185 Mbit/s. Machines: peak kul (2,314.8 + 231.5) × 3 ≈ 7,639 QPS; / 500 se 15.3, upar round hokar 16; / 350 (500 ka 70%) se 21.8, upar round hokar 22.

## Common mistakes

- Average QPS ke liye size karke peak se bina taiyaari milna.
- Jahan daily actives chahiye wahan registered users use karna.
- Bandwidth MB/s mein bolkar Mbit/s mein biki link se milana, 8 ka factor khona.
- Storage mein copies, index overhead ya retention days bhoolna.
- Har beech ke number ko round karke aakhiri digit par bharosa karna.
- Maani hui per-machine QPS ko naapi hui ki tarah pesh karna.

## Summary

- **Pehle assumptions, phir hisaab.** DAU, actions, bytes, copies aur retention kisi bhi guna se pehle bole jaate hain.
- **Average peak nahi hai.** Roz 200 million reads average lagbhag 2,315 QPS hain aur factor 3 par peak lagbhag 6,944 ke paas hai.
- **Storage paanch terms ka guna hai.** Writes × bytes × days × copies × overhead ne roz ke 20 GB ko paanch saal mein lagbhag 142 TB bana diya.
- **Bandwidth units badalti hai.** 23 MB/s matlab 185 Mbit/s; 8 ka factor wahi hai jahan estimates chupchaap tootte hain.
- **Machines upar round hoti hain, headroom ke saath.** 500 har ek par 7,639 peak QPS matlab 16 bare aur 70% target par 22.

Aage trade-offs chapter tolta hai ki yeh numbers aapko kya chhodne par majboor karte hain.

## Practice

1. Ek service ke roz 3 million actives hain, har ek roz 4 writes karta hai. Peak factor 3 par average aur peak write QPS kya hain?

:::answer
Writes hain 3,000,000 × 4 = 12,000,000 roz. Average hai 12,000,000 / 86,400 ≈ 139 QPS. Factor 3 par peak lagbhag 417 QPS hai. Peak factor woh assumption hai jise challenge karna hai; division nahi.
:::

2. Ek system roz 2 million rows store karta hai, har ek 2 KB, 3 copies rakhta hai, aur data 2 saal rakhta hai. Index overhead chhod do. Kitna storage?

:::answer
Raw growth hai 2,000,000 × 2 KB = 4 GB roz. 3 copies ke saath 12 GB roz. 730 dinon mein: 12 × 730 = 8,760 GB, lagbhag 8.8 TB. Index overhead jodne se yeh aur guna hoga, isliye woh ek bola gaya term hai, footnote nahi.
:::

3. Ek read path 20 KB responses ke saath 5,000 QPS serve karta hai. Yeh bandwidth kitni hai, MB/s aur Mbit/s mein?

:::answer
5,000 × 20 KB = 100,000 KB/s, lagbhag 100 MB/s. Bits mein yeh 100 × 8 = 800 Mbit/s hai. 1 Gbit/s link sirf is traffic se lagbhag 80% bhari hogi, overhead aur dusre traffic se pehle.
:::

4. Peak load 9,000 QPS hai aur ek machine 600 QPS sambhaalta hai. Kitni machines bare, aur 70% utilisation target par kitni?

:::answer
Bare: 9,000 / 600 = bilkul 15 machines, spike ya failure ki zero jagah ke saath. 70% par har machine 420 QPS gina jaata hai, isliye 9,000 / 420 ≈ 21.4, upar round hokar 22 machines. Headroom yahan 7 extra machines kharch karta hai aur spike aur node khone se bachaav khareedta hai.
:::

## Interview Q&A

:::qa
Estimate shuru kaise karte hain?
---
Bolo: "Main pehle assumptions bolta hoon: registered users, active fraction, har user ki roz ki actions, aur har item ke bytes. Phir har number ek guna ya divide hai jise interviewer check kar sakta hai. Assumption challenge ho toh main purane jawab ko defend karne ki jagah dobara hisaab karta hoon."
:::

:::qa
Registered users se seedha estimate kyun nahi karte?
---
Bolo: "Registered users mein woh log bhi hain jo kabhi wapas nahi aate, isliye woh load zyada dikhate hain. Main daily actives ke liye active fraction lagata hoon — mere example mein 50 million registered, 20% active par, 10 million DAU hain. Fraction ek assumption hai jo main zor se bolta hoon."
:::

:::qa
Roz ki requests se QPS kaise nikaalte hain?
---
Bolo: "Main 86,400 se divide karta hoon, ek din ke seconds se, jisse average QPS milta hai. Roz 200 million reads average lagbhag 2,315 per second hain. Phir main bola hua peak factor lagata hoon, kyunki systems bheed wale ghante ke liye size hote hain, average ke liye nahi."
:::

:::qa
Peak factor kya lete hain?
---
Bolo: "Yeh product ke roz ke pattern par nirbhar hai, isliye main use assumption bolkar rakhta hoon — mere example mein average ka 3 guna, 2,315 ko lagbhag 6,944 peak QPS banata hua. Global product ek-timezone wale se kam tez peak karta hai. Factor challenge ho sakta hai; use chhupana galti hai."
:::

:::qa
Kaun si powers of two taiyaar rakhte hain?
---
Bolo: "2^10 lagbhag ek thousand hai, 2^20 lagbhag ek million, 2^30 lagbhag ek billion, aur 2^40 lagbhag ek trillion. Isse main KB, MB, GB aur TB ke beech powers of ten se ja sakta hoon. Yeh approximations hain, aur main unhe waisa hi label karta hoon."
:::

:::qa
Storage ka estimate kaise lagate hain?
---
Bolo: "Writes per day guna bytes per item, guna retention days, guna copies, guna ek plus index overhead. 1 KB par 20 million writes roz 20 GB hain, aur paanch saal mein 3 copies aur 30% overhead ke saath lagbhag 142 TB bante hain. Koi term chhodna use kam dikhata hai."
:::

:::qa
Bandwidth ka estimate kaise lagate hain?
---
Bolo: "QPS guna bytes per response se bytes per second milta hai, aur bits mein boli link se milate waqt main 8 se guna karta hoon. 10 KB par lagbhag 2,315 QPS takreeban 23 MB/s hai, jo 185 Mbit/s hai. Bits aur bytes milana classic aath-guna galti hai."
:::

:::qa
Kitni machines chahiye?
---
Bolo: "Peak QPS divide naapi hui QPS per machine, upar round, phir utilisation target se adjust. 500 har ek par lagbhag 7,639 peak QPS matlab 16 bare aur 70% target par 22. Per-machine number ke peeche load test chahiye."
:::

:::qa
100% ki jagah 70% utilisation target kyun?
---
Bolo: "100% par spike, dheeme deploy ya mari machine ki jagah nahi bachi, aur saturation ke paas queueing delay tez badhta hai. Sattar percent bare minimum se lagbhag 43% zyada machines kharch karta hai. Yeh peak hour se bachne ki keemat hai."
:::

:::qa
Reads aur writes alag estimate kyun karte hain?
---
Bolo: "Size alag hai aur design ke alag hisse unhe serve karte hain. Mere example mein lagbhag 6,944 peak read QPS ke saamne 694 write QPS hain, 10-to-1 ratio jo caching aur read replicas ki taraf ishaara karta hai. Mila hua number woh decision chhupa deta."
:::

:::qa
Assumption das guna galat ho toh?
---
Bolo: "Toh usse size kiya design das guna galat hai, isliye main sirf result nahi, formula dikhata hoon. Sensitivity hi baat hai: DAU dugna ho toh QPS aur storage dugne hote hain, aur main bata sakta hoon kaun sa hissa pehle tootega. Estimates decisions ke liye hain, sajawat ke liye nahi."
:::

:::qa
Estimate ko sanity-check kaise karte hain?
---
Bolo: "Main har step par units check karta hoon aur jaane hue anchor se milata hoon — seconds per day 10^5 ke paas, KB 10^3 bytes ke paas. Main yeh bhi poochta hoon ki result maqool hai kya: roz ke 10 million users ke liye paanch saal mein 142 TB bada hai lekin absurd nahi. Absurd results ka matlab aam taur par chhoota hua term hai."
:::

:::qa
Index overhead kahan aata hai?
---
Bolo: "Storage par saaf multiplier ki tarah, kyunki indexes, metadata aur khaali jagah asli bytes hain. Maine example mein 30% liya, 109.5 TB copies ko lagbhag 142 TB banata hua. Percentage ek assumption hai; use poora chhod dena galti hai."
:::

:::qa
Retention jawab ko kaise badalta hai?
---
Bolo: "Storage rakhe dinon ke saath seedha badhta hai, isliye retention storage ke bill wala product decision hai. Mere example mein paanch saal matlab 1,825 din ki writes; ek saal rakhne se 142 TB lagbhag paanchva hissa reh jaayega. Main hamesha poochta hoon data kitne din zinda rehna chahiye."
:::

:::qa
Decimal ya binary units?
---
Bolo: "Estimation ke liye main decimal leta hoon — 1 KB lagbhag 10^3 bytes, 1 GB lagbhag 10^9 — aur bol deta hoon. Disks decimal bikti hain jabki systems aksar binary GiB dikhate hain, saikdon GB par lagbhag 7% ka farq. Estimation ki accuracy par label choice se zyada zaroori hai."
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

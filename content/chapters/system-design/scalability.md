---
title: "Scalability"
slug: scalability
section: system-design
description: "Vertical vs horizontal scaling, stateless nodes, database bottleneck aur Amdahl's law: 400 req/s wale 7 nodes 2,500 req/s sambhaalte hain, N+1 ke saath 8."
tags: ["scalability","vertical","horizontal","stateless"]
code: java
interview:
  prompt: "Peak is 2,500 requests/s and one node serves 400 requests/s. In 90 seconds: how many nodes do you run, what must change in the app, and what caps you next?"
  junior: "Six nodes give about 2,400 and sticky sessions keep users on their node. Add more app nodes whenever traffic grows and capacity will scale linearly."
  senior: "Make nodes stateless by externalising sessions and files, then size with ceiling division: 2,500 / 400 needs 7 nodes for 2,800 requests/s, and N+1 means running 8 so one death still leaves 2,800 instead of 2,400. Capacity is the minimum across tiers, so a saturated shared database caps idle app nodes; cache, pool, replicate reads or shard only after measuring. Speedup is not linear either: with 10% serial work Amdahl caps it near 10x, and 100 workers give about 9.17x."
---

## Why it matters

Ek bada counter, ya kai chhote counter? Ek counter wali dukaan bada counter khareed sakti hai, lekin line phir bhi ek hi aadmi ke peeche khadi rahegi. Zyada counter kholna tabhi kaam karta hai jab koi bhi customer kisi bhi counter par ja sake, matlab customer ki file ek counter par nahi, peeche ki common almari mein rehni chahiye. Server scale karna bhi yahi choice hai, shart bhi yahi hai.

Yeh idea na ho toh aap badi machine khareedte rehte ho, jab tak hardware, keemat ya crash rok na de. Yeh idea ho toh aap machines badhate ho aur ek ke marne par bhi service chalti rehti hai. Interviewer numbers aur shart chahta hai: kitni machines, aur fayda kab hoga. Asli job mein yeh har us service par dikhta hai jo apne pehle server se badi ho jaati hai.

## Definition

Scalability matlab system ki woh capacity jisse woh badhta load resources badhakar sambhaal le, bina latency ya availability giraaye.

Vertical scaling (scale-up) mein ek machine badi hoti hai: zyada CPU, zyada RAM, tez disk. Horizontal scaling (scale-out) mein usi size ki aur machines judti hain, aur load balancer requests unpar baantta hai. Node stateless hota hai jab woh requests ke beech user ka data apni memory mein nahi rakhta, isliye koi bhi node koi bhi request sambhaal sakta hai; shared state peeche database ya cache mein rehta hai.

Chhota example: peak load 2,500 requests per second hai aur ek node 400 sambhaalta hai. Aapko ceil(2500 / 400) = 7 nodes chahiye, kyunki 6 nodes sirf 2,400 dete hain.

### Vertical vs horizontal, ek table

| Row | Vertical (scale-up) | Horizontal (scale-out) |
| --- | --- | --- |
| Kaise kaam karta hai | Ek machine ko zyada CPU, RAM, disk milta hai. | Load balancer ke peeche ek jaise aur machines judte hain. |
| Ceiling | Sabse badi machine jo milti hai; uske baad aap atak jaate ho. | Theory mein fixed ceiling nahi, lekin coordination aur shared database limit bante hain. |
| Failure | Woh ek machine mari, sab band. | Ek node mara, baaki kam capacity par chalte rehte hain. |
| Cost ka shape | Keemat aksar size se tez badhti hai; sabse bade size per unit bahut mehenge padte hain. | Kai chhoti machines, har machine ki keemat; saath mein load balancer aur network ka kharcha. |
| Complexity | Lagbhag kuch nahi: ek program, ek machine. | Asli hai: stateless design, health checks, poori fleet par deploys. |
| Kab use karein | Load ek machine mein aa jaye, ya kaam baantna mushkil ho, jaise ek primary database. | Load ek machine se bada ho jaye, ya ek node ka marna jhelna pade. |

Kaunsa chunein? Jab tak ek machine kaafi hai, vertical se shuru karo; woh simple hai. Horizontal tab jao jab ceiling aaye ya single point of failure na chal sake.

### Statelessness horizontal ki keemat hai

Horizontal scaling tabhi kaam karta hai jab requests ek dusre ki jagah le sakein. Login sessions node A ki memory mein hain toh node B par gayi request logged out lagegi. Ilaaj hai state bahar nikaalna: sessions shared cache ya database mein, ya client ke paas signed token mein. Tab load balancer har request kisi healthy node ko bhej sakta hai, aur node mar ya badal sakta hai bina user data khoye.

Sticky sessions (user ko hamesha usi node par bhejna) ilaaj lagta hai, hai nahi: load uneven hota hai, aur node marne par users ke sessions chale jaate hain. Stickiness ko temporary patch samjho, design nahi.

### Database agla bottleneck banta hai

App tier scale karne se pressure hat-ta nahi, jagah badal leta hai. Har request ek database query chalaye toh 400 req/s wale 10 app nodes 4,000 queries per second de sakte hain, lekin 3,000 qps par rukne wala database poore system ko 3,000 par rok dega. Asli capacity tiers ka minimum hai, app nodes ka total nahi.

Connection count wahi jaal hai: 50 connections ke pool wale 20 nodes 1,000 connections kholne ki koshish karte hain, jo database ki limit se zyada ho sakta hai. Ilaaj, takreeban is order mein: hot reads cache karo, connections samajhdaari se pool karo, read-heavy load ke liye read replicas lagao, aur sabse baad mein shard karo (yeh aap caching, databases-replication aur sharding chapters mein seekhoge).

### Amdahl's law aur coordination ka kharcha

Nodes badhane se speedup kabhi perfect linear nahi milta, kyunki kaam ka ek hissa parallel hota hi nahi: database lock, ek primary writer, request ka serial step. Amdahl's law kehta hai ki kaam ka fraction s serial ho toh N workers par speedup 1 / (s + (1 - s) / N) hota hai, aur infinite workers par bhi ceiling 1 / s rehti hai. 10% serial kaam par 10 workers lagbhag 5.26x dete hain, 100 workers lagbhag 9.17x, aur ceiling 10x hai. Aakhiri nodes bahut kam khareedte hain.

Coordination ka bhi kharcha hai: load balancer ka hop, health checks, retries, aur har node ka usi database se baat karna. Ek point ke baad har node capacity se zyada overhead aur contention jodta hai, aur throughput ruk ya gir sakta hai. Isliye "bas nodes badha do" tabhi sahi hai jab shared hisse saath de rahe hon; interview mein yeh imaandaari se bolo.

### Failure modes aur unke ilaaj

Node peak par mar gaya. 2,500 req/s ke liye exactly 7 nodes hon toh ek ke marne par capacity 2,400 reh jaati hai, isliye 100 req/s queue ya fail hote hain. Ilaaj: N+1 chalao, matlab 8 nodes, taaki ek failure ke baad bhi 2,800 bache; load balancer ke health checks mare node par traffic kuch seconds mein rok dete hain.

State node par atka hua. Sessions ya uploaded files local memory ya disk mein hon toh routing badalne ya node badalne par toot-te hain. Ilaaj: state database, cache ya object storage mein rakho; local disk sirf disposable data ke liye rakho.

Shared database bhar gaya. App nodes khaali baithe hain aur queries database par queue mein hain. Ilaaj: pehle naapo kaunsa tier minimum hai, phir cache, pool, read replicas ya shard, mehnat ke isi order mein.

Autoscaling dheere react karta hai. Naye nodes start/warm hone mein time lete hain, isliye achanak spike purani fleet par padta hai. Ilaaj: headroom rakho, jaldi signal par scale karo, aur har request ko timeout karne ke bajaye extra load shed ya queue karo.

Retry storms. Ek tier dheema ho toh clients retry karte hain, aur jis load ne dheema kiya wahi kai guna ho jaata hai. Ilaaj: bounded retries, backoff aur jitter ke saath (yeh aap retries-and-backoff chapter mein seekhoge).

## Example

### Estimation: fleet ka size

Peak 2,500 req/s hai; ek node 400 req/s deta hai. Nodes chahiye: ceil(2500 / 400) = ceil(6.25) = 7, jisse 2,800 req/s milta hai aur 300 req/s headroom rehta hai. Neeche round karke 6 karne se 2,400 milta hai, jo peak par 100 kam hai. N+1 ke liye 8 chalao: ek node mar sakta hai aur baaki 7 phir bhi 2,800 dete hain.

Is lesson mein ek vertical machine 800 req/s par rukti hai, isliye shortfall 2,500 - 800 = 1,700 req/s rehta hai. Yeh lesson numbers hain, asli machine ka benchmark nahi.

### Code mein capacity aur Amdahl

Pehle guess karo: 10% serial kaam par 100 workers kitna speedup denge: 100x ke paas, ya 10x ke paas?

```java ScalabilityDemo.java run
// Fleet sizing, N+1, database cap, and Amdahl speedup.
public class ScalabilityDemo {
    static int ceilDiv(int n, int p) {
        return (n + p - 1) / p;
    }

    public static void main(String[] args) {
        int peak = 2500;
        int perNode = 400;
        int nodes = ceilDiv(peak, perNode);
        System.out.println("peak " + peak + " req/s, per node " + perNode);
        System.out.println("nodes needed: " + nodes + " -> capacity " + nodes * perNode);
        System.out.println("one node down: " + (nodes - 1) * perNode
                + " (short " + (peak - (nodes - 1) * perNode) + ")");
        System.out.println("N+1 fleet: " + (nodes + 1) + " nodes, one down still " + nodes * perNode);
        int dbCap = 3000;
        System.out.println("10 app nodes offer " + 10 * perNode + ", db cap " + dbCap
                + ", real cap " + Math.min(10 * perNode, dbCap));
        double serial = 0.10;
        for (int n : new int[]{1, 2, 5, 10, 100}) {
            double speedup = 1.0 / (serial + (1 - serial) / n);
            System.out.printf("workers %d -> speedup %.2fx%n", n, speedup);
        }
    }
}
```

**Expected output**

```output
peak 2500 req/s, per node 400
nodes needed: 7 -> capacity 2800
one node down: 2400 (short 100)
N+1 fleet: 8 nodes, one down still 2800
10 app nodes offer 4000, db cap 3000, real cap 3000
workers 1 -> speedup 1.00x
workers 2 -> speedup 1.82x
workers 5 -> speedup 3.57x
workers 10 -> speedup 5.26x
workers 100 -> speedup 9.17x
```

Dusra program dikhata hai ki local sessions horizontal scaling kyun todte hain, aur shared store kya theek karta hai.

```java StatelessDemo.java run
import java.util.HashMap;
import java.util.Map;

// Local session state pins a user to one node; shared state does not.
public class StatelessDemo {
    public static void main(String[] args) {
        Map<String, String> nodeA = new HashMap<>();
        Map<String, String> nodeB = new HashMap<>();
        nodeA.put("session:7", "Abhishek");
        System.out.println("local state, node A sees: " + nodeA.get("session:7"));
        System.out.println("local state, node B sees: " + nodeB.get("session:7"));

        Map<String, String> shared = new HashMap<>();
        shared.put("session:7", "Abhishek");
        System.out.println("shared state, node A sees: " + shared.get("session:7"));
        System.out.println("shared state, node B sees: " + shared.get("session:7"));
    }
}
```

**Expected output**

```output
local state, node A sees: Abhishek
local state, node B sees: null
shared state, node A sees: Abhishek
shared state, node B sees: Abhishek
```

## Dry run

Pehle ceiling division: (2500 + 400 - 1) / 400 = 2899 / 400 = 7 integer division mein, isliye fleet 7 nodes ki hai aur capacity 7 x 400 = 2,800 hai. Ek node marne par 6 x 400 = 2,400 bachta hai, jo peak se 2,500 - 2,400 = 100 kam hai; yahi shortfall wali line batati hai ki N+1 kyun hota hai. 8 nodes par ek failure ke baad 7 chalte nodes aur 2,800 capacity wapas milti hai, peak se upar. Phir database check: 10 app nodes 4,000 req/s dete hain, lekin 4,000 aur database cap 3,000 ka minimum 3,000 hai, isliye database tier badhe bina nodes 8, 9 aur 10 kuch nahi jodte. Aakhir mein Amdahl: N = 10 par speedup 1 / (0.10 + 0.90 / 10) = 1 / 0.19 = 5.26x hai; N = 100 par 1 / (0.10 + 0.009) = 1 / 0.109 = 9.17x, jo 10% serial kaam ki 10x ceiling ke pehle se paas hai.

Session program mein login sirf node A ke map mein hai, isliye node B ka lookup null deta hai: user routing ke hisaab se logged out lagta hai. Session ko ek shared map mein rakhne se dono lookups naam dete hain, aur yahi stateless-node wali shart hai.

## Common mistakes

- Neeche round karna: 2500 / 400 = 6.25 ko 6 nodes kar dena, peak par 100 req/s bina service ke chhod dena.
- App nodes badhana jab sessions ya files ab bhi ek node ki memory ya disk par hon.
- App tier scale karna aur database kabhi check na karna, jo chupchaap poore system ko rok deta hai.
- Linear speedup ka daawa: 10% kaam serial ho toh 100 nodes 100x nahi dete; Amdahl use 10x ke paas rok deta hai.
- Exactly peak ke barabar size rakhna, bina N+1 ke, isliye pehla node failure ya deploy requests gira deta hai.
- Sticky sessions ko stateful nodes ka ilaaj samajhna, state bahar nikaalne ke bajaye.

## Summary

- **Vertical pehle, jab tak fit ho.** Ek badi machine sabse simple hai, lekin uski hardware ceiling hai aur ek crash matlab poora downtime.
- **Horizontal ko stateless nodes chahiye.** State shared database ya cache mein rehta hai, isliye koi bhi node koi bhi request sambhaal sakta hai aur nodes surakshit mar sakte hain.
- **Ceiling division fleet ka size tay karta hai.** 400 per node par 2,500 req/s ko 7 nodes chahiye (2,800 capacity); N+1 matlab 8 chalana.
- **Bottleneck jagah badalta hai.** Asli capacity tiers ka minimum hai; 3,000 qps wala database 400 req/s wale das app nodes ko 3,000 par rok deta hai.
- **Speedup linear nahi hota.** 10% serial kaam par Amdahl speedup ko 10x par rokta hai; 100 workers lagbhag 9.17x dete hain, aur coordination ka kharcha baaki kha jaata hai.

Aage latency-throughput chapter batata hai: ek request kitni tez lagti hai, system per second kitni requests poori karta hai.

## Practice

1. Peak load 5,200 req/s hai aur ek node 650 req/s sambhaalta hai. Kitne nodes chahiye, aur N+1 ke liye kitne?

:::answer
5200 / 650 = 8 exactly, isliye 8 nodes exactly 5,200 dete hain, zero headroom ke saath. N+1 matlab 9 nodes, taaki ek failure ke baad bhi 8 chalte nodes aur 5,200 capacity bache. Exact-fit sizing nazuk hoti hai; asal mein aap peak ke upar headroom bhi rakhoge.
:::

2. Ek request path 5% serial hai. Maximum possible speedup kitna hai, aur 20 workers kitna speedup dete hain?

:::answer
Ceiling 1 / 0.05 = 20x hai, jo sirf infinite workers par milti hai. 20 workers par: 1 / (0.05 + 0.95 / 20) = 1 / (0.05 + 0.0475) = 1 / 0.0975, lagbhag 10.26x. Theoretical ceiling ka aadha 20 workers par hi ja chuka hai.
:::

3. Aap 400 req/s wale 12 app nodes chalate ho. Har request 2 database queries karti hai, aur database 6,000 qps par rukta hai. Asli capacity kitni hai, aur pehle kya theek karoge?

:::answer
App tier 12 x 400 = 4,800 req/s deta hai, jise database se 9,600 qps chahiye. Database 6,000 qps deta hai, isliye woh 6,000 / 2 = 3,000 req/s sambhaalta hai. Asli capacity 3,000 req/s hai; pehle database tier theek karo (reads cache karo, pool, replicas), kyunki aur app nodes kuch nahi jodte.
:::

4. Aapki fleet sticky sessions use karti hai aur ek node par baakiyon se kahin zyada users hain. Isse hone wali do problems batao aur asli ilaaj bhi.

:::answer
Load uneven hai, isliye busy node bhar jaata hai aur baaki khaali rehte hain; aur woh node marne ya deploy hone par uske saare pinned users ek saath sessions kho dete hain. Asli ilaaj session state ko shared cache ya database mein rakhna hai (ya client ke paas token), jisse nodes stateless ho jaayein, routing barabar ho aur koi bhi node kisi bhi user ko sambhaal sake.
:::

## Interview Q&A

:::qa
Vertical ya horizontal scaling: aap kaise chunte ho?
---
Bolo: "Vertical simple hai aur main use tab tak use karta hoon jab tak ek machine sach mein kaafi ho, lekin uski hardware ceiling hai aur ek crash matlab poora downtime. Horizontal mein load balancer ke peeche ek jaise stateless nodes judte hain, isliye capacity machines badhane se badhti hai aur ek node mar sakta hai. Main tab badalta hoon jab load ek machine se bada ho jaye ya availability maange."
:::

:::qa
Horizontal scale karne ke liye nodes stateless kyun hone chahiye?
---
Bolo: "Session ek node ki memory mein ho toh kahin aur gayi request logged out lagti hai, isliye routing atak jaati hai aur uneven ho jaati hai. State shared database ya cache mein ho toh koi bhi node koi bhi request sambhaal sakta hai. Isi se node bina user data khoye mar ya deploy ho sakta hai."
:::

:::qa
Ek node 400 kare toh 2,500 req/s ke liye kitne nodes?
---
Bolo: "Ceiling division: ceil(2500 / 400) = 7 nodes, jisse 2,800 req/s milta hai. Chhah nodes 2,400 dete hain, jo peak par 100 kam hai. N+1 ke liye main 8 chalata hoon, taaki ek node khone par bhi 2,800 bache."
:::

:::qa
Aapne app tier scale kiya aur woh tez nahi hua. Kyun?
---
Bolo: "Bottleneck shared tier par chala gaya, aam taur par database par: asli capacity tiers ka minimum hai. 3,000 qps wale database ke peeche 400 req/s wale das nodes phir bhi 3,000 par rukte hain. Main hot reads cache karunga, connection pools check karunga, read replicas lagaunga, aur shard sabse baad mein karunga."
:::

:::qa
Nodes double karne se throughput double hota hai?
---
Bolo: "Exactly nahi. Kaam ka serial hissa parallel nahi hota, isliye Amdahl's law speedup ko serial fraction ke 1 / s par rok deta hai: 10% serial matlab zyada se zyada 10x. Coordination, load balancing aur database contention aur kha jaate hain. Nodes badhane se pehle main naapta hoon serial hissa kahan hai."
:::

## Problems

Autoscaling, load balancing aur horizontal scaling architecture par yeh official references padho:

1. [AWS EC2 Auto Scaling](https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html)
2. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
3. [AWS ALB Target Health Checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html)
4. [PostgreSQL High Availability and Load Balancing](https://www.postgresql.org/docs/current/high-availability.html)
5. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
6. [Redis Distributed Caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

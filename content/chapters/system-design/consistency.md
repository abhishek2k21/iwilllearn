---
title: "Consistency models"
slug: consistency
section: system-design
description: "Linearizability, sequential, causal aur eventual consistency saaf shabdon mein, tunable quorum R + W > N, read-repair aur anti-entropy."
tags: ["consistency","quorum","stale"]
code: java
interview:
  prompt: "Users sometimes see an older profile after saving, and occasionally go backwards to an even older version. In 90 seconds: what consistency do you promise, and how do quorums enforce it?"
  junior: "I will use eventual consistency with replicas so writes are fast and data syncs soon. Users may see old data briefly, but it should catch up and be fine for profiles."
  senior: "Choose per data: linearizable or quorum reads for saves the user must see, eventual for feeds. With N=5, R=3 and W=3 overlap because 3+3 is greater than 5, tolerating 2 dead replicas each way, at the cost of waiting for the slowest of three answers. Read-repair and anti-entropy converge lagging replicas, and a last-seen version token stops reads going backwards from version 10 to 8. On a minority partition I fail writes rather than silently weakening the quorum."
---

## Why it matters

Branch ke notice boards ek price list dikhate hain, lekin courier unhe alag time par update karta hai; kuch der do branches alag prices dikhati hain. Consistency model us gap ka vaada hai: purani price kaun dekhe, kitni der, kis order mein.

Naam wala vaada na ho toh "aam taur par fresh" gayab edits aur peeche jaate balances bankar leak hota hai. Har jagah sabse mazboot vaada ho toh har read coordination latency deta hai, view counter bhi. Interviewer spectrum aur har kadam ki keemat chahta hai. Asli job mein balances/inventory mazboot sire par, feeds/counters dheele sire par hain.

## Definition

**Consistency model** woh contract hai ki readers kaunsi values, kis order mein dekhein, jab replicas alag time par update hon. Yeh spectrum hai, strong-versus-eventual switch nahi. Mazboot se kamzor tak:

- **Linearizability** ("strong consistency" ka aam matlab): har operation start-finish ke beech ek pal par asar karta lagta hai, real time ka samman hota hai — write read se pehle khatm hua ho toh read use ya naye ko zaroor dekhega. System ek copy jaisa hai.
- **Sequential consistency:** sab ek common order dekhte hain, har process ka program order nibhta hai — lekin real time ka samman nahi. A x=1 likhkar khatm kare aur B phir x padhe, toh B ko purani value mil sakti hai, agar common order B ke read ko A ke write se pehle rakhe. A khud padhe toh x=1 zaroor milega.
- **Causal consistency:** causally jude operations — post padhkar likha comment — har jagah usi order mein dikhte hain: comment dikha toh post pehle dikha hoga. Bina jude ek-saath operations alag order mein dikh sakte hain.
- **Eventual consistency:** writes rukein toh replicas aakhir mein ek value par aate hain. Model koi time bound nahi deta; gap mein read purani value de sakta hai, do readers alag baat kar sakte hain.

Seedhi se alag **session guarantees** hain (read-your-writes, monotonic reads, databases-replication chapter se): ek client ke apne view ke vaade, jo version tokens se kamzor model par saste chadhte hain.

Is chapter ka golden rule: **har data type ke liye vaada naam se batao, phir sirf usi vaade ki keemat do.** "Har jagah strong" aur "har jagah eventual" dono design failures hain; hunar har feature ko spectrum par sahi jagah rakhna hai.

### Spectrum, keemat ke saath

| Row | Linearizable | Sequential | Causal | Eventual |
| --- | --- | --- | --- | --- |
| Vaada | Ek copy jaisa bartav, real time ka samman. | Ek common order, program order nibha, real time nahi. | Cause effect se pehle, har jagah. | Writes rukein toh convergence; koi bound nahi. |
| Stale read mumkin? | Nahi, write khatm hone ke baad nahi. | Haan, doosre process ke khatm hue write ke liye. | Haan, bina jude ek-saath writes ke liye. | Haan, jab tak replicas catch up na karein. |
| Aam keemat | Reads/writes par coordination; partition ke minority side par unavailable. | Ordering coordination, thoda sasta. | Har write ki dependencies track karna. | Sabse sasta, sabse available; conflicts tumhare. |
| Kahan fit hai | Balances, inventory, locks, uniqueness. | Seedha kam hi chuna jaata hai; seedhi define karne ke liye jaano. | Feeds, comments, collaborative editing. | Counters, likes, analytics, DNS jaisa data. |
| Aam galti | Bina audit wale data par keemat dena. | Maan lena yeh stale reads rokta hai; nahi rokta. | App ki bahar banayi dependency bhoolna. | "Eventual" matlab "ek second mein" maan lena; bound nahi hai. |

Kaunsa chunein? Sabse kamzor model jiska toota vaada user pakad ya usse nuksaan na uthaye — phir session guarantees wahan jodo jahan apna view peeche na jaaye.

### Tunable consistency: quorums

Kuch stores har operation ko chunne dete hain ki kitne replicas jawab dein. `N` replicas, `W` se acknowledged write, `R` se jawab mila read — `R + W > N` ho toh dono sets ek replica par overlap karenge hi, aur woh sabse nayi khatm likhai rakhta hai — basharte versions sahi compare hon aur quorum strict ho, "sloppy" nahi (stand-in nodes par likhna dalil tod deta hai). Reader sabse uncha version leta hai.

Knobs trade karte hain. `W = N, R = 1`: reads tez, ek mara replica writes rokta hai. `W = 1, R = N`: writes tez, reads sabki keemat dete hain. `R + W <= N`: dono tez, stale reads wapas. Kuch stores `R`/`W` per query dete hain — ek table strong balance aur eventual counter dono serve kare: tunable consistency. Overlap akela linearizability ka blank cheque nahi: ek-saath writes ko ordering rule chahiye, aur wall-clock last-writer-wins skew par baad wala write gira sakta hai. Ordering machinery alag topic hai (yeh consensus-quorum chapter mein seekhoge).

### Replicas ek kaise hote hain: read-repair aur anti-entropy

Do mechanisms gap band karte hain. **Read-repair:** quorum read ko alag versions milein toh coordinator sabse naya deta hai aur peeche wale replicas par likh deta hai; sirf padha data theek hota hai. **Anti-entropy:** replicas summaries compare karte hain (aksar Merkle-tree hashes; sirf alag ranges move hote hain) aur missing copy karte hain; sab theek hota hai, thanda data bhi, background keemat par. Production dono chalata hai.

### Failure modes aur unke ilaaj

**Stale read.** Read peeche wale replica par gira; purani value, success ke saath — error nahi. Ilaaj: freshness par quorum reads, apne view par session tokens, aur API mein imaandaari ki endpoint kya vaada karta hai.

**Peeche jaana.** User version 10 dekhta hai, phir baad wala read zyada peeche wale replica se version 8 deta hai. Ilaaj: last-seen version token se monotonic reads; token se purane jawab mana karo ya doosri jagah bhejo.

**Lost update.** Do clients ek key alag replicas par ek saath likhte hain; ek rehta hai, doosra girta hai. Ilaaj: version vectors se concurrency pakdo, phir merge karo, dono rakho, ya conflict dikhao — pehle se chuna hua.

**Quorum unavailable.** Partition ki minority side `W` acknowledgements nahi jama kar sakti; writes fail/queue hote hain. Yeh vaade ki keemat hai, bug nahi. Ilaaj: `R`/`W` jaankar chuno kaunsi side serve kare; strong reads bolte hue chupchaap `W = 1` par mat giro.

**Clock-skew last-writer-wins.** Tez clock wala replica purane write ko sabse naya stamp kar deta hai, aur asli sabse naya write haar jaata hai. Ilaaj: ordering ke liye logical versions ya hybrid clocks; wall-clock timestamps ko display data samjho, sach nahi.

## Example

### Estimation: har quorum setting kya jhelti hai

`N = 5` lo. Setting writes ke liye `N - W`, reads ke liye `N - R` mare replicas jhelti hai. `W = 3, R = 3`: overlap (6 > 5), dono ke liye 2 mare. `W = 5, R = 1`: reads 4 mare, writes 0 — ek mara replica writes rokta hai. `W = 2, R = 4`: writes 3, reads 1. `W = 1, R = 1`: dono 4, freshness ka lagbhag koi vaada nahi.

Latency sabse dheeme waited jawab ke peeche chalti hai. Jawab 2, 9, 14 ms hon toh `R = 3` read 14 ms, `R = 2` read 9 ms wait karta hai. Yeh maane numbers hain; cluster ke percentiles inki jagah lete hain.

### Code mein quorum read aur read-repair

Paanch replicas versions [10, 10, 10, 9, 8] rakhe hain: `W = 3` write unmein se teen tak pahuncha. Guess karo: nodes 0, 3, 4 se `R = 3` read kya deta hai, aur node 4 se `R = 1` read kya deta hai?

```java QuorumDemo.java run
// N=5, W=3: an R=3 read overlaps the write set and finds v10.
public class QuorumDemo {
    public static void main(String[] args) {
        int[] versions = {10, 10, 10, 9, 8};
        int[] readNodes = {0, 3, 4};
        int newest = 0;
        for (int node : readNodes) {
            System.out.println("node " + node + " answers v" + versions[node]);
            newest = Math.max(newest, versions[node]);
        }
        System.out.println("R=3 read returns v" + newest);
        for (int node : readNodes) {
            if (versions[node] < newest) {
                System.out.println("read-repair node " + node + ": v" + versions[node] + " -> v" + newest);
            }
        }
        System.out.println("R=1 read from node 4 returns v" + versions[4] + " (stale)");
        System.out.println("R+W>N for R=3,W=3,N=5: " + (3 + 3 > 5));
        System.out.println("R+W>N for R=2,W=2,N=5: " + (2 + 2 > 5));
    }
}
```

**Expected output**

```output
node 0 answers v10
node 3 answers v9
node 4 answers v8
R=3 read returns v10
read-repair node 3: v9 -> v10
read-repair node 4: v8 -> v10
R=1 read from node 4 returns v8 (stale)
R+W>N for R=3,W=3,N=5: true
R+W>N for R=2,W=2,N=5: false
```

Doosra program version token se session guarantees enforce karta hai: replica is client ko sirf us version par ya usse aage serve kar sakta hai jo client pehle likh ya dekh chuka hai.

```java SessionGuaranteeDemo.java run
// Version token: never serve this client a version older than it saw.
public class SessionGuaranteeDemo {
    public static void main(String[] args) {
        int minVersion = 10; // this client just wrote v10
        int[] replicaVersions = {8, 9, 10};
        for (int v : replicaVersions) {
            System.out.println("replica at v" + v + " serves client: " + (v >= minVersion));
        }
        int lastSeen = 10;
        int[] laterReads = {9, 11};
        for (int v : laterReads) {
            boolean ok = v >= lastSeen;
            System.out.println("later read v" + v + " accepted: " + ok);
            if (ok) {
                lastSeen = v;
            }
        }
        System.out.println("client token now v" + lastSeen);
    }
}
```

**Expected output**

```output
replica at v8 serves client: false
replica at v9 serves client: false
replica at v10 serves client: true
later read v9 accepted: false
later read v11 accepted: true
client token now v11
```

## Dry run

Quorum program mein nodes 0, 3, 4, v10, v9, v8 dete hain. Coordinator v10 deta hai — guaranteed, kyunki `R + W = 6 > 5` sets ko node share karata hai. Phir nodes 3, 4 v10 tak read-repair hote hain. Node 4 se `R = 1` read v8 deta hai: stale, success ke saath. `R = 2, W = 2` overlap fail hai (4 > 5 nahi), sets miss kar sakte hain.

Session program mein client `minVersion = 10` rakhta hai. v8/v9 replicas mana karte hain (production mein wait/redirect/retry); v10 wala serve karta hai: bina quorum read-your-writes. Baad ka v9 reject hai kyunki client v10 dekh chuka hai (monotonic reads); v11 accept, token 11.

## Common mistakes

- "Strong versus eventual" aise kehna jaise beech mein kuch hai hi nahi, phir causal ya session guarantees ko rakh na paana.
- `R = 2, W = 2, N = 5` configure karke use strong kehna; 2 + 2 = 4, 5 se bada nahi hai.
- Stale read ko andhe tareeke se retry karne wala error samajhna; woh tumhara chuna contract hai, success deta hua.
- Wall-clock last-writer-wins use karna aur clock skew ke neeche us par bharosa karna.
- Sloppy quorums ya bina order wale ek-saath writes use karte hue sirf quorum overlap se linearizability ka vaada karna.
- Anti-entropy bhoolna, taaki thanda data jo koi nahi padhta woh hamesha ke liye alag rahe.

## Summary

- **Spectrum hai, switch nahi.** Linearizable, sequential, causal, aur eventual usi order mein sakhti se kam vaada karte hain; session guarantees per client upar chadhti hain.
- **Definitions test ho sakti hain.** Sequential consistency phir bhi doosre process ko stale padhne deti hai; eventual bina time bound ke convergence ka vaada karti hai.
- **Quorums use tunable banate hain.** `R + W > N` overlap majboor karta hai; `R` aur `W` ke beech ka bantwara read latency, write latency, aur failure tolerance (`N - R`, `N - W`) ki keemat tay karta hai.
- **Convergence machinery hai.** Read-repair read raaste par hot data theek karta hai; anti-entropy background mein sab theek karta hai.
- **Overlap jaadu nahi hai.** Sloppy quorums, ek saath hue writes, aur skewed clocks har ek naive quorum daave ko todte hain; ordering ko versions ya consensus chahiye.

Agla, acid-base-pacelc chapter in vaadon ko partitions ke dauran availability aur latency ke saath rakhta hai.

## Practice

1. `N = 5` aur `W = 2` ke saath overlap guarantee karne wala sabse chhota `R` kya hai, aur reads phir kitne mare replicas jhelti hain?

:::answer
`R` ko `R + 2 > 5` nibhana hai, isliye sabse chhota `R = 4` hai. Reads phir `N - R = 1` mara replica jhelti hain; writes `N - W = 3` jhelti hain.
:::

2. Ek store `N = 3, W = 3, R = 1` chalata hai. Ek replica mar jaata hai. Kaunse operations chalte rehte hain, aur kaunse ruk jaate hain?

:::answer
Reads chalte rehte hain (`R = 1` ko koi ek zinda replica chahiye, aur writes safal hote waqt overlap nibha tha). Writes ruk jaate hain, kyunki `W = 3` ko teeno replicas chahiye aur sirf do zinda hain.
:::

3. Process A x=1 likhta hai aur write khatm ho jaata hai. Process B phir x padhta hai aur purani value paata hai. Kaunse models iski ijaazat dete hain, aur kaunse mana karte hain?

:::answer
Linearizability mana karti hai, kyunki real time ka samman hota hai. Sequential consistency ijaazat deti hai agar common order B ke read ko A ke write se pehle rakhe. Causal aur eventual bhi ijaazat dete hain, kyunki B ke read ka A ke write se koi causal link nahi hai.
:::

4. Ek comment replica par dikh raha hai lekin woh post nahi jis ka woh jawab hai. Kaunsi guarantee tooti, aur kaunsa mechanism use rokta hai?

:::answer
Causal consistency tooti: comment causally post par nirbhar hai, isliye post pehle dikhna chahiye. Har write ki dependencies (usne jo versions padhe) track karna aur write ko uski dependencies ke baad hi apply karna use rokta hai.
:::

## Interview Q&A

:::qa
Linearizable, sequential, causal, eventual: har ek ko ek line mein define karo.
---
Say: "Linearizable ek copy jaisa bartav karta hai aur real time ka samman karta hai. Sequential ek common order deta hai jo har process ka program order rakhta hai, lekin doosra process phir bhi stale padh sakta hai. Causal cause ko effect se pehle rakhta hai jabki bina jude writes reorder ho sakte hain. Eventual writes rukein toh convergence ka vaada karta hai, bina time bound ke."
:::

:::qa
R + W > N kaise madad karta hai, aur dalil kahan toot-ti hai?
---
Say: "N replicas ke saath W par hua write aur R se hua read ek replica share karne hi padenge jab R plus W, N se bada ho, isliye versions sahi compare hon toh read sabse nayi khatm hui likhai dekhta hai. Yeh sloppy quorums, bina order wale ek-saath writes, aur skew ke neeche wall-clock last-writer-wins se toot-ta hai. Overlap zaroori bookkeeping hai, akela poori linearizability nahi."
:::

:::qa
Read-repair ya anti-entropy?
---
Say: "Dono. Read-repair un peeche wale replicas ko theek karta hai jinse quorum read abhi suna tha, jo hot keys ko tez theek karta hai. Anti-entropy background mein data summaries compare karta hai aur sab theek karta hai, woh thandi keys bhi jinhe koi nahi padhta. Akela read-repair thandi divergence hamesha ke liye chhod deta hai."
:::

:::qa
Eventually consistent store par read-your-writes kaise rakhte ho?
---
Say: "Client jo version likha use token ki tarah rakhta hai, aur replica use tabhi serve karta hai jab woh version apply kar chuka ho, warna read wait karta hai ya kahin aur jaata hai. Wahi token, sabse naye dekhe version tak updated, monotonic reads deta hai. Yeh per-session vaada hai, sabke liye strong reads se kahin sasta."
:::

:::qa
Tumhare design mein kaunsa data strong consistency paata hai, aur kaunsa nahi?
---
Say: "Balances, inventory, aur uniqueness linearizable reads paate hain kyunki stale jawab asli nuksaan karta hai. Feeds, counters, aur likes session guarantees ke saath causal ya eventual paate hain, kyunki thoda lag dikhai nahi deta. Main har data type ke liye vaada naam se batata hoon aur coordination ki keemat sirf wahan deta hoon jahan nuksaan hai."
:::

## Problems

Is course ke peeche ke official docs:

1. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
4. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
5. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
6. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)

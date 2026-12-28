---
title: "CRDTs"
slug: crdts
section: system-design
description: "Conflict-free Replicated Data Types: replicas bina lock ke local likhte hain aur merge pakka ek hi state deta hai — G-Counter, PN-Counter, OR-Set, aur LWW ki hadd."
tags: ["crdt", "merge", "replica"]
code: java
interview:
  prompt: "Two regions must keep counting likes and editing a shared cart during a network partition, with no leader. In 90 seconds: how do CRDTs merge without losing updates, and where do they fail?"
  junior: "Each region can update its own copy and sync later, using last-write-wins by timestamp to resolve conflicts. That keeps writes available and the data will converge after the partition."
  senior: "Use a G-Counter or PN-Counter with one slot per region and merge by taking the max per slot, so likes counted as 4 and 3 merge to 7 with neither lost; five regions cost only about 80 bytes of counter state. For the cart, an OR-Set tags each add so a concurrent add survives a remove that never saw it. The limit is hard invariants: two regions seeing a balance of 100 can each withdraw 80 and merge to -60, so money and seat limits still need coordination, and tombstones need causal-stability cleanup."
---

## Why it matters

Do dukaan-daar samjho, ek hi stock register, aur beech ki phone line band. Har ek sirf apne column mein likhta hai. Line wapas aaye toh har column ka bada number le lete hain — koi entry nahi khoyi, kisi ko intezaar nahi karna pada. Counter CRDT ke liye tasveer sahi hai.

Yeh na ho toh multi-region write par har click par cross-region lock ya consensus chahiye, ya concurrent updates ek-doosre ko overwrite karte hain. Interviewer poochta hai partition mein replicas write kaise lein aur baad mein agree kaise karein. Asli job: offline-first app, collaborative editor, cart, like counter.

## Definition

**CRDT** (Conflict-free Replicated Data Type) ek aisi data structure hai jiske replicas bina coordination ke alag-alag update ho sakte hain, aur baad mein merge hokar pakka ek hi state dete hain. Yeh `cap` chapter ka AP side hai, merge rule aise design kiya gaya ki conflict bane hi na.

Is chapter ka golden rule yaad rakho: **merge commutative, associative, aur idempotent hona chahiye** — `merge(A, B) = merge(B, A)`, grouping se farak na pade, aur `merge(A, A) = A`. Tab ek jaise updates dekhne wale replicas ki state ek hogi, message order aur duplicate jo bhi hon: strong eventual consistency.

Chhota example: replica A likes sirf slot A mein ginta hai, replica B sirf slot B mein. A dikhata hai `[4, 0]`, B dikhata hai `[0, 3]`. Merge har slot ka bada number leta hai: `[4, 3]`, total 7. Koi increment nahi khoya.

### How it works

### G-Counter aur PN-Counter

**G-Counter** (grow-only counter) mein har replica ka ek slot hota hai; replica sirf apna badhata hai, value slots ka sum hai, merge har slot ka maximum leta hai — commutative, associative, idempotent. Seedha scalar dono tarah fail hota hai: max se concurrent increment khota hai, sum se dobara aayi state double-count hoti hai.

**PN-Counter** decrement ke liye do G-Counter rakhta hai: `P` increments ke liye, `N` decrements ke liye, value `= sum(P) - sum(N)`. Slots sirf badhte hain, isliye merge har slot par max hi rehta hai; value phir bhi ghat sakti hai kyunki `N` badhta hai.

Keemat: har replica ka ek slot, state `O(R)`. 5 regions, 8-byte slots par PN-Counter ke raw numbers `2 × 5 × 8 = 80` bytes hain, encoding se pehle. Slots laakhon devices se key karna tabahi hai — slot region ke naam rakho, user ke nahi.

### OR-Set: add-wins banam remove-wins

Set zyada mushkil hai: ek replica `sku-9` add kare, doosra usi time remove kare toh? **OR-Set** (Observed-Remove Set) har add ko unique tag deta hai. Remove sirf *dekhe hue* tags ko tombstone karta hai. Concurrent add ka naya tag remover ne dekha hi nahi, isliye woh merge mein bach jaata hai: item rehta hai. Yeh **add-wins** semantics hai, standard OR-Set behaviour — cart woh item rakhta hai jo kisi ne offline dobara add kiya.

Doosra raasta **remove-wins** hai, jahan concurrent remove concurrent add ko hara deta hai. Dono mein se koi "sahi" nahi hai; yeh alag product faisle hain. Galti yeh hai ki faisla saaf-saaf na liya jaaye. Jo bhi chuno, tombstone jama hote hain taaki purana replica item zinda na kar de: din ke 10,000 cart edits matlab hafte ke lagbhag 70,000 tag. Collect tabhi karo jab har replica ne remove dekh liya ho (causal stability) — andha 7-din TTL unsafe hai agar replica zyada din offline reh sakta hai, kyunki uska purana add item zinda kar dega.

### LWW: lubhaavna shortcut aur uske jaal

**Last-Write-Wins (LWW) register** ek value aur ek timestamp rakhta hai; merge bada timestamp rakhta hai, barabari par replica id se faisla hota hai taaki sab replicas ek hi winner chunein. Yeh sahi CRDT hai, par nuksaan wala. Do concurrent writes mein ek chup-chaap gir jaata hai — scalar mein rakhe counter ke liye yahi khoya hua increment hai (dono replicas 2 padhte hain, dono 3 likhte hain, merged value 4 ki jagah 3).

Usse bura, LWW wall clock par bharosa karta hai. A ki clock 500 ms aage ho toh uske purane write ka timestamp bada hoga aur woh B ke asal naye write ko hara dega. Clock skew "last" ko "jiski clock tez" bana deta hai. LWW wahi theek hai jahan concurrent update khona chalega, jaise display name; counter, cart, balance ke liye nahi.

### State-based banam operation-based

| Sawaal | State-based (CvRDT) | Operation-based (CmRDT) |
| --- | --- | --- |
| Kya travel karta hai | Poori state (ya uska delta) | Har operation, jaise "+1" ya "add sku-9 tag t7" |
| Merge rule | Commutative, associative, idempotent merge | Concurrent operations ko commute karna hoga |
| Delivery chahiye | Koi bhi order, duplicate be-nuksaan | Reliable causal delivery: operation unke baad aaye jin par woh nirbhar hai |
| Common pitfall | State replicas aur tombstones ke saath badhti hai | Transport ko causal order dena hoga; khoya operation matlab khoya update |

State-based chuno jab gossip par maaf karne wala sync chahiye; operation-based jab bandwidth matter kare aur transport causal delivery de. Delta-state sirf badli state bhejta hai, beech mein.

### Failure modes

- **Hard invariant toot jaata hai.** PN-Counter `balance >= 0` enforce nahi kar sakta: do partitioned regions dono 100 dekhte hain, dono 80 ka withdrawal le lete hain, aur merged balance -60 ho jaata hai. Seat oversell bhi wahi shape hai. Hard limit ko coordination chahiye — consensus ya leader (`leader-election` chapter), CRDT nahi.
- **Tombstone growth.** OR-Set ke remove tag hamesha ke liye chhod jaate hain jab tak collect na hon, aur jaldi collect karo toh deleted item zinda ho jaata hai. Causal stability pakki hone ke baad hi collect karo.
- **Replica-id explosion.** Slots device ya user se key hon toh har counter laakhon entries le ghumega. Pehle region ya server replica par aggregate karo.
- **LWW clock skew.** Tez clock har conflict jeet-ti hai, woh bhi jo use haarna chahiye tha. Jahan concurrent write khona dukhta hai, wahan LWW kabhi mat use karo.
- **Partition mein stale reads.** Convergence eventual hai: jab tak replicas state exchange na karein, har ek apna local view dikhata hai. Yeh `cap` chapter wala AP sauda hai, bug nahi — par product ko use jhelna padega.
- **Merge idempotent na ho.** Wahi state dobara milne se value badal jaaye toh duplicate gossip double-count karega. `merge(A, A) = A` ko alag se test karo, jaise neeche wala example karta hai.

## Example

Pehle PN-Counter merge, teen tarah check: seedha, ulta (commutative), purani state se dobara (idempotent). Pehle value ka andaaza lagao.

```java PnCounterMerge.java run
import java.util.Arrays;

public class PnCounterMerge {
    // P = increments per replica, N = decrements per replica.
    static long[] merge(long[] a, long[] b) {
        long[] out = new long[a.length];
        for (int i = 0; i < a.length; i++) {
            out[i] = Math.max(a[i], b[i]); // per-slot max: the whole merge rule
        }
        return out;
    }

    static long value(long[] p, long[] n) {
        long total = 0;
        for (int i = 0; i < p.length; i++) {
            total += p[i] - n[i];
        }
        return total;
    }

    public static void main(String[] args) {
        long[] pA = {4, 0, 2}, nA = {1, 0, 0}; // replica A's view
        long[] pB = {2, 3, 2}, nB = {0, 1, 0}; // replica B's view
        System.out.println("value A=" + value(pA, nA));
        System.out.println("value B=" + value(pB, nB));

        long[] pAB = merge(pA, pB), nAB = merge(nA, nB);
        long[] pBA = merge(pB, pA), nBA = merge(nB, nA);
        System.out.println("merged P=" + Arrays.toString(pAB)
                + " N=" + Arrays.toString(nAB) + " value=" + value(pAB, nAB));
        System.out.println("merge(B,A) same value=" + value(pBA, nBA));

        long[] pAgain = merge(pAB, pA), nAgain = merge(nAB, nA);
        System.out.println("merged again with A, value=" + value(pAgain, nAgain));
    }
}
```

**Expected output**

```output
value A=5
value B=6
merged P=[4, 3, 2] N=[1, 1, 0] value=7
merge(B,A) same value=7
merged again with A, value=7
```

Line by line: `merge` har slot par `Math.max` hai, aur kuch nahi. `value` `P` ka sum minus `N` ka sum hai. Dono order mein merge 7 deta hai (commutative), aur result ko A ki purani state se dobara merge karne par bhi 7 rehta hai (idempotent) — duplicate gossip double-count nahi kar sakta. (Yahan output haath se trace kiye gaye hain; har number upar wale arrays se banta hai.)

Doosra, OR-Set jahan remove aur concurrent re-add takraate hain. Andaaza lagao `sku-9` bachega ya nahi.

```java OrSetMerge.java run
import java.util.TreeMap;
import java.util.TreeSet;

public class OrSetMerge {
    // adds: element -> tags of its adds; tombstones: tags a remove has killed.
    TreeMap<String, TreeSet<String>> adds = new TreeMap<>();
    TreeSet<String> tombstones = new TreeSet<>();

    void add(String element, String tag) {
        adds.computeIfAbsent(element, k -> new TreeSet<>()).add(tag);
    }

    void remove(String element) {
        // A remove kills only the tags this replica has observed.
        tombstones.addAll(adds.getOrDefault(element, new TreeSet<>()));
    }

    boolean contains(String element) {
        for (String tag : adds.getOrDefault(element, new TreeSet<>())) {
            if (!tombstones.contains(tag)) return true; // one live tag is enough
        }
        return false;
    }

    static OrSetMerge merge(OrSetMerge a, OrSetMerge b) {
        OrSetMerge out = new OrSetMerge();
        for (OrSetMerge s : new OrSetMerge[]{a, b}) {
            s.adds.forEach((e, tags) -> tags.forEach(t -> out.add(e, t)));
            out.tombstones.addAll(s.tombstones);
        }
        return out;
    }

    public static void main(String[] args) {
        OrSetMerge phone = new OrSetMerge();
        phone.add("sku-9", "tag-1");

        OrSetMerge laptop = merge(phone, new OrSetMerge()); // laptop syncs, sees tag-1
        laptop.remove("sku-9");                              // kills tag-1 only
        phone.add("sku-9", "tag-2");                        // concurrent re-add, offline

        OrSetMerge merged = merge(phone, laptop);
        System.out.println("after merge, sku-9 present=" + merged.contains("sku-9"));

        merged.remove("sku-9"); // now the remover has observed tag-2 as well
        System.out.println("after observed remove, sku-9 present=" + merged.contains("sku-9"));
    }
}
```

**Expected output**

```output
after merge, sku-9 present=true
after observed remove, sku-9 present=false
```

## Dry run

`PnCounterMerge` mein A ko increments `[4, 0, 2]` aur decrements `[1, 0, 0]` dikhte hain, value `6 - 1 = 5`. B ko `[2, 3, 2]` aur `[0, 1, 0]` dikhte hain, value `7 - 1 = 6`. Merge har slot ka max leta hai: `P = [4, 3, 2]`, `N = [1, 1, 0]`, value `9 - 2 = 7`. Kisi replica ki local value 7 nahi thi; merge ne woh increments wapas la diye jo har ek se choot gaye the. Ulta merge aur dobara merge dono 7 par rehte hain, yahi golden rule ka kaam hai.

`OrSetMerge` mein laptop ka remove sirf dekha hua `tag-1` tombstone karta hai. Phone ke concurrent add ka `tag-2` koi tombstone nahi dhakta, isliye merge ke baad `sku-9` present hai — add-wins. Remove `tag-2` dekhne ke *baad* ho toh dono tag tombstone aur item gaya. Wahi operations, observation ka alag order, alag natija.

## Common mistakes

- **Jahan hard invariant hai wahan CRDT use karna.** Balance aur seat inventory ko coordination chahiye; merged -60 balance convergent hai aur galat bhi.
- **Scalar LWW ko counter kehna.** Concurrent increments ek-doosre ko overwrite karte hain, aur clock skew winner chunta hai. PN-Counter use karo.
- **Add-wins ya remove-wins na chunna.** OR-Set ka default add-wins hai; product ko remove-wins chahiye toh saaf kaho aur usi hisaab se design karo.
- **Tombstone timer par garbage-collect karna.** TTL se zyada offline raha replica deleted item zinda kar dega. Umar par nahi, causal stability par collect karo.
- **Slots user ya device se key karna.** State laakhon slots ki ho jaati hai. Region ya server replica par aggregate karo.
- **Convergence ko fresh reads samajhna.** Sync tak replicas disagree karte hain; UI ko local view jhelna padega.

## Summary

- CRDT replicas ko bina lock ke local likhne deta hai aur baad mein merge karta hai; merge commutative, associative, aur idempotent hona chahiye, taaki order aur duplicate se farak na pade.
- G-Counter har replica ka ek slot max se merge karta hai; PN-Counter decrements ke liye doosra G-Counter jodta hai, value `sum(P) - sum(N)`, keemat `O(R)` metadata.
- OR-Set har add ko tag deta hai aur sirf dekhe hue tags tombstone karta hai, isliye concurrent add remove se bach jaata hai — add-wins, jab tak jaan-boojh kar remove-wins design na karo.
- LWW seedha hai par nuksaan wala: concurrent writes mein ek gir jaata hai, aur clock skew winner tay karta hai; use wahi rakho jahan nuksaan chalega.
- CRDT hard invariant jaise `balance >= 0` enforce nahi kar sakta; unhe consensus ya leader chahiye, jabki cart, counter, aur collaborative editing CRDT par achhe baithte hain.

Agla `interview-framework` section ko jod kar poora design jawab structure karna batata hai.

## Practice

1. Replica `us` ke paas G-Counter slots `P = {us: 6, eu: 2, ap: 0}` hain aur replica `eu` ke paas `P = {us: 4, eu: 5, ap: 3}`. Merged state aur value kya hai?

:::answer
Har slot ka max: `P = {us: max(6,4)=6, eu: max(2,5)=5, ap: max(0,3)=3}`. Value `6 + 5 + 3 = 14` hai. Ulte order mein merge karne se bhi wahi slots milte hain, kyunki max ko order se farak nahi padta.
:::

2. Cart OR-Set mein `sku-4` dono replicas par tag `t1` ke saath add hai. Replica X `sku-4` remove karta hai. Usi time offline replica Y `sku-4` ko tag `t2` ke saath dobara add karta hai aur `sku-7` ko tag `t3` ke saath bhi add karta hai. Merge ke baad kaun se items present hain, aur kyun?

:::answer
Dono present hain. X ka remove sirf `t1` ko tombstone karta hai, woh tag jo usne dekha tha; Y ka concurrent add `t2` bach jaata hai, isliye `sku-4` rehta hai — add-wins. `sku-7` kabhi remove hi nahi hua, isliye woh bhi present hai.
:::

3. Node A ki clock node B se 2 second aage hai. A real time 99 par `name = "Asha"` likhta hai, aur B real time 100 par, ek second baad, `name = "Bina"` likhta hai. LWW mein kaun si value bachegi, aur galat kya hua?

:::answer
A ke write ka timestamp `99 + 2 = 101` hai, B ka 100, isliye LWW `"Asha"` rakhta hai chahe B ne real time mein baad mein likha tha. Tez clock jeeti, last writer nahi. Isiliye jahan winner matter karta hai, wahan LWW ko bounded clock skew chahiye, ya doosra design.
:::

4. Ticket site par 1 seat bachi hai, 2 regions mein seats-sold ke PN-Counter ke roop mein replicated. Partition ke time dono regions seat bech dete hain. Merged counter kya kehta hai, aur design kya hona chahiye tha?

:::answer
Har region apna slot badhata hai, isliye merged counter kehta hai 1 seat ke liye 2 seats biki — convergent, par oversold. "Capacity se zyada kabhi mat becho" jaisi hard limit ko coordination chahiye: sale ke liye leader ya consensus, ya pehle se baante gaye per-region quota jinka sum capacity ho.
:::

## Interview Q&A

:::qa
Koi data type CRDT kab kehlata hai?
---
Say: "Replicas use bina coordination ke alag-alag update kar sakte hain, aur merge commutative, associative, aur idempotent hota hai, isliye jin replicas ne ek jaise updates dekhe hain woh message order ya duplicate ki parwah kiye bina ek hi state par pahunchte hain. Yahi property strong eventual consistency hai. Design ka kaam aisi state aur merge rule chunna hai jo ise nibhayein, jaise per-replica slots ko max se merge karna."
:::

:::qa
G-Counter aur PN-Counter kaise kaam karte hain, aur unki keemat kya hai?
---
Say: "Har replica sirf apna slot badhata hai, merge har slot ka maximum leta hai, aur value slots ka sum hai, isliye concurrent increments kabhi nahi khote aur duplicate state kabhi double-count nahi karti. PN-Counter do aise counter use karta hai, ek increments ke liye aur ek decrements ke liye. Keemat har replica ka ek slot hai, isliye main slots ko user ya device se nahi, region se key karta hoon."
:::

:::qa
OR-Set concurrent add aur remove ko kaise suljhata hai?
---
Say: "Har add ke saath ek unique tag aata hai, aur remove sirf un tags ko tombstone karta hai jo remover ne dekhe the. Concurrent add ke paas naya tag hota hai, isliye woh merge mein bach jaata hai — yahi add-wins semantics hai, jo shopping cart ko suit karti hai. Product ko remove jeetna chahiye toh woh jaan-boojh kar liya gaya design faisla hai, aur dono haal mein sab replicas ke remove dekh lene ke baad tombstones ki garbage collection chahiye."
:::

:::qa
Last-Write-Wins mein galat kya hai?
---
Say: "LWW ek value aur ek timestamp rakhta hai, isliye do concurrent writes mein ek chup-chaap gir jaata hai — counter ke liye woh khoya hua increment hai. Yeh wall clock par bhi bharosa karta hai, isliye jis node ki clock aage hai woh woh conflict bhi jeet jaata hai jo use haarna chahiye tha. Main ise sirf wahan use karta hoon jahan concurrent update khona chalega, jaise display name."
:::

:::qa
CRDT kahan fit nahi hota?
---
Say: "Yeh hard global invariant enforce nahi kar sakta, kyunki partitioned replicas har ek apne local view par amal karte hain — do regions dono aakhri 100 rupaye kharch karke negative balance par merge ho sakte hain. Balance aur seat inventory ko consensus ya leader chahiye. Cart, counter, presence, aur collaborative editing woh jagah hain jahan CRDT chamakta hai."
:::

## Problems

Official docs, aur CRDT define karne wala paper:

1. [DynamoDB global tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [Redis active-active](https://redis.io/docs/latest/operate/rs/databases/active-active/)
4. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
5. [Redis cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
6. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
7. [Shapiro et al.: Conflict-free Replicated Data Types (SSS 2011)](https://doi.org/10.1007/978-3-642-24550-3_29)
8. [CRDTs: Shapiro et al. 2011, annotated](https://semicolony.dev/papers/crdts)

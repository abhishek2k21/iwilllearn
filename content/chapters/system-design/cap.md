---
title: "CAP"
slug: cap
section: system-design
description: "CAP partition ke time consistency aur availability ke beech ka choice hai, pick-two-always nahi: CP ka refuse, AP ka divergence, per-operation choice aur healing."
tags: ["cap", "partition", "availability"]
code: java
interview:
  prompt: "A network partition splits your payment service from its database replica. In 90 seconds: what does CAP actually force you to choose, and would your answer differ for the shopping cart?"
  junior: "CAP says pick any two of consistency, availability and partition tolerance. For payments we pick consistency, and for cart we can pick availability because cart data is less important."
  senior: "Partition tolerance is not optional when the network fails; the real choice is per operation during a partition. Payments must refuse or queue rather than double-charge, so consistency wins; the cart can accept writes and merge later, because a stale cart is recoverable and a lost sale is not."
---

## Why it matters

Do counters ek stock register ki copies rakhte hain, aur beech ki phone line kat jaati hai. Ya ek counter bechna band kare taaki register ek sach rahe, ya dono bechte rahein aur registers alag baat karein. Line kati hone par yahi majboori wala choice CAP hai. Yeh na samjho toh outage mein "hamesha jawab" aur "kabhi purana data nahi" dono ka vaada kar doge, jo koi distributed store nahi de sakta. Asli job mein: zones baat na karein toh payment refuse hoga ya cart accept, yahi decide karna hai.

## Definition

CAP kehta hai: jab network partition ek distributed store ko baant de, toh us time par aapko consistency aur availability mein se ek chunna padega. Dono ki guarantee ek saath nahi mil sakti.

Partition ka matlab hai nodes ke groups ke beech messages drop ho rahe hain, ya itne late ho rahe hain ki groups aapas mein coordinate nahi kar pa rahe. CAP mein consistency ka matlab hai linearizability: read ko sabse latest completed write dikhe, jaise ek hi copy ho. CAP mein availability ka matlab hai har non-failing node har request ko non-error response de; yeh 99.99% uptime wala number nahi hai, aur CAP yeh bhi nahi kehta ki response kitni jaldi aayega.

Chhota example: paanch nodes 3 aur 2 mein bat jaate hain. Do nodes wali side ya toh writes refuse kar degi (CP: consistency bachi, wahan availability gayi), ya writes accept karke teen nodes wali side se alag ho jaayegi (AP: availability bachi, consistency kuch der ke liye gayi).

### "Koi se do chun lo" galat picture hai

"C, A, P mein se do chun lo" wala slogan gumraah karta hai, kyunki distributed system mein partition tolerance koi aisi cheez nahi hai jise aap mana kar sako. Network packets drop karta hai, switch fail hota hai, aur lamba pause bhi kati line jaisa hi dikhta hai, isliye partition hoga hi; asal choice sirf yeh hai ki us time aap karoge kya. Jise log CA system kehte hain, woh asal mein ek single node hota hai, ya aisa design jo maan kar chalta hai ki partition kabhi hoga hi nahi aur hone par uska behaviour defined hi nahi hai.

Jab partition nahi hai, CAP kuch force nahi karta: healthy system consistent bhi ho sakta hai aur available bhi, bas copies ko saath rakhne mein latency lag sakti hai. Healthy time wala woh trade-off PACELC hai, jo aap acid-base-pacelc chapter mein seekhoge. CAP durability, latency ya throughput par bhi kuch nahi kehta, isliye akele CAP se poora design decide nahi hota.

Yeh choice per operation hoti hai, poore product par laga tattoo nahi hai. Ek hi system minority side par payment write refuse kar sakta hai (us operation ke liye CP) aur wahin cart mein item add accept kar sakta hai (us operation ke liye AP). Tunable-consistency stores bilkul yahi per-request choice dete hain. Isliye "yeh database AP hai" tab tak mat bolo jab tak yeh na pooch lo: kis operation ke liye, kin settings par, aur kis failure ke time?

### CP versus AP, ek table

| Row | Partition mein CP | Partition mein AP |
| --- | --- | --- |
| Minority side | Writes refuse karti hai, aur woh reads bhi jo linearizable honi chahiye; saaf error milta hai, jaise `503` | Reads aur writes locally accept karti rehti hai |
| Majority side | Latest data ke saath serve karti rehti hai | Serve karti rehti hai, par uska data bhi diverge ho sakta hai |
| User ko kya dikhta hai | Kuch users ko error milta hai; kisi ko chupchaap galat jawab nahi milta | Har user ko jawab milta hai; kuch jawab purane hote hain ya baad mein merge hote hain |
| Data ka risk | Reconcile karne ke liye divergent writes bante hi nahi | Ek hi key par concurrent writes takra sakte hain |
| Heal hone ke baad ka kaam | Minority catch up karti hai; refuse hue clients retry karte hain | Copies ek merge rule se reconcile hoti hain, jo pehle se define karna padta hai |
| Kis ke liye sahi | Balances, inventory locks, unique-name claims | Carts, counters, feeds, saaf merge hone wala session data |
| Aam galti | Woh reads bhi refuse kar dena jo purani chal sakti thi, isliye outage zaroorat se bada ho jaata hai | Bina conflict rule ke writes accept karna, isliye healing par data kho jaata hai |

Kaunsi chunni chahiye? Har operation ke liye poochho ki galat jawab ki keemat kya hai: agar paisa do baar kat sakta hai toh refuse karo (CP); agar baad mein merge ho sakta hai toh accept karo (AP).

CP ka ek aam mechanism majority quorum hai: sirf woh side commit kar sakti hai jiske paas aadhe se zyada nodes hon, isliye ek se zyada side commit kar hi nahi sakti. Quorum ki math aap consensus-quorum chapter mein seekhoge; yahan bas itna yaad rakho ki minority ka refuse karna jaanboojh kar hota hai, woh crash nahi hai.

### Failure modes aur unke ilaaj

Split-brain mein dono sides khud ko in-charge maan leti hain aur takraane wali writes accept kar leti hain. Ilaaj: majority quorum aur fencing, taaki minority commit hi na kar paaye, bhale woh khud ko leader samjhe (consensus-quorum chapter).

False partition mein ek slow ya paused node ko kata hua ghoshit kar diya jaata hai, jabki woh zinda hota hai. Ek side se dekho toh crashed, slow aur partitioned teeno ek jaise dikhte hain. Ilaaj: timeouts dhyaan se rakho, aur "mare hue" node ki purani authority ko bina fresh check ke dobara likhne mat do.

Heal hone par conflict AP ka bill hai: dono sides ne ek hi key badal di. Wall clock se last-write-wins chuna toh clock skew ke karan asal baad wali write chupchaap kho sakti hai. Ilaaj: har data type ke liye pehle se merge rule rakho, jaise cart ke liye set union, counter ke liye deltas jodna, ya application-level merge ke liye version tracking (CRDTs aap crdts chapter mein seekhoge).

CP ke refusals ke baad retry storm aata hai: line heal hote hi har refuse hua client ek saath retry karta hai. Ilaaj: delay hint ke saath retryable error do, aur backoff aur jitter ke saath retry karo (yeh aap retries-and-backoff chapter mein seekhoge).

Stale minority reads tab hote hain jab CP write path ke saath reads laparwahi se rakhi jaayein: minority writes refuse karti hai par purana data fresh bolkar de deti hai. Ilaaj: aisi reads ko possibly stale bolkar label karo, ya minority par linearizable reads bhi refuse karo.

## Example

### Estimation: 15 second ke split ki keemat

Maan lo 5 nodes 3 aur 2 mein bante hain, minority ko 15 second tak 400 writes per second milti hain. AP mein yeh 400 × 15 = 6,000 locally accept writes hain jo majority ne nahi dekhi; heal par sab reconcile hongi. CP mein wahi 6,000 retryable error se refuse hongi, ek bhi diverge nahi. Minority aam taur par 1,000 mein se 400 writes sambhale toh CP split mein 40% write traffic refuse karta hai: consistency ki imaandaar keemat.

Iske ulta, healthy time ke numbers assumptions hain, CAP nahi: agar aapke setup mein synchronous quorum acknowledgement 12 ms leta hai aur local acknowledgement 2 ms, toh woh 10 ms ka farq latency-versus-consistency choice hai, partition choice nahi.

:::diagram
title: Partition mein ek choice
caption: Partition ke dauran dono sides serve karne se copies diverge hoti hain. Minority ko refuse karne se jawab dene wali copies barabar rehti hain.
lane: Partition 3 vs 2 | AP: dono sides accept | Copies diverge, baad mein merge
lane: Partition 3 vs 2 | CP: minority refuse | Ek sach copy, wahan errors
:::

### Code mein partition

Yeh program ek balance model karta hai, jo dono sides par 100 se shuru hota hai, split 3 versus 2 hai aur quorum 3 hai. Side A 20 kharch karti hai; side B 30 kharch karne ki koshish karti hai. Pehle guess karo: heal hone ke baad har policy kis balance par khatm hogi?

```java CapPartitionDemo.java run
// One partition, two policies: CP refuses the minority, AP diverges.
public class CapPartitionDemo {
    static void cp() {
        int quorum = 3, sideA = 3, sideB = 2;
        int balanceA = 100, balanceB = 100;
        if (sideB >= quorum) {
            balanceB -= 30;
        } else {
            System.out.println("CP: B write -30 rejected 503");
        }
        if (sideA >= quorum) {
            balanceA -= 20;
            System.out.println("CP: A write -20 accepted, balance=" + balanceA);
        }
        balanceB = balanceA; // after healing, B catches up
        System.out.println("CP: after heal A=" + balanceA + " B=" + balanceB);
    }

    static void ap() {
        int balanceA = 100, balanceB = 100;
        balanceA -= 20;
        balanceB -= 30;
        System.out.println("AP: A accepted -20, balance=" + balanceA);
        System.out.println("AP: B accepted -30, balance=" + balanceB);
        System.out.println("AP: heal conflict A=" + balanceA + " B=" + balanceB
                + ", picking either loses one debit");
    }

    public static void main(String[] args) {
        cp();
        ap();
    }
}
```

**Expected output**

```output
CP: B write -30 rejected 503
CP: A write -20 accepted, balance=80
CP: after heal A=80 B=80
AP: A accepted -20, balance=80
AP: B accepted -30, balance=70
AP: heal conflict A=80 B=70, picking either loses one debit
```

Doosra program ek hi system mein minority side par per-operation choice dikhata hai: payment refuse hota hai, jabki cart aur counter accept hokar saaf merge ho jaate hain.

```java OperationChoiceDemo.java run
// Same partition, different operations: payment is CP, cart is AP.
public class OperationChoiceDemo {
    public static void main(String[] args) {
        int reachable = 2, quorum = 3;
        if (reachable >= quorum) {
            System.out.println("payment: accepted");
        } else {
            System.out.println("payment: rejected 503, retry later");
        }
        System.out.println("cart: accepted locally, merge by union");
        int viewsA = 5, viewsB = 3;
        System.out.println("counter: merged views=" + (viewsA + viewsB));
    }
}
```

**Expected output**

```output
payment: rejected 503, retry later
cart: accepted locally, merge by union
counter: merged views=8
```

## Dry run

`cp()` mein side B ke paas 2 nodes hain, quorum 3 se kam, isliye uska 30 ka debit refuse ho jaata hai aur `balanceB` 100 hi rehta hai. Side A ke paas 3 nodes hain, quorum poora hota hai, aur uska 20 ka debit lag jaata hai, isliye `balanceA` 80 ho jaata hai. Heal hone ke baad B, A ki value copy kar leta hai, isliye dono 80 print karte hain aur koi debit do baar kata hi nahi. `ap()` mein dono debits locally lag jaate hain: A 80 print karta hai aur B 70. Agar dono debits asal the toh inmein se koi bhi sach nahi hai (sach 50 hota), isliye healing ko ek rule se merge karna padega, aur badi ya baad wali value chun lene se ek debit chupchaap kho jaayega. Doosre program mein `reachable` 2 hai, `quorum` 3 se kam, isliye sirf payment refuse hota hai; cart accept hota hai, aur counter 5 aur 3 jodkar 8 merge ho jaata hai.

## Common mistakes

- "Koi se do chun lo" bolna: distributed system mein partition tolerance optional nahi hai; choice partition ke dauran consistency versus availability ki hai.
- CAP ko healthy network par lagana, jahan consistency aur availability dono mumkin hain aur asal trade-off latency ka hai.
- Availability ko uptime percentage samajhna, jabki uska matlab hai har non-failing node har request ka jawab de.
- Poore product ko CP ya AP label karna, jabki choice per operation aur per setting hoti hai.
- Bina conflict rule ke AP chunna, phir healing ke time writes kho dena.
- Minority par sab kuch refuse kar dena, woh reads bhi jo purani chal sakti thi, isliye outage theorem ki zaroorat se bada ho jaata hai.

## Summary

- **Partition-time choice.** CAP consistency versus availability tabhi force karta hai jab messages paar nahi ja sakte; yeh pick-two-always nahi hai.
- **P optional nahi hai.** Kisi bhi distributed system mein partition hota hai, isliye CA ka daawa matlab ek node ya bina soche ki gayi assumption.
- **CP refuse karta hai, AP diverge karta hai.** Minority ya toh error deti hai, ya woh writes accept karti hai jinhe baad mein reconcile karna padega.
- **Per operation.** Ek hi system ek hi partition mein payments ke liye CP aur carts ke liye AP ho sakta hai.
- **Healing design ka hissa hai.** Merge rules, retry behaviour aur catch-up split se pehle decide hone chahiye, split ke dauran nahi.

Agla chapter, consistency, strong aur eventual ke beech ke levels ke naam deta hai, aur batata hai ki har level par readers kya dekh sakte hain.

## Practice

1. Ek 7-node CP cluster 4 versus 3 mein bat jaata hai. Kaunsi side writes accept karegi, aur quorum kitna hai?

:::answer
Quorum floor(7/2) + 1 = 4 hai, isliye 4 nodes wali side writes accept karegi. Teen nodes wali minority refuse karegi, kyunki dono sides 7 ki majority ek saath rakh hi nahi sakti.
:::

2. Ek AP minority side partition ke dauran 20 second tak har second 300 writes accept karti hai. Heal hone ke baad kitni writes reconcile karni padengi, aur CP unmein se kitni refuse karta?

:::answer
300 × 20 = 6,000 writes locally accept hui hain aur unhe reconcile karna padega. CP hota toh wahi 6,000 writes retryable error ke saath refuse ho jaati aur ek bhi diverge nahi hoti.
:::

3. Ek teammate kehta hai: "Hamara teen-node store CA hai, kyunki humne consistency aur availability chuni hai." Galti kya hai?

:::answer
Teen nodes ke saath partition unhe baant sakta hai, isliye partition tolerance ko mana nahi kiya ja sakta. Us split ke dauran store ko ya toh ek side par refuse karna padega (CP behaviour) ya diverge hona padega (AP behaviour). CA sirf ek single node ko describe karega, ya is assumption ko ki partition kabhi hoga hi nahi.
:::

4. Partition ke dauran minority side payment writes refuse karti hai, par profile reads de deti hai jo ek minute purani ho sakti hain. Yeh system CP hai ya AP?

:::answer
Dono hai, per operation: payment write ke liye CP, profile read ke liye AP. Label ka matlab tabhi banta hai jab woh ek operation, uski settings aur soche ja rahe failure ke saath juda ho.
:::

## Interview Q&A

:::qa
CAP asal mein aapse kya chunne ko kehta hai?
---
Bolo: "CAP partition-time choice hai, pick-two-always nahi. Jab groups ke beech messages paar nahi ja sakte, mujhe consistency chunni padegi, matlab minority par refuse, ya availability, matlab accept karke diverge hona. Partition na ho toh dono mumkin hain aur trade-off latency ka ho jaata hai."
:::

:::qa
Kya distributed system CA ho sakta hai?
---
Bolo: "Imaandaari se nahi, kyunki partition network ki sachhai hai, koi feature nahi jise main mana kar doon. CA ka daawa aam taur par ek single node hota hai, ya aisa design jo maanta hai ki split kabhi hoga hi nahi. Main poochhunga ki split phir bhi ho jaaye toh woh karega kya."
:::

:::qa
CAP mein consistency aur availability ka matlab kya hai?
---
Bolo: "Consistency ka matlab hai linearizability: read ko sabse latest completed write dikhe, jaise ek hi copy ho. Availability ka matlab hai har non-failing node ko har request ka non-error response mile, 99.99% uptime wala number nahi. CAP yeh nahi kehta ki woh response kitni jaldi aayega."
:::

:::qa
Kya koi database CP hai ya AP?
---
Bolo: "Woh label bahut mota hai, kyunki choice per operation aur per setting hoti hai. Wahi system minority side par payment write refuse kar sakta hai aur wahin cart update accept kar sakta hai. Koi bhi label use karne se pehle main operation, settings aur failure ka naam loonga."
:::

:::qa
AP systems partition ke baad heal kaise hote hain?
---
Bolo: "Woh har data type ke liye pehle se chune gaye merge rule se reconcile hote hain, jaise carts ke liye union ya counter deltas ko jodna. Wall clock se last-write-wins risky hai kyunki clock skew asal baad wali write ko gira sakta hai. Rule hi na ho toh healing wahi jagah hai jahan data khota hai."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [DynamoDB global tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
4. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
5. [Redis cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
6. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)

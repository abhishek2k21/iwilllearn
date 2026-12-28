---
title: "ACID, BASE, and PACELC"
slug: acid-base-pacelc
section: system-design
description: "Ek database ke andar ACID, replicas ke beech BASE, aur PACELC ki else branch: partition na ho tab bhi latency versus consistency."
tags: ["acid", "base", "pacelc"]
code: java
interview:
  prompt: "A wallet transfer must never create or lose money, but profile likes can lag across regions. In 90 seconds: where do you demand ACID, where is BASE enough, and what does PACELC add when there is no partition?"
  junior: "I will use ACID everywhere so data is always correct, and if we add replicas they will sync eventually. Consistency is safer, so latency should still be acceptable."
  senior: "Keep the transfer in one ACID transaction so debit and credit commit or roll back together; likes can be BASE, converging across replicas. PACELC's else branch is the real choice: with a 2 ms local commit and 8 ms replica round trip, waiting costs about 10 ms, five times slower, so I pay it only where a stale or lost ack breaks money, and use synchronous replication there so a crash cannot erase an acknowledged write."
---

## Why it matters

Ek ledger book vaada kar sakti hai ki transfer poora hoga ya hoga hi nahi, kyunki dono lines ek haath likhta hai. Teen branches ke notice board ki copies yeh vaada saste mein nahi kar sakti: saari copies update karke jawab dena slow hai, local copy se kal ka notice dikh sakta hai. ACID pehle vaade ka naam hai, BASE dheele stance ka, PACELC shaant dinon wali choice ka bhi. Inhe milana interview trap hai. Asli job mein: ek database mein money transfer, replica se profile read.

## Definition

ACID ek database ke andar ek transaction ki guarantees ka set hai. BASE replicated data ke liye ek design stance hai: available raho, copies ko kuch der alag rehne do, aur baad mein converge kar lo. PACELC, CAP ko aage badhata hai: Partition ho toh Availability ya Consistency chuno; Else, partition na ho toh Latency ya Consistency chuno.

Chhota example: ek transfer ek account se debit aur doosre mein credit karta hai, ek hi database ke andar; ACID dono lines ko saath lagata hai ya ek ko bhi nahi. Wahi balance replica par copy ho toh woh PACELC ka sawaal hai: jawab dene se pehle replica ka wait karo, ya abhi jawab do aur replica ko peeche se catch up karne do?

### ACID, akshar dar akshar

Atomicity: saare steps lagenge ya ek bhi nahi; beech mein crash par aadha transfer nahi bachega. ACID consistency: transaction database ko ek valid state se doosri mein le jaata hai, ghoshit rules maante hue; database wahi rules enforce karta hai jo declare kiye, soche hue nahi. Isolation: concurrent transactions aadha kaam nahi dekhte, level ke vaade tak (neeche). Durability: "committed" ke baad result crash ke baad bhi bachta hai, basharte storage aur log use persist karein.

Scope yaad rakho: ek transaction, ek database. Do ACID databases milkar ACID system nahi bante, kyunki koi lock ya log dono par faila nahi hai. Paar coordinate karna alag problem hai (two-phase-and-saga chapter).

Isolation levels, har ek ek line mein: Read Committed dirty reads rokta hai, par row dobara padhne par nayi value mil sakti hai. Repeatable Read aapki padhi rows ko transaction ke dauran stable rakhta hai, aur phantom rows ka behaviour database par nirbhar karta hai. Serializable sabse mazboot hai: result transactions ke kisi ek-ke-baad-ek order jaisa hota hai, aur takraane wale transactions abort hokar retry ho sakte hain. Mazboot muft nahi milta; uski keemat wait, aborts, ya dono hain.

### BASE, imaandaari se

BASE ka matlab hai Basically Available, Soft state, aur Eventually consistent. Basically available matlab system jawab deta rehta hai, ho sakta hai purane data ke saath. Soft state matlab stored value bina nayi write ke bhi badal sakti hai, jaise-jaise replicas catch up karte hain. Eventually consistent matlab writes ruk jaayein toh saari copies kisi point par ek hi value par converge kar jaati hain.

Imaandaar raho: BASE theorem nahi, ACID jaisi pakki guarantee bhi nahi. "Eventually" par time bound nahi aata jab tak system alag se vaada na kare: matlab "baad mein", na "kabhi nahi", na "jald hi". Do second aur do ghante peeche wali copies dono "eventual" hain jab tak lag measure karke bound na karo.

Aur is page par consistency shabd ke do alag matlab hain. ACID mein uska matlab hai ek database ke andar rules tootein nahi. CAP aur PACELC mein uska matlab hai copies ek hi value par raazi hon. Hamesha bolo ki aapka matlab kaunsi wali hai.

### PACELC ki else branch

CAP sirf partition mein bolta hai; PACELC normal case jodta hai. Links healthy hon tab bhi replication choice majboor karta hai. Consistency path replica acknowledgement wait karke jawab deta hai: fresh data, zyada wait. Latency path local write par jawab dekar background mein replicate karta hai: fast caller, par doosri copy kuch der purani.

Classifications dono branches ko jodti hain: PA/EL matlab partition mein availability aur baaki time latency; PC/EC matlab dono haalaton mein consistency. Baaki do mix, PA/EC aur PC/EL, bhi hote hain. CAP ki tarah, label ko per operation aur per setting samjho, product par laga tattoo nahi.

### ACID versus BASE versus PACELC, ek table

| Row | ACID | BASE | PACELC |
| --- | --- | --- | --- |
| Yeh hai kya | Ek database mein ek transaction ki guarantees | Replicated data ka stance jo baad mein converge karta hai | Ek choice map: partition branch aur else branch |
| Scope | Ek database ke andar | Kai nodes par rakhi copies ke beech | Copies ke beech, failure mein bhi aur health mein bhi |
| Consistency ka matlab | Ghoshit rules kabhi nahi tootte | Copies eventually raazi hoti hain, bina built-in time bound ke | Copies raazi hoti hain, latency ya refusal dekar khareedi hui |
| Kab use karein | Paisa move karna, stock ghataana, kuch bhi all-or-nothing | Feeds, counters, profiles jo thodi der peeche chal sakte hain | Har replicated store, shaant ghanton mein bhi |
| Keemat | Locks, logging, mazboot isolation par mumkin aborts | Stale reads aur conflict merging | Replicas ka wait, ya stale reads accept karna |
| Aam galti | Poore distributed system ko ACID bol dena | "Eventual" ko "kabhi nahi" ya "jald hi" sun lena | Sirf partition branch bolna aur else bhool jaana |

Kaunsi chunni chahiye? Yeh pratidwandi nahi hain: jahan ek database transaction ka malik hai wahan ACID use karo, jahan copies ko available rehna hai wahan BASE jaisi lag ki ummeed rakho, aur PACELC se per operation batao ki partition mein aur shaant din mein aap kya trade karte ho.

### Failure modes aur unke ilaaj

Stale replica read safal write ke turant baad purana balance dikha deta hai, kyunki latency path ne background mein replicate kiya tha. Ilaaj: writer ke liye read-your-writes routing ya version token, aur jin operations mein stale chal hi nahi sakta unke liye consistency path.

Acknowledged write kho jaati hai jab primary background replication kisi doosri copy tak pahunchne se pehle crash ho jaaye. Ilaaj: jo data kho nahi sakte, uske liye jawab dene se pehle kam se kam ek replica ka acknowledgement wait karo; yahi wait else branch ki keemat hai.

BASE mein concurrent writes takraate hain jab do copies ek hi key ki alag values accept kar lein. Ilaaj: har data type ke liye merge rule, ya last-write-wins sirf wahan jahan ek write chupchaap girna chal sakta hai (CRDTs aap crdts chapter mein seekhoge).

Lamba ACID transaction locks pakde rehta hai, doosron ko rokta hai, aur serializable level par asal kaam karne ke baad abort bhi ho sakta hai. Ilaaj: transactions chhote rakho, rows ko ek consistent order mein chhuo, aur aborted transactions ko backoff ke saath retry karo.

Har node locally ACID hai isliye system ko ACID bolna cross-database gap ko chhupa deta hai, isliye do databases ke beech crash aadha business operation karke chhod deta hai. Ilaaj: boundary ka naam imaandaari se lo aur boundary ke paar wala step alag se design karo (two-phase-and-saga chapter).

## Example

### Estimation: wait karne ki keemat

Maan lo local commit 2 ms, cross-zone replica round trip 8 ms; yeh assumptions hain, universal numbers nahi. Latency path lagbhag 2 ms, consistency path 2 + 8 = 10 ms, paanch guna slow. Ek-ke-baad-ek writes bhejne wale client ke liye rates 1,000 / 2 = 500 aur 1,000 / 10 = 100 writes per second hain. Parallel clients kuch wait chhupa lete hain, par har write ka wait gayab nahi hota.

:::diagram
title: Else branch, healthy network
caption: Partition na ho toh locally jawab dena fast hai par doosri copy kuch der purani rehti hai; replica ka wait karna fresh hai par slow hai.
lane: Write aayi | Latency path: abhi jawab | Replica baad mein catch up
lane: Write aayi | Consistency path: replica ka wait | Dono copies raazi, phir jawab
:::

### Code mein atomicity

Yeh plain Java program sirf atomicity model karta hai; asal database use log aur locks se enforce karta hai. Pehle guess karo: 2,000 ke failed transfer aur 300 ke successful transfer ke baad balances kya honge?

```java AcidTransferDemo.java run
// Atomic transfer model: both balances move, or neither does.
public class AcidTransferDemo {
    static int from = 1000, to = 500;

    static void transfer(int amount) {
        if (from < amount) {
            System.out.println("transfer " + amount + " rolled back");
            return; // no balance changes at all
        }
        from -= amount;
        to += amount;
        System.out.println("transfer " + amount + " committed");
    }

    public static void main(String[] args) {
        transfer(2000);
        System.out.println("balances " + from + " " + to);
        transfer(300);
        System.out.println("balances " + from + " " + to);
        System.out.println("total " + (from + to));
    }
}
```

**Expected output**

```output
transfer 2000 rolled back
balances 1000 500
transfer 300 committed
balances 700 800
total 1500
```

Doosra program upar wale maane hue numbers se else branch model karta hai: 2 ms local, 8 ms replica round trip. Balance 100 se 90 hota hai.

```java PacelcElseDemo.java run
// Else branch: answer fast and stale, or wait and agree.
public class PacelcElseDemo {
    public static void main(String[] args) {
        int primary = 90, replica = 100;
        System.out.println("EL: ack in 2 ms, replica still " + replica);
        replica = primary; // background replication catches up
        System.out.println("EL: later replica=" + replica);
        System.out.println("EC: ack in " + (2 + 8) + " ms, both copies 90");
        System.out.println("one-at-a-time writes/s: EL " + (1000 / 2)
                + " EC " + (1000 / 10));
    }
}
```

**Expected output**

```output
EL: ack in 2 ms, replica still 100
EL: later replica=90
EC: ack in 10 ms, both copies 90
one-at-a-time writes/s: EL 500 EC 100
```

## Dry run

Pehle program mein `transfer(2000)` dekhta hai ki `from` 1000 hai, 2000 se kam, isliye woh rollback wali line print karke kisi balance ko chhue bina wapas aa jaata hai; agli line 1000 aur 500 print karti hai. Phir `transfer(300)` check pass karta hai, 300 move karta hai, aur 700 aur 800 print karta hai. Total 1500 hi rehta hai, yahi woh invariant hai jise transaction bachaata hai. Doosre program mein latency path 2 ms mein acknowledge kar deta hai jabki replica abhi bhi purana 100 dikha raha hai; background replication ke baad hi woh 90 print karta hai, yahi bina nayi write ke badalne wali soft state hai. Consistency path 2 + 8 = 10 ms deta hai taaki jawab se pehle dono copies raazi ho jaayein, aur ek-ke-baad-ek rates 500 versus 100 writes per second print hoti hain.

## Common mistakes

- "Consistency" bolna bina yeh bataye ki matlab ACID rules hai ya copies ka raazi hona.
- Multi-database system ko ACID bolna kyunki har database apne aap mein ACID hai.
- "Eventually consistent" ko "kabhi consistent nahi" sunna, ya "ek second ke andar" wala woh vaada samajhna jo kisi ne kiya hi nahi.
- Healthy network par CAP bolna aur PACELC ki else branch bhool jaana, jahan roz ka trade-off asal mein rehta hai.
- Paise ke liye latency path chunna, phir primary ke replicate karne se pehle crash hone par acknowledged write kho dena.
- Har jagah serializable isolation chunna bina aborts aur retries ka budget rakhe.

## Summary

- **ACID local hai.** Ek transaction, ek database: atomic, rules maanne wala, bole gaye level tak isolated, commit ke baad durable.
- **BASE ek stance hai.** Basically available, soft state, eventually consistent, aur "eventually" par koi built-in time bound nahi.
- **Do consistencies.** ACID consistency matlab rules tootein nahi; PACELC consistency matlab copies raazi hon.
- **Else branch.** Partition na ho tab bhi har replicated write par aap latency aur consistency trade karte ho.
- **Labels per operation hain.** PA/EL ya PC/EC settings ke saath ek operation ko describe karta hai, poore product ko hamesha ke liye nahi.

Agla chapter, consensus-quorum, dikhata hai ki majorities nodes ko ek leader aur ek log order par raazi kaise karti hain.

## Practice

1. Local commit 2 ms leta hai aur replica round trip 18 ms. Latency-path aur consistency-path acknowledgement times kya hain, aur ek-ke-baad-ek write rates kya hain?

:::answer
Latency path: lagbhag 2 ms, isliye 1,000 / 2 = 500 writes per second. Consistency path: 2 + 18 = 20 ms, isliye 1,000 / 20 = 50 writes per second. In assumptions mein wait das guna lamba hai.
:::

2. Ek transaction ek row ko do baar padhta hai aur dono baar wahi value paata hai, par doosre scan mein ek nayi matching row dikh jaati hai. Kaunsi isolation promise nibhi, aur kaunsi anomaly aayi?

:::answer
Maujooda rows ki repeatable read nibhi, isliye un rows ke liye yeh kam se kam Repeatable Read wala behaviour hai. Nayi matching row ek phantom hai; Repeatable Read par phantoms rukte hain ya nahi, yeh database par nirbhar karta hai, jabki Serializable is anomaly ko rokta ya ek transaction abort karta.
:::

3. PA/EL aur PC/EC ko poore sentences mein kholo.

:::answer
PA/EL: partition mein availability chuno; else, partition na ho toh consistency ke upar latency chuno. PC/EC: partition mein consistency chuno; else, tab bhi consistency chuno aur latency do.
:::

4. Ek primary sirf local commit ke baad write acknowledge karta hai, phir replicate karne se pehle crash ho jaata hai. Write gayab hai. Yeh kis choice ne kiya, aur jo data kho nahi sakte uske liye ilaaj kya hai?

:::answer
Else-branch latency choice ne yeh kiya: kisi replica ke paas write pahunchne se pehle jawab de diya. Jawab dene se pehle kam se kam ek replica ka acknowledgement wait karna (consistency path) ise theek karta hai, har aisi write par replica round trip ki keemat dekar.
:::

## Interview Q&A

:::qa
PACELC, CAP mein kya jodta hai?
---
Bolo: "CAP partition wala case sambhalta hai: messages paar na jaayein toh availability ya consistency. PACELC else branch jodta hai: partition na ho toh bhi replicated writes par main latency aur consistency trade karta hoon. Wahi else branch hai jahan zyadaatar systems zyadaatar time rehte hain."
:::

:::qa
ACID aur BASE mein farq kya hai?
---
Bolo: "ACID ek database ke andar ek transaction ki pakki guarantees ka set hai. BASE replicas ke beech dheela stance hai: available raho, copies ko alag rehne do, aur bina built-in time bound ke eventually converge karo. Dono alag scope sambhalte hain, isliye ek seedha doosre ki jagah nahi leta."
:::

:::qa
Isolation levels ek-ek line mein kya hain?
---
Bolo: "Read Committed dirty reads rokta hai par dobara padhne par naya data dikh sakta hai. Repeatable Read meri padhi rows ko stable rakhta hai, phantom behaviour database par nirbhar karta hai. Serializable kisi ek-ke-baad-ek order ke barabar hota hai, aur takraane wale transactions abort hokar retry maang sakte hain."
:::

:::qa
Yahan "consistency" trap wala shabd kyun hai?
---
Bolo: "ACID mein consistency ka matlab hai ek database ke andar ghoshit rules kabhi nahi tootte. CAP aur PACELC mein uska matlab hai copies ek hi value par raazi hon. Main hamesha pehle scope bolta hoon, kyunki dono vaade bilkul alag mechanisms se nibhte hain."
:::

:::qa
Synchronous replication ki keemat kab dete ho?
---
Bolo: "Jab acknowledged write kho nahi sakti ya stale nahi padhi ja sakti, jaise balance update, toh main replica acknowledgement ka wait karke round trip deta hoon. Feeds ya counters jo thodi der peeche chal sakte hain, unke liye main locally jawab dekar background mein replicate karta hoon. Choice per operation hai, per product nahi."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [PostgreSQL transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
2. [PostgreSQL MVCC introduction](https://www.postgresql.org/docs/current/mvcc-intro.html)
3. [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
4. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
5. [DynamoDB transaction APIs](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)
6. [DynamoDB global tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)

---
title: "2PC aur saga"
slug: two-phase-and-saga
section: system-design
description: "Two-phase commit ka blocking aur in-doubt transactions, saga compensations jo naye business actions hain, choreography vs orchestration, gayab isolation, aur outbox link."
tags: [2pc, saga, compensation, outbox]
code: java
interview:
  prompt: "An order must reserve stock, take payment and book shipping across three services. In 90 seconds: 2PC or saga, and what happens when a step fails halfway?"
  junior: "Use two-phase commit across the services for atomicity, or a saga that rolls back automatically. Either way users never see a half-finished order."
  senior: "Use a saga of local transactions, each with a named compensation that is a new idempotent business action, not a rollback: release stock, refund payment. Publish each step through an outbox so the local commit and its event cannot separate, and mark intermediate state PENDING because sagas have no isolation and dirty reads are real. With 3 steps at 99.9% each, about 0.3% of sagas need compensation, roughly 30 per 10,000, so retries, a dead-letter queue and manual repair are part of the design; 2PC instead leaves prepared rows locked and in-doubt if the coordinator crashes."
---

## Why it matters

Trip book karne mein payment service aur seat service ko sehmat hona padta hai: paisa kata, seat nahi, ya seat ruki, payment nahi — dono tooti states hain jo user dekh sakta hai. Ek database transaction do services par nahi fail sakta, isliye tumhe chunna padta hai ki sehmati kaise hogi.

Two-phase commit sabko coordinator ke faisle tak lock mein rukata hai. Saga har step turant commit karata hai aur failure ko naye business actions se sudharta hai. Asli job mein yeh checkout, booking, aur transfer flows par dikhta hai jo alag services mein bante hain, har ek apne database ke saath.

## Definition

**Two-phase commit (2PC)** woh protocol hai jisme **coordinator** pehle har **participant** ko prepare karne ko kehta hai: badlaav durably likho, apna lock pakdo, aur haan ya na vote do. Sab haan dein toh coordinator commit likhkar sabko commit kehta hai; ek na matlab sab jagah abort. Do participants, payment aur seat, ke saath prepare faisla aane tak 2 locks pakde rakhta hai.

**Saga** local transactions ki line hai, har ek turant commit karke apna lock chhodta hai. Baad wala step fail ho toh pehle wale steps **compensating actions** se ultaye jaate hain: naye forward business operations, jaise refund the payment ya release the seat. Compensation database rollback nahi hai — asli commit ho chuka hai aur doosron ko dikh bhi sakta hai.

Is chapter ka golden rule: **2PC blocking karke intermediate state chhupata hai; saga intermediate state dikhakar use sudharta hai.** Neeche ka har design chunav wahi sauda hai, alag kapdon mein.

### 2PC blocking aur in-doubt transactions

Prepare mein haan vote dene ke baad participant akele faisla nahi kar sakta. Coordinator faisla bhejne se pehle crash ho jaaye toh participants **in-doubt** hain: locks pakde hain, commit nahi kar sakte, aur surakshit abort bhi nahi, kyunki coordinator ne commit likhkar doosron ko bata diya hoga. Woh rukte hain — coordinator utni der down ho toh minutes — jabki doosre transactions un locks ke peeche line lagate hain. Recovery matlab coordinator restart hokar apna decision log padhe aur faisla phir bheje; participants ko tab tak prepared state durable rakhna padta hai. Akele andaza lagane wala participant (heuristic decision) doosron se alag ho sakta hai, aur yahi woh raasta hai jahan paisa aur seat hamesha ke liye asahmat ho jaate hain. Yeh blocking window hi wajah hai ki 2PC chhote transactions aur bandhe systems mein fit hai, jaise ek data center mein databases par XA, aur apne release aur failure cycles wale independent microservices par buri tarah fit hai.

### Saga compensation vs rollback

Compensations poore hue steps ke ulte order mein chalte hain, aur har ek saga shuru hone se pehle design hona chahiye: charge → refund, reserve seat → release seat, create shipment → cancel shipment. Teen baatein beginners ko chaunkati hain. Pehli, compensation semantic hai, exact nahi: refund paisa lautata hai lekin asli charge, fees, aur notifications ho chuke hain. Doosri, compensation khud fail ho sakta hai — refund call timeout — isliye woh safal hone tak retry hota hai, jiske liye use **idempotent** hona padta hai: same payment id ka refund retry do baar refund na kare (yeh idempotency chapter mein seekhoge). Teesri, kuch steps ka sachcha compensation nahi hota: bheja gaya email unsend nahi hota, sirf correction uske peeche ja sakta hai. Aise steps wahan rakho jahan failure ki sambhavna kam ho, ya design correction email ko hi compensation maane.

### Choreography vs orchestration

| Row | Choreography | Orchestration |
| --- | --- | --- |
| Kaise kaam karta hai | Har service events par react karke agla event nikalti hai; koi central dimaag nahi | Coordinator (orchestrator) har step bulata hai aur saga state track karta hai |
| Dikhai | Flow services mein bikhra hai; "order 42 kahan atka hai?" ka jawab mushkil | Ek jagah step, state, aur failures dikhte hain |
| Coupling | Services event naam jaanti hain, ek-doosre ko nahi | Orchestrator har step jaanta hai; services simple rehti hain |
| Aam galti | Ghumte event chains aur khoye compensations jinka koi malik nahi | Orchestrator bottleneck ya single point of failure banta hai agar uska state durable na ho |

Kaunsa chunein? Choreography kam steps aur natural event flow ke liye hai. Orchestration zyada steps, branching, aur support sawalon ke liye hai, basharte orchestrator apna state persist kare aur crash ke baad resume kar sake. Dono mein compensations aur idempotency tumhara kaam hai; style sirf tay karta hai ki plan kaun yaad rakhta hai.

### Saga mein gayab isolation

Saga mein outcome ki atomicity hai (saare steps ya compensations) lekin **isolation** nahi: doosre transactions intermediate state dekh sakte hain. Report us payment ko gin sakta hai jiska seat step baad mein fail hoga — compensate hone wale saga ka **dirty read**. Ilaaj application-level hain. **Semantic lock** record par `PENDING` jaisa status lagata hai jise doosri logic maanti hai, saga poora hone par chhodte hue. **Commutative updates** (10 jodo, 10 ghatao, kisi bhi order mein) conflicts kam karte hain kyunki order matter karna band kar deta hai. Version checks wale conditional updates compensation ko naye sahi badlaav par overwrite karne se rokte hain. Steps ka order badalna bhi madad karta hai: charge se pehle seat reserve karo, taaki dikhne wali intermediate state be-zarar wali ho.

### Outbox link

Saga step ko apna database update karna aur event publish karna hai; shared transaction ke bina dono karna rolled-back badlaav ka event publish karne, ya bina event ke chupchaap commit karne ka risk leta hai. **Transactional outbox** business row aur outbox row ek local transaction mein likhta hai, aur relay baad mein outbox rows publish karta hai. Delivery at-least-once hai, isliye consumers idempotent hone chahiye — wahi discipline jo compensations ki hai (yeh event-driven chapter mein seekhoge). Outbox saga ko atomic nahi banata; woh har step ke local commit aur uski ghoshna ko alag hona namumkin banata hai.

### Failure modes aur unke ilaaj

**Prepare ke baad coordinator crash.** Participants locks pakde in-doubt baithe hain. Ilaaj: durable coordinator decision log, tez coordinator recovery, andaze ki jagah insaanon ko alert karne wale timeouts, aur 2PC transactions chhote rakhna taaki window chhota rahe.

**Compensation baar-baar fail.** Refund service down hai aur saga sudhar poora nahi kar sakta. Ilaaj: backoff ke saath retry, dead-letter queue aur manual intervention raasta, aur saga age par monitoring — atka saga user ko dikhne wali tooti state hai, background shor nahi.

**Intermediate state ke dirty reads.** Reports ya users us payment par kaam karte hain jo baad mein refund hota hai. Ilaaj: semantic locks (`PENDING` status), commutative updates, aur step ordering jo sabse kam nuksaan wali state pehle dikhaye.

**Duplicate compensation.** Retry hua refund do baar deta hai. Ilaaj: har compensation par idempotency key, refund wale hi local transaction mein jaanchi hui.

## Example

### Estimation: compensation kitni baar chalta hai

Maan lo saga ke 3 steps hain aur har ek 99.9% samay safal hota hai, alag-alag. Teeno safal hone ki probability 0.999 × 0.999 × 0.999 ≈ 0.997, takreeban 99.7% hai. Isliye lagbhag 0.3% sagas ko compensation chahiye: har 10,000 sagas par takreeban 30 refunds ya releases. Compensation woh durlabh code path nahi hai jise bina test chhod do; volume par woh roz chalta hai. Wahi hisaab lambe sagas ko sazaa deta hai: zyada steps, sudhar ke zyada mauke.

2PC ke liye keemat lock ke neeche ka samay hai. Coordinator prepare ke baad 10 minutes down rahe toh prepared rows un 10 minutes tak locked rehti hain, aur wahi seat ya account chhoone wala har transaction rukta ya fail hota hai. Blocking keemat coordinator downtime se badhti hai, tumhare traffic se nahi.

### Code mein 2PC aur in-doubt window

Yeh program prepare, lock count, aur coordinator crash model karta hai. Pehle guess karo: crash ke baad kitne locks pakde hain?

```java TwoPcDemo.java run
// 2PC: prepare holds locks; a silent coordinator leaves them held.
public class TwoPcDemo {
    public static void main(String[] args) {
        String[] participants = {"payment", "seat"};
        int locksHeld = 0;
        for (String p : participants) {
            locksHeld++;
            System.out.println(p + " prepared, vote yes, locks held = " + locksHeld);
        }
        boolean coordinatorAlive = false;
        if (coordinatorAlive) {
            System.out.println("coordinator says commit, locks released");
            locksHeld = 0;
        } else {
            System.out.println("coordinator silent: in-doubt, participants must wait");
        }
        System.out.println("locks held now = " + locksHeld);
    }
}
```

**Expected output**

```output
payment prepared, vote yes, locks held = 1
seat prepared, vote yes, locks held = 2
coordinator silent: in-doubt, participants must wait
locks held now = 2
```

Doosra program saga chalata hai jahan seat step fail hota hai aur refund compensation retry hota hai.

```java SagaDemo.java run
// Saga: seat fails after payment; refund compensation is idempotent.
public class SagaDemo {
    static int refundsDone = 0;
    static boolean refundedPayment42 = false;

    static void refund(String paymentId) {
        if (paymentId.equals("pay_42") && refundedPayment42) {
            System.out.println("refund retry for " + paymentId + " skipped, already done");
            return;
        }
        refundedPayment42 = true;
        refundsDone++;
        System.out.println("refund executed for " + paymentId);
    }

    public static void main(String[] args) {
        System.out.println("step 1: payment charged (pay_42), committed, lock released");
        System.out.println("step 2: seat reservation failed");
        System.out.println("compensating in reverse order:");
        refund("pay_42");
        refund("pay_42");
        System.out.println("refunds executed = " + refundsDone);
        System.out.println("seat release not needed: seat was never created");
    }
}
```

**Expected output**

```output
step 1: payment charged (pay_42), committed, lock released
step 2: seat reservation failed
compensating in reverse order:
refund executed for pay_42
refund retry for pay_42 skipped, already done
refunds executed = 1
seat release not needed: seat was never created
```

## Dry run

2PC program mein payment prepare karke 1 lock pakadta hai, seat prepare karke doosra: 2 participants, 2 locks. Coordinator phir chup ho jaata hai, isliye koi participant akele faisla nahi kar sakta — abort pehle se likhe commit faisle se takra sakta hai — aur program dono locks pakde hue khatam hota hai. Wahi jami hui state in-doubt window hai; sirf decision log ke saath coordinator recovery use khatam karti hai.

Saga program mein payment commit karke lock turant chhodta hai, phir seat step fail hota hai. Rollback karne ko kuch nahi hai, isliye compensation chalta hai: pay_42 ka refund ek baar execute hota hai, aur same payment id wala retry idempotency check se chhoot jaata hai, refunds executed 1 rehta hai. Release the seat sahi taur par gayab hai, kyunki seat kabhi bani hi nahi; compensations sirf poore hue steps ke liye hote hain.

## Common mistakes

- Compensation ko rollback kehna; woh naya business action hai jo fail ho sakta hai aur dikh sakta hai.
- Har compensation ka naam pehle diye bina saga steps design karna, non-compensable walon samet.
- Bina idempotency key ke refund retry karna, taaki user ko do baar refund mile.
- Saga intermediate state ko adrishya maan-na; bina semantic locks ke dirty reads hote hain.
- Independent microservices par 2PC use karna aur in-doubt blocking window production mein dhoondhna.
- Bina outbox ke saga events publish karna, taaki crash local commit ko uski ghoshna se alag kar de.

## Summary

- **2PC state chhupane ke liye block karta hai.** Prepare coordinator ke faisle tak per participant ek lock pakadta hai.
- **In-doubt keemat hai.** Crash hua coordinator prepared participants ko locks pakde rukata hai.
- **Saga sudharta hai, rollback nahi karta.** Compensations naye, idempotent business actions hain jo fail aur retry ho sakte hain.
- **Saga mein isolation nahi.** Dirty reads ko semantic locks, commutative updates, ya step reordering chahiye.
- **Outbox step ko event se baandhta hai.** Local commit aur ghoshna alag nahi hote; consumers idempotent rehte hain.

Aage id-generation chapter dikhata hai ki distributed systems bina central counter ke unique ids kaise banate hain.

## Practice

1. 2PC transaction ke 4 participants hain aur sab haan vote dete hain, phir coordinator crash ho jaata hai. Kitne locks pakde hain, aur intezaar kaun khatam kar sakta hai?

:::answer
4 locks, har prepared participant ka ek. Sirf apna durable decision log padhti coordinator recovery intezaar surakshit khatam kar sakti hai; akele andaza lagate participants likhe commit se alag hone ka risk lete hain.
:::

2. Saga charge, reserve hotel, aur book cab poora karta hai, phir flight step fail hota hai. Compensations order mein batao.

:::answer
Poore hue steps ka ulta order: cancel cab, release hotel, refund the charge. Fail hue flight step ko khud compensation nahi chahiye kyunki woh kabhi poora nahi hua.
:::

3. Refund compensation do baar timeout hota hai aur teesri koshish mein safal hota hai, teeno same payment id par. Kitne refunds execute hone chahiye, aur use kya enforce karta hai?

:::answer
Bilkul 1. Payment id par idempotency key, refund wale hi local transaction mein jaanchi hui, retries ko phir dene ki jagah chhod deti hai.
:::

4. Sales report `PENDING` sagas ke payments ginta hai, phir refunds report ko galat kar dete hain. Problem aur do ilaaj batao.

:::answer
Saga intermediate state ka dirty read, kyunki sagas mein isolation nahi hai. Semantic lock use karo — report sirf `COMPLETED` status gine — aur steps reorder karo ya commutative updates use karo taaki intermediate state be-zarar ya order-independent ho.
:::

5. Tumhara saga 6 steps aur branching tak badhta hai aur support aksar poochta hai order kahan atka hai. Choreography ya orchestration, aur kya persist karna padega?

:::answer
Orchestration: ek coordinator step aur state track karta hai, support sawal ka jawab seedha dete hue. Orchestrator ka saga state durably persist karo taaki woh crash ke baad plan khokar nahi, resume karke chale.
:::

## Interview Q&A

:::qa
2PC block kyun karta hai, aur in-doubt transaction kya hai?
---
Say: "Prepare ke baad participants haan vote dekar locks pakde hain, lekin faisla sirf coordinator jaanta hai. Woh crash ho toh participants in-doubt hain: alag hone ka risk liye bina woh akele commit ya abort nahi kar sakte, isliye coordinator ke recover hokar decision log replay karne tak locks pakde rehte hain. Wahi blocking window 2PC ki asli keemat hai."
:::

:::qa
Saga compensation rollback se kaise alag hai?
---
Say: "Rollback ek transaction ke andar uncommitted kaam mitata hai; compensation commits ho chukne ke baad naya forward business action hai. Refund paisa lautata hai lekin charge ki history ya notifications nahi mitata. Compensations fail ho sakte hain, isliye woh retry hote hain aur idempotent hone chahiye."
:::

:::qa
Saga ke liye choreography ya orchestration?
---
Say: "Choreography services ko bina central dimaag ke events par react karata hai, jo kam steps ke liye hai lekin flow bikher deta hai. Orchestration state aur step order ek coordinator mein rakhta hai, jo zyada steps aur support visibility ke liye hai, agar uska state durable ho. Dono mein compensations aur idempotency main khud design karta hoon."
:::

:::qa
Sagas mein isolation nahi hai. Kaise sambhalte ho?
---
Say: "Doosre transactions intermediate state dekh sakte hain, isliye main PENDING status jaise semantic locks use karta hoon jinhe readers maante hain. Commutative updates aur version-checked conditional writes conflicts kam karte hain, aur main steps aise order karta hoon ki dikhne wali intermediate state be-zarar wali ho, jaise charge se pehle reserve karna."
:::

:::qa
Transactional outbox kahan fit hota hai?
---
Say: "Har saga step apni business row aur outbox row ek local transaction mein likhta hai, aur relay baad mein event publish karta hai. Yeh rolled-back badlaav ki ghoshna ya chupchaap commit rokta hai. Delivery at-least-once hai, isliye consumers aur compensations idempotent rehte hain."
:::

:::qa
2PC kab phir bhi chunte ho?
---
Say: "Bandhe system mein chhote transactions ke liye jahan participants thodi der locks pakad sakte hain, jaise ek data center mein databases par XA. Independent microservices par in-doubt blocking window aur judi availability aam taur par saga ko imaandaar chunav banate hain."
:::

## Problems

Is course ke peeche ke official docs:

1. [PostgreSQL two-phase transactions](https://www.postgresql.org/docs/current/two-phase.html)
2. [Amazon DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transactions.html)
3. [AWS Step Functions](https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html)
4. [Amazon SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
5. [HTTP idempotent methods (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
6. [Redis transactions](https://redis.io/docs/latest/develop/using-commands/transactions/)

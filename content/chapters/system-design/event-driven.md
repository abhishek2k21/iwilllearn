---
title: "Event-driven architecture"
slug: event-driven
section: system-design
description: "Events facts ki ghoshna karte hain, commands action maangte hain, queries data. Choreography chupchaap couple karti hai, outbox dual-write khaai band karta hai, aur schema versioning tay karta hai ki consumer surakshit roop se kya ignore kar sakta hai."
tags: ["events", "outbox", "schema", "choreography"]
code: java
interview:
  prompt: "Checkout commits an order but sometimes shipping and billing never hear about it. In 90 seconds: how do you publish reliably, and how do consumers survive schema changes?"
  junior: "After saving the order I will publish an OrderPlaced event to the broker for other services. If publishing fails we can retry, and consumers can ignore fields they do not know."
  senior: "The dual write is the bug: order commits, process crashes, event never publishes. I write the event to an outbox table in the same transaction and let a relay publish at-least-once, with consumers deduping on event id. Events state facts, commands request action, and additive schema versions are ignored while breaking versions go to a DLQ instead of being guessed at. Payload size is retention size: at a million events a day, 200-byte events are about 200 MB daily versus roughly 2 GB for 2,000-byte ones."
---

## Why it matters

Notice board, manager aur sawaal — kaam karane ke teen tareeke. "Order placed" board par lagao, jise parwah hai react karega. Warehouse ko "yeh order ship karo" bolo toh ek named team ko act karna hoga. "Balance kitna hai?" poochho toh state nahi badalti. Event-driven architecture notice board hai: services facts ghoshit karti hain, doosri react karti hain, ghoshna karne wala unhe na jaanta hai na wait karta hai.

Jaali consistency hai: order save karke ghoshna se pehle crash, ya rollback hone wala order ghoshit, toh downstream bhoot par act karega ya asli order kabhi nahi sunega. Interviewer sunta hai row aur event saath kaise rehte hain, agla step kaun tay karta hai. Asli job mein yeh order, payment, shipping aur notification services mein dikhega.

## Definition

Event-driven architecture mein service apni local write poori karke ek event publish karti hai — past-tense fact jaise `OrderPlaced` — aur dilchaspi wali services subscribe karke react karti hain. Publisher listeners ke naam nahi jaanta, unka wait nahi karta, aur unki reaction reject nahi kar sakta, kyunki fact ho chuka hai.

Chhota example: checkout order `ord_501` commit karke schema version 2 ke saath `OrderPlaced` publish karta hai. Shipping, billing aur email har ek alag react karte hain. Baad mein loyalty-points listener jodne ke liye checkout badalna nahi padta — woh bas subscribe karta hai.

### Events banaam commands banaam queries

| Row | Event | Command | Query |
| --- | --- | --- | --- |
| Shape | Past-tense fact: `OrderPlaced` | Imperative request: `ShipOrder` | Sawaal: `GetOrderStatus` |
| Kise bheja | Jo subscribe kare; publisher nahi jaanta | Ek named handler ko | Ek named responder ko |
| Reject ho sakta hai | Nahi; ho chuka hai | Haan; handler mana kar sakta hai | Fail ho sakta hai, lekin kuch badalta nahi |
| Coupling | Publisher sirf event schema se coupled | Sender handler aur uske rules se coupled | Caller response shape se coupled |
| Kab use karein | Facts ki ghoshna jinse kai services ko matlab ho | Ek service ko ek kaam bolna | Current state padhna |
| Aam galti | Use command jaisa naam dena, fact ke andar order chhupana | Command broadcast karke ummeed karna koi act karega | Event handler mein har field ke liye query, baatcheet wali coupling wapas |

Kaunsa chunein? Facts events se ghoshit karo, kaam commands se do, state queries se padho. Exactly ek service ko act karna hai aur woh mana kar sakti hai toh woh command hai, chahe broker se bhejo.

### Choreography banaam orchestration, imaandaari se

Choreography mein conductor nahi: har service apni subscriptions aur reactions jaanti hai, naye listeners bina badlaav jud jaate hain. Orchestration mein ek conductor har participant ko agla step bolta hai; workflow aur retry state ek jagah padhe jaate hain.

Choreography direct call coupling hatati hai, coupling nahi. Workflow implicit rehta hai — subscriptions, event names, schema aur ordering assumptions mein faila; koi file poora flow nahi dikhati, debugging mein event ids trace karne padte hain, reaction cycle chupchaap ghoom sakta hai. Choreography independent services ke liye, orchestration jab order sakht ho ya "yeh kahan atka hai?" ka jawab ek jagah se dena ho.

### Event notification banaam event-carried state transfer

Patla (thin) event sirf id rakhta hai; consumers state source se laate hain. Data taaza, events chhote, lekin har consumer wapas call karta hai, source par load padta hai, state aage badh ya delete ho chuki ho sakti hai. Mota (fat) event snapshot rakhta hai: callback nahi, source down ho toh bhi chalta hai, lekin data purana ho sakta hai, payloads bade, personal data har subscriber tak copy, schema zyada coupled. Beech ka raasta aam fields ke saath id hai. Chunav bolo; sirf "events" design nahi.

### Dual-write problem aur outbox

Order write aur broker publish do systems mein do writes hain; koi transaction dono ko nahi gher-ta. Pehle commit karke publish se pehle crash: asli order jise koi nahi sunta. Pehle publish karke rollback: listeners bhoot par act karte hain. Zyada retry is dual-write khaai ko band nahi karta, kyunki crash hamesha dono writes ke beech gir sakta hai.

Transactional outbox event ko row bana deta hai: order aur outbox row ek transaction mein, dono commit ya koi nahi. Relay unpublished rows publish karke sent mark karta hai, polling se ya log tail karke (change data capture). Publish ke baad mark se pehle crash ho toh do baar publish ho sakta hai — outbox loss ko duplication mein badalta hai, isliye consumers `event_id` par dedup karte hain (delivery-guarantees chapter). Purani rows saaf karo; ordering per aggregate tak hai.

### Schema evolution aur versioning

Producers aur consumers alag samay deploy hote hain, schema ko purane-naye readers dono ke saath jeena hoga. Optional field jodna tolerant readers ke liye surakshit hai jo unknown fields ignore karte hain. Field hatana, rename, matlab ya type badalna breaking hai. `schema_version` rakho, additive badlaav pasand karo, ship se pehle compatibility checks chalao.

Unknown versions par imaandaari: additive version 3 jise version-2 consumer surakshit ignore kar sake, woh us version 3 se alag hai jo field ka matlab badal de. Pehle ko accept karke ignore karo; doosre ko dead-letter queue mein park karo, aur badle matlab ka andaaza kabhi mat lagao. Andaaza hi woh raasta hai jisse renamed amount field chupchaap paisa bug banta hai.

### Failure modes aur unke ilaaj

**Bina outbox dual write.** Order commit, event kho gaya, ya rollback hue order ka event publish. Ilaaj: order row aur outbox row ek transaction mein, relay commit ke baad publish kare.

**Relay duplicate.** Relay publish karta hai, row sent mark karne se pehle crash hota hai, restart par phir publish karta hai. Ilaaj: consumers `event_id` par dedup karein; delivery at-least-once maano.

**Implicit workflow jo koi dekh nahi sakta.** Flow paanch services ki subscriptions mein rehta hai; order atakta hai aur ek jagah wajah nahi dikhti. Ilaaj: correlation id aage badhao, har hop par event ids log karo, aur flow dikhna zaroori ho toh orchestration socho.

**Event cycle.** Service A, B ke event par react karke woh event nikaalti hai jis par B react karta hai, load hamesha ghoomta hai. Ilaaj: reaction graph banao, reactions idempotent aur state-guarded rakho ("sirf tab jab shipped na ho"), aur per order event rate par alarm rakho.

**Breaking schema badlaav.** Producer `total_paise` rename karta hai aur purane consumers missing field ko zero padhte hain. Ilaaj: additive badlaav, versioned envelope, compatibility checks, unknown breaking versions guess karne ke bajaye park karo.

**Patle event ki callback bheed.** Lokpriya event pachaas consumers ko ek saath source se laane bhejta hai. Ilaaj: aam zaroori fields event mein rakho, consumers par cache karo, ya callback raasta rate-limit karo.

## Example

### Estimation: payload size hi retention size hai

Roz 1,000,000 events par patle 200-byte events lagbhag roz 200 MB aur mote 2,000-byte events lagbhag roz 2 GB hain; 7 din mein lagbhag 1.4 GB banaam 14 GB, replication se pehle. Mote events storage ka faisla hain — numbers se lo. Outbox ko har 100 ms poll karna bhi lagbhag 100 ms tak publish delay jodta hai.

Outbox write asli SQL mein aisi dikhti hai. Yeh page database server nahi chalata, isliye fence ko copy-ready code samjho, live result nahi.

```sql illustrative
BEGIN;
INSERT INTO orders (order_id, user_id, total_paise)
VALUES ('ord_501', 'usr_88', 45000);
INSERT INTO outbox_events (event_id, aggregate_id, event_type, schema_version, payload)
VALUES ('evt_901', 'ord_501', 'OrderPlaced', 2,
        '{"order_id":"ord_501","total_paise":45000}');
COMMIT;
```

### Code mein dual write banaam outbox

Yeh program chaar orders naive dual write se chalata hai, jahan ek publish kho jaata hai, phir outbox se jiska relay ek event duplicate karta hai. Output se pehle dono gap counts guess karo.

```java OutboxDemo.java run
// Dual write can lose an event; an outbox can only duplicate it.
public class OutboxDemo {
    public static void main(String[] args) {
        int[] dualWritePublished = {1, 1, 0, 1}; // order 3 crashed
        int dualGaps = 0;
        for (int published : dualWritePublished) {
            if (published == 0) {
                dualGaps++;
            }
        }
        int outboxRows = 4; // every order committed with its event
        int relayDeliveries = 5; // one crash after publish, resent
        int effectsAfterDedup = outboxRows; // dedup on event_id
        System.out.println("dual write: orders=4, missing events=" + dualGaps);
        System.out.println("outbox: orders=4, missing events=" + (4 - outboxRows));
        System.out.println("outbox relay deliveries=" + relayDeliveries
            + ", effects after dedup=" + effectsAfterDedup);
    }
}
```

**Expected output**

```output
dual write: orders=4, missing events=1
outbox: orders=4, missing events=0
outbox relay deliveries=5, effects after dedup=4
```

Doosra program schema versions 1 aur 2 jaanne wale consumer ko teen events se milata hai: jaana hua version, additive naya version, aur breaking naya version.

```java SchemaCheckDemo.java run
// Ignore additive fields; park breaking versions, never guess.
public class SchemaCheckDemo {
    public static void main(String[] args) {
        int knownVersion = 2;
        int[] versions = {2, 3, 3};
        boolean[] breaking = {false, false, true};
        int accepted = 0;
        int parked = 0;
        for (int i = 0; i < versions.length; i++) {
            if (versions[i] <= knownVersion || !breaking[i]) {
                accepted++; // known, or additive: ignore new fields
            } else {
                parked++; // changed meaning: dead-letter, no guessing
            }
        }
        System.out.println("accepted=" + accepted);
        System.out.println("parked in DLQ=" + parked);
    }
}
```

**Expected output**

```output
accepted=2
parked in DLQ=1
```

## Dry run

Pehla program: flags `1, 1, 0, 1` matlab order 3 commit hua, publish nahi, missing events 1. Outbox ke saath chaaro orders event rows ke saath commit hue: missing 0. Relay ne crash-aur-resend ke baad 5 baar deliver kiya, `event_id` dedup effects 4 rakhta hai. Loss duplication ban gaya — woh failure jise consumers sambhalne ke liye bane hain.

Doosra program: version-2 event jaana hua hai aur accept hota hai. Pehla version-3 event additive hai, isliye tolerant reader naya field ignore karke use accept karta hai. Doosra version-3 event field ka matlab badalta hai, isliye guess ke bajaye DLQ mein park hota hai. Accepted 2, parked 1 — sirf version number ne tay nahi kiya; compatibility ne kiya.

## Common mistakes

- Order commit karke alag call mein publish karna, row bina event wali crash window chhodna.
- Pehle publish karke rollback karna, taaki listeners bhoot order par act karein.
- Command ko event kehna: ek named handler ko act karna hai aur woh mana kar sakta hai, lekin design use broadcast fact jaisa dikhata hai.
- Daava karna ki choreography mein coupling nahi, jab event names, schemas aur ordering assumptions har subscriber ko jodte hain.
- Naye schema version mein field rename ya uska matlab badalna aur purane consumers ko guess karne dena.
- Har event personal data ke saath mota karna, ya har event itna patla ki consumers state ke liye source par toot padein.

## Summary

- **Events, commands, queries alag hain.** Event past-tense fact hai jo subscribe kare uske liye, command ek handler ko act karne ko kehta hai aur mana ho sakta hai, aur query state padhti hai bina badle.
- **Choreography chupchaap couple karti hai.** Conductor na hone se naye listeners aasan hain, lekin workflow subscriptions mein chhupa rehta hai; orchestration order aur atke points ek jagah dikhata hai.
- **Patla banaam mota trade-off hai.** Patle events taaze aur chhote hain lekin callbacks laate hain; carried state callbacks bachata hai lekin purana, bada ho sakta hai aur personal data faila sakta hai. Roz 1M events par 200 B banaam 2,000 B lagbhag roz 200 MB banaam 2 GB hai.
- **Outbox dual-write khaai band karta hai.** Order aur event rows ek transaction mein commit hote hain; relay duplicate kar sakta hai, chupchaap kho nahi sakta, isliye consumers `event_id` par dedup karte hain.
- **Schemas additive badlein ya na badlein.** Envelope version karo, unknown additive fields ignore karo, aur breaking versions ka matlab guess karne ke bajaye unhe park karo.

Aage cqrs-event-sourcing chapter event ke khayal ko aur aage le jaata hai: events ko hi sach ka source rakhna aur unse read models banana.

## Practice

1. Ek system roz 500,000 events nikaalta hai. Patle 300-byte event aur mote 3,000-byte event ke liye 30 din retention ki tulna karo.

:::answer
Patla: 500,000 x 300 bytes = roz 150 MB, guna 30 = 4.5 GB. Mota: 500,000 x 3,000 bytes = roz 1.5 GB, guna 30 = 45 GB. Dono replication se pehle hain, isliye mota chunav das guna storage aur copying khaata hai.
:::

2. Producer `OrderPlaced` mein `total_paise` ko `amount_paise` rename karna chahta hai. Use waise hi ship karna khatarnaak kyun hai, aur surakshit raasta kya hai?

:::answer
Purane consumers `total_paise` padhte hain; rename ke baad woh unhe missing dikhega aur amount zero samjha ja sakta hai ya fail ho sakta hai. Surakshit raasta additive hai: dono fields publish karo, consumers ko naya padhne par deploy karo, phir baad wale version mein purana field bhejna band karo. `schema_version` badhao aur ship se pehle compatibility check karo.
:::

3. Shipping `OrderPlaced` par react karke `ShipmentCreated` nikaalta hai, aur billing rule `ShipmentCreated` par react karke retry ke liye `OrderPlaced` phir nikaalta hai. Kaunsi failure ban rahi hai, aur do guards batao.

:::answer
Event cycle: har reaction doosri ko chalati hai, isliye ek order bina seema events aur load banata hai. Guards mein react karne se pehle state check (sirf tab jab shipped ya billed na ho), event ya order id par dedup, aur per order events par alarm hain. Launch se pehle reaction graph banana loop ko kagaz par pakadta hai.
:::

4. Outbox relay `evt_901` publish karta hai, phir row sent mark karne se pehle crash ho jaata hai. Restart par woh `evt_901` phir publish karta hai. Kya outbox toota hai, aur consumer ko kya karna chahiye?

:::answer
Nahi; woh duplicate design kiya gaya behaviour hai. Outbox guarantee deta hai ki event khoyega nahi, yeh nahi ki woh ek baar deliver hoga. Consumer ko `event_id` par dedup karna chahiye, use apne effect ke saath record karke, taaki doosri delivery skip ho.
:::

## Interview Q&A

:::qa
Event, command, query: antar kaise karte ho?
---
Say: "Event past-tense fact hai, jaise OrderPlaced, jo subscribe kare uske liye ghoshit; woh reject nahi ho sakta kyunki ho chuka hai. Command ek named handler ko act karne ko kehta hai, jaise ShipOrder, aur mana ho sakta hai. Query state padhti hai aur kuch badalti nahi. Shape ka imaandaar naam coupling ko imaandaar rakhta hai."
:::

:::qa
Choreography ya orchestration?
---
Say: "Choreography services ko alag react karne deti hai aur naye listeners bina badlaav jud jaate hain, lekin workflow subscriptions mein implicit rehta hai, isliye atke order ko trace karne mein event ids follow karne padte hain. Orchestration steps aur retry state ek conductor mein rakhta hai, dekhna aasan, lekin woh conductor badlaav ka point hai. Main order aur visibility ki sakhti dekh kar chunta hoon."
:::

:::qa
Dual-write problem kya hai aur outbox use kaise hal karta hai?
---
Say: "Database write aur broker publish ek transaction saajha nahi kar sakte, isliye beech mein crash event kho deta hai ya rollback hue order ki ghoshna kar deta hai. Outbox event ko order wale transaction mein row ki tarah likhta hai, aur relay use baad mein publish karta hai. Loss mumkin duplication ban jaata hai, jise idempotent consumers sambhal lete hain."
:::

:::qa
Patle events ya event-carried state transfer?
---
Say: "Patle events id rakhte hain aur consumers taaza state laate hain, callbacks aur source par load ki keemat par. Carried state snapshot payload mein rakhta hai, isliye consumers source ke bina chalte hain, lekin data purana ho sakta hai, payloads badhte hain, aur personal data failta hai. Main aksar aam zaroori fields ke saath id rakhta hoon."
:::

:::qa
Event schema surakshit roop se kaise badalte ho?
---
Say: "Additive tareeke se: naye optional fields, envelope mein schema version, aur unknown fields ignore karne wale tolerant readers. Field hatana, rename karna ya uska matlab badalna breaking hai, isliye migration ke dauraan dono shapes publish karta hoon aur unknown breaking versions ko guess karne ke bajaye dead-letter queue mein park karta hoon."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [Amazon EventBridge](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html)
2. [Amazon SNS fanout scenarios](https://docs.aws.amazon.com/sns/latest/dg/sns-common-scenarios.html)
3. [PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html)
4. [PostgreSQL logical decoding](https://www.postgresql.org/docs/current/logicaldecoding-explanation.html)
5. [Redis Streams](https://redis.io/docs/latest/develop/data-types/streams/)
6. [JSON media type (RFC 8259)](https://www.rfc-editor.org/rfc/rfc8259.html)

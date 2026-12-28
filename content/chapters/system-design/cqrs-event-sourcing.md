---
title: "CQRS and event sourcing"
slug: cqrs-event-sourcing
section: system-design
description: "Event sourcing append-only fact log ke roop mein, CQRS read projections, snapshot aur replay math, upcasting, projection rebuilds, aur kab dono na use karein."
tags: [cqrs, event-sourcing, projection, snapshot]
code: java
interview:
  prompt: "Auditors want the full history of every wallet, but the balance screen must stay fast. In 90 seconds: when do CQRS and event sourcing earn their complexity here?"
  junior: "I will store every wallet event and rebuild the balance from events whenever it is read. That gives full history, and a separate read table can be added if it gets slow."
  senior: "Append immutable events as the source of truth and project a balance read model, so history and fast reads both exist, accepting projection lag. Replaying 100,000 events at 5 microseconds each costs about 500 ms, so snapshot every 500 events to cap replay near 499 events. Guard concurrent debits with a primary key on aggregate id plus version, upcast old events instead of rewriting them, and handle read-your-writes by reading the aggregate or waiting for the projection sequence after a command."
---

## Why it matters

Passbook sirf aaj ka balance nahi dikhati; woh har deposit aur withdrawal dikhati hai jisne woh balance banaya, isliye har balance samjhaya aur jaancha ja sakta hai. Zyadaatar CRUD tables sirf aakhiri number rakhte hain aur wahan tak ki kahani overwrite kar dete hain.

Event sourcing passbook rakhta hai; CQRS usse padhne ke liye tez views banata hai. Dono audit history aur alag read/write scaling dete hain — keemat hai eventual consistency aur operational complexity. Asli job mein yeh wallets aur ledgers par dikhta hai, jahan "yeh number aaya kaise?" legal ya support ka sawal hota hai.

## Definition

**Event sourcing** state ko immutable facts ke append-only log ke roop mein rakhta hai — `WalletCredited(+100)`, `WalletDebited(-30)`, `WalletCredited(+10)` — balance row overwrite karne ki jagah. Current state events ko fold (replay) karke banta hai: 100 − 30 + 10 = 80. Events past-tense facts hain jo ho chuke hain; aam operation mein woh kabhi update ya delete nahi hote.

**CQRS** (Command Query Responsibility Segregation) write model ko read model se alag karta hai. Commands aggregate par rules jaanchkar events jodte hain; queries **projections** se padhti hain — denormalized tables ya indexes jo async projector event log consume karke banata hai. Dono patterns alag hain: bina event sourcing ke CQRS database changes ko search index tak stream karta hai, aur bina CQRS ke event sourcing aggregates seedha replay karta hai. Dono aksar saath aate hain kyunki event log projections ke liye natural feed hai.

Is chapter ka golden rule: **event log sach hai; har projection ek phenki ja sakne wali, rebuild ho sakne wali view hai.** Projection galat ho toh projector theek karke replay karo. Log galat ho toh neeche kuch nahi bacha sakta — isliye event design hamesha ka design hai.

**Snapshot** jaani hui version par saved aggregate state hai, taaki load poori history ki jagah sirf uske baad ke events replay kare. **Projection lag** hai `log head − last applied sequence`: log head 10 aur projection 7 par lag 3 events hai, jiske dauraan reads thoda purana data dekhte hain.

### Trade-offs: CRUD vs CQRS vs event sourcing

| Row | Plain CRUD | Sirf CQRS | Event sourcing + CQRS |
| --- | --- | --- | --- |
| Sach ka source | Current rows, overwritten | Current rows; read copies derived | Append-only event log |
| Audit / history | Sirf audit tables jodo toh | CRUD jaisa hi | Built in: har fact rakha hai |
| Read scaling | Wahi database reads deta hai | Read store alag scale karta hai | Projections azaadi se scale aur reshape hote hain |
| Consistency | Strong, ek transaction | Reads eventually consistent | Reads eventually consistent |
| Aam galti | Baad mein chahiye history kho dena | Bina read fayde ke lag complexity lena | Simple settings CRUD par use karna |

Kaunsa chunein? Default CRUD rakho. CQRS tab jodo jab read aur write ke shape ya scale sach mein alag hon. Event sourcing tab jodo jab history khud business asset ho — paisa, orders, compliance — aur team schema evolution aur replay operations ko permanent keemat maane.

### Snapshotting aur replay cost

Har command ke liye 100,000 events replay karna barbaadi hai. Maan lo ek event apply karne mein 5 microseconds lagte hain: full replay 100,000 × 5 = 500,000 microseconds, 500 milliseconds hai, command shuru hone se pehle hi. Har 500 events par snapshot worst case mein replay 499 events par rokta hai (agla snapshot banne se just pehle), takreeban 499 × 5 = 2,495 microseconds — lagbhag 200 guna kam kaam. Snapshots cache hain, sach nahi: unki schema version hoti hai, aur aggregate logic badle toh purane snapshots invalidate ya migrate karne padte hain, full replay par girte hue. Bahut jaldi snapshot likhne ki keemat aur storage badhata hai; bahut der se load dheema karta hai. Interval naapa hua tuning knob hai, magic number nahi.

### Event versioning aur upcasting

Events saalon jeete hain, schemas mahino mein badalte hain. Stored events kabhi dobara nahi likhte. Uski jagah **upcaster** purane event ko read time par current shape mein badalta hai: bina currency wala v1 `WalletCredited{amount}` v2 `{amount, currency: "INR"}` banta hai, woh default bharkar jo likhe jaane ke samay sach tha. Upcasters chain bante hain (v1→v2→v3) aur asli purane payloads par test hone chahiye, kyunki galat default har replay ko chupchaap bigaad deta hai. Additive changes aur tolerant readers pasand karo; bina imaandaar default wala breaking change naya event type maangta hai, nakli upcast nahi.

### Eventual consistency aur read-your-writes problem

Command event jodkar laut jaata hai; projection ek pal baad update hota hai. User turant reload karke projection padhe toh uska apna badlaav gayab ho sakta hai — **read-your-writes** problem. Har second 5,000 events aur 50 milliseconds projector delay par lag takreeban 5,000 × 0.05 = 250 events hai, isliye yeh window asli hai, theoretical nahi. Ilaaj, imaandaari ke order mein: naya state command response mein lautao taaki UI turant dikhaye; query ke saath minimum version bhejo aur projection wahan pahunche tab tak thoda ruko ya write side se padho; ya UX ko saaf "processing" states ke aas-paas banao. Read ko strongly consistent batana ek galat jawab hai.

### Projection rebuilds

Log poori history rakhta hai, isliye nayi read view sequence 0 se fresh projection mein replay karke banti hai, phir catch up hone par reads uspar swap hote hain. Rebuild time hisaab hai: 10,000,000 events, har second 5,000 par, 2,000 seconds, takreeban 33 minutes, aur is dauraan naye projection ko live events ke saath bhi chalna hai. Projectors **idempotent** hone chahiye — `last_applied_version` track karo aur redelivered events chhodo — kyunki delivery at-least-once hai (yeh delivery-guarantees chapter mein seekhoge). Double-apply karne wala rebuild, bina rebuild se bura hai.

### GDPR aur deletion: imaandaar tension

Immutable logs aur "right to erasure" ulta kheench-te hain, aur ulta batana beimaani hai. Aam ilaaj **crypto-shredding** hai: personal fields ko per-user key se encrypt karo jo log ke bahar rahe; key delete karne se woh fields padhne layak nahi rehte, event structure aur amounts bache rehte hain. Lekin copies projections, search indexes, snapshots, aur backups mein bhi rehti hain, aur har ek ko wahi ilaaj ya retention kahani chahiye. Personal data events se bilkul bahar rakhna — reference id events mein, personal data deletable store mein — iska bahut hissa taal deta hai, keemat yeh ki events self-contained nahi rehte. Regulator ko kya manzoor hoga, yeh legal sawal hai, engineering slogan nahi.

### Failure modes aur unke ilaaj

**Non-idempotent projector.** Redelivered debit do baar apply hota hai aur balances bhatakte hain. Ilaaj: event aur checkpoint ek transaction mein apply karo, version se keyed; `last_applied_version` par ya usse neeche ka sab chhodo.

**Concurrent commands.** Do debits dono version 9 padhkar version 10 jodte hain. Ilaaj: `(aggregate_id, version)` par primary key ek insert fail kar deta hai; haarne wala reload karke, phir jaanchkar, retry ya reject karta hai — optimistic concurrency, network par pakda lock nahi.

**Snapshot/schema drift.** Aggregate logic badalta hai lekin purane snapshots naye matlab ke saath chupchaap load hote hain. Ilaaj: snapshots version karo, logic badle toh invalidate karo, aur full replay ko hamesha-sahi fallback rakho.

**Kab NA use karein.** Bina audit zaroorat wala simple CRUD, chhoti teams, ya har jagah strongly-consistent read-after-write: event sourcing lag, upcasters, rebuild operations, aur deletion takleef jodta hai us history ke liye jo koi padhega nahi. Wahan mana karna senior judgment hai, agyaanta nahi.

## Example

### Estimation: storage aur lag

Har din 1,000,000 events, har ek 300 bytes, log har din 300 MB badhta hai, saal mein takreeban 110 GB, indexes aur replication se pehle. Har second 5,000 events aur 50 milliseconds delay par projection lag takreeban 250 events hai; events mein lag tabhi matlab rakhta hai jab use user ke mehsoos kiye samay mein badlo.

### Code mein replay, snapshot, aur lag

Yeh program lesson events fold karta hai, doosre ke baad snapshot leta hai, aur projection lag nikalta hai. Pehle guess karo: snapshot mein balance kitna hai?

```java EventReplayDemo.java run
// Fold events to state; snapshot skips the early history.
public class EventReplayDemo {
    public static void main(String[] args) {
        int[] events = {100, -30, 10};
        int balance = 0;
        int snapshotBalance = 0;
        for (int i = 0; i < events.length; i++) {
            balance += events[i];
            System.out.println("after event " + (i + 1) + " balance = " + balance);
            if (i == 1) {
                snapshotBalance = balance;
                System.out.println("snapshot at version 2, balance = " + snapshotBalance);
            }
        }
        int fromSnapshot = snapshotBalance + events[2];
        System.out.println("replay from snapshot = " + fromSnapshot);
        int logHead = 10;
        int lastApplied = 7;
        System.out.println("projection lag = " + (logHead - lastApplied) + " events");
    }
}
```

**Expected output**

```output
after event 1 balance = 100
after event 2 balance = 70
snapshot at version 2, balance = 70
after event 3 balance = 80
replay from snapshot = 80
projection lag = 3 events
```

Doosra program bataye assumptions par snapshot aur rebuild ka hisaab karta hai.

```java SnapshotMathDemo.java run
// Replay cost with and without snapshots; projection rebuild time.
public class SnapshotMathDemo {
    public static void main(String[] args) {
        int totalEvents = 100000;
        int microsPerEvent = 5;
        int snapshotEvery = 500;
        int fullReplayMicros = totalEvents * microsPerEvent;
        int worstReplayEvents = snapshotEvery - 1;
        int worstReplayMicros = worstReplayEvents * microsPerEvent;
        System.out.println("full replay = " + fullReplayMicros + " us = " + (fullReplayMicros / 1000) + " ms");
        System.out.println("worst replay after snapshot = " + worstReplayEvents + " events = " + worstReplayMicros + " us");
        int rebuildEvents = 10000000;
        int projectorRate = 5000;
        System.out.println("rebuild seconds = " + (rebuildEvents / projectorRate));
    }
}
```

**Expected output**

```output
full replay = 500000 us = 500 ms
worst replay after snapshot = 499 events = 2495 us
rebuild seconds = 2000
```

## Dry run

Fold karna: 0 se shuru, +100 se 100, −30 se 70, aur snapshot version 2 ko balance 70 par bachata hai. Aakhiri event +10 shuru se 80 deta hai, aur snapshot replay wahi 70 + 10 = 80 nikalta hai, teen ki jagah ek event apply karke. Projection lag 10 − 7 = 3 events hai: teen facts log mein hain jo readers abhi dekh nahi sakte.

Math program mein 100,000 events, har ek 5 microseconds, 500,000 microseconds, 500 milliseconds sirf replay hai. Har 500 par snapshot ho toh worst load 499 events, 2,495 microseconds replay karta hai — ab load time total history nahi, snapshot interval rokta hai. 10,000,000 events par projection rebuild, har second 5,000 par, 2,000 seconds leta hai, isliye rebuild aakhir mein swap wala planned operation hai, incident ke beech dabane wala button nahi.

## Common mistakes

- CQRS aur event sourcing ko ek atoot pattern maan-na; har ek doosre ke bina chalta hai.
- Events ko commands ya mutable state ("BalanceSetTo80") likhna, facts ki jagah, kahani khokar.
- Projector jo redelivered events do baar apply kare kyunki woh `last_applied_version` kabhi jaanchta nahi.
- Bina read-your-writes plan ke eventually consistent projection se turant reads ka vaada karna.
- Schema badle toh stored events edit karna, upcaster likhne ki jagah.
- Plain CRUD par event sourcing apnana aur bina use history ke liye lag, rebuild, aur deletion keemat dena.

## Summary

- **Log sach hai.** Immutable facts state mein fold hote hain; projections phenki ja sakne wali views hain.
- **CQRS models baantta hai.** Commands jaanchkar jodte hain; queries denormalized projections padhti hain.
- **Snapshots replay rokte hain.** Har 500 events worst replay 499 events par rokta hai, bataye rate par takreeban 2.5 ms.
- **Upcast karo, dobara mat likho.** Purane events read time par badalte hain; galat defaults har replay bigaadte hain.
- **Lag UX problem hai.** Read-your-writes ko returned state, minimum versions, ya imaandaar processing states chahiye.

Aage chat chapter fan-out aur ordering ke khayal messaging at scale par lagata hai.

## Practice

1. Wallet ke events +250, −40, −60, +15 hain, doosre event ke baad snapshot hai. Snapshot balance aur final balance kitne hain, aur snapshot replay kitne events apply karta hai?

:::answer
Snapshot balance 250 − 40 = 210 hai. Final balance 210 − 60 + 15 = 165 hai. Snapshot se replay aakhiri 2 events apply karta hai, saare 4 nahi.
:::

2. Aggregate ke 50,000 events hain, ek apply karne mein 4 microseconds lagte hain, aur snapshots har 1,000 events par bante hain. Full replay ko worst-case snapshot replay se compare karo.

:::answer
Full replay 50,000 × 4 = 200,000 microseconds, 200 milliseconds hai. Snapshot ke baad worst case 999 events replay karta hai: 999 × 4 = 3,996 microseconds, takreeban 4 milliseconds.
:::

3. Naye projection ko 3,000,000 events par rebuild karna hai aur projector har second 6,000 events sambhalta hai. Rebuild kitni der lega, aur is beech use aur kya karna hai?

:::answer
3,000,000 / 6,000 = 500 seconds, takreeban 8 minutes 20 seconds. Is beech use rebuild ke dauraan aane wale live events bhi lene hain, aur reads tabhi swap hote hain jab woh catch up kar le.
:::

4. User profile naam badalta hai, turant reload karta hai, aur purana naam dekhta hai. Problem ka naam aur do ilaaj batao.

:::answer
Eventually consistent projection ke khilaf read-your-writes, jisne event abhi apply nahi kiya. Updated state command response mein lautao turant dikhane ke liye, ya query ke saath minimum version bhejo taaki read thoda ruke ya write side par gir jaaye.
:::

5. Settings service har user ke teen toggles rakhti hai, koi changes audit nahi karta, aur reads writes ko turant dikhayein. Kya use event sourcing use karna chahiye? Kyun?

:::answer
Nahi. Rakhne layak history nahi hai, aur event sourcing projection lag, upcasters, rebuild operations, aur deletion complexity jodega. Ek transaction wala plain CRUD asli zarooraton se mel khaata hai.
:::

## Interview Q&A

:::qa
Kya CQRS aur event sourcing ek hi cheez hain?
---
Say: "Nahi, yeh alag patterns hain jo saath achhe chalte hain. CQRS write aur read models baantta hai; event sourcing current state ki jagah facts rakhta hai. Main sirf CQRS ke liye database changes search index tak stream kar sakta hoon, ya bina projections ke aggregates replay kar sakta hoon, lekin projections ko khilata event log aam combination hai."
:::

:::qa
Snapshots replay cost kaise badalte hain?
---
Say: "Bina snapshots ke load poori history replay karta hai — 100,000 events, har ek 5 microseconds, 500 milliseconds hai. Har 500 events par snapshot replay 499 events par rokta hai, takreeban 2.5 milliseconds, isliye load time total history par nahi, interval par hai. Snapshots versioned cache hain; full replay fallback rehta hai."
:::

:::qa
Event schema changes kaise sambhalte ho?
---
Say: "Stored events kabhi dobara nahi likhte. Upcaster purane payloads ko read time par current shape mein badalta hai, sirf woh defaults bharkar jo event likhe jaane par sach the. Imaandaar default na ho toh main conversion nakli karne ki jagah naya event type laata hoon."
:::

:::qa
Projections ke saath read-your-writes kaise suljhate ho?
---
Say: "Main maanta hoon projection peeche hai — har second 5,000 events aur 50 milliseconds delay par takreeban 250 events. Phir main naya state command response mein lautata hoon, ya minimum version bhejta hoon taaki reads rukein ya write side par girein. Async projection se strong consistency ka vaada main kabhi nahi karta."
:::

:::qa
Projection surakshit rebuild kaise karte ho?
---
Say: "Log ko sequence zero se fresh projection mein replay karo jabki woh live events bhi leta rahe, phir catch up par reads swap karo — 10 million events, har second 5,000 par, takreeban 33 minutes. Projector idempotent hai, last applied version checkpoint karke, isliye redelivery double-apply kabhi nahi karta."
:::

:::qa
Immutable log se personal data kaise delete karte ho?
---
Say: "Imaandaari se, yeh tension hai, suljha checkbox nahi. Crypto-shredding personal fields ko log ke bahar per-user key se encrypt karta hai, isliye key delete karne se woh padhne layak nahi rehte, lekin projections, indexes, snapshots, aur backups ko wahi ilaaj chahiye. Personal data events se bahar rakhna iska bahut hissa taal deta hai, aur legal manzoori tay karti hai."
:::

## Problems

Is course ke peeche ke official docs:

1. [Amazon DynamoDB Streams](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html)
2. [Amazon Kinesis Data Streams](https://docs.aws.amazon.com/streams/latest/dev/key-concepts.html)
3. [PostgreSQL write-ahead logging (WAL)](https://www.postgresql.org/docs/current/wal-intro.html)
4. [Redis Streams consumer groups](https://redis.io/docs/latest/develop/data-types/streams/)
5. [Amazon SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
6. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

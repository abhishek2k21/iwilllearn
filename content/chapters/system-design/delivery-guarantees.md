---
title: Delivery guarantees
slug: delivery-guarantees
section: system-design
description: "Khoya acknowledgement khoye message jaisa dikhta hai, isliye retry duplicate karta hai aur retry na karna kho deta hai. At-least-once ke saath idempotent consumer production default hai; exactly-once asal mein effectively-once hai, dedup window tak seemit."
tags: [delivery, retry, idempotency, dedup]
code: java
interview:
  prompt: "A payment message times out after the debit may have committed. In 90 seconds: do you retry, and how do you promise the customer is charged exactly once in effect?"
  junior: "I will retry the message until the broker confirms delivery, because losing a payment is worse. The broker's exactly-once feature should prevent duplicate charges."
  senior: "A lost ack looks identical to a lost message, so I choose at-least-once delivery plus an idempotent consumer: 1 send and 2 retries can deliver 3 times, but recording the message id in the same transaction as the debit makes the effect happen once. The dedup window is the real scope, so its TTL must outlive retention and DLQ replay; at a million messages a day and 64 bytes per key, 30 days is about 1.92 GB before overhead. External effects go after commit with the provider idempotency key."
---

## Why it matters

Courier darwaza khatkhatata hai, parcel deta hai, aur signature maangta hai. Signature wali slip wapas aate hue kho jaaye toh bhejne wala nahi jaan sakta ki parcel pahuncha ya gayab ho gaya. Dobara bhejna do parcel ka risk hai; kabhi na bhejna zero ka. Har message system isi uncertainty mein rehta hai, kyunki acknowledgement bhi message ki tarah kho sakta hai.

Isliye design ka sawaal kabhi "kya yeh exactly ek baar pahunchega?" nahi hota. Sawaal hai "kaunsi failure pasand hai, loss ya duplication, aur use kaun sambhalega?" Paisa kabhi do baar nahi chalna chahiye; ek sample metric girna aam taur par chalega. Interviewer yahi trade-off saaf shabdon mein sunta hai. Asli job mein yeh payments, emails, webhooks aur har retry button mein dikhega jo aap kabhi jodoge.

## Definition

Delivery guarantee batati hai ki sender aur consumer ke beech message ke saath kya ho sakta hai. At-most-once matlab message ek baar try hoga aur kho sakta hai, lekin duplicate nahi hoga. At-least-once matlab sender acknowledgement milne tak retry karta hai, isliye message pahunchna chahiye, lekin ek se zyada baar aa sakta hai. Exactly-once delivery unreliable network par transport akele vaada nahi kar sakta; production systems effectively-once banate hain: at-least-once delivery ke saath aisa consumer jo duplicates pehchaane aur side effect sirf ek baar kare.

Chhota example: ek send aur timeout ke baad ek retry usi message ki do deliveries bana sakte hain. Consumer message id ko debit wale transaction mein record kare toh doosri delivery pehchaan kar skip hogi: deliveries 2, debits 1.

### Teen guarantees, ek table

| Row | At-most-once | At-least-once | Effectively-once |
| --- | --- | --- | --- |
| Mechanism | Ek baar bhejo, retry = 0, kaam se pehle ack | Timeout par retry, kaam commit ke baad ack | At-least-once ke saath effect ke saath dedup key check |
| Loss ka risk | Haan: drop ya crash message kho deta hai | Kam: ack, DLQ ya retention khatam hone tak retries | At-least-once jaisa hi |
| Duplicate ka risk | Retries se nahi | Haan: 1 send + 1 retry do baar deliver kar sakta hai | Deliveries duplicate hoti hain; dedup window ke andar side effects nahi |
| Keemat | Sabse sasta; koi state nahi | Retries, duplicate handling | Dedup store, stable ids, transactional check |
| Kab use karein | Sample metrics, heartbeats, loss chal sakne wali telemetry | Emails, indexing, notifications, zyadaatar jobs | Payments, inventory, ledger entries |
| Aam galti | 1 attempt ko processing ka saboot maan-na | Redelivery par do baar charge karne wala handler | Daava karna ki broker akele yeh deta hai |

Kaunsa chunein? Idempotent consumer ke saath at-least-once production default hai. At-most-once par tabhi utro jab loss sach mein be-nuksaan ho, aur effectively-once ki keemat wahan do jahan duplicate effect paisa ya correctness khaata hai.

### Transport akele exactly-once kyun nahi de sakta

Sender ki problem jaankari ki hai, mehnat ki nahi. Timeout ke baad do duniya ek jaisi dikhti hain: message kho gaya, ya message pahuncha aur acknowledgement kho gaya. Retry pehli duniya theek karta hai aur doosri mein duplicate karta hai; retry na karna ulta karta hai. Broker ke bahar ke effect ke liye koi broker feature yeh ambiguity nahi hatata, kyunki broker aapke database debit aur apne acknowledgement ko ek saath atomically commit nahi kar sakta.

Broker features apne scope ke andar madad karte hain. FIFO queue ka deduplication window kuch minutes duplicate sends rokta hai; streaming platform ke transactions read-process-write ko us platform ke andar atomic bana sakte hain (yeh kafka-streams chapter mein seekhoge). Dono transaction ke bahar bheji email ya bulayi payment API ko nahi sambhalte. Scope har baar bolo: exactly-once kahan, kis effect ke liye, kis window ke andar.

### Ack ka samay failure tay karta hai

Consumer kaam karne se pehle acknowledge kare aur phir crash ho jaaye toh broker message bhool chuka hai: brochure kuch bhi kahe, yeh at-most-once behaviour hai. Consumer kaam commit karke acknowledge kare aur ack pahunchne se pehle crash ho jaaye toh broker redeliver karega: at-least-once, aur handler dobara chalne ke liye surakshit hona chahiye. Producer par bhi yahi hai: jiske acknowledgement ka timeout hua, us send ko retry karna message do baar daal sakta hai, isliye producer ko retries ke paar tikne wali stable message id chahiye, har attempt par nayi id nahi.

Queue mein har message ek competing consumer ko milta hai (queues chapter); pub/sub mein har subscription ko apni copy aur apna retry raasta milta hai. Guarantee ka sawaal har raaste par wahi hai: kya yeh raasta kho sakta hai, duplicate kar sakta hai, aur kya yeh consumer duplicates skip karta hai?

### Dedup store aur uski window

Effectively-once deduplication store par khada hai: processed message ids ki table, unique constraint ke saath. Consumer id insert karta hai aur effect ek hi database transaction mein karta hai. Insert conflict kare toh yeh delivery duplicate hai: effect skip karo aur acknowledge karo. Insert aur effect saath commit hone chahiye; pehle id record karke debit se pehle crash hona effect kho dega aur daava karega ki woh ho gaya.

Store ids hamesha nahi rakh sakta, isliye entries TTL ke baad expire hoti hain — aur wahi window guarantee ki imaandaar seema hai. Window ke andar ki redelivery sambhal jaati hai; expiry ke baad ka replay, jaise saat din ke TTL ke saamne das din baad dobara chalaya dead-letter message, effect phir chala deta hai. TTL sabse lambe mumkin redelivery horizon se bada rakho: broker retention, retry schedule, aur apni DLQ replay aadat (yeh backpressure-dlq chapter mein seekhoge). Key bhi soch kar chuno: producer ki di stable message id, payload ka hash nahi, kyunki do sahi ek-jaise payments takraayenge aur doosra galti se skip hoga.

### Failure modes aur unke ilaaj

**Success ke baad acknowledgement kho gaya.** Kaam commit hua, ack gayab, broker redeliver karta hai. Ilaaj: effect wale transaction mein dedup check, taaki dohraav skip ho.

**Dedup record hua, effect kho gaya.** Id ek transaction mein, debit doosre mein, beech mein crash. Ilaaj: dono ke liye ek transaction, ya outbox-jaisa record (event-driven chapter) taaki daava aur effect saath commit hon.

**Har retry par nayi key.** Har attempt naya message lagta hai, dedup kabhi chalta hi nahi. Ilaaj: id producer par ek baar banao aur retries mein wahi rakho; external APIs ko bhi wahi idempotency key do.

**Replay horizon se chhota TTL.** Dedup entries expire hone ke baad replay hua DLQ message effect do baar karta hai. Ilaaj: retention aur replay aadat se lamba TTL, aur replay runbook mein chetaavni.

**Transaction ke bahar external effect.** Debit dedup ho gaya lekin confirmation email commit se pehle chali gayi, retry use phir bhejta hai. Ilaaj: external effects commit ke baad recorded intent se bhejo, jahan provider idempotency key de wahan use karo; jahan na de, message aisa banao ki dohraav be-nuksaan ho.

**Poison message hamesha retry.** Bina seema at-least-once hamesha fail hone wale message par ghoomta hai. Ilaaj: maximum retries ke baad DLQ, alarm ke saath.

## Example

### Estimation: deliveries, effects, dedup storage

Attempts hisaab hain: 1 send aur 2 retries matlab 3 deliveries tak, aur dedup na ho toh 3 effects tak; dedup ho toh phir bhi 1 effect. Storage bhi hisaab hai: roz 1,000,000 messages aur per stored key lagbhag 64 bytes par 30 din ki dedup entries lagbhag 1.92 GB raw key data hai, index aur row overhead se pehle, jo asal mein kaafi aur jodta hai. Ise floor bolo, vaada nahi.

Consumer taraf asli SQL aisi dikhti hai. Yeh page database server nahi chalata, isliye fence ko copy-ready code samjho, live result nahi.

```sql illustrative
BEGIN;
INSERT INTO processed_messages (message_id) VALUES ('msg_42')
ON CONFLICT (message_id) DO NOTHING;
-- Apply the debit only if the insert added 1 row.
COMMIT;
```

### Code mein retries

Yeh program teen guarantees par deliveries aur effects ginta hai. Output se pehle at-least-once wali line guess karo.

```java DeliveryDemo.java run
// Retries trade loss for duplication; dedup absorbs duplication.
public class DeliveryDemo {
    public static void main(String[] args) {
        int sends = 1;
        int retries = 2;
        int atMostDeliveries = sends; // retry = 0, loss possible
        int atLeastDeliveries = sends + retries; // ack lost twice
        int effectsWithDedup = 1; // msg_42 recorded once
        System.out.println("at-most-once: attempts=" + atMostDeliveries
            + ", loss possible");
        System.out.println("at-least-once: deliveries=" + atLeastDeliveries
            + ", effects without dedup=" + atLeastDeliveries);
        System.out.println("effectively-once: deliveries=" + atLeastDeliveries
            + ", effects with dedup=" + effectsWithDedup);
    }
}
```

**Expected output**

```output
at-most-once: attempts=1, loss possible
at-least-once: deliveries=3, effects without dedup=3
effectively-once: deliveries=3, effects with dedup=1
```

Doosra program dedup window ka kinara dikhata hai: wahi message din 10 par replay, 7-din aur 30-din TTL ke saamne.

```java DedupWindowDemo.java run
import java.util.HashMap;
import java.util.Map;

// A duplicate is absorbed only inside the dedup window.
public class DedupWindowDemo {
    static int effectsAfterReplay(int ttlDays, int replayDay) {
        Map<String, Integer> processed = new HashMap<>();
        processed.put("msg_42", ttlDays); // expiry day
        int effects = 1; // first delivery applied the debit
        Integer expiry = processed.get("msg_42");
        boolean absorbed = expiry != null && replayDay <= expiry;
        if (!absorbed) {
            effects++; // entry expired: debit runs again
        }
        return effects;
    }

    public static void main(String[] args) {
        System.out.println("replay day 3, TTL 7: effects="
            + effectsAfterReplay(7, 3));
        System.out.println("replay day 10, TTL 7: effects="
            + effectsAfterReplay(7, 10));
        System.out.println("replay day 10, TTL 30: effects="
            + effectsAfterReplay(30, 10));
    }
}
```

**Expected output**

```output
replay day 3, TTL 7: effects=1
replay day 10, TTL 7: effects=2
replay day 10, TTL 30: effects=1
```

## Dry run

Pehla program: bina retry ek send ek attempt hai, aur woh attempt kho jaaye toh uske peeche kuch nahi — at-most-once. Do retries jodne se 3 deliveries tak hoti hain, kyunki har timeout khoye message ke bajaye khoya acknowledgement chhupa sakta hai. Dedup na ho toh effect teen baar chal sakta hai; message id transactionally record ho toh deliveries teen rehti hain lekin effects ek. Deliveries aur effects ka yahi antar poora lesson hai.

Doosra program: `msg_42` din 0 par process hua, expiry day TTL ke barabar. 7-din TTL ke saamne din 3 ka replay entry zinda paata hai, effects 1 rehta hai. Din 10 ka replay 7-din entry expire paata hai, check naye jaisa guzarta hai, aur effects 2 ho jaata hai — guarantee window ke saath khatam ho gayi. Wahi din-10 replay 30-din TTL ke saamne sambhal jaata hai, effects 1. Broker mein kuch nahi badla; sirf window badli.

## Common mistakes

- Daava karna ki broker end to end exactly-once delivery deta hai, bina effect aur dedup window ka naam liye.
- Kaam commit hone se pehle acknowledge karna, phir system ko at-least-once kehna.
- Dedup id record karna aur effect alag transactions mein karna.
- Har producer retry par nayi message id banana, taaki duplicates naye lagein.
- Dedup TTL broker retention aur DLQ replay aadat se chhota rakhna.
- Payload hash ko dedup key banana, taaki do sahi ek-jaise requests takraayein.

## Summary

- **Timeouts ambiguous hote hain.** Khoya message aur khoya acknowledgement ek jaise dikhte hain, isliye retry duplication ka aur retry na karna loss ka risk hai; koi transport yeh chunav nahi hatata.
- **At-most-once** ek baar try karta hai (1 send, 0 retries) aur message kho sakta hai; yeh sirf loss chal sakne wali telemetry ke liye hai.
- **At-least-once** retry karta hai (1 send + 2 retries = 3 deliveries tak) aur production default hai, handlers ke dobara chalne ke liye surakshit hone ke saath.
- **Effectively-once** at-least-once ke saath idempotent consumer hai: dedup id aur effect ek transaction mein, deliveries 3 aur effects 1.
- **Window guarantee ka kinara hai.** Dedup entries expire hoti hain; din-10 replay 7-din TTL ko hara deta hai aur 30-din TTL mein sambhal jaata hai, isliye window replay horizon se badi rakho.

Aage kafka-streams chapter ek log dikhata hai jahan offsets, partitions aur transactions ek platform ke andar in guarantees ko tang karte hain — aur jahan woh uski seema par ruk jaati hain.

## Practice

1. Producer 1 initial send aur timeouts ke baad 4 retries tak karta hai. Kitni deliveries mumkin hain, aur sahi dedup check ke saath kitne effects?

:::answer
1 + 4 = 5 deliveries tak, kyunki har timeout khoya acknowledgement ho sakta hai. Message id effect wale transaction mein record ho toh effects 1 rehta hai; baaki chaar deliveries pehchaan kar skip hoti hain.
:::

2. Ek system roz 2,000,000 messages process karta hai aur per dedup key lagbhag 100 bytes rakhta hai. 14-din TTL ke liye raw dedup storage ka andaaza lagao.

:::answer
2,000,000 x 100 bytes = roz 200 MB, guna 14 din = 2.8 GB raw key data. Row aur index overhead ginne par asli storage zyada hoga, isliye 2.8 GB ko floor bolo.
:::

3. Dedup TTL 24 ghante hai. Operator teen din baad dead-letter message replay karta hai aur customer do baar charge hota hai. Kya fail hua, aur do ilaaj kya hain?

:::answer
Dedup entry 24 ghante baad expire ho gayi, isliye replay naya message laga. TTL replay horizon se lamba karo, aur DLQ replay mein purane messages dobara chalane se pehle age ya original message id check karo.
:::

4. Saathi amount aur account ke hash par dedup karta hai, aur customer ka doosra sahi utne hi amount ka payment skip ho jaata hai. Kya galat hua?

:::answer
Key payload ko pehchaanti hai, message ko nahi. Do sahi ek-jaise payments ka hash ek hota hai, isliye doosra duplicate lagta hai. Stable producer-assigned message id use karo, ek baar banayi aur retries mein wahi rakhi.
:::

## Interview Q&A

:::qa
At-most-once banaam at-least-once: asli antar kya hai?
---
Say: "At-most-once ek baar try karta hai aur message kho sakta hai, lekin duplicate nahi karta. At-least-once timeouts ke baad retry karta hai, isliye ek send aur ek retry do baar deliver kar sakte hain, aur handler dobara chalne ke liye surakshit hona chahiye. Chunav yeh hai ki kaunsi failure pasand hai: loss ya duplication."
:::

:::qa
Exactly-once asal mein kaise banate ho?
---
Say: "Main exactly-once delivery ka daava nahi karta; khoya acknowledgement use broker ke bahar ke effects ke liye saabit karna namumkin banata hai. Main effectively-once banata hoon: at-least-once delivery ke saath idempotent consumer jo message id effect wale transaction mein record karta hai, taaki dedup window ke andar duplicate deliveries ek effect dein."
:::

:::qa
Transport akele guarantee kyun nahi de sakta?
---
Say: "Timeout ke baad sender khoye message aur khoye acknowledgement mein antar nahi kar sakta. Retry ek duniya mein duplicate karta hai, retry na karna doosri mein kho deta hai. Aur broker apna acknowledgement mere database debit ke saath atomically commit nahi kar sakta, isliye consumer ko yeh khaai bharni padti hai."
:::

:::qa
Dedup TTL kaise chunte ho?
---
Say: "Sabse lambe redelivery horizon se lamba: broker retention, retry schedule, aur hum dead-letter messages kitni der baad replay kar sakte hain. Expiry ke baad ka replay effect phir chalata hai, isliye TTL guarantee ka hissa hai. Main uski storage ka andaaza bhi lagata hoon, lagbhag roz ke messages guna key size guna TTL din."
:::

:::qa
Achhi dedup key kya hoti hai?
---
Say: "Producer ki ek baar di stable id jo har retry par wahi rahe, aur external APIs ko bhi wahi idempotency key jaaye. Payload hash nahi, kyunki do sahi ek-jaise payments takraayenge, aur har attempt par nayi id nahi, kyunki phir duplicates naye lagenge."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [Amazon SQS standard queues aur at-least-once delivery](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues.html)
2. [Amazon SQS dead-letter queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)
3. [PostgreSQL INSERT aur ON CONFLICT](https://www.postgresql.org/docs/current/sql-insert.html)
4. [HTTP idempotent methods (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [Redis Streams consumer groups](https://redis.io/docs/latest/develop/data-types/streams/)
6. [Amazon SNS message delivery retries](https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html)

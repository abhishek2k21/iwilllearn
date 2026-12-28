---
title: "Delivery teen tarah"
slug: kafka-delivery
section: nosql-kafka
description: "Commit pehle ho to message kho sakta hai. Kaam pehle ho to message dohra sakta hai. Doosri baar wahi payment id ignore hoti hai."
tags: ["kafka", "delivery", "commit", "idempotent"]
code: none
template: concept
interview:
  prompt: "A payment consumer crashes after charging the card but before committing the offset, and the message returns. In 90 seconds: which delivery guarantee do you pick and how do you stop a double charge?"
  junior: "I will enable exactly-once in Kafka and auto-commit, so each payment is processed one time only and no duplicate charge can happen."
  senior: "For payments I pick at-least-once: enable.auto.commit false, do the work, then commitSync, because committing first can lose a payment on crash. The redelivery is made harmless by an idempotent effect: the payment id is a primary key in the database, so the second delivery finds pay-12 already charged and returns, unlike an in-process set that dies on crash. Producer side uses acks all with min.insync.replicas 2 of 3 so a leader loss cannot drop acknowledged writes, and Kafka exactly-once covers Kafka-to-Kafka, not your external database charge."
---

## Why it matters

Consumer message padh kar payment likhta hai aur phir offset commit karta hai. Agar commit pehle ho jaaye aur process crash ho, to message kho jaata hai; aur agar kaam pehle ho aur commit se pehle crash aaye, to message dubara aa sakta hai—tab `pay-12` par paise dubara nahi katne chahiye. Interviews mein at-most-once, at-least-once, aur idempotent processing ke baare mein poocha jaata hai, aur asli kaam mein producer `acks=all` rakhta hai jabki consumer kaam poora hone ke baad hi `commitSync` call karta hai.

Asli job mein: ek payment consumer pehle charge karta hai, baad mein commit karta hai, aur repeat hue payment ID ko ignore kar deta hai.

## Definition

Ek courier socho jise signature chahiye. Parcel kholne se pehle sign kar do to samaan kho sakta hai; pehle kholo aur baad mein sign karo to courier do baar aa sakta hai. Delivery semantics wahi choice hai: offset kaam se pehle commit karo, ya kaam pehle karo aur repeat accept karo.

Delivery ka matlab hai ki kisi message ka asar kitni baar hota hai. *At-most-once* mein commit pehle hota hai, isliye crash hone par message kho sakta hai par dubara nahi aata; *at-least-once* mein kaam pehle hota hai, isliye commit ka order use nahi khota, par woh repeat ho sakta hai aur retention use expire bhi kar sakta hai; aur *idempotent* effect ka matlab hai ki doosri delivery par koi naya kaam nahi hota.

Chhote example se samjhein: pehli delivery `pay-12` ko likhti hai, jabki doosri delivery mein wahi ID pehle se milti hai aur ignore kar di jaati hai.

## How it works

### Commit ka order

`enable.auto.commit=true` rakhne par `poll` ke baad offset khud commit ho jaata hai, aksar kaam khatam hone se pehle—agar us beech crash ho to message kho jaata hai, jo at-most-once behavior hai. `enable.auto.commit=false` se auto-commit band ho jaata hai taaki aap pehle payment likhein aur phir `commitSync` chalayein. Agar `commitSync` se pehle crash hota hai, to broker restart par wahi offset dubara bhejta hai—yahi at-least-once hai, jahan message repeat ho sakta hai par khota nahi.

Producer side par `acks=all` tab tak wait karta hai jab tak leader aur replicas message likh na lein. Wahin `acks=0` producer ko turant chhod deta hai aur message broker tak pahunche bina kho sakta hai, isliye paise wale topic par hamesha `acks=all` rakhein.

### Doosri baar ignore

Kyunki at-least-once mein duplicates aa sakte hain, consumer `pay-12` jaisi IDs ko ek set ya database ki primary key mein yaad rakhta hai. Doosri delivery par jab wahi key milti hai to effect skip kar diya jaata hai—pehli baar payment charge hoti hai, aur doosri baar method bina kuch kiye return kar jaata hai. Yahi idempotency hai. Broker ka "exactly-once" wada bhi aapke database commit se juda hota hai; sirf Kafka ki setting database ko do baar likhne se nahi rok sakti.

Spring mein yeh dono flags `enable-auto-commit: false` aur `acks: all` hain, aur Java consumer database write safal hone ke baad `commitSync` call karta hai.

| | At most once | At least once | Idempotent effect |
| --- | --- | --- | --- |
| Kya hai | Commit pehle | Kaam pehle | Doosri baar koi naya kaam nahi |
| Syntax | auto commit true | `commitSync` kaam ke baad | payment id yaad rakho |
| Kab use karo | Loss theek ho | Loss theek na ho | Paise, stock |
| Speed ya memory | Kam wait | Duplicate ho sakta hai | Ek key ka store |
| Common pitfall | Payment kho dena | Do baar kaatna | Sirf Kafka setting par bharosa |

Kaun sa chunein? Payment par at-least-once rakhein aur payment ID se duplicate retries ko ignore karein.

Poore batch ke records likh jaane ke baad ek baar `commitSync` chalana theek rehta hai; har ek record par commit karne se broker par load badhta hai, halanki crash window chhota ho jaata hai. Yahan `poll` ka 200 ms timeout sirf sample ke liye hai—production mein yeh load ke hisaab se set hota hai. `seen` set ko database ki unique key jaise `payments(id primary key)` se badal dein, taaki doosri insert fail ho aur wahi duplicate ko rok de. Kafka aur database transaction ko ek saath jodna alag aur bhari design hai; is chapter ka niyam seedha hai: pehle ledger likhein, phir offset commit karein, aur key se duplicate rokein—ulta order message kho deta hai. Agar processing mein zyada time lage aur `max.poll.interval.ms` paar ho jaaye, to consumer group rebalance ho kar message doosre worker ko de sakta hai, isliye batches ko chhota rakhein.

### acks, ISR aur min.insync.replicas: durability ka hisaab

Har partition ka ek leader replica hota hai aur baaki follower replicas hote hain. Jo followers pakde hue hain, woh in-sync replicas yani ISR banate hain. Producer ki `acks` setting tay karti hai ki leader kis ka wait karega: `acks=0` kisi ka wait nahi karta, isliye broker ya network failure par message chup-chaap kho sakta hai. `acks=1` sirf leader ka wait karta hai; leader followers ke copy karne se pehle mar jaaye to bina us record wala naya leader chun liya ja sakta hai aur acknowledged message kho jaata hai. `acks=all` ISR mein maujood har replica ka wait karta hai.

Aakhri baat zaroori hai. Replication factor 3 aur `min.insync.replicas=2` ho to `acks=all` wali write ko kam se kam 2 ISR copies chahiye: ek broker down ho to bhi writes chalti hain, lekin do brokers down hon to producer ko jhoothi success ke badle error milta hai. `min.insync.replicas=1` ho to followers ke ISR se bahar hone par `acks=all` akela leader par bhi succeed ho sakta hai, jo `acks=1` se mushkil se hi mazboot hai. Durability yeh jodi hai (`acks=all` aur `min.insync.replicas` kam se kam 2), akeli koi setting nahi. Money topics par unclean leader election bhi off rakho: out-of-sync follower ko leader banana availability wapas laata hai lekin acknowledged records gira sakta hai.

### Exactly-once ki ek seema hai

Kafka ka exactly-once asli hai lekin seemit hai. Idempotent producer producer ID aur per-partition sequence numbers se Kafka ke andar retry duplicates rokta hai. Transactions aur `isolation.level=read_committed` consume-process-produce loop ko atomic banate hain jab output aur offsets dono Kafka mein rehte hain. Koi bhi mechanism aapke database ko rollback nahi kar sakta, email ek baar nahi bhej sakta, ya card ek baar charge nahi kar sakta, kyunki woh systems Kafka transaction ke bahar hain. External system ke liye phir bhi stable ID par deduplication chahiye, jaisa is chapter mein dikhaya hai, ya outbox pattern chahiye: business row aur outbox row ek hi database transaction mein likho, phir outbox se publish karke sent mark karo, yeh accept karke ki publish repeat ho sakta hai aur consumers deduplicate karenge.

Schema changes bhi delivery se judte hain: jo consumer naye schema version ko parse nahi kar sakta, woh fail hoga, commit nahi karega, aur wahi record hamesha redeliver hota rahega. Dead-letter topic aur schema registry ka compatibility check (topics chapter) us poison record ko atke hue partition ke badle ek alert bana deta hai.

### Failure modes aur unke fix

| Failure | Kya hota hai | Fix |
| --- | --- | --- |
| `acks=1` aur leader crash | Acknowledged record naye leader par gayab | `acks=all`, `min.insync.replicas=2` aur replication factor 3 |
| Teen mein se do brokers down, min ISR 2 | Writes not-enough-replicas error se fail hoti hain | Yeh safe failure hai; alert lagao aur brokers wapas lao, minimum bina soche mat ghatao |
| Database write ke baad, commit se pehle crash | Record redeliver hota hai aur charge repeat hota hai | Database primary key ya unique constraint par deduplicate karo |
| Poison record jo kabhi parse nahi hota | Wahi offset hamesha retry hota hai, partition atak jaata hai | Schema checks, seemit retries, aur dead-letter topic |
## Example

Pehle socho: auto commit true ho aur process beech mein gire to message bachega ya nahi.

```yaml
spring:
  kafka:
    producer:
      acks: all
    consumer:
      enable-auto-commit: false
      group-id: billing
```

Consumer kaam ke baad commit karta hai.

```java
ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(200));
for (ConsumerRecord<String, String> record : records) {
    String paymentId = record.key();
    if (seen.add(paymentId)) {
        ledger.charge(paymentId);
        System.out.println("charged " + paymentId);
    } else {
        System.out.println("ignored " + paymentId);
    }
}
consumer.commitSync();
```

Sample jab `pay-12` do baar aaye:

```output
charged pay-12
ignored pay-12
```

`seen.add` pehli baar true hai, isliye charge hota hai. Doosri baar false hai, isliye ignore hota hai. `commitSync` dono ke baad chalta hai. Crash charge ke baad aur commit se pehle ho to `pay-12` phir aayega aur `seen` use ignore karega, agar woh yaad database mein ho. Sirf process ki local set crash par mit jaati hai. Production mein id database ki primary key honi chahiye.

Khud try karo. `commitSync` ko `charge` se pehle rakh do aur process beech mein gire. Message ka kya hota hai?

:::answer
Offset commit ho chuka hai, kaam nahi hua. Broker woh message phir nahi bhejta. Payment kho jaata hai. Yahi at most once hai. Charge pehle karo, phir commitSync.
:::

## Common mistakes

- `enable.auto.commit=true` chhod dena jab payment likhna hai.
- `commitSync` ko kaam se pehle chala dena.
- Duplicate ko sirf memory ki set se rokna, jo crash par mit jaati hai.
- `acks=0` paise wale topic par rakhna.
- Kafka ki setting ko database ke do baar likhne ka ilaaj maan lena.

## Summary

- **At most once.** Commit pehle ho to crash message kho deta hai.
- **At least once.** `commitSync` kaam ke baad hai, isliye message dohra sakta hai.
- **acks.** `all` producer ko tab tak rokta hai jab tak replicas likh na lein.
- **Id.** `pay-12` doosri baar `seen` mein milta hai aur charge nahi hota.
- **Store.** Yaad database ki key honi chahiye, sirf process ki set nahi.

Agla chapter Store kaise chunen hai, jahan balance table mein jaata hai, menu document mein, session key mein, aur events log mein.

## Practice

1. Ek topic ka replication factor 3 hai, `min.insync.replicas=2` hai, aur producers `acks=all` use karte hain. Do brokers down ho jaate hain. Writes succeed hongi, fail hongi, ya kamzor durability ke saath succeed hongi?

:::answer
Writes fail hongi. Sirf ek replica in-sync bacha hai, jo minimum 2 se kam hai, isliye producer ko jhoothi success ke badle not-enough-replicas error milta hai. Yahi is setting ka maksad hai: availability ke badle durability.
:::

2. Aapki service PostgreSQL mein order row likhti hai aur Kafka par `order-created` publish karna hai. Process dono ke beech crash ho sakta hai. Fix design karo aur batao ki kaunsa duplicate phir bhi ho sakta hai.

:::answer
Outbox pattern use karo: order row aur outbox row ek hi database transaction mein likho, phir ek publisher outbox row ko Kafka bhej kar sent mark kare. Bhejne ke baad aur mark karne se pehle crash ho to wahi event do baar publish ho sakta hai, isliye consumers order ID par deduplicate karte hain. Database write aur publish kabhi ek atomic step nahi bante.
:::

## Interview Q&A

:::qa
At most once aur at least once mein farak kya hai?
---
At most once commit pehle karta hai. Crash par message kho sakta hai aur dohra nahi. At least once kaam pehle karta hai aur commitSync baad mein. Crash par message phir aata hai. Kho nahi hota. Payment par doosra chuno, aur doosri delivery ko id se ignore karo.
:::

:::qa
enable.auto.commit false kyun hai?
---
True poll ke baad offset commit kar deta hai, charge se pehle. Crash us window mein payment kho deta hai. False aapko commitSync khud bulane deta hai, jab ledger likh chuka ho. Order yahi hai: charge, phir commit.
:::

:::qa
Idempotent effect kya hai?
---
Doosri delivery naya kaam nahi karti. pay-12 pehli baar charge hota hai. Doosri baar wahi key milti hai aur method return ho jaata hai. Yaad database ki primary key honi chahiye. Process ki local set crash par mit jaati hai aur doosri charge ko nahi rokti.
:::

:::qa
Kafka exactly once database ko kaise bachata hai?
---
Sirf acks aur commit se database do baar nahi bachte. Aap payment id ko ledger ki key banate ho. Doosri delivery us key par ruk jaati hai. Kafka ka transaction feature alag sawal hai. Effect ki key tab bhi aapke database mein honi chahiye.
:::

**Interview mein aise bolo:** "At-least-once ke saath idempotent processing practical default hai; Kafka ka exactly-once Kafka-to-Kafka flows ko cover karta hai." "Durability ke liye acks=all ke saath min.insync.replicas kam se kam 2 chahiye." 

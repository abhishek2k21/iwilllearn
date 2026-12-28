---
title: "Topic ek log hai"
slug: kafka-topics
section: nosql-kafka
description: "Topic append-only log hai. Consumer padhne par message nahi mitaata. Offset 0 se dubara padh sakte ho."
tags: ["kafka", "topic", "offset", "log"]
code: none
template: concept
interview:
  prompt: "Analytics needs last week of order events that billing already consumed, and a bad price event must be corrected. In 90 seconds: why does a Kafka topic allow this when a queue does not?"
  junior: "Messages are deleted after billing consumes them, so analytics should consume at the same time. For the wrong price, I will update that message in the topic."
  senior: "A topic is an append-only log: reading does not delete, each consumer tracks its own offset, and --from-beginning replays from offset 0, so analytics can re-read created and paid after billing. A wrong fact is fixed by appending a correcting event, never editing a middle line. Retention bounds replay, say 7 days or a size cap, after which old offsets are gone, while compaction keeps the latest value per key. A schema registry enforces the byte contract so a producer change cannot silently break every consumer."
---

## Why it matters

Redis ki list `LPOP` karne par item ko mita deti hai, isliye jab billing aur analytics dono ko order ka wahi event chahiye ho to ek ke pop karte hi doosre ko kuch nahi milta. Kafka topic padhne par bhi message ko rakh leta hai, jisse kai readers wahi stream dubara padh sakte hain. Interviews mein append-only log, offset, aur replay ke baare mein poocha jaata hai, aur asli kaam mein `created` aur `paid` isi log mein rehte hain taaki koi bhi naya consumer shuru se padh sake.

Asli job mein: order, payment aur shipment ke events ek log mein rehte hain, taaki billing, search aur analytics teeno unhe dubara padh sakein.

## Definition

Ek shared notebook socho jisme aap sirf end mein nayi lines jodte ho. Line padhne se page phat nahi jaata, isliye agla reader bhi wahi line padh sakta hai. Kafka topic bilkul aise hi kaam karta hai, aur line number ko offset kehte hain.

Topic ek naam wala append-only log hai jahan naye messages sirf end mein judte hain aur beech ki kisi entry ko edit nahi kiya jaata. Har message ko `0` se shuru hone wali ek sequential position milti hai jise offset kehte hain, aur consumer apna offset yaad rakh kar aage badhta hai.

Chhote example se samjhein: agar producer `created` aur phir `paid` bhejta hai, to `--from-beginning` ke saath naya consumer offset `0` par `created` aur offset `1` par `paid` padhta hai.

## How it works

### Topic banana aur likhna

`kafka-topics.sh --create` command `--bootstrap-server localhost:9092` par `--topic orders` naam ka topic banati hai. Yahan `--partitions 1` ek akela slice rakhta hai taaki offsets aasani se samajh aayein, aur `--replication-factor 1` local testing ke liye ek copy rakhta hai—multi-partition scaling aur replication agle chapters mein aate hain.

Producer sirf aage jodta hai: `kafka-console-producer.sh` mein likhi har line ek naya message banti hai, jisme `created` offset `0` aur `paid` offset `1` leta hai. Log ke beech ki kisi line ko edit nahi kiya jaata; kisi galti ko sudharne ke liye aap ek naya event append karte hain.

### Padhna aur dubara padhna

`kafka-console-consumer.sh --from-beginning` offset `0` se padh kar `created` aur `paid` dikhata hai aur unhe mitaata nahi hai, isliye doosra consumer bhi `--from-beginning` chala kar wahi messages dubara padh sakta hai. Redis list ka `LPOP` yeh nahi kar sakta kyunki pop item ko hata deta hai.

Java client bhi isi tarah kaam karta hai: `KafkaProducer.send` ek `ProducerRecord` bhejta hai, aur `assign` ya `subscribe` ke baad `KafkaConsumer.poll` broker se records laata hai (yeh local list ka `get` nahi hai), jabki `seek` aapko wapas offset `0` par le jaa sakta hai. Durability broker ki zimmedari hai—`acks=all` ke saath producer tab tak wait karta hai jab tak leader aur in-sync replicas message likh na lein (iska hisaab delivery chapter mein hai).

| | Kafka topic | Redis list |
| --- | --- | --- |
| Kya hai | Append-only log | Queue jo pop par mit-ti hai |
| Syntax | producer / consumer | `LPUSH` / `LPOP` |
| Kab use karo | Do readers, dubara padhna | Ek worker, item ek baar |
| Speed ya memory | Log aage badhti hai | Item nikalte hi gayab |
| Common pitfall | Log ko queue samajhna | Dubara padhne ki ummeed |

Kaun sa chunein? Jab do services ko wahi events padhne hon to topic lein, aur jab ek worker ko item utha kar khatam karna ho to list lein.

Bina group wale consumer ko `--from-beginning` dene par woh `0` se shuru karta hai, jabki group wala consumer apne committed offset se aage badhta hai (jise Consumer groups chapter mein dekhenge). Padhne se log messages nahi mitaata—purane messages sirf retention settings jaise `retention.ms` se time poora hone par hat-te hain, jo is sample mein nahi hai isliye `created` topic delete hone tak bana rehta hai.

Producer `flush()` ya `close()` par apna buffer khali karta hai; console producer har line turant bhejta hai jabki Java producer throughput ke liye batches banata hai aur ek partition ke andar order banaye rakhta hai. Agle chapter mein key partition chunti hai, par yahan ek hi partition hone se saare records usi ek slice mein aate hain.

Sample mein `created` aur `paid` plain strings hain taaki offsets saaf dikhein, lekin production mein aksar order ID aur amount wala JSON payload bheja jaata hai taaki Java producer aur Python consumer wahi bytes padh sakein. Dhyan rakhein ki broker message ko sirf raw bytes maanta hai aur JSON validate nahi karta—galat JSON tabhi pakda jaata hai jab consumer use parse karta hai, isliye producer ko khud test karein. Is log mein `created` offset `0` par aur `paid` offset `1` par bina kisi gap ke rehta hai jab tak compaction na chalaya jaaye, aur har consumer jo offset `0` se padhta hai use wahi records usi order mein milte hain bina kisi doosri service ke liye delete hue. Aap retention window ke andar poora topic jitni baar chahein dubara replay kar sakte hain, jisse nayi services bina producer ko roke purani state ko aasani se rebuild kar paati hain.

### Retention aur compaction: log hamesha nahi rehta

Padhne se message delete nahi hota, lekin retention se hota hai. `cleanup.policy=delete` (yeh default hai) aur `retention.ms` 7 din ho, to 7 din se purane segments hat jaate hain, isliye replay sirf 7 din peeche tak jaata hai. Replay ka vaada karne se pehle disk ka hisaab lagao: 1,000 messages per second, har message 1 KB, matlab lagbhag 1 MB per second, yani ek copy ke liye ek din mein 86.4 GB. Saat din matlab lagbhag 605 GB, aur replication factor 3 ho to poora cluster lagbhag 1.8 TB rakhta hai. Yeh sirf payload ka hisaab hai; index aur overhead iske upar lagega.

`cleanup.policy=compact` ho to Kafka har key ki kam se kam latest value rakhta hai aur usi key ki purani values background mein hata deta hai. Yeh "har order ki current state" wale topic ke liye sahi hai, event history ke liye nahi, kyunki beech ki states gayab ho jaati hain. Compaction turant nahi hota aur offsets ko dubara number nahi deta, isliye compacted partition mein offsets 5, 7 aur 9 gaps ke saath dikh sakte hain. `null` value wala record tombstone hota hai: woh key ko delete mark karta hai, aur tombstone khud `delete.retention.ms` ke baad hat jaata hai.

### Schema registry: bytes ko ek contract chahiye

Broker bytes store karta hai, aapka JSON check nahi karta. Schema registry agreed shape (jaise Avro ya JSON Schema) store karti hai aur har naye version ko compatibility rule se check karti hai, tabhi producer use kar sakta hai. Backward compatibility ka matlab hai ki naye schema wala consumer purane schema se likha data padh sakta hai, isliye pehle consumers upgrade hote hain. Forward compatibility ka matlab hai ki purane schema wala consumer naya data padh sakta hai, isliye pehle producers upgrade hote hain. Full compatibility mein dono shartein lagti hain. Default ke saath naya field jodna aam taur par backward compatible hota hai; purane readers ko chahiye wala field hatana nahi hota. Asli faisla format aur defaults par nirbhar karta hai, isliye guess karne ke badle registry se check karwao.

### Failure modes aur unke fix

| Failure | Kya hota hai | Fix |
| --- | --- | --- |
| Retention consumer ki outage se chhota | Consumer wapas aata hai to uska offset pehle hi delete ho chuka hota hai (`OffsetOutOfRange`) | Lag par alert lagao, retention sabse lambi expected outage se bada rakho, aur `auto.offset.reset` soch kar chuno |
| Event-history topic par compaction | Ek key ke purane events gayab ho jaate hain, replay se history nahi banti | Events ke liye `delete` rakho; `compact` sirf latest-state topic ke liye rakho |
| Producer galat JSON bhejta hai | Broker accept kar leta hai; har consumer parse karte time fail hota hai | Schema registry se validate karo aur producer ka contract test karo |
| Bade topic par 0 se replay | Naya consumer ghanton leta hai aur brokers par load padta hai | Off-peak time mein replay karo, partitions ya consumers badhao, aur lag dekho |
## Example

Pehle socho: doosra consumer `created` dekhega ya nahi.

```sh
kafka-topics.sh --bootstrap-server localhost:9092 --create --topic orders --partitions 1 --replication-factor 1
kafka-console-producer.sh --bootstrap-server localhost:9092 --topic orders
```

Producer ki lines:

```output
created
paid
```

Consumer shuru se padhta hai.

```sh
kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders --from-beginning
```

Sample:

```output
created
paid
```

Java producer wahi do values bhejta hai.

```java
try (Producer<String, String> producer = new KafkaProducer<>(props)) {
    producer.send(new ProducerRecord<>("orders", "created"));
    producer.send(new ProducerRecord<>("orders", "paid"));
}
```

`created` offset 0 hai. `paid` offset 1 hai. Consumer `--from-beginning` dono laata hai. Doosri baar wahi command phir `created` se shuru hoti hai, kyunki log ne message nahi mitaya.

Khud try karo. Analytics ne messages padh liye. Billing ab shuru kare to use `created` milega ya nahi?

:::answer
Milega, agar woh --from-beginning se padhe ya offset 0 se seek kare. Topic ne messages nahi mitaye. Redis LPOP hota to pehla consumer item le jaata aur billing ko kuch nahi milta.
:::

## Common mistakes

- Topic ko Redis list samajhna aur padhne par delete ki ummeed rakhna.
- Galat message ko beech mein edit karna. Naya message bhejo.
- `--from-beginning` bhool kar sochna ki purane events gayab hain.
- Ek hi partition ko cluster keh dena. Replication-factor 1 ek copy hai.
- `poll` ko local list ka `get` samajhna.

## Summary

- **Log.** Topic messages ko sirf aage jodta hai. Beech mein update nahi hota.
- **Offset.** `created` 0 hai. `paid` 1 hai.
- **Create.** `kafka-topics.sh --create --topic orders --partitions 1`.
- **Replay.** `--from-beginning` phir se `created` dikhata hai.
- **Do readers.** Analytics aur billing dono wahi log padh sakte hain.

Agla chapter Partition aur offset hai, jahan har tukde ka offset 0 se shuru hota hai aur same key same tukde par rehti hai.

## Practice

1. Ek compacted topic mein keys `order-31`, `order-32` aur phir `order-31` ke offsets 5, 7 aur 9 dikhte hain. Offsets 6 aur 8 kyun gayab hain, aur `order-31` ke liye kaunsi value jeetegi?

:::answer
Compaction ne purani values hatayi aur bache hue records ko dubara number nahi diya, isliye gaps normal hain. `order-31` ke liye offset 9 wali value latest hai aur offset 5 par jeetegi. Kuch bhi padh kar delete nahi hua; cleaner ne purane records background mein hataye.
:::

2. Ek topic par 500 messages per second aate hain, har message 2 KB ka hai, retention 3 din hai aur replication factor 3 hai. Cluster lagbhag kitni disk rakhega?

:::answer
500 x 2 KB matlab lagbhag 1 MB per second, isliye ek din lagbhag 86.4 GB aur 3 din ek copy ke liye lagbhag 259 GB. Replication factor 3 ke saath cluster lagbhag 778 GB payload rakhta hai, index aur segment overhead iske upar lagega.
:::

## Interview Q&A

:::qa
Topic log kyun kehlata hai?
---
Messages sirf aage judte hain. Beech ki line edit nahi hoti. Offset 0 pehla message hai aur 1 doosra. Consumer offset yaad rakhta hai. Galat fact ko naya message theek karta hai, purani line nahi.
:::

:::qa
--from-beginning kya karta hai?
---
Consumer offset 0 se padhta hai. created phir paid aata hai, chahe koi aur consumer pehle padh chuka ho. Bina is flag ke naya consumer sirf naye messages dekhta hai. Log ne purane messages mitaye nahi.
:::

:::qa
KafkaProducer kya bhejta hai?
---
ProducerRecord topic ka naam aur value leta hai. send use broker tak pahunchata hai. Pehli value created offset 0 leti hai. Doosri paid offset 1 leti hai. Yeh console producer ki do lines ka wahi kaam hai.
:::

:::qa
List aur topic mein farak kya hai?
---
LPOP item mita deta hai, isliye ek hi worker use leta hai. Topic padhne par message rakhta hai, isliye billing aur analytics dono padh sakte hain. Queue ke liye list lo. Do readers ke liye topic lo.
:::

**Interview mein aise bolo:** "Topic ek append-only log hai; padhne se delete nahi hota, isliye har consumer group apne offset se replay karta hai." "Purane records retention ya compaction hatata hai, padhna nahi, aur compaction har key ki latest value rakhta hai." 

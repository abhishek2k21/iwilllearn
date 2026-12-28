---
title: "Kafka and event streams"
slug: kafka-streams
section: system-design
description: "Per-partition ordering, consumer groups aur rebalances, changelog ke saath state stores, grace period ke saath windowing, aur Kafka exactly-once ka sahi scope."
tags: [kafka, partition, lag, rebalance, exactly-once]
code: java
interview:
  prompt: "Order events for the same customer must stay in order while consumers scale out, and a late event arrives after its minute window closes. In 90 seconds: how do partitions, groups, and grace periods behave?"
  junior: "I will put all order events in one Kafka topic and add consumers to process faster. Kafka keeps messages in order, and late events can be processed when they arrive."
  senior: "Key records by customer so the same key lands on one partition and order holds there, knowing 8 partitions cap a consumer group at 8 active consumers and a 9th sits idle. Rebalances move partitions, so I prefer cooperative rebalancing and idempotent processing to survive redelivery. Windows use event time with a grace period, say 60-second windows plus 10 seconds, after which late events are dropped or side-output. Retention is a bill: 10,000 events per second at 500 bytes is about 432 GB a day before replication."
---

## Why it matters

Bank passbook mein purani entry padhne se mit-ti nahi hai; nayi entries sirf aakhir mein judti hain, aur koi bhi woh page baad mein phir padh sakta hai. Kafka topic bhi aisa hi hai, bas passbook kai numbered pages mein banti hui hai jinhe alag readers parallel padh sakte hain.

Wahi bantwara har mushkil sawal ki jad hai: ordering ek page par hai, pages ke beech nahi, aur parallelism pages ki ginti par rukta hai. Asli job mein yeh order aur payment events par dikhta hai, jinhe kai teams consume aur replay karti hain.

## Definition

**Kafka** ek distributed, append-only log hai. **Topic** us log ka naam hai, jo **partitions** mein banta hota hai. Har partition records ki ek ordered line hai, aur har record ka **offset** usi ek partition ke andar uski position hai. Producers records jodte hain; consumers unhe padhkar apna offset yaad rakhte hain. Records retention limit (time ya size) tak rehte hain, isliye consumer peeche jaakar **replay** kar sakta hai — queue se alag, jahan ack ke baad message aam taur par delete ho jaata hai (yeh queues chapter mein seekhoge).

Record ke saath aam taur par ek **key** hoti hai, jaise customer id, aur producer key se route karta hai: same key, same partition, order wahi surakshit. Asli Kafka key bytes ko hash karta hai; yeh chapter haath se hisaab ke liye lesson model `key % partitions` use karta hai. 8 partitions par key 42 partition 2 par jaati hai, kyunki 42 % 8 = 2.

Is chapter ka golden rule: **ordering per-partition hai, global kabhi nahi.** Alag partitions ke do records ke beech koi tay order nahi hota. Ek customer ke updates sequence mein chahiye toh wahi customer key hona chahiye. Sabke liye ek global order chahiye toh tum ek partition maang rahe ho — aur parallel consumption chhod rahe ho.

**Consumer group** consumers ka woh set hai jo ek topic baantta hai. Ek group ke andar har partition ek samay par zyada se zyada ek consumer ko milta hai, yahi parallel padhte hue per-partition order bachata hai. Doosra group apne offsets ke saath alag padhta hai. **Consumer lag** hai `log end offset - consumer offset`: log end 100 aur consumer offset 88 ka lag 12 records hai.

### Trade-offs: partitioning aur delivery ke chunav

| Row | Bina key (round-robin / sticky) | Customer id se keyed | Ek partition |
| --- | --- | --- | --- |
| Ordering | Per customer koi bharosa nahi | Per customer, ek partition ke andar | Global, poore topic ke liye |
| Parallelism | Partition count tak | Partition count tak, lekin ek hot customer ek consumer par rukta hai | Per group ek active consumer |
| Load balance | Partitions par barabar failaav | Sirf tab barabar jab keys achhi faili hon; celebrity key ek partition garam karti hai | Failaav bilkul nahi |
| Aam galti | Arrival order ko event order maan lena | Baad mein partition count badalkar key ki history baant dena | Safety ke liye chunna, phir throughput ceiling se takrana |

Kaunsa chunein? Uss entity ko key banao jiska order bachana hai — customer, order, account. Partition count parallelism ceiling bhi hai: 8 partitions per group zyada se zyada 8 active consumers chalate hain, 9th khaali baithta hai. Baad mein partitions badhane se `key % partitions` badal jaata hai, isliye key 42 ke naye records purano se alag partition par ja sakte hain aur order tab tak banta rehta hai jab tak purane consume na hon.

### Rebalances: eager vs cooperative

Consumer join kare, chhode, crash ho, ya heartbeat miss kare, toh group **rebalance** karta hai: partitions bache hue consumers mein phir bante hain. Purane **eager** protocol mein har consumer pehle apne saare partitions chhod deta hai, isliye poora group ruk jaata hai — stop-the-world pause — chahe sirf ek partition hil raha ho. **Cooperative sticky** rebalancing mein consumers sirf hilne wale partitions chhodte hain, chhote rounds mein, isliye zyadaatar group kaam karta rehta hai; sticky partitions ko purane owner ko lautane ki koshish bhi karta hai, jo state ke liye important hai (neeche).

### Exactly-once: sahi scope

Kafka ki **exactly-once semantics** idempotent producer (producer session ke andar retries duplicate nahi banate), transactions, aur sirf committed records padhne wale consumers (`read_committed`) ko jodti hai. Scope bilkul saaf hai: **sirf Kafka-to-Kafka.** Consume-transform-produce step — topic A se padho, topic B mein likho, offset commit karo — Kafka ke andar atomic ho sakta hai. Jaise hi step external database likhe, email bheje, ya card charge kare, woh side effect transaction ke bahar hai aur retry par do baar ho sakta hai. External systems ke liye idempotent consumer ya outbox phir bhi chahiye (yeh delivery-guarantees aur event-driven chapters mein seekhoge). Bina scope ke "Kafka exactly-once deta hai" kehna classic interview trap hai.

### State stores, changelogs, aur windows

Stream processing (Kafka Streams) ko aksar yaad chahiye: counts, joins, aggregates. **State store** woh yaad instance par local rakhta hai, peeche **changelog topic** har badlaav likhta hai. Instance mare toh jagah aane wala changelog replay karke restore karta hai — sahi, lekin bada store matlab lamba restore. Standby replicas garam copy rakhte hain.

Time par aggregates **windows** use karte hain (jaise 60-second tumbling windows), event time par, arrival time par nahi. **Grace period** batata hai ki window khatam hone ke kitni der baad tak late event count hoga; uske baad woh drop ho jaata hai. Lamba grace zyada sahi aur zyada der wala hai: results tab tak final nahi hote jab tak grace khatam na ho.

### Failure modes aur unke ilaaj

**Rebalance storm.** Dheema consumer poll deadline miss karta hai, bahar hota hai, phir join karke ek aur rebalance karata hai. Ilaaj: cooperative sticky assignment, planned restarts ke liye static membership, asli processing time ke hisaab se poll timeouts, aur offsets processing ke baad commit karna taaki replay record khoye nahi, duplicate kare.

**Hot partition.** Ek key zyadaatar traffic banati hai; ek partition saturate hota hai, baaki khaali. Hashing ek key nahi baant sakta. Ilaaj: order dheela kar sakte ho toh key salt karo, ya heavy tenant alag karo — dono ordering ki saadgi ke badle failaav dete hain.

**Badhta lag.** Har minute badhta lag matlab consumption production se dheema hai. Ilaaj: partition count tak consumers badhao, processing tez karo, ya partitions badhao — key-remapping ki keemat jaante hue. Ceiling ke paar zyada consumers kuch nahi karte.

**Lamba state restore.** Jagah aane wala vishal changelog replay karta hai, partitions rukte hain. Ilaaj: standby replicas, chhota state, aur sticky assignment taaki lautne wala apna local store reuse kare.

## Example

### Estimation: storage aur lag

Maan lo har second 10,000 events, har ek 500 bytes: 10,000 × 500 × 86,400 = 432 GB per day, compression se pehle. Replication factor 3 par har din ki retention lagbhag 1.3 TB hoti hai, isliye saat din matlab takreeban 9 TB stored. Retention storage ka bill hai, muft replay button nahi.

Lag sirf net rate se ghata hai. 12 records ka lag, consumer 4 per second padhe aur arrivals na hon, toh 12 / 4 = 3 seconds mein khatam. Producers 1 per second jodte rahein toh net drain 3 per second hai aur lag 12 / 3 = 4 seconds leta hai. Arrivals consumption barabar hon toh lag kabhi ghatta nahi.

### Code mein routing aur lag

Yeh program paanch keys ko `key % 8` se route karta hai aur lesson numbers se lag nikalta hai. Pehle guess karo: kaunsi partition ko paanch mein se do keys milti hain?

```java PartitionLagDemo.java run
// Lesson routing model: key % partitions, plus lag arithmetic.
public class PartitionLagDemo {
    public static void main(String[] args) {
        int[] keys = {42, 40, 7, 42, 15};
        int partitions = 8;
        for (int key : keys) {
            System.out.println("key " + key + " -> partition " + (key % partitions));
        }
        int logEnd = 100;
        int consumerOffset = 88;
        int lag = logEnd - consumerOffset;
        System.out.println("lag = " + lag + " records");
        System.out.println("drain at net 3/s = " + (lag / 3) + " seconds");
    }
}
```

**Expected output**

```output
key 42 -> partition 2
key 40 -> partition 0
key 7 -> partition 7
key 42 -> partition 2
key 15 -> partition 7
lag = 12 records
drain at net 3/s = 4 seconds
```

Doosra program 10-second grace period wali ek 60-second window ka simplified model hai. Event tab count hota hai jab woh stream time window end + grace tak aaye; uske baad drop ho jaata hai.

```java WindowGraceDemo.java run
// Simplified grace model: accept while streamTime <= windowEnd + grace.
public class WindowGraceDemo {
    public static void main(String[] args) {
        int windowEnd = 60;
        int grace = 10;
        // Each row: event time, arrival stream time, amount.
        int[][] events = {{5, 5, 10}, {35, 35, 20}, {65, 65, 7}, {58, 65, 5}, {50, 75, 9}};
        int windowSum = 0;
        int nextWindowSum = 0;
        int dropped = 0;
        for (int[] e : events) {
            int eventTime = e[0];
            int streamTime = e[1];
            int amount = e[2];
            if (eventTime < windowEnd) {
                if (streamTime <= windowEnd + grace) {
                    windowSum += amount;
                    System.out.println("t=" + eventTime + " accepted into window [0,60)");
                } else {
                    dropped++;
                    System.out.println("t=" + eventTime + " dropped, grace expired");
                }
            } else {
                nextWindowSum += amount;
                System.out.println("t=" + eventTime + " accepted into window [60,120)");
            }
        }
        System.out.println("window [0,60) sum = " + windowSum);
        System.out.println("window [60,120) sum = " + nextWindowSum);
        System.out.println("dropped = " + dropped);
    }
}
```

**Expected output**

```output
t=5 accepted into window [0,60)
t=35 accepted into window [0,60)
t=65 accepted into window [60,120)
t=58 accepted into window [0,60)
t=50 dropped, grace expired
window [0,60) sum = 35
window [60,120) sum = 7
dropped = 1
```

## Dry run

Routing: 42 % 8 = 2, 40 % 8 = 0, 7 % 8 = 7, doosra 42 phir partition 2 par — yahi repeat ordering guarantee ka kaam hai — aur 15 % 8 = 7. Partition 2 dono key-42 records ko append order mein rakhta hai; partition 7 keys 7 aur 15 rakhta hai, jinka aapas ka order key 42 ke baare mein kuch nahi kehta. Lag 100 − 88 = 12 hai, aur net drain 3 per second par 4 seconds mein saaf hota hai.

Window program mein t=5 aur t=35 samay par [0,60) mein girte hain; t=65 [60,120) kholta hai aur stream time 65 kar deta hai. Late t=58 phir bhi count hota hai kyunki 65, 60 + 10 se zyada nahi hai, isliye pehli window 10 + 20 + 5 = 35 banti hai. t=50 event stream time 75 par aata hai, 70 ke paar, isliye drop hota hai aur uska 9 kabhi count nahi hota — results ko kabhi final karne ki yahi keemat hai.

## Common mistakes

- Poore topic par global ordering ka daava karna; order sirf ek partition ke andar hai.
- Database likhne ya email bhejne wale flow ke liye "Kafka exactly-once hai" kehna — woh side effect transaction ke bahar hai.
- Partition count se zyada consumers jodkar zyada parallelism ki ummeed karna; extra khaali baithte hain.
- Bina soche partitions badhana, phir hairan hona ki key ke purane aur naye records alag partitions par kyun hain.
- Processing se pehle offsets commit karna, crash ko duplicates ki jagah khoye records bana dena.
- Late-arriving data ke liye grace zero rakhna, phir sahi events chupchaap drop karna.

## Summary

- **Per-partition ordering.** Same key, same partition, wahi ordered; partitions ke beech koi order nahi.
- **Partition count ceiling hai.** Woh per group parallel consumers ko rokta hai, aur use badalna keys remap karta hai.
- **Lag ek number hai.** Log end minus consumer offset, sirf net rate se ghatta hai.
- **Rebalances kaam rokte hain.** Eager sab chhodta hai; cooperative sticky sirf hilne wala chhodta hai.
- **Exactly-once Kafka-to-Kafka hai.** External side effects ko idempotency ya outbox phir bhi chahiye.

Aage backpressure-dlq chapter dikhata hai ki consumers peeche reh jaayein aur poison records baar-baar fail hon toh kya karein.

## Practice

1. Lesson model par 8-partition topic mein key 99 aur key 100 kin partitions par jaati hain?

:::answer
99 % 8 = 3, isliye partition 3. 100 % 8 = 4, isliye partition 4. Asli Kafka mein key bytes hash hote hain, lekin same key count na badle tab tak hamesha same partition par jaati hai.
:::

2. Topic ke 12 partitions hain aur ek consumer group 15 consumers chalata hai. Log end 500 hai, consumer offset 460, consumption 10 records per second, aur production 6 per second jodta hai. Kitne consumers khaali hain, lag kitna hai, aur woh kitni der mein khatam hoga?

:::answer
Zyada se zyada 12 consumers partition rakh sakte hain, isliye 3 khaali baithte hain. Lag 500 − 460 = 40 records hai. Net drain 10 − 6 = 4 per second hai, isliye khatam hone mein 40 / 4 = 10 seconds lagenge, agar rates wahi rahein.
:::

3. Kafka Streams job orders padhta hai, summary topic likhta hai, aur har order par confirmation email bhi bhejta hai, transactions chalu hain. Retry email do baar bhej deta hai. Kya Kafka toota hai?

:::answer
Nahi. Exactly-once Kafka-to-Kafka hissa cover karta hai: input offset, output topic, aur transaction atomic commit hote hain. Email transaction ke bahar ka external side effect hai, isliye use apni idempotency key ya outbox-style design chahiye.
:::

4. Window [120,180) hai, grace period 15 seconds. Event time 175 wala event stream time 200 par aata hai. Kya woh count hoga?

:::answer
Nahi. Window late events 180 + 15 = 195 tak leti hai. Stream time 200 par aana uske paar hai, isliye event is window se drop ho jaata hai.
:::

5. Tumhara group har kuch minutes mein rebalance karta hai aur har baar processing rukti hai. Do ilaaj batao aur kaho har ek kya badalta hai.

:::answer
Cooperative sticky assignment par jao taaki poora group rukne ki jagah sirf hilne wale partitions chhootein. Trigger bhi theek karo: poll timeout badhao ya processing tez karo taaki dheeme consumers bahar na hon, aur static membership use karo taaki planned restarts rebalance hi na karein.
:::

## Interview Q&A

:::qa
Kafka mein ordering kahan rehti hai?
---
Say: "Ordering sirf per-partition hai, topic par global kabhi nahi. Main records ko us entity se key karta hoon jiska order important hai, taaki uske records ek partition par sequence mein judein. Alag keys azaadi se ghulti hain, aur yahi parallel consumption ki keemat hai."
:::

:::qa
Consumer parallelism ko kya rokta hai?
---
Say: "Partition count. Ek group ke andar har partition zyada se zyada ek consumer ko jaata hai, isliye 8 partitions zyada se zyada 8 active consumers chalate hain aur baaki khaali baithte hain. Partitions badhane se ceiling badhti hai lekin keys remap hoti hain, isliye main partitions shuru mein hi bade rakhta hoon."
:::

:::qa
Eager vs cooperative rebalancing?
---
Say: "Eager har consumer se har partition chhudata hai, isliye ek partition hilne par bhi group ruk jaata hai. Cooperative sticky sirf reassign hone wale partitions chhudata hai, chhote rounds mein, isliye baaki kaam karte rehte hain. Sticky partitions purane owner ko lautane ki koshish bhi karta hai, jo local state bachata hai."
:::

:::qa
Kafka exactly-once asal mein kya cover karta hai?
---
Say: "Sirf Kafka-to-Kafka: consume, transform, produce, aur offsets atomic commit, consumers committed records padhte hue. Usi step mein database write ya email transaction ke bahar hai aur retry par duplicate ho sakta hai. Unke liye main idempotent consumer ya outbox jodta hoon."
:::

:::qa
State stores crash se kaise bachte hain?
---
Say: "Store speed ke liye local hai, aur har badlaav Kafka ke changelog topic mein bhi likha jaata hai. Jagah aane wala instance us changelog ko replay karke restore karta hai, jo sahi hai lekin bade state par dheema ho sakta hai. Standby replicas garam copy rakhkar restore chhota karte hain."
:::

:::qa
Windowing mein grace period kya hai?
---
Say: "Windows event time use karti hain, aur events late aa sakte hain. Grace period woh samay hai jab window khatam hone ke baad bhi late event count hota hai; uske baad woh drop ho jaata hai. Lamba grace matlab zyada sahi results jo der se final hote hain."
:::

## Problems

Is course ke peeche ke official docs:

1. [Amazon MSK (Kafka) partitions and consumers](https://docs.aws.amazon.com/msk/latest/developerguide/what-is-msk.html)
2. [Amazon Kinesis Data Streams shards](https://docs.aws.amazon.com/streams/latest/dev/key-concepts.html)
3. [Redis Streams consumer groups](https://redis.io/docs/latest/develop/data-types/streams/)
4. [PostgreSQL write-ahead logging (WAL)](https://www.postgresql.org/docs/current/wal-intro.html)
5. [PostgreSQL logical decoding](https://www.postgresql.org/docs/current/logicaldecoding-explanation.html)
6. [JSON Media Type (RFC 8259)](https://www.rfc-editor.org/rfc/rfc8259.html)

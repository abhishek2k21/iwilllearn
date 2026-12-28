---
title: "Database replication"
slug: databases-replication
section: system-design
description: "Single-leader, multi-leader aur leaderless replication, sync vs async, replication lag, session guarantees, aur failover split-brain."
tags: ["replication","replica","lag"]
code: java
interview:
  prompt: "Users place an order, refresh, and see it missing, though reads run on replicas. In 90 seconds, explain replication lag and fix the read-your-writes problem."
  junior: "We will use master-slave replication for scaling reads. Writes go to master and reads go to slaves, and if one slave fails, another slave can take its place for availability."
  senior: "The leader commits to its WAL and followers replay it, so a follower 40 ms behind honestly does not have the new order yet. At 5,000 writes per second that lag is about 200 writes at risk if the leader dies. I route the confirmation read to the leader, or wait for the follower to reach the write LSN, and keep catalog reads on replicas where staleness is acceptable."
---

## Why it matters

Head office ke paas master register hai; har branch ke paas photocopy hai jo courier baad mein update karta hai. Replication wahi hai: ek database writes leta hai, copies peeche chalti hain, aur copy kuch der purani ho sakti hai.

Copies na hon toh ek machine marne par poori service girti hai, aur har read writes se ek node par ladta hai. Laparwahi se lagao toh user order karke refresh karta hai aur order gayab milta hai. Interviewer dono chahta hai: copies safety aur read capacity kaise dein, stale surprise kaise ruke. Asli job mein yeh catalog reads replicas par, payment confirmation primary par dikhta hai.

## Definition

**Replication** matlab ek hi data kai database nodes par rakhna, taaki ek node fail ho toh service bache aur reads copies par bantein.

Aam setup mein ek node **leader** (primary bhi kehte hain) hota hai: saare writes wahi leta hai aur har change **WAL** (write-ahead log) mein likhta hai, jo changes ki ek ordered list hai. **Followers** (replicas) usi log ko order mein replay karke bilkul waisi copy ban jaate hain. **Replication lag** batata hai follower leader se kitna peeche hai, time mein ya log position (LSN, log sequence number) mein.

Chhota example: leader time 0 par order 101 commit karta hai. 40 ms peeche wala follower time 40 se pehle order 101 ko jaanta hi nahi. Time 10 par us follower ko gaya read imaandaari se bolega "aisa order nahi hai".

Is chapter ka golden rule: **replica ek delay wali copy hai, doosri sachchai nahi.** Neeche ke saare faisle yahi tay karte hain ki delay kitna chalega aur use kaun dekh sakta hai.

### Teen topologies

| Row | Single-leader | Multi-leader | Leaderless |
| --- | --- | --- | --- |
| Writes kaun leta hai | Ek leader; followers sirf replay karte hain. | Kai leaders, har region mein ek; har leader doosron ke changes replay karta hai. | Koi bhi replica write lekar baakiyon tak failata hai. |
| Conflict ka risk | Koi nahi: changes ka ek order hai. | Asli: do leaders ek row ek saath badal sakte hain; merge ya winner chahiye. | Asli: alag replicas ke ek-saath writes version check se suljhte hain. |
| Failover | Follower leader banta hai; promotion fence karna padega (neeche). | Mara region doosre leader ko likhta hai, conflicts badhte hain. | Leader nahi; reads/writes kai replicas se versions compare karte hain. |
| Kab use karein | Zyadaatar apps ka default: ek region, saaf ordering. | Kai regions mein writes ek saath tez chahiye hon. | Availability sabse pehle, aur data reconciliation jhel sakta ho. |
| Aam galti | Follower ko current maan lena; woh lag jitna hi fresh hai. | "Conflicts rare hain" maan kar ignore karna; woh hot row par aate hain. | "Koi bhi node" matlab "coordination nahi" maan lena; version compare hi coordination hai. |

Kaunsi chunein? Single-leader se shuru karo. Multi-leader ya leaderless tabhi, jab cross-region latency ya availability majboor kare, kyunki tum conflict handling khareed rahe ho. Leaderless ka quorum hisaab alag topic hai (yeh consistency chapter mein seekhoge).

### Synchronous vs asynchronous

| Row | Asynchronous | Synchronous (ek standby) |
| --- | --- | --- |
| Client ko "committed" kab sunta hai | Jaise hi leader apna WAL flush karta hai. | Jab standby bhi WAL flush karke acknowledge kar de, uske baad. |
| Write latency | Sabse kam: sirf local flush. | Local flush + ek network round trip. |
| Leader mar jaaye toh data loss | Jo writes followers tak nahi pahunche, woh gaye. | Acknowledge hue writes mein se koi nahi, basharte woh standby bache aur promote ho. |
| Standby mar jaaye toh | Writes chalte rehte hain; lag badhta hai jab tak woh wapas na aaye. | Writes atak jaate hain, jab tak tum jaanboojhkar async par na giro aur loss ka risk na lo. |

Semi-synchronous ek follower ka wait karta hai, lekin timeout ke baad rukna band kar deta hai. Yeh aam loss bandh deta hai; zero loss ka vaada nahi karta, kyunki timeout wala raasta async hai. "Sync matlab zero loss" bina bataye kaunsi standby bachegi, jhootha absolute hai.

### Lag, aur woh guarantees jo user ko mehsoos hoti hain

Lag fixed nahi hai. Woh badhta hai jab leader follower ke replay se tez likhe, follower ki disk/CPU saturate ho, lambi analytics query replay roke, ya bada transaction ek saath aaye. Bhaari reads wala follower aur peeche girta hai — feedback loop.

Teen session guarantees batati hain ki ek user ko kya mehsoos hona chahiye, bhale doosre users purana data dekhein:

- **Read-your-writes:** tumhara agla read tumhari likhai dikhaye, purani value kabhi nahi. Ilaaj: kuch der reads leader par pin karo, ya commit position (LSN/version) bhejo; follower utna replay karke hi serve kare.
- **Monotonic reads:** version 10 dekhne ke baad reads version 8 par wapas na jaayein. Ilaaj: session ek follower par chipkao, ya last dekha version rakho aur purana jawab mana karo. Follower mare toh sticky toot sakta hai; version token mazboot hai.
- **Writes-follow-reads:** version 10 padhkar kiya write version 10 ke baad lage, version 8 wali copy par nahi. Ilaaj: read ka version write ke saath bhejo; write catch-up node par hi lagao.

Yeh per-session vaade hain, har read ko sabse nayi likhai dikhane se saste aur kamzor. Consistency models ka poora menu baad mein aata hai (yeh consistency chapter mein seekhoge).

### Failure modes aur unke ilaaj

**Failover data loss.** Leader mara; sabse catch-up follower promote hua. Async mein woh acknowledged writes gayab hain jo kisi bache follower tak pahunche hi nahi. Ilaaj: na khone wale data ke liye sync standby; promotion mein sabse aage replay wala chuno, pehle jawab dene wala nahi.

**Split-brain.** Purana leader mara nahi, partition se kata hai. Follower promote hua, ab do leaders alag-alag writes le rahe hain. Ilaaj: fencing — purane leader ko roko/block karo (STONITH), aur har term par epoch lagao taaki storage purane epoch ke writes reject kare. Leader election alag topic hai (yeh leader-election chapter mein seekhoge).

**Stale-read surprise.** Write ke turant baad read peeche wale follower par gir gaya. Ilaaj: upar wale session fixes, aur lag-aware routing — har follower ka lag naapo aur threshold se upar wale ko read pool se hata do, taaki atka follower kisi ko serve na kare.

**WAL ka dher.** Follower ghanton down hai; leader uske log segments rakhta hai aur disk bhar jaati hai. Ilaaj: retention cap aur alert; der se mare follower ko fresh snapshot se dobara banao.

**Sync standby ka atakna.** Standby mara aur har commit wait kar raha hai. Ilaaj: pehle se tay karo — writes roko (data) ya async par giro (availability) — aur zor se alert karo. Incident ke beech ka faisla dono khota hai.

## Example

### Estimation: read scaling aur lag loss

Maan lo 5,000 writes aur 25,000 reads per second hain, 4 async followers reads serve karte hain. Har follower 25,000 / 4 = 6,250 reads per second uthata hai; leader writes ke liye bachta hai. Phir bhi har follower saare 5,000 writes replay karta hai: replicas reads baantte hain, writes kabhi nahi.

Lag ka hisaab: 40 ms par raaste mein 5,000 × 0.04 = 200 writes hain. Leader usi pal mare aur kisi follower ko woh na mile hon, toh lagbhag 200 acknowledged writes kho sakte hain. Interview mein is number ko defend karo, "async" shabd ko nahi. Sync standby yeh loss khatm karke har commit par ek round trip leta hai.

Asli PostgreSQL leader par lag dekhne ki query yeh hai; result ek sample hai, tumhare numbers alag honge:

```sql illustrative
SELECT client_addr, state, sync_state,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS lag_bytes,
       replay_lag
FROM pg_stat_replication;
```

### Code mein lag aur read-your-writes

Yeh program ek leader aur 40 ms peeche wale ek follower ko simulate karta hai. Clock ek plain counter hai, isliye output kabhi nahi badalta. Guess karo: kin times par replica read "stale" bolega?

```java ReplicationLagDemo.java run
// One leader, one follower 40 ms behind: reads can miss fresh writes.
public class ReplicationLagDemo {
    static int primaryVersion = 0;
    static int replicaVersion = 0;
    static int[] applyAt = new int[10];
    static int[] versions = new int[10];
    static int pending = 0;

    static void write(int t) {
        primaryVersion++;
        applyAt[pending] = t + 40;
        versions[pending] = primaryVersion;
        pending++;
        System.out.println("t=" + t + " write v" + primaryVersion
                + " on primary, replica applies at t=" + (t + 40));
    }

    static void readReplica(int t) {
        for (int i = 0; i < pending; i++) {
            if (applyAt[i] <= t && versions[i] > replicaVersion) {
                replicaVersion = versions[i];
            }
        }
        System.out.println("t=" + t + " replica read -> v" + replicaVersion
                + (replicaVersion < primaryVersion ? " (stale)" : ""));
    }

    public static void main(String[] args) {
        write(0);
        readReplica(10);
        System.out.println("t=10 primary read -> v" + primaryVersion + " (read-your-writes pin)");
        readReplica(50);
        write(60);
        readReplica(80);
        readReplica(110);
    }
}
```

**Expected output**

```output
t=0 write v1 on primary, replica applies at t=40
t=10 replica read -> v0 (stale)
t=10 primary read -> v1 (read-your-writes pin)
t=50 replica read -> v1
t=60 write v2 on primary, replica applies at t=100
t=80 replica read -> v1 (stale)
t=110 replica read -> v2
```

Doosra program sync chunne ki keemat batata hai aur fencing dikhata hai: purane epoch wala purana leader mana kar diya jaata hai.

```java SyncVsAsyncDemo.java run
// Async vs sync: latency paid per write vs writes lost on failover.
public class SyncVsAsyncDemo {
    public static void main(String[] args) {
        int writesPerSecond = 5000;
        int lagMs = 40;
        int atRisk = writesPerSecond * lagMs / 1000;
        double localFlushMs = 1.5;
        double roundTripMs = 2.5;
        System.out.println("async: commit in " + localFlushMs + " ms, up to " + atRisk + " writes lost if leader dies");
        System.out.println("sync: commit in " + (localFlushMs + roundTripMs) + " ms, 0 acknowledged writes lost");
        int currentEpoch = 2;
        int oldLeaderEpoch = 1;
        System.out.println("old leader (epoch " + oldLeaderEpoch + ") write accepted: " + (oldLeaderEpoch == currentEpoch));
        System.out.println("new leader (epoch " + currentEpoch + ") write accepted: " + (currentEpoch == currentEpoch));
    }
}
```

**Expected output**

```output
async: commit in 1.5 ms, up to 200 writes lost if leader dies
sync: commit in 4.0 ms, 0 acknowledged writes lost
old leader (epoch 1) write accepted: false
new leader (epoch 2) write accepted: true
```

## Dry run

Pehla write t=0 par v1 lagta hai, replica tak t=40 par scheduled. t=10 par replica v0 deta hai, stale — gayab order wala bug. Wahi user primary par pinned hai, use v1 dikhta hai: read-your-writes nibha. t=50 tak replica v1 apply kar chuka hai. t=60 wala write pattern dohrata hai: t=80 stale v1, t=110 v2. Replica peeche kabhi nahi jaata; lag sach ko der karta hai, ulta nahi ghumata.

Doosre program mein 5,000 × 40 ms = 200 writes raaste mein hain, async loss ki had. Sync 1.5 + 2.5 = 4.0 ms per commit dekar use acknowledged writes ke liye zero karta hai. Epoch check fencing dikhata hai: epoch 2 ke baad purane leader ka epoch-1 write reject hota hai.

## Common mistakes

- Har read replicas ko bhejna, user ke apne write ke turant baad wala read bhi, phir "gayab" orders debug karna.
- Dheeme writes theek karne ke liye replicas jodna. Har replica har write replay karta hai; write scaling ko doosra tool chahiye (yeh sharding chapter mein seekhoge).
- Jo follower pehle jawab de use promote kar dena, bina dekhe kisne sabse aage tak replay kiya hai.
- Semi-synchronous ko "zero data loss" kehna, jabki uska timeout wala raasta chupchaap async par gir jaata hai.
- Average lag dekhna, sabse kharab follower ka nahi; users sabse kharab par bhi girte hain.
- Log retention bhoolna: mara hua follower chupchaap leader ki disk bhar deta hai.

## Summary

- **Ek leader, delay wali copies.** Leader saare writes apne WAL mein order karta hai; followers use replay karte hain aur lag se peeche rehte hain.
- **Topology conflict ka faisla hai.** Single-leader write conflicts se bachata hai; multi-leader aur leaderless regional speed ya availability khareedte hain aur reconciliation se keemat dete hain.
- **Sync latency ke badle loss deta hai.** Async local-flush time mein commit hota hai aur lag × write-rate writes kho sakta hai (hamare hisaab mein 200); ek sync standby ek round trip leta hai aur acknowledge hue writes bachata hai.
- **Session guarantees user ko dikhne wale bug theek karti hain.** Read-your-writes aur monotonic reads leader pinning ya version tokens se nibhte hain, har read ko leader par bhejne se nahi.
- **Failover ko fencing chahiye.** Epoch check aur purane leader ko roke bina promotion split-brain ko bulawa hai, jahan do leaders alag-alag jaate hain.

Agla, sharding chapter data ko hi baant deta hai jab ek leader ki write ceiling hi problem ho.

## Practice

1. Ek leader har second 2,000 writes leta hai aur uske followers 250 ms peeche hain. Leader mar jaaye toh lagbhag kitne acknowledge hue writes khatre mein hain?

:::answer
2,000 × 0.25 = 500 writes raaste mein hain. Async replication mein, kisi bache hue follower ko woh na mile hon toh lagbhag 500 acknowledge hue writes kho sakte hain.
:::

2. Reads har second 12,000 hain aur tumhare paas 3 read replicas hain. Reads barabar bantein toh har replica kitne reads per second uthayega, aur leader 3,000 writes per second le toh har replica ko kitne writes replay karne padenge?

:::answer
Har replica 12,000 / 3 = 4,000 reads per second uthayega. Har ek ko saare 3,000 writes per second phir bhi replay karne padenge, kyunki replication har write har follower tak copy karta hai.
:::

3. Ek user apni profile badalti hai, refresh karti hai, purana naam dekhti hai, phir refresh karke naya naam dekhti hai. Kaunsi guarantee tooti, aur do ilaaj batao.

:::answer
Read-your-writes tooti: uske refresh ne peeche wala replica padha. Ilaaj: write ke baad kuch der uske reads leader par pin karo, ya write ka version/LSN read ke saath bhejo aur sirf us replica se serve karo jo utna replay kar chuka ho.
:::

4. Peak traffic par tumhari sync standby mar jaati hai. Do imaandaar choices kya hain, aur har ek kya risk leti hai?

:::answer
Standby wapas aane tak writes roko, acknowledge hua data bachao lekin availability kho do; ya async par giro, writes chalao lekin yeh risk lo ki leader crash ab haal ke acknowledge hue writes kho sakta hai. Yeh chunav pehle se configure aur alert hona chahiye, usi pal banaya hua nahi.
:::

## Interview Q&A

:::qa
Async ya sync replication: kaunsa chunoge?
---
Say: "Async leader ke local flush ke baad commit hota hai, isliye writes tez hain, lekin leader crash raaste wale writes kho sakta hai — lag guna write rate. Ek synchronous standby har commit par ek network round trip leta hai aur acknowledge hue writes bachata hai. Jo data kho nahi sakta uske liye sync, read scaling ke liye async replicas use karta hoon."
:::

:::qa
Split-brain kya hai aur use kaise rokte ho?
---
Say: "Split-brain matlab partition se kata purana leader aur naya promote hua leader dono writes lein aur alag-alag jaayein. Main use fencing se rokta hoon: purane leader ko roko ya block karo, aur har leadership term par epoch lagao taaki storage purane epoch wale writes reject kare. Fencing ke bina sirf promotion surakshit nahi hai."
:::

:::qa
Saare reads leader par bheje bina read-your-writes kaise dete ho?
---
Say: "Main sirf likhne wale user ke reads kuch der leader par pin karta hoon, ya commit position wapas deta hoon aur replica tab serve karta hai jab woh utna replay kar chuka ho. Baaki sab replicas se padhte rehte hain. Guarantee wahan nibhti hai jahan user use mehsoos karta hai, chhoti keemat par."
:::

:::qa
Replicas write throughput mein madad kyun nahi karte?
---
Say: "Har replica ko har write replay karna padta hai, isliye har ek leader ka poora write kaam aur apna read hissa karta hai. Replicas read load baantte hain aur fault tolerance dete hain. Ek leader ke writes saturate hon toh jawab data ko shard karna hai, uski aur copies nahi."
:::

:::qa
Production mein replication lag achanak kyun badhta hai?
---
Say: "Follower leader ke likhne ki raftaar se replay nahi kar pa raha: saturated disk ya CPU, replay rokne wali lambi analytics query, ya ek saath aaya bahut bada transaction. Us follower par bhaari reads use aur bigaadte hain, isliye main reads naape hue lag se route karta hoon aur threshold se upar wale followers hata deta hoon."
:::

## Problems

Is course ke peeche ke official docs:

1. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
2. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
3. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
4. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
6. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)

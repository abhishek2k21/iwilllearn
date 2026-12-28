---
title: "WebSockets, SSE and long polling"
slug: realtime-transports
section: system-design
description: "WebSocket banam SSE banam long polling, connection aur heartbeat hisaab, sticky sessions banam pub/sub fanout, reconnect backoff, ordering, aur proxy idle timeouts."
tags: [websocket, sse, polling]
code: java
interview:
  prompt: "You need live notifications and two-way chat for 200,000 connected users. In 90 seconds: WebSocket, SSE or polling for each, and how do connections survive deploys?"
  junior: "Use WebSockets for everything and sticky sessions so each user stays on one server. Heartbeats and reconnect handling can be added later if drops appear."
  senior: "Pick SSE for server-to-client notifications, with browser reconnect and Last-Event-ID replay, and WebSockets only where clients also stream, like chat. At an assumed 16 KB per connection, 200,000 connections need 3,125 MiB, about 8 nodes at 25,000 each; 25-second heartbeats add 8,000 pings/s and must sit below proxy idle timeouts. Deliver through pub/sub instead of sticky pinning, sequence events per channel to drop duplicates and replay gaps, bound slow-consumer queues, and jitter reconnects so a dead node's 25,000 clients return at about 833/s over 30 seconds, not at once."
---

## Why it matters

Delivery status refresh karke dekhna parcel ke liye baar-baar darwaze jaane jaisa hai: zyada-tar chakkar khaali, parcel dekhne ke turant baad bhi aa sakta hai. Realtime transports baar-baar checking ko ek connection se badalte hain jisse server kuch hote hi push kare.

Keemat: khule connections memory, file descriptors, load-balancer slots pakadte hain — chat, notifications, live scores, order tracking, streaming responses mein dikhta hai.

## Definition

**Realtime transport** pehle page load ke baad client/server updates ka tareeka hai. Chaar chunav direction, barbaad requests, operational keemat mein alag hain. Example: teen order events (paid, packed, shipped) polling se, teen held long-polls se, ek SSE stream se, ya ek WebSocket se aa sakte hain.

### Chaar transports

**Short polling:** client timer par normal GET bhejta hai, maano har 2 second. Simple aur stateless hai, lekin events kam hon toh zyada-tar responses "kuch nahi badla" kehte hain, aur update poore interval tak ruk sakta hai.

**Long polling:** server GET ko event aane ya timeout (maano 30 second) tak khula rakhta hai; client turant agla hold kholta hai. Teen events matlab lagbhag teen held requests, plus holds ke beech ka gap jahan events buffer ya cursor se replay na hon toh miss ho jaate hain.

**Server-Sent Events (SSE):** ek HTTP request (`Accept: text/event-stream`), aur server usi response par `data:` lines stream karta hai. Bilkul one-way hai; client actions normal POSTs se hote hain. Browser khud reconnect karke `Last-Event-ID` bhejta hai, taaki server buffer se replay kar sake.

**WebSockets:** HTTP upgrade (`101 Switching Protocols`) text ya binary frames ka full-duplex channel ban jaata hai. Yeh chat, multiplayer state aur collaborative editing ke liye sahi hai. Keemat: browser ka built-in reconnect ya replay nahi, woh aapko banana padta hai.

### Connections scale karna: per connection memory

Khaali connection muft nahi hota: kernel buffers, TLS state aur application state chahiye. Exact number stack se badalta hai, toh use measure karne wala assumption maano, constant nahi. Maano 16 KB per connection hai; toh 200,000 connections ko sirf state ke liye 3,125 MiB chahiye.

Ek node surakshit 25,000 connections rakhe toh 200,000 / 25,000 = 8 nodes, plus ek node girne ka headroom. File-descriptor limits per node connections plus outbound connections se zyada hon. Per-connection outbound queues bhi baandho, warna padhna band karne wala slow consumer memory badhata hai.

### Sticky sessions banam pub/sub fanout

Sockets stateful hote hain: node 1 par user A ko node 2 ka message tabhi milega jab kuch use paar le jaaye. **Sticky sessions** client ko ek node par pin karti hain, jo in-memory session state mein madad karta hai, lekin cross-node messages nahi pahunchaati aur rebalancing aur deploys se ladti hain.

Aam jawab **pub/sub backplane** hai: nodes har message channel par ek baar publish karte hain (example Redis Pub/Sub), subscribed nodes ko copy milti hai, aur har node sirf apne local members ko deta hai. 5,000-member room 20 messages per second par kinaron par 100,000 deliveries per second maangta hai, lekin backplane par per message per subscribed node ek publish jaata hai. Redis Pub/Sub kuch store nahi karta, toh disconnected clients messages miss karte hain; replay ke liye sequence ids wala stored stream ya log chahiye. Presence expiries ke saath rakho, kyunki crashed nodes purani entries chhodte hain.

### Heartbeat, idle timeouts aur reconnect storms

Proxies aur load balancers khaali dikhne wale connections band kar dete hain. Timeout product aur configuration se badalta hai — 60 second ek aam default example hai, universal value nahi — toh har hop check karo: client, CDN, load balancer, reverse proxy, server. Har 25 second heartbeat bytes behata rakhta hai 60-second window ke andar. SSE comment line (`: ping`) use karta hai; WebSockets ping/pong frames. Buffering proxy bhai-trap hai: response buffer karne wala proxy SSE events rok sakta hai, toh streaming responses par buffering band karo (example nginx par `X-Accel-Buffering: no`) aur no-cache headers rakho.

Heartbeats scale par keemat lete hain: 200,000 connections har 25 second ping karein toh poore fleet mein 8,000 pings per second. Sabse chhote idle timeout se surakshit neeche sabse lamba interval chuno; chhota interval maut jaldi pakadta hai lekin load aur battery drain badhata hai.

Reconnects thundering herd hain: 25,000-client node gire, sab ek second mein retry karein toh bache nodes par 25,000 koshishein ek saath. Jitter wala exponential backoff phailata hai: 1, 2, 4, 8 second, 30 cap tak dugna, har intezaar randomised (full jitter). 25,000 reconnects 30 second mein average ~833/second. Server retry hint (SSE `retry:`) aur `Retry-After` wala 503 bhi de sakta hai.

### Ordering aur miss hue events

Ek TCP connection bytes order mein deta hai, toh ek stream ke frames order mein aate hain. Yeh reconnects aur multiple publishers par khatam ho jaata hai: global order tabhi hai jab aap banayein, aam taur par badi keemat par. Room ke hisaab se order rakho: per channel monotonic sequence id, clients last-seen rakhein, duplicates giraayein, aur gap par replay maangein. SSE `Last-Event-ID` khud bhejta hai; WebSocket clients apna last sequence khud bhejte hain. Replay ke liye server-side buffer chahiye, clients kitni der bahar reh sakte hain us hisaab se size rakho.

### Trade-offs

| Row | Short polling | Long polling | SSE | WebSocket |
| --- | --- | --- | --- | --- |
| Direction | Client poochta, server jawab deta hai | Client poochta, server jawab rokta hai | Sirf server se client | Dono taraf, frames |
| 3 events ki requests | Interval par; bahut khaali | Lagbhag 3 held requests | 1 khula response | 1 upgraded connection |
| Reconnect aur replay | Agla poll; stateless | Client phir kholta hai; cursor chahiye | Browser auto-reconnect, `Last-Event-ID` | Reconnect aur replay aap banate ho |
| Binary data | Normal HTTP bodies | Normal HTTP bodies | Sirf text | Text aur binary frames |
| Kab use karein | Kam updates, sabse simple clients | Sakht proxies, purane clients | Notifications, feeds, token streaming | Chat, games, collaborative editing |
| Aam galti | Scale par khaali responses barbaad | Holds ke gap mein events miss | Stream par client messages bhejna | One-way feeds ke liye chun-na; heartbeat bhoolna |

Chunein: server-se-client par SSE, client bhi low-latency stream kare toh WebSockets, proxies streams/upgrades rokein toh long polling, updates kam/simplicity jeete toh hi short polling.

### Failure modes aur unke ilaaj

**Proxy ya load-balancer idle timeout.** Shaant connections beech stream mein band hote hain aur clients ko random drops dikhte hain. Ilaaj: raaste ke sabse chhote idle timeout se neeche heartbeat, aur har hop ki setting verify karo, default mat maano.

**Reconnect thundering herd.** Node failure ya deploy dasiyon hazaar clients ek saath wapas bhejta hai. Ilaaj: full jitter ke saath exponential backoff, server retry hints, deploys par dheere connection draining, aur ek node bhar ke clients ka headroom.

**Slow consumer.** Ek client padhna band karta hai aur uski outbound queue memory khaati hai ya doosron ko rokti hai. Ilaaj: bounded per-connection queues, peeche reh gaye clients ko drop ya disconnect karo, aur ek socket ko shared writer block na karne do.

**Reconnect ke baad miss ya duplicate events.** Gap mein hue events kho jaate hain, ya replay dikhaye hue phir bhejta hai. Ilaaj: per-channel sequence ids, client last-seen tracking, duplicate girana, gap par bounded buffer se replay.

**Sticky-session bheed.** Pin hue clients nodes asantulit karte hain aur draining rokte hain. Ilaaj: phir ban sakne wala connection state, pub/sub delivery, dheere draining.

**Fanout visphot.** Bada room har message ko hazaaron deliveries banata hai. Ilaaj: channel par ek baar publish karo, locally do, jahan allowed ho rapid updates jodo, bahut bade rooms shard karo.

## Example

### Estimation: connections, heartbeats, fanout

200,000 connections maane hue 16 KB har ek par 200,000 × 16 / 1024 = 3,125 MiB maangte hain. 25,000 per node par 8 nodes. Har 25 second heartbeats 200,000 / 25 = 8,000 pings per second jodte hain. 5,000-member room 20 messages per second par 100,000 deliveries per second maangta hai. Gire node ke 25,000 clients 30 second jittered backoff mein phailen toh average lagbhag 833 reconnects per second, ek saath 25,000 ki jagah.

Pehla program yahi capacity hisaab karta hai. Output se pehle heartbeat rate guess karo.

```java RealtimeCapacityDemo.java run
// Capacity math: memory, nodes, heartbeats, fanout, reconnects.
public class RealtimeCapacityDemo {
    public static void main(String[] args) {
        int connections = 200000;
        int kbPerConnection = 16; // assumption: measure your stack
        int memoryMiB = connections * kbPerConnection / 1024;
        int nodes = connections / 25000;
        int heartbeatsPerSec = connections / 25;
        int deliveriesPerSec = 5000 * 20; // room members x messages
        int reconnectsPerSec = 25000 / 30; // jittered over 30 seconds
        System.out.println("connection memory MiB=" + memoryMiB);
        System.out.println("nodes at 25000 each=" + nodes);
        System.out.println("heartbeats per sec=" + heartbeatsPerSec);
        System.out.println("room deliveries per sec=" + deliveriesPerSec);
        System.out.println("spread reconnects per sec~" + reconnectsPerSec);
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
connection memory MiB=3125
nodes at 25000 each=8
heartbeats per sec=8000
room deliveries per sec=100000
spread reconnects per sec~833
```

Dusra program reconnect ke baad per-channel sequence handling dikhata hai: duplicates girte hain, gap report hota hai, aur replay hue events order mein bharte hain.

```java SequenceGapDemo.java run
// Sequence ids per channel: drop duplicates, detect gaps, replay.
public class SequenceGapDemo {
    public static void main(String[] args) {
        int[] incoming = {101, 102, 102, 104, 103, 104};
        int lastSeen = 100;
        for (int id : incoming) {
            if (id <= lastSeen) {
                System.out.println(id + " duplicate, dropped");
            } else if (id == lastSeen + 1) {
                lastSeen = id;
                System.out.println(id + " accepted");
            } else {
                System.out.println(id + " gap, expected "
                    + (lastSeen + 1) + ", request replay");
            }
        }
        System.out.println("lastSeen=" + lastSeen);
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
101 accepted
102 accepted
102 duplicate, dropped
104 gap, expected 103, request replay
103 accepted
104 accepted
lastSeen=104
```

## Dry run

Pehla program: 3,125 MiB connection state, 8 nodes, 8,000 heartbeats aur 100,000 room deliveries per second; 25,000 reconnects 30 second mein average 833 per second — average hai, per-second guarantee nahi.

Dusra program: 101 aur 102 order mein accept hote hain; dusra 102 duplicate hai; 104, 103 se pehle aata hai toh gap report hota hai; replay hua 103, phir 104, accept hote hain. Kuch do baar nahi dikhta aur kuch chupchaap nahi chhootta.

## Common mistakes

- One-way feed ke liye WebSockets chun-na, phir woh reconnect aur replay phir banana jo SSE browser se deta hai.
- Proxy aur load-balancer idle timeouts bhoolna, ya har hop ke liye ek default value maan-na.
- Heartbeat na rakhna, ya raaste ke sabse chhote idle timeout se lamba heartbeat.
- Bina backoff ya jitter turant reconnect, ek node failure ko khud banaya overload bana kar.
- Alag nodes ke users ke beech message delivery ke liye sticky sessions par bharosa.
- Bina hadd per-connection outbound queues, taaki ek slow client sabke liye memory badhaye.
- Bina sequence ids publishers aur reconnects ke paar global ordering maan-na.

## Summary

- **Direction pehle tay karta hai.** Server-se-client ke liye SSE, two-way streaming ke liye WebSockets, sakht proxies ke liye long polling, updates kam hon toh short polling.
- **Connections memory aur descriptors lete hain.** Maane hue 16 KB har ek par 200,000 connections 3,125 MiB aur, 25,000 per node par, 8 nodes plus headroom maangte hain.
- **Delivery ke liye pub/sub pinning se behtar hai.** Channel par ek baar publish karo; har node local members ko deta hai. Redis Pub/Sub kuch store nahi karta, toh replay ke liye stream ya log chahiye.
- **Sabse chhote idle timeout se neeche heartbeat.** 60-second window mein har 25 second, yaad rakh kar ki 200,000 connections tab 8,000 baar per second ping karte hain.
- **Sequence ids reconnect surakshit karte hain.** Per-channel ids, duplicate girana, gap pakadna, aur jittered exponential backoff loss, repeats aur thundering herds rokte hain.

Agla, idempotency chapter dekhta hai ki retry hue requests dohrana surakshit kaise karein.

## Practice

1. Service 120,000 concurrent connections ki ummeed karti hai. Measurement lagbhag 24 KB per connection kehta hai, aur ek node surakshit 20,000 rakhta hai. Total connection memory kitni chahiye, aur headroom se pehle kitne nodes?

:::answer
Memory: 120,000 × 24 / 1024 = 2,812.5 MiB, lagbhag 2.8 GiB. Nodes: 120,000 / 20,000 = 6, plus headroom taaki ek node ke clients kahin aur ja sakein. 24 KB phir measure karne wala assumption hai, constant nahi.
:::

2. 40,000 clients rakhne wala node girta hai. Clients 20 second mein phaila jitter lekar reconnect karte hain. Average lagbhag kitne reconnects per second aate hain, aur average poori kahani kyun nahi hai?

:::answer
40,000 / 20 = 2,000 reconnects per second average. Jitter koshishein randomly phailata hai, toh kuch seconds average se garam chalte hain; bache nodes har reconnect par authentication aur subscription setup bhi dete hain, toh headroom bursts ke liye ho, sirf mean ke liye nahi.
:::

3. Client ne room mein aakhri sequence 57 dekha, phir use 58, 60, 59, 60 milte hain. Har ek ke saath woh kya kare?

:::answer
58 agla hai, accept karo. 60 gap chhodta hai (59 gayab), toh use roko ya buffer karo aur replay maango. 59 aakar accept hota hai, phir buffer ya phir bheja 60 ek baar accept hota hai; dusra 60 duplicate hai aur girta hai. Aakhri lastSeen 60 hai.
:::

4. Load balancer khaali connections 45 second baad band karta hai aur saamne wala proxy 30 second allow karta hai. Heartbeat interval kitna chuno, aur aur kya check karo?

:::answer
Heartbeat sabse chhote timeout, 30 second, ko margin ke saath haraaye: lagbhag har 15–20 second. Server ki apni idle settings aur koi CDN hop bhi check karo, pakka karo ki SSE responses proxy buffer nahi karta, aur infrastructure badalne ke baad phir check karo, kyunki defaults product se badalte hain.
:::

## Interview Q&A

:::qa
WebSocket, SSE, ya long polling: kaise chunte ho?
---
Say: "Direction pehle. Notifications ya streaming tokens jaise server-se-client updates ke liye SSE, kyunki woh plain HTTP hai browser auto-reconnect aur Last-Event-ID replay ke saath. Chat ya games jaise client bhi low latency se stream kare toh WebSockets, yeh maan kar ki reconnect aur replay main banaunga. Proxies streams ya upgrades rokein toh long polling, aur updates kam hon toh hi short polling."
:::

:::qa
200,000 concurrent connections tak kaise scale karte ho?
---
Say: "Per-connection budget measurement se: maane 16 KB har ek par 200,000 connections ~3,125 MiB, 25,000/node par 8 nodes plus node-girne ka headroom. File-descriptor limits badhata hoon, slow consumers ke liye outbound queues baandhta hoon, nodes peeche pub/sub backplane taaki koi node kisi user tak pahunche."
:::

:::qa
Sticky sessions ya pub/sub fanout?
---
Say: "Delivery ke liye pub/sub. Sticky sessions client ko node par pin karti hain; node 1 ke user ka message node 2 ke user tak nahi pahunchaati, aur rebalancing aur deploys se ladti hain. Redis Pub/Sub ke saath har node channel par ek baar publish karke local members ko deta hai. Pub/Sub kuch store nahi karta, toh replay sequence ids wale stream ya log se aata hai."
:::

:::qa
Reconnect thundering herds aur chup drops kaise rokte ho?
---
Say: "Sabse chhote proxy ya load-balancer idle timeout se neeche heartbeats chup drops rokte hain — 60-second window mein har 25 second, har hop check karke. Reconnects ke liye, full jitter ke saath cap tak dugna exponential backoff gire node ke 25,000 clients ko lagbhag 30 second mein phailata hai, lagbhag 833 per second, ek saath sab ki jagah."
:::

:::qa
Kaunsi ordering ka vaada kar sakte ho?
---
Say: "Ek connection par order, kyunki TCP bytes order mein deta hai. Reconnects aur publishers ke paar global order nahi hai, toh main room ya conversation ke hisaab se sequence rakhta hoon: monotonic ids, clients duplicates giraate hain, gaps pakadte hain, aur last-seen id se bounded buffer se replay maangte hain."
:::

## Problems

Is course ke peeche ke official docs:

1. [The WebSocket Protocol (RFC 6455)](https://www.rfc-editor.org/rfc/rfc6455.html)
2. [Server-Sent Events API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
3. [WebSockets API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
4. [AWS ALB connection idle timeout](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/application-load-balancers.html#connection-idle-timeout)
5. [Redis Pub/Sub](https://redis.io/docs/latest/develop/interact/pubsub/)
6. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

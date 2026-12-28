---
title: Chat
slug: chat
section: system-design
description: "50M daily users roz 20 messages bhejein to lagbhag 12,000 messages/s bante hain; ordering har conversation ki apni hoti hai, aur read receipts ke liye har user ka ek watermark kaafi hai."
tags: [chat, websocket, fanout]
code: java
interview:
  prompt: "Design chat for 50 million daily users sending 20 messages a day. In 90 seconds, cover ordering, offline delivery, and read receipts without a row per receipt."
  junior: "We will use WebSockets so messages come in real time and store messages in a database with timestamp. When user comes online, we fetch messages and show seen status from a table."
  senior: "That load is 1 billion messages a day, about 12,000 per second average, so gateways hold WebSocket connections and route by user. The server assigns a per-conversation sequence number, because client clocks disagree and a global counter would bottleneck every send. Offline messages sync by last-seen sequence, retries carry a client message ID for dedupe, and read receipts are one watermark per user per conversation."
---

## Why it matters

Chat dekhne mein simple lagta hai: ek banda type karta hai, dusra dekh leta hai. Asli mushkil neeche hai: sahi order, offline sync, aur group fan-out bina flood ke. Asli job mein: app ke andar support chat, ya team messaging jahan "seen" ticks aur online dot expected hote hain.

## Definition

Ek post office socho jahan har gali ka apna numbered register hai. Har chitthi ko register mein agla number milta hai, isliye sab ek hi order mein padhte hain. Chat system bhi waisa hi karta hai: har conversation ki apni sequence hoti hai, aur har message ko us conversation mein agla number milta hai. Client gateway server se ek live connection rakhta hai, aam taur par WebSocket, taaki server naya message save hote hi push kar sake. User offline ho to message storage mein rukta hai aur wapas aane par sync ho jata hai.

### Pehle requirements

Functional: 1:1 aur group messages bhejo aur pao; delivery states dikhao (sent, delivered, read); presence dikhao (online ya last seen); reconnect par miss hue messages sync karo; receiver offline ho to push notification bhejo.

Non-functional: online user ko message ek second se kaafi kam mein mile; server ne message accept kar liya to woh khoye nahi; conversation ke har member ko ek hi order dikhe; retry se duplicate na bane. Media files object storage mein rehti hain; message mein sirf link hota hai.

### Estimation, math ke saath

Maan lo 50 million daily active users hain, aur har user roz 20 messages bhejta hai.

| Item | Math | Result |
| --- | --- | --- |
| Roz ke messages | 50M × 20 | 1 billion |
| Average send rate | 1B / 86,400 s | lagbhag 11,600, matlab 12,000 messages/s |
| Peak send rate | 5 × average | lagbhag 60,000 messages/s |
| Roz ka storage | 1B × lagbhag 200 bytes | lagbhag 200 GB/day |
| Saal ka storage | 200 GB × 365 | lagbhag 73 TB, 3 copies ke saath 219 TB |
| Peak connections | 10M online, 50,000 per gateway | lagbhag 200 gateway servers |
| Presence heartbeats | 10M users / 30 s | lagbhag 333,000 heartbeats/s |

200 bytes mein text, ids aur timestamps hain; photo-video alag store hote hain. Peak 60,000 messages/s aur 333,000 heartbeats/s design chalate hain; presence sasti honi chahiye.

### API aur connection design

Client ek WebSocket kholta hai aur use khula rakhta hai. Usi par woh frame bhejta hai, jaise `{"type":"send","conversationId":"c1","clientMsgId":"a-17","body":"hello"}`, aur naye messages, delivery updates aur presence changes ke frame paata hai. History ke liye normal request hoti hai: `GET /conversations/{id}/messages?afterSeq=120`.

Gateway stateful hai: shared store user-to-gateway map rakhta hai aur message usi gateway ko pub/sub se route hota hai. Gateway gire to users reconnect karke sync kar lete hain.

### Ordering: har conversation ki apni, global nahi

Do phones ki do ghadiyan hoti hain aur ghadiyan aapas mein nahi milti, isliye client timestamp se order nahi ban sakta. Server order deta hai. Har conversation ka apna sequence counter hai: pehle message ko 1, agle ko 2, aise hi aage. Har member isi sequence se sort karta hai, isliye sabko ek hi order dikhta hai.

Saari conversations ka global order nahi hota: A aur B ke counter alag hain. Ek global counter 60,000 messages/s par bottleneck banega aur fayda nahi dega. Per-conversation order hi imaandar promise hai.

Client apna banaya `clientMsgId` bhi bhejta hai. Network girne par client usi id se retry karta hai, aur server dusri copy save karne ke bajaye purani sequence wapas de deta hai. Isse send retry safe ho jata hai.

### Delivery states, imaandari se

Teen states, teen alag promises:

- **Sent**: server ne message save karke sequence de di. Ek tick.
- **Delivered**: receiver ke device ko message mila aur usne acknowledge kiya. Do ticks.
- **Read**: receiver ne conversation us message tak khola. Rang wale ticks.

"Delivered" matlab device ko mila, bande ne dekha nahi. Read matlab conversation khula, samjha nahi. Tick sirf aage badhta hai, peeche kabhi nahi.

### Read receipts aur presence scale par

Har message aur har reader ke liye ek receipt row likhna phat jayega: 256-member group mein ek message ke 255 receipt writes ho sakte hain. Iske bajaye watermark rakho. Har user har conversation ke liye ek number rakhta hai: `lastReadSeq`, sabse badi sequence jo usne padhi. 100 messages padhna ek watermark update hai, 100 writes nahi. Unread count hai `latestSeq - lastReadSeq`, aur kisi message ka "seen by" un members ki ginti hai jinka watermark us sequence par ya usse aage hai. Yahi trick delivered par bhi chalti hai: har user, har conversation, ek `lastDeliveredSeq`.

10M users ka 30-second heartbeat lagbhag 333,000 writes/s hai, isliye use main database mein mat likho. Khula WebSocket hi saboot hai; in-memory store short expiry ke saath user-to-gateway rakhta hai. Presence changes sirf khuli chat walon ko jate hain, aur "last seen" disconnect par ek baar likha jata hai.

### Group fan-out

Ek group message har member tak pahunchna hai. Chhote group mein fan-out on write theek hai: message ek baar save karo, phir har online member ke gateway ko push karo aur offline members ke liye push notification queue karo. 256-member group mein ek message ke 255 deliveries tak ho sakte hain; 50,000-member channel mein 49,999 honge. Bahut bade channels ke liye shape badlo: ek baar save karo, aur members channel kholne par sequence se naye messages pull kar lein, zyada se zyada ek halka "naye messages hain" nudge jaye. Chhote group push, bade channel pull. Cutoff ek tuning choice hai, koi law nahi.

### Production trade-offs

| Point | Har member ko push | Sequence se pull |
| --- | --- | --- |
| Kaise | Server har online member ko deta hai | Member kholne par `afterSeq` fetch karta hai |
| Live feel | Sabko turant | Nudge ho to turant, warna kholne par |
| Per message cost | Group size ke saath badhti hai | Ek save, reads phail jate hain |
| Offline users | Har member ko push notification | Wapas aane par sync; sirf badge count |
| Fits | 1:1 aur chhote groups | Bade channels aur announcement rooms |

Yahan sahi pick: 1:1 aur kuch sau members tak ke groups mein push, bade channels mein pull. Dono mein message sequence ke saath ek baar save hota hai; fan-out delivery hai, har member ki copy nahi.

### Failure modes

- Gateway crash: uske connections gir jate hain. Clients backoff aur jitter ke saath reconnect karte hain taaki 50,000 users ek hi second mein wapas na aayein, phir `afterSeq` se sync karte hain, kuch khota nahi.
- Retry ke baad duplicate send: wahi `clientMsgId` purani sequence wapas deta hai; dusri copy save nahi hoti.
- Receiver kai din offline: messages storage mein rukte hain; push notification sirf nudge hai, asli delivery reconnect par sync hai.
- Hot conversation: ek active group ek hi counter par writes jama karta hai; dusri conversations shard karo ya group todo.
- Presence store down: dots purane dikhenge, messaging chalegi. Delivery presence par nirbhar nahi honi chahiye.

## Example

Server message agli sequence ke saath save karke A ko acknowledge karta hai, B online ho to uske gateway ko route karta hai, offline ho to push queue karta hai.

:::diagram
title: Bhejo, sequence ke saath save karo, receiver gateway ko route karo
caption: A WebSocket par bhejta hai. Chat service message ko agli per-conversation sequence ke saath save karti hai, A ko acknowledge karti hai, aur B ke gateway ko route karti hai, ya B offline ho to push queue karti hai.
lane: client A | gateway | chat service | message store
lane: chat service | gateway of B | client B
:::

```json
{ "type": "send", "conversationId": "c1", "clientMsgId": "a-17", "body": "hello" }
```

```json
{ "type": "ack", "clientMsgId": "a-17", "seq": 42, "state": "sent" }
```

Yeh program per-conversation sequences deta hai aur `clientMsgId` se retry safe banata hai. Do conversations ke counter alag hain, aur dobara bhejne par pehli sequence wapas milti hai.

```java ConversationSequencer.java run
import java.util.HashMap;

public class ConversationSequencer {
    // Next sequence per conversation; each conversation counts on its own
    static HashMap<String, Integer> nextSeq = new HashMap<>();
    // clientMsgId -> assigned sequence, so a retry returns the same seq
    static HashMap<String, Integer> seen = new HashMap<>();

    static int send(String conversationId, String clientMsgId, String body) {
        String key = conversationId + ":" + clientMsgId;
        if (seen.containsKey(key)) {
            System.out.println("retry " + clientMsgId + " -> seq " + seen.get(key) + " (no copy)");
            return seen.get(key);
        }
        int seq = nextSeq.getOrDefault(conversationId, 1);
        nextSeq.put(conversationId, seq + 1);
        seen.put(key, seq);
        System.out.println(conversationId + " seq " + seq + ": " + body);
        return seq;
    }

    public static void main(String[] args) {
        send("c1", "a-1", "hello");
        send("c1", "b-1", "hi there");
        send("c2", "a-9", "different chat");
        send("c1", "a-1", "hello"); // network retry, same clientMsgId
        send("c1", "a-2", "are you coming?");
    }
}
```

**Expected output**

```output
c1 seq 1: hello
c1 seq 2: hi there
c2 seq 1: different chat
retry a-1 -> seq 1 (no copy)
c1 seq 3: are you coming?
```

Dekho, `c2` 1 se shuru hota hai: sequences har conversation ki apni hoti hain, global nahi.

Dusra program group ke delivered aur read watermarks rakhta hai. Har member ka ek number, har message ki receipt row ki jagah leta hai.

```java ReadWatermark.java run
import java.util.HashMap;

public class ReadWatermark {
    public static void main(String[] args) {
        int latestSeq = 10; // newest message in the group
        HashMap<String, Integer> lastRead = new HashMap<>();
        lastRead.put("Asha", 10);
        lastRead.put("Bala", 7);
        lastRead.put("Cyrus", 10);
        lastRead.put("Diya", 4);

        for (String user : new String[] {"Asha", "Bala", "Cyrus", "Diya"}) {
            int unread = latestSeq - lastRead.get(user);
            System.out.println(user + " unread: " + unread);
        }

        int checkSeq = 8;
        int seenBy = 0;
        for (int watermark : lastRead.values()) {
            if (watermark >= checkSeq) {
                seenBy++;
            }
        }
        System.out.println("message " + checkSeq + " seen by " + seenBy + " of 4");

        // Bala reads everything: one watermark update, not 3 receipt writes
        lastRead.put("Bala", 10);
        System.out.println("Bala unread after reading: " + (latestSeq - lastRead.get("Bala")));
    }
}
```

**Expected output**

```output
Asha unread: 0
Bala unread: 3
Cyrus unread: 0
Diya unread: 6
message 8 seen by 2 of 4
Bala unread after reading: 0
```

## Dry run

Pehle program mein `c1` ko sequences 1 aur 2 milti hain, jabki `c2` ko alag se 1 milti hai, kyunki har conversation ka apna counter hai. `a-1` ki retry stored key `c1:a-1` dhoondh leti hai aur bina dobara save kiye seq 1 wapas deti hai, isliye `c1` ka agla asli message seq 3 hai, 4 nahi. Dusre program mein unread hai `latestSeq - lastReadSeq`: Bala ke 10 − 7 = 3 unread, Diya ke 10 − 4 = 6. Message 8 un members ne dekha jinka watermark kam se kam 8 hai, matlab Asha aur Cyrus, isliye 2 of 4. Phir Bala ek watermark 7 se 10 karta hai aur unread 0 ho jata hai.

## Common mistakes

- Client timestamps se ordering karna. Phone ki ghadiyan nahi milti, isliye do members ko alag order dikhega. Server ki sequence faisla karti hai.
- Saari conversations ka ek global order promise karna. Uske liye ek bottleneck counter chahiye aur koi do chats mila kar nahi padhta. Order har conversation ka rakho.
- Har message aur har reader ke liye ek read-receipt row. Bada group ek message ko saikdon receipt writes bana deta hai; har user aur har conversation ke liye ek watermark rakho.
- Har presence heartbeat main database mein likhna. 10M online users par yeh lagbhag 333,000 writes/s sirf "main yahan hoon" ke hain. Presence expiry ke saath memory mein rakho.
- "Delivered" ko "seen" samajhna. Delivered matlab device ne acknowledge kiya; read matlab conversation khula. Ticks imaandari se dikhao aur sirf aage badhao.
- `clientMsgId` na rakhna, isliye network girne ke baad retry wahi message dobara save kar deta hai.

## Summary

- 50M daily users roz 20 messages bhejein to average lagbhag 12,000 messages/s, peak lagbhag 60,000, aur copies se pehle roz lagbhag 200 GB naya message storage banta hai.
- Order har conversation ka hota hai: server us conversation mein agli sequence deta hai, aur conversations ke beech koi global order nahi hota.
- Sent, delivered aur read teen alag promises hain; delivered device ka acknowledgement hai, read khula hua conversation hai.
- Read receipts aur unread count har user aur har conversation ke ek watermark se aate hain, har message ki row se nahi.
- Presence khule connection aur expiry wale in-memory store par chalti hai, kyunki akele heartbeats lagbhag 333,000 writes/s honge.

Agla chapter stateless services aur autoscaling hai, jo batata hai ki gateway aur service tiers connection count ke saath kaise badhte hain.

## Practice

1. Ek chat app ke 80M daily users hain aur har user roz 15 messages bhejta hai. Average aur peak (5×) messages/s ka estimate lagao, aur 200 bytes per message par copies se pehle roz ka storage bhi.

:::answer
Roz ke messages: 80M × 15 = 1.2 billion. Average rate: 1.2B / 86,400 s lagbhag 13,900 messages/s hai, isliye 5× peak lagbhag 69,400 messages/s hoga. Storage: 1.2B × 200 bytes = copies se pehle 240 GB roz.
:::

2. Ek group mein latest sequence 25 hai. Meera ka read watermark 25, Rohan ka 19 aur Sana ka 22 hai. Har ek ke kitne unread messages hain, aur teeno mein se kitno ne message 23 dekha?

:::answer
Unread hai latest minus watermark: Meera 0, Rohan 6, Sana 3. Message 23 unhone dekha jinka watermark kam se kam 23 hai, matlab sirf Meera, isliye 1 of 3.
:::

3. Ek channel ke 20,000 members hain aur roz 100 messages aate hain. Push-to-every-member aur pull-by-sequence ki roz ki deliveries compare karo, aur batao kaun sa chunoge.

:::answer
Push matlab ek message ki 19,999 deliveries tak, isliye 100 messages par roz lagbhag 2 million deliveries, zyadatar un logon ko jo channel shayad kholein hi na. Pull har message ek baar save karta hai, roz 100 saves, aur members kholne par sequence se fetch kar lete hain. Itne bade channel ke liye pull chuno, zyada se zyada ek halka new-message nudge rakho.
:::

## Interview Q&A

:::qa
Conversation mein messages ka order kaise rakhte ho?
---
Server har message ko us conversation mein agli sequence number deta hai, aur har member usi se sort karta hai. Client ki ghadiyan nahi milti, isliye timestamp order nahi de sakta. Order har conversation ka hota hai, global nahi, kyunki ek global counter saare sends ko bottleneck kar dega.
:::

:::qa
Sent, delivered aur read ka asal matlab kya hai?
---
Sent matlab server ne message save karke sequence de di. Delivered matlab receiver ke device ne acknowledge kiya. Read matlab receiver ne conversation us message tak khola. Delivered seen nahi hai, aur ticks sirf aage badhne chahiye.
:::

:::qa
Bade group mein read receipts kaise scale karte hain?
---
Har user har conversation ke liye ek read watermark rakhta hai, sabse badi sequence jo usne padhi. Unread hai latest sequence minus watermark, aur seen-by un members ki ginti hai jinka watermark message ko paar karta hai. Bahut saare messages padhna ek update hai, har message ki row nahi.
:::

:::qa
10M online users ke liye presence kaise scale karte ho?
---
10M users ka har 30 second ka heartbeat lagbhag 333,000 writes/s hai, isliye presence short expiry ke saath in-memory store mein rehti hai, khule connection se refresh hoti hai. Changes sirf un logon ko jate hain jinke paas woh chat khuli hai, aur last-seen disconnect par ek baar likha jata hai.
:::

:::qa
Send timeout ho jaye aur client retry kare, duplicate kaise rokoge?
---
Client apna banaya clientMsgId bhejta hai. Server use assigned sequence ke saath store karta hai, isliye usi id ki retry dusri copy save karne ke bajaye purani sequence wapas deti hai.
:::

:::qa
Gateway server crash ho jaye to kya hota hai?
---
Uske live connections gir jate hain aur clients backoff aur jitter ke saath dusre gateways se reconnect karte hain taaki reconnect ki baadh na aaye. Phir har client apni last seen sequence ke baad ke messages sync karta hai, isliye saved messages khote nahi; sirf live push rukta hai.
:::

## Problems

WebSockets, pub/sub aur storage ke official references jo is design ke peeche hain:

1. [MDN WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
2. [Redis Pub/Sub](https://redis.io/docs/latest/develop/pubsub/)
3. [Amazon DynamoDB partition key design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)
4. [PostgreSQL unique constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
5. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
6. [Amazon SQS queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)

---
title: Chat
slug: chat
section: system-design
description: "50M daily users sending 20 messages a day is about 12,000 messages/s; ordering is per conversation, and read receipts use one watermark per user, not one row per message."
tags: [chat, websocket, fanout]
code: java
interview:
  prompt: "Design chat for 50 million daily users sending 20 messages a day. In 90 seconds, cover ordering, offline delivery, and read receipts without a row per receipt."
  junior: "We will use WebSockets so messages come in real time and store messages in a database with timestamp. When user comes online, we fetch messages and show seen status from a table."
  senior: "That load is 1 billion messages a day, about 12,000 per second average, so gateways hold WebSocket connections and route by user. The server assigns a per-conversation sequence number, because client clocks disagree and a global counter would bottleneck every send. Offline messages sync by last-seen sequence, retries carry a client message ID for dedupe, and read receipts are one watermark per user per conversation."
---

## Why it matters

Chat looks simple: one person types, the other person sees it. The hard parts hide underneath: messages must arrive in order, offline users must catch up later, and a group message must reach every member without flooding the system. Where you'll see this in a real job: a support chat inside an app, or team messaging where "seen" ticks and online dots are expected features.

## Definition

Think of a post office with a numbered register for each street. Every letter for one street gets the next number in that street's register, so everyone on the street reads letters in the same order. A chat system does the same: each conversation has its own sequence, and every message gets the next number in that conversation. Clients keep a live connection to a gateway server, usually a WebSocket, so the server can push a new message the moment it is saved. If a user is offline, the message waits in storage and syncs when they return.

### Requirements first

Functional: send and receive 1:1 and group messages; show delivery states (sent, delivered, read); show presence (online or last seen); sync missed messages after reconnect; send a push notification when the receiver is offline.

Non-functional: live delivery in well under a second for online users; no lost messages once the server accepts one; the same order for every member of a conversation; retries must not create duplicates. Media files stay in object storage; the message holds only a link.

### Estimation, with the math shown

Assume 50 million daily active users, and each sends 20 messages a day.

| Item | Math | Result |
| --- | --- | --- |
| Messages per day | 50M × 20 | 1 billion |
| Average send rate | 1B / 86,400 s | about 11,600, say 12,000 messages/s |
| Peak send rate | 5 × average | about 60,000 messages/s |
| Storage per day | 1B × about 200 bytes | about 200 GB/day |
| Storage per year | 200 GB × 365 | about 73 TB, about 219 TB with 3 copies |
| Peak connections | 10M online, 50,000 per gateway | about 200 gateway servers |
| Presence heartbeats | 10M users / 30 s | about 333,000 heartbeats/s |

The 200 bytes covers message text plus ids and timestamps; photos and videos are stored separately and only linked. Two numbers drive the design: 60,000 messages/s at peak, and 333,000 heartbeats/s just to say "I am online." Presence must be cheap, or it costs more than messaging itself.

### API and connection design

A client opens one WebSocket to a gateway and keeps it open. Over it, the client sends frames like `{"type":"send","conversationId":"c1","clientMsgId":"a-17","body":"hello"}` and receives frames for new messages, delivery updates, and presence changes. History uses normal requests: `GET /conversations/{id}/messages?afterSeq=120`.

The gateway holds the live connection, so it is stateful: the system must remember which gateway holds which user. A shared store maps user to gateway, and a message for an online user is routed to that gateway, often through a pub/sub channel. When a gateway dies, its users reconnect to other gateways and sync what they missed.

### Ordering: per conversation, not global

Two phones have two clocks, and clocks disagree, so client timestamps cannot order messages. The server assigns the order instead. Each conversation has a sequence counter: the first message gets 1, the next 2, and so on. Every member sorts by this sequence, so everyone sees the same order.

Notice what this does not promise: there is no single global order across all conversations. Conversation A and conversation B have separate counters, and nobody needs to compare them. A global counter for the whole system would be one bottleneck for 60,000 messages/s and would buy nothing. Per-conversation order is the honest, scalable promise. A unique message id can still exist for storage, but display order comes from the sequence.

The client also sends a `clientMsgId` it makes up. If the network drops after sending, the client retries with the same id, and the server returns the original sequence instead of saving a second copy. This makes send retries safe.

### Delivery states, honestly

Three states, three different promises:

- **Sent**: the server saved the message and gave it a sequence. One tick.
- **Delivered**: the receiver's device received it and acknowledged. Two ticks.
- **Read**: the receiver opened the conversation up to that message. Coloured ticks.

Be honest about the gaps. "Delivered" means a device got it, not that a person saw it. A read receipt means the conversation was opened, not that the message was understood. States can arrive out of order, so ticks only move forward, never backward.

### Read receipts and presence at scale

Writing one receipt row per message per reader explodes: a 256-member group would need up to 255 receipt writes for one message. Use a watermark instead. Each user stores one number per conversation: `lastReadSeq`, the highest sequence they have read. Reading 100 messages is one watermark update, not 100 writes. Unread count is `latestSeq - lastReadSeq`, and "seen by" for a message is the count of members whose watermark is at or past its sequence. The same trick works for delivered: one `lastDeliveredSeq` per user per conversation.

Presence is the other flood: 10M online users sending a heartbeat every 30 seconds is about 333,000 writes/s. So do not write heartbeats to the main database. The open WebSocket itself is proof of presence: the gateway knows who is connected, and a shared in-memory store holds user-to-gateway with a short expiry refreshed in batches. Presence changes go only to people with that chat open. "Last seen" is written once, when the connection closes.

### Group fan-out

One group message must reach every member. For a small group, fan-out on write is fine: save the message once, then push it to each online member's gateway and queue a push notification for offline members. A 256-member group means up to 255 deliveries per message; a 50,000-member channel would mean 49,999. For very large channels, switch shape: save once, and let members pull new messages by sequence when they open the channel, with at most a lightweight "new messages" nudge. Small groups push; huge channels pull. The cutoff is a tuning choice, not a law.

### Trade-offs in production

| Point | Push to every member | Pull by sequence |
| --- | --- | --- |
| How | Server delivers to each online member | Member fetches `afterSeq` on open |
| Live feel | Instant for everyone | Instant only if nudged; else on open |
| Cost per message | Grows with group size | One save, reads spread out |
| Offline users | Push notification per member | Sync on return; badge counts only |
| Fits | 1:1 and small groups | Large channels and announcement rooms |

Fair pick here: push for 1:1 and groups up to a few hundred members, pull for large channels. Either way the message is saved once; fan-out is delivery, not a copy per member.

### Failure modes

- Gateway crashes: its connections drop. Clients reconnect with backoff and jitter so 50,000 users do not return in the same second, then sync with `afterSeq` so nothing is lost.
- Duplicate send after a retry: the same `clientMsgId` returns the original sequence; no second copy is saved.
- Receiver offline for days: messages wait in storage; push notifications are best-effort nudges, and sync on reconnect is the real delivery.
- Hot conversation: one very active group concentrates writes on one sequence counter. That is the price of one shared order; shard other conversations elsewhere and accept this limit, or split the group.
- Presence store down: online dots go stale, but messaging still works. Presence is decoration; delivery must not depend on it.

## Example

A sends a message. The server saves it with the next sequence for that conversation, acknowledges A, routes it to B's gateway if B is online, and queues a push if B is offline. B's device acknowledges delivery, and later B's read watermark moves.

:::diagram
title: Send, save with sequence, route to the receiver gateway
caption: A sends over a WebSocket. The chat service saves the message with the next per-conversation sequence, acknowledges A, and routes it to B's gateway, or queues a push if B is offline.
lane: client A | gateway | chat service | message store
lane: chat service | gateway of B | client B
:::

```json
{ "type": "send", "conversationId": "c1", "clientMsgId": "a-17", "body": "hello" }
```

```json
{ "type": "ack", "clientMsgId": "a-17", "seq": 42, "state": "sent" }
```

This program assigns per-conversation sequences and makes retries safe with `clientMsgId`. Two conversations have independent counters, and a repeated send returns the first sequence.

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

Note `c2` starts at 1: sequences are per conversation, not global.

The second program tracks delivered and read watermarks for a group. One number per member replaces one receipt row per message.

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

In the first program, `c1` gets sequences 1 and 2, while `c2` independently gets 1, because each conversation has its own counter. The retry of `a-1` finds the stored key `c1:a-1` and returns seq 1 without saving again, so the next real message in `c1` is seq 3, not 4. In the second program, unread is `latestSeq - lastReadSeq`: Bala has 10 − 7 = 3 unread, Diya has 10 − 4 = 6. Message 8 is seen by members with watermark at least 8, which is Asha and Cyrus, so 2 of 4. Bala then moves one watermark from 7 to 10 and unread becomes 0.

## Common mistakes

- Ordering by client timestamps. Phone clocks disagree, so two members see different orders. The server sequence decides.
- Promising one global order for all conversations. It needs one bottleneck counter and nobody reads two chats interleaved. Order per conversation.
- One read-receipt row per message per reader. A large group turns one message into hundreds of receipt writes; store one watermark per user per conversation.
- Writing every presence heartbeat to the main database. At 10M online users that is about 333,000 writes/s of pure "I am here." Keep presence in memory with expiry.
- Treating "delivered" as "seen." Delivered means a device acknowledged; read means the conversation was opened. Show ticks honestly and only move them forward.
- No `clientMsgId`, so a retry after a network drop saves the same message twice.

## Summary

- At 50M daily users sending 20 messages a day, expect about 12,000 messages/s on average, about 60,000 at peak, and about 200 GB of new message storage a day before copies.
- Order is per conversation: the server assigns the next sequence in that conversation, and there is no global order across conversations.
- Sent, delivered, and read are three different promises; delivered is a device acknowledgement, read is an opened conversation.
- Read receipts and unread counts come from one watermark per user per conversation, not one row per message.
- Presence rides on the open connection and an in-memory store with expiry, because heartbeats alone would be about 333,000 writes/s.

Next chapter is stateless services and autoscaling, which is how the gateway and service tiers grow with connection count.

## Practice

1. A chat app has 80M daily users sending 15 messages a day each. Estimate average and peak (5×) messages/s, and storage per day at 200 bytes per message before copies.

:::answer
Messages per day: 80M × 15 = 1.2 billion. Average rate: 1.2B / 86,400 s is about 13,900 messages/s, so peak at 5× is about 69,400 messages/s. Storage: 1.2B × 200 bytes = 240 GB per day before copies.
:::

2. In a group, the latest sequence is 25. Meera's read watermark is 25, Rohan's is 19, and Sana's is 22. How many unread messages does each have, and how many of the three have seen message 23?

:::answer
Unread is latest minus watermark: Meera 0, Rohan 6, Sana 3. Message 23 is seen by members with watermark at least 23, which is only Meera, so 1 of 3.
:::

3. A channel has 20,000 members and gets 100 messages a day. Compare push-to-every-member with pull-by-sequence in deliveries per day, and say which you pick.

:::answer
Push means up to 19,999 deliveries per message, so about 2 million deliveries a day for 100 messages, most to people who may never open the channel. Pull saves each message once, 100 saves a day, and members fetch by sequence when they open it. Pick pull for a channel this large, with at most a lightweight new-message nudge.
:::

## Interview Q&A

:::qa
How do you order messages in a conversation?
---
The server assigns each message the next sequence number in that conversation, and every member sorts by it. Client clocks disagree, so timestamps cannot decide order. The order is per conversation, not global, because a single global counter would bottleneck all sends.
:::

:::qa
What do sent, delivered, and read actually mean?
---
Sent means the server saved the message and assigned its sequence. Delivered means the receiver's device acknowledged it. Read means the receiver opened the conversation up to that message. Delivered is not seen, and ticks should only move forward.
:::

:::qa
How do read receipts scale in a large group?
---
Each user stores one read watermark per conversation, the highest sequence they have read. Unread is latest sequence minus watermark, and seen-by counts members whose watermark passes the message. Reading many messages is one update, not one row per message.
:::

:::qa
How do you scale presence for 10M online users?
---
A heartbeat every 30 seconds from 10M users is about 333,000 writes/s, so presence stays in an in-memory store with short expiry, refreshed by the open connection. Changes go only to people with that chat open, and last-seen is written once on disconnect.
:::

:::qa
A send times out and the client retries. How do you avoid a duplicate?
---
The client sends a clientMsgId it generated. The server stores it with the assigned sequence, so a retry with the same id returns the original sequence instead of saving a second copy.
:::

:::qa
What happens when a gateway server crashes?
---
Its live connections drop and clients reconnect to other gateways with backoff and jitter to avoid a reconnect storm. Each client then syncs messages after its last seen sequence, so saved messages are not lost; only live push pauses.
:::

## Problems

Official references on WebSockets, pub/sub, and storage behind this design:

1. [MDN WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
2. [Redis Pub/Sub](https://redis.io/docs/latest/develop/pubsub/)
3. [Amazon DynamoDB partition key design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)
4. [PostgreSQL unique constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
5. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
6. [Amazon SQS queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)

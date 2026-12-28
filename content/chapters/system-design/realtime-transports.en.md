---
title: "WebSockets, SSE and long polling"
slug: realtime-transports
section: system-design
description: "WebSocket versus SSE versus long polling, connection and heartbeat math, sticky sessions versus pub/sub fanout, reconnect backoff, ordering, and proxy idle timeouts."
tags: [websocket, sse, polling]
code: java
interview:
  prompt: "You need live notifications and two-way chat for 200,000 connected users. In 90 seconds: WebSocket, SSE or polling for each, and how do connections survive deploys?"
  junior: "Use WebSockets for everything and sticky sessions so each user stays on one server. Heartbeats and reconnect handling can be added later if drops appear."
  senior: "Pick SSE for server-to-client notifications, with browser reconnect and Last-Event-ID replay, and WebSockets only where clients also stream, like chat. At an assumed 16 KB per connection, 200,000 connections need 3,125 MiB, about 8 nodes at 25,000 each; 25-second heartbeats add 8,000 pings/s and must sit below proxy idle timeouts. Deliver through pub/sub instead of sticky pinning, sequence events per channel to drop duplicates and replay gaps, bound slow-consumer queues, and jitter reconnects so a dead node's 25,000 clients return at about 833/s over 30 seconds, not at once."
---

## Why it matters

Refreshing delivery status every few seconds is like walking to the door again and again for the parcel: most trips find nothing, and it can arrive just after you looked. Realtime transports replace repeated checking with a connection the server pushes through the moment something happens.

Cost: open connections hold memory, file descriptors, load-balancer slots — chat, notifications, live scores, order tracking, streaming responses.

## Definition

A **realtime transport** is how updates travel client/server after first page load. Four choices differ in direction, wasted requests, operational cost. Example: three order events (paid, packed, shipped) by polling, three held long-polls, one SSE stream, or one WebSocket.

### The four transports

**Short polling:** the client sends a normal GET on a timer, say every 2 seconds. Simple and stateless, but sparse events mean most responses say "nothing changed", and updates wait up to a full interval.

**Long polling:** the server holds a GET open until an event arrives or a timeout (say 30 seconds) expires; the client immediately opens the next hold. Three events mean about three held requests, plus a gap between holds where events need buffering or a cursor, or they are missed.

**Server-Sent Events (SSE):** one HTTP request (`Accept: text/event-stream`), and the server streams `data:` lines down that response. Strictly one-way; client actions use normal POSTs. Browsers reconnect automatically with `Last-Event-ID` for replay from a server buffer.

**WebSockets:** an HTTP upgrade (`101 Switching Protocols`) becomes a full-duplex channel of text or binary frames. That suits chat, multiplayer state, and collaborative editing. The price: no built-in browser reconnect or replay, so you build both.

### Scaling connections: memory per connection

An idle connection is not free. Each socket needs kernel buffers, TLS state where used, and application state such as user id, subscriptions, and outbound queue. The exact figure varies by stack and buffer settings, so treat any number as an assumption to measure, not a constant. Suppose measurement says about 16 KB per connection. Then 200,000 concurrent connections need 200,000 × 16 KB = 3,125 MiB of memory just for connection state, before message processing.

At 25,000 connections per node that is 200,000 / 25,000 = 8 nodes, plus headroom for a node loss. File-descriptor limits must exceed connections per node plus outbound connections. Bound per-connection outbound queues too, or a slow consumer that stops reading grows memory.

### Sticky sessions versus pub/sub fanout

Sockets are stateful: user A on node 1 cannot receive node 2's message unless something carries it across. **Sticky sessions** pin a client to one node, helping in-memory session state, but they do not deliver cross-node messages and they fight rebalancing and deploys.

The usual answer is a **pub/sub backplane**: nodes publish each message once to a channel (for example Redis Pub/Sub), subscribed nodes receive a copy, and each delivers only to its local members. A 5,000-member room at 20 messages per second means 100,000 deliveries per second at the edges, but one publish per message per subscribed node on the backplane. Redis Pub/Sub stores nothing, so disconnected clients miss messages; replay needs a stored stream or log with sequence ids. Track presence with expiries, since crashed nodes leave stale entries.

### Heartbeat, idle timeouts, and reconnect storms

Proxies and load balancers close connections that look idle. The timeout varies by product and configuration — 60 seconds is a common default example, not a universal value — so check every hop: client, CDN, load balancer, reverse proxy, and server. A heartbeat every 25 seconds keeps bytes flowing well inside a 60-second window. SSE uses a comment line (`: ping`); WebSockets use ping/pong frames. Buffering proxies are the sibling trap: a proxy that buffers the response can hold SSE events back, so streaming responses need buffering disabled (for example `X-Accel-Buffering: no` on nginx) and no-cache headers.

Heartbeats cost at scale: 200,000 connections pinging every 25 seconds is 8,000 pings per second fleet-wide. Choose the longest interval safely below the smallest idle timeout; shorter detects death sooner but multiplies load and battery drain.

Reconnects are the thundering herd: a 25,000-client node dies, all retry within a second, survivors face 25,000 attempts at once plus authentication/subscription setup. Exponential backoff with jitter spreads them: roughly 1, 2, 4, 8 seconds, doubling to a 30-second cap, each wait randomised (full jitter: uniform between 0 and the cap). Spreading 25,000 over 30 seconds averages ~833/second — survivable. Servers can send a retry hint (SSE `retry:`) and shed with 503 plus `Retry-After` while recovering.

### Ordering and missed events

One TCP connection delivers bytes in order, so frames on a single stream arrive in order. That ends at reconnects and multiple publishers: no global order exists unless you build one, usually at high cost. Order per room instead: monotonic sequence id per channel, clients track last-seen, drop duplicates, and request replay on a gap. SSE sends `Last-Event-ID` automatically; WebSocket clients send their last sequence themselves. Replay needs a server-side buffer sized by how long clients may be away.

### Trade-offs

| Row | Short polling | Long polling | SSE | WebSocket |
| --- | --- | --- | --- | --- |
| Direction | Client asks, server answers | Client asks, server holds answer | Server to client only | Both directions, frames |
| Requests for 3 events | Depends on interval; many empty | About 3 held requests | 1 open response | 1 upgraded connection |
| Reconnect and replay | Next poll; naturally stateless | Client reopens; needs cursor | Browser auto-reconnect, `Last-Event-ID` | You build reconnect and replay |
| Binary data | Normal HTTP bodies | Normal HTTP bodies | Text only | Text and binary frames |
| When to use | Rare updates, simplest clients | Restrictive proxies, legacy clients | Notifications, feeds, token streaming | Chat, games, collaborative editing |
| Common pitfall | Wasted empty responses at scale | Events missed in the gap between holds | Trying to send client messages up the stream | Picking it for one-way feeds; forgetting heartbeats |

Pick SSE for server-to-client updates, WebSockets when the client also streams low-latency, long polling where proxies block streams/upgrades, short polling only when updates are rare and simplicity wins.

### Failure modes and their mitigations

**Proxy or load-balancer idle timeout.** Quiet connections are closed mid-stream and clients see random drops. Mitigation: heartbeat below the smallest idle timeout on the path, and verify each hop's setting instead of assuming a default.

**Reconnect thundering herd.** A node failure or deploy sends tens of thousands of clients back at once. Mitigation: exponential backoff with full jitter, server retry hints, gradual connection draining on deploys, and capacity headroom for a node's worth of clients.

**Slow consumer.** One client stops reading and its outbound queue grows until memory suffers or it blocks others. Mitigation: bounded per-connection queues, drop or disconnect clients that fall behind, and never let one socket block a shared writer.

**Missed or duplicated events after reconnect.** Events fired during the gap are lost, or replay resends ones already shown. Mitigation: per-channel sequence ids, client last-seen tracking, duplicate dropping, gap-triggered replay from a bounded buffer.

**Sticky-session pile-up.** Pinned clients unbalance nodes and block draining. Mitigation: reconstructable connection state, pub/sub delivery, gradual draining.

**Fanout explosion.** A huge room turns each message into thousands of deliveries. Mitigation: publish once per channel, deliver locally, coalesce rapid updates where allowed, shard very large rooms.

## Example

### Estimation: connections, heartbeats, fanout

200,000 connections at an assumed 16 KB each need 200,000 × 16 / 1024 = 3,125 MiB. At 25,000 per node that is 8 nodes. Heartbeats every 25 seconds add 200,000 / 25 = 8,000 pings per second fleet-wide. A 5,000-member room at 20 messages per second needs 100,000 deliveries per second. A dead node's 25,000 clients spread over 30 seconds of jittered backoff average about 833 reconnects per second instead of 25,000 at once.

The first program does this capacity arithmetic. Guess the heartbeat rate before reading the output.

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

The second program models per-channel sequence handling after a reconnect: duplicates are dropped, a gap is reported, and replayed events fill it in order.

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

First program: 3,125 MiB of connection state, 8 nodes, 8,000 heartbeats and 100,000 room deliveries per second; 25,000 reconnects over 30 seconds average 833 per second — an average, not a per-second guarantee.

Second program: 101 and 102 are accepted in sequence; the second 102 is a duplicate; 104 arrives before 103, so a gap is reported; replayed 103, then 104, are accepted. Nothing shows twice or is silently skipped.

## Common mistakes

- Picking WebSockets for a one-way feed, then rebuilding reconnect and replay that SSE gives through the browser.
- Forgetting proxy and load-balancer idle timeouts, or assuming one default value for every hop.
- No heartbeat, or a heartbeat longer than the smallest idle timeout on the path.
- Immediate reconnect with no backoff or jitter, turning one node failure into a self-made overload.
- Relying on sticky sessions for message delivery between users on different nodes.
- Unbounded per-connection outbound queues, so one slow client grows memory for everyone.
- Assuming global message ordering across publishers and reconnects without sequence ids.

## Summary

- **Direction decides first.** SSE for server-to-client, WebSockets for two-way streaming, long polling for restrictive proxies, short polling when updates are rare.
- **Connections cost memory and descriptors.** At an assumed 16 KB each, 200,000 connections need 3,125 MiB and, at 25,000 per node, 8 nodes plus headroom.
- **Pub/sub beats pinning for delivery.** Publish once per channel; each node delivers to its local members. Redis Pub/Sub stores nothing, so replay needs a stream or log.
- **Heartbeat below the smallest idle timeout.** Every 25 seconds inside a 60-second window, remembering 200,000 connections then ping 8,000 times per second.
- **Sequence ids make reconnect safe.** Per-channel ids, duplicate dropping, gap detection, and jittered exponential backoff prevent loss, repeats, and thundering herds.

Next, the idempotency chapter covers making retried requests safe to repeat.

## Practice

1. A service expects 120,000 concurrent connections. Measurement shows about 24 KB per connection, and one node safely holds 20,000. How much connection memory is needed in total, and how many nodes before headroom?

:::answer
Memory: 120,000 × 24 / 1024 = 2,812.5 MiB, about 2.8 GiB. Nodes: 120,000 / 20,000 = 6, plus headroom so one node's clients can land elsewhere. The 24 KB is an assumption to re-measure, not a constant.
:::

2. A node holding 40,000 clients dies. Clients reconnect with jitter spread over 20 seconds. About how many reconnects per second arrive on average, and why is the average not the whole story?

:::answer
40,000 / 20 = 2,000 reconnects per second on average. Jitter spreads attempts randomly, so some seconds run hotter than the average; survivors also pay authentication and subscription setup per reconnect, so headroom must cover bursts, not just the mean.
:::

3. A client last saw sequence 57 in a room, then receives 58, 60, 59, 60. What should it do with each?

:::answer
58 is next, accept it. 60 leaves a gap (59 missing), so hold or buffer it and request replay. 59 arrives and is accepted, then the buffered or resent 60 is accepted once; the second 60 is a duplicate and is dropped. Final lastSeen is 60.
:::

4. Your load balancer closes idle connections after 45 seconds and a proxy in front allows 30 seconds. What heartbeat interval do you choose, and what else do you check?

:::answer
Heartbeat must beat the smallest timeout, 30 seconds, with margin: about every 15–20 seconds. Also check the server's own idle settings and any CDN hop, confirm SSE responses are not buffered by the proxy, and re-check after infrastructure changes, since defaults vary by product.
:::

## Interview Q&A

:::qa
WebSocket, SSE, or long polling: how do you choose?
---
Say: "Direction first. SSE for server-to-client updates like notifications or streaming tokens, because it is plain HTTP with browser auto-reconnect and Last-Event-ID replay. WebSockets when the client also streams with low latency, like chat or games, accepting that I build reconnect and replay. Long polling where proxies block streams or upgrades, and short polling only when updates are rare."
:::

:::qa
How do you scale to 200,000 concurrent connections?
---
Say: "Budget per connection from measurement: assumed 16 KB each, 200,000 connections need ~3,125 MiB; 25,000/node is 8 nodes plus node-loss headroom. I raise file-descriptor limits, bound outbound queues for slow consumers, and put a pub/sub backplane behind nodes so any node reaches any user."
:::

:::qa
Sticky sessions or pub/sub fanout?
---
Say: "Pub/sub for delivery. Sticky sessions only pin a client to a node; they do not get a message from a user on node 1 to a user on node 2, and they fight rebalancing and deploys. With Redis Pub/Sub each node publishes once per channel and delivers to its local members. Since Pub/Sub stores nothing, replay comes from a stream or log with sequence ids."
:::

:::qa
How do you stop reconnect thundering herds and silent drops?
---
Say: "Heartbeats below the smallest proxy or load-balancer idle timeout stop silent drops — every 25 seconds inside a 60-second window, checking every hop. For reconnects, exponential backoff doubling to a cap with full jitter spreads a dead node's 25,000 clients over about 30 seconds, roughly 833 per second, instead of all at once."
:::

:::qa
What ordering can you promise?
---
Say: "Order on one connection, because TCP delivers bytes in order. Across reconnects and publishers there is no global order, so I sequence per room or conversation: monotonic ids, clients drop duplicates, detect gaps, and request replay from a bounded buffer using their last-seen id."
:::

## Problems

Official docs behind this course:

1. [The WebSocket Protocol (RFC 6455)](https://www.rfc-editor.org/rfc/rfc6455.html)
2. [Server-Sent Events API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
3. [WebSockets API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
4. [AWS ALB connection idle timeout](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/application-load-balancers.html#connection-idle-timeout)
5. [Redis Pub/Sub](https://redis.io/docs/latest/develop/interact/pubsub/)
6. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

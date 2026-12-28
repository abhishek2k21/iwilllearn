---
title: gRPC and GraphQL
slug: api-styles
section: system-design
description: "REST, GraphQL, gRPC, WebSocket, SSE and webhooks compared: when each wins, GraphQL's N+1, gRPC streaming, and the cost of realtime."
tags: [rest, grpc, graphql]
code: java
interview:
  prompt: "A mobile app, a partner API, internal services, and live order updates all need data. In 90 seconds: which API style for each, and what breaks if you pick only one?"
  junior: "I would use REST for everything because it is standard and easy to cache. For live updates the app can poll often, and GraphQL or gRPC can be added later if needed."
  senior: "REST for partners, GraphQL only where screens truly need different fields, gRPC with deadlines between internal services, and SSE or WebSocket for live updates. The numbers decide: a 400-byte card where the phone needs 80 wastes about 320 MB a day at a million calls, while 100,000 clients polling every 10 seconds make 10,000 requests per second. Guard GraphQL with depth limits and DataLoader batching so 50 posts do not become 51 queries."
---

## Why it matters

Think of sending a message: a letter you wait to have answered, a phone call where both sides talk, a radio flowing one way, a courier at your door. API styles differ as much: not only in format, but in who starts the talk and how long it lasts.

The wrong style costs real things: wasted mobile bytes, thousands of idle server connections, or one query touching the database a hundred times. Interviewers want the client and the direction of talk, not one style's name. Where you'll see this in a real job: a public API, a mobile app, internal services and live updates in one system.

## Definition

An API style is the decision of what shape two programs talk in and in which direction: who starts the request, who decides the shape of the reply, and how long the connection stays open.

In REST the client sends an HTTP method on a resource and gets JSON back. In GraphQL it queries one endpoint and picks the fields itself. In gRPC both sides generate code from a contract and call a typed method in binary. In WebSocket one long connection lets both sides send anytime. In SSE (Server-Sent Events) the server holds an HTTP connection open and sends updates one way. A webhook reverses direction: on an event, the server `POST`s to a URL the client gave it.

No style is always better. "REST is always right" and "GraphQL will replace REST" are both false absolutes. The right questions are: who is the client, who owns the shape of the data, and is the talk one-shot or continuous?

### REST: the usual public default

A public endpoint `/cards/1` returns JSON and a status code. A browser, `curl` or a new partner can read it with no generated code, and a cache can store it by URL alone. Hence REST is the usual outside default — but a default is not an always.

The cost is over-fetching: the server sends the whole card, the screen needs part of it. In this lesson's numbers the card is 400 bytes and the phone needs 80, so 320 bytes are wasted on every call. The opposite cost is under-fetching: one screen needs several separate calls. Sometimes the fix for both is one better-designed endpoint, not a whole new style.

### GraphQL: the client owns the shape

When phone, web and other screens cut the same data into different fields, GraphQL lets the client pick fields in its query. In the numbers above, 80 bytes travel instead of 400. That win is real only when the screens truly differ; if every screen asks for the same fields, REST stays simple and GraphQL's cost is wasted.

Three costs follow. Caching is hard: every query can differ, so no cache key forms from the URL. A deep query can hand the server much work, so depth and complexity limits and a timeout are required. And there is N+1, shown below. Also, half a reply and half an error can arrive together, often as `200` with an `errors` list the client must read.

### gRPC: a typed call inside

When both services are yours, code is generated on both sides from a `.proto` file and the call looks like a method:

```proto
service CardService {
  rpc GetCard(GetCardRequest) returns (Card);
  rpc WatchCards(WatchRequest) returns (stream Card);
}
message GetCardRequest { int64 id = 1; }
message Card { int64 id = 1; string name = 2; int64 fee = 3; }
```

The binary payload is usually smaller than JSON and faster to parse, and a wrong field is caught at compile time. Browsers do not speak raw gRPC, so publicly keep it behind a gateway translating to JSON. Inside, not every call must be gRPC: with few calls, readable JSON may debug easier, and internal REST is fine.

gRPC streaming has four kinds: unary (one request, one reply), server streaming (one request, many replies — `WatchCards` above), client streaming (many requests, one reply) and bidirectional (both ways). Put a deadline, a total time limit, on every call and pass it downstream; without one, a stuck service hangs the whole chain. Proto compatibility rests on field numbers: add fields with new numbers, never reuse old ones, mark removed numbers `reserved`.

### WebSocket, SSE and webhooks: continuous or reversed

WebSocket is one long connection where both sides can send at any time. Chat, live games and collaborative editing are where it wins, when both sides need instant messages. The cost is the connection itself: every open connection holds memory and a socket on the server, and when the server restarts, every client reconnects at once.

In SSE the server holds an HTTP connection open and sends updates one way, server to client. A live score, a notification feed or a progress bar needs no more than that, and browsers support it natively, reconnecting by themselves when the connection drops. When the client must send something, it uses a normal `POST`. If both sides must talk continuously, SSE is not enough and WebSocket is the pick.

With a webhook the server `POST`s to the client's URL when an event happens, such as a successful payment. It wins when another company's server needs the news and cannot keep asking. Three rules: delivery is usually at-least-once, so drop duplicates by event id, exactly like idempotency; sign every webhook so the receiver knows the sender is real; and answer `2xx` quickly, queueing the work, or the sender times out and resends. Order is not guaranteed either, so carry a time or version in the event.

### Six styles, one table

| Row | REST | GraphQL | gRPC | WebSocket | SSE | Webhook |
| --- | --- | --- | --- | --- | --- | --- |
| Who starts | Client | Client | Client service | Client, then both | Client, then server | Server |
| Direction | Request-reply | Request-reply | Call, or streams both ways | Both ways, continuous | Server to client only | Server to client's URL |
| Who decides the shape | Server | Client's query | The `.proto` contract | Your message format | Your event format | The sender |
| Browser directly? | Yes | Yes | No, needs a gateway | Yes | Yes | No, needs a server URL |
| Caching | Easy, by URL | Hard | Usually none | None | None | None |
| Wins when | Public clients, stable resource | Many screens, different fields | Fast typed internal calls | Chat, live both ways | Live feed, one-way updates | Telling another server about an event |
| Common pitfall | Over-fetching | N+1, unlimited queries | Handing it to a browser, no deadline | Reconnect storm | Expecting two-way talk | Duplicates, no signature |

Which one should you pick? REST outside, GraphQL when screens differ, gRPC inside when calls are many, WebSocket for two-way live, SSE for one-way live, and webhooks to tell another server. One system can hold several styles; do not put all of them on every endpoint.

### Failure modes and mitigations

GraphQL N+1: a separate query runs for every item in a list. The mitigation is batching, such as DataLoader, which collects all ids and runs one query.

An unlimited GraphQL query: one deep query touches the database in many places. The mitigation is depth and complexity limits, a timeout, and pre-approved persisted queries on a public API.

A reconnect storm: when the server restarts, thousands of WebSocket or SSE clients reconnect together. The mitigation is backoff with jitter on the client, so they do not all arrive in the same second.

Webhook duplicates and reordering: the sender retries, so the same event can arrive again or late. The mitigation is dropping duplicates by event id and ignoring an older version.

A gRPC call with no deadline: a stuck service keeps the caller waiting and everything above it hangs too. The mitigation is a deadline on every call, passed downstream.

The cost of polling: if the client keeps asking for live data, most replies say "nothing changed". The mitigation is SSE or WebSocket when updates truly come often; for data that changes rarely, polling is cheaper.

## Example

### Estimation: bytes, queries and connections

The card is 400 bytes, the phone needs 80, a difference of 320 bytes per call. At one million calls a day the wasted data is 320 × 1,000,000 = 320,000,000 bytes, about 320 MB a day. These are lesson inputs, not a measured bill from an app; change the card size and the number changes.

Polling math: 100,000 clients asking every 10 seconds make 10,000 requests per second, most with empty replies. With WebSocket or SSE those 100,000 connections stay open; at roughly 10 KB each, that is about 1 GB just for connections. Both cost, in different places: polling in requests, connections in memory.

### N+1 in code

A GraphQL query asks for 50 posts and each author's name. A naive resolver runs a separate query per post: 1 for the posts, then 50 for the authors. DataLoader collects all author ids and runs one query. Guess first: how many queries in total, each way?

```java NPlusOneDemo.java run
import java.util.ArrayList;
import java.util.List;

// Naive resolver: one query per post for its author (N+1).
// Batched loader: collect all author ids, one query for all.
public class NPlusOneDemo {
    static int queries = 0;

    static List<Integer> fetchPosts() {
        queries++; // SELECT id, author_id FROM posts
        List<Integer> authorIds = new ArrayList<>();
        for (int i = 1; i <= 50; i++) {
            authorIds.add(100 + i);
        }
        return authorIds;
    }

    public static void main(String[] args) {
        List<Integer> authorIds = fetchPosts();
        for (int authorId : authorIds) {
            queries++; // SELECT name FROM users WHERE id = ?
        }
        System.out.println("naive queries: " + queries);
        System.out.println("naive time at 2 ms each: " + queries * 2 + " ms");

        queries = 0;
        authorIds = fetchPosts();
        queries++; // SELECT name FROM users WHERE id IN (all 50 ids)
        System.out.println("batched queries: " + queries);
        System.out.println("batched time at 2 ms each: " + queries * 2 + " ms");
    }
}
```

**Expected output**

```output
naive queries: 51
naive time at 2 ms each: 102 ms
batched queries: 2
batched time at 2 ms each: 4 ms
```

The 2 ms per query is also a lesson input, and real queries can run in parallel. The lesson is the counting, not the number: at 500 posts the naive way runs 501 queries, the batched way still 2.

A second program shows the webhook receiver dropping duplicate events by id.
```java WebhookDedupDemo.java run
import java.util.HashSet;
import java.util.Set;

// At-least-once delivery can repeat an event; drop repeats by event id.
public class WebhookDedupDemo {
    public static void main(String[] args) {
        String[] events = {"evt_1", "evt_2", "evt_1", "evt_3", "evt_2"};
        Set<String> seen = new HashSet<>();
        for (String event : events) {
            if (seen.add(event)) {
                System.out.println("process " + event);
            } else {
                System.out.println("drop duplicate " + event);
            }
        }
        System.out.println("processed: " + seen.size());
    }
}
```

**Expected output**

```output
process evt_1
process evt_2
drop duplicate evt_1
process evt_3
drop duplicate evt_2
processed: 3
```

A GraphQL query looks like this. The client asks only for the fields the screen needs:

```graphql
query {
  posts(limit: 50) {
    title
    author { name }
  }
}
```

## Dry run

`fetchPosts` returns 50 author ids in one query, so `queries` is 1. The loop counts one query per author: 51 in total, which is 102 ms at 2 ms each. Then the counter resets, the posts query is 1, and one `IN` query covers all ids: 2 in total, 4 ms. The difference is the count, 51 against 2. In the webhook program the second `evt_1` and `evt_2` are dropped, so only 3 of 5 deliveries are processed.

## Common mistakes

- Calling GraphQL a replacement for every public API. If screens ask for the same fields, REST is simpler.
- Handing gRPC straight to a browser. A browser does not speak the raw binary contract; it needs a gateway.
- No depth or complexity limit on GraphQL queries, and hiding N+1: one query can tire the origin, and queries grow with the list.
- A webhook receiver that does not handle duplicates. The sender will retry and the same event will arrive again.
- Opening WebSocket for every live thing. SSE is simpler one-way, and sometimes polling is cheapest.
- Calling a lesson number a production bill. 320 bytes is 400 minus 80, not a measured fact.

## Summary

- **Client and direction first.** The style follows from who the client is and which way, and how long, the talk flows.
- **REST outside, gRPC inside.** REST is easy for public clients; gRPC wins when both services are yours and calls are many.
- **GraphQL gives the shape to the client.** Sending 80 of 400 bytes is the win, but N+1, caching and query limits come with it.
- **Three ways to go live.** WebSocket both ways, SSE one way, and webhooks to tell another server; each fails differently.
- **No absolutes.** Every style wins somewhere and loses somewhere; change the inputs and the math changes.

The next chapter cuts a list in depth: offset and cursor pagination.

## Practice

1. A card is 900 bytes, the phone needs 150, and there are 200,000 calls a day. How much data does REST waste?

:::answer
Per call, 900 − 150 = 750 bytes are wasted. Per day, 750 × 200,000 = 150,000,000 bytes, about 150 MB. GraphQL sending only the asked fields saves that part, but query limits and N+1 still need handling separately.
:::

2. A GraphQL query asks for 30 comments and each comment's author name. How many queries does a naive resolver run, and how many with DataLoader?

:::answer
Naive: 1 query for the comments and 30 for the authors, 31 in total. DataLoader sends all author ids in one `IN` query, 2 in total. As comments grow the naive count grows; the batched count does not.
:::

3. 60,000 clients poll a live score every 5 seconds. How many requests per second is that? How much connection memory would SSE take at 10 KB per connection?

:::answer
Polling: 60,000 / 5 = 12,000 requests per second. SSE: 60,000 × 10 KB = 600,000 KB, about 600 MB just for connections. A score is a one-way update, so SSE fits, but the memory cost must be counted.
:::

4. A payment webhook delivers the same event twice. What should the receiver do, and why?

:::answer
Drop the second delivery by event id instead of doing the work again. Delivery is at-least-once, because the sender retries when no reply arrives. So the receiver must be idempotent, exactly like an idempotency key.
:::

## Interview Q&A

:::qa
Which comes first among REST, GraphQL and gRPC?
---
Say: "Look at the client first: REST for public clients, because a URL, a status and JSON can be read with no generated code. gRPC when both services are mine and calls are many, for the typed contract and small binary payload. GraphQL when many screens cut the same data into different fields, with query limits."
:::

:::qa
What is GraphQL's N+1, and what fixes it?
---
Say: "A separate query per list item is N+1: 50 posts mean 1 plus 50, which is 51 queries. DataLoader collects all ids into one batch query, so the total stays at 2. The bigger the list, the bigger the cost without batching."
:::

:::qa
How do you choose between WebSocket, SSE and polling?
---
Say: "WebSocket when both sides must send instantly, as in chat. SSE when only the server sends updates; it is simpler and the browser reconnects by itself. Polling when data changes rarely, because an open connection also eats memory."
:::

:::qa
What must a webhook receiver be ready for?
---
Say: "Delivery is at-least-once, so the same event can arrive again and the order can change. The receiver drops duplicates by event id, checks the signature, and answers 2xx quickly while queueing the work. A slow reply makes the sender time out and resend."
:::

:::qa
When would you use gRPC streaming?
---
Say: "Server streaming fits when one request should return continuous updates, such as a price or status feed. Bidirectional streaming fits when both sides stream. A deadline on every call is essential, or one stuck service hangs the whole chain."
:::

## Problems

Official docs behind this chapter:

1. [GraphQL](https://graphql.org/learn/)
2. [gRPC](https://grpc.io/docs/what-is-grpc/introduction/)
3. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
4. [Server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)
5. [WebSockets](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
6. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
7. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

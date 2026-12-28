---
title: "Networking: DNS, TCP, HTTP and TLS"
slug: networking-http-tls
section: system-design
description: "Cold HTTPS costs DNS plus TCP plus TLS round trips before the first byte; keep-alive, HTTP/2 multiplexing, HTTP/3 over QUIC, and CDN anycast each cut a different part."
tags: ["dns","tcp","tls"]
code: java
interview:
  prompt: "A mobile page feels slow on first load but fast later. In 90 seconds: where did the cold time go, and which of keep-alive, HTTP/2, HTTP/3 or a CDN fixes which part?"
  junior: "The server or TLS is slow, so enable HTTP/2 and a bigger instance. Once HTTP/2 is on, packet loss and connection setup should mostly stop mattering."
  senior: "Count round trips: at 50 ms RTT, uncached DNS plus TCP plus TLS 1.3 plus the HTTP request is 4 x 50 = 200 ms to first byte, while a warm keep-alive request is about 50 ms. HTTP/2 multiplexes 18 assets in one wave but one lost TCP packet stalls all streams; HTTP/3 over QUIC stalls only that stream, with HTTP/2 fallback if UDP is blocked. A CDN shortens RTT itself, and 0-RTT early data stays limited to idempotent requests because it can be replayed."
---

## Why it matters

Calling a friend takes steps before any talking: find the number, dial and wait for the ring, agree to speak privately, then talk. A cold HTTPS request has the same shape, and the waiting happens before your server code runs at all.

If you cannot name those steps, you will blame the server for network setup time and pick fixes that cut the wrong part. The interviewer wants the round-trip budget and which tool cuts which trip. Where you'll see this in a real job: slow first page loads, mobile apps on weak networks, and CDN setup.

## Definition

A round trip (RTT) is the time for a packet to go to the server and come back. Network setup costs are counted in RTTs, because the exact milliseconds depend on distance.

DNS turns a hostname such as `fees.college.example` into an IP address. TCP then opens a reliable, ordered connection with a handshake: the client sends SYN, the server replies SYN-ACK, the client sends ACK with its first data. TLS agrees encryption keys and checks the server's certificate, so bytes stay private. Only then does HTTP send the request and receive the response. UDP, by contrast, sends standalone datagrams with no handshake, no retransmission, and no ordering; a lost live-score tick is acceptable, a lost fee receipt is not.

Tiny example: with a 50 ms RTT, a cold HTTPS request over TLS 1.3 spends about 4 RTTs, or 200 ms, before the first response byte. A warm request on the same connection spends 1 RTT, or 50 ms.

### HTTP/1.1, HTTP/2, HTTP/3: one table

| Row | HTTP/1.1 | HTTP/2 | HTTP/3 (QUIC) |
| --- | --- | --- | --- |
| Transport | TCP, one response at a time per connection in practice | TCP, many streams multiplexed on one connection | QUIC over UDP, streams independent |
| Parallelism | Browsers open about 6 connections per host | All streams share 1 connection | All streams share 1 connection |
| Head-of-line blocking | A slow response blocks its connection | One lost TCP packet stalls every stream | One lost packet stalls only its own stream |
| Handshake | TCP 1 RTT, then TLS 1 RTT (TLS 1.3) | Same as HTTP/1.1 | Transport and TLS combined in 1 RTT; 0-RTT on resumption |
| Pitfall | Connection churn if keep-alive is off | Looks parallel, but TCP loss still freezes all streams | UDP may be blocked by some networks, so fallback is needed |

Which one should you pick? Serve HTTP/2 by default, advertise HTTP/3 for lossy mobile networks, and keep HTTP/1.1 working as the fallback. The version matters less than reusing connections and serving from near the user.

### How it works

#### The cold-connection budget

Count a cold HTTPS request in RTTs. DNS: 1 RTT if uncached, 0 if the answer is still cached within its TTL. TCP handshake: 1 RTT. TLS 1.2: 2 RTTs. TLS 1.3: 1 RTT, because the client sends its key share in the first message. HTTP request and first response byte: 1 RTT.

So with DNS uncached and TLS 1.3, the first byte costs `1 + 1 + 1 + 1 = 4` RTTs. At a 50 ms RTT that is 200 ms before any page content. With TLS 1.2 it is 5 RTTs, or 250 ms. These are setup budgets, not measured app latency: server processing time and download size add on top.

#### Keep-alive: paying setup once

Keep-alive means reusing one connection for many requests instead of opening a new one each time. The DNS, TCP, and TLS costs are paid once, and each later request costs about 1 RTT plus transfer time. Connection pools do the same between services. Two cautions: idle connections get closed by servers and middleboxes, so a client may send on a dead connection and must retry, which is safe only for idempotent requests; and holding connections open costs server memory, so pools need size and idle-timeout limits.

#### Head-of-line blocking, three times

Head-of-line (HoL) blocking means one slow or lost piece delays everything behind it. HTTP/1.1 has it per connection: one slow response blocks that connection, which is why browsers open about 6. HTTP/2 removes the HTTP-level block by multiplexing streams, but all streams still ride one ordered TCP byte stream, so one lost packet makes TCP hold back later bytes for every stream until retransmission arrives. HTTP/3 runs over QUIC, where each stream has its own ordering, so a lost packet stalls only its stream. Ordering inside one stream still matters: a stream cannot deliver its own bytes out of order.

#### TLS 1.3, 1-RTT and the 0-RTT replay caveat

TLS 1.3 completes its handshake in 1 RTT. On a resumed connection it can also send early data with the very first flight, called 0-RTT, so the request leaves before the handshake finishes. The caveat is replay: an attacker who copies that first flight can resend it, and the server may process the request twice. So 0-RTT is only for safe, idempotent requests such as a page GET, never for a payment POST, and servers may reject early data, in which case the client retries normally. QUIC also supports 0-RTT resumption, with the same replay caveat.

#### CDN and anycast: shortening the road

A CDN (content delivery network) keeps copies of content on edge servers near users, so a cache hit answers from nearby and never reaches your origin. Anycast is how users find a near edge: the same IP address is announced from many locations, and internet routing (BGP) delivers packets to a nearby one. Shorter distance means smaller RTT, which shrinks every handshake and request above. Honest limits: anycast picks a routing-near location, not a guaranteed fastest or least-loaded one, and a route change mid-connection can break it, which CDNs handle with their own engineering. DNS-based steering to regional addresses is the main alternative.

### Failure modes and their mitigations

DNS can be the outage. If resolution fails, nothing else starts, and a long DNS TTL makes failover slow because clients keep the old address. Mitigation: use a highly available, anycast DNS provider, keep TTLs moderate where failover matters, and remember some clients cache longer than the TTL says.

An expired TLS certificate stops every connection at once, even though servers are healthy. Mitigation: automate renewal, alert well before expiry, and monitor the certificate users actually receive, not only the file on disk.

0-RTT replay can duplicate a request, as described above. Mitigation: allow early data only for idempotent requests, and make state-changing endpoints reject or deduplicate replays (you will learn this in the idempotency chapter).

Packet loss on a mobile network stalls HTTP/2 streams together. Mitigation: enable HTTP/3 so loss stalls one stream, and keep responses small so retransmission is cheap. Multiplexing does not create bandwidth; 18 assets still share the same link.

Some networks block or throttle UDP, so QUIC cannot connect. Mitigation: advertise HTTP/3 with `Alt-Svc`, let clients fall back to HTTP/2 over TCP, and never make QUIC the only path. First visits often start on HTTP/2 and upgrade later, because the client learns about HTTP/3 from a previous response.

Connection churn exhausts ports. Opening a fresh connection per request leaves many sockets in `TIME_WAIT`, and a busy client or proxy can run out of ephemeral ports. Mitigation: keep-alive and connection pools with sensible limits, instead of a new handshake per request.

## Example

### Estimation: RTT budget and waves

Take an RTT of 50 ms. Cold HTTPS with TLS 1.3 and uncached DNS: `4 × 50 = 200` ms to the first byte. TLS 1.2: `5 × 50 = 250` ms. Warm keep-alive request: `1 × 50 = 50` ms. QUIC 0-RTT resumption with cached DNS: the request rides the first flight, so the first response byte arrives in about 1 RTT, 50 ms, with the replay caveat above.

Now a page with 18 assets. HTTP/1.1 with 6 connections finishes `ceil(18 ÷ 6) = 3` waves; if each asset takes about 1 RTT and bandwidth is ignored, that is about `3 × 50 = 150` ms of round trips after setup. HTTP/2 sends all 18 streams in 1 wave, about 50 ms of round trips in this simplified model. Real downloads also share bandwidth, so treat waves as a round-trip count, not a total load time.

### Handshake budget in code

This program prints the RTT budget for four cases. Guess each line first.

```java HandshakeDemo.java run
// Cold HTTPS costs DNS + TCP + TLS + HTTP round trips.
public class HandshakeDemo {
    static void show(String name, int rtts, int rttMs) {
        System.out.println(name + ": " + rtts + " RTT = " + rtts * rttMs + " ms");
    }

    public static void main(String[] args) {
        int rtt = 50;
        show("cold TLS 1.3", 1 + 1 + 1 + 1, rtt); // DNS TCP TLS HTTP
        show("cold TLS 1.2", 1 + 1 + 2 + 1, rtt);
        show("warm keep-alive", 1, rtt);
        show("QUIC 0-RTT resumed", 1, rtt);
    }
}
```

**Expected output**

```output
cold TLS 1.3: 4 RTT = 200 ms
cold TLS 1.2: 5 RTT = 250 ms
warm keep-alive: 1 RTT = 50 ms
QUIC 0-RTT resumed: 1 RTT = 50 ms
```

The second program counts asset waves and what one lost packet stalls in the simplified model.

```java WavesDemo.java run
// 18 assets: HTTP/1.1 waves vs HTTP/2 and HTTP/3 streams.
public class WavesDemo {
    public static void main(String[] args) {
        int assets = 18;
        int connections = 6;
        int waves = (assets + connections - 1) / connections;
        System.out.println("HTTP/1.1 waves: " + waves);
        System.out.println("HTTP/2 waves: 1");
        System.out.println("one lost packet stalls HTTP/2 streams: up to " + assets);
        System.out.println("one lost packet stalls HTTP/3 streams: 1");
    }
}
```

**Expected output**

```output
HTTP/1.1 waves: 3
HTTP/2 waves: 1
one lost packet stalls HTTP/2 streams: up to 18
one lost packet stalls HTTP/3 streams: 1
```

## Dry run

In the first program, the RTT is 50 ms. Cold TLS 1.3 adds DNS 1, TCP 1, TLS 1, and HTTP 1, giving 4 RTTs and `4 × 50 = 200` ms. Cold TLS 1.2 replaces the TLS 1 with 2, giving 5 RTTs and 250 ms. A warm keep-alive request skips DNS, TCP, and TLS, so only the HTTP round trip remains: 50 ms. QUIC 0-RTT resumption also shows 1 RTT, because the request leaves with the first flight and only the response trip is waited on; the replay caveat is the price.

In the second program, `(18 + 6 - 1) ÷ 6 = 23 ÷ 6 = 3` waves in integer division, matching `6 + 6 + 6`. HTTP/2 multiplexes all 18 streams on one connection, so 1 wave. One lost packet can stall up to all 18 HTTP/2 streams, because they share one ordered TCP stream, while HTTP/3 stalls only the stream that lost the packet.

## Common mistakes

- Quoting a millisecond budget as measured production latency; it is an RTT model, and server time and download size add on top.
- Counting TLS twice, or forgetting DNS, when adding up the cold path.
- Assuming HTTP/2 makes packet loss harmless; TCP head-of-line blocking still stalls all streams.
- Enabling 0-RTT for every request, including payment POSTs that must never be replayed.
- Opening a new connection per request, paying full setup each time and churning ports.
- Assuming anycast always sends users to the fastest server; it follows routing, not load or health alone.

## Summary

- **Cold setup is counted in RTTs.** DNS 1 (0 if cached), TCP 1, TLS 1.3 1 or TLS 1.2 2, HTTP 1: at 50 ms RTT, 200 ms versus 250 ms to the first byte.
- **Keep-alive pays setup once.** A warm request costs about 1 RTT, but idle connections die and retries must be idempotent.
- **HoL blocking moves, then shrinks.** HTTP/1.1 blocks per connection, HTTP/2 blocks all streams on one lost TCP packet, HTTP/3 over QUIC blocks only the affected stream.
- **0-RTT is fast but replayable.** Use early data only for safe, idempotent requests, never for payments.
- **CDN and anycast shorten the road.** Edge copies and routing-near addresses cut RTT itself, with HTTP/2 fallback when UDP is blocked.

Next, the estimation chapter turns these round trips into full back-of-the-envelope capacity math.

## Practice

1. The RTT to your server is 80 ms and DNS is uncached. What is the cold first-byte time with TLS 1.3, and with TLS 1.2? What does a warm keep-alive request cost?

:::answer
TLS 1.3: `4 × 80 = 320` ms. TLS 1.2: `5 × 80 = 400` ms. Warm keep-alive: `1 × 80 = 80` ms, plus server processing and download time in every case.
:::

2. A page loads 25 assets. How many waves on HTTP/1.1 with 6 connections? How many waves on HTTP/2, and what still limits total time?

:::answer
`ceil(25 ÷ 6) = 5` waves, because 4 waves finish 24 assets and the 25th needs a fifth. HTTP/2 sends all 25 streams in 1 wave, but they share the same bandwidth, so large assets still take time to download.
:::

3. Which of these may use 0-RTT early data: `GET /search?q=java`, or `POST /pay` that charges a card? Why?

:::answer
Only the search GET. It is safe and idempotent, so a replayed copy changes nothing. The payment POST must never be replayed, because a copied first flight could charge the card twice.
:::

4. Users in another continent see slow first loads, but your server responds in 20 ms. Name two fixes and which part of the budget each cuts.

:::answer
Serve from a CDN edge near the users, which cuts the RTT itself through anycast routing and cache hits. Enable HTTP/3 with 0-RTT resumption and keep-alive, which cuts handshake round trips on repeat visits. Faster server code cuts neither, because the wait is distance and setup.
:::

## Interview Q&A

:::qa
Walk me through a cold HTTPS request. Where does the time go?
---
Say: "First DNS turns the hostname into an IP address, then the TCP handshake opens the connection, then TLS agrees keys, then HTTP sends the request. With TLS 1.3 that is about 4 round trips to the first byte if DNS is uncached. Keep-alive and caching remove most of that setup on later requests."
:::

:::qa
HTTP/2 already multiplexes. Why does HTTP/3 exist?
---
Say: "HTTP/2 streams share one ordered TCP connection, so one lost packet stalls every stream until retransmission. HTTP/3 runs over QUIC on UDP, where each stream is ordered independently, so loss stalls only its own stream. QUIC also merges the transport and TLS handshakes into 1 round trip."
:::

:::qa
What is the 0-RTT replay problem?
---
Say: "With 0-RTT, the client sends request data in the first flight before the handshake completes. An attacker can copy and resend that flight, so the server may process the request twice. I allow early data only for safe, idempotent requests, never for payments."
:::

:::qa
Why does keep-alive matter so much?
---
Say: "Without it, every request pays DNS, TCP, and TLS setup again, and sockets pile up in TIME_WAIT. With keep-alive and connection pools, setup is paid once and each request costs about one round trip. The catch is idle connections get closed, so retries must be idempotent."
:::

:::qa
How do a CDN and anycast make a site faster?
---
Say: "The CDN keeps copies on edge servers near users, so cache hits never reach the origin. Anycast announces the same IP from many places and routing sends each user to a nearby edge, which cuts the round-trip time itself. It follows routing rather than load, so it is near, not guaranteed fastest."
:::

## Problems

Official docs behind this chapter:

1. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
2. [HTTP/2 Specification (RFC 9113)](https://www.rfc-editor.org/rfc/rfc9113.html)
3. [HTTP/3 over QUIC (RFC 9114)](https://www.rfc-editor.org/rfc/rfc9114.html)
4. [TLS 1.3 (RFC 8446)](https://www.rfc-editor.org/rfc/rfc8446.html)
5. [QUIC Transport (RFC 9000)](https://www.rfc-editor.org/rfc/rfc9000.html)
6. [MDN Evolution of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Evolution_of_HTTP)

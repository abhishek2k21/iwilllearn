---
title: "Networking: DNS, TCP, HTTP aur TLS"
slug: networking-http-tls
section: system-design
description: "Cold HTTPS mein pehle byte se pehle DNS, TCP aur TLS ke round trips lagte hain; keep-alive, HTTP/2 multiplexing, QUIC par HTTP/3, aur CDN anycast har ek alag hissa kaat-ta hai."
tags: ["dns","tcp","tls"]
code: java
interview:
  prompt: "A mobile page feels slow on first load but fast later. In 90 seconds: where did the cold time go, and which of keep-alive, HTTP/2, HTTP/3 or a CDN fixes which part?"
  junior: "The server or TLS is slow, so enable HTTP/2 and a bigger instance. Once HTTP/2 is on, packet loss and connection setup should mostly stop mattering."
  senior: "Count round trips: at 50 ms RTT, uncached DNS plus TCP plus TLS 1.3 plus the HTTP request is 4 x 50 = 200 ms to first byte, while a warm keep-alive request is about 50 ms. HTTP/2 multiplexes 18 assets in one wave but one lost TCP packet stalls all streams; HTTP/3 over QUIC stalls only that stream, with HTTP/2 fallback if UDP is blocked. A CDN shortens RTT itself, and 0-RTT early data stays limited to idempotent requests because it can be replayed."
---

## Why it matters

Dost ko call karne mein baat se pehle steps hote hain: number dhoondho, dial karo, private baat par raazi ho, phir baat karo. Cold HTTPS bhi aisa hi hai, aur wait server code chalne se pehle hota hai.

Yeh steps na bata sako, toh network setup ke liye server ko dosh doge. Interviewer round-trip budget chahta hai, aur kaunsa tool kaunsi trip kaat-ta hai. Asli job mein yeh slow first loads, kamzor mobile network, aur CDN setup mein dikhta hai.

## Definition

Round trip (RTT) matlab packet ko server tak jaakar wapas aane mein laga time. Network setup ki keemat RTTs mein gini jaati hai, kyunki exact milliseconds doori par depend karte hain.

DNS hostname ko IP address mein badalta hai. TCP handshake se reliable, ordered connection kholta hai: SYN, SYN-ACK, phir ACK ke saath pehla data. TLS keys par raazi hota hai aur certificate check karta hai, taaki bytes private rahein. Tab HTTP request jaati hai. UDP bina handshake, retransmission ya ordering ke datagrams bhejta hai; live score ka tick kho sakta hai, fee receipt nahi.

Chhota example: 50 ms RTT par TLS 1.3 ke saath cold HTTPS request pehle response byte se pehle lagbhag 4 RTTs, yaani 200 ms, leti hai. Usi connection par warm request 1 RTT, yaani 50 ms, leti hai.

### HTTP/1.1, HTTP/2, HTTP/3: ek table

| Row | HTTP/1.1 | HTTP/2 | HTTP/3 (QUIC) |
| --- | --- | --- | --- |
| Transport | TCP, aam taur par ek connection par ek waqt mein ek response | TCP, ek connection par kai streams multiplexed | UDP par QUIC, streams independent |
| Parallelism | Browser ek host par lagbhag 6 connections kholta hai | Saari streams 1 connection share karti hain | Saari streams 1 connection share karti hain |
| Head-of-line blocking | Dheema response apni connection rokta hai | Ek khoya TCP packet har stream ko rokta hai | Ek khoya packet sirf apni stream rokta hai |
| Handshake | TCP 1 RTT, phir TLS 1 RTT (TLS 1.3) | HTTP/1.1 jaisa hi | Transport aur TLS milkar 1 RTT; resumption par 0-RTT |
| Pitfall | Keep-alive band ho toh connection churn | Parallel lagta hai, lekin TCP loss ab bhi saari streams freeze karta hai | Kuch networks UDP block kar sakte hain, isliye fallback chahiye |

Kaunsa chunein? Default mein HTTP/2 serve karo, lossy mobile networks ke liye HTTP/3 advertise karo, aur HTTP/1.1 ko fallback ki tarah chalta rakho. Version se zyada important hai connections reuse karna aur user ke paas se serve karna.

### How it works

#### Cold connection ka budget

Cold HTTPS request ko RTTs mein gino. DNS: uncached ho toh 1 RTT, jawab TTL ke andar cached ho toh 0. TCP handshake: 1 RTT. TLS 1.2: 2 RTTs. TLS 1.3: 1 RTT, kyunki client apna key share pehle message mein hi bhej deta hai. HTTP request aur pehla response byte: 1 RTT.

Toh DNS uncached aur TLS 1.3 ke saath pehla byte `1 + 1 + 1 + 1 = 4` RTTs leta hai. 50 ms RTT par yeh page content se pehle 200 ms hai. TLS 1.2 ke saath yeh 5 RTTs, yaani 250 ms, hai. Yeh setup budgets hain, naapi gayi app latency nahi: server processing time aur download size iske upar judte hain.

#### Keep-alive: setup ek baar dena

Keep-alive matlab ek connection ko kai requests ke liye reuse karna. DNS, TCP, TLS ki keemat ek baar, baad ki har request lagbhag 1 RTT. Connection pools services ke beech bhi yahi karte hain. Savdhaani: idle connections band ho jaati hain, isliye retry sirf idempotent requests par safe hai; aur khuli connections memory leti hain, isliye pool size aur idle-timeout limits chahiye.

#### Head-of-line blocking, teen baar

Head-of-line (HoL) blocking matlab ek dheema ya khoya hissa peeche ki har cheez ko der kare. HTTP/1.1 mein yeh per connection hai, isiliye browser lagbhag 6 connections kholta hai. HTTP/2 multiplex karke HTTP-level block hatata hai, lekin saari streams ek ordered TCP stream par hain, isliye ek khoya packet retransmission tak har stream rokta hai. HTTP/3 mein har stream ki apni ordering hai, isliye khoya packet sirf apni stream rokta hai.

#### TLS 1.3, 1-RTT aur 0-RTT replay ki savdhaani

TLS 1.3 handshake 1 RTT mein poora karta hai. Resumed connection par pehli flight ke saath early data bhej sakta hai: 0-RTT. Savdhaani replay ki hai: attacker pehli flight copy karke dobara bhej sakta hai, aur server request do baar process kar sakta hai. Isliye 0-RTT sirf safe, idempotent requests ke liye hai, payment POST ke liye kabhi nahi; server early data reject kare toh client normal retry karta hai. QUIC mein bhi yahi savdhaani hai.

#### CDN aur anycast: raasta chhota karna

CDN content ki copies users ke paas edge servers par rakhta hai, taaki cache hit origin tak jaaye hi na. Anycast mein ek hi IP kai jagahon se announce hota hai aur routing (BGP) packets ko paas wali jagah bhejta hai. Kam doori matlab chhota RTT. Limit: anycast routing-paas chunta hai, sabse tez ya kam loaded ki guarantee nahi, aur beech mein route badalna connection tod sakta hai. DNS steering iska alternative hai.

### Failure modes aur unke ilaaj

DNS hi outage ho sakta hai: resolution fail ho toh kuch shuru nahi hota, aur lamba TTL failover dheema karta hai. Ilaaj: anycast DNS provider, failover wali jagah moderate TTL, aur yaad rakho kuch clients TTL se zyada cache karte hain.

Expired certificate healthy servers par bhi har connection rok deta hai. Ilaaj: renewal automate karo, expiry se pehle alert rakho, users ko milne wala certificate monitor karo.

0-RTT replay request ko duplicate kar sakta hai, jaise upar bataya. Ilaaj: early data sirf idempotent requests ke liye allow karo, aur state badalne wale endpoints replays ko reject ya deduplicate karein (yeh idempotency chapter mein seekhoge).

Mobile network par packet loss HTTP/2 streams ko ek saath rokta hai. Ilaaj: HTTP/3 enable karo taaki loss ek stream roke, aur responses chhote rakho taaki retransmission sasta pade. Multiplexing bandwidth nahi banata; 18 assets ab bhi wahi link share karte hain.

Kuch networks UDP block karte hain, isliye QUIC connect nahi hota. Ilaaj: `Alt-Svc` se HTTP/3 advertise karo, HTTP/2 fallback rakho, QUIC ko akela raasta mat banao. Pehli visit aam taur par HTTP/2 se shuru hokar baad mein upgrade hoti hai.

Connection churn ports khatm karta hai: har request par nayi connection se sockets `TIME_WAIT` mein jama hote hain. Ilaaj: limits ke saath keep-alive aur connection pools.

## Example

### Estimation: RTT budget aur waves

RTT 50 ms maano. TLS 1.3 aur uncached DNS ke saath cold HTTPS: `4 × 50 = 200` ms pehle byte tak. TLS 1.2: `5 × 50 = 250` ms. Warm keep-alive request: `1 × 50 = 50` ms. Cached DNS ke saath QUIC 0-RTT resumption: request pehli flight par sawaar hoti hai, isliye pehla response byte lagbhag 1 RTT, 50 ms, mein aata hai, upar wali replay savdhaani ke saath.

Ab 18 assets wala page. 6 connections ke saath HTTP/1.1 `ceil(18 ÷ 6) = 3` waves mein khatm hota hai; har asset lagbhag 1 RTT le aur bandwidth ko ignore karein, toh setup ke baad lagbhag `3 × 50 = 150` ms ke round trips hain. HTTP/2 saari 18 streams 1 wave mein bhejta hai, is simplified model mein lagbhag 50 ms ke round trips. Asli downloads bandwidth bhi share karte hain, isliye waves ko round-trip count samjho, kul load time nahi.

### Code mein handshake budget

Yeh program chaar cases ka RTT budget print karta hai. Pehle har line guess karo.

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

Doosra program asset waves ginta hai, aur simplified model mein ek khoya packet kitna rokta hai.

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

Pehle program mein cold TLS 1.3 = 4 RTTs = 200 ms, TLS 1.2 = 5 RTTs = 250 ms. Warm keep-alive mein sirf HTTP trip bachta hai: 50 ms. QUIC 0-RTT bhi 1 RTT hai, kyunki request pehli flight ke saath nikalti hai; replay savdhaani iski keemat hai.

Doosre program mein `(18 + 6 - 1) ÷ 6 = 3` waves, yaani `6 + 6 + 6`. HTTP/2 mein 1 wave. Ek khoya packet 18 tak HTTP/2 streams rok sakta hai; HTTP/3 mein sirf wahi stream rukti hai jiska packet khoya.

## Common mistakes

- Millisecond budget ko naapi gayi production latency kehna; yeh RTT model hai, aur server time aur download size iske upar judte hain.
- Cold path jodte waqt TLS ko do baar ginna, ya DNS bhool jaana.
- HTTP/2 ko packet loss se surakshit maan lena; TCP head-of-line blocking ab bhi saari streams rokta hai.
- 0-RTT har request ke liye enable karna, un payment POSTs ke liye bhi jo kabhi replay nahi hone chahiye.
- Har request ke liye nayi connection kholna, har baar poora setup dena aur ports churn karna.
- Anycast ko hamesha sabse tez server par bhejne wala maan lena; woh routing follow karta hai, sirf load ya health nahi.

## Summary

- **Cold setup RTTs mein gina jaata hai.** DNS 1 (cached ho toh 0), TCP 1, TLS 1.3 1 ya TLS 1.2 2, HTTP 1: 50 ms RTT par pehle byte tak 200 ms banaam 250 ms.
- **Keep-alive setup ek baar deta hai.** Warm request lagbhag 1 RTT leti hai, lekin idle connections mar jaati hain aur retries idempotent hone chahiye.
- **HoL blocking hilta hai, phir ghat-ta hai.** HTTP/1.1 per connection rokta hai, HTTP/2 ek khoye TCP packet par saari streams rokta hai, QUIC par HTTP/3 sirf affected stream rokta hai.
- **0-RTT tez hai lekin replay ho sakta hai.** Early data sirf safe, idempotent requests ke liye use karo, payments ke liye kabhi nahi.
- **CDN aur anycast raasta chhota karte hain.** Edge copies aur routing ke hisaab se paas wale addresses RTT ko hi kaat-te hain, UDP blocked ho toh HTTP/2 fallback ke saath.

Aage estimation chapter in round trips ko poore back-of-the-envelope capacity hisaab mein badalta hai.

## Practice

1. Aapke server tak RTT 80 ms hai aur DNS uncached hai. TLS 1.3 ke saath cold first-byte time kitna hai, aur TLS 1.2 ke saath kitna? Warm keep-alive request kitna leti hai?

:::answer
TLS 1.3: `4 × 80 = 320` ms. TLS 1.2: `5 × 80 = 400` ms. Warm keep-alive: `1 × 80 = 80` ms, har case mein server processing aur download time ke saath.
:::

2. Ek page 25 assets load karta hai. 6 connections ke saath HTTP/1.1 par kitni waves? HTTP/2 par kitni waves, aur kul time ko ab bhi kya rokta hai?

:::answer
`ceil(25 ÷ 6) = 5` waves, kyunki 4 waves 24 assets khatm karti hain aur 25th ko paanchvi chahiye. HTTP/2 saari 25 streams 1 wave mein bhejta hai, lekin woh wahi bandwidth share karti hain, isliye bade assets ko download hone mein ab bhi time lagta hai.
:::

3. Inmein se kaun 0-RTT early data use kar sakta hai: `GET /search?q=java`, ya card charge karne wala `POST /pay`? Kyun?

:::answer
Sirf search GET. Woh safe aur idempotent hai, isliye replay hui copy kuch nahi badalti. Payment POST kabhi replay nahi hona chahiye, kyunki copy hui pehli flight card ko do baar charge kar sakti hai.
:::

4. Doosre continent ke users ko slow first loads dikhte hain, lekin aapka server 20 ms mein jawab deta hai. Do fixes batao aur har ek budget ka kaunsa hissa kaat-ta hai.

:::answer
Users ke paas wale CDN edge se serve karo, jo anycast routing aur cache hits se RTT ko hi kaat-ta hai. 0-RTT resumption aur keep-alive ke saath HTTP/3 enable karo, jo repeat visits par handshake round trips kaat-ta hai. Tez server code dono mein se kuch nahi kaat-ta, kyunki wait doori aur setup ka hai.
:::

## Interview Q&A

:::qa
Cold HTTPS request samjhao. Time kahan jaata hai?
---
Say: "Pehle DNS hostname ko IP address mein badalta hai, phir TCP handshake connection kholta hai, phir TLS keys par raazi hota hai, phir HTTP request bhejta hai. TLS 1.3 ke saath, DNS uncached ho toh, pehle byte tak lagbhag 4 round trips lagte hain. Keep-alive aur caching baad ki requests par zyadatar setup hata dete hain."
:::

:::qa
HTTP/2 pehle hi multiplex karta hai. HTTP/3 kyun hai?
---
Say: "HTTP/2 streams ek ordered TCP connection share karti hain, isliye ek khoya packet retransmission tak har stream rokta hai. HTTP/3 UDP par QUIC par chalta hai, jahan har stream alag se ordered hoti hai, isliye loss sirf apni stream rokta hai. QUIC transport aur TLS handshakes ko 1 round trip mein bhi mila deta hai."
:::

:::qa
0-RTT replay problem kya hai?
---
Say: "0-RTT ke saath client handshake poora hone se pehle pehli flight mein request data bhej deta hai. Attacker us flight ko copy karke dobara bhej sakta hai, isliye server request ko do baar process kar sakta hai. Main early data sirf safe, idempotent requests ke liye allow karta hoon, payments ke liye kabhi nahi."
:::

:::qa
Keep-alive itna important kyun hai?
---
Say: "Uske bina har request DNS, TCP aur TLS setup dobara deti hai, aur sockets TIME_WAIT mein jama hote hain. Keep-alive aur connection pools ke saath setup ek baar diya jaata hai aur har request lagbhag ek round trip leti hai. Pakad yeh hai ki idle connections band ho jaati hain, isliye retries idempotent hone chahiye."
:::

:::qa
CDN aur anycast site ko tez kaise karte hain?
---
Say: "CDN copies users ke paas wale edge servers par rakhta hai, taaki cache hits origin tak jaayein hi na. Anycast ek hi IP kai jagahon se announce karta hai aur routing har user ko paas wale edge par bhejta hai, jo round-trip time ko hi kaat-ta hai. Yeh load ke bajaye routing follow karta hai, isliye paas hai, sabse tez ki guarantee nahi."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
2. [HTTP/2 Specification (RFC 9113)](https://www.rfc-editor.org/rfc/rfc9113.html)
3. [HTTP/3 over QUIC (RFC 9114)](https://www.rfc-editor.org/rfc/rfc9114.html)
4. [TLS 1.3 (RFC 8446)](https://www.rfc-editor.org/rfc/rfc8446.html)
5. [QUIC Transport (RFC 9000)](https://www.rfc-editor.org/rfc/rfc9000.html)
6. [MDN Evolution of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Evolution_of_HTTP)

---
title: gRPC aur GraphQL
slug: api-styles
section: system-design
description: REST, GraphQL, gRPC, WebSocket, SSE aur webhook ka trade-off: kaun kab jeetta hai, GraphQL ka N+1, gRPC streaming, aur realtime ke kharche.
tags: [rest, grpc, graphql]
code: java
interview:
  prompt: "A mobile app, a partner API, internal services, and live order updates all need data. In 90 seconds: which API style for each, and what breaks if you pick only one?"
  junior: "I would use REST for everything because it is standard and easy to cache. For live updates the app can poll often, and GraphQL or gRPC can be added later if needed."
  senior: "REST for partners, GraphQL only where screens truly need different fields, gRPC with deadlines between internal services, and SSE or WebSocket for live updates. The numbers decide: a 400-byte card where the phone needs 80 wastes about 320 MB a day at a million calls, while 100,000 clients polling every 10 seconds make 10,000 requests per second. Guard GraphQL with depth limits and DataLoader batching so 50 posts do not become 51 queries."
---

## Why it matters

Daak ke tarike socho: chitthi bhejkar jawab ka intezaar, phone par dono taraf ki baat, radio par ek taraf ki khabar, courier ka darwaze par parcel. API styles bhi itne hi alag hain: farq sirf format ka nahi, baat kaun shuru karta hai aur kitni der chalti hai, iska hai.

Galat style ka kharcha asal hota hai: mobile par bekaar bytes, server par hazaaron khaali connections, ya ek query jo database ko sau baar chhue. Interviewer client aur baat ki direction sunna chahta hai, kisi ek style ka naam nahi. Asli job mein chaaron ek hi system mein hote hain.

## Definition

API style woh faisla hai ki do programs kis shape mein aur kis direction mein baat karenge: kaun request shuru karega, jawab ka shape kaun tay karega, aur connection kitni der khula rahega.

REST mein client resource par HTTP method bhejta hai, JSON jawab milta hai. GraphQL mein client ek endpoint par query bhejkar khud fields chunta hai. gRPC mein dono taraf generated code se typed method call hota hai, binary format mein. WebSocket mein lamba connection khulta hai, dono taraf kabhi bhi bhej sakte hain. SSE (Server-Sent Events) mein server khule HTTP connection par sirf ek direction mein updates bhejta hai. Webhook ulta hai: event ho to server khud client ke URL par `POST` bhejta hai.

Koi style hamesha behtar nahi hota. "REST hamesha sahi hai" ya "GraphQL REST ko khatam kar dega" dono jhoothe absolute hain. Sahi sawal hai: client kaun hai, data ka shape kiske paas hai, aur baat ek baar ki hai ya lagatar?

### REST: bahar ka aam default

Public endpoint `/cards/1` JSON aur status code deta hai. Browser, `curl` ya naya partner bina code generate kiye use padh sakta hai, cache sirf URL se jawab rakh sakta hai. Isi liye bahar ke liye REST aam default hai — par default matlab hamesha nahi.

Kharabi over-fetching hai: server poora card bhejta hai, screen ko uska kuch hissa chahiye. Lesson ka hisaab: card 400 bytes ka hai, phone ko 80 bytes chahiye, matlab har call par 320 bytes bekaar. Ulti kharabi under-fetching hai: ek screen ke liye client ko kai alag calls karni padti hain. Dono ka ilaaj kabhi-kabhi sirf ek behtar design kiya hua endpoint hota hai, poora style badalna zaroori nahi.

### GraphQL: shape client ke paas

Jab phone, web aur doosri screens ek hi data ko alag-alag fields mein kaat ti hain, GraphQL client ko query mein fields chunne deta hai. Upar wale hisaab mein 400 ki jagah 80 bytes jayenge. Yeh asal jeet tab hai jab screens sach mein alag hain; sab screens ek jaise fields maangen to REST simple rehta hai aur GraphQL ka kharcha bekaar hai.

Kharche teen hain. Cache mushkil hai, kyunki har query alag ho sakti hai aur URL par cache key nahi banti. Gehri query server ko bahut kaam de sakti hai, isliye depth, complexity limit aur timeout chahiye. Aur N+1 hai, jo neeche dikhega. Aadha jawab aur aadhi error bhi ek saath aa sakte hain, aksar `200` ke saath `errors` list mein, jo client ko dekhni padti hai.

### gRPC: andar ki typed call

Jab dono services aapki hain, ek `.proto` file se dono taraf ka code generate hota hai aur call ek method jaisi lagti hai:

```proto
service CardService {
  rpc GetCard(GetCardRequest) returns (Card);
  rpc WatchCards(WatchRequest) returns (stream Card);
}
message GetCardRequest { int64 id = 1; }
message Card { int64 id = 1; string name = 2; int64 fee = 3; }
```

Payload binary hota hai, isliye JSON se aam taur par chhota aur tez parse hota hai, galat field compile time par pakda jata hai. Browser raw gRPC nahi bolta, isliye public internet par use JSON mein badalne wale gateway ke peeche rakho. Andar bhi har call gRPC zaroori nahi: calls kam hon aur JSON debug aasaan lage to andar REST bhi theek hai.

gRPC streaming chaar tarah ki hai: unary (ek request, ek jawab), server streaming (ek request, jawabon ki dhaara — upar `WatchCards`), client streaming (requeston ki dhaara, ek jawab), bidirectional (dono taraf dhaara). Har call par deadline, kul samay ki limit, lagao aur aage bhejo; bina iske atki service poori chain latka sakti hai. Proto mein compatibility field number par hai: naya field naye number se jodo, purana number dobara mat use karo, hataya number `reserved` rakho.

### WebSocket, SSE aur webhook: lagatar ya ulta

WebSocket ek lamba connection hai jisme dono taraf kabhi bhi bhej sakte hain. Chat, live game aur collaborative editing mein yahi jeetta hai, jahan dono taraf se turant message chahiye. Kharacha connection ka hai: har khula connection server par memory aur ek socket rakhta hai, aur server restart ho to sab client ek saath dobara judne aate hain.

SSE mein server ek HTTP connection khula rakhkar updates bhejta hai, sirf server se client ki taraf. Live score, notification feed aur progress bar ke liye yeh kaafi hai, aur browser mein iska ready-made support hai jo connection tootne par khud dobara judta hai. Client ko kuch bhejna ho to woh aam `POST` se bhejta hai. Dono taraf ki lagatar baat chahiye to SSE kaafi nahi, WebSocket chahiye.

Webhook mein server event par client ke URL par `POST` bhejta hai, jaise payment safal hone ki khabar. Yeh tab jeetta hai jab doosri company ke server ko khabar deni hai aur woh lagatar poochh nahi sakta. Teen rule: delivery aam taur par at-least-once hai, isliye receiver event id se duplicate chhode, bilkul idempotency ki tarah; har webhook par signature lagao, taaki asal bhejne wala pehchana jaye; receiver jaldi `2xx` dekar kaam queue mein daale, warna sender timeout karke dobara bhejega. Order bhi pakka nahi, isliye event mein samay ya version rakho.

### Chhah styles, ek table

| Row | REST | GraphQL | gRPC | WebSocket | SSE | Webhook |
| --- | --- | --- | --- | --- | --- | --- |
| Kaun shuru karta hai | Client | Client | Client service | Client, phir dono | Client, phir server | Server |
| Direction | Request-jawab | Request-jawab | Call, ya dhaara dono taraf | Dono taraf, lagatar | Sirf server se client | Server se client ke URL par |
| Shape kaun tay karta hai | Server | Client ki query | `.proto` contract | Aapka message format | Aapka event format | Bhejne wala |
| Browser seedha? | Haan | Haan | Nahi, gateway chahiye | Haan | Haan | Nahi, server ka URL chahiye |
| Cache | URL par aasaan | Mushkil | Aam taur par nahi | Nahi | Nahi | Nahi |
| Kab jeetta hai | Public clients, stable resource | Kai screens, alag fields | Andar ki tez typed calls | Chat, live dono-taraf | Live feed, ek-taraf update | Doosre server ko event ki khabar |
| Common pitfall | Over-fetching | N+1, bina limit ki query | Browser ko seedha dena, deadline na lagana | Reconnect ki bheed | Dono-taraf ki ummeed | Duplicate aur bina signature |

Kaun sa chunoon? Bahar REST, screens alag hon to GraphQL, andar calls zyada hon to gRPC, dono-taraf live ho to WebSocket, ek-taraf live ho to SSE, doosre server ko khabar deni ho to webhook. Ek system mein kai styles reh sakte hain; har endpoint par saare mat lagao.

### Failure modes aur ilaaj

GraphQL N+1: list ke har item ke liye alag query chalti hai. Ilaaj DataLoader jaisa batching hai, jo saari ids ikatthi karke ek query chalata hai.

Bina limit ki GraphQL query: ek gehri query database ko kai jagah chhooti hai. Ilaaj depth aur complexity limit, timeout, aur public API par pehle se approved persisted queries.

Reconnect storm: server restart par hazaaron WebSocket ya SSE client ek saath judte hain. Ilaaj client par backoff with jitter hai, taaki sab ek hi second par na aayein.

Webhook duplicate aur ulta order: sender retry karta hai, isliye wahi event dobara ya der se aa sakta hai. Ilaaj event id se duplicate chhodna aur version dekhkar purana event ignore karna hai.

Bina deadline ki gRPC call: ek atki service jawab ka intezaar karati rehti hai aur upar wali calls bhi latak jati hain. Ilaaj har call par deadline aur use aage bhejna hai.

Polling ka kharcha: client baar-baar poochhe to zyada tar jawab "kuch nahi badla" hota hai. Ilaaj SSE ya WebSocket hai jab updates aksar aate hon; kabhi-kabhi badalne wale data par polling hi sasta hai.

## Example

### Estimation: bytes, queries aur connections

Card 400 bytes ka hai, phone ko 80 chahiye, farq 320 bytes per call. Din mein 10 lakh calls hon to bekaar data 320 × 10,00,000 = 32,00,00,000 bytes, matlab lagbhag 320 MB roz. Yeh lesson ke inputs hain, kisi app ka naapa bill nahi; card ka size badlo to number badlega.

Polling ka hisaab: 1,00,000 client har 10 second mein poochhen to 10,000 requests per second, zyada tar khaali jawab ke saath. WebSocket ya SSE mein wahi 1,00,000 connections khule rahenge; ek par lagbhag 10 KB maan lo to lagbhag 1 GB sirf connections ke liye. Dono taraf kharcha hai, bas alag jagah: polling mein requests, connection mein memory.

### Code mein N+1

GraphQL mein 50 posts maango aur har post ke author ka naam bhi. Seedha resolver har post ke liye alag query chalata hai: 1 query posts ke liye, phir 50 author ke liye. DataLoader saari author ids ikatthi karke ek query chalata hai. Guess karo: kul queries kitni hongi dono tarikon mein?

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

2 ms per query bhi lesson ka input hai, aur asal mein queries ek saath bhi chal sakti hain. Seekh number nahi, ginna hai: posts 50 se 500 ho jayen to naive queries 501 hongi, batched phir bhi 2.

Doosra program webhook receiver ko event id se duplicate chhodte dikhata hai.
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

GraphQL query aisi dikhti hai. Client sirf wahi fields maangta hai jo screen ko chahiye:

```graphql
query {
  posts(limit: 50) {
    title
    author { name }
  }
}
```

## Dry run

`fetchPosts` ek query mein 50 author ids deta hai, `queries` 1 hai. Loop har author ke liye ek query ginata hai: kul 51, matlab 102 ms. Phir counter zero, posts ki query 1, aur saari ids ke liye ek `IN` query: kul 2, matlab 4 ms. Farq ginti ka hai: 51 banam 2. Webhook program mein `evt_1` aur `evt_2` doosri baar aane par drop hote hain, isliye 5 deliveries mein sirf 3 events process hote hain.

## Common mistakes

- GraphQL ko har public API ka replacement kehna. Screens ek jaise fields maangen to REST simple hai.
- gRPC browser ko seedha dena. Browser raw binary contract nahi bolta; gateway chahiye.
- GraphQL query par depth ya complexity limit na lagana aur N+1 chhupana: ek query origin ko thaka sakti hai, list badi hote hi queries badhti hain.
- Webhook receiver ka duplicate na sambhalna. Sender retry karega, wahi event dobara aayega.
- Har live cheez ke liye WebSocket kholna. Ek-taraf update par SSE simple hai, aur kabhi-kabhi polling hi sasta hai.
- Lesson ke number ko production ka bill kehna. 320 bytes 400 minus 80 hai, naapa hua sach nahi.

## Summary

- **Client aur direction pehle.** Style ka faisla isse hota hai ki client kaun hai aur baat kis taraf, kitni der chalegi.
- **REST bahar, gRPC andar.** REST public client ke liye aasaan hai; gRPC tab jeetta hai jab dono services aapki hon aur calls zyada hon.
- **GraphQL shape client ko deta hai.** 400 mein se 80 bytes bhejna jeet hai, par N+1, cache aur query limit ka kharcha saath aata hai.
- **Live ke teen tarike.** Dono-taraf WebSocket, ek-taraf SSE, aur doosre server ko khabar webhook se; teeno ke failure alag hain.
- **Koi absolute nahi.** Har style kisi haal mein jeetta hai aur kisi mein haarta hai; inputs badlo to hisaab badlega.

Agla chapter list ko gehraai mein kaat ta hai: offset aur cursor pagination.

## Practice

1. Card 900 bytes ka hai, phone ko 150 chahiye, aur din mein 2,00,000 calls aati hain. REST par bekaar data kitna hai?

:::answer
Ek call par 900 − 150 = 750 bytes bekaar. Din mein 750 × 2,00,000 = 15,00,00,000 bytes, lagbhag 150 MB. GraphQL sirf maange gaye fields bheje to yeh bekaar hissa bachta hai, par query limit aur N+1 ka kharcha alag se sambhalna padega.
:::

2. Ek GraphQL query 30 comments aur har comment ke author ka naam maangti hai. Naive resolver kitni queries chalega, DataLoader kitni?

:::answer
Naive: 1 query comments ke liye aur 30 author ke liye, kul 31. DataLoader saari author ids ek `IN` query mein bhejta hai, kul 2. Comments badhne par naive badhta hai, batched nahi.
:::

3. 60,000 client har 5 second mein live score poochhte hain. Polling par requests per second kitni hongi? SSE par connections ki memory kitni, agar ek connection 10 KB le?

:::answer
Polling: 60,000 / 5 = 12,000 requests per second. SSE: 60,000 × 10 KB = 6,00,000 KB, lagbhag 600 MB sirf connections ke liye. Score ek-taraf update hai, isliye SSE sahi hai, par memory ka kharcha ginna padega.
:::

4. Payment webhook ek hi event do baar bhej de to receiver ko kya karna chahiye, aur kyun?

:::answer
Event id dekhkar doosri baar use chhod dena chahiye, kaam dobara nahi karna chahiye. Delivery at-least-once hoti hai, kyunki sender ko jawab na mile to woh retry karta hai. Isliye receiver idempotent hona chahiye, bilkul idempotency key ki tarah.
:::

## Interview Q&A

:::qa
REST, GraphQL aur gRPC mein se pehla choice kaun sa hai?
---
Say: "Pehle client dekho: public client ke liye REST, kyunki URL, status aur JSON bina generated code ke padhe jate hain. Dono services meri hon aur calls zyada hon to gRPC, kyunki typed contract aur chhota binary payload milta hai. Kai screens ek hi data ko alag fields mein kaaten to GraphQL, query limit ke saath."
:::

:::qa
GraphQL ka N+1 kya hai aur ilaaj kya hai?
---
Say: "List ke har item ke liye alag query chalna N+1 hai: 50 posts par 1 aur 50, kul 51 queries. DataLoader saari ids ikatthi karke ek batch query chalata hai, isliye kul 2 queries rehti hain. List jitni badi, bina batching ke kharcha utna bada."
:::

:::qa
WebSocket, SSE aur polling mein kaise chunte ho?
---
Say: "Dono taraf se turant message chahiye to WebSocket, jaise chat mein. Sirf server se update aana hai to SSE simple hai aur browser khud dobara judta hai. Data kabhi-kabhi badle to polling hi sasta hai, kyunki khula connection bhi memory khata hai."
:::

:::qa
Webhook receiver ko kin cheezon ke liye taiyaar rehna chahiye?
---
Say: "Delivery at-least-once hoti hai, isliye wahi event dobara aa sakta hai aur order bhi badal sakta hai. Receiver event id se duplicate chhode, signature check kare, aur jaldi 2xx dekar kaam queue mein daale. Dheere jawab dene par sender timeout karke dobara bhejega."
:::

:::qa
gRPC streaming kab use karoge?
---
Say: "Jab ek request ke jawab mein lagatar updates chahiye, server streaming sahi hai, jaise price ya status ki dhaara. Dono taraf dhaara chahiye to bidirectional streaming hai. Har call par deadline lagana zaroori hai, warna ek atki service poori chain latka degi."
:::

## Problems

Official docs jo is chapter ke peeche hain:

1. [GraphQL](https://graphql.org/learn/)
2. [gRPC](https://grpc.io/docs/what-is-grpc/introduction/)
3. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
4. [Server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)
5. [WebSockets](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
6. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
7. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

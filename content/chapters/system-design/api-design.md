---
title: "API design"
slug: api-design
section: system-design
description: "Resource modelling, cursor banam offset pagination, idempotency keys, ProblemDetail error shape, rate-limit headers, versioning aur backward compatibility."
tags: ["api","http","status"]
code: java
interview:
  prompt: "Mobile clients are breaking whenever you add fields or retry POST /orders on flaky 4G. In 90 seconds: how do you design versioning, pagination, and safe retries?"
  junior: "We put /v1/ in the URL and return all orders in a JSON array. If a POST fails, the mobile app can just retry the request until it gets 200 OK."
  senior: "Use additive JSON evolution (never remove/rename fields in v1), cursor-based pagination (limit <= 100, O(1) seek vs OFFSET), and a client-generated Idempotency-Key header stored in Redis/DB for 24h on POSTs so 4G retries never double-charge; return RFC 9457 ProblemDetail on 4xx/5xx."
---

## Why it matters

Ek printed form socho: har box par label, galat form wapas, sahi par receipt. API wahi form hai, bas do programs ke beech. Bina fixed contract ke client matlab guess karte hain, aur ek chhota server change sabko tod deta hai.

Achhi API teen cheezein bina guess ke batati hai: cheez ka naam, kaam hua ya nahi, aur fail par retry karna hai ya rukna hai. Interviewer yahi chahta hai, sirf endpoint ke naam nahi. Asli job mein: order aur payment APIs, jahan duplicate order ya toota purana app seedha paisa khota hai.

## Definition

API design woh contract hai jisse ek program doosre se data ya kaam maangta hai: URL cheez ka naam hai, HTTP method kaam hai, status code result hai, aur error body fail hone ki wajah hai.

Resource ka naam noun rakho, jaise `/orders` aur `/orders/12`, aur kaam method se batao: `GET` padhta hai, `POST` naya banata hai, `PUT` poora badalta hai, `PATCH` kuch fields badalta hai, `DELETE` hatata hai. `GET` kabhi state nahi badalna chahiye, kyunki browser, proxy aur prefetcher use bina pooche dobara bhej sakte hain. Status class pehla signal hai: `2xx` kaam hua, `4xx` client ki request mein problem hai, `5xx` server fail hua. Ek exception hai `429 Too Many Requests`: yeh `4xx` hai, par kuch der baad retry sahi hai.

### Resource modelling

Collection `/orders` hai, ek item `/orders/12`, andar ki cheez `/orders/12/items`. Path teen level se gehra mat karo; filter aur sort query mein rakho, jaise `/orders?customerId=7&status=PAID`, kyunki woh cheez chunte hain, naam nahi dete. Jo kaam noun mein fit na ho, jaise cancel, wahan `POST /orders/12/cancel` imaandaar exception hai — har endpoint ko verb mat banao, warna method ka matlab khatam ho jayega. Naya resource bane to `201 Created` ke saath `Location: /orders/12` do, taaki client address guess na kare.

### Pagination: offset banam cursor

List kabhi poori mat bhejo. Page size ki limit rakho, jaise default 20 aur maximum 100, warna ek client poori table maang lega.

Offset mein client kehta hai `?offset=40&limit=20`: 40 chhodo, agle 20 do. Yeh simple hai aur "seedha page 5" wala UI aasaan banta hai. Kharche do hain. Database ko chhode gaye rows bhi scan karne padte hain, isliye gehra page dheere hota hai. Aur beech mein naya row aaye to list khisak jaati hai: wahi item do page par dikh sakta hai, ya ek chhoot sakta hai.

Cursor mein server agle page ka token deta hai, aam taur par aakhri row ki sort key. Agla page wahin se shuru hota hai jahan pichhla ruka, isliye naya row purane page nahi khiskata aur database index se seedha wahan pahunchta hai. Kharabi: page 5 par kood nahi sakte, aur sort order fix rakhna padta hai, aam taur par `(createdAt, id)`, taaki barabar time wale rows na chhootein. Cursor opaque rakho: client use sirf wapas bheje. Galat cursor par `400` do, chupchaap pehla page mat do.

Chunav: feed aur badi list ke liye cursor; chhoti admin list jahan page number dikhana hai, wahan offset chal sakta hai.

### Idempotency keys

Idempotent matlab: wahi request dobara bhejne par result wahi rahe, extra kaam na ho. `GET`, `PUT` aur `DELETE` aam taur par idempotent design hote hain. `POST` nahi hota, kyunki har `POST /orders` naya order banata hai. Khatra timeout ka hai: server ne order bana liya, par jawab kho gaya. Client retry kare to doosra order ban sakta hai.

Ilaaj `Idempotency-Key` header hai. Client har naye kaam ke liye ek unique key, jaise UUID, banata hai aur retry par wahi bhejta hai. Server key, request ka hash aur pehla jawab kuch samay store karta hai. Wahi key aur body dobara aaye to kaam dobara nahi hota, pehla jawab replay hota hai. Wahi key par alag body aaye to `422` ya `409` do: yeh client ki galti hai, naya kaam nahi. Key expire hoti hai; 24 ghante ki window aam hai aur document mein batani chahiye. Check ko unique constraint ya ek transaction se bandho, warna do ek-saath retries dono pass karke do order bana dengi.

### Error shape: ProblemDetail

Har error ek hi shape mein bhejo, taaki client ko har endpoint ke liye alag parsing na likhni pade. RFC 9457 ka Problem Details iska standard hai; Spring mein iski class `ProblemDetail` hai. Body mein `type`, `title`, `status`, `detail` aur `instance` hote hain, aur aap stable `code` aur `requestId` jaise extra fields jod sakte ho. Content type `application/problem+json` rakho.

```json
{
  "type": "https://api.example.com/problems/invalid-quantity",
  "title": "Invalid quantity",
  "status": 400,
  "detail": "quantity must be >= 1",
  "instance": "/orders",
  "code": "INVALID_QUANTITY",
  "requestId": "req_9f2a1c",
  "retryable": false
}
```

Client `detail` ke shabdon par program na banaye, kyunki woh kal badal sakte hain. Machine ke liye `code` aur status hai, insaan ke liye `detail`. Error ko `200 OK` mein chhupana galat hai: gateway, monitoring aur cache sab `200` ko safalta samajhte hain, isliye outage dashboard par dikhega hi nahi.

### Rate-limit headers

Rate limit matlab ek client ek samay mein kitni requests bhej sakta hai. Limit khatam ho to `429` do, headers ke saath: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`. Kai APIs purane `X-RateLimit-*` naam use karti hain; universal naam abhi fix nahi hai, isliye jo chuno use document karo aur badlo mat. `429` par `Retry-After` do — seconds mein, kab dobara try karein. Bina iske sab client ek hi second par retry karenge; client us par jitter bhi jode, taaki sab ek saath wapas na aayein.

### Versioning aur backward compatibility

Version tabhi badhao jab change purane client ko tode. Zyada tar changes bina version badhaye ho sakte hain:

| Change | Purana client tootega? |
| --- | --- |
| Naya optional field ya naya endpoint jodna | Aam taur par nahi, agar client extra field ignore karta hai |
| Field hatana, naam ya type badalna | Haan |
| Optional field ko required banana | Haan |
| Validation sakht karna | Ho sakta hai: chalti request ab `400` degi |
| Enum mein nayi value jodna | Ho sakta hai: strict client atak sakta hai |
| Status code ya error `code` badalna | Haan: retry logic usi par bana hai |

Breaking change zaroori ho to teen tarike hain. Path versioning (`/v1/orders`) sabse saaf hai: routing, cache, debugging aasaan, par version URL mein ghusta hai. Header versioning (`Accept: application/vnd.example.v1+json`) URL saaf rakhta hai, par haath se test mushkil hai. Query parameter (`?version=1`) simple hai, par bhool jaya jata hai. Koi ek hamesha sahi nahi; public API mein path aam hai. Purana version band karne se pehle `Deprecation` aur `Sunset` headers se tareekh batao, aur dekho woh asal mein kitna use ho raha hai.

### Production trade-offs

| Faisla | Fayda | Kharab pehlu | Kab chuno |
| --- | --- | --- | --- |
| Cursor pagination | Gehra page tez, duplicate nahi | Page number par kood nahi sakte | Feed, badi list |
| Offset pagination | Simple, page number wala UI | Gehra page dheema, item duplicate ya chhoota | Chhoti admin list |
| Idempotency key store | Retry par duplicate nahi | Storage aur expiry sambhalni padti hai | Order, payment `POST` |
| Doosre user ki cheez par `404` | Cheez ka hona leak nahi hota | Debugging mushkil | Multi-tenant, sensitive data |
| Permission na ho to `403` | Wajah saaf hai | Attacker ko id ka hona pata chalta hai | Jab id secret nahi hai |

### Failure modes aur ilaaj

Timeout ke baad duplicate `POST`: ilaaj idempotency key hai, unique constraint ke saath.

Retry storm: har error par turant retry server ko aur dabata hai. `400` aur `404` par retry kabhi mat karo; `429` aur `503` par `Retry-After` ya exponential backoff with jitter, lagbhag 3 attempts ki limit ke saath.

Offset drift: naya row aane se item duplicate ya chhoota. Ilaaj cursor hai, fix sort order ke saath.

Id enumeration: attacker id badal-badal kar doosron ka data dhoondhta hai. Sensitive resource par permission na ho to bhi `404` do, aur har request par ownership check karo, sirf login nahi.

Chupchaap breaking change: purana app phone par mahino reh sakta hai. Ilaaj additive change pehle, breaking naye version mein, purana tab band karo jab traffic lagbhag khatam ho.

## Example

### Estimation: gehra page aur bekaar retry

Page size 20 hai aur client offset 100,000 maangta hai. Database ko 100,000 rows chhodkar 20 dene hain, matlab lagbhag 100,020 rows chhooni pad sakti hain. Cursor se index seedha jagah par pahunchta hai, lagbhag 20 rows. Farq 100,020 / 20 = 5,001 guna hai. Yeh kisi database ka naapa number nahi, ginne ka tarika hai.

Retry ka hisaab: 2,000 requests per second, 5% par `400`, matlab 100 galat per second. Har ek ko 3 baar retry karo to 300 extra per second — kul load ka 15% bekaar. Sahi policy par yeh zero hai, kyunki `400` retry hota hi nahi.

Rate limit 600 per minute hai to average 10 per second banti hai. Client ek second mein 600 bhej de to baaki minute khaali rahega, isliye kai APIs chhoti burst limit bhi rakhti hain.

### Code mein pagination aur idempotency

Program dono cheezein dikhata hai: offset page par duplicate, cursor page par koi duplicate nahi, aur key par replay. Guess karo: offset ke doosre page mein kaun sa id dobara aayega?

```java ApiDesignDemo.java run
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Offset page duplicates after an insert; cursor page does not.
// Same idempotency key replays the first order instead of creating one.
public class ApiDesignDemo {
    public static void main(String[] args) {
        List<Integer> ids = new ArrayList<>(List.of(9, 8, 7, 6, 5, 4)); // newest first
        int limit = 3;

        System.out.println("offset page1: " + ids.subList(0, limit));
        ids.add(0, 10); // a new order arrives between pages
        System.out.println("offset page2: " + ids.subList(limit, limit * 2));

        int cursor = 7; // last id of page 1, before the insert
        List<Integer> cursorPage2 = new ArrayList<>();
        for (int id : ids) {
            if (id < cursor && cursorPage2.size() < limit) {
                cursorPage2.add(id);
            }
        }
        System.out.println("cursor page2: " + cursorPage2);

        Map<String, Integer> ordersByKey = new HashMap<>();
        int nextOrderId = 101;
        for (int attempt = 1; attempt <= 3; attempt++) {
            String key = "key-abc";
            if (ordersByKey.containsKey(key)) {
                System.out.println("attempt " + attempt + ": replay order " + ordersByKey.get(key));
            } else {
                ordersByKey.put(key, nextOrderId);
                System.out.println("attempt " + attempt + ": created order " + nextOrderId);
                nextOrderId++;
            }
        }
        System.out.println("orders created: " + ordersByKey.size());
    }
}
```

**Expected output**

```output
offset page1: [9, 8, 7]
offset page2: [7, 6, 5]
cursor page2: [6, 5, 4]
attempt 1: created order 101
attempt 2: replay order 101
attempt 3: replay order 101
orders created: 1
```

Doosra program retry ka faisla dikhata hai: kaun sa status dobara bhejna hai, kaun sa nahi.
```java RetryPolicyDemo.java run
// Retry only 429 and 5xx; a 400 or 404 fails the same way again.
public class RetryPolicyDemo {
    static String decision(int status) {
        if (status == 429) return "wait for Retry-After, then retry";
        if (status >= 500) return "retry with backoff and jitter";
        if (status >= 400) return "do not retry";
        return "done";
    }

    public static void main(String[] args) {
        for (int status : new int[] {200, 400, 404, 429, 503}) {
            System.out.println(status + ": " + decision(status));
        }
    }
}
```

**Expected output**

```output
200: done
400: do not retry
404: do not retry
429: wait for Retry-After, then retry
503: retry with backoff and jitter
```

Asal HTTP jawab aisa dikhta hai. Rate-limit headers har jawab mein ja sakte hain, sirf `429` par nahi:

```http
GET /v1/orders?limit=20 HTTP/1.1
Host: api.example.com
Accept: application/json

HTTP/1.1 200 OK
Content-Type: application/json
RateLimit-Limit: 600
RateLimit-Remaining: 587
RateLimit-Reset: 42

{"data": [{"id": 12, "status": "PAID"}], "nextCursor": "eyJpZCI6MTJ9"}
```

## Dry run

List `[9, 8, 7, 6, 5, 4]` hai, naya sabse pehle. Offset page 1 pehle 3 leta hai: `[9, 8, 7]`. Naya order 10 aage aa jata hai, list `[10, 9, 8, 7, 6, 5, 4]` ho jati hai. Offset page 2 index 3 se 3 leta hai: `[7, 6, 5]`. Id 7 dono page par hai, yahi offset drift hai. Cursor page 2, cursor 7 se chhote pehle 3 id leta hai: `[6, 5, 4]`, koi duplicate nahi, kyunki cursor jagah nahi, value yaad rakhta hai.

Idempotency mein pehla attempt key `key-abc` se order 101 banata hai. Doosra aur teesra wahi key dekhte hain, isliye 101 hi replay hota hai. Kul 1 order banta hai, chahe client ne 3 baar bheja ho. Retry program mein `200` par kaam khatam, `400`/`404` par rukna, `429` par `Retry-After` ka intezaar aur `503` par backoff with jitter aata hai.

## Common mistakes

- Har endpoint ko verb banana, jaise `/createOrder`, ya `GET` se state badalna, jise prefetcher dobara bhej kar kaam dohra sakta hai.
- Error ko `200 OK` mein chhupana. Monitoring, cache aur retry logic andhe ho jate hain.
- Har `4xx` par retry karna. `400` dobara bhi `400` dega; limited retry sirf `429` aur `5xx` par.
- Bina page size limit ke poori list bhejna.
- Field hatana ya type badalna bina naya version diye. Purana app tootega.
- Idempotency key check karna par unique constraint na lagana. Do ek-saath retries dono pass ho jayengi.

## Summary

- **Noun aur method.** URL cheez ka naam hai, method kaam hai, status code result hai.
- **Cursor banam offset.** Cursor gehre page par tez hai aur duplicate nahi deta; offset simple hai aur page number deta hai.
- **Idempotency key.** `POST` retry par wahi key bhejo; server pehla jawab replay karega, duplicate nahi banega.
- **Ek error shape.** ProblemDetail mein stable `code` machine ke liye hai, `detail` insaan ke liye; error kabhi `200` mein mat chhupao.
- **Compatibility pehle, version baad mein.** Additive change bina version ke; breaking change naye version mein, purana dheere band karo.

Agla chapter batata hai ki yeh contract REST, GraphQL, gRPC ya realtime style mein kab hona chahiye.

## Practice

1. Feed mein page size 25 hai. Client offset 50,000 maangta hai. Lagbhag kitni rows chhooni padengi, aur cursor se kitni?

:::answer
Offset par lagbhag 50,025 rows: 50,000 chhodni hain, 25 deni hain. Cursor par index se seedha jagah milti hai, lagbhag 25 rows. Farq 50,025 / 25 = 2,001 guna hai.
:::

2. Service 5,000 requests per second leti hai, 4% par `400` aata hai, aur client har ek ko 2 baar retry karta hai. Bekaar traffic kitna hai?

:::answer
5,000 ka 4% = 200 galat requests per second. Har ek par 2 retries matlab 400 extra requests per second, kul load ka 8% bekaar. Sahi policy par `400` retry nahi hota, isliye yeh zero ho jata hai.
:::

3. Client ne `POST /payments` par `Idempotency-Key: key-xyz` bheja aur timeout ho gaya. Use kya karna chahiye?

:::answer
Wahi key aur wahi body ke saath retry kare. Agar pehla payment ban chuka tha, server key pehchan kar wahi jawab replay karega, naya payment nahi banega. Nayi key bhejne par server use naya kaam samjhega aur doosra payment ban sakta hai.
:::

4. Aap `totalInr` hatakar `totalPaise` jodna chahte ho. Yeh kaisa change hai aur sahi tarika kya hai?

:::answer
Breaking change hai, kyunki purana client `totalInr` dhoondhega. Pehle dono fields bhejo, clients ko naye par le jao, phir purana field naye version mein hatao ya tab hatao jab purana traffic khatam ho.
:::

## Interview Q&A

:::qa
Cursor pagination offset se behtar kab hai?
---
Say: "Cursor aakhri row ki value yaad rakhta hai, isliye naya row aane par item duplicate ya chhoota nahi, aur gehra page index se tez milta hai. Offset simple hai aur page number deta hai, isliye chhoti admin list mein woh theek hai. Feed aur badi list ke liye main cursor chunta hoon."
:::

:::qa
Idempotency key duplicate order kaise rokti hai?
---
Say: "Client har naye kaam ke liye ek unique key bhejta hai aur retry par wahi key dohrata hai. Server key aur pehla jawab store karta hai, isliye dobara aayi request par kaam dobara nahi hota, pehla jawab replay hota hai. Key check unique constraint se bandha hona chahiye, warna do ek-saath retries race jeet sakti hain."
:::

:::qa
Error response ki shape kaisi honi chahiye?
---
Say: "Har error ek hi shape mein jana chahiye, jaise RFC 9457 ProblemDetail, jisme status, stable error code aur requestId ho. Client code aur status par program banata hai, detail ke shabdon par nahi. Error ko 200 mein chhupane se monitoring aur retry logic andhe ho jate hain."
:::

:::qa
API version kab badhana chahiye?
---
Say: "Sirf tab jab change purane client ko tode, jaise field hatana ya type badalna. Naya optional field ya endpoint bina version badhaye jod sakte hain. Breaking change naye version mein do, aur purana Deprecation aur Sunset headers ke saath dheere band karo."
:::

:::qa
429 aane par client ko kya karna chahiye?
---
Say: "Client ko Retry-After header dekh kar utni der rukna chahiye aur thoda jitter jodna chahiye. Turant retry karne se saare client ek saath wapas aate hain aur server dobara dab jata hai. Attempts ki limit bhi honi chahiye, taaki retry hamesha na chale."
:::

## Problems

Official docs jo is chapter ke peeche hain:

1. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
2. [Problem Details, RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)
3. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
4. [Spring ProblemDetail](https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/http/ProblemDetail.html)
5. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
6. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
7. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

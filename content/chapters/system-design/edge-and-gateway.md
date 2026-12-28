---
title: "Edge aur gateway"
slug: edge-and-gateway
section: system-design
description: "CDN edge banam API gateway banam BFF: auth termination aur token propagation, TLS termination, routing aur versioning, aggregation ki keemat, aur gateway mein business logic kyun nahi."
tags: ["gateway", "cdn", "bff", "edge"]
code: java
interview:
  prompt: "Mobile and web clients call five services per screen, each doing its own auth and routing. In 90 seconds: what belongs at the CDN, the gateway, and a BFF, and what must stay out?"
  junior: "I will put an API gateway in front of everything to handle auth, routing, and combining responses. Business rules can live there too so clients get one simple API."
  senior: "CDN for cacheable edge content, gateway for TLS termination, token validation, rate limits, and version routing, and a BFF per client shape for aggregation. The gateway authenticates but services still authorize ownership, since user 42 must not read order 7 belonging to user 99, and identity headers are stripped and re-issued internally. Five calls of 30 to 80 ms cost 260 ms sequentially but about 80 ms in parallel, yet tail risk multiplies to roughly 4.9%, so the BFF needs deadlines, partial responses, and no business logic that makes the gateway a bottleneck."
---

## Why it matters

Teen alag desk socho. Ghar ke paas wali photocopy shop popular forms ki copies rakhti hai, aapko head office nahi jaana padta. Yeh CDN edge hai. Office building ka security desk ID check karke batata hai kis floor par jaana hai. Yeh API gateway hai. Personal assistant jo paanch departments se kagaz ikattha karke ek file deta hai, woh BFF hai, ek app ke liye bana backend. In teeno ko ghula dena hi aam interview galti hai.

Har desk inspect, cache ya reject kar sakta hai, aur latency aur failure point jodta hai. Job mein yeh har public API aur static website ka pehla hop hai.

## Definition

**CDN edge** users ke paas baithe cache servers ka network hai. Yeh cacheable responses ki copies deta hai, aam taur par static files aur kabhi public API responses, aur miss ko origin bhejta hai. Iska kaam distance hai: user ke paas jawab do.

**API gateway** aapki services ke saamne ek entry point hai. Yeh host aur path se route karta hai, TLS terminate karta hai, caller ka token validate karta hai, rate limit lagata hai, phir request aage bhejta hai. Iska kaam control hai: ek darwaza, ek baar check.

**BFF** (backend for frontend) ek client ke liye bana backend hai, jaise mobile app ya web app. Yeh kai services ko call karke bilkul wahi response jodta hai jo ek screen ko chahiye. Iska kaam fit hai: ek client, ek tailored response.

Neeche proxies hain. **L4 proxy** sirf IP addresses aur ports dekhta hai. **L7 proxy** HTTP host aur path padhta hai, isliye `/orders` aur `/payments` alag bhej sakta hai. Gateway auth aur policy wala L7 entry point hai; "reverse proxy" saamne wale role ka naam hai, alag jaanwar nahi.

Is chapter ka golden rule: **edge copies deta hai, gateway check aur route karta hai, BFF jodta hai, aur business rules data wali services mein rehte hain.**

### How it works

### Teen desk, ek table

| Point | CDN edge | API gateway | BFF |
| --- | --- | --- | --- |
| Asli kaam | User ke paas cached copies dena | Route, authenticate, rate-limit, TLS terminate | Ek client ki ek screen ka data jodna |
| Kahan baithta hai | Duniya bhar mein kai jagah, origin se pehle | Services ke saamne ek logical darwaza, replicated | Gateway ke peeche, har client type ke liye ek |
| Kya dekhta hai | Cache keys: URL, headers, configured ho toh cookies | Path, token, caller identity, quotas | Client ki screen ki zaroorat aur kai services |
| Aam failure | Purani copy, ya origin par miss ki baadh | Galat config ya overload har route rok deta hai | Ek slow service poori screen dheemi kar deti hai |
| Yahan mat rakho | Shared cache key ke neeche per-user private data | Pricing, order rules, domain logic | Woh shared rules jo doosre clients ko bhi chahiye |

Kaunsa chunein? Yeh layers hain, pratidwandi nahi: cacheable content ke liye CDN, checked darwaze ke liye gateway, screen fan-out ke liye BFF. Chhote system ko sirf gateway kaafi ho sakta hai.

### Auth: gateway par termination, services tak propagation

Gateway aam taur par external token validate karta hai: signature, expiry, issuer, audience. Yeh authentication hai, caller kaun hai iska saboot. Yeh poori authorization nahi hai. User 42 order 7 dekh sakta hai ya nahi, jo user 99 ka hai, yeh data ka sawaal hai jiska jawab sirf order service de sakti hai. Gateway identity aur mote scopes check karta hai; services ownership aur bareek permissions phir bhi check karti hain.

Phir gateway services ko batata hai call kisne ki. Teen options: original token aage bhejo, har service dobara validate kare (aasaan, lekin har jagah wahi code aur keys); identity headers hatakar apna lagao, jaise `X-User-Id: 42` (sasta, surakshit sirf jab services sirf gateway se traffic lein); ya chhote scope wala short-lived internal token do (sabse mazboot, sabse zyada hissa-purja).

Jaala header spoofing hai. Gateway client ka `X-User-Id: admin` waisa hi aage bhej de, ya service seedha reachable ho, toh caller bas identity ka daava kar deta hai. Isliye gateway apna header lagane se pehle aane wale identity headers delete karta hai, aur services non-gateway callers ko mana karti hain. Raw external token har jagah bhejna taakatwar credential har service aur log tak phaila deta hai; system bada ho toh bareek internal identity behtar hai.

### TLS termination

TLS termination matlab client ki encrypted connection CDN ya gateway par khatm hoti hai, woh decrypt karke plain HTTP request inspect aur route karta hai, phir service tak nayi connection kholta hai. Fayde: certificates ek jagah, L7 routing aur filtering mumkin, services per-connection crypto setup se bachi. Keemat: gateway se service tak traffic plain hai jab tak dobara encrypt na karo, aur gateway private keys rakhta hai, isliye bada nishaana hai.

Imaandar default: gateway par terminate, services tak dobara encrypt, service identity matter kare toh mutual TLS. Full passthrough (encrypted bytes bina padhe aage) end-to-end encryption rakhta hai, lekin us hop par path routing, auth checks aur rate limiting kho deta hai. Passthrough sirf tab chuno jab beech wala payload na dekh sake; tab gateway L4 proxy jaisa bartav karega.

### Routing aur versioning

Routing host/path/headers ko service se milata hai: `/v1/orders` orders-v1 ko, `/v2/orders` orders-v2 ko. Isse purane-naye clients saath rehte hain. Weighted canary 5% bhi 50,000 requests/s par 2,500 requests/s hai; risky badlaav par aur chhota shuru karo. Gateway route table ka maalik hai, version logic ka nahi. Route config versioned, reviewed, dheere rollout rakho: ek galat route har caller ko galat jagah bhej sakta hai.

### Aggregation ki keemat: BFF fan-out

Ek screen paanch services se jodna muft nahi hai. Maan lo calls 30, 50, 80, 40 aur 60 ms leti hain. Ek ke baad ek chalao toh `30 + 50 + 80 + 40 + 60 = 260 ms`. Parallel chalao toh lagbhag sabse dheemi call, 80 ms, upar se gateway overhead. Parallel default rakho, har call par timeout, aur reviews jaise gair-zaroori hisse ke fail hone par partial response: screen bina reviews ke dikhao, poori screen fail karne ke bajaye.

Tail latency bhi guna hoti hai. Paanchon services 99% time budget ke andar jawab dein, toh kam se kam ek ke slow hone ka chance `1 - 0.99^5`, lagbhag 4.9% hai. Screen ka p95 paanchon mein sabse dheemi tay karti hai, average nahi. Isiliye aggregation services ke paas BFF mein rehta hai, slow network par mobile app mein nahi, aur har fan-out call ko apna timeout aur bulkhead chahiye.

### Bottleneck aur single point of failure

Sab kuch gateway se guzarta hai, isliye uski capacity hi system ki capacity hai. Estimate karo: 20,000 requests/s par ek gateway replica aapke TLS aur auth load mein aaram se 5,000 requests/s sambhaale, toh traffic ke liye 4 replicas aur kam se kam 1 extra chahiye, taaki ek replica girne ya deploy par capacity demand se neeche na jaaye. Replicas stateless rakho taaki koi bhi replica koi bhi request le sake, CPU aur connection count par autoscale karo, saamne load balancer rakho.

Bareek failures shared fate ke hain: galat config push har route tod sakta hai (dheera rollout, automatic rollback); slow downstream connection pool khaali karke sehatmand routes bhukha kar sakta hai (per-service pools, timeouts, circuit breakers); auth key fetching chhupi dependency hai (keys cache karo); dono taraf retry load guna karta hai (retry ek layer mein, budget ke saath).

### Gateway mein business logic nahi

Cross-cutting checks gateway par: authentication, rate limiting, request IDs, payload limits, CORS, logging. Business rules nahi: discount, order transitions, eligibility. Gateway badlaav har route par deploy hota hai; pricing bug poori outage banta hai. Domain rules database access darwaze mein kheench laate hain, har team ek codebase peeche line lagati hai. Check ko data chahiye toh woh data wali service mein hai.

## Example

:::diagram
title: Edge, gateway, BFF, services
caption: CDN cached copies deta hai. Gateway token check karke route karta hai. BFF kai services se ek screen jodta hai.
lane: client | cdn edge | api gateway | bff | services
:::

Yeh program chhota gateway hai: pehle token check karta hai, client ka identity header hatata hai, phir path prefix se route karta hai. Output se pehle har line guess karo.

```java GatewayRouter.java run
import java.util.Map;

// Gateway order: authenticate, strip spoofed headers, then route.
public class GatewayRouter {
    static Map<String, String> routes = Map.of(
            "/v1/orders", "orders-v1",
            "/v2/orders", "orders-v2",
            "/v1/payments", "payments-v1");

    static void handle(String path, String tokenUser, String spoofedHeader) {
        if (tokenUser == null) {
            System.out.println(path + " -> 401 no valid token");
            return;
        }
        // spoofedHeader is deleted here; identity comes from the token only.
        for (Map.Entry<String, String> route : routes.entrySet()) {
            if (path.startsWith(route.getKey())) {
                System.out.println(path + " -> " + route.getValue()
                        + " user=" + tokenUser);
                return;
            }
        }
        System.out.println(path + " -> 404 no route");
    }

    public static void main(String[] args) {
        handle("/v1/orders/7", "42", "admin");
        handle("/v2/orders/7", "42", null);
        handle("/v1/payments/9", "7", null);
        handle("/v1/orders/7", null, "admin");
        handle("/admin", "42", null);
    }
}
```

**Expected output**

```output
/v1/orders/7 -> orders-v1 user=42
/v2/orders/7 -> orders-v2 user=42
/v1/payments/9 -> payments-v1 user=7
/v1/orders/7 -> 401 no valid token
/admin -> 404 no route
```

Doosra program BFF fan-out ki keemat nikaalta hai: paanch service calls, sequential banam parallel, ek failure par partial response, aur tail-latency ka hisaab.

```java AggregationDemo.java run
// BFF fan-out: parallel calls, partial failure, tail latency.
public class AggregationDemo {
    public static void main(String[] args) {
        String[] services = {"profile", "orders", "offers", "reviews", "wallet"};
        int[] latencyMs = {30, 50, 80, 40, 60};

        int sequential = 0;
        int slowest = 0;
        for (int ms : latencyMs) {
            sequential += ms;
            slowest = Math.max(slowest, ms);
        }
        System.out.println("sequential: " + sequential + " ms");
        System.out.println("parallel: " + slowest + " ms + 5 ms overhead = "
                + (slowest + 5) + " ms");

        for (int i = 0; i < services.length; i++) {
            if (services[i].equals("reviews")) {
                System.out.println(services[i] + ": timeout, show fallback");
            } else {
                System.out.println(services[i] + ": ok in " + latencyMs[i] + " ms");
            }
        }
        double slowChance = (1 - Math.pow(0.99, services.length)) * 100;
        System.out.printf("chance at least one of %d is slow: %.1f%%%n",
                services.length, slowChance);
    }
}
```

**Expected output**

```output
sequential: 260 ms
parallel: 80 ms + 5 ms overhead = 85 ms
profile: ok in 30 ms
orders: ok in 50 ms
offers: ok in 80 ms
reviews: timeout, show fallback
wallet: ok in 60 ms
chance at least one of 5 is slow: 4.9%
```

## Dry run

Router mein token user 42 ke saath `/v1/orders/7` `/v1/orders` prefix se milkar user 42 bankar aage jaata hai; nakli `admin` header service tak kabhi nahi pahunchta. Wahi path `/v2` ke neeche orders-v2 par girta hai, yahi route se versioning hai. Token na ho toh request routing se pehle 401 par rukti hai, aur `/admin` kisi prefix se nahi milta, isliye 404. Ek savdhaani: asli config mein prefix matching path segments ka samman kare, warna `/v1/ordersXYZ` `/v1/orders` se mil sakta hai.

Fan-out mein sequential calls 260 ms judti hain, parallel calls sirf sabse dheemi, offers 80 ms, ka intezaar karti hain, upar se 5 ms overhead: 85 ms. Reviews timeout hota hai aur screen fail hone ke bajaye fallback ke saath banti hai. Aur har service 99% time budget mein ho, tab bhi lagbhag 4.9% screens slow call par rukti hain.

## Common mistakes

- CDN, gateway aur BFF ko ek naam se bulana, phir caching, auth aur screen assembly pehle bane box mein daal dena.
- Gateway par token validate karke services mein authorization chhod dena, jisse koi bhi logged-in user ID badalkar doosre ka order padh le.
- Client ke identity headers aage bhejna, ya services ko seedha reachable chhodna, jisse gateway check sajawat ban jaata hai.
- Gateway par TLS terminate karke aage plain HTTP bhejna, bina yeh decide kiye ki internal network bharosemand hai.
- Pricing ya eligibility rules gateway mein rakhna, har route ka deployment ek codebase se baandh dena.
- BFF mein sequential fan-out, ya bina per-call timeout parallel fan-out, jisse ek slow service screen latency tay kare.
- Ek gateway replica, ya config ek saath har jagah push, darwaze ko single point of failure bana deta hai.

## Summary

- **Teen desk, teen kaam.** CDN edge users ke paas copies deta hai, gateway ek darwaze par check aur route karta hai, BFF ek client ki screen jodta hai.
- **Auth do hisson mein hai.** Gateway authenticate karke bharosemand identity deta hai, nakli headers hatakar; services apne data par authorize phir bhi karti hain.
- **TLS termination ek trade hai.** Routing aur checks ke liye terminate karke dobara encrypt karo; passthrough end-to-end encryption rakhta hai, L7 control khota hai.
- **Aggregation tail latency leta hai.** 30 se 80 ms ki paanch calls sequential 260 ms, parallel lagbhag 85 ms, aur lagbhag 4.9% screens phir bhi slow call par rukti hain.
- **Gateway shared fate hai.** Headroom wale stateless replicas, dheera config rollout, per-service pools aur timeouts, aur darwaze mein business logic nahi.

Agla chapter rate-limiter-design hai, gateway ke limit check ke peeche wala counter.

## Practice

1. BFF chaar services ko call karta hai jo 20, 90, 45 aur 70 ms leti hain. Sequential keemat kya hai, overhead se pehle parallel keemat kya hai, aur 90 ms wali call recommendations ki ho aur timeout ho jaaye toh kya hona chahiye?

:::answer
Sequential: `20 + 90 + 45 + 70 = 225 ms`. Parallel: lagbhag sabse dheemi call, 90 ms, upar se overhead. Recommendations gair-zaroori hain, isliye screen fail karne ke bajaye khaali ya cached recommendations hisse ke saath partial response do, aur us call ko apna chhota timeout do.
:::

2. Aapka gateway token se `X-User-Id` lagata hai, lekin order service kisi bhi pod se seedhi internal calls bhi leti hai. Saathi kehta hai header surakshit hai kyunki use sirf gateway lagata hai. Galti kya hai, aur kaun se do fix ise band karte hain?

:::answer
Koi bhi pod, ya wahan pahuncha hamlaawar, nakli `X-User-Id: admin` ke saath order service ko seedha call kar sakta hai; kuch saboot nahi ki gateway ne lagaya. Band karo: traffic sirf gateway se lo (network policy ya gateway identity ke saath mutual TLS), aur gateway aane wale identity headers hataye taaki clients saamne ke darwaze se bhi na ghusa sakein. Signed internal token iska mazboot version hai.
:::

3. Traffic 50,000 requests/s hai aur aap naye orders version ko 2% par canary karte ho. Naye version par kitni requests/s girti hain, aur aap phir bhi 0.1% se kyun shuru kar sakte ho?

:::answer
`50,000 x 0.02 = 1,000 requests/s`. Naya version data bigaade ya load mein gire toh yeh pehle hi bada blast radius hai. 0.1%, lagbhag 50 requests/s, se shuru karna asli traffic signals deta hai aur nuksaan seemit rakhta hai, phir error rate par automatic rollback ke saath weight kadam-kadam badhao.
:::

## Interview Q&A

:::qa
CDN edge, API gateway, BFF: farq kya hai?
---
Bolo: "CDN edge user ke paas cached copies deta hai. API gateway checked darwaza hai: TLS termination, token validation, rate limits aur routing. BFF gateway ke peeche baithkar kai services se ek client ki screen jodta hai. Yeh layers hain, vikalp nahi."
:::

:::qa
Gateway token validate kare toh services kuch check karti hain?
---
Bolo: "Haan. Gateway authenticate karta hai ki caller kaun hai aur woh identity aage deta hai, client ke identity headers hatakar. Service apne data par authorize phir bhi karti hai, jaise yeh user is order ka maalik hai. Yeh chhodna hi ID-badalne wale hamle chalata hai."
:::

:::qa
TLS kahan terminate karte ho, aur kyun?
---
Bolo: "Gateway par, phir services tak dobara encrypt, service identity matter kare toh mutual TLS. Termination path routing, auth aur rate limiting ek jagah deta hai. Passthrough end-to-end encryption rakhta hai lekin gateway request padh nahi sakta, isliye woh controls kho deta hai."
:::

:::qa
Gateway ko bottleneck ya single point of failure banne se kaise rokte ho?
---
Bolo: "Load balancer ke peeche stateless replicas, headroom ke saath sized: 5,000 per replica par 20,000 requests per second ko chaar replicas aur kam se kam ek spare chahiye. Config dheere rollout karta hoon, per-service connection pools aur timeouts rakhta hoon, auth signing keys cache karta hoon."
:::

:::qa
Gateway mein kabhi kya nahi jaana chahiye?
---
Bolo: "Business logic: pricing, eligibility, order rules. Gateway deploy har route ko ek saath chhoota hai, aur domain rules ko domain data chahiye. Gateway cross-cutting checks karta hai, authentication, rate limits, request IDs, aur identity faisle wali service ko deta hai."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [CloudFront introduction](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
2. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
3. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
4. [TLS 1.3 (RFC 8446)](https://www.rfc-editor.org/rfc/rfc8446.html)
5. [JWT (RFC 7519)](https://www.rfc-editor.org/rfc/rfc7519.html)

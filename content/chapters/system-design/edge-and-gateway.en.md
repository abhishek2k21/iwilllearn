---
title: "Edge and gateway"
slug: edge-and-gateway
section: system-design
description: "CDN edge versus API gateway versus BFF: auth termination and token propagation, TLS termination, routing and versioning, aggregation cost, and why the gateway must not hold business logic."
tags: ["gateway", "cdn", "bff", "edge"]
code: java
interview:
  prompt: "Mobile and web clients call five services per screen, each doing its own auth and routing. In 90 seconds: what belongs at the CDN, the gateway, and a BFF, and what must stay out?"
  junior: "I will put an API gateway in front of everything to handle auth, routing, and combining responses. Business rules can live there too so clients get one simple API."
  senior: "CDN for cacheable edge content, gateway for TLS termination, token validation, rate limits, and version routing, and a BFF per client shape for aggregation. The gateway authenticates but services still authorize ownership, since user 42 must not read order 7 belonging to user 99, and identity headers are stripped and re-issued internally. Five calls of 30 to 80 ms cost 260 ms sequentially but about 80 ms in parallel, yet tail risk multiplies to roughly 4.9%, so the BFF needs deadlines, partial responses, and no business logic that makes the gateway a bottleneck."
---

## Why it matters

Picture three different desks. A photocopy shop near your home keeps copies of popular forms, so you never travel to the head office. That is the CDN edge. The security desk at an office building checks your ID and tells you which floor to visit. That is the API gateway. A personal assistant who collects papers from five departments and hands you one file is a BFF, a backend built for one app. Confusing these three desks is the common interview failure.

Each desk can inspect, cache, or reject, and adds latency and a failure point. In a real job: the first hop of every public API and static website.

## Definition

The **CDN edge** is a network of cache servers near users. It serves copies of cacheable responses, usually static files and sometimes public API responses, and forwards misses to the origin. Its job is distance: answer close to the user.

An **API gateway** is the single entry point in front of your services. It routes by host and path, terminates TLS, validates the caller's token, applies rate limits, and forwards the request. Its job is control: one door, checked once.

A **BFF** (backend for frontend) is a backend shaped for one client, such as the mobile app or the web app. It calls several services and assembles exactly the response that one screen needs. Its job is fit: one client, one tailored response.

Underneath sit proxies. An **L4 proxy** sees only IP addresses and ports. An **L7 proxy** reads HTTP host and path, so it can route `/orders` and `/payments` differently. A gateway is an L7 entry point with auth and policy added; "reverse proxy" names the front-facing role, not a separate species.

The golden rule of this chapter: **the edge serves copies, the gateway checks and routes, the BFF assembles, and business rules stay in the services that own the data.**

### How it works

### Three desks, one table

| Point | CDN edge | API gateway | BFF |
| --- | --- | --- | --- |
| Main job | Serve cached copies near the user | Route, authenticate, rate-limit, terminate TLS | Assemble one screen's data for one client |
| Sits where | Many locations worldwide, before your origin | One logical door in front of services, replicated | Behind the gateway, one per client type |
| Sees | Cache keys: URL, headers, cookies if configured | Path, token, caller identity, quotas | The client's screen needs and several services |
| Typical failure | Stale copy served, or miss flood to origin | Bad config or overload blocks every route | One slow service delays the whole screen |
| Do not put here | Per-user private data under a shared cache key | Pricing, order rules, domain logic | Shared rules other clients also need |

Which one should you pick? They are layers, not rivals: CDN for cacheable content, gateway as the checked door, BFF when one screen needs fan-out. A small system may need only the gateway.

### Auth: termination at the gateway, propagation to services

The gateway usually validates the external token: signature, expiry, issuer, audience. That is authentication, proving who the caller is. It is not the whole of authorization. Whether user 42 may see order 7, which belongs to user 99, is a data question only the order service can answer. Gateway checks identity and coarse scopes; services still check ownership and fine-grained permissions.

After validating, the gateway must tell services who called. Three options, in rising strength. Forward the original token, and each service validates it again: simple, but every service needs the same validation code and keys. Strip any incoming identity headers, then set your own, such as `X-User-Id: 42`: cheap, but safe only if services accept traffic from the gateway alone, enforced by network rules or mutual TLS. Or exchange the external token for a short-lived internal token with narrower scope: strongest, and the most moving parts.

The trap is header spoofing. If the gateway forwards a client-supplied `X-User-Id: admin` untouched, or a service is reachable directly, the caller simply claims an identity. So the gateway deletes inbound identity headers before setting its own, and services refuse non-gateway callers. Forwarding the raw external token everywhere also spreads a powerful credential to every service and log; prefer a narrow internal identity when the system justifies it.

### TLS termination

TLS termination means the encrypted connection from the client ends at the CDN or gateway, which decrypts, inspects and routes the plain HTTP request, then opens a new connection to the service. Benefits: one place for certificates, L7 routing and filtering become possible, and services are freed from per-connection crypto setup. Costs: traffic between gateway and service is plain unless you re-encrypt, and the gateway holds private keys, making it a high-value target.

The honest default: terminate at the gateway, re-encrypt to services, mutual TLS when service identity matters. Full passthrough (forwarding encrypted bytes it cannot read) keeps end-to-end encryption but loses path routing, auth checks and rate limiting at that hop. Choose it only when no intermediary may see the payload, accepting the gateway then behaves like an L4 proxy.

### Routing and versioning

Routing matches host, path, headers or method to a service: `/v1/orders` to orders-v1, `/v2/orders` to orders-v2. Gateway versioning lets old and new clients coexist while services migrate at their own pace. Weighted routing sends, say, 5% to the new version as a canary: at 50,000 requests/s that is still 2,500 requests/s, so start smaller for risky changes. The gateway owns the route table, not version logic: what `/v2` means lives in the service. Keep route config versioned, reviewed, rolled out gradually: one bad route misdirects every caller at once.

### Aggregation cost: the BFF fan-out

Assembling one screen from five services is not free. Suppose the calls take 30, 50, 80, 40 and 60 ms. Sequentially they cost `30 + 50 + 80 + 40 + 60 = 260 ms`. In parallel they cost about the slowest call, 80 ms, plus gateway overhead. Parallel is the default, with a timeout per call and a partial response when a non-critical part, such as reviews, fails: show the screen without reviews instead of failing the whole screen.

Tail latency also multiplies. If each of five services answers within budget 99% of the time, the chance at least one is slow is `1 - 0.99^5`, about 4.9%. The screen's p95 is decided by the slowest of five, not the average. This is why aggregation belongs in a BFF close to the services, not in the mobile app over a slow network, and why every fan-out call needs its own timeout and bulkhead.

### Bottleneck and single point of failure

Everything passes the gateway, so its capacity is the system's capacity. Estimate it: at 20,000 requests/s, if one gateway replica comfortably handles 5,000 requests/s under your TLS and auth load, you need 4 replicas for the traffic and at least 1 extra so losing one replica, or deploying, does not drop capacity below demand. Keep replicas stateless so any replica can take any request, autoscale on CPU and connection count, and put a load balancer in front.

Subtler failures are shared fate. One bad config push can break every route, so roll config out gradually with automatic rollback. One slow downstream can exhaust the connection pool and starve healthy routes, so use per-service pools, timeouts and circuit breakers. Auth key fetching is a hidden dependency: cache signing keys, tolerate brief fetch failures with the last known keys. Retries at client and gateway multiply load; retry in one layer only, with a budget.

### No business logic at the gateway

Cross-cutting checks belong at the gateway: authentication, rate limiting, request IDs, payload size limits, CORS, logging. Business rules do not: discounts, order state transitions, eligibility. Gateway changes deploy to every route at once, so a pricing bug becomes a total outage. Domain rules need domain data, dragging database access into the door, and every team queues behind one gateway codebase: a god service. If a check needs the data, it belongs in the owning service; the gateway passes identity and lets it decide.

## Example

:::diagram
title: Edge, gateway, BFF, services
caption: The CDN serves cached copies. The gateway checks the token and routes. The BFF assembles one screen from several services.
lane: client | cdn edge | api gateway | bff | services
:::

This program is a tiny gateway: it checks the token first, strips the client-supplied identity header, and routes by path prefix. Guess each line before reading the output.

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

The second program prices a BFF fan-out: five service calls, sequential versus parallel, one failure with a partial response, and the tail-latency math.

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

In the router, `/v1/orders/7` with token user 42 matches the `/v1/orders` prefix and forwards as user 42; the spoofed `admin` header never reaches the service. The same path under `/v2` lands on orders-v2, which is versioning by route. Without a token the request stops at 401 before routing, and `/admin` matches no prefix, so 404. One caution: prefix matching must respect path segments in real config, or `/v1/ordersXYZ` could match `/v1/orders`.

In the fan-out, sequential calls add to 260 ms, while parallel calls wait only for the slowest, offers at 80 ms, plus 5 ms overhead: 85 ms. Reviews times out and the screen renders with a fallback instead of failing. And with each service inside budget 99% of the time, about 4.9% of screens still wait on a slow call.

## Common mistakes

- Calling the CDN, gateway and BFF by one name, then putting caching, auth and screen assembly in whichever box was drawn first.
- Validating the token at the gateway and skipping authorization in services, so any logged-in user can read another user's order by changing the ID.
- Forwarding client-supplied identity headers, or leaving services directly reachable, which makes the gateway check decorative.
- Terminating TLS at the gateway and sending plain HTTP onwards without deciding that the internal network is trusted.
- Putting pricing or eligibility rules in the gateway, coupling every route's deployment to one codebase.
- Sequential fan-out in the BFF, or parallel fan-out with no per-call timeout, so one slow service sets the screen latency.
- One gateway replica, or config pushed everywhere at once, turning the door into a single point of failure.

## Summary

- **Three desks, three jobs.** CDN edge serves copies near users, the gateway checks and routes at one door, the BFF assembles one client's screen.
- **Auth splits in two.** The gateway authenticates and propagates a trustworthy identity, stripping spoofed headers; services still authorize against their own data.
- **TLS termination is a trade.** Terminate and re-encrypt for routing and checks; passthrough keeps end-to-end encryption and loses L7 control.
- **Aggregation costs tail latency.** Five calls at 30 to 80 ms cost 260 ms sequentially, about 85 ms in parallel, and about 4.9% of screens still hit a slow call.
- **The gateway is shared fate.** Stateless replicas with headroom, gradual config rollout, per-service pools and timeouts, and no business logic in the door.

Next, the rate-limiter-design chapter covers the counter behind the gateway's limit check.

## Practice

1. A BFF calls four services taking 20, 90, 45 and 70 ms. What is the sequential cost, the parallel cost before overhead, and what should happen if the 90 ms call is for recommendations and times out?

:::answer
Sequential: `20 + 90 + 45 + 70 = 225 ms`. Parallel: about the slowest call, 90 ms, plus overhead. Recommendations are non-critical, so return a partial response with an empty or cached recommendations section instead of failing the screen, and give that call its own short timeout.
:::

2. Your gateway sets `X-User-Id` from the token, but the order service also accepts direct internal calls from any pod. A teammate says the header is safe because only the gateway sets it. What is wrong, and what two fixes close it?

:::answer
Any pod, or an attacker who reaches one, can call the order service directly with a forged `X-User-Id: admin`; nothing proves the gateway set it. Close it by accepting traffic only from the gateway (network policy or mutual TLS with gateway identity), and by having the gateway strip inbound identity headers so clients cannot inject them through the front door either. A signed internal token is the stronger version.
:::

3. Traffic is 50,000 requests/s and you canary a new orders version at 2%. How many requests/s hit the new version, and why might you still start at 0.1%?

:::answer
`50,000 x 0.02 = 1,000 requests/s`. That is already a large blast radius if the new version corrupts data or crashes under load. Starting at 0.1%, about 50 requests/s, still gives real traffic signals while limiting damage, then raise the weight in steps with automatic rollback on error rate.
:::

## Interview Q&A

:::qa
CDN edge, API gateway, BFF: what is the difference?
---
Say: "The CDN edge serves cached copies close to the user. The API gateway is the checked door: TLS termination, token validation, rate limits and routing. A BFF sits behind the gateway and assembles one client's screen from several services. They are layers, not alternatives."
:::

:::qa
If the gateway validates the token, do services still check anything?
---
Say: "Yes. The gateway authenticates who the caller is and propagates that identity, stripping any client-supplied identity headers. The service still authorizes against its data, for example that this user owns this order. Skipping that is how ID-changing attacks work."
:::

:::qa
Where do you terminate TLS, and why?
---
Say: "At the gateway, then re-encrypt to services, with mutual TLS when service identity matters. Termination enables path routing, auth and rate limiting in one place. Passthrough keeps end-to-end encryption but the gateway can no longer read the request, so it loses those controls."
:::

:::qa
How do you stop the gateway becoming a bottleneck or single point of failure?
---
Say: "Stateless replicas behind a load balancer, sized with headroom: 20,000 requests a second at 5,000 per replica needs four replicas plus at least one spare. I also roll config out gradually, use per-service connection pools and timeouts, and cache auth signing keys."
:::

:::qa
What must never go in the gateway?
---
Say: "Business logic: pricing, eligibility, order rules. Gateway deploys hit every route at once, and domain rules need domain data. The gateway does cross-cutting checks, authentication, rate limits, request IDs, and passes identity to the service that owns the decision."
:::

## Problems

Official docs behind this chapter:

1. [CloudFront introduction](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
2. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
3. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
4. [TLS 1.3 (RFC 8446)](https://www.rfc-editor.org/rfc/rfc8446.html)
5. [JWT (RFC 7519)](https://www.rfc-editor.org/rfc/rfc7519.html)

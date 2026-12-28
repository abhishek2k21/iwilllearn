---
title: "Monolith and services"
slug: monolith-and-services
section: system-design
description: "Modular monolith first; microservices pay when teams and deploy cadences split. Hop math (1 vs 2), availability multiplication, distributed monolith trap, strangler fig."
tags: ["monolith","microservices","modular-monolith"]
code: java
interview:
  prompt: "One team is launching a new product and wants ten microservices on day one. In 90 seconds: what do you build first, when do you split, and what costs appear after the split?"
  junior: "Microservices scale and deploy better, so split every feature into its own service now. Keep one shared database so joins stay easy, and call services whenever data is needed."
  senior: "Start with a modular monolith: one deploy, in-memory calls, strict module boundaries and owned data. A four-service chain adds 4 hops x 4 ms = 16 ms before work, and five 99.9% services multiply to about 99.50%, roughly 43.7 hours down a year. Split by strangler fig only when team, deploy cadence or scaling pressure is real; guard partial failure with timeouts, idempotent retries and circuit breakers."
---

## Why it matters

One shop with every counter under one roof: the customer walks in once, and the shopkeeper shouts across the room for free. Separate shops in a bazaar: each opens at its own time and hires its own staff, but the customer now walks between shops, and if one shop is shut, the errand fails. Splitting a program into services is exactly this trade.

Without this frame, teams split on day one because "microservices" sounds modern, and pay network and operations costs for nothing. With it, you start simple and split when a real force, usually team size or deploy cadence, demands it. Where you'll see this in a real job: the architecture discussion in every growing product team.

## Definition

A monolith is one program, deployed as one unit. A service (in microservices style) is a separate program with its own deployment, reached over the network. A modular monolith is one deployable program whose inside is split into modules with clear boundaries: each module owns its data and talks to others through defined interfaces, not by reaching into their tables.

Tiny example: fee and card modules in one program: the gateway reaches the program in 1 network hop, and fee calls card in memory, 0 network hops. Split into two services, the path is gateway to fee to card: 2 hops. At an assumed 4 ms per hop, that is 4 ms vs 8 ms. The hop count is the fact; the 4 ms is a lesson assumption you can replace.

### Three shapes, one table

| Row | Monolith (unstructured) | Modular monolith | Microservices |
| --- | --- | --- | --- |
| What it is | One program, code freely mixed | One program, strict module boundaries | Many programs, each deployed alone |
| Deploy | All together | All together | Each service on its own schedule |
| Calls between parts | In memory, 0 hops | In memory, 0 hops, through interfaces | Network calls, each hop costs latency and can fail |
| Data | One database, anyone queries anything | One database, but each module owns its tables | Each service owns its data; no shared tables |
| Failure | One bug can crash everything | Same shared fate, but boundaries limit damage | A service can fail alone, but callers still feel it |
| When it fits | A prototype you will throw away | One team, one product, growing code | Many teams, independent deploy and scaling needs |
| Common pitfall | Becomes a big ball of mud | Boundaries ignored until it is unstructured again | Distributed monolith: split code, coupled deploys |

Which one should you pick? Start with a modular monolith. It keeps 1-hop simplicity and one deploy, while its boundaries keep a future split possible. Move to services when the forces below are real, not imagined.

### When microservices actually pay

Independent deploy cadence. Many teams shipping into one program queue behind each other's releases and merge conflicts. Separate services let each team ship on its own schedule. This is an organizational benefit first, a technical one second.

Independent scaling. One module (say, image processing) needs 20 machines while the rest needs 2. As a service, only that part scales; in a monolith you replicate everything.

Fault and change isolation. A risky module can crash or be rewritten without taking the whole product down, and a module with special needs (a different language, stricter compliance) can live apart.

Team-size honesty: these benefits need teams to match. One small team running ten services spends its week on pipelines, dashboards, and cross-service debugging instead of features. As a rough guide, not a law: while one team owns the whole product, a modular monolith usually wins; services start paying when several teams must ship independently and the organization can run the platform they need.

### The distributed monolith trap

The worst shape is split code with coupled behavior: services that must deploy together, share one database and query each other's tables, and call each other synchronously in long chains. You pay every cost of distribution (network hops, partial failure, operations) and get none of the independence. Signs: a release needs five services deployed in order; one team's schema change breaks another service; a single request fans out to six synchronous calls. The fix is not more services; it is restoring boundaries, or honestly merging back into a modular monolith.

Availability multiplication shows why chains hurt: if a request needs 5 services in a row and each is up 99.9% of the time, the chain is up about 0.999^5 = 99.50% of the time, roughly 43.7 hours of downtime a year instead of 8.8 for one. Every synchronous hop multiplies failure chances, even when each service looks reliable alone.

### Strangler fig: how to split safely

Do not rewrite everything at once. The strangler fig pattern grows the new system around the old one, piece by piece:

1. Find a seam: a module with a clear boundary in the monolith, ideally one under real pressure (deploy conflicts, scaling).
2. Put a routing layer in front (gateway or facade) so traffic for that piece can be sent to either place.
3. Extract that one module into a service, with its own data; keep behavior identical.
4. Route a small slice of traffic to it, compare results, then shift fully and delete the old code path.
5. Repeat for the next module only when pressure justifies it.

Each step is reversible until the old path is deleted, and the product keeps shipping throughout. A big-bang rewrite has none of these properties.

### Failure modes and their mitigations

Partial failure. In a monolith a call either returns or the process dies; across services, a call can time out after the other side already did the work. Mitigation: timeouts on every call, retries only where repeating is safe (idempotency, a later chapter), and circuit breakers so a sick service fails fast.

Data consistency across services. One database transaction cannot span two services' databases, so an update can half-complete. Mitigation: design each service to own its data and accept eventual consistency with compensating actions (you will learn this in the two-phase-and-saga chapter); do not pretend the transaction still exists.

Chatty calls. Replacing one in-memory loop with fifty network calls makes latency explode. Mitigation: coarse-grained APIs that return what the caller needs in one call, and batching.

Operations overhead. Each service needs its own pipeline, logs, metrics, alerts, and on-call knowledge. Mitigation: count this cost before splitting; shared platform tooling, and fewer, bigger services.

Shared database coupling. Services reading each other's tables cannot change schemas independently. Mitigation: each service owns its data and exposes it through its API; nobody else queries its tables.

## Example

:::diagram
title: One roof, then two shops
caption: In one program the gateway reaches fee and card in 1 hop. After the split, fee calls card over the network: 2 hops, and each hop can fail on its own.
lane: gateway | monolith (fee + card)
lane: gateway | fee service | card service
:::

### Estimation: hops and availability

Hop math: monolith path 1 hop x 4 ms = 4 ms of network time; split path 2 hops x 4 ms = 8 ms; a chain of 4 services is 4 hops, 16 ms, before any real work. In-memory calls are not free in CPU terms, but they add 0 network hops and cannot time out.

Availability math: one service at 99.9% is down about 8.8 hours a year. A synchronous chain multiplies: two services give 0.999 x 0.999 = 99.80%, about 17.5 hours; five give about 99.50%, about 43.7 hours. The chain is only as available as the product, never the average.

### Availability chain in code

Guess first: five services at 99.9% each, chained synchronously. Is the chain near 99.9%, or clearly below it?

```java AvailabilityDemo.java run
// Synchronous chains multiply availability; hops add latency.
public class AvailabilityDemo {
    public static void main(String[] args) {
        int hopMs = 4;
        System.out.println("monolith path: 1 hop -> " + hopMs + " ms");
        System.out.println("split path: 2 hops -> " + 2 * hopMs + " ms");
        double each = 0.999;
        for (int n = 1; n <= 5; n++) {
            double chain = Math.pow(each, n);
            double downHours = (1 - chain) * 8760;
            System.out.printf("chain of %d at 99.9%% -> %.2f%% up, %.1f h down/year%n",
                    n, chain * 100, downHours);
        }
    }
}
```

**Expected output**

```output
monolith path: 1 hop -> 4 ms
split path: 2 hops -> 8 ms
chain of 1 at 99.9% -> 99.90% up, 8.8 h down/year
chain of 2 at 99.9% -> 99.80% up, 17.5 h down/year
chain of 3 at 99.9% -> 99.70% up, 26.3 h down/year
chain of 4 at 99.9% -> 99.60% up, 35.0 h down/year
chain of 5 at 99.9% -> 99.50% up, 43.7 h down/year
```

The second program is the strangler shift in miniature: of 100 requests, a growing slice goes to the new service while the monolith keeps the rest, so any slice can be rolled back.

```java StranglerDemo.java run
// Strangler fig: shift traffic to the new service in slices.
public class StranglerDemo {
    public static void main(String[] args) {
        for (int percent : new int[]{0, 10, 50, 100}) {
            int toNew = 0;
            for (int req = 1; req <= 100; req++) {
                if (req <= percent) {
                    toNew++;
                }
            }
            System.out.println(percent + "% rollout: " + toNew
                    + " of 100 requests to new service, " + (100 - toNew) + " to monolith");
        }
    }
}
```

**Expected output**

```output
0% rollout: 0 of 100 requests to new service, 100 to monolith
10% rollout: 10 of 100 requests to new service, 90 to monolith
50% rollout: 50 of 100 requests to new service, 50 to monolith
100% rollout: 100 of 100 requests to new service, 0 to monolith
```

## Dry run

The hop lines are plain multiplication: 1 x 4 = 4 ms, 2 x 4 = 8 ms, so the split added 1 hop and, under this assumption, 4 ms. Then the loop raises 0.999 to the chain length. For n = 2: 0.999^2 = 0.998001, which prints as 99.80% up, and downtime is (1 - 0.998001) x 8760 = about 17.5 hours. For n = 5: 0.999^5 is about 0.99501, printing 99.50% and about 43.7 hours down. Each added synchronous service costs roughly another 8.8 hours a year here, because each one adds its own 0.1% failure chance to every request. The lesson is not "never split"; it is that synchronous chains spend availability, so split where independence is worth that price, and prefer asynchronous calls where the answer is not needed immediately. In the rollout program, the threshold simply counts requests up to the percent: at 10%, requests 1 to 10 go to the new service and 90 stay; at 100%, none stay, and only then is the old path deleted.

## Common mistakes

- Splitting on day one with one team, because microservices sound modern.
- Building a distributed monolith: separate deploys on paper, but shared database and lockstep releases.
- Long synchronous chains, forgetting availability multiplies down (five 99.9% services give about 99.50%).
- Services querying each other's tables, so no schema can change independently.
- A big-bang rewrite instead of strangler fig extraction, one module at a time.
- Counting only code benefits and ignoring per-service operations: pipelines, alerts, on-call.

## Summary

- **Modular monolith first.** One deploy, 1-hop calls, strict module boundaries; it fits one team and keeps a future split possible.
- **Services pay for independence.** Separate deploy cadence for many teams, independent scaling, and fault isolation are the real gains.
- **Team size decides.** One small team with ten services drowns in operations; the split must match the organization.
- **Distributed monolith is the trap.** Coupled deploys and a shared database pay distribution costs with none of the independence.
- **Strangler fig to split.** Extract one pressured module behind a routing layer, shift traffic gradually, delete the old path, repeat only under pressure.

Next, the service-discovery chapter answers the question services create: how does one service find another when instances come and go?

## Practice

1. A request synchronously chains 4 services, each 99.95% available. What is the chain availability, roughly?

:::answer
Multiply: 0.9995^4 is about 0.99800, so about 99.80% up. Each service alone looks excellent, but the chain loses roughly 0.05% four times over. Shortening the chain or making some calls asynchronous buys availability back.
:::

2. A startup has 4 developers and one product. A teammate proposes 8 microservices "for scale." Use this chapter to respond.

:::answer
One small team gains no deploy independence, because the same 4 people ship everything. They would pay 8 pipelines, 8 dashboards, network hops, and partial-failure handling. A modular monolith keeps boundaries for a future split while shipping fast now; revisit when team count or a scaling hotspot is real.
:::

3. Your monolith's payments module must deploy daily for compliance fixes, while the rest ships monthly, and its boundary is clean. Describe the strangler fig steps for extracting it.

:::answer
Put routing in front so payment traffic can go to the monolith or the new service. Extract payments with its own data, keeping behavior identical. Send a small slice of traffic, compare results, then shift fully and delete the old module. The rest of the monolith keeps shipping monthly throughout.
:::

4. A path goes gateway, then 3 services in a synchronous chain, at an assumed 3 ms per hop. How many hops and how much network time? What changes if the last call becomes asynchronous?

:::answer
Gateway to first, first to second, second to third: 3 hops, 3 x 3 = 9 ms of network time under the assumption. Making the last call asynchronous removes it from the caller's wait and from the availability multiplication for that request, at the cost of the result arriving later and needing duplicate handling.
:::

## Interview Q&A

:::qa
Monolith or microservices for a new product?
---
Say: "I start with a modular monolith: one deploy, in-memory calls, strict module boundaries. It ships fast for one team and keeps a future split possible. I split when deploy cadence, scaling, or team count creates real pressure, not on day one."
:::

:::qa
When do microservices actually pay off?
---
Say: "When many teams must deploy independently, when one part scales very differently from the rest, or when fault isolation matters. The gain is independence. The price is network hops, partial failure, and operating many services, so the organization must be big enough to pay it."
:::

:::qa
What is a distributed monolith?
---
Say: "Services that are split in code but coupled in behavior: lockstep deploys, a shared database, long synchronous chains. It pays every cost of distribution with none of the independence. I would restore boundaries or merge back into a modular monolith."
:::

:::qa
How do you split a monolith safely?
---
Say: "Strangler fig: pick one module under real pressure, route traffic through a layer that can send it either way, extract it with its own data, shift traffic gradually, then delete the old path. No big-bang rewrite, and the product keeps shipping."
:::

:::qa
What does a synchronous chain do to availability?
---
Say: "It multiplies: five services at 99.9% each give about 99.50% for the chain, roughly 43.7 hours down a year instead of 8.8. So I keep chains short and make calls asynchronous where the answer is not needed immediately."
:::

## Problems

Read these official references on service boundaries, availability, and the building blocks services use:

1. [Strangler Fig Pattern (Azure Architecture Center)](https://docs.microsoft.com/en-gb/azure/architecture/patterns/strangler-fig)
2. [Google SRE Book: Availability Table](https://sre.google/sre-book/availability-table/)
3. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
4. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
5. [PostgreSQL High Availability and Load Balancing](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP Status Codes (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis Client-Side Caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

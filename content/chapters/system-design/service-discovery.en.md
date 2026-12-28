---
title: Service discovery
slug: service-discovery
section: system-design
description: "A reception board for services: a stable name maps to the addresses alive right now, through registries, heartbeats, health checks, and stale-cache traps."
tags: [discovery, health, registry]
code: java
interview:
  prompt: "Instances deploy and die constantly, but callers keep hitting dead addresses. In 90 seconds: how do registration, health checks and caching decide how stale routing can be?"
  junior: "Put services behind DNS with a long TTL and update records on deploy. If an instance dies, clients will notice and pick another address quickly."
  senior: "Instances register and heartbeat; with 10-second beats, eviction after 3 misses and a 15-second client refresh, worst-case stale routing is about 45 seconds, so state that window honestly. Client-side discovery avoids an extra hop but every caller caches the list, while a server-side front keeps callers simple at the cost of that hop. Keep readiness checks shallow so a shared dependency outage does not empty the list, serve the last known list if the registry is unreachable, retry a different address on connection failure, and alarm if Eureka-style self-preservation masks real deaths."
---

## Why it matters

Picture a reception board: you ask for a person by name, and it shows the room they sit in today. They move tomorrow, the board changes, you still ask by name. Services need that board, because instances start, stop, and crash, so yesterday's copied IP may point at a dead machine.

Callers ask for a stable name like `payments`; discovery returns addresses that can take a call right now. Where you'll see this in a real job: Kubernetes Services, Consul, Eureka, and load balancer target groups that fill and drain as instances come and go.

## Definition

**Service discovery** resolves a stable service name into the current set of healthy instance addresses. A **registry** stores that mapping. Instances register when they start, prove they are alive while they run, and leave the list when they stop or fail checks. Tiny example: `payments` has six registered instances, two stop heartbeating, and the next fresh lookup returns the remaining four.

Discovery is not load balancing: discovery builds the healthy list, load balancing picks one address from it. The interview question is who holds the list, and how fresh it is.

### How it works

### Register, heartbeat, expire

On start, an instance registers its address under the service name, or a platform agent does it. While running, periodic **heartbeats** renew its lease; if they stop beyond a time-to-live (TTL), the entry expires. Clean shutdown deregisters at once, ideally after draining; a crash sends nothing, so expiry or a failed health check removes it.

The timing is computable. With 10-second heartbeats and eviction after 3 missed beats, an instance dying just after a heartbeat is detected in about 30 seconds. Callers refreshing every 15 seconds can add up to 15 more, so worst-case stale routing is roughly 30 + 15 = 45 seconds in this model, usually less. Shorter heartbeats detect death faster but add registry load and can evict healthy instances during a blip or a long garbage-collection pause.

### Health checks: alive is not the same as ready

A heartbeat says the process can still send a message. A **health check** probes whether it can do useful work. Separate two questions: liveness ("restart this process?") and readiness ("send it traffic now?"). A warming-up or draining instance should fail readiness and leave the list without necessarily restarting.

Keep readiness checks shallow. If every check also probes the shared database, one database outage marks every instance unready and empties the list — a partial failure becomes total. Check the instance itself; let caller-side failure handling deal with the dependency.

### Client-side versus server-side discovery

In **client-side discovery**, the caller queries the registry, caches the list, and picks an instance itself. No extra hop and smart picking are possible, but every caller needs a discovery library, a refresh loop, and correct cache handling; two callers can hold lists of different ages for the same name.

In **server-side discovery**, the caller hits one stable front, such as a load balancer or gateway, which reads the registry and forwards. Callers stay simple, but the front is an extra hop that can fail or hold a stale list itself. The live set is the same; the difference is who holds the list.

### Registries you will meet: Eureka, Consul, etcd

**Eureka** (Netflix stack, common with Spring) is built for availability: lease renewals by heartbeat, local client caches, peer replication. Its **self-preservation** mode watches the renewal rate; if renewals fall far below what the fleet should produce, it assumes a partition rather than mass death and stops evicting. That prevents an emptied registry during a partition, at the cost of listing genuinely dead instances until renewals recover.

**Consul** pairs a catalog with agent-run health checks and exposes DNS and HTTP discovery; its servers use Raft, so writes need a quorum and a minority partition generally cannot accept registrations. **etcd** is a Raft-backed store where an instance holds a TTL lease and renews it; on expiry its key disappears and watchers learn of it. The lesson is the consistency choice: availability-first registries serve a possibly stale list during a partition; consensus-backed ones protect list correctness and may refuse writes on the minority side.

### DNS is discovery with a cache you do not control

Plain DNS maps a name to addresses simply and universally. Its weakness is TTL caching in resolvers, operating systems, and some client libraries — a few stacks cache longer than the TTL says. An answer with a 60-second TTL cached 5 seconds before an instance died can hand out that dead address for about 55 more seconds. Low TTLs shrink the window but raise query load, and plain DNS carries no health meaning; Consul-style health-aware DNS adds that on top.

### When the registry or network fails

During a partition, callers choose: use the last cached list and risk dead instances, or fail closed and refuse calls they might have served. Most systems prefer the stale list plus timeouts and retry to another address. An empty list needs the same care — it can mean a real outage or a broken health check. Callers find the registry itself through a known seed address or platform configuration; looking it up in itself would be circular.

### Trade-offs

| Row | Client-side | Server-side (front) | DNS-based |
| --- | --- | --- | --- |
| Who holds the list | Every caller caches it | The front holds it | Resolvers and clients cache answers |
| Extra hop | None | One, through the front | None after resolution |
| Caller complexity | Discovery library plus refresh loop | Call one stable address | Just resolve a name |
| Freshness control | Yours: refresh interval, watch, cache rules | The front's refresh and health handling | TTL, partly outside your control |
| Common pitfall | Stale per-caller caches disagree | Front fails or its list goes stale | Long TTL keeps dead addresses alive |

Which one should you pick? Client-side when callers are yours and latency or smart picking matters; server-side when callers are many or varied; DNS when simplicity wins and TTL-shaped staleness is acceptable, ideally with health-aware answers.

### Failure modes and their mitigations

**Stale cache after eviction.** The registry dropped a dead instance, but a caller keeps calling it. Mitigation: bounded cache age, refresh or watch updates, retry a different address on connection failure.

**Registry unreachable.** Callers must choose between stale data and no calls. Mitigation: serve the last known list with timeouts, alert on cache age, replicate across failure zones.

**Self-preservation masks real deaths.** Renewals collapsed because instances died, yet eviction pauses. Mitigation: alarm on the mode, tune its threshold, disable it when the partition theory is wrong.

**Deep health check cascade.** A shared dependency outage empties the list. Mitigation: shallow readiness checks; separate liveness from readiness.

**Flapping instances.** Alternating pass and fail churns every list. Mitigation: require consecutive failures to evict and consecutive successes to rejoin.

**DNS TTL staleness.** Dead addresses survive in resolver caches. Mitigation: modest TTLs, health-aware DNS, retry another address instead of trusting one answer.

## Example

### Estimation: detection plus refresh is your stale window

Registry path: about 45 seconds worst case, as computed above. DNS: a 60-second TTL cached 5 seconds before death leaves about 55 seconds of stale answers, before counting resolvers that cache beyond the TTL. The registry is faster here only because its numbers are smaller; a 10-second DNS TTL flips the comparison, at the price of more queries.

The first program models heartbeat expiry. Six instances last heartbeated at different times; at time 60 with a 30-second TTL, guess how many are still live before reading the output.

```java RegistryHeartbeatDemo.java run
// An instance stays listed while its last heartbeat is within the TTL.
public class RegistryHeartbeatDemo {
    public static void main(String[] args) {
        String[] names = {"pay-1", "pay-2", "pay-3", "pay-4", "pay-5", "pay-6"};
        int[] lastBeat = {50, 50, 20, 50, 0, 50};
        int now = 60;
        int ttlSeconds = 30;
        int live = 0;
        StringBuilder lookup = new StringBuilder();
        for (int i = 0; i < names.length; i++) {
            int age = now - lastBeat[i];
            boolean alive = age <= ttlSeconds;
            System.out.println(names[i] + ": heartbeat age=" + age
                + "s, listed=" + alive);
            if (alive) {
                live++;
                if (lookup.length() > 0) {
                    lookup.append(", ");
                }
                lookup.append(names[i]);
            }
        }
        System.out.println("live=" + live + " of " + names.length);
        System.out.println("lookup payments -> [" + lookup + "]");
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
pay-1: heartbeat age=10s, listed=true
pay-2: heartbeat age=10s, listed=true
pay-3: heartbeat age=40s, listed=false
pay-4: heartbeat age=10s, listed=true
pay-5: heartbeat age=60s, listed=false
pay-6: heartbeat age=10s, listed=true
live=4 of 6
lookup payments -> [pay-1, pay-2, pay-4, pay-6]
```

The second program computes the stale-window comparison from the estimation. Guess which path leaves the longer stale window before reading.

```java StaleWindowDemo.java run
// Worst-case stale routing: detection time plus cache time.
public class StaleWindowDemo {
    public static void main(String[] args) {
        int heartbeatSeconds = 10;
        int missedBeatsToEvict = 3;
        int clientRefreshSeconds = 15;
        int detection = heartbeatSeconds * missedBeatsToEvict;
        int registryWorst = detection + clientRefreshSeconds;

        int dnsTtlSeconds = 60;
        int cachedAgeAtDeath = 5;
        int dnsStale = dnsTtlSeconds - cachedAgeAtDeath;

        System.out.println("registry detection=" + detection + "s");
        System.out.println("registry worst stale window=" + registryWorst + "s");
        System.out.println("dns stale window=" + dnsStale + "s");
        System.out.println("dns window longer by=" + (dnsStale - registryWorst) + "s");
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
registry detection=30s
registry worst stale window=45s
dns stale window=55s
dns window longer by=10s
```


## Dry run

First program: ages at time 60 are 10, 10, 40, 10, 60, 10 seconds. Against a 30-second TTL, pay-3 and pay-5 expire, so 4 of 6 stay listed. Note the boundary: age exactly equal to the TTL still counts as listed, because the test is `age <= ttlSeconds`.

Second program: detection 10 × 3 = 30 seconds plus 15 seconds of refresh gives 45; DNS leaves 60 − 5 = 55, ten seconds longer in this model. Both are worst cases under stated assumptions, not fleet guarantees.

## Common mistakes

- Hardcoding an instance IP address because it worked in testing, then breaking on the first redeploy.
- Treating a long DNS TTL as a health check; TTL expiry is about time, not about whether the instance answers.
- Making readiness checks probe shared dependencies, so one outage empties the whole list.
- Caching the registry list with no maximum age, so eviction never reaches that caller.
- Assuming self-preservation means instances are healthy; it means renewals look wrong and eviction is paused.
- Failing closed on an empty or unreachable registry when a stale list plus timeouts would serve most calls.

## Summary

- **Name to live addresses.** Discovery resolves a stable name to the instances healthy right now; load balancing then picks one.
- **Heartbeat plus TTL sets detection time.** Eviction after 3 missed 10-second beats detects death in about 30 seconds, and client refresh adds its own delay.
- **Client-side versus server-side is about who holds the list.** No extra hop and smart picking, versus simple callers and one front to run well.
- **Registries choose a partition behaviour.** Eureka-style availability with self-preservation, or Raft-backed correctness in Consul and etcd.
- **Staleness is the price, so bound it.** Cache age limits, modest DNS TTLs, shallow readiness checks, and retry to another address.

Next, the CAP chapter explains why that partition choice — stale list or refused writes — cannot be dodged, only chosen.

## Practice

1. Heartbeats arrive every 5 seconds, eviction needs 4 missed beats, and clients refresh every 10 seconds. What is the worst-case stale window in this model, and which term would you shrink first if registry load is already high?

:::answer
Detection is 5 × 4 = 20 seconds, plus up to 10 seconds of client refresh, so about 30 seconds worst case. With registry load already high, shrink the client refresh term first, or use watch/push updates, because shortening heartbeats adds load on every instance.
:::

2. A fleet of 100 instances should each renew twice a minute, and self-preservation triggers below 85% of expected renewals. Only 150 renewals arrive in a minute. Is self-preservation on, and what are the two possible explanations?

:::answer
Expected renewals: 100 × 2 = 200 per minute; 85% is 170. Actual 150 is below that, so self-preservation is on and eviction pauses. Either a partition blocks renewals, or many instances really died — renewals alone cannot tell which.
:::

3. A DNS answer has a TTL of 120 seconds and was cached 90 seconds before the instance died. How much longer can that cached answer send callers to the dead address, and name one mitigation that does not involve changing the TTL.

:::answer
About 120 − 90 = 30 more seconds, assuming caches honour the TTL. Mitigations include retrying a different address on connection failure, health-aware DNS answers, or moving callers to registry-based discovery with a bounded cache age.
:::

4. During a partition, one caller keeps using a 10-minute-old cached list and another refuses all calls because it cannot reach the registry. Which behaviour is usually safer for a read-heavy internal service, and what guardrail must accompany it?

:::answer
Using the stale list is usually safer, because most listed instances are probably still alive. It must come with per-call timeouts, retry to a different address, and an alert on cache age, so stale does not silently become permanent.
:::

## Interview Q&A

:::qa
What is the difference between client-side and server-side service discovery?
---
Say: "In client-side discovery the caller queries the registry, caches the healthy list, and picks an instance itself — no extra hop, but every caller needs the library and fresh-cache handling. In server-side discovery the caller hits one stable front, like a load balancer, which reads the registry and forwards. The live set is the same; the difference is who holds the list and who suffers when it is stale."
:::

:::qa
How fast does a dead instance leave the list?
---
Say: "Compute it from heartbeat, TTL, and refresh: 10-second beats, eviction after 3 misses, 15-second refresh gives about 30 seconds to detect and 45 seconds worst-case stale routing. Faster detection costs registry load and risks evicting healthy instances in blips."
:::

:::qa
What is Eureka self-preservation and why does it exist?
---
Say: "Eureka watches the heartbeat renewal rate. If renewals fall far below what the registered fleet should send, it assumes a network partition rather than mass death and stops evicting. That keeps the registry usable during a partition, but it can also keep genuinely dead instances listed, so the mode itself should alarm and be tunable."
:::

:::qa
Why is plain DNS not enough for service discovery?
---
Say: "DNS answers are cached by resolvers and clients for the TTL, sometimes longer, and plain DNS has no health or readiness meaning. A 60-second TTL cached just before an instance dies can hand out the dead address for nearly a minute. Low TTLs help but add query load, which is why systems add health-aware DNS or a real registry."
:::

:::qa
What should callers do when the registry is unreachable?
---
Say: "Usually serve from the last cached list with timeouts and retry to another address, alerting on cache age. Failing closed turns a registry problem into a full outage. The exception is when calling a stale instance is worse than not calling — a deliberate choice."
:::

## Problems

Official docs behind this course:

1. [Consul service discovery](https://developer.hashicorp.com/consul/docs/concepts/service-discovery)
2. [etcd leases](https://etcd.io/docs/latest/learning/api/#lease-api)
3. [Kubernetes Services](https://kubernetes.io/docs/concepts/services-networking/service/)
4. [Eureka wiki: self-preservation](https://github.com/Netflix/eureka/wiki/Server-Self-Preservation-Mode)
5. [DNS TTL (Cloudflare)](https://www.cloudflare.com/learning/dns/dns-records/dns-ttl/)
6. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
7. [ALB target group health checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html)
8. [Route 53 latency routing](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-latency.html)
9. [DNS (RFC 1035)](https://www.rfc-editor.org/rfc/rfc1035.html)
10. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

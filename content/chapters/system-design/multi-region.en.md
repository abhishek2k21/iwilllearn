---
title: "Multi-region and active-active"
slug: multi-region
section: system-design
description: "Active-passive versus active-active, write conflicts, RPO and RTO math, DNS failover limits, split-brain, data residency, and the honest cost of a second region."
tags: ["multi-region", "active-active", "rpo", "rto"]
code: java
interview:
  prompt: "Far users wait 150 ms and leadership wants active-active with zero data loss. In 90 seconds: which topology do you pick, and what RPO and RTO can you honestly promise?"
  junior: "Put active servers in both regions and replicate everything. Use last-write-wins for conflicts and DNS failover, so users move instantly and no write is ever lost."
  senior: "Choose active-passive unless local writes everywhere justify conflict handling. Local ack can be 20 ms, but synchronous cross-region confirmation waits about an 80 ms round trip; async instead risks 2 seconds of lag, which at 10,000 writes/s is up to 20,000 writes. Promise RTO from its parts, about 110 seconds for detection, promotion and 60-second DNS TTL, and fence the old primary with quorum or leases so failover cannot split-brain."
---

## Why it matters

One shop in one city is simple, until the city floods or a customer flies across the world and every purchase takes a long trip. Two shops, one near each customer, fix distance and disaster, but now both shops can sell the last item at the same moment.

Multi-region buys lower latency and survival of a region failure, paid for with replication lag, write conflicts, and roughly double the bill. The interviewer wants which writes can conflict, how much data a failure can lose, and how long recovery takes. Where you'll see this in a real job: global products, disaster-recovery plans, and data-residency reviews.

## Definition

A region is an independent cluster in one geographic area, with its own power and network, far enough from other regions that one disaster should not take both. Multi-region means running in two or more regions and replicating data between them.

Active-passive: one primary region accepts writes; the standby receives a replicated copy and waits, and failover promotes it if the primary dies. Active-active: every region accepts writes locally and replicates to the others. Geo-routing sends each user to a region, usually by measured latency and health.

Two recovery numbers define the promise. RPO (recovery point objective) is how much data you may lose, in time: RPO 2 seconds means writes from the last 2 seconds before failure may be gone. RTO (recovery time objective) is how long until service returns. RPO is about data, RTO about time; confusing them is a classic interview slip.

### Requirements first

Functional: users read and write from the nearest healthy region; if a region fails, traffic moves and service continues; a user sees their own write immediately, at least in their session (read-your-own-writes). Non-functional, for this chapter: one user's region latencies are 20, 80, and 150 ms round-trip; total writes are 10,000 per second; replication is asynchronous, lag around 80 ms typically and up to about 2 seconds at the tail; data pinned by law or contract to a geography stays there.

### Estimation, with the math shown

Latency: active-active lets the user write to the 20 ms region instead of a far primary at 150 ms. But if a write must be confirmed by a second region before replying (synchronous replication), the reply waits at least the inter-region round trip, around 80 ms here, and the local win mostly disappears. Fast local acknowledgement and zero data loss pull opposite ways.

RPO in writes: at 10,000 writes per second, 2 seconds of lag means up to 20,000 writes exist only in the failed region. "RPO 2 seconds" and "up to about 20,000 writes at risk" are one statement in two units; say both.

RTO in parts: detection 30 seconds (three failed health checks, 10 seconds apart), promotion 20 seconds, DNS answers cached up to their 60-second TTL. Total about 110 seconds before most clients reach the new region; some resolvers and connection pools hold longer. An RTO below the sum of its parts is fiction.

Conflict window: a hot key updated 10 times per second, with an 80 ms replication window, expects 10 × 0.08 = 0.8 competing writes per window, so conflicts are routine. A key updated daily almost never conflicts. Conflict risk is a property of the key, not only the architecture.

Cost: 10,000 writes per second at 1 KB payload each is 10 MB per second, about 864 GB per day one way. A 5 TB dataset in two regions is 10 TB before backups; the replicated tier roughly doubles.

Availability honesty: two independent 99.9% regions suggest 99.9999% combined only if failures are independent and failover perfect; a bad deploy pushed to both breaks that.

### Active-active write conflicts

When both regions write the same key before replication arrives, neither saw the other: a write conflict, and something must decide the final value. Last-write-wins (LWW) keeps the later timestamp and discards the other write. It silently loses updates, and clock skew means the "later" timestamp may belong to the earlier real write. Hybrid logical clocks reduce ordering mistakes but still pick one winner.

Better answers depend on data. Counters, sets, and carts can merge: quantity 1, one region adds 2, the other adds 3, merged answer 6, which no timestamp rule produces. CRDTs are data types designed so such merges converge. A username claimed in two regions, or a balance spent twice, cannot merge; pin each tenant or account to a home region that owns its writes, other regions serving reads. Showing both versions to the user fits documents, not payments.

Read-your-own-writes: after writing in A, a read in B may see the old value. Pin the session to A briefly, or carry a version token B must reach before answering.

### Failover, DNS TTL, and split-brain

Failover is a chain: detect, decide, promote, redirect. DNS is the usual redirect, and TTL is the trap. With a 300-second TTL, clients may cache the dead region's address for 5 minutes, and lowering TTL during the incident does not help copies already cached. Set a low TTL, 30 to 60 seconds, before any incident, accept extra DNS load, and remember some resolvers ignore TTLs or pin connections, so DNS alone rarely achieves a tiny RTO.

Split-brain: a network partition makes each region believe the other is dead, both promote themselves, and both accept writes as primary. When the partition heals, two divergent histories must merge: the conflict problem at full scale. Defences: a quorum witness in a third location, so only the majority side promotes; leases, so a primary that cannot renew steps down; fencing, actively preventing the old primary from writing, for example storage tokens with increasing epoch numbers that replicas reject when stale. Promotion without fencing is how two primaries happen.

### Data residency and GDPR

Some data may not move freely. GDPR restricts transfers of personal data outside the EEA unless a lawful transfer mechanism applies, and contracts or sector rules may require a named geography even where GDPR would allow transfer. Do not claim "GDPR means EU data must stay in the EU" as an absolute; residency is a legal and contractual constraint checked per data type and customer.

Pin tenants to a home region: data, backups, logs, and analytics stay in the allowed geography, even if another region is nearer. Global replication can violate pinning through backups and log shipping, and deletions must propagate everywhere.

### Trade-offs in one table

| Row | Single region | Active-passive | Active-active |
| --- | --- | --- | --- |
| Write latency | Far users pay up to 150 ms here | Far users pay the primary's distance, up to 150 ms | Nearest region, 20 ms here, if ack is local |
| Region failure | Outage until recovery | Failover pause; RTO about 110 s here | Survivors keep serving; capacity drops |
| Data loss | Whatever backups allow | Async lag: RPO about 2 s, up to about 20,000 writes | Same lag risk, plus conflicts |
| Write conflicts | None | None if the primary is fenced correctly | Real; need merge rules or home-region pinning |
| Cost | Baseline | Standby compute and storage | Roughly double the replicated tier, plus about 864 GB/day here |

Which one should you pick? Single region until latency or recovery forces otherwise; active-passive when one writer and simpler correctness matter; active-active only when local writes everywhere are worth conflict handling and the doubled bill.

### Failure modes and mitigations

Region loss loses the async lag window: state the RPO; synchronous replication only for data that cannot be lost. Partition causes split-brain: quorum, leases, fencing. Rehearse failover and standby capacity; a standby sized for 20% cannot absorb 100%. Stagger deploys region by region. Alert on replication lag; never quote RPO from average lag when failure samples the tail.

## Example

One user's latencies are 20, 80, and 150 ms, so geo-routing picks the 20 ms region. They update their cart there; the write is acknowledged locally and replicates asynchronously. At nearly the same moment their phone, routed elsewhere, updates the same cart. Neither write saw the other, so replication must merge or choose. A mergeable counter keeps both additions; a payment would have a home-region authority preventing the second writer.

The first program is geo-routing with health and residency. Guess each pick first.

```java GeoRouterDemo.java run
// Geo-routing: nearest healthy region, unless residency pins the tenant.
public class GeoRouterDemo {
    static int pick(int[] rttMs, boolean[] healthy, int pinnedRegion) {
        if (pinnedRegion >= 0) {
            return pinnedRegion; // residency beats latency
        }
        int best = -1;
        for (int i = 0; i < rttMs.length; i++) {
            if (healthy[i] && (best < 0 || rttMs[i] < rttMs[best])) {
                best = i;
            }
        }
        return best;
    }

    public static void main(String[] args) {
        int[] rtt = {20, 80, 150};
        boolean[] allHealthy = {true, true, true};
        boolean[] nearestDown = {false, true, true};
        System.out.println("nearest healthy: region " + pick(rtt, allHealthy, -1));
        System.out.println("nearest down:    region " + pick(rtt, nearestDown, -1));
        System.out.println("pinned tenant:   region " + pick(rtt, allHealthy, 1));
    }
}
```

**Expected output**

```output
nearest healthy: region 0
nearest down:    region 1
pinned tenant:   region 1
```

The second program shows last-write-wins losing data where a mergeable counter does not. Quantity starts at 1; region A adds 2, region B adds 3, concurrently, and B's timestamp is later. Guess both final values.

```java ConflictMergeDemo.java run
// Same concurrent writes: last-write-wins drops one, merge keeps both.
public class ConflictMergeDemo {
    public static void main(String[] args) {
        int base = 1;
        int regionAValue = base + 2; // A adds 2 -> 3, timestamp 100
        int regionBValue = base + 3; // B adds 3 -> 4, timestamp 101
        int timestampA = 100;
        int timestampB = 101;

        int lww = timestampB > timestampA ? regionBValue : regionAValue;
        int merged = base + (regionAValue - base) + (regionBValue - base);

        System.out.println("region A wrote " + regionAValue + " at t=" + timestampA);
        System.out.println("region B wrote " + regionBValue + " at t=" + timestampB);
        System.out.println("last-write-wins keeps: " + lww);
        System.out.println("merged counter keeps:  " + merged);
    }
}
```

**Expected output**

```output
region A wrote 3 at t=100
region B wrote 4 at t=101
last-write-wins keeps: 4
merged counter keeps:  6
```

## Dry run

Latencies 20, 80, 150 ms, all healthy: the scan keeps region 0, since neither 80 nor 150 is smaller than 20. Region 0 unhealthy: it is skipped despite being nearest, and region 1 at 80 ms beats region 2 at 150 ms. Pinned to region 1: the pin returns immediately and latency is never compared, so the user pays 80 ms instead of 20 ms because the data may not live in region 0.

Both regions start from quantity 1. A adds 2, writes 3 at time 100; B, not yet seeing A, adds 3, writes 4 at time 101. Last-write-wins keeps B's 4 and A's addition silently disappears; the true total is 1 + 2 + 3 = 6. The merged counter adds both deltas to the base and keeps 6. Addition merges; a claimed username or spent balance needs a single authority instead.

## Common mistakes

- Promising zero data loss with async replication; the lag window is the RPO, here up to about 2 seconds and 20,000 writes.
- Quoting RTO below detection plus promotion plus DNS TTL, or lowering TTL mid-incident and expecting cached answers to change.
- Wall-clock last-write-wins everywhere, silently dropping concurrent updates, worse with clock skew.
- Promoting a standby without fencing the old primary, creating split-brain.
- Replicating everything globally and breaking residency pinning via backups, logs, or analytics.
- Deploying to all regions at once, so one bad release defeats the geography you paid for.

## Summary

- **Latency versus loss.** Local active-active writes ack in about 20 ms here, but async replication can drop the lag window; synchronous confirmation costs the roughly 80 ms inter-region trip.
- **RPO is data, RTO is time.** RPO 2 seconds at 10,000 writes per second is up to about 20,000 writes at risk; RTO here is 30 + 20 + 60 = 110 seconds including DNS TTL.
- **Conflicts need a rule per data type.** Mergeable counters keep 6 where last-write-wins keeps 4; usernames and balances need a home-region authority.
- **Failover must be fenced and rehearsed.** Quorum, leases, and fencing tokens prevent split-brain; an untested, undersized standby is not a recovery plan.
- **Residency and cost are constraints.** Pinning can override nearest-region routing, and the replicated tier roughly doubles, including about 864 GB per day of replication here.

Next, the retries-and-backoff chapter looks at the smaller-scale version: what one client should do when a call fails.

## Practice

1. A system takes 25,000 writes per second; replication lag at failure is 4 seconds. RPO, and roughly how many writes at risk?

:::answer
RPO is 4 seconds of data. About 25,000 × 4 = 100,000 writes may exist only in the failed region.
:::

2. Detection 45 seconds, promotion 30, DNS TTL 120. What RTO do you quote, and what must change before an incident?

:::answer
About 45 + 30 + 120 = 195 seconds for most clients, some longer. Lower DNS TTL in advance, since lowering it during the incident does not change cached answers, and rehearse detection and promotion.
:::

3. A key is updated 50 times per second globally; lag is 100 ms. How many competing writes per replication window, and what design fits?

:::answer
50 × 0.1 = 5 competing writes per window, so conflicts are constant. Use a mergeable type if the data allows, or pin the key to a home region with a single writer; last-write-wins drops most updates.
:::

4. An EU tenant is pinned to an 80 ms region; a nearer region answers in 20 ms. A teammate proposes replicating there, including nightly backups. What do you check first?

:::answer
Whether law, contract, or sector rules allow that data, including backups and logs, to leave the pinned geography, and under what transfer mechanism. If pinning applies, the tenant stays at 80 ms; latency does not override it.
:::

## Interview Q&A

:::qa
Active-passive or active-active: how do you choose?
---
Say: "Active-passive keeps one writer, so no conflicts, but far users pay the primary's distance and failover pauses writes. Active-active gives local writes, about 20 ms here instead of 150 ms, but shared keys need a conflict rule. I choose by latency need and whether data can merge."
:::

:::qa
What do RPO and RTO mean, with numbers?
---
Say: "RPO is data loss in time: 2 seconds of lag at 10,000 writes per second puts up to about 20,000 writes at risk. RTO is recovery time: detection 30 plus promotion 20 plus DNS TTL 60 is about 110 seconds. RPO is data, RTO is time."
:::

:::qa
How do you resolve active-active write conflicts?
---
Say: "By data type. Counters and carts merge both deltas, keeping 6 where last-write-wins keeps 4. Usernames and balances cannot merge, so I pin them to a home region. Plain timestamp last-write-wins silently drops updates and suffers clock skew."
:::

:::qa
Why does DNS limit failover speed?
---
Say: "Clients cache answers for the TTL, so at 60 seconds they may call the dead region for up to a minute, and some resolvers hold longer. Lowering TTL during the incident does not fix cached copies, so I set it low in advance and count it in RTO."
:::

:::qa
What is split-brain and how do you prevent it?
---
Say: "A partition makes both regions think the other is dead, so both write as primary and histories diverge. A quorum witness lets only the majority side promote, leases make an isolated primary step down, and fencing tokens reject a stale primary's writes."
:::

:::qa
How do data residency and cost change the design?
---
Say: "Pinned tenants stay in their home region, including backups and logs, even at 80 ms instead of 20 ms, and GDPR transfer rules are checked per data type, not assumed. The replicated tier roughly doubles in cost, plus replication traffic, about 864 GB a day in my example."
:::

## Problems

Official references:

1. [Amazon DynamoDB Global Tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)
2. [Amazon Route 53 latency-based routing](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-latency.html)
3. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
4. [PostgreSQL warm standby and replication](https://www.postgresql.org/docs/current/warm-standby.html)
5. [Redis Active-Active geo-distribution](https://redis.io/docs/latest/operate/rs/databases/active-active/)
6. [HTTP caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)

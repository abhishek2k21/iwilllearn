---
title: "Scalability"
slug: scalability
section: system-design
description: "Vertical vs horizontal scaling, stateless nodes, the database bottleneck, and Amdahl's law: 7 nodes of 400 req/s cover 2,500 req/s, 8 with N+1."
tags: ["scalability","vertical","horizontal","stateless"]
code: java
interview:
  prompt: "Peak is 2,500 requests/s and one node serves 400 requests/s. In 90 seconds: how many nodes do you run, what must change in the app, and what caps you next?"
  junior: "Six nodes give about 2,400 and sticky sessions keep users on their node. Add more app nodes whenever traffic grows and capacity will scale linearly."
  senior: "Make nodes stateless by externalising sessions and files, then size with ceiling division: 2,500 / 400 needs 7 nodes for 2,800 requests/s, and N+1 means running 8 so one death still leaves 2,800 instead of 2,400. Capacity is the minimum across tiers, so a saturated shared database caps idle app nodes; cache, pool, replicate reads or shard only after measuring. Speedup is not linear either: with 10% serial work Amdahl caps it near 10x, and 100 workers give about 9.17x."
---

## Why it matters

One big counter, or many small counters? A shop with one counter can buy a bigger counter, but the queue still waits for one person. Opening more counters helps only if any customer can go to any counter, which means the customer's file cannot sit on one counter; it must live in a shared cupboard behind them. Scaling a server is the same choice, with the same condition.

Without this idea, you keep buying a bigger machine until hardware, price, or one crash stops you. With it, you add machines and keep serving when one dies. The interviewer wants the numbers and the condition: how many machines, and what must be true for adding machines to help. Where you'll see this in a real job: every service that outgrows its first server.

## Definition

Scalability is a system's ability to handle growing load by adding resources, without latency or availability collapsing.

Vertical scaling (scale-up) makes one machine bigger: more CPU, more RAM, faster disk. Horizontal scaling (scale-out) adds more machines of the same size, and a load balancer spreads requests across them. A node is stateless when it keeps no user data in its own memory between requests, so any node can serve any request; shared state lives in a database or cache behind them.

Tiny example: peak load is 2,500 requests per second and one node handles 400. You need ceil(2500 / 400) = 7 nodes, because 6 nodes give only 2,400.

### Vertical vs horizontal, one table

| Row | Vertical (scale-up) | Horizontal (scale-out) |
| --- | --- | --- |
| How it works | One machine gets more CPU, RAM, disk. | More identical machines behind a load balancer. |
| Ceiling | The biggest machine that exists; then you are stuck. | No fixed ceiling in theory, but coordination and the shared database become the limit. |
| Failure | That one machine dies, everything is down. | One node dies, the rest keep serving at reduced capacity. |
| Cost shape | Price often grows faster than size; the top sizes cost a lot per unit. | Many small machines, pay per machine; plus load balancer and network cost. |
| Complexity | Almost none: one program, one machine. | Real: stateless design, health checks, deploys across a fleet. |
| When to use | Load fits one machine, or the workload is hard to split, like one primary database. | Load outgrows one machine, or you need to survive a node failure. |

Which one should you pick? Start vertical while one machine honestly fits, because it is simpler. Go horizontal when you hit the ceiling or cannot afford one machine being a single point of failure.

### Statelessness is the price of horizontal

Horizontal scaling works only if requests are interchangeable. If login sessions live in node A's memory, a request routed to node B looks logged out. The fix is to move state out: sessions in a shared cache or database, or inside a signed token the client carries. Then the load balancer can send any request to any healthy node, and a node can die or be replaced without losing user data.

Sticky sessions (always routing one user to the same node) look like a fix but are not: load becomes uneven, and when that node dies, its users still lose their sessions. Treat stickiness as a temporary patch, not a design.

### The database becomes the next bottleneck

Scaling the app tier moves the pressure; it does not remove it. If each request runs one database query, 10 app nodes at 400 req/s can offer 4,000 queries per second, but a database that caps at 3,000 qps still caps the whole system at 3,000. The real capacity is the minimum of the tiers, not the sum of the app nodes.

Connection count is the same trap in another form: 20 nodes with a pool of 50 connections each try to open 1,000 connections, which can exceed what the database accepts. Fixes, in rough order: cache hot reads, pool connections sensibly, add read replicas for read-heavy load, and only then shard (you will learn these in the caching, databases-replication, and sharding chapters).

### Amdahl's law and coordination overhead

Adding nodes never gives perfectly linear speedup, because part of the work does not parallelize: a database lock, a single primary writer, a serial step in the request. Amdahl's law says if a fraction s of the work is serial, speedup with N workers is 1 / (s + (1 - s) / N), and even infinite workers cap at 1 / s. With 10% serial work, 10 workers give about 5.26x, 100 workers about 9.17x, and the ceiling is 10x. The last nodes buy very little.

Coordination also costs: the load balancer hop, health checks, retries, and every node talking to the same database. Past some point, each new node adds overhead and contention faster than capacity, and total throughput can flatten or even fall. So "just add nodes" is true only while the shared parts keep up; say that honestly in an interview.

### Failure modes and their mitigations

A node dies at peak. With exactly 7 nodes for 2,500 req/s, losing one drops capacity to 2,400, so 100 req/s queue or fail. Mitigation: run N+1, meaning 8 nodes, so one failure still leaves 2,800; the load balancer's health checks stop traffic to the dead node within seconds.

State pinned to a node. Sessions or uploaded files in local memory or disk break when routing changes or the node is replaced. Mitigation: externalize state to a database, cache, or object storage; keep local disk for disposable data only.

The shared database saturates. App nodes idle while queries queue at the database. Mitigation: measure which tier is the minimum first, then cache, pool, replicate reads, or shard, in that order of effort.

Autoscaling reacts too slowly. New nodes take time to start and warm up, so a sudden spike hits the old fleet. Mitigation: keep headroom, scale on an early signal, and shed or queue excess load instead of letting every request time out.

Retry storms. When a tier slows down, clients retry, multiplying the load that caused the slowdown. Mitigation: bounded retries with backoff and jitter (you will learn this in the retries-and-backoff chapter).

## Example

### Estimation: sizing the fleet

Peak is 2,500 req/s; one node serves 400 req/s. Nodes needed: ceil(2500 / 400) = ceil(6.25) = 7, giving 2,800 req/s and 300 req/s of headroom. Rounding down to 6 gives 2,400, which is 100 short at peak. For N+1, run 8: one node can die and the remaining 7 still give 2,800.

A single vertical machine in this lesson caps at 800 req/s, leaving a shortfall of 2,500 - 800 = 1,700 req/s. These are lesson numbers for comparing shapes, not a benchmark of any real machine.

### Capacity and Amdahl in code

Guess first: with 10% serial work, what speedup do 100 workers give: near 100x, or near 10x?

```java ScalabilityDemo.java run
// Fleet sizing, N+1, database cap, and Amdahl speedup.
public class ScalabilityDemo {
    static int ceilDiv(int n, int p) {
        return (n + p - 1) / p;
    }

    public static void main(String[] args) {
        int peak = 2500;
        int perNode = 400;
        int nodes = ceilDiv(peak, perNode);
        System.out.println("peak " + peak + " req/s, per node " + perNode);
        System.out.println("nodes needed: " + nodes + " -> capacity " + nodes * perNode);
        System.out.println("one node down: " + (nodes - 1) * perNode
                + " (short " + (peak - (nodes - 1) * perNode) + ")");
        System.out.println("N+1 fleet: " + (nodes + 1) + " nodes, one down still " + nodes * perNode);
        int dbCap = 3000;
        System.out.println("10 app nodes offer " + 10 * perNode + ", db cap " + dbCap
                + ", real cap " + Math.min(10 * perNode, dbCap));
        double serial = 0.10;
        for (int n : new int[]{1, 2, 5, 10, 100}) {
            double speedup = 1.0 / (serial + (1 - serial) / n);
            System.out.printf("workers %d -> speedup %.2fx%n", n, speedup);
        }
    }
}
```

**Expected output**

```output
peak 2500 req/s, per node 400
nodes needed: 7 -> capacity 2800
one node down: 2400 (short 100)
N+1 fleet: 8 nodes, one down still 2800
10 app nodes offer 4000, db cap 3000, real cap 3000
workers 1 -> speedup 1.00x
workers 2 -> speedup 1.82x
workers 5 -> speedup 3.57x
workers 10 -> speedup 5.26x
workers 100 -> speedup 9.17x
```

The second program shows why local sessions break horizontal scaling, and what a shared store fixes.

```java StatelessDemo.java run
import java.util.HashMap;
import java.util.Map;

// Local session state pins a user to one node; shared state does not.
public class StatelessDemo {
    public static void main(String[] args) {
        Map<String, String> nodeA = new HashMap<>();
        Map<String, String> nodeB = new HashMap<>();
        nodeA.put("session:7", "Abhishek");
        System.out.println("local state, node A sees: " + nodeA.get("session:7"));
        System.out.println("local state, node B sees: " + nodeB.get("session:7"));

        Map<String, String> shared = new HashMap<>();
        shared.put("session:7", "Abhishek");
        System.out.println("shared state, node A sees: " + shared.get("session:7"));
        System.out.println("shared state, node B sees: " + shared.get("session:7"));
    }
}
```

**Expected output**

```output
local state, node A sees: Abhishek
local state, node B sees: null
shared state, node A sees: Abhishek
shared state, node B sees: Abhishek
```

## Dry run

Ceiling division first: (2500 + 400 - 1) / 400 = 2899 / 400 = 7 in integer division, so the fleet is 7 nodes and capacity is 7 x 400 = 2,800. One node down leaves 6 x 400 = 2,400, which is 2,500 - 2,400 = 100 short of peak; that shortfall line is why N+1 exists. With 8 nodes, one failure returns to 7 working nodes and 2,800 capacity, still above peak. Then the database check: 10 app nodes offer 4,000 req/s, but the minimum of 4,000 and the database cap 3,000 is 3,000, so nodes 8, 9, and 10 add nothing until the database tier grows. Finally Amdahl: at N = 10, speedup is 1 / (0.10 + 0.90 / 10) = 1 / 0.19 = 5.26x; at N = 100, 1 / (0.10 + 0.009) = 1 / 0.109 = 9.17x, already close to the 10x ceiling that 10% serial work imposes.

In the session program, the login is stored only in node A's map, so node B's lookup returns null: the same user looks logged out depending on routing. Moving the session to one shared map makes both lookups return the name, which is exactly the stateless-node condition.

## Common mistakes

- Rounding down: 2500 / 400 = 6.25 becoming 6 nodes, leaving 100 req/s unserved at peak.
- Adding app nodes while sessions or files still live on one node's memory or disk.
- Scaling the app tier and never checking the database, which quietly caps the whole system.
- Claiming linear speedup: 100 nodes do not give 100x when 10% of the work is serial; Amdahl caps it near 10x.
- Sizing exactly to peak with no N+1, so the first node failure or deploy drops requests.
- Treating sticky sessions as the fix for stateful nodes, instead of externalizing state.

## Summary

- **Vertical first, while it fits.** One bigger machine is simplest, but it has a hardware ceiling and one crash means full downtime.
- **Horizontal needs stateless nodes.** State lives in a shared database or cache, so any node can serve any request and nodes can die safely.
- **Ceiling division sizes the fleet.** 2,500 req/s at 400 per node needs 7 nodes (2,800 capacity); N+1 means running 8.
- **The bottleneck moves.** Real capacity is the minimum across tiers; a 3,000 qps database caps ten 400 req/s app nodes at 3,000.
- **Speedup is not linear.** With 10% serial work, Amdahl caps speedup at 10x; 100 workers give about 9.17x, and coordination overhead eats the rest.

Next, the latency-throughput chapter separates how fast one request feels from how many requests per second the system completes.

## Practice

1. Peak load is 5,200 req/s and one node handles 650 req/s. How many nodes do you need, and how many for N+1?

:::answer
5200 / 650 = 8 exactly, so 8 nodes give exactly 5,200 with zero headroom. N+1 means 9 nodes, so one failure still leaves 8 working nodes and 5,200 capacity. Exact-fit sizing is fragile; in practice you would also keep headroom above peak.
:::

2. A request path is 5% serial. What is the maximum possible speedup, and what speedup do 20 workers give?

:::answer
The ceiling is 1 / 0.05 = 20x, reached only with infinite workers. With 20 workers: 1 / (0.05 + 0.95 / 20) = 1 / (0.05 + 0.0475) = 1 / 0.0975, about 10.26x. Half the theoretical ceiling is already gone at 20 workers.
:::

3. You run 12 app nodes at 400 req/s each. Every request makes 2 database queries, and the database caps at 6,000 qps. What is the real capacity, and what do you fix first?

:::answer
App tier offers 12 x 400 = 4,800 req/s, which needs 9,600 qps from the database. The database allows 6,000 qps, so it supports 6,000 / 2 = 3,000 req/s. Real capacity is 3,000 req/s; fix the database tier first (cache reads, pool, replicas), because more app nodes add nothing.
:::

4. Your fleet uses sticky sessions and one node holds far more users than the others. Name two problems this causes and the real fix.

:::answer
Load is uneven, so the busy node saturates while others idle; and when that node dies or deploys, all its pinned users lose their sessions at once. The real fix is externalizing session state to a shared cache or database (or a client-carried token), making nodes stateless so routing can be even and any node can serve any user.
:::

## Interview Q&A

:::qa
Vertical or horizontal scaling: how do you choose?
---
Say: "Vertical is simpler and I use it while one machine honestly fits, but it has a hardware ceiling and one crash means full downtime. Horizontal adds identical stateless nodes behind a load balancer, so capacity grows by adding machines and one node can die. I switch when load outgrows one machine or availability demands it."
:::

:::qa
Why must nodes be stateless to scale horizontally?
---
Say: "If a session lives in one node's memory, requests routed elsewhere look logged out, so routing gets pinned and uneven. With state in a shared database or cache, any node can serve any request. That is also what lets a node die or deploy without losing user data."
:::

:::qa
How many nodes for 2,500 req/s if one node does 400?
---
Say: "Ceiling division: ceil(2500 / 400) = 7 nodes, giving 2,800 req/s. Six nodes give 2,400, which is 100 short at peak. For N+1 I run 8, so losing one node still leaves 2,800."
:::

:::qa
You scaled the app tier and it did not get faster. Why?
---
Say: "The bottleneck moved to the shared tier, usually the database: real capacity is the minimum across tiers. Ten 400 req/s nodes behind a 3,000 qps database still cap at 3,000. I would cache hot reads, check connection pools, add read replicas, and shard only later."
:::

:::qa
Does doubling nodes double throughput?
---
Say: "Not exactly. The serial part of the work does not parallelize, so Amdahl's law caps speedup at 1 over the serial fraction: 10% serial means at most 10x. Coordination, load balancing, and database contention eat more. I measure where the serial part is before adding nodes."
:::

## Problems

Read these official references on autoscaling, load balancing, and horizontal scaling architecture:

1. [AWS EC2 Auto Scaling](https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html)
2. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
3. [AWS ALB Target Health Checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html)
4. [PostgreSQL High Availability and Load Balancing](https://www.postgresql.org/docs/current/high-availability.html)
5. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
6. [Redis Distributed Caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

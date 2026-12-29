---
title: "Stateless services and autoscaling"
slug: stateless-and-autoscale
section: system-design
description: "Externalize sessions to a shared store so any replica can serve any user, then autoscale on CPU, RPS, or queue depth with draining and cooldowns."
tags: ["stateless","session","autoscale"]
code: java
interview:
  prompt: "Pods crash and log users out, and a traffic spike queues requests. In 90 seconds: where does session state live, what signal scales the fleet, and what breaks next?"
  junior: "Turn on sticky sessions so users stay on their pod, then autoscale on CPU. More pods will fix both the logouts and the spike."
  senior: "Externalise sessions to a shared store or signed token so any pod serves any user; 2 million sessions at about 1 KB is roughly 2 GB in Redis, so keep values small with TTLs. At 500 RPS per pod, 3,000 RPS needs 6 pods plus headroom, scaled on RPS or queue age rather than CPU for I/O-bound work, with cooldowns against flapping and draining before scale-in kills a pod. Cap replicas by downstream limits: 10 new pods opening 50 database connections each add 500 against a 400-connection database, so count pods times pool size and use a pooler."
---

## Why it matters

A hotel guest's file sits in one clerk's drawer, so only that clerk can serve the guest. If the clerk goes home, the guest starts again. A login session stored in one server's memory works the same way.

Move the file to a shared register, and any clerk can serve the guest. That is a stateless service; replicas can be added or removed without logging anyone out. Where you'll see this in a real job: login sessions, carts, and every service that scales out for a sale or a match.

## Definition

State is data a server remembers between requests, such as "user 42 is logged in." A session is one user's state, found by a session id the browser sends in a cookie.

A stateless service keeps no per-user state in its own memory. The state lives outside it, in a shared store such as Redis, or inside a signed token the client carries. Any replica can then serve any request, because replicas hold nothing unique.

Autoscaling means a controller adds replicas when demand rises (scale-out) and removes them when it falls (scale-in), based on a measured signal, between a minimum and maximum you set.

Tiny example: a user logs in on pod-1, the next request lands on pod-2, and pod-2 reads the session from Redis and answers normally.

### Where the session lives: three options

| Row | Local memory + sticky sessions | Shared store (Redis) | Signed token (JWT) |
| --- | --- | --- | --- |
| How it works | Session sits in one pod's RAM; the load balancer pins the user to that pod. | Cookie holds only an opaque session id; every pod reads the session from Redis. | Token itself carries signed user claims; every pod verifies the signature locally. |
| When to use | Small single-server apps, or legacy apps you cannot change yet. | Most web apps, especially when logout or banning must work at once. | APIs across services or regions where a shared store hop is costly. |
| Cost or risk | Uneven load; new pods get no old users; deploy or crash logs users out. | One extra network hop per request; Redis becomes a critical dependency. | Hard to revoke before expiry; a stolen token works until it expires. |
| Failure behaviour | Pod dies, its sessions die with it. | Redis down can block every authenticated request unless replicated with failover. | No store to fail, but a leaked signing key forges any user. |

Which one should you pick? Start with the shared store: deleting the session logs the user out immediately. Choose signed tokens when avoiding the lookup matters more than instant revocation; keep expiry short.

### How it works

#### Externalizing the session

On login, pod-1 creates a random session id, stores `sess:<id>` in Redis with a TTL such as 30 minutes, and returns the id in an `HttpOnly; Secure` cookie. The cookie holds no user data, only the id. On the next request, whichever pod receives it reads Redis, finds the user, and answers. The price is one extra network hop per request, often well under a few milliseconds inside one datacenter, but you must measure it in your own setup. Keep sessions small: store ids and roles, not whole carts or profiles.

#### The sticky-session trap

Sticky sessions feel like a fix, but the trap is capacity: existing users stay pinned to old pods, so new pods serve only new users while old pods stay overloaded. Scale-in, deploys, and crashes still kill pinned sessions. Stickiness is a bridge for legacy apps, not a scaling strategy.

#### Autoscaling signals: CPU, RPS, queue depth

No single signal fits every service. Pick the signal closest to the real bottleneck.

- **CPU utilization** suits compute-heavy work. It is easy to get, but it lags behind a spike and misleads for I/O-bound services, where pods wait on a database with low CPU while requests pile up.
- **Requests per second (RPS) or in-flight requests per pod** measures demand directly. It works when you have load-tested how much one pod safely handles, and it reacts before CPU saturates. It misleads when requests differ wildly in cost.
- **Queue depth, or age of the oldest message,** suits background workers. Depth alone can mislead, because 1,000 tiny jobs differ from 1,000 slow ones; oldest-message age shows how long work has waited. Workers can also scale to zero when the queue is empty, if cold-start delay is acceptable.
- **Latency (for example p95)** is what users feel, but it is noisy and late, and the cause may be a slow downstream service that more pods will only hit harder.

A common formula is target tracking: `desired = ceil(current × metric ÷ target)`. Four pods at 84% CPU with a 60% target give `ceil(4 × 84 ÷ 60) = ceil(5.6) = 6` pods. Scale out fast, scale in slowly, and use a cooldown or stabilization window so the fleet does not flap up and down on every metric wiggle.

#### Cold start and scale-in draining

A new pod is not instant capacity. It must start, warm its JIT and caches, and open connection pools before it serves at full speed; this delay is the cold start. Mitigations: keep minimum replicas and spare headroom for expected spikes, schedule capacity ahead of known events, and mark a pod ready only after warm-up, so the load balancer sends it no traffic early.

Scale-in must drain, not kill. The load balancer first removes the pod from rotation so no new requests arrive, then the pod gets a termination signal and a grace period longer than its longest request, finishes in-flight work, and only then exits. Long-lived connections such as WebSockets need the same care: close them politely and let clients reconnect with backoff, or they all reconnect in one burst.

### Failure modes and their mitigations

If Redis is down, healthy pods still fail authenticated requests. Mitigation: replicate across zones with automatic failover, short timeouts; decide in advance: fail closed or degrade. Never treat a store error as "logged in."

A thundering herd can hit on scale-out: many new pods with cold caches hammer the database or Redis together. Mitigation: stagger starts, add jitter to retries, cap connection pools, warm caches gradually.

Autoscaling can move the bottleneck instead of removing it. Ten new pods each opening 50 database connections add 500 connections; if the database allows 400, the new pods make things worse. Mitigation: count connections as pods × pool size, put a pooler in front of the database, and set maximum replicas from the downstream limit, not from hope.

Flapping wastes money. Mitigation: separate scale-out/scale-in thresholds and a stabilization window for scale-in.

A hot session or oversized session data can overload one Redis node while others idle. Mitigation: keep session values small, set a TTL on every session, and shard or cluster the store as user count grows (you will learn this in the consistent-hashing chapter).

## Example

### Estimation: pods, queue, and session memory

If one pod safely serves 500 RPS and peak traffic is 3,000 RPS, you need `3,000 ÷ 500 = 6` pods, plus headroom.

Workers: 12,000 jobs, 30 jobs/second each, drain in 100 seconds: `12,000 ÷ (30 × 100) = 4` workers. If jobs keep arriving, add arrival-rate capacity.

Session memory: 2 million sessions × about 1 KB = about 2 GB in Redis; at 5 KB each, about 10 GB. Session size decides store size.

### Session routing in code

This program models three pods. The local session exists only on pod-1; the shared session sits in one map every pod can read. Guess first: which requests return 200?

```java SessionRoutingDemo.java run
import java.util.HashMap;
import java.util.Map;

// Local session serves on 1 pod; shared session serves on any pod.
public class SessionRoutingDemo {
    static Map<String, String> localPod1 = new HashMap<>();
    static Map<String, String> sharedStore = new HashMap<>();

    static int request(String pod, Map<String, String> store, String sid) {
        String user = store.get(sid);
        int status = user == null ? 401 : 200;
        System.out.println(pod + " -> " + status + (user == null ? "" : " user=" + user));
        return status;
    }

    public static void main(String[] args) {
        localPod1.put("sid-1", "42");   // login stored in pod-1 RAM
        sharedStore.put("sid-2", "42"); // login stored in Redis
        System.out.println("login on pod-1 done");
        request("pod-2 local", new HashMap<>(), "sid-1");
        request("pod-2 shared", sharedStore, "sid-2");
        System.out.println("pod-1 dies");
        request("pod-3 shared", sharedStore, "sid-2");
    }
}
```

**Expected output**

```output
login on pod-1 done
pod-2 local -> 401
pod-2 shared -> 200 user=42
pod-1 dies
pod-3 shared -> 200 user=42
```

The second program applies the target-tracking formula and the estimation math. Guess each line before reading the output.

```java AutoscaleDemo.java run
// Target tracking: desired = ceil(current x metric / target).
public class AutoscaleDemo {
    static int desired(int current, int metric, int target) {
        return (current * metric + target - 1) / target;
    }

    public static void main(String[] args) {
        System.out.println("4 pods cpu 84 target 60 -> " + desired(4, 84, 60));
        System.out.println("6 pods cpu 45 target 60 -> " + desired(6, 45, 60));
        int workers = (12000 + 30 * 100 - 1) / (30 * 100);
        System.out.println("backlog 12000 drain 100s -> " + workers + " workers");
        int pods = (3000 + 500 - 1) / 500;
        System.out.println("peak 3000 rps, 500 per pod -> " + pods + " pods");
    }
}
```

**Expected output**

```output
4 pods cpu 84 target 60 -> 6
6 pods cpu 45 target 60 -> 5
backlog 12000 drain 100s -> 4 workers
peak 3000 rps, 500 per pod -> 6 pods
```

## Dry run

`sid-1` is only in pod-1's local map, so pod-2 answers 401. `sid-2` is in the shared map, so pod-2 finds user 42 and answers 200; after pod-1 dies, pod-3 also answers 200.

In the second program, `desired(4, 84, 60)` computes `ceil(336 ÷ 60) = ceil(5.6) = 6`, so two pods are added. Later `desired(6, 45, 60)` computes `ceil(270 ÷ 60) = ceil(4.5) = 5`, but a real controller waits through its scale-in stabilization window before removing that pod. The queue line divides 12,000 jobs by 3,000 jobs per worker over 100 seconds, giving 4 workers. The last line divides 3,000 RPS by 500 RPS per pod, giving 6 pods before headroom.

## Common mistakes

- Keeping sessions in local memory and calling sticky sessions the scaling plan.
- Scaling on CPU alone for an I/O-bound service, while requests queue up at low CPU.
- No cooldown or stabilization window, so the fleet flaps and repeatedly cold-starts pods.
- Killing pods on scale-in without draining, dropping in-flight requests and logins.
- Setting maximum replicas without checking downstream limits such as database connections.
- Storing large objects in the session, so the shared store grows and every request pays to fetch them.

## Summary

- **State outside the pod.** A session in local memory serves on 1 pod; in a shared store, or a signed token, any pod can serve it.
- **Sticky is a trap, not a plan.** Pinned users cannot move to new pods, and deploys or crashes still log them out.
- **Pick the signal near the bottleneck.** CPU for compute, RPS for demand, queue depth or oldest-message age for workers.
- **New pods are not instant, old pods must drain.** Cold start delays capacity; scale-in removes the pod from rotation and finishes in-flight work before exit.
- **The bottleneck moves.** A shared store and the database become critical dependencies; count connections as pods × pool size and cap replicas accordingly.

Next, the multi-region chapter asks what happens when one whole region, not one pod, goes away.

## Practice

1. A service runs 5 pods at 90% CPU with a 60% target. How many pods does target tracking want? Later it runs 8 pods at 30% CPU with the same target. What does the formula give, and why might the controller wait?

:::answer
`ceil(5 × 90 ÷ 60) = ceil(7.5) = 8` pods. Later `ceil(8 × 30 ÷ 60) = ceil(4) = 4` pods, but scale-in usually waits through a stabilization window so a brief dip does not remove pods that are needed again a minute later.
:::

2. One pod safely serves 400 RPS and peak traffic is 2,600 RPS. How many pods are needed before headroom? If each pod opens a pool of 40 database connections, how many connections is that?

:::answer
`ceil(2,600 ÷ 400) = ceil(6.5) = 7` pods. Connections: `7 × 40 = 280`. Check that number against the database limit before raising maximum replicas.
:::

3. A worker queue holds 9,000 jobs. Each worker finishes 15 jobs per second, and you want the backlog drained in 60 seconds, with no new arrivals. How many workers do you need?

:::answer
One worker finishes `15 × 60 = 900` jobs in the window, so `9,000 ÷ 900 = 10` workers. If new jobs keep arriving, you need extra workers for the arrival rate as well.
:::

4. Your app must log a banned user out immediately, and traffic is moderate. Shared store or signed token, and why?

:::answer
Shared store. Deleting the session in Redis makes the very next request fail authentication on every pod. A signed token stays valid until it expires unless you add a denylist, which brings back a store lookup.
:::

## Interview Q&A

:::qa
What makes a service stateless, and why does it matter for scaling?
---
Say: "A stateless service keeps no per-user state in its own memory; sessions live in a shared store or a signed token. Then any replica can serve any request, so replicas can be added or removed freely. That interchangeability is what makes autoscaling and rolling deploys safe."
:::

:::qa
Why are sticky sessions a trap?
---
Say: "Sticky sessions pin each user to one pod, so new pods added in a spike cannot take existing users off overloaded pods. Load turns uneven, and a deploy, crash, or scale-in still logs pinned users out. I use stickiness only as a temporary bridge for legacy apps."
:::

:::qa
Which autoscaling signal do you pick: CPU, RPS, or queue depth?
---
Say: "I pick the signal closest to the bottleneck: CPU for compute-heavy work, RPS or in-flight requests when I know one pod's safe rate, and queue depth or oldest-message age for workers. CPU alone misleads for I/O-bound services, where requests pile up while CPU stays low."
:::

:::qa
What happens during scale-in, step by step?
---
Say: "First the load balancer removes the pod from rotation, so no new requests arrive. Then the pod gets a termination signal and a grace period to finish in-flight requests. Only after draining does the process exit, so users see no dropped requests or logouts."
:::

:::qa
What new failure does externalizing sessions create?
---
Say: "The shared store becomes a critical dependency: if Redis is down, healthy pods still cannot authenticate anyone. I replicate it across zones with failover, keep sessions small with a TTL, and decide in advance whether requests fail closed or degrade."
:::

## Problems

Official docs behind this chapter:

1. [AWS EC2 Auto Scaling Policies](https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scale-based-on-demand.html)
2. [AWS ALB Target Connection Draining](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-target-groups.html#deregistration-delay)
3. [Redis Session Management](https://redis.io/docs/latest/develop/use-cases/session-store/)
4. [HTTP Cookies (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)
5. [Kubernetes Horizontal Pod Autoscaling](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)
6. [AWS Auto Scaling lifecycle hooks](https://docs.aws.amazon.com/autoscaling/ec2/userguide/lifecycle-hooks.html)
7. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
8. [PostgreSQL connection settings](https://www.postgresql.org/docs/current/runtime-config-connection.html)

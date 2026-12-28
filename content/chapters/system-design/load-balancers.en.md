---
title: "Load balancers"
slug: load-balancers
section: system-design
description: "L4 vs L7 routing, round-robin, least-connections and consistent hashing, health-check damping, sticky sessions, draining, and making the balancer itself redundant."
tags: ["load-balancer","round-robin","health-check"]
code: java
interview:
  prompt: "Your API runs on 20 stateless servers behind one address. In 90 seconds, choose L4 or L7, the routing algorithm, and what happens when a server dies mid-deploy."
  junior: "We will put a load balancer in front and use round-robin so all servers get equal requests. If one server goes down, the balancer will send traffic to the remaining servers."
  senior: "For an HTTP API I pick L7, because path and header routing enables canary releases, accepting parsing cost and TLS termination there. I use least-connections since request times vary, health checks with damping so a flapping server does not rejoin instantly, and connection draining on deploy. The balancer itself runs as a redundant pair, so it is not a single point of failure."
---

## Why it matters

One reception desk with a list of free rooms: every guest asks the desk, and the desk sends each guest to a room that is actually free. A load balancer is that desk for servers, and the servers are the rooms.

Without it, clients hardcode one server's address, so adding servers helps nobody and one dead server breaks everyone. With it, clients keep one stable address while servers join, leave, and fail behind it. The interviewer wants the routing choice, the health story, and what happens when the balancer itself dies. Where you'll see this in a real job: in front of every stateless app tier, and between services inside a cluster.

## Definition

A load balancer is a front door that receives requests at one address and forwards each one to a healthy server from a pool, using a routing algorithm.

Health checks decide who is in the pool: the balancer probes each server and stops sending traffic to one that keeps failing. Tiny example: 10 requests over 3 healthy servers by round-robin land 4, 3, 3, because the first server gets the extra one.

### L4 vs L7: what the balancer can see

Layer 4 (L4) routing uses the connection: source and destination IP addresses and ports, over TCP or UDP. It does not read the HTTP request inside, so it cannot route `/api` and `/images` differently, but it also does less parsing work and can pass TLS through untouched to the server.

Layer 7 (L7) routing reads the HTTP request: host, path, headers, and cookies. That enables path-based routing, header-based canary releases, and cookie-based stickiness, at the cost of parsing (and often terminating TLS) on the balancer. Neither is simply "faster" in every setup; L7 does more work per request, but it can also reuse pooled backend connections, which can win some of that back.

### Choosing a server: three algorithms, one table

| Row | Round-robin | Least connections | Consistent hashing |
| --- | --- | --- | --- |
| How it picks | Next server in turn, cycling through the healthy pool. Weighted round-robin gives bigger servers more turns. | The healthy server with the fewest open connections right now; ties go to the first such server. | Hash a key (user id, session id, cache key) onto a ring; the same key lands on the same server while the ring is unchanged. |
| What it balances | Request count, not load. Equal counts still overload a server if its requests are expensive or it is weaker. | In-flight work, so a slow server naturally gets fewer new requests. | Key ownership, not load. A hot key still overloads its one server. |
| When to use | Servers and requests are roughly equal; the simple default. | Request costs or server speeds vary, or connections are long-lived. | Locality matters: cache on the server, or state tied to a key. |
| Cost or pitfall | Blind to a struggling server until health checks remove it. | Connection count is not cost: one heavy request can outweigh ten light ones, and counts can be stale across balancer replicas. | Adding a server moves only about 1/(N+1) of keys, but skew needs virtual nodes (consistent-hashing chapter). |

Which one should you pick? Start with round-robin (weighted if servers differ), move to least connections when request cost varies, and use consistent hashing only when the same key must keep landing on the same server.

### Health checks, flapping, and damping

An active health check probes each server on a schedule, for example `GET /healthz` every 5 seconds with a 2-second timeout. One failure proves little — a garbage-collection pause or a dropped packet can cause it — so balancers usually require consecutive results: out after 2 failed checks, back in after 2 passed checks. With checks starting every 5 seconds, a 2-second timeout, and a threshold of 2, a dead server is detected roughly 7 to 12 seconds after it dies, depending on where in the check cycle it died. Faster detection means more probe traffic and more false alarms; that trade-off is yours to set.

Flapping is a server alternating pass and fail, joining and leaving the pool again and again. Each flip shifts load suddenly, breaks or resets connections, and can overload the survivors, whose checks then fail too. Damping is the cure: consecutive-result thresholds (hysteresis), a minimum time in each state, and slow start, where a returning server's share ramps up gradually instead of taking a full share while its caches are still cold. Passive checks help too: real request errors can eject a server between active probes.

### Sticky sessions and connection draining

Sticky sessions pin a client to one server, by a balancer-set cookie or by hashing the source IP. They help when session state lives only in that server's memory. The cost is real: load stops being even (one heavy user stays heavy on one server), source-IP stickiness lumps every user behind one NAT address onto one server, and removing or deploying that server breaks its pinned sessions. The usual fix is to remove the need: keep sessions in a shared store or in a signed token, so any server can serve any request, and use stickiness only as a temporary crutch.

Connection draining is how a server leaves politely: the balancer stops sending it new requests, lets in-flight requests finish, and only then closes it — with a timeout, after which remaining connections are cut. Skipping draining drops live requests on every deploy. Long-lived connections (WebSockets, long polling) need a drain timeout long enough to matter, plus clients that reconnect on their own.

### Failure modes and their mitigations

The balancer itself is a single point of failure if there is only one. Mitigation: run a pair — active-passive, where a standby takes over the virtual IP when the active one stops answering heartbeats, or active-active, where DNS or anycast spreads clients over several balancers. Failover is not free or instant: existing connections usually drop and must reconnect, DNS answers are cached by clients, and a badly tuned pair can split-brain, with both sides believing they are active.

All backends unhealthy is a policy choice, not a crash: fail closed with 503 and protect the backends, or fail open and send traffic anyway in case the checks are wrong. Retries amplify failure: if the balancer retries a timed-out request on another server while the client also retries, one slow server can multiply load on the rest; cap retries, retry only idempotent requests, and add backoff. A recovering server can be crushed by its full share plus cold caches; slow start fixes that. Finally, spread servers across availability zones, so one zone's failure only shrinks the pool instead of emptying it.

## Example

### Estimation: headroom for one failure

Suppose traffic is 9,000 requests per second and each server safely handles 4,000. Three servers take 3,000 each, which is 75% of safe capacity. If one dies, the two survivors take 4,500 each — above the safe 4,000, so queues and latency grow exactly when you can least afford it. Four servers take 2,250 each, and after one death the three survivors take 3,000 each, back at 75%. That extra server is the N+1 rule: size the pool so losing one server still fits. Concurrency follows Little's law: 9,000 requests per second at 0.2 seconds average latency means about 1,800 requests in flight at once, which is what least connections is counting.

### Round-robin and least connections in code

This program routes 10 requests over servers A, B, C, then asks least connections with open counts 5, 2, 2. Guess the counts and the pick before reading the output.

```java LoadBalancerDemo.java run
import java.util.Arrays;

// Round-robin cycles evenly; least connections picks the quietest server.
public class LoadBalancerDemo {
    public static void main(String[] args) {
        String[] servers = {"A", "B", "C"};
        int[] counts = new int[3];
        StringBuilder sequence = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            int pick = i % servers.length; // round-robin
            counts[pick]++;
            sequence.append(servers[pick]).append(' ');
        }
        System.out.println("round robin: " + sequence.toString().trim());
        System.out.println("counts A B C: " + counts[0] + " " + counts[1] + " " + counts[2]);

        int[] open = {5, 2, 2}; // in-flight requests per server
        int quietest = 0;
        for (int i = 1; i < open.length; i++) {
            if (open[i] < open[quietest]) quietest = i; // ties keep the first
        }
        System.out.println("least connections open " + Arrays.toString(open)
                + " -> " + servers[quietest]);
    }
}
```

**Expected output**

```output
round robin: A B C A B C A B C A
counts A B C: 4 3 3
least connections open [5, 2, 2] -> B
```

The second program shows damping and draining. Server B is probed 8 times; it leaves only after 2 consecutive failures and returns only after 2 consecutive passes. Then server C drains: no new requests, in-flight ones finish.

```java HealthDampingDemo.java run
// Damping: 2 consecutive fails to leave, 2 consecutive passes to return.
public class HealthDampingDemo {
    public static void main(String[] args) {
        boolean[] pass = {false, true, false, false, true, true, false, false};
        boolean inPool = true;
        int fails = 0, passes = 0;
        for (int i = 0; i < pass.length; i++) {
            if (pass[i]) { passes++; fails = 0; }
            else { fails++; passes = 0; }
            if (inPool && fails >= 2) inPool = false;
            if (!inPool && passes >= 2) inPool = true;
            System.out.println("check " + (i + 1) + (pass[i] ? " PASS" : " FAIL")
                    + " -> " + (inPool ? "IN" : "OUT"));
        }
        int inFlight = 3; // server C is draining
        for (int tick = 1; inFlight > 0; tick++) {
            inFlight--; // one request finishes; none arrive
            System.out.println("drain tick " + tick + ": new=0 left=" + inFlight);
        }
    }
}
```

**Expected output**

```output
check 1 FAIL -> IN
check 2 PASS -> IN
check 3 FAIL -> IN
check 4 FAIL -> OUT
check 5 PASS -> OUT
check 6 PASS -> IN
check 7 FAIL -> IN
check 8 FAIL -> OUT
drain tick 1: new=0 left=2
drain tick 2: new=0 left=1
drain tick 3: new=0 left=0
```

## Dry run

In the first program, request `i` goes to server `i % 3`, so the sequence is A B C repeating, and the tenth request lands on A again. Counts end at 4, 3, 3: with 10 requests over 3 servers, one server must take the remainder, and round-robin gives it to the first. Least connections then scans open counts 5, 2, 2: B and C tie at 2, and because the scan only replaces the pick on a strictly smaller count, the first of the tie, B, wins.

In the second program, B fails, passes, fails — never two failures in a row, so it stays IN through check 3; that is damping absorbing single blips. Checks 3 and 4 are two consecutive failures, so B goes OUT at check 4. One pass at check 5 is not enough to return; the second consecutive pass at check 6 brings it back IN. Checks 7 and 8 fail consecutively, so it leaves again. Draining then shows C taking zero new requests while its 3 in-flight requests finish one per tick, reaching 0 at tick 3, when it can close without dropping anyone.

## Common mistakes

- One balancer, no standby: the pool is redundant, the front door is not.
- Health check on a shallow endpoint that returns 200 while the database connection is dead — or so deep that a slow dependency ejects every server at once.
- Removing a server on a single failed check, so one pause flaps it out and its load crushes the rest.
- Sticky sessions to hide in-memory state, then being unable to drain or deploy that server.
- Sizing the pool for the average day with no headroom, so one death overloads the survivors.
- Retrying at the balancer and the client with no cap, multiplying load during an outage.

## Summary

- **One address, many servers.** Clients keep a single front door; the pool behind it changes freely.
- **L4 sees connections, L7 sees requests.** L4 routes on IP and port and can pass TLS through; L7 routes on host, path, headers, and cookies, and does more work per request.
- **Pick by what you balance.** Round-robin balances count (10 over 3 is 4, 3, 3), least connections balances in-flight work (open 5, 2, 2 picks B), consistent hashing balances key ownership.
- **Health needs damping.** Consecutive thresholds, slow start, and draining stop flapping and dropped requests; detection takes seconds, not zero time.
- **The balancer must not be the SPOF.** Active-passive pairs or active-active DNS/anycast, N+1 capacity, and capped retries keep one failure from becoming every failure.

Next, the edge-and-gateway chapter puts routing, auth, and limits at that front door.

## Practice

1. Round-robin sends 14 requests over 4 healthy servers, starting at the first. What are the counts, and which servers get the extra requests?

:::answer
14 = 4 × 3 + 2, so two servers get one extra: counts are 4, 4, 3, 3. The extras go to the first two servers in the cycle, because requests 13 and 14 land on them.
:::

2. Least connections sees open counts A=7, B=7, C=3, D=3. Which server is picked, and why not D?

:::answer
C is picked: 3 is the smallest count, and C is the first server holding it. D ties C at 3, but a tie keeps the earlier server; D gets a later request once C's count rises.
:::

3. Traffic is 12,000 requests per second and each server safely handles 3,000. How many servers do you need so the pool still fits after losing one?

:::answer
After one death, survivors must carry 12,000 at 3,000 each, so you need 4 survivors, meaning 5 servers in total. Normally each takes 12,000 / 5 = 2,400; after one death each survivor takes 3,000, exactly at the safe limit.
:::

4. A server's checks go PASS, FAIL, PASS, FAIL, FAIL with thresholds of 2 to leave and 2 to return. When does it leave the pool?

:::answer
At the fifth check. The alternating results never reach 2 consecutive failures until checks 4 and 5 fail back to back; damping keeps it in through the earlier blips.
:::

## Interview Q&A

:::qa
L4 or L7 load balancer: which do you pick?
---
Say: "L4 routes on IP and port, so it is simple, does less parsing, and can pass TLS through, but it cannot see the HTTP path. L7 reads host, path, headers, and cookies, so it can do path routing and canaries, at more cost per request. I pick L7 for HTTP APIs that need that routing, and L4 for raw TCP or when the backend must terminate TLS itself."
:::

:::qa
Round-robin or least connections?
---
Say: "Round-robin balances request count, which is fine when servers and requests are similar, and weighted round-robin handles unequal servers. Least connections balances in-flight work, so it reacts when requests vary in cost or a server slows down. Its weakness is that connection count is not cost, and counts can be stale across balancer replicas."
:::

:::qa
How do health checks avoid flapping?
---
Say: "I require consecutive results: out after two failed checks, back after two passes, so one pause or dropped packet changes nothing. A returning server also gets slow start, ramping its share while caches warm. Detection then takes a few seconds, and I state that number instead of pretending it is instant."
:::

:::qa
Why are sticky sessions a trade-off?
---
Say: "Stickiness keeps a client on the server holding its in-memory session, but it unbalances load and makes that server hard to drain or deploy. Source-IP stickiness is worse, because everyone behind one NAT lands on one server. I prefer a shared session store or signed tokens so any server can serve any request."
:::

:::qa
Isn't the load balancer itself a single point of failure?
---
Say: "A single one is, so I run a pair: active-passive with a virtual IP that the standby takes over, or active-active behind DNS or anycast. Failover still drops existing connections and DNS answers are cached, so clients must reconnect. I also size the pool N+1, so losing a backend does not overload the survivors."
:::

## Problems

Official docs behind this course:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
3. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
4. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

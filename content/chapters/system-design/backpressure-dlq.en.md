---
title: "Backpressure and dead-letter queues"
slug: backpressure-dlq
section: system-design
description: "Bounded queues, load shedding versus queueing delay, Little's law, poison messages, and safe DLQ replay with alerting."
tags: ["backpressure","dlq","poison"]
code: java
interview:
  prompt: "Consumers fall behind during a sale and one malformed message keeps failing at the head of the queue. In 90 seconds: how do you stop the backlog from taking the whole system down?"
  junior: "I will make the queue bigger and add more consumers so messages are processed faster. Failed messages can be retried until they succeed, so nothing is lost."
  senior: "Bound the queue and shed low-priority work early with 429 or 503 and Retry-After, because an unbounded queue only turns overload into stale latency. Little's law sizes it: at 200 arrivals per second and 0.5 seconds in system, about 100 are in flight, and a 6,000 backlog draining at a net 20 per second needs 5 minutes. Cap poison-message attempts at about 3, move it to a DLQ with error context, fix the cause, then replay idempotently at a limited rate."
---

## Why it matters

A kitchen sink is the picture: if the tap runs faster than the drain, the water level rises, and your choices are to slow the tap, widen the drain, or watch it overflow. Servers face the same arithmetic. When work arrives faster than it can be processed, something must give — either the queue grows without bound until memory or latency explodes, or the system pushes back early and sheds load it cannot serve.

Backpressure is that pushback; the dead-letter queue (DLQ) parks repeatedly failing work so it stops blocking everything behind it. Where you'll see this in a real job: every queue consumer and overloaded API you operate.

## Definition

**Backpressure** means a busy component signals upstream to slow down or stop sending, instead of silently absorbing unlimited work. A **dead-letter queue** is a separate queue where messages that fail repeatedly are moved after a set number of attempts, for inspection and later replay. Tiny example: a queue with capacity 4 receiving 6 arrivals accepts 4 and sheds 2, rather than pretending all 6 will be served in time.

### Queueing delay versus load shedding

A queue absorbs bursts, but every queued item waits, and waiting work ages. If arrivals stay above the service rate, the queue only grows: latency climbs, deadlines pass while requests sit in line, and the server eventually does expensive work whose answer nobody is waiting for anymore. An unbounded queue does not remove overload; it converts it into delay and then into a crash.

Load shedding rejects some work early and cheaply — typically 429 or 503 with `Retry-After` — so accepted work still finishes in time. Shed low-priority or expired work first, at the edge, before expensive processing. Some requests fail fast and visibly, instead of all failing slowly together.

### Little's law: how much is in the system

Little's law ties three averages together: L = λ × W, where L is the average number of items in the system, λ is the arrival rate, and W is the average time each item spends inside. At λ = 200 requests per second and W = 0.5 seconds, L = 100 requests are in flight on average. If a slowdown stretches W to 2 seconds at the same arrival rate, L becomes 400 — four times the memory, connections, and queue slots, with no change in traffic. That is why slowdowns fill queues so fast, and why bounding L forces the shedding decision instead of letting it happen by exhaustion.

Backlog drain time is the same arithmetic: a backlog of 6,000 messages, consumers processing 100 per second, and new arrivals still coming at 80 per second drains at a net 20 per second, taking 300 seconds — 5 minutes. If arrivals match or exceed the service rate, the backlog never drains, and no queue size fixes that; only more capacity, less work per item, or shedding does.

### Bounded queues and propagating the signal

Bound every queue and thread pool. At the bound, choose deliberately: block the producer (true backpressure, good in pipelines), shed with an error (good at an API edge), or drop oldest/lowest-priority items (good for telemetry, where fresh beats complete). Never grow silently. The signal must also propagate upstream: if the producer keeps publishing into a growing broker backlog, pressure has only moved. Consumer lag — how far behind the newest message the consumer is — tells you.

### Poison messages and the DLQ

A poison message fails every time: malformed payload, unparseable schema, a bug on one specific input. Retrying it forever blocks messages behind it, especially where ordering matters. Cap attempts (for example 3), move it to a DLQ with its error context, and let the main queue flow. Alert on DLQ depth above zero and oldest-message age — a silent DLQ is data loss with extra steps (you will learn this in the observability chapter) — and give the DLQ a retention limit.

### Replay safety

Fix the root cause first — deploy the parser fix, repair the bad data — or replayed messages simply poison again. Keep the consumer idempotent (the idempotency chapter): a message may have partially succeeded, and replay must not double-charge. Redrive at a limited rate; dumping 50,000 parked messages into a recovering system is a self-made spike. Watch queue and error rate, and inspect before redriving — some messages, like last week's payment instruction, are stale and should be discarded, not replayed.

### Trade-offs

| Row | Unbounded queue | Bounded + block producer | Bounded + shed (429/503) | DLQ after N attempts |
| --- | --- | --- | --- | --- |
| Overload behaviour | Delay grows, then crash | Producer slows to consumer rate | Excess fails fast and visibly | Poison parked, queue keeps flowing |
| Latency for accepted work | Degrades without limit | Bounded by queue size | Protected; accepted work finishes | Normal messages unaffected |
| Data loss | On crash, possibly everything queued | None while producer waits | Shed requests, by decision | None if DLQ is monitored and replayed |
| When to use | Almost never in production | Pipelines, stream processing | API edges, user-facing traffic | Queue consumers with failing messages |
| Common pitfall | Believing the queue absorbs overload | Deadlock if producer and consumer share a pool | Shedding without `Retry-After`, causing retry storms | DLQ nobody alerts on or replays |

Which one should you pick? Bound every queue; block in pipelines, shed at the edge with `Retry-After`, park repeated failures in a monitored DLQ. Unbounded is a delayed crash, not a strategy.

### Failure modes and their mitigations

**Unbounded queue growth.** Arrivals exceed service rate, memory and latency climb until the process dies holding everyone's work. Mitigation: bounded queues with an explicit overflow policy — block, shed, or drop by priority.

**Queueing past the deadline.** Requests wait so long that callers time out, then the server completes work nobody wants, wasting capacity during overload. Mitigation: deadlines on queued work; drop or shed items whose deadline has passed before processing them.

**Poison message head-of-line blocking.** One bad message retries forever at the front while healthy messages wait behind it. Mitigation: cap attempts and move failures to a DLQ so the main queue flows.

**DLQ as a graveyard.** Messages park, nobody is alerted, retention expires, and the data is silently lost. Mitigation: alert on DLQ depth above zero and oldest-message age; assign an owner and a replay or discard decision.

**Blind mass replay.** The whole DLQ is redriven at once into a still-broken or recovering system, re-poisoning or spiking load. Mitigation: fix root cause first, replay idempotently, rate-limit the redrive, and watch errors while it runs.

**Shedding that triggers a retry storm.** Rejected clients retry instantly and together, recreating the overload (you will learn this in the retries-and-backoff chapter). Mitigation: `Retry-After` with jittered client backoff, and shed early before expensive work starts.

## Example

### Estimation: Little's law and drain time

Arrivals λ = 200 per second, average time in system W = 0.5 seconds: L = 200 × 0.5 = 100 in flight. A slowdown stretches W to 2 seconds: L = 200 × 2 = 400 — four times the concurrent work with no traffic change. Bounding concurrency at 150 sheds or queues the excess deliberately instead of piling to 400 by accident.

Drain check: backlog 6,000, service 100 per second, arrivals 80 per second. Net drain 20 per second clears it in 6,000 / 20 = 300 seconds, 5 minutes. At 100 arrivals per second, net drain is zero and the backlog is permanent until capacity or shedding changes.

The first program models a bounded queue shedding overflow. Guess how many of the first 6 arrivals are accepted.

```java BoundedQueueDemo.java run
import java.util.ArrayDeque;
import java.util.Queue;

// A bounded queue sheds overflow instead of growing without limit.
public class BoundedQueueDemo {
    public static void main(String[] args) {
        int capacity = 4;
        Queue<String> queue = new ArrayDeque<>();
        int accepted = 0, shed = 0;
        for (int i = 1; i <= 6; i++) {
            if (queue.size() < capacity) {
                queue.add("m" + i);
                accepted++;
            } else {
                shed++; // load shedding: reject early, do not queue
            }
        }
        System.out.println("arrivals=6 accepted=" + accepted
            + " shed=" + shed + " queue size=" + queue.size());
        queue.poll();
        queue.poll(); // consumer processes two
        System.out.println("after processing 2, queue size=" + queue.size());
        queue.add("m7");
        queue.add("m8");
        System.out.println("after 2 more arrivals, queue size=" + queue.size());
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
arrivals=6 accepted=4 shed=2 queue size=4
after processing 2, queue size=2
after 2 more arrivals, queue size=4
```

The second program caps attempts per message and parks the poison message in a DLQ while healthy messages flow.

```java DlqDemo.java run
import java.util.ArrayList;
import java.util.List;

// Poison message goes to the DLQ after 3 attempts; others flow.
public class DlqDemo {
    public static void main(String[] args) {
        String[] messages = {"A", "B", "C"};
        int maxAttempts = 3;
        List<String> dlq = new ArrayList<>();
        for (String message : messages) {
            boolean done = false;
            for (int attempt = 1; attempt <= maxAttempts && !done; attempt++) {
                boolean poison = message.equals("B"); // B always fails
                if (!poison) {
                    System.out.println(message + " processed on attempt " + attempt);
                    done = true;
                } else {
                    System.out.println(message + " failed attempt " + attempt);
                }
            }
            if (!done) {
                dlq.add(message);
                System.out.println(message + " moved to DLQ after "
                    + maxAttempts + " attempts");
            }
        }
        System.out.println("dlq size=" + dlq.size() + " contents=" + dlq);
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
A processed on attempt 1
B failed attempt 1
B failed attempt 2
B failed attempt 3
B moved to DLQ after 3 attempts
C processed on attempt 1
dlq size=1 contents=[B]
```

## Dry run

First program: capacity is 4, so arrivals m1 to m4 are accepted and the queue size reaches 4. Arrivals m5 and m6 find the queue full and are shed, giving accepted=4 and shed=2. The consumer processes two, size drops to 2, and two new arrivals refill it to 4. Nothing ever queues beyond the bound.

Second program: A succeeds on attempt 1. B is poison, fails attempts 1, 2, and 3, hits the attempt cap, and moves to the DLQ. C then processes normally on attempt 1, unblocked by B. The DLQ ends with size 1, containing B, waiting for a root-cause fix and a careful replay.

## Common mistakes

- Leaving queues and thread pools unbounded, so overload becomes memory growth and then a crash.
- Queueing requests past their deadline and then doing work nobody is waiting for.
- Retrying a poison message forever while healthy messages wait behind it.
- Creating a DLQ with no alert on depth or oldest-message age, so parked data expires silently.
- Replaying the whole DLQ at full speed before fixing the root cause.
- Shedding load without `Retry-After`, so clients retry instantly and recreate the overload.

## Summary

- **Bound every queue.** Overflow must be a decision — block, shed, or drop by priority — never silent growth until the process dies.
- **Little's law sizes the pile.** L = λ × W: at 200 per second, stretching W from 0.5 to 2 seconds grows in-flight work from 100 to 400 with no traffic change.
- **Shed early to protect accepted work.** Rejecting excess with 429/503 and `Retry-After` keeps accepted requests finishing in time, instead of all failing slowly together.
- **Park poison, keep flowing.** Cap attempts, move repeated failures to a DLQ, and alert on depth above zero and oldest-message age.
- **Replay carefully.** Fix the root cause first, keep the consumer idempotent, rate-limit the redrive, and discard messages that should never replay.

Next, the event-driven chapter builds on queues: systems reacting to events instead of calling each other directly.

## Practice

1. Arrivals are 300 requests per second and average time in system is 0.2 seconds. What is L? A slowdown stretches the time to 1 second at the same arrival rate — what is L now?

:::answer
L = λ × W = 300 × 0.2 = 60 requests in flight. At W = 1 second, L = 300 × 1 = 300. Traffic did not change; the slowdown alone multiplied concurrent work fivefold.
:::

2. A backlog holds 9,000 messages. Consumers process 150 per second while 120 new messages arrive per second. How long until the backlog clears, and what changes if arrivals rise to 150 per second?

:::answer
Net drain is 150 − 120 = 30 per second, so clearing takes 9,000 / 30 = 300 seconds, 5 minutes. At 150 arrivals per second the net drain is zero and the backlog never clears without more capacity or shedding.
:::

3. A bounded queue has capacity 3. Five messages arrive while the consumer is busy, then the consumer processes 1, then 2 more arrive. How many were shed, and what is the final queue size?

:::answer
The first 3 fill the queue and 2 are shed. Processing 1 drops the size to 2, leaving 1 free slot, so of the 2 new arrivals 1 is accepted and 1 is shed. Total shed 3, final size 3. Enforcing the bound on every arrival is the whole point.
:::

4. A DLQ holds 20,000 messages after a parser bug. The bug is fixed. The consumer is idempotent and processes 500 messages per second, with normal traffic using 400 per second. How do you replay, and how long does it take at a safe rate?

:::answer
Redrive at a rate the spare capacity absorbs: about 100 per second, so 20,000 messages take 200 seconds. Watch error rate and queue lag during redrive and stop if failures reappear. Dumping all 20,000 at once would swamp the consumer and normal traffic.
:::

## Interview Q&A

:::qa
What is backpressure, and why not just use a bigger queue?
---
Say: "Backpressure is a busy component signalling upstream to slow down or shed, instead of absorbing unlimited work. A bigger queue only delays overload: latency grows, deadlines pass in line, and the process eventually dies holding everyone's work. Bounded queues force the decision early, while it is still cheap."
:::

:::qa
Explain Little's law with numbers.
---
Say: "L equals lambda times W: average items in the system equals arrival rate times average time inside. At 200 requests per second and half a second each, 100 are in flight. If a slowdown stretches time to 2 seconds, 400 are in flight with no traffic change — which is why queues fill during slowdowns."
:::

:::qa
Load shedding or queueing: which and when?
---
Say: "Queueing absorbs short bursts, but sustained overload turns queueing into delay past deadlines. Shedding rejects excess early with 429 or 503 and Retry-After, protecting the work already accepted. I shed low-priority and expired work first, at the edge, before expensive processing."
:::

:::qa
What is a poison message and how does a DLQ help?
---
Say: "A poison message fails every attempt — bad payload or a bug on one input — and blocks healthy messages behind it. After a capped number of attempts it moves to a dead-letter queue with its error context, the main queue flows again, and we alert on DLQ depth and oldest-message age so nothing parks silently."
:::

:::qa
How do you replay a DLQ safely?
---
Say: "Fix the root cause first, or messages poison again. The consumer must be idempotent because a message may have partially succeeded. Then redrive at a limited rate the spare capacity absorbs, watch errors and lag, and discard messages that are stale rather than replaying everything blindly."
:::

## Problems

Official docs behind this course:

1. [SQS dead-letter queues (AWS)](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)
2. [SQS visibility timeout (AWS)](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html)
3. [503 Service Unavailable (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/503)
4. [Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
5. [429 Too Many Requests (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429)
6. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

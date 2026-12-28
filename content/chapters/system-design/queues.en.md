---
title: Queues
slug: queues
section: system-design
description: "A queue is order slips on a spike: producers leave, workers pull, and a slip reappears if its worker vanishes. Drain math, visibility timeout, FIFO versus standard, and depth-based autoscaling."
tags: [queue, backlog, visibility-timeout, fifo]
code: java
interview:
  prompt: "A report API takes 30 seconds per export and traffic spikes 10x at month end. In 90 seconds, design the queue, size the workers, and handle a worker crash."
  junior: "We will put export jobs in a message queue and workers will process them in background. The API will respond quickly and users can download the report when it is ready."
  senior: "The API stores the job, enqueues it, and returns 202 immediately; the wait moves to a measurable backlog. If 3,000 jobs arrive and workers finish 50 per second, drain time is 60 seconds, so I autoscale on queue depth and oldest-message age. Visibility timeout must exceed job time, consumers are idempotent for redelivery, and poison jobs go to a dead-letter queue."
---

## Why it matters

At a busy food counter, the cashier does not cook. The cashier writes your order on a slip, pins it on a spike, and takes the next customer. Cooks pull slips at their own pace. A message queue is that spike: the producer leaves work and walks away, and consumers pull it when they are ready.

Without it, an API generating a PDF makes the user wait for the slow job, and a spike exhausts request threads. With a queue, the API returns `202 Accepted` once the broker stores the job, and workers drain the backlog behind it. The interviewer listens for drain math, redelivery, and scaling limits. Where you'll see this in a real job: exports, emails, image processing, and every slow job behind a fast API.

## Definition

A message queue is a durable buffer between producers, which enqueue messages, and consumers, which receive, process, and then delete (acknowledge) them. Queue depth is how many messages are waiting. The queue does not make a job faster; it moves the wait from the user's request into the buffer, where you can measure and scale against it.

Tiny example: 300 export jobs arrive at once and the worker pool finishes 25 jobs per second. With no new arrivals, the backlog drains in 300 / 25 = 12 seconds. The producer answered in milliseconds; the last job still waited about 12 seconds. Both facts matter, and a good design states both.

### Queue versus log or stream

These are different consumption models, not just products. In a queue, competing consumers share the work: each message goes to one consumer and is deleted after acknowledgement, so a late joiner sees only new work. In a log or stream (you will learn this in the kafka-streams chapter), messages are retained in order, each consumer group keeps its own offset, and a new group can replay old messages. Some products blur the line, so name the model — work distribution or replayable history — before naming a product.

### Standard versus FIFO queues

| Row | Standard queue | FIFO queue | Log / stream |
| --- | --- | --- | --- |
| Ordering | Best effort; messages can arrive out of order | Ordered within a message group | Ordered within a partition |
| Who gets a message | One competing consumer | One competing consumer | Every consumer group, at its own offset |
| After success | Deleted on acknowledgement | Deleted on acknowledgement | Retained until the retention limit |
| Throughput shape | Scales wide; many parallel consumers | Capped by group parallelism; one group is one lane | Parallelism capped by partition count per group |
| Replay | No; deleted work is gone | No | Yes, by moving the offset back |
| When to use | Independent jobs: emails, exports, thumbnails | Per-account or per-order steps that must stay in sequence | Event history several readers must each see in full |
| Common pitfall | Assuming order or exactly-once delivery | One global group serializing everything | Treating it as a job queue and never advancing offsets |

Which one should you pick? Default to a standard queue for independent jobs. Choose FIFO only when order inside a named group is a real requirement, and keep groups small and many — per account, not one group for the whole system. Choose a log when several readers each need the full history or replay.

FIFO orders inside one group, not across groups, and a retried message can still process twice: "ordered" never means "exactly once" (the delivery-guarantees chapter).

### Visibility timeout and redelivery

When a consumer receives a message, the broker hides it from other consumers for a visibility timeout, say 30 seconds. If the consumer deletes it in time, the job is done. If the consumer crashes, or simply takes longer than 30 seconds, the message becomes visible again and another consumer receives it. That redelivery is the safety net — and the source of duplicates.

Too short, and a healthy slow worker loses its message to a second worker; both run the job. Too long, and a crashed worker's job waits the full timeout before retry. Set it above normal high-percentile job time, extend it with a heartbeat for long jobs where supported, and make the handler idempotent.

### Scaling consumers, and its limits

Adding consumers raises drain rate only until something else saturates. Each worker here finishes 5 jobs per second (200 ms per job), so 5 workers drain 25 per second and 20 workers would drain 100 per second — unless the database behind them accepts only 60 writes per second. Past 12 workers (60 / 5), extra workers mostly wait on the database and can make its latency worse. Ordering is another ceiling: one FIFO group or one log partition is one lane, however many consumers you add. Scale consumers against the downstream limit, not against hope.

Depth alone misleads as an autoscaling signal: 600 fresh messages draining fast may be healthier than 50 whose oldest waited ten minutes. Scale on backlog per worker plus oldest-message age. A target of 50 waiting per worker turns depth 600 into 12 workers — here also the database ceiling. Alert on oldest age; that is the wait a user feels.

### Poison messages, a preview

A poison message fails every time: malformed payload, deleted account, one data shape triggering a bug. Unbounded, it is redelivered forever. The guard is a maximum receive count — after, say, 5 failed receives, the broker moves it to a dead-letter queue (DLQ) while healthy messages flow. Full handling comes in the backpressure-dlq chapter; here, retries must be bounded and failures visible.

### Failure modes and their mitigations

**Worker crash mid-job.** The message is never deleted, the visibility timeout expires, and another worker retries it. Mitigation: idempotent handlers, because the first worker may have finished the side effect before crashing.

**Visibility timeout shorter than the job.** A 40-second job with a 30-second timeout is delivered twice and runs concurrently. Mitigation: timeout above normal processing time, heartbeat extension, and idempotency.

**Arrivals above drain rate.** If 25 jobs per second arrive and workers drain 25 per second, the backlog never shrinks; above that it grows until retention or memory limits bite. Mitigation: scale consumers to the downstream ceiling, then apply backpressure or rate limiting at the producer.

**Poison message loop.** One bad message is received, fails, and returns forever. Mitigation: maximum receive count into a DLQ, with an alarm on DLQ depth.

**One hot FIFO group.** Every message shares one group key, so processing serializes and throughput collapses to one lane. Mitigation: group by the entity that truly needs order, such as account id.

**Depth-only autoscaling.** The fleet scales on a large but fresh backlog, or ignores a small stale one. Mitigation: combine depth per worker with oldest-message age, and cap by downstream capacity.

## Example

### Estimation: drain time is a net rate

Drain time is depth divided by the net rate, which subtracts continuing arrivals. A 300-job backlog at 25 per second clears in 12 seconds if arrivals stop, in 20 seconds if 10 per second keep arriving (net 15), and never if 25 per second keep arriving (net zero). A queue absorbs a burst; it does not fix sustained overload.

Real queue configuration, SQS-style, looks like this. This page does not run a broker, so treat the fence as copy-ready configuration, not a live result.

```yaml
queue:
  name: exports-jobs
  visibility_timeout_sec: 30
  message_retention_sec: 345600
  redrive_policy:
    dead_letter_target: exports-jobs-dlq
    max_receive_count: 5
```

### Drain math in code

This program computes drain time for the three arrival rates above. Guess the middle answer before reading the output.

```java QueueDrainDemo.java run
// Drain time depends on the net rate: drain minus arrivals.
public class QueueDrainDemo {
    static void report(int depth, int drainPerSec, int arrivalsPerSec) {
        int net = drainPerSec - arrivalsPerSec;
        if (net <= 0) {
            System.out.println("arrivals " + arrivalsPerSec
                + "/s: never drains (net " + net + "/s)");
        } else {
            int seconds = (depth + net - 1) / net; // ceil division
            System.out.println("arrivals " + arrivalsPerSec
                + "/s: drains in " + seconds + "s");
        }
    }

    public static void main(String[] args) {
        report(300, 25, 0);
        report(300, 25, 10);
        report(300, 25, 25);
    }
}
```

**Expected output**

```output
arrivals 0/s: drains in 12s
arrivals 10/s: drains in 20s
arrivals 25/s: never drains (net 0/s)
```

The second program shows a visibility timeout shorter than the job. Worker A receives the job at t=0 and needs 40 seconds; the timeout is 30.

```java VisibilityDemo.java run
// A job slower than its visibility timeout is delivered twice.
public class VisibilityDemo {
    public static void main(String[] args) {
        int visibilitySec = 30;
        int jobSec = 40;
        int deliveries = jobSec > visibilitySec ? 2 : 1;
        System.out.println("worker A receives job at t=0");
        if (deliveries == 2) {
            System.out.println("t=" + visibilitySec
                + ": still running, message visible again");
            System.out.println("worker B receives the same job");
        }
        System.out.println("deliveries=" + deliveries);
        System.out.println("side effects without idempotency=" + deliveries);
        System.out.println("side effects with idempotency=1");
    }
}
```

**Expected output**

```output
worker A receives job at t=0
t=30: still running, message visible again
worker B receives the same job
deliveries=2
side effects without idempotency=2
side effects with idempotency=1
```

## Dry run

First program: depth 300, drain 25 per second. With no arrivals the net rate is 25, and ceil(300 / 25) is 12 seconds. With 10 arrivals per second the net rate falls to 15, and 300 / 15 is exactly 20 seconds. With 25 arrivals per second the net rate is 0, the guard catches it, and the program reports that the backlog never drains instead of dividing by zero.

Second program: the job needs 40 seconds but reappears after 30, so deliveries is 2 and B starts while A still runs. Without idempotency both apply the side effect; with a check keyed on job id, the second run is skipped and side effects stay 1.

## Common mistakes

- Telling the client the job is completed when the queue has only accepted it; `202 Accepted` means stored, not done.
- Assuming a standard queue preserves order, or that FIFO ordering also means exactly-once processing.
- Setting the visibility timeout below normal job time, then blaming the broker for duplicates.
- Writing a non-idempotent handler under at-least-once delivery.
- Scaling consumers past the downstream database or single-group ordering ceiling.
- Autoscaling on depth alone while the oldest message quietly ages, and retrying poison messages with no receive limit or DLQ.

## Summary

- **A queue moves the wait.** Producers return `202 Accepted` after the broker stores the job; consumers drain at their own pace, and the last job's wait is part of the design.
- **Drain time is a net rate.** 300 jobs at 25 per second drain in 12 seconds with no arrivals, 20 seconds with 10 arrivals per second, and never at 25 arrivals per second.
- **Queue is not log.** A queue distributes each message to one consumer and deletes it on acknowledgement; a log retains messages for every group to read and replay.
- **Visibility timeout trades duplicates against recovery.** Too short duplicates slow jobs, too long delays crash recovery; idempotent handlers make redelivery safe either way.
- **Scaling has ceilings.** Downstream capacity and per-group ordering cap useful consumers; scale on backlog per worker plus oldest-message age, and bound poison retries into a DLQ.

Next, the delivery-guarantees chapter asks what redelivery really promises: at-most-once, at-least-once, and why exactly-once is a consumer property, not a broker feature.

## Practice

1. A backlog holds 900 jobs. Workers drain 30 jobs per second while 15 new jobs per second keep arriving. How long until the backlog clears?

:::answer
Net rate is 30 - 15 = 15 jobs per second, so 900 / 15 = 60 seconds. Ignoring arrivals would wrongly promise 30 seconds.
:::

2. Each worker finishes 4 jobs per second and traffic needs 72 jobs per second, but the database accepts only 48 writes per second. How many workers are useful, and what happens to the queue?

:::answer
72 / 4 = 18 workers would match traffic, but the database caps useful workers at 48 / 4 = 12. Drain tops out at 48 per second, so the backlog grows by 72 - 48 = 24 jobs per second until arrivals drop, the database scales, or producers are rate-limited.
:::

3. A job's normal processing time is 35 seconds and the visibility timeout is 20 seconds. What happens, and what two changes fix it?

:::answer
Every job becomes visible again at t=20 while still running, so a second worker receives and runs it concurrently. Raise the timeout above normal processing time (or extend it with a heartbeat), and make the handler idempotent so any remaining duplicate delivery has no duplicate side effect. The cost of a longer timeout is slower recovery when a worker truly crashes.
:::

4. A team puts every order into one FIFO message group "to be safe" and throughput collapses. What went wrong, and what is the fix?

:::answer
Ordering is per group, so one global group is one serial lane; consumers cannot parallelize across it. Group by the entity that needs sequence, such as account or order id, so independent entities process in parallel while each entity's steps stay ordered.
:::

## Interview Q&A

:::qa
What does the producer actually wait for when it uses a queue?
---
Say: "Only for the broker to durably store the message and acknowledge it, not for a consumer to finish the job. That is why the API can return 202 Accepted quickly. The client then polls a status endpoint or receives a callback when the job completes."
:::

:::qa
How do you compute drain time, and when does a queue never drain?
---
Say: "Drain time is depth divided by the net rate, drain rate minus arrival rate. Three hundred jobs at 25 per second with 10 arrivals per second is 300 over 15, so 20 seconds. If arrivals match or exceed the drain rate, the backlog never clears; the queue absorbs bursts, not sustained overload."
:::

:::qa
Queue or log: how do you choose?
---
Say: "A queue distributes work: each message goes to one competing consumer and is deleted on acknowledgement. A log retains messages, each consumer group tracks its own offset, and replay is possible. I pick a queue for jobs done once by whoever is free, and a log when several readers each need the full history."
:::

:::qa
What does the visibility timeout do, and how do you set it?
---
Say: "Receiving a message hides it for the timeout; deleting it acknowledges success, and expiry makes it visible for redelivery. I set it above normal processing time and extend it for long jobs, because too short duplicates healthy work and too long delays crash recovery. Either way the handler is idempotent."
:::

:::qa
How do you autoscale consumers?
---
Say: "On backlog per worker plus the age of the oldest message, because depth alone hides how long users wait. I cap the fleet at the downstream ceiling — database write capacity or per-group ordering — since workers past that ceiling only queue up inside the database instead."
:::

## Problems

Official docs behind this chapter:

1. [Amazon SQS Developer Guide](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
2. [SQS visibility timeout](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html)
3. [SQS FIFO queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html)
4. [SQS dead-letter queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)
5. [HTTP 202 Accepted (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/202)
6. [Redis Streams](https://redis.io/docs/latest/develop/data-types/streams/)

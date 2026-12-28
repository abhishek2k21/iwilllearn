---
title: Notification system
slug: notification-system
section: system-design
description: "20M events a day on 2 channels each is about 460 jobs/s; idempotency keys stop duplicate sends, and exactly-once delivery is a promise no honest design makes."
tags: [notification, dedup, queue]
code: java
interview:
  prompt: "OTPs are stuck behind a marketing campaign and some users got the same SMS twice. In 90 seconds: how do you prioritise, deduplicate and retry without promising exactly-once?"
  junior: "Put all notifications in one queue and retry each send until the provider confirms. That keeps order simple and should give exactly-once delivery."
  senior: "Split events into per-channel jobs in priority lanes with reserved urgent capacity, so OTPs bypass bulk; average load is about 460 jobs/s but a campaign peaks near 2,800 jobs/s. Check preferences again at send time, enforce per-channel and per-user rate limits, and deduplicate with idempotency keys kept 7 days, about 28 GB here. Retry transient provider failures with backoff and jitter into a dead-letter queue, share dedup keys across provider failover, and admit a crash after sending can still duplicate, so exactly-once is not promised."
---

## Why it matters

One event, like an order shipped or a password reset, must reach a user on the right channel, once, without spamming them. The traps are quiet ones: a retry sends the same SMS twice, a marketing blast delays an OTP, or a user who opted out still gets messages. Where you'll see this in a real job: OTP and alert pipelines, order updates, and any system that talks to push, SMS, and email providers.

## Definition

Think of a post room in a big office. Letters arrive with a name and a type: urgent, normal, bulk. The post room checks each person's delivery choices, puts urgent letters in a fast tray, and stamps every letter with a unique number so the same letter is never sent twice. A notification system is that post room for software: producers submit events, the system turns each event into per-channel jobs based on user preferences, queues them by priority, and workers deliver them through external providers for push, SMS, and email.

### Requirements first

Functional: accept an event for a user; deliver on push, SMS, or email based on the user's preferences and opt-outs; support templates with per-user values; report delivery status back; respect quiet hours for non-urgent messages.

Non-functional: urgent messages like OTPs go out in seconds; bulk campaigns must not delay urgent traffic; the same event must not be delivered twice because of retries; provider failures must not lose messages. The honest limit: at-least-once attempts with duplicate suppression, not exactly-once delivery.

### Estimation, with the math shown

Assume 20 million events a day, and each event goes to 2 channels on average after preference filtering.

| Item | Math | Result |
| --- | --- | --- |
| Delivery jobs per day | 20M events × 2 channels | 40M jobs/day |
| Average job rate | 40M / 86,400 s | about 460 jobs/s |
| Campaign peak | 10M jobs in 1 hour | about 2,800 jobs/s |
| SMS share | 10% of jobs | 4M SMS/day, about 46/s average |
| Dedup keys per day | 40M keys × about 100 bytes | about 4 GB/day |
| Dedup store, 7-day TTL | 4 GB × 7 | about 28 GB |

Average load is small; the shape is the problem. A campaign bursts to about 6 times the average rate, SMS providers cap rate and charge per message, and an OTP cannot wait behind a marketing blast.

### From event to jobs: preferences and opt-out

The producer sends one event: user, type, template data, and an idempotency key. The system reads the user's preferences from a shared store: which channels are on, which categories they opted out of, and their quiet hours and timezone. It then creates one job per allowed channel. If push and email are on and SMS is off, one event becomes 2 jobs and no SMS job exists at all.

Check preferences twice: when the job is created, and again just before sending. A user may opt out while a campaign job waits in the queue, and the second check is what honours that. Security or legally required messages may bypass marketing opt-outs, but only as an explicit per-category decision. Preferences must live in a shared store, not in one server's memory, or another server will ignore the opt-out.

### Dedup: idempotency keys

Duplicates come from everywhere: the producer retries after a timeout, a worker crashes after sending but before recording, a provider webhook arrives twice. The defence is an idempotency key: a unique id for one intended delivery, typically event id plus channel, stored in a dedup table with a unique constraint. The worker claims the key before sending; if the key already exists, the job is a duplicate and is skipped. Keys expire after a window, here 7 days, to bound storage.

Now the honesty part. Exactly-once delivery across an external provider is not achievable in general: if the worker sends the SMS and crashes before recording that fact, the retry cannot know whether the first send happened. What you can build is at-least-once attempts plus duplicate suppression: dedup keys on your side, and passing the idempotency key to the provider when the provider supports it, so the provider can drop its own duplicates. Anyone promising exactly-once end to end is hiding this crash window.

### Priority queues and per-channel rate limits

One queue for everything means a 10M-job campaign buries OTPs. Use separate queues or priority lanes: urgent (OTP, security), normal (order updates), and bulk (marketing, digests), with workers reserved for urgent traffic so bulk cannot consume all capacity. Within bulk, fairness stops one campaign starving smaller senders, and aging means low priority is not never.

Each channel also has its own limits. SMS providers cap sends per second and charge per message; email providers throttle to protect sender reputation; push services cap per app. So rate-limit per channel, and also per user: a cap like 5 SMS per user per hour stops a bug from sending one person 100 messages. When a limit is hit, jobs wait in the queue; they are not dropped, and urgent jobs should have their own reserved allowance.

### Provider failure, retry, and status

Providers fail: timeouts, 5xx errors, rate-limit rejections. Retry with exponential backoff and jitter, a few attempts over minutes, then move the job to a dead-letter queue for inspection instead of retrying forever. Permanent failures, like invalid numbers or dead push tokens, are not retried; dead tokens are deleted. If one provider is down, a second provider for the same channel can take over, but only if dedup keys are shared, or failover becomes a duplicate machine.

Delivery status comes back through provider webhooks, which can also duplicate or arrive out of order. Store status per job and only move it forward: queued, sent, delivered, failed. Provider "delivered" means handed to the carrier or device service, not read by a human.

### Trade-offs in production

| Point | One shared queue | Priority lanes per channel |
| --- | --- | --- |
| How | All jobs in arrival order | Urgent, normal, bulk lanes; limits per channel |
| OTP during campaign | Waits behind millions of bulk jobs | Reserved workers send it in seconds |
| Cost control | Weak; SMS bursts hit provider caps | Per-channel and per-user limits smooth spend |
| Complexity | Simple to build | More queues, fairness, and tuning |
| Main risk | Urgent traffic starved | Bulk starved if lanes are misconfigured |

Fair pick here: priority lanes with reserved urgent capacity, per-channel rate limits, and aging so bulk still drains.

### Failure modes

- Producer retries an event: the same idempotency key produces the same jobs, and the dedup table drops the second copy.
- Worker crashes after sending, before recording: a retry may send again. Dedup keys plus provider-side idempotency shrink this window but cannot remove it; that is why exactly-once is not promised.
- SMS provider down: jobs wait with backoff, urgent traffic fails over to a second provider if available, and the queue absorbs the backlog instead of losing messages.
- Campaign burst: bulk lanes slow down under rate limits while urgent lanes keep their reserved capacity; senders see delay, not failure.
- User opts out mid-campaign: the send-time preference check drops queued jobs for that user and channel.
- Bad template data: jobs fail validation before queueing, so one broken event cannot poison workers or send half-filled messages.

## Example

An order-shipped event arrives with an idempotency key. Preferences allow push and email, not SMS, so two jobs are created in the normal lane. Workers claim the dedup keys, check preferences again, respect the channel rate limit, and send through the providers.

:::diagram
title: One event becomes per-channel jobs by preference
caption: The event is checked against shared preferences, split into one job per allowed channel, queued by priority, deduplicated by idempotency key, and sent through each channel provider.
lane: producer | preference check | priority queue | workers | providers
:::

```json
{
  "eventId": "evt_7",
  "userId": "u42",
  "type": "order_shipped",
  "priority": "normal",
  "idempotencyKey": "order_991_shipped"
}
```

This program filters channels by preference, deduplicates by idempotency key per channel, and re-checks opt-out at send time. The same event arriving twice sends once.

```java DedupDispatcher.java run
import java.util.HashSet;

public class DedupDispatcher {
    static HashSet<String> sentKeys = new HashSet<>();
    static boolean smsOptedOut = true; // user turned SMS off

    static void dispatch(String eventId) {
        String[] channels = {"push", "sms", "email"};
        for (String channel : channels) {
            if (channel.equals("sms") && smsOptedOut) {
                System.out.println(eventId + " sms: skipped, opted out");
                continue;
            }
            String key = eventId + ":" + channel;
            if (!sentKeys.add(key)) {
                System.out.println(eventId + " " + channel + ": duplicate, dropped");
                continue;
            }
            System.out.println(eventId + " " + channel + ": sent");
        }
    }

    public static void main(String[] args) {
        dispatch("evt_7");
        dispatch("evt_7"); // producer retry, same event id
        dispatch("evt_8");
        System.out.println("unique sends: " + sentKeys.size());
    }
}
```

**Expected output**

```output
evt_7 push: sent
evt_7 sms: skipped, opted out
evt_7 email: sent
evt_7 push: duplicate, dropped
evt_7 sms: skipped, opted out
evt_7 email: duplicate, dropped
evt_8 push: sent
evt_8 sms: skipped, opted out
evt_8 email: sent
unique sends: 4
```

Two events, two allowed channels each: 4 unique sends, and the retry added none.

The second program drains one minute of queue with priority order and per-channel limits: push allows 3, SMS allows 1, email allows 2 in the window. Urgent jobs go first; jobs over a channel limit wait for the next window instead of being dropped.

```java PriorityRateLimiter.java run
import java.util.HashMap;

public class PriorityRateLimiter {
    public static void main(String[] args) {
        // Each job: name, priority (1 = urgent, 2 = bulk), channel
        String[][] jobs = {
            {"digest1", "2", "email"},
            {"otp1", "1", "sms"},
            {"digest2", "2", "email"},
            {"promo1", "2", "sms"},
            {"otp2", "1", "sms"},
            {"digest3", "2", "email"}
        };
        HashMap<String, Integer> limit = new HashMap<>();
        limit.put("push", 3);
        limit.put("sms", 1);
        limit.put("email", 2);
        HashMap<String, Integer> used = new HashMap<>();

        // Stable sort by priority: urgent first, arrival order kept inside a lane
        java.util.Arrays.sort(jobs, (a, b) -> a[1].compareTo(b[1]));

        for (String[] job : jobs) {
            String channel = job[2];
            int count = used.getOrDefault(channel, 0);
            if (count < limit.get(channel)) {
                used.put(channel, count + 1);
                System.out.println(job[0] + " (" + channel + "): sent");
            } else {
                System.out.println(job[0] + " (" + channel + "): deferred, channel limit");
            }
        }
    }
}
```

**Expected output**

```output
otp1 (sms): sent
otp2 (sms): deferred, channel limit
digest1 (email): sent
digest2 (email): sent
promo1 (sms): deferred, channel limit
digest3 (email): deferred, channel limit
```

Note the honest flaw this shows: otp2 is urgent but still deferred, because the SMS limit is shared. Production systems reserve part of each channel limit for urgent traffic.

## Dry run

In the first program, evt_7 creates push and email jobs; SMS is skipped because the user opted out. The retry of evt_7 finds both keys, `evt_7:push` and `evt_7:email`, already in the set, so both are dropped as duplicates. evt_8 is new and sends on push and email again, giving 4 unique sends from 3 dispatch calls. In the second program, sorting by priority puts otp1 and otp2 first, then the bulk jobs in arrival order. The SMS limit of 1 lets otp1 send and defers otp2 and promo1; the email limit of 2 lets digest1 and digest2 send and defers digest3. Deferred jobs wait for the next window; none are dropped.

## Common mistakes

- Promising exactly-once delivery. A crash between sending and recording makes duplicates possible; promise at-least-once with dedup keys instead.
- Checking preferences only when the job is created. A user who opts out while the job waits still gets the message; check again at send time.
- One FIFO queue for OTPs and marketing. A campaign burst buries urgent traffic; use priority lanes with reserved urgent capacity.
- No per-user rate limit, so one bug sends a person 100 SMS messages and a large bill.
- Retrying permanent failures forever. Invalid numbers and dead push tokens should fail fast, be cleaned up, and land in a dead-letter queue after limited retries for temporary errors.
- Storing preferences or dedup keys in one server's memory. Another server will ignore the opt-out and resend duplicates; both belong in shared stores.

## Summary

- At 20M events a day on 2 channels each, expect about 40M jobs a day, about 460 jobs/s on average, and campaign bursts near 2,800 jobs/s.
- One event becomes one job per allowed channel, and preferences plus opt-outs are checked at creation and again at send time.
- Idempotency keys, event plus channel, in a shared dedup store drop retries; exactly-once across external providers is not an honest promise.
- Priority lanes with reserved urgent capacity keep OTPs fast during bulk campaigns, and per-channel plus per-user rate limits control cost.
- Provider failures retry with backoff and jitter, permanent failures stop fast, and exhausted jobs go to a dead-letter queue.

Next chapter is file storage, about storing and serving large files that do not belong in a database.

## Practice

1. A system gets 30M events a day, averaging 3 channels per event after preferences. Estimate jobs per day and average jobs/s. A campaign adds 18M jobs in 2 hours; what rate is that?

:::answer
Jobs per day: 30M × 3 = 90M. Average rate: 90M / 86,400 s is about 1,040 jobs/s. The campaign rate is 18M / 7,200 s = 2,500 jobs/s on top of normal traffic, which is why bulk lanes and rate limits must absorb bursts without delaying urgent jobs.
:::

2. Events arrive with ids 11, 12, 11, 13, 12. Each event sends on push and email. With dedup by event plus channel, how many unique sends happen, and how many arrivals are dropped?

:::answer
Unique events are 11, 12, and 13, so unique sends are 3 × 2 = 6. The repeated 11 and repeated 12 are duplicates on both channels, so 2 arrivals are dropped as duplicate events, covering 4 duplicate channel jobs.
:::

3. An SMS provider allows 100 messages/s, and a campaign wants to send 900,000 SMS. How long does the campaign take at the provider limit, and what happens to OTPs during it in a well-built system?

:::answer
Time: 900,000 / 100 = 9,000 seconds, which is 2.5 hours. OTPs should not wait behind the campaign: urgent traffic uses its own lane with reserved capacity and a reserved share of the SMS limit, so OTPs still go out in seconds while bulk SMS drains at the remaining rate.
:::

## Interview Q&A

:::qa
How do you prevent duplicate notifications?
---
Each intended delivery gets an idempotency key, event plus channel, claimed in a shared dedup store before sending. Producer retries and duplicate webhooks hit the existing key and are dropped. Where the provider supports it, the same key is passed to the provider too.
:::

:::qa
Can you guarantee exactly-once delivery?
---
Not across an external provider. If a worker sends and crashes before recording, the retry cannot know the first send happened. The honest design is at-least-once attempts with dedup keys on both sides, which makes duplicates rare rather than impossible.
:::

:::qa
How do OTPs stay fast during a marketing campaign?
---
Urgent, normal, and bulk traffic use separate priority lanes, with workers and a share of each channel rate limit reserved for urgent jobs. Bulk jobs wait and drain at the remaining rate instead of blocking OTPs.
:::

:::qa
How do user preferences and opt-outs work?
---
Preferences live in a shared store and decide which channel jobs an event creates. They are checked again at send time, so opting out while a job waits still stops it. Categories that bypass marketing opt-out, like security alerts, are explicit product decisions.
:::

:::qa
What happens when a provider is down?
---
Jobs stay queued and retry with exponential backoff and jitter. Permanent failures, like invalid numbers or dead push tokens, stop fast and are cleaned up. After limited retries, jobs go to a dead-letter queue, and a second provider can take over if dedup keys are shared.
:::

:::qa
Why rate-limit per channel and per user?
---
Providers cap send rates and charge per message, especially SMS, so per-channel limits protect cost and sender reputation. Per-user caps stop a bug from sending one person 100 messages. Jobs over a limit wait in queue rather than being dropped.
:::

## Problems

Official references on queues, dedup, and rate limiting behind this design:

1. [Amazon SQS FIFO queues and deduplication](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html)
2. [Amazon SNS push and SMS](https://docs.aws.amazon.com/sns/latest/dg/welcome.html)
3. [PostgreSQL unique constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
4. [Redis rate limiting patterns](https://redis.io/docs/latest/develop/use/patterns/rate-limiting/)
5. [HTTP 429 Too Many Requests (RFC 6585)](https://www.rfc-editor.org/rfc/rfc6585.html)
6. [MDN Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)

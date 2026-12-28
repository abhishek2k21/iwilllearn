---
title: Observability
slug: observability
section: system-design
description: "Metrics, logs, and traces; cardinality, sampling, RED vs USE, and SLO error budgets with burn-rate alerting."
tags: [logs, metrics, slo]
code: java
interview:
  prompt: "Checkout errors are intermittent and nobody can say which hop fails. In 90 seconds: what do metrics, traces and logs each answer, and how do you avoid drowning in cardinality?"
  junior: "Log every request with user_id, add user_id as a metric label, sample 1% of traces and alert on any error log so nothing is missed."
  senior: "Metrics detect and page, traces locate the slow or failing hop, logs explain one event, and exemplars connect a spike to a request. Keep labels bounded: 20 endpoints x 4 methods x 5 status classes is 400 series, but a user_id label for 100,000 users makes 40,000,000. Use tail sampling to keep errors and slow traces, propagate trace ids across HTTP and messages, redact secrets, and page on error-budget burn: 99.95% over 2,000,000 requests allows only 1,000 failures."
---

## Why it matters

A hospital ward is the picture. The vitals chart shows numbers over time — worsening or not. Nurse notes record what happened at 3 a.m. The patient file follows one person through every department, showing where they waited. An alarm for every cough teaches staff to ignore alarms; "deteriorating fast" saves lives.

Production needs the same views/alarm discipline — dashboards, on-call pages, debugging when it breaks.

## Definition

**Observability** is understanding internal state from emitted signals: **metrics** (numbers over time), **logs** (timestamped event records), **traces** (one request across services). Example: error rate jumped to 1.44%, a log line says one payment timed out, the trace shows the database span took 420 ms of 500 ms.

### The three pillars, and exemplars

**Metrics** are aggregated numbers: request/error count, latency histogram. Cheap to store, fast to query: "is something wrong, how bad?" Aggregation throws individual events away, so they cannot say what happened to one user.

**Logs** are per-event records. Structured logs — JSON fields (`level`, `service`, `trace_id`, `status`, `latency_ms`), not free text — machines can filter/count. They answer "what happened in this call?" Volume is expensive; you cannot keep everything forever.

**Traces** connect one request's spans (timed operations) across services: "which hop was slow/failed?" They work only if every service propagates the same trace id (usually W3C `traceparent`) and stamps it into logs. That **correlation id** jumps from log line to full journey.

**Exemplars** link metrics to traces: a histogram bucket stores one example trace id from it. On a p99 spike, the exemplar takes you to a real slow trace, not a blind search. Metrics detect, exemplars point, traces/logs explain.

### Cardinality: the label that eats the metrics system

A metric series is one unique combination of label values. Labels like `endpoint`, `method`, and `status` are bounded: 20 endpoints × 4 methods × 5 status classes = 400 series. Add a label with unbounded values — `user_id` with 100,000 users — and the same metric becomes 400 × 100,000 = 40,000,000 series. Every series costs memory and indexing in the metrics system, multiplied again by instances and by histogram buckets. This is **cardinality explosion**, and it can take down the monitoring system during the very incident you need it for.

Rule: labels are bounded dashboard dimensions; per-user detail belongs in logs/traces. Before adding a label, multiply out the series count aloud.

### RED vs USE

Two checklists keep dashboards honest. **RED**, for request-driven services: **Rate** (requests per second), **Errors** (failed requests per second or ratio), **Duration** (latency distribution, as percentiles). If a service serves requests, these three are its vital signs.

**USE**, for resources such as CPU, memory, disk, and connection pools: **Utilization** (how busy), **Saturation** (how much work is queued waiting), **Errors** (failed operations). Saturation is the one people forget: a thread pool at 100% utilization with a growing queue is already hurting users, even before errors appear. RED tells you users are suffering; USE helps find which resource is the cause.

Use percentiles, not averages: 99 requests at 20 ms and 1 at 2,000 ms average about 40 ms, while p99 exposes the tail users hit.

### Sampling: head vs tail

Storing every trace at high volume is too expensive, so sampling. **Head sampling** decides at request start, outcome unknown: keep random 1%. Simple/cheap, but blind — rare failures sample at the same 1% as healthy traffic.

**Tail sampling** decides after the request, outcome known: keep all error/slow traces plus a small healthy baseline. Spans buffer until the decision — collector memory/complexity cost.

The math shows why it matters. At 20,000 requests per second with a 0.1% error rate, there are 20 error traces per second. Head sampling at 1% keeps 200 traces per second but only about 0.2 error traces per second — roughly one kept error every five seconds, and the specific failure you are debugging is probably gone. Tail sampling keeping all 20 errors plus 1% of the 19,980 healthy requests stores about 20 + 200 = 220 traces per second: nearly the same volume, but every failure is present. Sampling is a budget decision; spend the budget on the interesting traces.

### SLOs, error budgets, and burn-rate alerts

An **SLI** is the measured ratio (successful/total). An **SLO** is the target (99.9% over 30 days). **Error budget** is allowed failure: 99.95% over 2,000,000 requests gives 0.05% × 2,000,000 = 1,000 failures. An **SLA** is the external contract; alert on the internal SLO before it breaks.

**Burn rate** is how fast budget is spent versus the allowed pace. Burn 1 spends a 30-day budget in exactly 30 days. Burn 14.4 for 1 hour consumes 14.4 × 1 ÷ (30 × 24) = 2% of the month's budget in that hour — a page. Burn 6 for 6 hours consumes 6 × 6 ÷ 720 = 5% — also a page, on a slower fuse. Multi-window alerts check a long window (is the burn real?) and a short one (is it still happening?), so paging stops when the incident stops.

This answers **alert fatigue**. Paging on every error line/arbitrary CPU line trains on-call to ignore pages, including the real one. Page on budget-burning symptoms; ticket causes. Every page actionable — "wait and see" wakes nobody.

### Structured logging and correlation, done safely

Each log line is a structured event: timestamp, level, service, trace/span id, short message, debug fields. Propagate the trace id across every hop/async work (queue messages), or the trace breaks where the system gets interesting.

Two cautions: logs are a data store — never log passwords/tokens/sensitive data; mind request bodies. Volume is cost: production debug logging, or one failure logged at every layer, multiplies storage and hides the original. Log once, with context/trace id.

### Trade-offs

| Row | Metrics | Logs | Traces |
| --- | --- | --- | --- |
| Question answered | Is it wrong, how bad, since when? | What happened in this event? | Which hop was slow or failed? |
| Cost shape | Cheap per series; cardinality is the risk | Expensive at volume; retention is the lever | Expensive unsampled; sampling is the lever |
| Alerting fit | Page on burn rate from metrics | Never page per log line | Clue for debugging, not an alert source |
| Weakness | Aggregation hides individuals | No journey across services alone | Useless if ids are not propagated |
| Common pitfall | `user_id` as a label | Free-text logs, secrets in logs | 100% sampling, or head-sampling away errors |

Pick all three, each for its question: metrics detect/page, exemplars connect spike to request, traces locate the hop, logs explain the event.

### Failure modes and their mitigations

**Cardinality explosion.** A `user_id` or `order_id` label multiplies series into the tens of millions and the metrics system falls over. Mitigation: bounded labels only; multiply out series counts before adding a label; put identifiers in logs and traces.

**Alert fatigue.** Pages fire for log lines and arbitrary thresholds until on-call stops trusting them. Mitigation: page on multi-window error-budget burn, ticket the causes, and delete or demote alerts nobody acts on.

**Head sampling discards the incident.** A 1% head sample keeps almost none of a rare failure mode. Mitigation: tail sampling that keeps errors and slow traces, or at minimum a higher sample on error paths.

**Broken correlation.** One service does not propagate `traceparent`, so traces end mid-journey and logs cannot be joined. Mitigation: propagate ids through HTTP headers and message metadata, and test the full journey, not one service.

**Logs leak secrets or drown the signal.** Tokens in log lines, or the same error logged at five layers. Mitigation: structured fields with a redaction rule, log once with context, and treat log access as sensitive-data access.

**Dashboards without an SLO.** Fifty charts, no definition of "bad", so nobody knows whether to page. Mitigation: pick the user-facing SLI, set the SLO, and let burn rate decide paging.

## Example

### Estimation: series and budget

20 × 4 × 5 = 400 series; 10 buckets make ~4,000 per instance. `user_id` for 100,000 users takes the base metric to 40,000,000 series from one label. Budget: 99.95% over 2,000,000 requests allows 1,000 failures; burn 14.4 for an hour spends 2% of a 30-day budget. Small multiplications decide whether paging works or the system falls over.

The first program computes series counts with and without a high-cardinality label.

```java CardinalityDemo.java run
// One unbounded label multiplies series by its value count.
public class CardinalityDemo {
    public static void main(String[] args) {
        int endpoints = 20;
        int methods = 4;
        int statusClasses = 5;
        int buckets = 10;
        int users = 100_000;

        long base = (long) endpoints * methods * statusClasses;
        System.out.println("base series=" + base);
        System.out.println("with histogram buckets=" + base * buckets);
        System.out.println("adding user_id label=" + base * users);
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
base series=400
with histogram buckets=4000
adding user_id label=40000000
```

The second program computes a burn rate from one hour of traffic and decides whether to page.

```java BurnRateDemo.java run
// Burn rate: observed error ratio over the SLO's allowed ratio.
public class BurnRateDemo {
    public static void main(String[] args) {
        double slo = 0.999;              // 99.9% success target
        long requests = 360_000;         // one hour of traffic
        long errors = 5_184;
        double errorRatio = (double) errors / requests;
        double allowedRatio = 1.0 - slo; // about 0.001
        double burnRate = errorRatio / allowedRatio;
        double budgetPercentInHour = burnRate * 1.0 / (30 * 24) * 100;

        System.out.printf("error ratio=%.4f%%%n", errorRatio * 100);
        System.out.printf("burn rate=%.1fx%n", burnRate);
        System.out.printf("30-day budget spent in 1h=%.1f%%%n",
            budgetPercentInHour);
        System.out.println("page=" + (burnRate >= 14.4));
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
error ratio=1.4400%
burn rate=14.4x
30-day budget spent in 1h=2.0%
page=false
```

## Dry run

First: 20 × 4 × 5 = 400 base series; ten buckets multiply to 4,000. `user_id` multiplies by 100,000 users — 40,000,000 series from one label, others unchanged.

Second program: 5,184 errors in 360,000 requests is a 1.44% error ratio. The SLO allows 0.1%, so in exact arithmetic the burn rate is 1.44 ÷ 0.1 = 14.4 times the sustainable pace, and one hour at that pace spends 14.4 ÷ 720 = 2.0% of a 30-day (720-hour) budget. But the program prints `page=false`. In binary floating point, `1.0 - 0.999` is 0.0010000000000000009, slightly above 0.001, so `burnRate` is 14.399999999999986, just below the 14.4 threshold. The `%.1f` format rounds that to `14.4x` (and the budget to `2.0%`) for display, but the `>=` comparison uses the unrounded value. A burn sitting exactly on a paging threshold is decided by representation error; test alerts clearly above the threshold, not on it.

## Common mistakes

- Adding `user_id`, `order_id`, or full URLs as metric labels and exploding cardinality.
- Paging on every error log line or an arbitrary CPU threshold, creating alert fatigue.
- Head-sampling traces at 1% and then wondering why the rare failure has no trace.
- Reporting average latency while p99 hides the tail users actually feel.
- Free-text logs with no trace id, so logs, metrics, and traces cannot be joined during an incident.
- Logging tokens, passwords, or personal data, turning the log store into a breach waiting to happen.

## Summary

- **Three pillars, three questions.** Metrics say how bad, logs say what happened, traces say which hop; exemplars and trace ids connect them.
- **Cardinality is multiplication.** 20 × 4 × 5 = 400 series; one `user_id` label makes it 40,000,000. Identifiers belong in logs and traces.
- **RED for services, USE for resources.** Rate, errors, duration for requests; utilization, saturation, errors for the resources under them.
- **Sample the interesting traces.** Tail sampling kept about 220 traces per second with every error present, where 1% head sampling kept 200 and almost no errors.
- **Page on burn, not noise.** Burn at the 14.4×-for-an-hour pace spends 2% of a 30-day budget and is the paging threshold, while individual error lines do not page. Do not rest a test exactly on the threshold: floating point put this program's burn just under it, so it printed `page=false`.

Next, the CI/CD rollouts chapter looks at shipping changes safely once you can see their effect.

## Practice

1. A metric has 12 endpoints, 3 methods, and 6 status values. A teammate adds a `customer_id` label with 50,000 customers. How many series before and after?

:::answer
Before: 12 × 3 × 6 = 216 series. After: 216 × 50,000 = 10,800,000 series. The label, not the traffic, caused the explosion; customer-level detail belongs in logs and traces.
:::

2. An SLO is 99.95% over a window of 4,000,000 requests. What is the error budget, and how many requests must succeed?

:::answer
Allowed failure ratio is 0.05%, so the budget is 4,000,000 × 0.0005 = 2,000 failures. At least 4,000,000 − 2,000 = 3,998,000 requests must succeed.
:::

3. Traffic is 5,000 requests per second with a 0.2% error rate. Head sampling keeps 2% of traces. About how many error traces per second are kept, and what would tail sampling keep instead if it stores all errors plus 2% of healthy traces?

:::answer
Errors are 5,000 × 0.002 = 10 per second; head sampling keeps 2% of them, about 0.2 per second. Tail sampling keeps all 10 errors plus 2% of 4,990 healthy requests, about 100, for roughly 110 traces per second with every failure present.
:::

4. Burn rate is 3× and stays there. Roughly how long until a 30-day error budget is exhausted, and should this page immediately or be handled as urgent-but-not-waking work?

:::answer
At 3× the sustainable pace, the budget lasts 30 ÷ 3 = 10 days. That is serious but not a 3 a.m. page by itself; it warrants a prompt ticket and investigation, while fast-burn thresholds like 14.4× over an hour are the paging rule.
:::

## Interview Q&A

:::qa
How do metrics, logs, and traces differ?
---
Say: "Metrics are aggregated numbers over time and answer how bad it is; they are what I alert on. Logs are per-event records that explain what happened in one call. Traces follow one request across services and show which hop was slow. Exemplars and trace ids connect a metric spike to a real trace and its logs."
:::

:::qa
What is cardinality, and why does it matter?
---
Say: "A series is one combination of label values, so series count is a multiplication. Twenty endpoints, four methods, five status classes is 400 series; adding user_id with a hundred thousand users makes forty million and can kill the metrics system. Labels stay bounded; identifiers go in logs and traces."
:::

:::qa
Head sampling or tail sampling?
---
Say: "Head sampling decides before the outcome, so a 1% sample keeps ~1% of rare errors too. Tail decides after, keeping all errors/slow traces plus a healthy baseline. At 20,000 requests/second volumes were similar — ~200 versus 220/second — but tail kept every failure; cost is collector buffering."
:::

:::qa
When should an alert page a human?
---
Say: "When user-facing error budget is burning fast — for example 14.4 times the sustainable rate for an hour, which spends 2% of a 30-day budget. I use multi-window burn-rate alerts on the SLO, and send causes as tickets. Paging on log lines or arbitrary thresholds creates alert fatigue and the real page gets ignored."
:::

:::qa
RED or USE — which dashboard do you build?
---
Say: "Both, for different layers. RED — rate, errors, duration — for request-driven services, with latency as percentiles, not averages. USE — utilization, saturation, errors — for resources like CPU and connection pools. RED shows users suffering; USE, especially saturation, helps find the resource causing it."
:::

## Problems

Official docs:

1. [OpenTelemetry documentation](https://opentelemetry.io/docs/)
2. [Google SRE Workbook: Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)
3. [W3C Trace Context](https://www.w3.org/TR/trace-context/)
4. [CloudWatch metrics (AWS)](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/working_with_metrics.html)
5. [CloudWatch Logs (AWS)](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/WhatIsCloudWatchLogs.html)
6. [AWS X-Ray tracing](https://docs.aws.amazon.com/xray/latest/devguide/aws-xray.html)
7. [PostgreSQL pg_stat_statements](https://www.postgresql.org/docs/current/pgstatstatements.html)
8. [Redis latency monitoring](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency/)

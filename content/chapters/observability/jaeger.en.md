---
title: Jaeger
slug: jaeger
section: observability
template: concept
code: none
description: "Jaeger architecture, sampling strategies, storage sizing math, and reading a trace's critical path."
tags: [jaeger, tracing, sampling, storage]
interview:
  prompt: "Traces from 100 requests per second are filling storage and rare errors are missing. In 90 seconds: Jaeger, OpenTelemetry, sampling and sizing - your plan?"
  junior: "Jaeger collects traces so set sampling to 100 percent to catch errors. Storage is cheap, keep traces for 90 days."
  senior: "OpenTelemetry creates and propagates spans, usually via collector; Jaeger is the backend storing and searching them, so backends can swap without app changes. Size it: 100 traces per second times 12 spans times 1 KB is about 100 GB per day before replication, so retention is a budget choice. Probabilistic head sampling drops rare errors at the same rate as healthy traffic; rate-limit or tail-sample errors instead. Guard: cap ingest so a traffic spike cannot fill disks and take tracing, or the app, down."
---

## Why it matters

OpenTelemetry produces spans, but spans in a log file help nobody at 3 a.m. You need to search "slow checkout traces in the last hour" and see the span tree. That is Jaeger's job. Where you'll see this in a real job: after an alert fires, you open Jaeger, filter by service and error tag, and find which downstream span owns the latency.

## Definition

Start with an analogy: Jaeger is like a courier tracking page — where the parcel went and where it waited longest, all on one screen. The trace is that whole journey, and each stop is a span.

**Jaeger** is an open-source distributed tracing backend: it receives spans, stores them, and serves a UI and API to search traces and draw the span tree. Example: you search service `checkout`, operation `POST /checkout`, minimum duration 500 ms, and open a trace whose `payment` span takes 640 ms of the 900 ms total.

## How it works

### Architecture: collector, query, storage

Applications send spans, usually OTLP to an OpenTelemetry Collector, which forwards them to Jaeger's collector. The collector validates and writes spans to storage. The query service reads storage and serves the UI. For local learning, one all-in-one container runs collector, query, and in-memory storage together; that memory storage loses everything on restart and is not a production setup. In production, separate the pieces so ingestion and querying scale independently, and put Kafka between collector and storage when traffic spikes would otherwise drop spans.

Storage choices shape cost and operations. In-memory or Badger suits a laptop or small single-node setup. Cassandra suits very high write volume. Elasticsearch or OpenSearch gives rich tag search but costs more per span to index. Retention is a policy you set, commonly days to a few weeks, because trace volume grows linearly with traffic and sampling rate.

### Storage sizing math

Size it before you deploy. Suppose tail sampling keeps 100 traces per second, each trace averages 12 spans, and a stored span with indexes costs about 1 KB. That is 100 × 12 × 1 KB = 1.2 MB per second, about 104 GB per day, and roughly 726 GB for 7 days of retention, before replication. Double the sampling rate and you double the disk. This is why sampling and retention are budget decisions, not afterthoughts, and why keeping 100% of traces at high volume is rarely affordable.

### Sampling strategies

Jaeger can also control sampling centrally: services poll the collector for a strategy. **Constant** samples all or nothing, fine for a laptop. **Probabilistic** keeps a fixed fraction, such as 0.01, decided at the head. **Rate limiting** caps traces per second per service, which protects storage when traffic spikes, though a busy service then samples a smaller fraction. **Adaptive** sampling adjusts per-operation probabilities toward a target traces-per-second, so rare operations are sampled more than hot ones. Remember the limit from the previous chapter: all of these are head decisions, made before the outcome is known, so rare errors can still be sampled away. Pair them with collector tail sampling when error traces must survive.

### Reading a trace: critical path and clock skew

In the span tree, the longest span is not always the problem. Look at the **critical path**: the chain of spans that determines total duration. A 640 ms payment span inside a 900 ms checkout matters; a 600 ms span running in parallel with a 700 ms sibling may add nothing to the total. Gaps between a parent starting and its first child starting are often queueing, connection-pool waits, or serialization, not downstream work. Also expect **clock skew**: spans come from machines whose clocks differ by milliseconds, so a child can appear to start before its parent. Jaeger adjusts for skew in display, but tiny negative gaps are clock noise, not time travel. Span tags and events on the slow span usually name the cause: a retry, a lock wait, a slow query.

Jaeger's Service Performance Monitoring derives RED-style metrics (rate, errors, duration) from spans, handy for spotting which operation degraded. Treat those as sampled estimates, not exact counts, when sampling is below 100%.

### Trade-offs

| Row | In-memory / Badger | Cassandra | Elasticsearch / OpenSearch |
| --- | --- | --- | --- |
| What it is | Local or single-node storage | Distributed wide-column store | Search index over spans |
| Best for | Learning, tiny deployments | Very high span write volume | Rich tag and text search |
| Weakness | Data lost or node-bound | Operating a cluster is real work | Highest cost per span indexed |
| Retention control | Restart or disk size | TTL per table | Index lifecycle policies |
| Common pitfall | Shipping all-in-one to production | Under-provisioned disk and compaction | Indexing every tag, exploding cost |

Pick in-memory only to learn; pick Cassandra when write volume dominates, and Elasticsearch or OpenSearch when tag search matters more than storage cost.

### Failure modes and mitigations

**All-in-one in production.** The container restarts and every trace is gone, usually mid-incident. Mitigation: separate collector and query, use durable storage, and alert on ingestion drops.

**Sampling hides the bug.** Probabilistic 1% head sampling keeps almost none of a rare failure. Mitigation: tail sampling in the collector for errors and slow traces, or adaptive sampling so rare operations get a higher rate.

**Storage fills up.** Retention was set by hope, not math, and the disk fills during a traffic spike. Mitigation: compute GB per day from traces per second, spans per trace, and span size, then set retention and rate limits from that number.

**Tag cardinality makes search costly.** Indexing raw user ids or full URLs as tags bloats the index. Mitigation: bounded tag values such as route templates and status codes; identifiers stay searchable by trace id, not by index.

**Clock skew misread as causality.** A child appears to start 30 ms before its parent and the team chases a phantom. Mitigation: keep NTP healthy, and read small offsets as skew, focusing on the critical path instead.

## Example

Run Jaeger all-in-one locally, then point the OpenTelemetry Collector exporter at it. This page does not start Jaeger; the output is a sample of the search result shape.

```sh
# Local learning only: UI on 16686, OTLP gRPC on 4317.
docker run --rm --name jaeger \
  -e COLLECTOR_OTLP_ENABLED=true \
  -p 16686:16686 -p 4317:4317 \
  jaegertracing/all-in-one:latest
```

A remote sampling strategy the collector can serve to services:

```json
{
  "default_strategy": {
    "type": "probabilistic",
    "param": 0.01
  },
  "service_strategies": [
    {
      "service": "checkout",
      "type": "ratelimiting",
      "param": 50
    }
  ]
}
```

Sample search result shape from the UI:

```output
service=checkout operation=POST /checkout traces=3
slowest trace duration_ms=900 spans=12 errors=1
longest span payment.charge duration_ms=640
```

Dry run: the strategy says sample 1% by default, but `checkout` is rate-limited to 50 traces per second, so a traffic spike cannot flood storage from that service. In the UI you filter `checkout`, minimum duration 500 ms, and open the 900 ms trace. The critical path runs through `payment.charge` at 640 ms, so you read that span's tags and events next, not the parallel cache span. If no error trace appears, suspect head sampling before suspecting the service.

## Common mistakes

- Running the all-in-one image with in-memory storage in production and losing traces on restart.
- Setting retention without the storage math, then filling the disk during an incident.
- Expecting a 1% head sample to contain the one failing request you are debugging.
- Reading the longest span instead of the critical path, and blaming parallel work.
- Treating small clock-skew offsets as real ordering bugs.
- Indexing high-cardinality tags like raw user ids and paying for it in the index.

## Summary

- **Jaeger stores and serves traces.** Collector writes spans, query serves search and the span tree; all-in-one is for learning.
- **Storage is arithmetic.** 100 traces per second × 12 spans × 1 KB is about 104 GB a day, so sampling and retention are budget choices.
- **Strategies are head decisions.** Constant, probabilistic, rate-limiting, and adaptive sampling decide before the outcome; tail sampling protects error traces.
- **Read the critical path.** The chain that sets total duration matters, and small negative gaps are usually clock skew.
- **Search needs bounded tags.** Route templates and status codes search well; raw ids bloat the index.

Next, the on-call chapter covers who gets paged when these traces show a real problem.

## Practice

1. Tail sampling keeps 250 traces per second. Each trace averages 8 spans and a stored span costs about 1 KB. Roughly how much storage per day, and for 14 days of retention before replication?

:::answer
250 × 8 × 1 KB = 2 MB per second. Per day that is 2 × 86,400 = 172,800 MB, about 173 GB. Fourteen days is about 173 × 14 = 2,422 GB, roughly 2.4 TB before replication and index overhead.
:::

2. A service does 2,000 requests per second with probabilistic sampling at 0.005. A bug affects 0.1% of requests. About how many traces of the bug are stored per minute?

:::answer
Bug requests are 2,000 × 0.001 = 2 per second. Sampling keeps 0.5% of them, so 2 × 0.005 = 0.01 per second, about 0.6 per minute. Most minutes have no stored trace of the bug; tail sampling on errors would keep all 2 per second.
:::

## Interview Q&A

:::qa
How does Jaeger fit with OpenTelemetry?
---
Say: "OpenTelemetry is the standard and toolkit that produces and propagates spans, usually through a collector. Jaeger is one backend that stores those spans and serves search and the trace UI. Because the format is standard, I can swap the backend without changing application code."
:::

:::qa
How do you size trace storage?
---
Say: "I multiply traces kept per second by spans per trace by stored span size. A hundred traces a second, twelve spans each, one kilobyte a span is about a hundred gigabytes a day. Sampling rate and retention days then become explicit budget decisions, with replication on top."
:::

:::qa
Which sampling strategy do you choose?
---
Say: "Probabilistic head sampling is simple but drops rare errors at the same rate as healthy traffic. Rate limiting protects storage during spikes, and adaptive sampling gives rare operations a fairer share. When error traces must survive, I add tail sampling in the collector on error and latency policies."
:::

:::qa
How do you read a slow trace?
---
Say: "I follow the critical path, the chain of spans that sets the total duration, not just the longest span, since parallel work may add nothing. Gaps before a child starts suggest queueing or pool waits. Small negative offsets are clock skew, and the slow span's tags and events usually name the cause."
:::

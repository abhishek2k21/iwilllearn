---
title: "OpenTelemetry tracing"
slug: otel-tracing
section: observability
template: concept
code: none
description: "Spans, traces, W3C traceparent propagation, baggage caveats, and head vs tail sampling with the math."
tags: [opentelemetry, span, trace, sampling]
interview:
  prompt: "A request crosses 5 services and one is slow, but logs cannot be joined. In 90 seconds: how do OpenTelemetry spans, traceparent and sampling solve it?"
  junior: "Add request id in logs of each service manually. Sample 2 percent of traces, errors will show up in that sample eventually."
  senior: "Each service creates timed spans forming 1 trace tree, propagated by W3C traceparent header with trace id, parent span id and sampled flag, including through queues; structured logs carry trace id to jump from event to trace. Head sampling at 2 percent also keeps only 2 percent of rare errors, so tail-sample errors and slow traces where budget allows. Baggage carries small key-values but is unsigned and visible downstream. Guard: never put secrets in baggage or trust it for authorization."
---

## Why it matters

One checkout request crosses five services and takes 900 ms. A metric says latency rose; it cannot say which hop ate the time. A trace can, but only if every service passes the same trace id along. Where you'll see this in a real job: the first debugging step in any microservices incident is opening one slow trace and finding the long span.

## Definition

Start with an analogy: one parcel carries one tracking number, and every warehouse scans that same number, so the whole journey joins up. The trace id is that number, and each service's scan is a span recording the time spent there.

**OpenTelemetry (OTel)** is a vendor-neutral standard and toolkit for producing telemetry. A **span** is one timed operation, such as `POST /checkout` or one database query. A **trace** is the tree of spans for one request, joined by one trace id. Example: a `checkout` span of 900 ms contains a `payment` child span of 640 ms, so payment is where you look first.

## How it works

### Span, log, or metric: pick by question

Metrics answer "how bad, since when?" with cheap aggregated numbers. Logs answer "what happened in this one event?" with a timestamped record. Traces answer "which hop was slow or failed?" for one request. Using logs as metrics (counting error lines to alert) is slow and brittle; using traces as metrics fails because sampling drops most traces. Structured logs close the loop: each JSON log line carries `trace_id` and `span_id`, so from a log you jump to the trace, and from a span you find its logs. That shared id is the **correlation id** job, done by the trace id itself.

### Context propagation: traceparent and baggage

Services pass trace context in the W3C `traceparent` header:

`traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01`

Read it as four parts: version `00`, a 32-hex-digit trace id, a 16-hex-digit parent span id, and flags `01`, where the last bit means "sampled". The receiving service creates its span as a child of that parent, then sends its own span id onwards. Propagation must also cross queues: put the header into message metadata, or the trace ends at the queue and a new, orphan trace starts at the consumer.

**Baggage** is a second header for small key-values, such as a tenant id, that travel with the request. Three caveats. Baggage is not secret and not signed, so never trust it for authorization and never put tokens or personal data in it. Every baggage entry adds bytes to every downstream call, so keep it tiny. And baggage is not automatically copied into span attributes; you must copy what you want to see, deliberately.

### Sampling: head vs tail

Storing every trace is usually too expensive, so you sample. **Head sampling** decides at the first service, before the outcome is known: keep a random 2%. It is cheap and simple, but blind: rare errors are kept at the same 2% as healthy traffic. **Tail sampling** decides after the request finishes, usually in the collector: keep all error and slow traces, plus a small healthy baseline. It keeps the interesting traces, but spans must be buffered until the decision, which costs collector memory and adds complexity.

The math: at 8,000 requests per second with a 0.25% error rate, errors are 8,000 × 0.0025 = 20 per second. Head sampling at 2% stores 160 traces per second but only 20 × 0.02 = 0.4 error traces per second. Tail sampling keeping all 20 errors plus 1% of the 7,980 healthy requests stores about 20 + 80 = 100 traces per second: less volume, and every failure present.

### Cardinality and span attributes

A metric series is one combination of label values, so labels multiply: 20 endpoints × 4 methods × 5 status classes = 400 series, and a `user_id` label with 100,000 users makes 40,000,000. That is **cardinality explosion**, and it can crash the metrics system. Span attributes are indexed differently and tolerate more variety, but the same discipline helps search: use the route template `GET /orders/{id}`, never the raw URL with the id inside, as the span name. Keep secrets, card numbers, and request bodies out of attributes; traces are stored and backed up like logs.

### Trade-offs

| Row | Head sampling | Tail sampling |
| --- | --- | --- |
| When decided | At request start, outcome unknown | After completion, outcome known |
| Error traces kept | Same small percent as healthy | All of them, by policy |
| Cost shape | Almost free, decided in the SDK | Collector buffers spans; memory and tuning |
| Failure risk | The incident trace was never stored | Buffer overflow drops spans under load |
| Common pitfall | 1% head sample, then no trace for the bug | Policies so wide that everything is kept |

Pick tail sampling in the collector when volume is high and errors matter; pick head sampling when volume is low or simplicity wins, and raise the rate on error-prone paths if your SDK supports it.

### Failure modes and mitigations

**Broken propagation.** One service does not forward `traceparent`, so the trace splits into two half-traces. Mitigation: use the auto-instrumentation agent or framework middleware, propagate through queue metadata, and test one full journey end to end.

**Async work loses context.** A thread pool or `CompletableFuture` runs work without the parent context, producing orphan spans. Mitigation: capture the context and re-attach it in the async task; OTel Java offers context wrapping helpers for executors.

**Sampling discards the incident.** A 2% head sample keeps 0.4 of 20 error traces per second. Mitigation: tail sampling on error and latency policies, as computed above.

**Baggage abuse.** A team stuffs a session token into baggage; it now leaks to every downstream service and log. Mitigation: allow-list baggage keys, keep values small, and treat baggage as untrusted input.

**Collector becomes the bottleneck.** Tail buffering with too-small memory drops spans exactly during an incident spike. Mitigation: size the buffer for peak rate, set a decision wait, and monitor the collector's own dropped-span metrics.

## Example

Real OTel Java API code for one manual span. This page does not run a collector; the output below it is a sample of the span shape, not a captured trace.

```java
// Manual span around a payment call (OpenTelemetry Java API).
Span span = tracer.spanBuilder("payment.charge")
        .setAttribute("payment.method", "card")
        .startSpan();
try (Scope scope = span.makeCurrent()) {
    chargeCard(orderId);
    span.setStatus(StatusCode.OK);
} catch (RuntimeException e) {
    span.recordException(e);
    span.setStatus(StatusCode.ERROR);
    throw e;
} finally {
    span.end(); // duration is end time minus start time
}
```

The collector receives spans over OTLP, applies tail sampling, and exports. Sample config:

```yaml otel-collector.yaml
receivers:
  otlp:
    protocols:
      grpc:
        endpoint: "0.0.0.0:4317"
processors:
  tail_sampling:
    decision_wait: 5s
    policies:
      - name: keep-errors
        type: status_code
        status_code: {status_codes: [ERROR]}
      - name: keep-slow
        type: latency
        latency: {threshold_ms: 500}
      - name: healthy-baseline
        type: probabilistic
        probabilistic: {sampling_percentage: 1}
exporters:
  otlp:
    endpoint: "jaeger:4317"
    tls: {insecure: true}
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [tail_sampling]
      exporters: [otlp]
```

Sample result of one exported span (shape only):

```output
trace_id=4bf92f3577b34da6a3ce929d0e0e4736 span=payment.charge
duration_ms=640 status=OK payment.method=card
```

Dry run: a request arrives with flags `01`, so it is sampled. The `checkout` span starts, the payment child span records 640 ms inside the 900 ms parent, and both export to the collector. Because duration 900 ms crosses the 500 ms latency policy, tail sampling keeps this trace even though it succeeded. A fast, healthy 40 ms trace matches only the 1% baseline policy, so it is usually dropped. That is the budget spent on interesting traces.

## Common mistakes

- Naming spans with raw ids, like `GET /orders/8841`, so every span name is unique and search becomes useless.
- Not propagating context into queues and async tasks, splitting one journey into orphan traces.
- Putting tokens, personal data, or request bodies in span attributes or baggage.
- Head-sampling at a tiny percent and then expecting the rare failure to have a trace.
- Free-text logs with no `trace_id`, so logs and traces cannot be joined during an incident.
- Treating baggage as trusted input for authorization decisions.

## Summary

- **Span vs trace.** A span is one timed operation; a trace is the tree of spans sharing one trace id.
- **Propagation joins services.** The W3C `traceparent` header carries version, trace id, parent span id, and the sampled flag across HTTP and queues.
- **Baggage is small and untrusted.** It travels everywhere, so no secrets, no authorization decisions, and keep it tiny.
- **Tail sampling keeps failures.** At 8,000 requests per second, tail stored about 100 traces per second with all 20 errors; 2% head sampling stored 160 with 0.4 errors.
- **Signals have separate jobs.** Metrics detect, traces locate the hop, structured logs with `trace_id` explain the event.

Next, the Jaeger chapter shows how these stored traces are searched and read.

## Practice

1. Traffic is 5,000 requests per second with a 0.4% error rate. Head sampling keeps 5%. How many error traces per second are stored, and what does tail sampling store if it keeps all errors plus 1% of healthy traces?

:::answer
Errors are 5,000 × 0.004 = 20 per second. Head sampling keeps 20 × 0.05 = 1 error trace per second, out of 250 stored traces. Tail sampling keeps all 20 errors plus 1% of 4,980 healthy requests, about 50, so roughly 70 traces per second with every failure present.
:::

2. A metric has 15 endpoints, 3 methods, and 4 status classes. A teammate adds an `order_id` label with 200,000 orders a day. How many series before and after, and where does order-level detail belong?

:::answer
Before: 15 × 3 × 4 = 180 series. After: 180 × 200,000 = 36,000,000 series. Order detail belongs in logs and span attributes, where one order can be looked up without multiplying metric series.
:::

## Interview Q&A

:::qa
What is the difference between a span, a trace, a log, and a metric?
---
Say: "A span is one timed operation and a trace is the tree of spans for one request. Metrics are aggregated numbers that tell me how bad it is and drive alerts. Logs are per-event records, and structured logs carrying the trace id let me jump from an event to the full trace."
:::

:::qa
How does context propagation work, and what is baggage?
---
Say: "Services pass the W3C traceparent header with the trace id, parent span id, and sampled flag, including through queue metadata. Baggage carries small extra key-values with the request, but it is unsigned and visible downstream, so I never put secrets in it or trust it for authorization."
:::

:::qa
Head sampling or tail sampling?
---
Say: "Head sampling decides before the outcome, so a 2% sample keeps only 2% of rare errors. Tail sampling decides in the collector after completion and keeps all error and slow traces plus a small baseline. It costs collector buffering, but at 8,000 requests per second it stored fewer traces with every failure present."
:::

:::qa
Why not put user_id everywhere?
---
Say: "As a metric label it multiplies series: 400 base series times 100,000 users is forty million, which can crash the metrics system. Identifiers belong in logs and span attributes for lookup, while metric labels stay bounded dimensions like endpoint, method, and status class."
:::

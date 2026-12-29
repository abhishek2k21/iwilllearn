---
title: "OpenTelemetry tracing"
slug: otel-tracing
section: observability
template: concept
code: none
description: "Span, trace, W3C traceparent propagation, baggage ki limits, aur head vs tail sampling ka hisaab."
tags: [opentelemetry, span, trace, sampling]
interview:
  prompt: "A request crosses 5 services and one is slow, but logs cannot be joined. In 90 seconds: how do OpenTelemetry spans, traceparent and sampling solve it?"
  junior: "Add request id in logs of each service manually. Sample 2 percent of traces, errors will show up in that sample eventually."
  senior: "Each service creates timed spans forming 1 trace tree, propagated by W3C traceparent header with trace id, parent span id and sampled flag, including through queues; structured logs carry trace id to jump from event to trace. Head sampling at 2 percent also keeps only 2 percent of rare errors, so tail-sample errors and slow traces where budget allows. Baggage carries small key-values but is unsigned and visible downstream. Guard: never put secrets in baggage or trust it for authorization."
---

## Why it matters

Ek checkout request paanch services se guzarta hai aur 900 ms leta hai. Metric sirf itna batata hai ki latency badh gayi hai, yeh nahi batata ki time kis hop mein gaya. Trace yeh bata sakta hai, lekin tabhi jab har service wahi trace id aage bhejti hai. Asli job mein: microservices incident mein pehla debugging step ek slow trace kholna hota hai aur lamba span dhoondhna hota hai.

## Definition

Ek analogy se shuru karte hain: ek parcel par ek hi tracking number hota hai, aur har godown mein wohi number scan hota hai, isliye poori journey jud jaati hai. Trace id wohi number hai, aur har service ka scan ek span hai jismein wahan laga time likha hai.

**OpenTelemetry (OTel)** telemetry banane ka ek vendor-neutral standard aur toolkit hai. **Span** ek timed operation hota hai, jaise `POST /checkout` ya ek database query. **Trace** ek request ke spans ka tree hota hai, jo ek trace id se juda hota hai. Example: 900 ms ke `checkout` span ke andar 640 ms ka `payment` child span hai, matlab pehle payment mein dekho.

## How it works

### Span, log, ya metric: sawaal se chuno

Metric "kitna bura hai, kab se hai?" ka jawab saste aggregated numbers se deta hai. Log "is ek event mein kya hua?" ka jawab timestamp wale record se deta hai. Trace "kaunsa hop slow ya fail hua?" ka jawab ek request ke liye deta hai. Log ko metric ki tarah use karna, matlab error lines gin ke alert karna, slow aur kamzor hota hai. Trace ko metric ki tarah use karna fail hota hai kyunki sampling zyada traces gira deta hai. Structured log teeno ko jodta hai: har JSON log line mein `trace_id` aur `span_id` hota hai, isliye log se trace par aur span se uske logs par ja sakte ho. Yahi **correlation id** ka kaam hai, jo trace id khud kar deta hai.

### Context propagation: traceparent aur baggage

Services trace context W3C `traceparent` header mein bhejti hain:

`traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01`

Ise chaar hisso mein padho: version `00`, 32 hex digit ki trace id, 16 hex digit ki parent span id, aur flags `01`, jiska aakhri bit matlab hai "sampled". Dusri service apna span us parent ka child banati hai, phir apni span id aage bhejti hai. Propagation queue se bhi guzarna chahiye: header ko message metadata mein daalo, warna trace queue par ruk jayega aur consumer par ek naya orphan trace shuru ho jayega.

**Baggage** dusra header hai jisme chhoti key-values request ke saath chalti hain, jaise tenant id. Teen baatein yaad rakho. Baggage secret nahi hai aur signed bhi nahi hai, isliye authorization ke liye is par kabhi bharosa mat karo aur isme token ya personal data mat daalo. Har baggage entry har downstream call mein bytes jodti hai, isliye ise bahut chhota rakho. Aur baggage span attributes mein khud copy nahi hota; jo dikhana hai woh jaan-boojh kar copy karna padta hai.

### Sampling: head vs tail

Har trace store karna aam taur par bahut mehnga padta hai, isliye sampling hoti hai. **Head sampling** pehli service par decide karta hai, result jaane bina: random 2% rakho. Yeh sasta aur simple hai, lekin andha hai: rare errors bhi wahi 2% par rehte hain jo healthy traffic ka hai. **Tail sampling** request khatam hone ke baad decide karta hai, aam taur par collector mein: saare error aur slow traces rakho, saath mein chhota healthy baseline. Yeh interesting traces rakhta hai, lekin decision tak spans buffer karne padte hain, jisme collector memory aur complexity lagti hai.

Hisaab dekho: 8,000 requests per second aur 0.25% error rate par errors 8,000 × 0.0025 = 20 per second hote hain. Head sampling 2% par 160 traces per second store karta hai lekin sirf 20 × 0.02 = 0.4 error traces per second. Tail sampling saare 20 errors aur 7,980 healthy requests ka 1% rakhta hai, matlab lagbhag 20 + 80 = 100 traces per second: volume kam, aur har failure maujood hai.

### Cardinality aur span attributes

Metric series label values ka ek combination hota hai, isliye labels multiply hote hain: 20 endpoints × 4 methods × 5 status classes = 400 series, aur 100,000 users wala `user_id` label ise 40,000,000 bana deta hai. Yahi **cardinality explosion** hai, aur yeh metrics system ko gira sakta hai. Span attributes alag tareeke se index hote hain aur zyada variety jhel lete hain, lekin wahi discipline search mein kaam aati hai: span name mein route template `GET /orders/{id}` use karo, id wala raw URL kabhi nahi. Secret, card number aur request body attributes se bahar rakho; traces logs ki tarah store aur backup hote hain.

### Trade-offs

| Row | Head sampling | Tail sampling |
| --- | --- | --- |
| Decision kab hota hai | Request shuru mein, result pata nahi | Khatam hone ke baad, result pata hai |
| Error traces kitne rehte hain | Healthy jitna hi chhota percent | Policy se saare |
| Cost kaisi hai | Lagbhag free, SDK mein decide hota hai | Collector spans buffer karta hai; memory aur tuning |
| Failure ka risk | Incident wala trace store hi nahi hua | Load mein buffer overflow spans gira deta hai |
| Aam galti | 1% head sample, phir bug ka trace nahi | Policy itni wide ki sab kuch reh jata hai |

Jab volume zyada ho aur errors important hon toh collector mein tail sampling chuno; jab volume kam ho ya simplicity jeete toh head sampling chuno, aur SDK support kare toh error-prone paths par rate badha do.

### Failure modes aur mitigations

**Broken propagation.** Ek service `traceparent` aage nahi bhejti, isliye trace do aadhe traces mein toot jata hai. Mitigation: auto-instrumentation agent ya framework middleware use karo, queue metadata se propagate karo, aur ek poori journey end to end test karo.

**Async kaam context kho deta hai.** Thread pool ya `CompletableFuture` parent context ke bina kaam chalata hai aur orphan spans bante hain. Mitigation: context capture karke async task mein dobara attach karo; OTel Java executors ke liye context wrapping helpers deta hai.

**Sampling incident ko gira deta hai.** 2% head sample 20 error traces per second mein se 0.4 rakhta hai. Mitigation: error aur latency policy par tail sampling, jaise upar hisaab kiya hai.

**Baggage ka galat use.** Ek team session token baggage mein daal deti hai; ab woh har downstream service aur log mein leak hota hai. Mitigation: baggage keys allow-list karo, values chhoti rakho, aur baggage ko untrusted input samjho.

**Collector bottleneck ban jata hai.** Chhoti memory ke saath tail buffering incident spike ke time hi spans girata hai. Mitigation: buffer peak rate ke hisaab se size karo, decision wait set karo, aur collector ke apne dropped-span metrics par nazar rakho.

## Example

Ek manual span ka real OTel Java API code. Yeh page collector nahi chalata; neeche ka output span ki shape ka sample hai, captured trace nahi hai.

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

Collector spans OTLP par leta hai, tail sampling lagata hai, aur export karta hai. Sample config:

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

Ek exported span ka sample result, sirf shape:

```output
trace_id=4bf92f3577b34da6a3ce929d0e0e4736 span=payment.charge
duration_ms=640 status=OK payment.method=card
```

Dry run: request flags `01` ke saath aata hai, matlab sampled hai. `checkout` span shuru hota hai, payment child span 900 ms ke parent ke andar 640 ms record karta hai, aur dono collector ko export hote hain. Duration 900 ms hai jo 500 ms latency policy ko paar karta hai, isliye tail sampling is trace ko rakhta hai chahe woh success tha. Ek fast healthy 40 ms trace sirf 1% baseline policy se match karta hai, isliye aam taur par gir jata hai. Yahi budget interesting traces par kharch hota hai.

## Common mistakes

- Span name mein raw id likhna, jaise `GET /orders/8841`, jisse har span name unique ho jata hai aur search bekaar ho jata hai.
- Context ko queues aur async tasks mein propagate na karna, jisse ek journey orphan traces mein toot jati hai.
- Token, personal data ya request body span attributes ya baggage mein daalna.
- Chhote percent par head-sampling karke phir umeed karna ki rare failure ka trace milega.
- Bina `trace_id` ke free-text logs, jisse incident mein logs aur traces jud nahi paate.
- Baggage ko authorization decision ke liye trusted input samajhna.

## Summary

- **Span vs trace.** Span ek timed operation hai; trace ek trace id share karne wale spans ka tree hai.
- **Propagation services ko jodta hai.** W3C `traceparent` header version, trace id, parent span id aur sampled flag HTTP aur queues ke paar le jata hai.
- **Baggage chhota aur untrusted hai.** Yeh har jagah chalta hai, isliye secret nahi, authorization decision nahi, aur bahut chhota rakho.
- **Tail sampling failures rakhta hai.** 8,000 requests per second par tail ne lagbhag 100 traces per second store kiye saare 20 errors ke saath; 2% head sampling ne 160 store kiye 0.4 errors ke saath.
- **Signals ke kaam alag hain.** Metrics detect karte hain, traces hop batate hain, `trace_id` wale structured logs event samjhate hain.

Aage Jaeger chapter mein dekhenge ki yeh stored traces search aur read kaise hote hain.

## Practice

1. Traffic 5,000 requests per second hai aur error rate 0.4% hai. Head sampling 5% rakhta hai. Kitne error traces per second store honge, aur tail sampling kitna store karega agar woh saare errors aur healthy traces ka 1% rakhta hai?

:::answer
Errors 5,000 × 0.004 = 20 per second hain. Head sampling 20 × 0.05 = 1 error trace per second rakhta hai, kul 250 stored traces mein se. Tail sampling saare 20 errors aur 4,980 healthy requests ka 1%, lagbhag 50, rakhta hai, matlab takreeban 70 traces per second har failure ke saath.
:::

2. Ek metric mein 15 endpoints, 3 methods aur 4 status classes hain. Ek teammate 200,000 orders per day wala `order_id` label jod deta hai. Pehle aur baad mein kitni series hongi, aur order-level detail kahan hona chahiye?

:::answer
Pehle: 15 × 3 × 4 = 180 series. Baad mein: 180 × 200,000 = 36,000,000 series. Order detail logs aur span attributes mein hona chahiye, jahan ek order bina metric series multiply kiye dekha ja sakta hai.
:::

## Interview Q&A

:::qa
Span, trace, log aur metric mein kya farak hai?
---
Say: "Span ek timed operation hai aur trace ek request ke spans ka tree hai. Metrics aggregated numbers hain jo batate hain ki haal kitna bura hai aur alerts chalate hain. Logs per-event records hain, aur trace id wale structured logs mujhe ek event se poore trace par le jate hain."
:::

:::qa
Context propagation kaise kaam karta hai, aur baggage kya hai?
---
Say: "Services W3C traceparent header bhejti hain jisme trace id, parent span id aur sampled flag hota hai, queue metadata ke through bhi. Baggage request ke saath chhoti extra key-values le jata hai, lekin woh unsigned hai aur downstream dikhta hai, isliye main isme secret nahi daalta aur authorization ke liye is par bharosa nahi karta."
:::

:::qa
Head sampling ya tail sampling?
---
Say: "Head sampling result se pehle decide karta hai, isliye 2% sample rare errors ka bhi sirf 2% rakhta hai. Tail sampling collector mein khatam hone ke baad decide karta hai aur saare error aur slow traces chhote baseline ke saath rakhta hai. Isme collector buffering lagti hai, lekin 8,000 requests per second par isne kam traces store kiye aur har failure maujood tha."
:::

:::qa
User_id har jagah kyun nahi daalte?
---
Say: "Metric label ke roop mein yeh series multiply karta hai: 400 base series guna 100,000 users matlab chaar crore, jo metrics system ko gira sakta hai. Identifiers logs aur span attributes mein lookup ke liye hote hain, jabki metric labels endpoint, method aur status class jaise bounded dimensions rehte hain."
:::

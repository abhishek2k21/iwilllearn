---
title: Observability
slug: observability
section: system-design
description: "Metrics, logs aur traces; cardinality, sampling, RED vs USE, aur SLO error budget burn-rate alerting ke saath."
tags: [logs, metrics, slo]
code: java
interview:
  prompt: "Checkout errors are intermittent and nobody can say which hop fails. In 90 seconds: what do metrics, traces and logs each answer, and how do you avoid drowning in cardinality?"
  junior: "Log every request with user_id, add user_id as a metric label, sample 1% of traces and alert on any error log so nothing is missed."
  senior: "Metrics detect and page, traces locate the slow or failing hop, logs explain one event, and exemplars connect a spike to a request. Keep labels bounded: 20 endpoints x 4 methods x 5 status classes is 400 series, but a user_id label for 100,000 users makes 40,000,000. Use tail sampling to keep errors and slow traces, propagate trace ids across HTTP and messages, redact secrets, and page on error-budget burn: 99.95% over 2,000,000 requests allows only 1,000 failures."
---

## Why it matters

Hospital ward picture hai. Vitals chart samay ke numbers dikhata hai — haal bigad raha hai ya nahi. Nurse notes batate hain raat 3 baje kya hua. Patient file ek insaan ko har department mein follow karti hai, dikhati hai woh kahan ruka. Har khaansi par alarm staff ko alarms ignore karna sikhata hai; "tezi se bigad raha hai" wala jaan bachata hai.

Production ko wahi views/alarm discipline chahiye — dashboards, on-call pages, bigadne par debugging.

## Definition

**Observability** system ke signals se andar ki haalat samajhne ki taakat hai: **metrics** (samay ke numbers), **logs** (timestamp wale event records), **traces** (ek request ka services-paar safar). Example: metric kehta hai error rate 1.44%, log line ek payment timeout, trace dikhata hai database span ne 500 ms mein se 420 ms liye.

### Teen pillars, aur exemplars

**Metrics** aggregated numbers hain: request/error count, latency histogram. Store sasta, query tez; jawab: "kuch galat hai kya, kitna bura?" Aggregation individual events phenk deta hai, toh ek user ke saath kya hua nahi bata sakte.

**Logs** per-event records hain. Structured logs — free text ki jagah JSON fields (`level`, `service`, `trace_id`, `status`, `latency_ms`) — machines filter/count kar sakti hain. Jawab: "is call mein kya hua?" Volume mehenga hai; sab kuch hamesha nahi rakh sakte.

**Traces** ek request ke spans (timed operations) services-paar jodte hain: "kaunsa hop slow/fail hua?" Kaam tabhi karte hain jab har service wahi trace id aage badhaye (aam taur par W3C `traceparent`) aur logs mein stamp kare. Wahi **correlation id** log line se poore safar tak le jaata hai.

**Exemplars** metrics ko traces se jodte hain: histogram bucket usmein gira ek example trace id store karta hai. p99 spike par exemplar asli slow trace par le jaata hai, andhi search ki jagah. Metrics detect, exemplars ishara, traces/logs samjhate hain.

### Cardinality: woh label jo metrics system kha jaata hai

Metric series label values ka ek unique combination hai. `endpoint`, `method`, `status` jaise labels bounded hain: 20 endpoints × 4 methods × 5 status classes = 400 series. Unbounded values wala label jodo — `user_id` 100,000 users ke saath — aur wahi metric 400 × 100,000 = 40,000,000 series ban jaata hai. Har series metrics system mein memory aur indexing khaati hai, instances aur histogram buckets se aur guna hokar. Yeh **cardinality explosion** hai, aur monitoring system ko usi incident mein gira sakta hai jab uski sabse zyada zaroorat hai.

Rule: labels bounded dimensions; per-user detail logs/traces mein. Label se pehle series count guna karke bolo.

### RED vs USE

Do checklists dashboards ko imaandaar rakhti hain. **RED**, request-driven services ke liye: **Rate** (requests per second), **Errors** (failed requests per second ya ratio), **Duration** (latency distribution, percentiles mein). Service requests serve karti hai toh yeh teen uske vital signs hain.

**USE**, CPU, memory, disk, connection pools jaise resources ke liye: **Utilization** (kitna busy), **Saturation** (kitna kaam queue mein intezaar kar raha hai), **Errors** (failed operations). Saturation log bhool jaate hain: 100% utilization par badhti queue wala thread pool errors aane se pehle hi users ko takleef de raha hai. RED batata hai users takleef mein hain; USE kaunsa resource wajah hai dhoondhne mein madad karta hai.

Percentiles, averages nahi: 99 requests 20 ms aur 1 request 2,000 ms average lagbhag 40 ms deta hai; p99 tail dikhata hai.

### Sampling: head vs tail

Har trace store karna zyada volume par mehenga hai, toh sampling hoti hai. **Head sampling** shuruaat mein, outcome jaane bina tay karta hai: random 1% rakho. Simple/sasta, par andha — rare failures bhi wahi 1% par sample hote hain jo healthy traffic.

**Tail sampling** request ke baad, outcome jaankar tay karta hai: saare error/slow traces, healthy ka chhota baseline. Decision tak spans buffer karne padte hain — collector memory/complexity ki keemat.

Hisaab dikhata hai kyun farq padta hai. 20,000 requests per second aur 0.1% error rate par 20 error traces per second hain. 1% head sampling 200 traces per second rakhta hai par sirf lagbhag 0.2 error traces per second — takreeban har paanch second mein ek rakha error, aur jis failure ko debug kar rahe ho woh shayad gaya. Tail sampling saare 20 errors aur 19,980 healthy requests ka 1% rakhkar lagbhag 20 + 200 = 220 traces per second store karta hai: lagbhag wahi volume, par har failure maujood. Sampling budget ka faisla hai; budget interesting traces par kharch karo.

### SLOs, error budgets, aur burn-rate alerts

**SLI** measured ratio hai (successful/total). **SLO** target hai (30 din mein 99.9% success). **Error budget** allowed failure: 99.95% par 2,000,000 requests mein 0.05% × 2,000,000 = 1,000 failures. **SLA** bahari contract hai; tootne se pehle internal SLO par alert karo.

**Burn rate** budget kitni tezi se kharch ho raha hai, allowed pace ke muqable. Burn 1, 30-din ka budget exactly 30 din mein kharch karta hai. Burn 14.4 ek ghante ke liye 14.4 × 1 ÷ (30 × 24) = 2% mahine ka budget us ghante mein kharch karta hai — yeh page hai. Burn 6 chhe ghante ke liye 6 × 6 ÷ 720 = 5% — yeh bhi page hai, dheeme fuse par. Multi-window alerts lambi window (burn asli hai?) aur chhoti window (ab bhi ho raha hai?) dono dekhte hain, toh incident rukte hi paging rukti hai.

Yahi **alert fatigue** ka jawab hai. Har error line/manmaani CPU line par page on-call ko pages ignore karna sikhata hai, asli wala bhi. Budget jalaane wale symptoms par page, wajahen ticket. Har page actionable ho — "ruk kar dekho" kisi ko jagaye nahi.

### Structured logging aur correlation, surakshit tareeke se

Har log line structured event hai: timestamp, level, service, trace/span id, chhota message, debug fields. Trace id har hop/async kaam (queue messages) mein badhao, warna trace wahi tootta hai jahan system interesting hai.

Do savdhaaniyan: logs data store hain — passwords/tokens/sensitive data kabhi log mat karo. Volume keemat hai: debug logging ya har layer wahi error storage guna karta hai. Ek baar log karo, context/trace id ke saath.

### Trade-offs

| Row | Metrics | Logs | Traces |
| --- | --- | --- | --- |
| Kaunsa sawaal | Galat hai kya, kitna bura, kab se? | Is event mein kya hua? | Kaunsa hop slow ya fail hua? |
| Keemat ka shape | Per series sasta; cardinality risk hai | Volume par mehenga; retention lever hai | Bina sample mehenga; sampling lever hai |
| Alerting fit | Metrics se burn rate par page | Log line par kabhi page nahi | Debugging ka clue, alert source nahi |
| Kamzori | Aggregation individuals chhupata hai | Akele services ke paar safar nahi | Ids aage na badhein toh bekaar |
| Common pitfall | `user_id` label bana diya | Free-text logs, logs mein secrets | 100% sampling, ya head-sampling se errors gayab |

Chunein teenon, har ek apne sawaal ke liye: metrics detect/page, exemplars spike-request jodte hain, traces hop dhoondhte hain, logs event samjhate hain.

### Failure modes aur unke ilaaj

**Cardinality explosion.** `user_id` ya `order_id` label series ko karodon mein guna kar de aur metrics system gir jaaye. Ilaaj: sirf bounded labels; label jodne se pehle series guna karo; identifiers logs aur traces mein rakho.

**Alert fatigue.** Log lines aur manmaane thresholds par pages, jab tak on-call bharosa chhod de. Ilaaj: multi-window error-budget burn par page, wajahen ticket, aur jin alerts par koi action nahi leta unhe hatao ya neeche karo.

**Head sampling incident phenk de.** 1% head sample rare failure ka lagbhag kuch nahi rakhta. Ilaaj: tail sampling jo errors aur slow traces rakhe, ya kam se kam error paths par zyada sample.

**Toota correlation.** Ek service `traceparent` aage nahi badhati, traces beech safar khatam, logs jud nahi sakte. Ilaaj: ids HTTP headers aur message metadata se badhao, poora safar test karo, ek service nahi.

**Logs secrets leak karein ya signal dubo dein.** Log lines mein tokens, ya wahi error paanch layers par. Ilaaj: redaction rule ke saath structured fields, context ke saath ek baar log, log access ko sensitive-data access samjho.

**Bina SLO ke dashboards.** Pachaas charts, "bura" ki paribhasha nahi, kisi ko nahi pata page karein ya nahi. Ilaaj: user-facing SLI chuno, SLO rakho, burn rate ko paging tay karne do.

## Example

### Estimation: series aur budget

20 × 4 × 5 = 400 series; 10 buckets ~4,000 per instance. 100,000 users ka `user_id` base metric ko ek label se 40,000,000 series le jaata hai. Budget: 99.95% par 2,000,000 requests = 1,000 failures; burn 14.4 ek ghante 30-din budget ka 2% kharch karta hai. Chhote guna-bhaag tay karte hain paging kaam karegi ya system girega.

Pehla program: high-cardinality label ke saath aur bina series counts.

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

Doosra program: ek ghante ke traffic se burn rate, aur paging ka faisla.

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

Pehla: 20 × 4 × 5 = 400 base series; das buckets 4,000 kar dete hain. `user_id` 100,000 users se guna — ek label se 40,000,000 series, baaki labels nahi badle.

Doosra program: 360,000 requests mein 5,184 errors 1.44% error ratio hai. SLO 0.1% deta hai, toh exact hisaab mein burn rate 1.44 ÷ 0.1 = 14.4 guna sustainable pace hai, aur us pace par ek ghanta 30-din (720 ghante) budget ka 14.4 ÷ 720 = 2.0% kharch karta hai. Lekin program `page=false` print karta hai. Binary floating point mein `1.0 - 0.999` = 0.0010000000000000009 hai, 0.001 se thoda upar, isliye `burnRate` 14.399999999999986 banta hai, 14.4 threshold se just neeche. `%.1f` format use dikhane ke liye `14.4x` (aur budget ko `2.0%`) round kar deta hai, lekin `>=` comparison unrounded value par hota hai. Paging threshold par exactly baitha burn representation error se tay hota hai; alerts ko threshold par nahi, usse saaf upar test karo.

## Common mistakes

- `user_id`, `order_id` ya poore URLs metric labels banana aur cardinality phodna.
- Har error log line ya manmaane CPU threshold par page karke alert fatigue banana.
- Traces 1% head-sample karke phir sochna rare failure ka trace kyun nahi hai.
- Average latency batana jabki p99 woh tail chhupata hai jo users jhelte hain.
- Bina trace id ke free-text logs, toh incident mein logs, metrics, traces jud nahi sakte.
- Tokens, passwords ya personal data log karna, log store ko breach ka intezaar banana.

## Summary

- **Teen pillars, teen sawaal.** Metrics kitna bura, logs kya hua, traces kaunsa hop; exemplars aur trace ids inhe jodte hain.
- **Cardinality guna hai.** 20 × 4 × 5 = 400 series; ek `user_id` label use 40,000,000 kar deta hai. Identifiers logs aur traces mein rehte hain.
- **Services ke liye RED, resources ke liye USE.** Rate, errors, duration requests ke liye; utilization, saturation, errors unke neeche ke resources ke liye.
- **Interesting traces sample karo.** Tail sampling lagbhag 220 traces per second rakhta hai har error ke saath, jahan 1% head sampling 200 rakhta hai aur lagbhag koi error nahi.
- **Noise par nahi, burn par page karo.** Ek ghante 14.4× burn pace 30-din budget ka 2% kharch karta hai aur wahi paging threshold hai; alag error lines page nahi karti. Test ko exactly threshold par mat rakho: floating point ne is program ka burn usse just neeche rakha, isliye `page=false` print hua.

Agla, CI/CD rollouts: badlaav ka asar dikhne lage toh use surakshit bhejna.

## Practice

1. Metric mein 12 endpoints, 3 methods, 6 status values hain. Saathi 50,000 customers wala `customer_id` label jodta hai. Pehle aur baad mein kitni series?

:::answer
Pehle: 12 × 3 × 6 = 216 series. Baad mein: 216 × 50,000 = 10,800,000 series. Label ne explosion kiya, traffic ne nahi; customer-level detail logs aur traces mein jaati hai.
:::

2. SLO 99.95% hai, window 4,000,000 requests ka. Error budget kya hai, aur kitni requests succeed honi chahiye?

:::answer
Allowed failure ratio 0.05% hai, toh budget 4,000,000 × 0.0005 = 2,000 failures. Kam se kam 4,000,000 − 2,000 = 3,998,000 requests succeed honi chahiye.
:::

3. Traffic 5,000 requests per second hai, error rate 0.2%. Head sampling 2% traces rakhta hai. Lagbhag kitne error traces per second bachte hain, aur tail sampling saare errors aur 2% healthy rakhkar kya rakhega?

:::answer
Errors 5,000 × 0.002 = 10 per second hain; head sampling unka 2% rakhta hai, lagbhag 0.2 per second. Tail sampling saare 10 errors aur 4,990 healthy ka 2%, lagbhag 100, kul takreeban 110 traces per second rakhta hai har failure ke saath.
:::

4. Burn rate 3× hai aur wahi rehta hai. 30-din error budget lagbhag kab khatam hoga, aur kya yeh turant page kare ya urgent-par-jagaye-nahi kaam hai?

:::answer
Sustainable pace ke 3× par budget 30 ÷ 3 = 10 din chalta hai. Gambhir hai par akela raat 3 baje ka page nahi; prompt ticket aur jaanch maangta hai, jabki 14.4× ek ghante jaise fast-burn thresholds paging rule hain.
:::

## Interview Q&A

:::qa
Metrics, logs aur traces mein farq kya hai?
---
Say: "Metrics samay ke saath aggregated numbers hain aur batate hain kitna bura hai; main unhi par alert karta hoon. Logs per-event records hain jo ek call mein kya hua samjhate hain. Traces ek request ko services ke paar follow karke dikhate hain kaunsa hop slow tha. Exemplars aur trace ids metric spike ko asli trace aur uske logs se jodte hain."
:::

:::qa
Cardinality kya hai, aur kyun mayne rakhti hai?
---
Say: "Series label values ka ek combination hai, toh series count guna hai. Bees endpoints, chaar methods, paanch status classes 400 series hain; ek lakh users wala user_id jodna chaar crore kar deta hai aur metrics system maar sakta hai. Labels bounded rehte hain; identifiers logs aur traces mein jaate hain."
:::

:::qa
Head sampling ya tail sampling?
---
Say: "Head sampling outcome se pehle tay karta hai, toh 1% sample rare errors ka bhi ~1% rakhta hai. Tail baad mein saare errors/slow traces healthy baseline ke saath rakhta hai. 20,000 requests/second par volume milta-julta — ~200 banaam 220/second — par tail har failure rakhta hai; keemat collector buffering."
:::

:::qa
Alert kab insaan ko page kare?
---
Say: "Jab user-facing error budget tezi se jal raha ho — jaise sustainable rate ka 14.4 guna ek ghante ke liye, jo 30-din budget ka 2% kharch karta hai. Main SLO par multi-window burn-rate alerts use karta hoon, wajahen ticket karta hoon. Log lines ya manmaane thresholds par paging alert fatigue banata hai aur asli page ignore hota hai."
:::

:::qa
RED ya USE — kaunsa dashboard banaoge?
---
Say: "Dono, alag layers ke liye. RED — rate, errors, duration — request-driven services ke liye, latency percentiles mein, averages mein nahi. USE — utilization, saturation, errors — CPU aur connection pools jaise resources ke liye. RED users ki takleef dikhata hai; USE, khaas kar saturation, wajah wala resource dhoondhne mein madad karta hai."
:::

## Problems

Docs:

1. [OpenTelemetry documentation](https://opentelemetry.io/docs/)
2. [Google SRE Workbook: Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)
3. [W3C Trace Context](https://www.w3.org/TR/trace-context/)
4. [CloudWatch metrics (AWS)](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/working_with_metrics.html)
5. [CloudWatch Logs (AWS)](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/WhatIsCloudWatchLogs.html)
6. [AWS X-Ray tracing](https://docs.aws.amazon.com/xray/latest/devguide/aws-xray.html)
7. [PostgreSQL pg_stat_statements](https://www.postgresql.org/docs/current/pgstatstatements.html)
8. [Redis latency monitoring](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency/)

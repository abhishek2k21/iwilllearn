---
title: Jaeger
slug: jaeger
section: observability
template: concept
code: none
description: "Jaeger architecture, sampling strategies, storage sizing ka hisaab, aur trace ki critical path padhna."
tags: [jaeger, tracing, sampling, storage]
interview:
  prompt: "Traces from 100 requests per second are filling storage and rare errors are missing. In 90 seconds: Jaeger, OpenTelemetry, sampling and sizing - your plan?"
  junior: "Jaeger collects traces so set sampling to 100 percent to catch errors. Storage is cheap, keep traces for 90 days."
  senior: "OpenTelemetry creates and propagates spans, usually via collector; Jaeger is the backend storing and searching them, so backends can swap without app changes. Size it: 100 traces per second times 12 spans times 1 KB is about 100 GB per day before replication, so retention is a budget choice. Probabilistic head sampling drops rare errors at the same rate as healthy traffic; rate-limit or tail-sample errors instead. Guard: cap ingest so a traffic spike cannot fill disks and take tracing, or the app, down."
---

## Why it matters

OpenTelemetry spans banata hai, lekin log file mein pade spans raat 3 baje kisi ke kaam nahi aate. Aapko "pichhle ghante ke slow checkout traces" search karke span tree dekhna hota hai. Yahi Jaeger ka kaam hai. Asli job mein: alert fire hone ke baad aap Jaeger kholte ho, service aur error tag se filter karte ho, aur dekhte ho ki latency kis downstream span ki hai.

## Definition

Ek analogy se shuru karte hain: Jaeger courier ki tracking page jaisa hai — parcel kahan-kahan gaya aur kis jagah sabse zyada ruka, sab ek screen par dikhta hai. Trace woh poori journey hai, aur har stop ek span hai.

**Jaeger** ek open-source distributed tracing backend hai: yeh spans leta hai, store karta hai, aur traces search karne aur span tree dikhane ke liye UI aur API deta hai. Example: aap service `checkout`, operation `POST /checkout`, minimum duration 500 ms search karte ho, aur ek trace kholte ho jiska `payment` span kul 900 ms mein se 640 ms leta hai.

## How it works

### Architecture: collector, query, storage

Applications spans bhejti hain, aam taur par OTLP se OpenTelemetry Collector ko, jo unhe Jaeger ke collector ko forward karta hai. Collector spans validate karke storage mein likhta hai. Query service storage padh kar UI deti hai. Local seekhne ke liye ek all-in-one container collector, query aur in-memory storage ek saath chalata hai; woh memory storage restart par sab kho deta hai aur production setup nahi hai. Production mein hisso ko alag rakho taaki ingestion aur querying alag-alag scale hon, aur jab traffic spike spans gira sakta ho toh collector aur storage ke beech Kafka rakho.

Storage ka choice cost aur operations tay karta hai. In-memory ya Badger laptop ya chhote single-node setup ke liye theek hai. Cassandra bahut zyada write volume ke liye hai. Elasticsearch ya OpenSearch rich tag search deta hai lekin per span index karna mehnga padta hai. Retention ek policy hai jo aap set karte ho, aam taur par kuch din se kuch hafte, kyunki trace volume traffic aur sampling rate ke saath seedha badhta hai.

### Storage sizing ka hisaab

Deploy se pehle size karo. Maan lo tail sampling 100 traces per second rakhta hai, har trace mein average 12 spans hain, aur index ke saath stored span lagbhag 1 KB ka hai. Yeh 100 × 12 × 1 KB = 1.2 MB per second hai, lagbhag 104 GB per day, aur 7 din retention ke liye takreeban 726 GB, replication se pehle. Sampling rate double karo toh disk double ho jayegi. Isiliye sampling aur retention budget ke decision hain, baad ki soch nahi, aur zyada volume par 100% traces rakhna aam taur par afford nahi hota.

### Sampling strategies

Jaeger sampling ko centrally bhi control kar sakta hai: services collector se strategy poll karti hain. **Constant** sab ya kuch nahi sample karta hai, laptop ke liye theek hai. **Probabilistic** ek fixed fraction rakhta hai, jaise 0.01, jo head par decide hota hai. **Rate limiting** per service traces per second ki cap lagata hai, jo traffic spike mein storage ko bachata hai, haalaanki busy service tab chhota fraction sample karti hai. **Adaptive** sampling per-operation probabilities ko target traces-per-second ki taraf adjust karta hai, isliye rare operations hot operations se zyada sample hote hain. Pichhle chapter ki limit yaad rakho: yeh sab head decisions hain, result jaane se pehle liye gaye, isliye rare errors phir bhi sample se gir sakte hain. Jab error traces ka bache rehna zaroori ho toh inhe collector tail sampling ke saath jodo.

### Trace padhna: critical path aur clock skew

Span tree mein sabse lamba span hamesha problem nahi hota. **Critical path** dekho: woh spans ki chain jo kul duration tay karti hai. 900 ms checkout ke andar 640 ms payment span matter karta hai; 700 ms sibling ke parallel chalne wala 600 ms span kul mein kuch nahi jod sakta. Parent shuru hone aur pehle child shuru hone ke beech ke gaps aam taur par queueing, connection-pool wait ya serialization hote hain, downstream kaam nahi. **Clock skew** ki bhi umeed rakho: spans un machines se aate hain jinki ghadiyan milliseconds alag hain, isliye child parent se pehle shuru hota dikh sakta hai. Jaeger display mein skew adjust karta hai, lekin chhote negative gaps clock ka noise hain, time travel nahi. Slow span ke tags aur events aam taur par wajah bata dete hain: ek retry, ek lock wait, ek slow query.

Jaeger ka Service Performance Monitoring spans se RED-style metrics, rate, errors aur duration, banata hai, jo yeh dekhne mein kaam aata hai ki kaunsa operation bigda. Jab sampling 100% se kam ho toh inhe sampled estimates samjho, exact counts nahi.

### Trade-offs

| Row | In-memory / Badger | Cassandra | Elasticsearch / OpenSearch |
| --- | --- | --- | --- |
| Yeh kya hai | Local ya single-node storage | Distributed wide-column store | Spans ke upar search index |
| Kis ke liye best hai | Seekhna, bahut chhote deployments | Bahut zyada span write volume | Rich tag aur text search |
| Kamzori | Data kho jata hai ya node se bandha hai | Cluster chalana asal kaam hai | Per span index karna sabse mehnga hai |
| Retention control | Restart ya disk size | Table par TTL | Index lifecycle policies |
| Aam galti | All-in-one ko production bhej dena | Disk aur compaction kam rakhna | Har tag index karna, cost phat jana |

In-memory sirf seekhne ke liye chuno; jab write volume sabse bada ho toh Cassandra chuno, aur jab tag search storage cost se zyada matter kare toh Elasticsearch ya OpenSearch chuno.

### Failure modes aur mitigations

**Production mein all-in-one.** Container restart hota hai aur har trace gaya, aam taur par incident ke beech mein. Mitigation: collector aur query alag karo, durable storage use karo, aur ingestion drops par alert lagao.

**Sampling bug ko chhupa deta hai.** Probabilistic 1% head sampling rare failure ka lagbhag kuch nahi rakhta. Mitigation: collector mein errors aur slow traces ke liye tail sampling, ya adaptive sampling taaki rare operations ko zyada rate mile.

**Storage bhar jata hai.** Retention umeed se set tha, hisaab se nahi, aur disk traffic spike mein bhar jati hai. Mitigation: traces per second, spans per trace aur span size se GB per day nikalo, phir retention aur rate limits us number se set karo.

**Tag cardinality search ko mehnga banati hai.** Raw user ids ya full URLs ko tags ki tarah index karna index ko phula deta hai. Mitigation: route templates aur status codes jaise bounded tag values rakho; identifiers trace id se searchable rahein, index se nahi.

**Clock skew ko causality samajh lena.** Child parent se 30 ms pehle shuru hota dikhta hai aur team bhoot ke peeche bhaagti hai. Mitigation: NTP healthy rakho, chhote offsets ko skew samjho, aur critical path par dhyaan do.

## Example

Jaeger all-in-one local chalao, phir OpenTelemetry Collector exporter ko uski taraf point karo. Yeh page Jaeger start nahi karta; output search result ki shape ka sample hai.

```sh
# Local learning only: UI on 16686, OTLP gRPC on 4317.
docker run --rm --name jaeger \
  -e COLLECTOR_OTLP_ENABLED=true \
  -p 16686:16686 -p 4317:4317 \
  jaegertracing/all-in-one:latest
```

Ek remote sampling strategy jo collector services ko de sakta hai:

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

UI ke search result ki sample shape:

```output
service=checkout operation=POST /checkout traces=3
slowest trace duration_ms=900 spans=12 errors=1
longest span payment.charge duration_ms=640
```

Dry run: strategy kehti hai default 1% sample karo, lekin `checkout` 50 traces per second par rate-limited hai, isliye traffic spike us service se storage ko flood nahi kar sakta. UI mein aap `checkout` filter karte ho, minimum duration 500 ms rakhte ho, aur 900 ms wala trace kholte ho. Critical path `payment.charge` se 640 ms par guzarta hai, isliye aap us span ke tags aur events padhte ho, parallel cache span nahi. Agar koi error trace na mile toh service par shak karne se pehle head sampling par shak karo.

## Common mistakes

- All-in-one image ko in-memory storage ke saath production mein chalana aur restart par traces khona.
- Storage ke hisaab ke bina retention set karna, phir incident mein disk bharna.
- Umeed karna ki 1% head sample mein wohi ek failing request hoga jise aap debug kar rahe ho.
- Critical path ki jagah sabse lamba span padhna aur parallel kaam ko dosh dena.
- Chhote clock-skew offsets ko asal ordering bugs samajhna.
- Raw user ids jaise high-cardinality tags index karna aur index mein uski keemat dena.

## Summary

- **Jaeger traces store aur serve karta hai.** Collector spans likhta hai, query search aur span tree deti hai; all-in-one seekhne ke liye hai.
- **Storage hisaab hai.** 100 traces per second × 12 spans × 1 KB lagbhag 104 GB per day hai, isliye sampling aur retention budget ke choices hain.
- **Strategies head decisions hain.** Constant, probabilistic, rate-limiting aur adaptive sampling result se pehle decide karte hain; tail sampling error traces ko bachata hai.
- **Critical path padho.** Jo chain kul duration tay karti hai woh matter karti hai, aur chhote negative gaps aam taur par clock skew hote hain.
- **Search ko bounded tags chahiye.** Route templates aur status codes achhe search hote hain; raw ids index ko phulate hain.

Aage on-call chapter mein dekhenge ki jab yeh traces asal problem dikhayein toh page kise jata hai.

## Practice

1. Tail sampling 250 traces per second rakhta hai. Har trace mein average 8 spans hain aur stored span lagbhag 1 KB ka hai. Lagbhag kitna storage per day hoga, aur replication se pehle 14 din retention ke liye kitna?

:::answer
250 × 8 × 1 KB = 2 MB per second. Per day yeh 2 × 86,400 = 172,800 MB hai, lagbhag 173 GB. Chaudah din lagbhag 173 × 14 = 2,422 GB hai, takreeban 2.4 TB replication aur index overhead se pehle.
:::

2. Ek service 2,000 requests per second karti hai aur probabilistic sampling 0.005 par hai. Ek bug 0.1% requests ko affect karta hai. Bug ke lagbhag kitne traces per minute store honge?

:::answer
Bug requests 2,000 × 0.001 = 2 per second hain. Sampling unka 0.5% rakhta hai, isliye 2 × 0.005 = 0.01 per second, lagbhag 0.6 per minute. Zyada minutes mein bug ka koi stored trace nahi hoga; errors par tail sampling saare 2 per second rakhega.
:::

## Interview Q&A

:::qa
Jaeger OpenTelemetry ke saath kaise fit hota hai?
---
Say: "OpenTelemetry woh standard aur toolkit hai jo spans banata aur propagate karta hai, aam taur par collector ke through. Jaeger ek backend hai jo un spans ko store karta hai aur search aur trace UI deta hai. Format standard hai, isliye main application code badle bina backend badal sakta hoon."
:::

:::qa
Trace storage ka size kaise nikalte ho?
---
Say: "Main rakhe gaye traces per second ko spans per trace aur stored span size se multiply karta hoon. Sau traces per second, baarah spans har ek, ek kilobyte per span matlab lagbhag sau gigabyte per day. Sampling rate aur retention days phir saaf budget decisions ban jate hain, replication uske upar."
:::

:::qa
Kaunsi sampling strategy chunte ho?
---
Say: "Probabilistic head sampling simple hai lekin rare errors ko healthy traffic ki hi rate par girata hai. Rate limiting spike mein storage bachata hai, aur adaptive sampling rare operations ko zyada sahi hissa deta hai. Jab error traces ka bache rehna zaroori ho toh main collector mein error aur latency policies par tail sampling jodta hoon."
:::

:::qa
Slow trace kaise padhte ho?
---
Say: "Main critical path follow karta hoon, woh chain jo kul duration tay karti hai, sirf sabse lamba span nahi, kyunki parallel kaam kuch nahi jod sakta. Child shuru hone se pehle ke gaps queueing ya pool wait ki taraf ishara karte hain. Chhote negative offsets clock skew hain, aur slow span ke tags aur events aam taur par wajah bata dete hain."
:::

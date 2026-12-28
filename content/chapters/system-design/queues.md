---
title: Queues
slug: queues
section: system-design
description: "Queue counter par lagi order slips jaisi hai: producer chhod kar chala jaata hai, worker apni pace par uthata hai, aur worker gayab ho toh slip wapas aa jaati hai. Drain hisaab, visibility timeout, FIFO banaam standard, aur depth se autoscaling."
tags: [queue, backlog, visibility-timeout, fifo]
code: java
interview:
  prompt: "A report API takes 30 seconds per export and traffic spikes 10x at month end. In 90 seconds, design the queue, size the workers, and handle a worker crash."
  junior: "We will put export jobs in a message queue and workers will process them in background. The API will respond quickly and users can download the report when it is ready."
  senior: "The API stores the job, enqueues it, and returns 202 immediately; the wait moves to a measurable backlog. If 3,000 jobs arrive and workers finish 50 per second, drain time is 60 seconds, so I autoscale on queue depth and oldest-message age. Visibility timeout must exceed job time, consumers are idempotent for redelivery, and poison jobs go to a dead-letter queue."
---

## Why it matters

Bheed wale food counter par cashier khana nahi banata. Woh order slip par likh kar spike par lagata hai aur agle customer ko leta hai; cooks apni pace par slips uthate hain. Message queue wahi spike hai: producer kaam chhod kar chala jaata hai, consumers taiyaar hone par uthate hain.

Queue na ho toh PDF banane wali API user ko dheeme job ka wait karati hai, aur spike request threads bhar deta hai. Queue ho toh broker ke job store karte hi API `202 Accepted` deti hai, workers peeche backlog drain karte hain. Interviewer drain hisaab, redelivery aur scaling limits sunta hai. Asli job mein yeh exports, emails aur tez API ke peeche ke har dheeme job mein dikhta hai.

## Definition

Message queue producers aur consumers ke beech ek durable buffer hai. Producer messages daalta hai; consumer message leta hai, process karta hai, phir use delete karke acknowledge karta hai. Queue depth matlab kitne messages wait kar rahe hain. Queue job ko tez nahi karti; woh wait ko user ki request se buffer mein le jaati hai, jahan aap use naap sakte ho aur uske hisaab se scale kar sakte ho.

Chhota example: 300 export jobs ek saath aaye aur worker pool 25 jobs per second khatam karta hai. Naye jobs na aayein toh backlog 300 / 25 = 12 seconds mein drain hoga. Producer ne milliseconds mein jawab diya; aakhiri job ne phir bhi lagbhag 12 seconds wait kiya. Dono baatein sach hain, aur achha design dono bolta hai.

### Queue banaam log ya stream

Yeh alag consumption models hain, sirf products nahi. Queue mein competing consumers kaam baant-te hain: har message ek consumer ko milta hai aur acknowledgement par delete hota hai, der se aaya consumer sirf naya kaam dekhta hai. Log ya stream mein (yeh kafka-streams chapter mein seekhoge) messages order mein rakhe rehte hain, har group apna offset rakhta hai, naya group purane messages replay kar sakta hai. Kuch products line dhundhli karte hain, isliye product se pehle model bolo: work distribution ya replayable history.

### Standard banaam FIFO queues

| Row | Standard queue | FIFO queue | Log / stream |
| --- | --- | --- | --- |
| Ordering | Best effort; messages order se bahar aa sakte hain | Ek message group ke andar ordered | Ek partition ke andar ordered |
| Message kise milta hai | Ek competing consumer ko | Ek competing consumer ko | Har consumer group ko, apne offset par |
| Success ke baad | Acknowledgement par delete | Acknowledgement par delete | Retention limit tak rakha rehta hai |
| Throughput ki shape | Chauda scale hota hai; bahut parallel consumers | Group parallelism par rukta hai; ek group ek lane | Per group parallelism partition count par rukta hai |
| Replay | Nahi; delete hua kaam gaya | Nahi | Haan, offset peeche le jaakar |
| Kab use karein | Independent jobs: emails, exports, thumbnails | Per-account ya per-order steps jo sequence mein rehne chahiye | Event history jo kai readers ko poori chahiye |
| Aam galti | Order ya exactly-once maan lena | Ek global group sab serialize kar de | Use job queue samajhna aur offset kabhi aage na badhana |

Kaunsa chunein? Independent jobs ke liye default standard queue. FIFO tabhi jab ek named group ke andar order asli zaroorat ho, groups chhote aur bahut rakho — per account, poore system ke liye ek nahi. Log tab jab kai readers ko poori history ya replay chahiye.

FIFO ek group ke andar order rakhta hai, groups ke paar nahi, aur retry hua message do baar process ho sakta hai: "ordered" ka matlab kabhi "exactly once" nahi hota (yeh delivery-guarantees chapter mein seekhoge).

### Visibility timeout aur redelivery

Consumer message leta hai toh broker use baaki consumers se visibility timeout tak chhupa deta hai, maan lo 30 seconds. Consumer samay par delete kar de toh job khatam. Consumer crash ho jaaye, ya 30 seconds se zyada le le, toh message phir dikhne lagta hai aur doosra consumer use le leta hai. Yahi redelivery safety net hai — aur duplicates ki jad bhi.

Timeout bahut chhota ho toh sehatmand dheema worker apna message doosre worker ko kho deta hai; dono job chalate hain. Bahut bada ho toh sach mein crash hue worker ka job poora timeout wait karta hai. Timeout normal high-percentile job time se upar rakho, lambe jobs ke liye jahan broker support kare wahan heartbeat se badhao, aur handler idempotent rakho taaki duplicate delivery duplicate side effect na kare.

### Consumers scale karna, aur uski limits

Consumers badhane se drain rate tabhi badhta hai jab tak kuch aur saturate na ho. Har worker 5 jobs per second khatam karta hai (200 ms per job): 5 workers 25, 20 workers 100 per second — jab tak database sirf 60 writes per second na le. 12 workers (60 / 5) ke baad extra workers database ka wait karte hain. Ordering doosri ceiling hai: ek FIFO group ya log partition ek lane hai. Consumers downstream limit se scale karo, ummeed se nahi.

Sirf depth autoscaling signal ke roop mein dhokha deti hai: tez drain hote 600 taaza messages un 50 se sehatmand ho sakte hain jinka sabse purana das minute se wait kar raha hai. Backlog per worker aur sabse purani age par scale karo. Per worker 50 waiting ka target depth 600 ko 12 workers banata hai — yahi database ceiling bhi hai. Sabse purani age par alert rakho; user wahi wait mehsoos karta hai.

### Poison messages, ek jhalak

Poison message har baar fail hota hai: kharab payload, deleted account, bug chalane wali data shape. Limit na ho toh hamesha redeliver hoga. Ilaaj maximum receive count hai — 5 failed receives ke baad broker use dead-letter queue (DLQ) mein bhejta hai, sehatmand messages chalte rehte hain. Poora handling backpressure-dlq chapter mein aayega; retries bounded hon aur failure dikhai de.

### Failure modes aur unke ilaaj

**Job ke beech worker crash.** Message delete nahi hota, visibility timeout khatam hota hai, doosra worker retry karta hai. Ilaaj: idempotent handlers, kyunki pehla worker crash se pehle side effect khatam kar chuka ho sakta hai.

**Job se chhota visibility timeout.** 30-second timeout par 40-second job do baar deliver hokar saath-saath chalta hai. Ilaaj: timeout normal job time se upar, heartbeat extension, aur idempotency.

**Drain rate se zyada arrivals.** 25 jobs per second aayein aur workers 25 drain karein toh backlog kabhi nahi ghatega; usse zyada par woh retention ya memory limit tak badhega. Ilaaj: consumers downstream ceiling tak scale karo, phir producer par backpressure ya rate limiting lagao.

**Poison message loop.** Ek kharab message milta hai, fail hota hai, hamesha wapas aata hai. Ilaaj: maximum receive count ke saath DLQ, aur DLQ depth par alarm.

**Ek garam FIFO group.** Saare messages ek group key saajha karte hain, processing serialize ho jaati hai. Ilaaj: usi entity se group karo jise sach mein order chahiye, jaise account id.

**Sirf depth par autoscaling.** Fleet bade taaza backlog par scale hoti hai, chhota purana backlog chhoot jaata hai. Ilaaj: depth per worker ke saath sabse purane message ki age jodo, aur downstream capacity par cap rakho.

## Example

### Estimation: drain time net rate hai

Drain time depth ko net rate se bhaag dena hai, aur net rate aate rehne wale arrivals ghata deta hai. 300 jobs ka backlog 25 per second par arrivals rukne par 12 seconds mein, 10 per second aate rehne par 20 seconds mein (net 15), aur 25 per second aate rehne par kabhi nahi (net zero) drain hota hai. Queue burst sambhalti hai; lagatar overload theek nahi karti.

Asli queue configuration, SQS-style, aisi dikhti hai. Yeh page broker nahi chalata, isliye fence ko copy-ready configuration samjho, live result nahi.

```yaml
queue:
  name: exports-jobs
  visibility_timeout_sec: 30
  message_retention_sec: 345600
  redrive_policy:
    dead_letter_target: exports-jobs-dlq
    max_receive_count: 5
```

### Code mein drain hisaab

Yeh program upar wale teen arrival rates par drain time nikaalta hai. Output padhne se pehle beech wala jawab guess karo.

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

Doosra program job se chhota visibility timeout dikhata hai. Worker A t=0 par job leta hai aur use 40 seconds chahiye; timeout 30 hai.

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

Pehla program: depth 300, drain 25 per second. Arrivals na hon toh ceil(300 / 25) = 12 seconds. 10 arrivals per second par net 15, 300 / 15 = 20 seconds. 25 arrivals par net 0 hai; guard pakadta hai aur program zero se bhaag dene ke bajaye bolta hai backlog kabhi drain nahi hoga.

Doosra program: job ko 40 seconds chahiye lekin message 30 par wapas dikhta hai, isliye deliveries 2 hai aur B, A ke chalte hue shuru ho jaata hai. Idempotency na ho toh dono side effect karte hain; job id par check ho toh doosri run skip hoti hai aur side effects 1 rehte hain.

## Common mistakes

- Client ko job completed bolna jab queue ne use sirf accept kiya hai; `202 Accepted` matlab stored, done nahi.
- Standard queue order rakhegi yeh maan lena, ya FIFO ordering ko exactly-once processing samajhna.
- Visibility timeout normal job time se neeche rakhna, phir duplicates ke liye broker ko dosh dena.
- At-least-once delivery ke neeche non-idempotent handler likhna.
- Consumers ko downstream database ya single-group ordering ceiling se aage scale karna.
- Sirf depth par autoscale karna jab sabse purana message chupchaap purana ho raha ho, aur poison messages ko bina receive limit ya DLQ ke retry karna.

## Summary

- **Queue wait ko jagah badalti hai.** Broker ke job store karne par producer `202 Accepted` deta hai; consumers apni pace par drain karte hain, aur aakhiri job ka wait design ka hissa hai.
- **Drain time net rate hai.** 300 jobs 25 per second par bina arrivals 12 seconds, 10 arrivals per second par 20 seconds, aur 25 arrivals per second par kabhi drain nahi hote.
- **Queue log nahi hai.** Queue har message ek consumer ko dekar acknowledgement par delete karti hai; log messages har group ke padhne aur replay ke liye rakhta hai.
- **Visibility timeout duplicates aur recovery ka trade-off hai.** Chhota timeout dheeme jobs duplicate karta hai, bada crash recovery der se karta hai; idempotent handlers redelivery ko surakshit rakhte hain.
- **Scaling ki ceilings hain.** Downstream capacity aur per-group ordering useful consumers rok-te hain; backlog per worker aur sabse purani age par scale karo, poison retries DLQ mein bandho.

Aage delivery-guarantees chapter poochta hai ki redelivery sach mein kya vaada karti hai: at-most-once, at-least-once, aur exactly-once broker feature kyun nahi, consumer ki property kyun hai.

## Practice

1. Backlog mein 900 jobs hain. Workers 30 jobs per second drain karte hain aur 15 naye jobs per second aate rehte hain. Backlog kitni der mein saaf hoga?

:::answer
Net rate 30 - 15 = 15 jobs per second hai, isliye 900 / 15 = 60 seconds. Arrivals bhoolne par galat vaada 30 seconds hota.
:::

2. Har worker 4 jobs per second khatam karta hai aur traffic ko 72 jobs per second chahiye, lekin database sirf 48 writes per second leta hai. Kitne workers kaam ke hain, aur queue ka kya hoga?

:::answer
72 / 4 = 18 workers traffic se milte, lekin database useful workers ko 48 / 4 = 12 par rokta hai. Drain 48 per second par rukega, isliye backlog 72 - 48 = 24 jobs per second badhega, jab tak arrivals na ghatein, database scale na ho, ya producers rate-limit na hon.
:::

3. Job ka normal processing time 35 seconds hai aur visibility timeout 20 seconds. Kya hoga, aur kaun se do badlaav theek karenge?

:::answer
Har job chalte hue t=20 par phir dikhne lagega, isliye doosra worker use saath-saath chalega. Timeout normal processing time se upar karo (ya heartbeat se badhao), aur handler idempotent rakho taaki bachi hui duplicate delivery duplicate side effect na kare. Bade timeout ki keemat sach-much crash hue worker ki dheemi recovery hai.
:::

4. Ek team "safe rehne" ke liye saare orders ek FIFO message group mein daal deti hai aur throughput gir jaata hai. Kya galat hua, aur ilaaj kya hai?

:::answer
Ordering per group hoti hai, isliye ek global group ek serial lane hai; consumers uske paar parallel nahi ho sakte. Us entity se group karo jise sequence chahiye, jaise account ya order id, taaki independent entities parallel chalein aur har entity ke steps ordered rahein.
:::

## Interview Q&A

:::qa
Queue use karne par producer sach mein kis cheez ka wait karta hai?
---
Say: "Sirf broker ke message durably store karke acknowledge karne ka, consumer ke job khatam karne ka nahi. Isiliye API jaldi 202 Accepted de sakti hai. Client phir status endpoint poll karta hai ya job poora hone par callback paata hai."
:::

:::qa
Drain time kaise nikaalte ho, aur queue kab kabhi drain nahi hoti?
---
Say: "Drain time depth ko net rate se bhaag dena hai, drain rate ghata arrival rate. 300 jobs 25 per second par 10 arrivals ke saath 300 baanta 15, matlab 20 seconds. Arrivals drain rate ke barabar ya zyada hon toh backlog kabhi saaf nahi hota; queue bursts sambhalti hai, lagatar overload nahi."
:::

:::qa
Queue ya log: kaise chunte ho?
---
Say: "Queue kaam baant-ti hai: har message ek competing consumer ko milta hai aur acknowledgement par delete hota hai. Log messages rakhta hai, har consumer group apna offset rakhta hai, aur replay mumkin hai. Jo job koi bhi free worker ek baar kare uske liye queue, aur jahan kai readers ko poori history chahiye wahan log chunta hoon."
:::

:::qa
Visibility timeout kya karta hai, aur use kaise set karte ho?
---
Say: "Message lene par woh timeout tak chhup jaata hai; delete karna success ka acknowledgement hai, aur timeout khatam hone par woh redelivery ke liye dikhne lagta hai. Main use normal processing time se upar rakhta hoon aur lambe jobs ke liye badhata hoon, kyunki chhota timeout sehatmand kaam duplicate karta hai aur bada crash recovery der se karta hai. Har haal mein handler idempotent rehta hai."
:::

:::qa
Consumers autoscale kaise karte ho?
---
Say: "Backlog per worker aur sabse purane message ki age par, kyunki sirf depth chhupa deti hai ki user kitna wait kar raha hai. Fleet ko downstream ceiling par cap rakhta hoon — database write capacity ya per-group ordering — kyunki uske aage ke workers database ke andar queue lagate hain."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [Amazon SQS Developer Guide](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
2. [SQS visibility timeout](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html)
3. [SQS FIFO queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html)
4. [SQS dead-letter queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)
5. [HTTP 202 Accepted (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/202)
6. [Redis Streams](https://redis.io/docs/latest/develop/data-types/streams/)

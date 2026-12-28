---
title: "Backpressure and dead-letter queues"
slug: backpressure-dlq
section: system-design
description: "Bounded queues, load shedding banam queueing delay, Little's law, poison messages aur alerting ke saath safe DLQ replay."
tags: ["backpressure","dlq","poison"]
code: java
interview:
  prompt: "Consumers fall behind during a sale and one malformed message keeps failing at the head of the queue. In 90 seconds: how do you stop the backlog from taking the whole system down?"
  junior: "I will make the queue bigger and add more consumers so messages are processed faster. Failed messages can be retried until they succeed, so nothing is lost."
  senior: "Bound the queue and shed low-priority work early with 429 or 503 and Retry-After, because an unbounded queue only turns overload into stale latency. Little's law sizes it: at 200 arrivals per second and 0.5 seconds in system, about 100 are in flight, and a 6,000 backlog draining at a net 20 per second needs 5 minutes. Cap poison-message attempts at about 3, move it to a DLQ with error context, fix the cause, then replay idempotently at a limited rate."
---

## Why it matters

Kitchen ka sink picture hai: nal drain se tez chale toh paani badhta hai — nal dheema karo, drain chauda karo, ya overflow dekho. Servers ke saamne wahi hisaab hai. Kaam process hone se tez aaye toh kuch dena padega: ya queue bina hadd badhe jab tak memory ya latency phate, ya system jaldi pushback karke woh load shed kare jo serve nahi kar sakta.

Backpressure wahi pushback hai; dead-letter queue (DLQ) baar-baar fail hota kaam park karti hai taaki woh peeche ke sab ko rokna band kare. Asli job mein yeh har queue consumer aur overloaded API mein dikhta hai.

## Definition

**Backpressure** ka matlab hai busy component upstream ko ishara kare ki dheere bhejo ya band karo, chupchaap unlimited kaam nigalne ki jagah. **Dead-letter queue** ek alag queue hai jahan baar-baar fail hone wale messages tay attempts ke baad bheje jaate hain, jaanch aur baad ke replay ke liye. Chhota example: capacity 4 wali queue mein 6 arrivals aayein toh 4 accept aur 2 shed hote hain, yeh dikhane ki jagah ki saare 6 samay par serve honge.

### Queueing delay banam load shedding

Queue bursts sokhti hai, lekin har queued item intezaar karta hai aur purana hota hai. Arrivals service rate se upar rahein toh queue sirf badhti hai: latency chadhti hai, deadlines line mein guzarti hain, aur server woh mehenga kaam karta hai jiska koi intezaar nahi kar raha. Unbounded queue overload hatati nahi; use delay aur phir crash mein badalti hai.

Load shedding kuch kaam jaldi aur saste mein reject karta hai — aam taur par `Retry-After` ke saath 429 ya 503 — taaki accept hua kaam samay par khatam ho. Low-priority ya expire hua kaam pehle, kinare par, mehenga processing se pehle shed karo. Kuch requests tez fail hoti hain, saari ke dheere saath fail hone ki jagah.

### Little's law: system mein kitna hai

Little's law: L = λ × W, jahan L system mein average items, λ arrival rate, aur W andar bitaya average samay hai. λ = 200 per second aur W = 0.5 second par L = 100 in flight hain. Slowdown W ko 2 second kar de toh L 400 — chaar guna memory aur queue slots, traffic badle bina. Isiliye slowdowns queues tez bharte hain, aur L baandhna shedding ka faisla majboor karta hai.

Backlog drain bhi wahi hisaab hai: 6,000 backlog, 100 per second service, 80 per second arrivals — net 20 per second, 300 second yani 5 minute. Arrivals service rate ke barabar hon toh backlog kabhi drain nahi hota; sirf zyada capacity, per item kam kaam, ya shedding theek karta hai.

### Bounded queues aur signal aage bhejna

Har queue aur thread pool baandho. Hadd par soch kar chuno: producer block karo (asli backpressure, pipelines mein accha), error se shed karo (API kinare par accha), ya purane/low-priority items girao (telemetry mein fresh, complete se behtar). Chupchaap kabhi mat badho. Signal upstream bhi jaaye: producer badhte broker backlog mein publish karta rahe toh pressure sirf hata hai. Consumer lag — consumer naye message se kitna peeche hai — yeh batata hai.

### Poison messages aur DLQ

Poison message har baar fail hota hai: bigda payload, parse na hone wala schema, ek input par bug. Use hamesha retry karna peeche ke messages rokta hai, khaas kar ordering matter kare toh. Attempts cap karo (example 3), message error context ke saath DLQ mein bhejo, main queue behne do. DLQ depth zero se upar aur sabse purane message ki umar par alert karo — chup DLQ extra steps wala data loss hai (yeh observability chapter mein seekhoge) — aur DLQ ko retention limit do.

### Replay safety

Pehle root cause theek karo — parser fix deploy karo, bigda data sudharo — warna replay hue messages phir poison honge. Consumer idempotent rakho (idempotency chapter): message aadha succeed ho chuka ho sakta hai, replay double-charge na kare. Limited rate par redrive karo; 50,000 park messages ubharte system mein daalna khud banaya spike hai. Queue aur error rate dekho, aur redrive se pehle jaancho — pichhle hafte ka payment instruction purana ho sakta hai, use discard karo, replay nahi.

### Trade-offs

| Row | Unbounded queue | Bounded + producer block | Bounded + shed (429/503) | N attempts ke baad DLQ |
| --- | --- | --- | --- | --- |
| Overload ka vyavhaar | Delay badhta hai, phir crash | Producer consumer ki raftaar par dheema | Extra tez aur dikhai dete hue fail | Poison park, queue behti rehti hai |
| Accept hue kaam ki latency | Bina hadd bigadti hai | Queue size se bandhi | Surakshit; accept hua kaam khatam hota hai | Normal messages par asar nahi |
| Data loss | Crash par, shayad saara queued | Producer ke intezaar tak koi nahi | Shed requests, faisle se | Koi nahi agar DLQ monitored aur replayed ho |
| Kab use karein | Production mein lagbhag kabhi nahi | Pipelines, stream processing | API kinare, user-facing traffic | Fail hote messages wale queue consumers |
| Aam galti | Maan-na ki queue overload sokh legi | Deadlock agar producer-consumer ek pool share karein | Bina `Retry-After` shed, retry storms laakar | DLQ jis par koi alert ya replay nahi karta |

Kaunsa chunein? Har queue baandho; pipelines mein block karo, kinare par `Retry-After` ke saath shed karo, baar-baar fail messages monitored DLQ mein park karo. Unbounded der se aaya crash hai, strategy nahi.

### Failure modes aur unke ilaaj

**Unbounded queue growth.** Arrivals service rate se upar, memory-latency chadhte hain, process sab ka kaam liye marta hai. Ilaaj: bounded queues, spasht overflow policy — block, shed, ya priority se drop.

**Deadline ke baad queueing.** Callers timeout ho jaate hain, phir server woh kaam karta hai jo koi nahi chahta. Ilaaj: queued kaam par deadlines; deadline guzar chuke items process se pehle girao ya shed karo.

**Poison message ki head-of-line blocking.** Ek bigda message saamne hamesha retry hota hai jabki sehatmand messages peeche intezaar karte hain. Ilaaj: attempts cap karo aur failures DLQ mein bhejo taaki main queue behe.

**DLQ kabristan ban jaaye.** Messages park, alert koi nahi, retention expire, data chupchaap khoya. Ilaaj: depth aur sabse purane message ki umar par alert; malik aur replay/discard ka faisla tay karo.

**Andha mass replay.** Poori DLQ toote ya ubharte system mein ek saath redrive, phir poison ya spike. Ilaaj: pehle root cause theek karo, idempotently aur rate-limit se replay karo, errors dekho.

**Retry storm laane wali shedding.** Reject hue clients turant aur saath retry karte hain, overload dobara bana kar (yeh retries-and-backoff chapter mein seekhoge). Ilaaj: jittered client backoff ke saath `Retry-After`, aur mehenga kaam shuru hone se pehle jaldi shed karo.

## Example

### Estimation: Little's law aur drain time

Arrivals λ = 200 per second, average samay W = 0.5 second: L = 200 × 0.5 = 100 in flight. Slowdown W ko 2 second kare toh L = 200 × 2 = 400 — traffic badle bina chaar guna concurrent kaam. Concurrency 150 par baandho toh extra jaanboojh kar shed ya queue hota hai, galti se 400 tak jama hone ki jagah.

Drain check: backlog 6,000, service 100 per second, arrivals 80 per second. Net drain 20 per second use 6,000 / 20 = 300 second, 5 minute, mein saaf karta hai. Arrivals 100 per second hon toh net drain zero aur backlog permanent, jab tak capacity ya shedding na badle.

Pehla program overflow shed karti bounded queue dikhata hai. Guess karo 6 arrivals mein se kitne accept honge.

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

**Expected output** (haath se trace kiya; build is program ko chalata hai)

```output
arrivals=6 accepted=4 shed=2 queue size=4
after processing 2, queue size=2
after 2 more arrivals, queue size=4
```

Doosra program attempts cap karke poison message DLQ mein park karta hai; sehatmand behte rehte hain.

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

**Expected output** (haath se trace kiya; build is program ko chalata hai)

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

Pehla program: capacity 4, arrivals m1–m4 accept, size 4. m5 aur m6 bhari queue paakar shed hote hain: accepted=4, shed=2. Consumer do process karta hai, size 2, do naye arrivals use 4 kar dete hain. Kuch hadd se aage queue nahi hota.

Doosra program: A attempt 1 par succeed. B poison hai, attempts 1–3 fail, cap par DLQ mein jaata hai. C attempt 1 par normal process hota hai, B se ruke bina. DLQ size 1, B liye, fix aur savdhaan replay ke intezaar mein.

## Common mistakes

- Queues aur thread pools unbounded chhodna, taaki overload memory growth aur phir crash bane.
- Requests ko unki deadline ke baad queue karna aur phir woh kaam karna jiska koi intezaar nahi kar raha.
- Poison message ko hamesha retry karna jabki sehatmand messages peeche intezaar karte hain.
- Bina depth ya sabse purane message ki umar par alert ke DLQ banana, taaki park hua data chupchaap expire ho jaaye.
- Root cause theek karne se pehle poori DLQ poori raftaar se replay karna.
- Bina `Retry-After` ke load shed karna, taaki clients turant retry karke overload dobara banayein.

## Summary

- **Har queue baandho.** Overflow faisla hona chahiye — block, shed, ya priority se drop — process ke marne tak chup growth kabhi nahi.
- **Little's law dher ka size batata hai.** L = λ × W: 200 per second par W ko 0.5 se 2 second karna in-flight kaam 100 se 400 kar deta hai, traffic badle bina.
- **Accept hue kaam ko bachaane jaldi shed karo.** Extra ko `Retry-After` ke saath 429/503 se reject karna accept hui requests ko samay par khatam rakhta hai, sab ke dheere saath fail hone ki jagah.
- **Poison park karo, behna jaari rakho.** Attempts cap karo, baar-baar ki failures DLQ mein bhejo, aur depth zero se upar aur sabse purane message ki umar par alert karo.
- **Savdhaani se replay karo.** Pehle root cause theek karo, consumer idempotent rakho, redrive rate-limit karo, aur jo messages kabhi replay nahi hone chahiye unhe discard karo.

Agla, event-driven chapter queues par banta hai: systems ek doosre ko seedha call karne ki jagah events par react karte hain.

## Practice

1. Arrivals 300 requests per second hain aur system mein average samay 0.2 second hai. L kya hai? Slowdown samay ko wahi arrival rate par 1 second kar deta hai — ab L kya hai?

:::answer
L = λ × W = 300 × 0.2 = 60 requests in flight. W = 1 second par L = 300 × 1 = 300. Traffic nahi badla; slowdown ne akele concurrent kaam paanch guna kar diya.
:::

2. Ek backlog mein 9,000 messages hain. Consumers 150 per second process karte hain jabki 120 naye messages per second aate hain. Backlog saaf hone mein kitna samay lagega, aur arrivals 150 per second ho jayein toh kya badalta hai?

:::answer
Net drain 150 − 120 = 30 per second hai, isliye saaf karne mein 9,000 / 30 = 300 second, 5 minute, lagte hain. 150 arrivals per second par net drain zero hai aur backlog bina zyada capacity ya shedding ke kabhi saaf nahi hota.
:::

3. Ek bounded queue ki capacity 3 hai. Consumer busy hote hue paanch messages aate hain, phir consumer 1 process karta hai, phir 2 aur aate hain. Kitne shed hue, aur final queue size kya hai?

:::answer
Pehle 3 queue bharte hain aur 2 shed hote hain. 1 process karne se size 2 girta hai, 1 slot khaali chhod kar, isliye 2 naye arrivals mein se 1 accept aur 1 shed hota hai. Kul shed 3, final size 3. Har arrival par hadd lagana hi poori baat hai.
:::

4. Parser bug ke baad DLQ mein 20,000 messages hain. Bug theek ho gaya hai. Consumer idempotent hai aur 500 messages per second process karta hai, normal traffic 400 per second use karta hai. Replay kaise karoge, aur safe rate par kitna samay lagega?

:::answer
Us rate par redrive karo jo spare capacity sokh sake: lagbhag 100 per second, isliye 20,000 messages 200 second lete hain. Redrive ke dauraan error rate aur queue lag dekho aur failures phir dikhein toh ruko. Saare 20,000 ek saath daalna consumer aur normal traffic ko duba dega.
:::

## Interview Q&A

:::qa
Backpressure kya hai, aur bas badi queue kyun nahi?
---
Bolo: "Backpressure busy component ka upstream ko ishara hai ki dheere karo ya shed karo, unlimited kaam nigalne ki jagah. Badi queue overload ko sirf der karti hai: latency badhti hai, deadlines line mein guzarti hain, aur process aakhir mein sab ka kaam liye mar jaata hai. Bounded queues faisla jaldi majboor karti hain, jab woh abhi sasta hai."
:::

:::qa
Little's law numbers ke saath samjhao.
---
Bolo: "L barabar lambda guna W: system mein average items barabar arrival rate guna andar ka average samay. 200 requests per second aur aadha second har ek par 100 in flight hain. Slowdown samay 2 second kar de toh traffic badle bina 400 in flight hain — isiliye slowdowns mein queues bharti hain."
:::

:::qa
Load shedding ya queueing: kaunsa aur kab?
---
Bolo: "Queueing chhote bursts sokhti hai, lekin lagaataar overload queueing ko deadlines ke baad ke delay mein badal deta hai. Shedding extra ko Retry-After ke saath 429 ya 503 se jaldi reject karta hai, pehle se accept hue kaam ko bacha kar. Main low-priority aur expire hua kaam pehle shed karta hoon, kinare par, mehenga processing se pehle."
:::

:::qa
Poison message kya hai aur DLQ kaise madad karti hai?
---
Bolo: "Poison message har attempt fail hota hai — bigda payload ya ek input par bug — aur peeche ke sehatmand messages rokta hai. Capped attempts ke baad woh apne error context ke saath dead-letter queue mein chala jaata hai, main queue phir behti hai, aur hum DLQ depth aur sabse purane message ki umar par alert karte hain taaki kuch chupchaap park na ho."
:::

:::qa
DLQ ko surakshit replay kaise karte ho?
---
Bolo: "Pehle root cause theek karo, warna messages phir poison honge. Consumer idempotent hona chahiye kyunki message aadha succeed ho chuka ho sakta hai. Phir spare capacity ke sokhne wale limited rate par redrive karo, errors aur lag dekho, aur purane messages ko sab andha replay karne ki jagah discard karo."
:::

## Problems

Is course ke peeche ke official docs:

1. [SQS dead-letter queues (AWS)](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)
2. [SQS visibility timeout (AWS)](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html)
3. [503 Service Unavailable (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/503)
4. [Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
5. [429 Too Many Requests (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429)
6. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

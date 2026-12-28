---
title: "Retries and backoff"
slug: retries-and-backoff
section: system-design
description: "Retry amplification ka hisaab, full jitter ke saath exponential backoff, retry budgets, retryable errors aur deadline ke saath timeouts."
tags: ["retry","backoff","timeout"]
code: java
interview:
  prompt: "A dependency blips and retries from the client, gateway and service make the outage worse. In 90 seconds: where should retries live, and how do you bound the amplification?"
  junior: "Retry three times at every layer so transient failures recover. Immediate retries are fastest, and each layer only adds three extra attempts."
  senior: "Retries multiply, not add: three layers making up to 4 attempts each turn one request into 64 at the deepest service, so 100 users can produce 6,400 attempts during an outage. Retry at one layer only, with exponential backoff and full jitter, a small attempt cap, a per-attempt timeout and an overall deadline. Add a retry budget, for example 10% so 100 originals allow 10 retries, retry only transient errors while respecting Retry-After, and require an idempotency key before retrying a create."
---

## Why it matters

Busy dost ka phone picture hai: line engaged ho toh har second redial bekaar hai, aur hazaar log ek saath redial karein toh exchange gir jaata hai. Services yahi karti hain: chhoti failure retries shuru karti hai, retries sangharsh karte server par load jodti hain, aur jhatka outage ban jaata hai — retry storm.

Retries phir bhi rakhne layak hain: kai failures sach mein chhoti hoti hain. Hunar hai itna dheere, itna random aur itna kam retry karna ki ilaaj beemari se bura na ho. Asli job mein yeh har HTTP client, queue consumer aur service-to-service call mein dikhta hai jo aap configure karte ho.

## Definition

**Retry** failed request ko is ummeed mein dohrata hai ki failure temporary thi. **Backoff** attempts ke beech wait lamba karta hai, aam taur par har baar double, aur **jitter** us wait ko random karta hai taaki kai clients ek saath retry na karein. Chhota example: 100, 200, 400, 800 ms par capped waits chaar retries ko zyada se zyada lagbhag 1.5 second mein failaate hain, ek hi millisecond mein chaar turant repeats ki jagah.

### Amplification: retries multiply hoti hain

Ek retry policy nirdosh lagti hai; stacked policies multiply hoti hain. Client 3 baar retry kare toh zyada se zyada 4 attempts. Call chain ki 3 layers mein se har ek wahi kare toh ek original request sabse gehri service par 4 × 4 × 4 = 64 attempts ban sakti hai. 100 original requests par yeh zyada se zyada 6,400 downstream attempts hain — bilkul tab jab woh service pehle se fail ho rahi hai. Yeh worst-case hisaab hai, roz ka traffic nahi, lekin storms paribhasha se worst case hote hain.

Bachaav mil kar kaam karte hain: sirf ek layer par retry karo (aam taur par user ke sabse paas wali, ya deadline ki malik), attempts cap karo, jitter ke saath backoff jodo, aur retry budget lagao taaki retries normal traffic ka chhota hissa rahein.

### Full jitter ke saath exponential backoff

Exponential backoff har attempt par wait cap double karta hai: 100 ms base par caps 100, 200, 400, 800, 1,600 ms chalte hain, phir 2,000 ms jaisi ceiling badhna rok deti hai. Bina jitter ke, saath fail hue saare clients wahi cap wait karke saath retry karte hain — storm bas baad ke ek synchronised pal par chala jaata hai. Full jitter asli sleep ko 0 aur cap ke beech uniformly chunta hai, isliye average sleep cap ki aadhi hoti hai aur clients poori window mein fail jaate hain. Server `Retry-After` header bheje toh uska samman karo; woh apni recovery aapke formula se behtar jaanta hai.

### Retry budgets

Budget retries ko per-request count ki jagah traffic ke hisse ke roop mein cap karta hai. Example: recent window mein original requests ke 10% tak retries allow karo: 1,000 originals 100 retry tokens kamaate hain, aur tokens khatam hote hi failures retry ki jagah turant surface hoti hain. Asli outage mein yeh fleet ko mari hui dependency ko peetne se rokta hai, jabki normal samay mein asli chhoti failures phir bhi retry hoti hain. Per-request attempt caps aur global budget alag sawaalon ke jawab hain; dono use karo.

### Retryable aur non-retryable errors

Woh failures retry karo jo khud theek ho sakti hain: timeouts, connection resets, aur 502, 503, 504 responses; 429 sirf server ke maange delay ke baad retry karo. Woh errors retry mat karo jo bilkul waisi dohraati hain: 400 validation failures, 401 aur 403 auth failures, aur zyadaatar 404 — wahi request wahi jawab laayegi, dheere. 409 conflict aapke semantics par nirbhar hai; 500 ambiguous hai aur chhota attempt cap maangta hai, andha bharosa nahi. Non-retryable error ko retry karna safalta ke zero chance ke saath shudh extra load hai.

### Timeouts aur deadlines retries ke saath jodte hain

Bina per-attempt timeout ke retry policy pehli attempt par hamesha ke liye atak sakti hai aur kabhi retry hi na kare. Bahut chhota timeout apna jaal hai: client haar maan kar retry karta hai jabki server abhi kaam kar raha hai, toh ek request do overlapping executions ban jaati hai — isiliye non-idempotent `POST` ko retry karne ke liye idempotency key chahiye (idempotency chapter). Poore operation ke liye overall deadline rakho aur jab agla attempt usmein fit na ho toh retry band karo. Example: 300 ms timeout wale 5 attempts aur 1,500 ms jodne wale backoff caps zyada se zyada 5 × 300 + 1,500 = 3,000 ms le sakte hain; caller ki deadline 2,000 ms hai toh woh policy kagaz par hi bahut dheemi hai.

Retries chhote jhatke sambhalti hain; band padi dependency nahi sambhalti. Woh circuit breaker ka kaam hai — call band karo, fast fail karo, kabhi-kabhi probe karo — jo agla chapter hai. Retries, breaker aur budget standard trio hai.

### Trade-offs

| Row | Turant retry | Fixed delay | Exponential, bina jitter | Exponential + full jitter |
| --- | --- | --- | --- | --- |
| Sangharsh karte server par load | Sabse zyada, turant | Faila lekin synchronised | Faila, phir bhi synchronised | Faila aur desynchronised |
| Chhoti failure se recovery | Sabse tez | Ek fixed delay | Pehle tez, baad mein dheere | Average mein tez, cap ki aadhi |
| Storm ka khatra | Gambheer | Zyada | Beech ka | Chaaron mein sabse kam |
| Kab use karein | Network par lagbhag kabhi nahi | Simple internal jobs | Ek client, fleet effect nahi | Clients ki fleet, shared dependency |
| Aam galti | Retry storm | Sab ek hi tick par retry karte hain | Har cap par synchronised lehrein | Cap aur deadline bhool jaana |

Kaunsa chunein? Full jitter ke saath exponential backoff, chhota attempt cap, per-attempt timeout, overall deadline aur retry budget — aur call chain ki sirf ek layer par retry.

### Failure modes aur unke ilaaj

**Retry storm.** Ek failure har client ko saath retry karati hai, aur retries server ko asli fault saaf hone ke baad bhi dabaye rakhti hain. Ilaaj: full jitter ke saath backoff, attempt caps aur retry budget.

**Layered amplification.** Client, gateway aur service har ek 3 baar retry karte hain, ek request ko zyada se zyada 64 bana kar. Ilaaj: ek layer par retry karo; andar wali layers fast fail karein aur deadline ke malik ko tay karne dein.

**Non-idempotent POST retry karna.** Pehli attempt sach mein succeed hui thi lekin timeout ho gayi, toh retry doosra order ya charge banati hai. Ilaaj: request par idempotency key, ya creates ko andha retry mat karo.

**Permanent errors retry karna.** Validation aur auth failures load jodte hue bilkul waisi dohraati hain. Ilaaj: errors classify karo; sirf transient retry karo, aur 429 par `Retry-After` ka samman karo.

**Timeout nahi, ya bina deadline ke timeout.** Attempts atakti hain, ya retries caller ke parwah chhodne ke bahut baad tak chalti hain. Ilaaj: per-attempt timeout ke saath overall deadline jo aage ki retries cancel kare.

**Server ke ishare ko nazarandaaz karna.** Server `Retry-After` ke saath 503 bhejta hai, aur clients phir bhi pehle retry karte hain. Ilaaj: `Retry-After` ko minimum wait maano, phir uske upar jitter jodo.

## Example

### Estimation: 64 guna worst case

3 layers, har ek zyada se zyada 3 retries: har layer 4 attempts. Ek original sabse gehri service tak 4 × 4 × 4 = 64 baar pahunch sakta hai; outage mein 100 users par zyada se zyada 6,400 attempts, jab service sabse kam kaabil hai. Do layers se retries hatane par 4 per original, kul 400 — configuration se solah guna kami. 10% budget aur cap karta hai: 100 originals par sirf 10 retries.

Pehla program woh amplification ginata hai. Output padhne se pehle sabse gehri layer ke attempts guess karo.

```java RetryAmplificationDemo.java run
// Retries at stacked layers multiply, they do not add.
public class RetryAmplificationDemo {
    public static void main(String[] args) {
        int retriesPerLayer = 3;
        int attemptsPerLayer = 1 + retriesPerLayer;
        int layers = 3;
        int perOriginal = 1;
        for (int layer = 1; layer <= layers; layer++) {
            perOriginal *= attemptsPerLayer;
            System.out.println("after layer " + layer
                + ": attempts per original=" + perOriginal);
        }
        int originals = 100;
        System.out.println("originals=" + originals
            + ", worst-case deepest attempts=" + originals * perOriginal);
        System.out.println("retry at one layer only: worst-case="
            + originals * attemptsPerLayer);
    }
}
```

**Expected output** (haath se trace kiya; build is program ko chalata hai)

```output
after layer 1: attempts per original=4
after layer 2: attempts per original=16
after layer 3: attempts per original=64
originals=100, worst-case deepest attempts=6400
retry at one layer only: worst-case=400
```

Doosra program backoff caps aur average full-jitter sleep print karta hai, jo cap ki aadhi hoti hai. Padhne se pehle aakhiri cap guess karo.

```java BackoffJitterDemo.java run
// Exponential caps with full jitter: sleep is uniform in [0, cap].
public class BackoffJitterDemo {
    public static void main(String[] args) {
        int baseMs = 100;
        int ceilingMs = 2000;
        int totalAverageMs = 0;
        for (int attempt = 0; attempt < 6; attempt++) {
            int cap = Math.min(ceilingMs, baseMs * (1 << attempt));
            int averageSleep = cap / 2; // full jitter averages half the cap
            totalAverageMs += averageSleep;
            System.out.println("retry " + (attempt + 1) + ": cap=" + cap
                + "ms, average sleep=" + averageSleep + "ms");
        }
        System.out.println("total average wait=" + totalAverageMs + "ms");
    }
}
```

**Expected output** (haath se trace kiya; build is program ko chalata hai)

```output
retry 1: cap=100ms, average sleep=50ms
retry 2: cap=200ms, average sleep=100ms
retry 3: cap=400ms, average sleep=200ms
retry 4: cap=800ms, average sleep=400ms
retry 5: cap=1600ms, average sleep=800ms
retry 6: cap=2000ms, average sleep=1000ms
total average wait=2550ms
```

## Dry run

Pehla program: attempts per layer 1 + 3 = 4 hai. 3 layers mein multiply karne se 4, phir 16, phir 64 attempts per original request sabse gehri service par bante hain. 100 originals par yeh 6,400 worst-case attempts hain. Sirf ek layer par retry karne se 4 per original, kul 400, bante hain.

Doosra program: caps 100 ms base se double hote hain — 100, 200, 400, 800, 1,600 — aur chhatha 3,200 hota lekin 2,000 ms ceiling use 2,000 par rokti hai. Full jitter 0 aur cap ke beech uniformly sota hai, isliye averages caps ki aadhi hain: 50, 100, 200, 400, 800, 1,000, chhah retries mein kul 2,550 ms average wait jod kar.

## Common mistakes

- Bina delay ke turant retry karna, taaki sangharsh karta server aur zor se pite.
- Bina jitter ke exponential backoff, taaki poori fleet synchronised lehron mein retry kare.
- Call chain ki har layer par retry karna, attempts ko jodne ki jagah multiply karke.
- 400 aur 403 responses retry karna jo har baar bilkul waisi fail hongi.
- Per-attempt timeout nahi, taaki pehli attempt atke aur retry kabhi ho hi na.
- Bina idempotency key ke payment POST retry karna, ek timeout ko do charges bana kar.

## Summary

- **Retries layers mein multiply hoti hain.** 3 layers mein har ek par teen retries zyada se zyada 4 × 4 × 4 = 64 attempts per original request hain; sirf ek layer par retry karo.
- **Backoff aur full jitter load failaate hain.** Caps base se ceiling tak double hote hain, aur [0, cap] mein uniformly sona cap ki aadhi average deta hai aur clients ko desynchronise karta hai.
- **Budgets fleet ko cap karte hain.** Retries ko traffic ke chhote hisse, jaise 10%, tak allow karna outage ko khud banaye storm banne se rokta hai.
- **Sirf transient errors retries ke layak hain.** Timeouts aur 502/503/504 haan; validation aur auth failures nahi; 429 `Retry-After` ka intezaar karta hai.
- **Timeouts aur deadlines policy ko baandhte hain.** Per-attempt timeout, overall deadline, aur creates ke liye idempotency key retries ko atakne ya kaam dohraane se rokte hain.

Agla, circuit-breaker chapter saathi pattern cover karta hai: band padi dependency ko retry karne ki jagah use call karna band karo.

## Practice

1. Do layers har ek zyada se zyada 2 baar retry karti hain. Outage ke dauraan ek original request aati hai. Sabse gehri service par worst-case attempts kitne hain, aur sirf ek layer retry kare toh kya banta hai?

:::answer
Har layer zyada se zyada 3 attempts karti hai, toh do layers 3 × 3 = 9 attempts per original deti hain. Sirf ek layer par retry karne se 3 bante hain. Bachat multiplication hatane se aati hai, chhote delays se nahi.
:::

2. Base backoff 50 ms hai, ceiling 400 ms, full jitter. Pehli paanch retries ke caps aur har ek ki average sleep likho.

:::answer
Caps double hote hain: 50, 100, 200, 400, phir ceiling 400 rokti hai. Average full-jitter sleeps caps ki aadhi hain: 25, 50, 100, 200, 200 ms.
:::

3. Ek service ko window mein 2,000 original requests milti hain aur retry budget 10% hai. Ek dependency fail hoti hai aur har request 3 retries chahti hai. Budget kitni retries allow karta hai, aur baaki ka kya hota hai?

:::answer
Budget window mein 200 retries allow karta hai. Woh tokens kharch hote hi aage ki failures bina retry ke turant surface hoti hain, dependency ko bacha kar aur callers ke liye fast fail karke.
:::

4. Ek call ka per-attempt timeout 250 ms hai, zyada se zyada 4 attempts, aur unke beech backoff caps 100, 200, 400 ms hain. Worst-case kul samay kya hai, aur kya woh 1,500 ms deadline mein fit hota hai?

:::answer
Attempts zyada se zyada 4 × 250 = 1,000 ms aur waits zyada se zyada 100 + 200 + 400 = 700 ms lete hain, kul 1,700 ms worst case. Woh 1,500 ms deadline mein fit nahi hota; ek attempt kaato, timeout chhota karo, ya caps ghatao.
:::

## Interview Q&A

:::qa
Retries outage ko aur bura kyun bana sakti hain?
---
Bolo: "Retries bilkul tab load jodti hain jab server sangharsh kar raha hai, aur stacked policies multiply hoti hain: 3 layers mein har ek par 3 retries zyada se zyada 64 attempts per original request hain. Synchronised retries fault saaf hone ke baad bhi server ko dabaye rakhti hain. Backoff, jitter, budgets aur ek layer par retry ilaaj ko beemari se chhota rakhte hain."
:::

:::qa
Full jitter kya hai aur kyun use karte hain?
---
Bolo: "Exponential backoff har attempt par wait cap double karta hai; full jitter zero aur us cap ke beech uniform random samay sota hai, cap ki aadhi average ke saath. Bina jitter ke, saath fail hue saare clients lehron mein saath retry karte hain. Jitter fleet ko poori window mein faila deta hai."
:::

:::qa
Kaunsi errors retry karte ho, aur kaunsi nahi?
---
Bolo: "Main transient failures retry karta hoon: timeouts, connection resets, 502, 503 aur 504, aur 429 sirf Retry-After ke baad. Main 400, 401 aur 403 jaisi validation ya auth failures retry nahi karta, kyunki wahi request wahi jawab laati hai. Ambiguous 500s ko chhota attempt cap milta hai."
:::

:::qa
Timeouts aur deadlines retries ke saath kaise jodte hain?
---
Bolo: "Har attempt ko apna timeout chahiye, warna pehli attempt hamesha atak sakti hai. Poore operation ko deadline chahiye, aur retries tab rukti hain jab agla attempt usmein fit na ho. Bahut chhota timeout kaam bhi dohraata hai, isliye creates ko retry se pehle idempotency key chahiye."
:::

:::qa
Retry budget kya hai, aur attempt cap se kaise alag hai?
---
Bolo: "Attempt cap ek request ko seemit karta hai; budget fleet ko seemit karta hai, example ke liye window mein original traffic ke 10% tak retries. Budget kharch hote hi failures turant surface hoti hain. Yeh mari hui dependency ko pitne se rokta hai, normal samay mein asli jhatkon ko retry karte hue."
:::

## Problems

Is course ke peeche ke official docs:

1. [HTTP status codes (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
2. [Retry-After header (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
3. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
4. [SQS visibility timeout (AWS)](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html)
5. [Idempotent (MDN glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Idempotent)
6. [429 Too Many Requests (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429)

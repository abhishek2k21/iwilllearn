---
title: Notification system
slug: notification-system
section: system-design
description: "Roz 20M events, har ek 2 channels par, lagbhag 460 jobs/s bante hain; idempotency keys duplicate sends rokti hain, aur exactly-once delivery ka promise koi imaandar design nahi karta."
tags: [notification, dedup, queue]
code: java
interview:
  prompt: "OTPs are stuck behind a marketing campaign and some users got the same SMS twice. In 90 seconds: how do you prioritise, deduplicate and retry without promising exactly-once?"
  junior: "Put all notifications in one queue and retry each send until the provider confirms. That keeps order simple and should give exactly-once delivery."
  senior: "Split events into per-channel jobs in priority lanes with reserved urgent capacity, so OTPs bypass bulk; average load is about 460 jobs/s but a campaign peaks near 2,800 jobs/s. Check preferences again at send time, enforce per-channel and per-user rate limits, and deduplicate with idempotency keys kept 7 days, about 28 GB here. Retry transient provider failures with backoff and jitter into a dead-letter queue, share dedup keys across provider failover, and admit a crash after sending can still duplicate, so exactly-once is not promised."
---

## Why it matters

Ek event, jaise order shipped ya password reset, user tak sahi channel par, ek baar, bina spam kiye pahunchna chahiye. Jaal chup-chaap hain: retry se duplicate SMS, blast se der OTP, opt-out ke baad bhi message. Asli job mein: OTP aur alert pipelines, order updates, aur har woh system jo push, SMS aur email providers se baat karta hai.

## Definition

Ek bade office ka post room socho. Chitthiyan urgent, normal, bulk aati hain. Post room delivery choices check karta hai, urgent ko tez tray mein rakhta hai, aur har chitthi par unique number lagata hai taaki woh do baar na jaye. Notification system software ke liye wahi post room hai: producers events bhejte hain, system har event ko user preferences ke hisaab se per-channel jobs mein badalta hai, priority se queue karta hai, aur workers unhe push, SMS aur email ke external providers se deliver karte hain.

### Pehle requirements

Functional: user ke liye event accept karo; user ki preferences aur opt-outs ke hisaab se push, SMS ya email par deliver karo; per-user values wale templates support karo; delivery status wapas batao; non-urgent messages ke liye quiet hours ka dhyan rakho.

Non-functional: OTP jaise urgent messages seconds mein jayein; bulk campaigns urgent traffic ko der na karein; retry ki wajah se wahi event do baar deliver na ho; provider failure se messages khoyein nahi. Imaandar limit pehle hi samajh lo: at-least-once attempts duplicate suppression ke saath, exactly-once delivery nahi.

### Estimation, math ke saath

Maan lo roz 20 million events hain, aur preference filtering ke baad har event average 2 channels par jata hai.

| Item | Math | Result |
| --- | --- | --- |
| Roz ke delivery jobs | 20M events × 2 channels | roz 40M jobs |
| Average job rate | 40M / 86,400 s | lagbhag 460 jobs/s |
| Campaign peak | 1 ghante mein 10M jobs | lagbhag 2,800 jobs/s |
| SMS hissa | jobs ka 10% | roz 4M SMS, average lagbhag 46/s |
| Roz ki dedup keys | 40M keys × lagbhag 100 bytes | lagbhag 4 GB/day |
| Dedup store, 7-day TTL | 4 GB × 7 | lagbhag 28 GB |

Average load chhota hai; shape problem hai. Campaign lagbhag 6 guna burst hai, SMS par cap aur charge hai, aur OTP blast ke peeche nahi ruk sakta.

### Event se jobs tak: preferences aur opt-out

Producer event bhejta hai: user, type, template data, idempotency key. System shared store se preferences padhkar har allowed channel ki ek job banata hai. Push-email on aur SMS off ho to 2 jobs banti hain, SMS job nahi.

Preferences do baar check karo: job bante waqt aur bhejne se pehle, kyunki user beech mein opt out kar sakta hai. Security ya kanooni messages opt-out bypass kar sakte hain, sirf explicit per-category faisle se. Preferences shared store mein hon, ek server ki memory mein nahi.

### Dedup: idempotency keys

Duplicates producer retry, worker crash aur dohre webhook se aate hain. Bachav idempotency key hai: event id aur channel, dedup table mein unique. Worker bhejne se pehle key claim karta hai; key pehle se ho to job chhod di jati hai. Keys 7 din mein expire hoti hain.

Exactly-once provider ke paar mumkin nahi: worker bhejkar record se pehle crash ho to retry jaan nahi sakta pehla send hua ya nahi. Ban sakta hai at-least-once aur duplicate suppression, dono taraf dedup keys ke saath.

### Priority queues aur per-channel rate limits

Ek queue matlab 10M-job campaign OTPs ko dabaye. Priority lanes rakho: urgent, normal, bulk, urgent ke liye reserved workers ke saath. Bulk mein fairness aur aging rakho taaki low priority kabhi-nahi na bane.

Har channel ki limits hain: SMS cap aur charge, email throttle, push per-app cap. Per channel aur per user rate-limit karo; per ghanta 5 SMS ka cap bug ko 100 messages se rokta hai. Limit par jobs rukti hain, girti nahi; urgent ka reserved hissa rakho.

### Provider failure, retry aur status

Provider fail ho to backoff aur jitter se kuch retries, phir dead-letter queue. Permanent failures retry nahi hote; dead tokens delete hote hain. Dusra provider tabhi le jab dedup keys shared hon, warna failover duplicates banayega.

Status webhooks se aata hai, duplicate aur ulta-seedha bhi. Status per job sirf aage badhao: queued, sent, delivered, failed. Provider ka "delivered" padhe jaane ka saboot nahi hai.

### Production trade-offs

| Point | Ek shared queue | Per channel priority lanes |
| --- | --- | --- |
| Kaise | Saari jobs arrival order mein | Urgent, normal, bulk lanes; per channel limits |
| Campaign mein OTP | Laakhon bulk jobs ke peeche rukta hai | Reserved workers use seconds mein bhejte hain |
| Cost control | Kamzor; SMS bursts provider caps se takrate hain | Per-channel aur per-user limits kharch smooth karte hain |
| Complexity | Banane mein simple | Zyada queues, fairness aur tuning |
| Asli risk | Urgent traffic bhukha reh jata hai | Lanes galat configure hon to bulk bhukha rehta hai |

Yahan sahi pick: reserved urgent capacity wali priority lanes, per-channel rate limits, aur aging taaki bulk bhi nikalta rahe.

### Failure modes

- Producer event retry karta hai: wahi idempotency key wahi jobs banati hai, aur dedup table dusri copy gira deti hai.
- Worker bhejkar record karne se pehle crash: retry dobara bhej sakta hai. Dedup keys aur provider-side idempotency is window ko chhota karte hain lekin khatm nahi kar sakte; isiliye exactly-once ka promise nahi hota.
- SMS provider down: jobs backoff ke saath rukti hain, urgent traffic ho sake to dusre provider par fail over karta hai, aur queue backlog sambhalti hai, messages khoti nahi.
- Campaign burst: bulk lanes rate limits ke neeche slow hoti hain jabki urgent lanes apni reserved capacity rakhti hain; senders ko der dikhti hai, failure nahi.
- User campaign ke beech opt out karta hai: send-time preference check us user aur channel ki queued jobs gira deta hai.
- Kharab template data: jobs queue hone se pehle validation mein fail hoti hain, isliye ek toota event workers ko zeher nahi de sakta aur aadhe bhare messages nahi bhej sakta.

## Example

Order-shipped event par push aur email ki do jobs banti hain, SMS ki nahi. Workers dedup key claim karke, preferences dobara check karke, rate limit ke andar bhejte hain.

:::diagram
title: Ek event preference se per-channel jobs banta hai
caption: Event shared preferences se check hota hai, har allowed channel ke liye ek job mein bantta hai, priority se queue hota hai, idempotency key se deduplicate hota hai, aur har channel provider se bheja jata hai.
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

Yeh program preference se channels filter karta hai, per channel idempotency key se deduplicate karta hai, aur send time par opt-out dobara check karta hai. Wahi event do baar aaye to ek baar bhejta hai.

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

Do events, har ek ke do allowed channels: 4 unique sends, aur retry ne ek bhi nahi joda.

Dusra program ek minute ki queue priority order aur per-channel limits ke saath khaali karta hai: window mein push 3, SMS 1, email 2 allow hai. Urgent jobs pehle jati hain; channel limit se upar wali jobs girayi nahi jati, agle window ka intezaar karti hain.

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

Ismein dikhne wali imaandar kami dekho: otp2 urgent hai phir bhi deferred hai, kyunki SMS limit shared hai. Production systems har channel limit ka hissa urgent traffic ke liye reserve karte hain.

## Dry run

Pehle program mein evt_7 push aur email jobs banata hai; SMS chhod diya jata hai kyunki user ne opt out kiya hai. evt_7 ki retry dono keys, `evt_7:push` aur `evt_7:email`, set mein pehle se paati hai, isliye dono duplicate kehkar gira diye jate hain. evt_8 naya hai aur push aur email par phir bhejta hai, isliye 3 dispatch calls se 4 unique sends bante hain. Dusre program mein priority se sort karne par otp1 aur otp2 pehle aate hain, phir bulk jobs arrival order mein. SMS limit 1 otp1 ko bhejta hai aur otp2 aur promo1 ko defer karta hai; email limit 2 digest1 aur digest2 ko bhejta hai aur digest3 ko defer karta hai. Deferred jobs agle window ka intezaar karti hain; koi girayi nahi jati.

## Common mistakes

- Exactly-once delivery ka promise karna. Bhejne aur record karne ke beech crash duplicates mumkin banata hai; iske bajaye dedup keys ke saath at-least-once ka promise karo.
- Preferences sirf job bante waqt check karna. Job ke rukte waqt opt out karne wale ko phir bhi message milega; send time par dobara check karo.
- OTPs aur marketing ke liye ek FIFO queue. Campaign burst urgent traffic ko daba deta hai; reserved urgent capacity wali priority lanes rakho.
- Per-user rate limit na rakhna, isliye ek bug ek bande ko 100 SMS aur bada bill bhej deta hai.
- Permanent failures ko hamesha retry karna. Invalid numbers aur dead push tokens jaldi fail hon, saaf hon, aur temporary errors limited retries ke baad dead-letter queue mein jayein.
- Preferences ya dedup keys ek server ki memory mein rakhna. Dusra server opt-out ignore karke duplicates bhejega; dono shared stores mein hone chahiye.

## Summary

- Roz 20M events, har ek 2 channels par, matlab roz lagbhag 40M jobs, average lagbhag 460 jobs/s, aur campaign bursts lagbhag 2,800 jobs/s ke paas.
- Ek event har allowed channel ke liye ek job banta hai, aur preferences aur opt-outs bante waqt aur send time par dobara check hote hain.
- Idempotency keys, event aur channel, shared dedup store mein retries girati hain; external providers ke paar exactly-once imaandar promise nahi hai.
- Reserved urgent capacity wali priority lanes bulk campaigns mein OTPs ko tez rakhti hain, aur per-channel aur per-user rate limits kharch sambhalte hain.
- Provider failures backoff aur jitter ke saath retry hote hain, permanent failures jaldi rukte hain, aur khatm hui jobs dead-letter queue mein jati hain.

Agla chapter file storage hai, un badi files ko store aur serve karne par jo database mein nahi honi chahiye.

## Practice

1. Ek system ko roz 30M events milte hain, preferences ke baad average 3 channels per event. Roz ke jobs aur average jobs/s ka estimate lagao. Ek campaign 2 ghante mein 18M jobs jodta hai; woh rate kya hai?

:::answer
Roz ke jobs: 30M × 3 = 90M. Average rate: 90M / 86,400 s lagbhag 1,040 jobs/s hai. Campaign rate 18M / 7,200 s = 2,500 jobs/s hai, normal traffic ke upar, isliye bulk lanes aur rate limits ko bursts sambhalne hain bina urgent jobs ko der kiye.
:::

2. Events ids 11, 12, 11, 13, 12 ke saath aate hain. Har event push aur email par bhejta hai. Event aur channel se dedup ho to kitne unique sends honge, aur kitni arrivals girayi jayengi?

:::answer
Unique events 11, 12 aur 13 hain, isliye unique sends 3 × 2 = 6 hain. Dobara aaya 11 aur dobara aaya 12 dono channels par duplicate hain, isliye 2 arrivals duplicate events kehkar girayi jati hain, jinmein 4 duplicate channel jobs aate hain.
:::

3. Ek SMS provider 100 messages/s allow karta hai, aur campaign 900,000 SMS bhejna chahta hai. Provider limit par campaign kitni der chalega, aur achhe bane system mein us dauraan OTPs ka kya hoga?

:::answer
Samay: 900,000 / 100 = 9,000 seconds, matlab 2.5 ghante. OTPs ko campaign ke peeche nahi rukna chahiye: urgent traffic apni lane mein reserved capacity aur SMS limit ke reserved hisse ke saath chalta hai, isliye OTPs seconds mein jate rehte hain jabki bulk SMS bachi hui rate par nikalta hai.
:::

## Interview Q&A

:::qa
Duplicate notifications kaise rokte ho?
---
Har intended delivery ko idempotency key milti hai, event aur channel, jo bhejne se pehle shared dedup store mein claim hoti hai. Producer retries aur duplicate webhooks maujooda key se takrakar gir jate hain. Provider support kare to wahi key provider ko bhi di jati hai.
:::

:::qa
Kya tum exactly-once delivery ki guarantee de sakte ho?
---
External provider ke paar nahi. Worker bhejkar record karne se pehle crash ho jaye to retry jaan nahi sakta ki pehla send hua tha. Imaandar design at-least-once attempts hai dono taraf dedup keys ke saath, jo duplicates ko namumkin nahi, durlabh banata hai.
:::

:::qa
Marketing campaign ke dauraan OTPs tez kaise rehte hain?
---
Urgent, normal aur bulk traffic alag priority lanes use karte hain, urgent jobs ke liye reserved workers aur har channel rate limit ka reserved hissa ke saath. Bulk jobs ruk kar bachi hui rate par nikalti hain, OTPs ko rokne ke bajaye.
:::

:::qa
User preferences aur opt-outs kaise kaam karte hain?
---
Preferences shared store mein rehti hain aur tay karti hain ki event kin channel jobs ko banayega. Woh send time par dobara check hoti hain, isliye job ke rukte waqt opt out karna bhi use rok deta hai. Security alerts jaise categories jo marketing opt-out bypass karti hain, explicit product faisle hain.
:::

:::qa
Provider down ho jaye to kya hota hai?
---
Jobs queued rehti hain aur exponential backoff aur jitter ke saath retry hoti hain. Invalid numbers ya dead push tokens jaise permanent failures jaldi rukte hain aur saaf ho jate hain. Limited retries ke baad jobs dead-letter queue mein jati hain, aur dedup keys shared hon to dusra provider kaam le sakta hai.
:::

:::qa
Per channel aur per user rate-limit kyun karte ho?
---
Providers send rates cap karte hain aur per message charge karte hain, khaas taur par SMS, isliye per-channel limits kharch aur sender reputation bachati hain. Per-user caps bug ko ek bande ko 100 messages bhejne se rokte hain. Limit se upar wali jobs girayi nahi jati, queue mein rukti hain.
:::

## Problems

Queues, dedup aur rate limiting ke official references jo is design ke peeche hain:

1. [Amazon SQS FIFO queues and deduplication](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html)
2. [Amazon SNS push and SMS](https://docs.aws.amazon.com/sns/latest/dg/welcome.html)
3. [PostgreSQL unique constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
4. [Redis rate limiting patterns](https://redis.io/docs/latest/develop/use/patterns/rate-limiting/)
5. [HTTP 429 Too Many Requests (RFC 6585)](https://www.rfc-editor.org/rfc/rfc6585.html)
6. [MDN Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)

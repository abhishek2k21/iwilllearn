---
title: "CI/CD rollouts and production security"
slug: cicd-rollouts
section: system-design
description: "Canary analysis aur rollback triggers, blue-green banam rolling banam feature flags, aur expand-and-contract migrations, 20-pod 10,000 RPS fleet par."
tags: ["cicd", "canary", "rollout", "feature-flags"]
code: java
interview:
  prompt: "You must ship a risky checkout change to 20 pods serving 10,000 requests per second, with a schema change. In 90 seconds: how do you roll out, decide rollback, and migrate safely?"
  junior: "I will deploy to all pods during low traffic and watch the dashboards. If errors rise we can roll back the release, and the database migration can run with the deploy."
  senior: "Canary 5% first: that exposes 500 of 10,000 RPS while 9,500 stay on the old version, using 2 canary pods so there is headroom. Compare against the baseline over a minimum window and sample, for example 180 seconds at 500 RPS gives 90,000 requests, and auto-roll-back if canary errors exceed 0.5% while baseline is near 0.1% or p99 regresses. Use expand-and-contract migrations so old and new code share the schema, and a feature flag to kill the feature without redeploying."
---

## Why it matters

Jo restaurant ek hi raat mein saare customers ke liye poora menu badal de, use kharab dish ki khabar bhare hall ki shikayaton se milti hai. Samajhdaar restaurant nayi dish pehle kuch tables ko deta hai, reaction dekhta hai, aur minutes mein hata sakta hai.

Deploy bhi aisa hi hai. Bug ek saath 100% traffic par jaaye toh outage hai; wahi bug 5% par automatic rollback ke saath kuch users ke liye bura quarter-hour hai. Interviewer blast radius rokna, rollback trigger, aur purane-naye version ka ek database saajha karna sunna chahta hai. Asli job mein yeh har production deploy, migration aur feature launch mein dikhta hai.

## Definition

CI (continuous integration) har change ko automatically build aur test karta hai. CD matlab continuous delivery ya deployment: us build ko controlled steps mein production bhejna, health gates ke saath jo use rok ya ulta kar sakein.

Rollout wahi controlled release hai. Rolling instances ko chhote batches mein badalta hai. Blue-green poori purani fleet (blue) aur poori nayi fleet (green) chalakar traffic flip karta hai. Canary asli traffic ka chhota hissa, maano 5%, pehle naye version ko deta hai aur metrics theek hon tabhi aage badhata hai. Feature flag alag hai: pehle se deployed code ke andar runtime switch, jo feature ko per user on ya off karta hai, bina naye deploy ke.

### Requirements pehle

Functional: bina planned downtime deploy; dheere-dheere expose; jaldi rollback; purana aur naya version ek hi database par; risky feature bina redeploy band. Non-functional, is chapter ke liye: 20 pods, 10,000 requests per second (RPS), matlab 500 RPS per pod; pehla exposure zyada se zyada 5%; rollback ka faisla automated; rollout mein capacity traffic ki zaroorat se neeche na gire.

### Estimation, hisaab ke saath

Blast radius: 10,000 RPS ka 5% matlab 500 RPS naye version par, 9,500 purane par. Big-bang saare 10,000 expose karta hai. Yahi guna canary ki asli dalil hai. Capacity: 500 RPS ek pod ke barabar hai, headroom bilkul nahi, isliye 2 canary pods rakho, har ek lagbhag 250 RPS par. Traffic percentage aur pod count alag knobs hain; dono check karo.

Analysis samples: 500 RPS par 180 seconds matlab 90,000 canary requests. Healthy 0.1% error rate par lagbhag 90 errors; 0.5% threshold par 450. Sample count ke bina percentages shor hain, isliye gate faisle se pehle minimum requests maangta hai.

Kam traffic par yeh hisaab tootta hai: 10 RPS service par 5% matlab 0.5 RPS, 180 seconds mein sirf 90 requests, jahan ek error lagbhag 1.1% dikhta hai. 10,000 samples ko 20,000 seconds, lagbhag 5.6 ghante lagenge. Lambi window, bada pehla step, synthetic checks ya shadow traffic use karo; 5% ko meaningful mat samjho.

Rollout time: 5% teen minute, 25% paanch minute, phir 100%, startup aur readiness ke saath lagbhag 10 minute. Blue-green alag keemat leta hai: 20 blue aur 20 green matlab 40 pods, verification mein double compute. Backfill: 20 million rows 20,000 rows per second par (2,000 ke batches, das per second, throttled) 1,000 seconds, lagbhag 17 minute leta hai.

### Canary analysis aur rollback triggers

Canary ko baseline se compare karo (baaki 95% par purana version), sirf fixed number se nahi. Downstream dependency gire toh dono versions ek saath error denge aur rollback kuch theek nahi karega. Triggers: error-rate ka farq (canary 0.5% se upar, baseline 0.1% ke paas), p99 latency ratio (canary p99 baseline se lagbhag 20% zyada), saturation jaise CPU ya connection-pool bharna, aur ek business metric, jaise checkout success.

Teen guardrails: faisle se pehle minimum samples; minimum observation window, kyunki rare code paths aur slow leaks ko time chahiye aur 10-second pause lagbhag kuch saabit nahi karta; aur pehle se tay ki kya automatic rollback hai, kya pause-and-page, kya promote. Jo gate raat 3 baje sirf alert bheje, woh dheema big-bang deploy hai.

Rollback rehearsed ho: weight wapas karo, canary saabit hone tak purane pods rakho, connections kaato mat, drain karo. Naye version ne aisa data likh diya jo purana padh na sake, toh traffic rollback asli rollback nahi hai; expand-and-contract yahi rokta hai.

### Blue-green banam rolling banam feature flags

| Row | Rolling | Blue-green | Canary | Feature flag |
| --- | --- | --- | --- | --- |
| Kya badalta hai | Pods batches mein; versions milte hain | Poori fleet double; traffic flip | Traffic share gated steps mein badhta hai | Deployed code mein switch, per user |
| Blast radius | Batch-dar-batch; bug 100% tak ja sakta hai | Flip par 100%, lekin wapas flip ek change | Sabse chhota pehla step: 5% = 500 of 10,000 RPS | Sirf flagged users, lekin code 100% pods par |
| Extra cost | Kam; sirf surge pods | Double fleet: yahan 40 pods | 2 canary pods, pipeline complexity | Flag service, targeting, cleanup |
| Rollback | Ek aur rolling update, minutes | Seconds mein flip back, data compatible ho toh | Weight 0%, seconds se minutes | Flag off seconds mein, bina deploy |
| Asli pitfall | Lamba version skew; akela metric gate nahi | Flip phir bhi 100% exposure; schema flip-back rok sakta hai | Traffic aur achhe metrics chahiye; dheema | Flag debt; combinations badhte hain |

Kaunsa chunein? Rolling base rakho, important services par automated analysis ke saath canary steps, blue-green jab seconds mein flip-back double compute ke layak ho, aur flags features ko deploys se alag release karne ke liye. Yeh judte hain, ladte nahi.

Deploy release nahi hai. Flag se code somvaar ko har pod par deploy hota hai aur budhvaar ko 5% users ko release, phir seconds mein band, bina redeploy. Lekin flag kharab binary, kharab migration, ya flag check se pehle ke crash se nahi bachaata. Flags features control karte hain; rollouts versions.

Flag debt keemat hai. Har flag test karne wali branch hai, aur 10 independent flags ke 2^10 = 1,024 combinations hain, zyadatar untested. Purane flags readers ko uljhaate hain, aur fail-open flag sabko release kar sakta hai. Har flag ko owner aur expiry date do, feature poora on ya chhoda jaaye toh hatao, aur off path tested rakho: wahi tumhara rollback hai.

### Database migrations: expand aur contract

Rollout mein purana aur naya code ek database saajha karte hain, isliye schema changes backward-compatible hon. Expand: naya column ya table nullable jodo, kuch hatao mat. Migrate: naya code dono likhe (dual-write), purani rows throttled batches mein backfill karo, counts verify karo. Poora ho jaaye toh reads switch karo. Contract: 100% rollout aur rollback window ke baad, baad wali release mein, purana column girao.

Rename asal mein add, copy, drop hai alag releases mein, deploy ke saath ek `RENAME COLUMN` kabhi nahi: purane pods purana naam use karte hain aur rollback unhe crash karega. `NOT NULL` aur bade indexes badi tables ko lock ya scan kar sakte hain; online options jahan hon wahan use karo (jaise PostgreSQL mein concurrent index builds) aur production-size data par test karo.

### Failure modes aur bachaav

Metrics se chhoota kharab canary: rare-path bugs aur slow leaks 3 minute jeet jaate hain, isliye baad wale steps bhi gate karo aur 100% ke baad purana version rakho. False-positive rollback: baseline comparison aur minimum samples use kam karte hain, aur aborted deploy outage se sasta hai. Capacity dip: surge capacity aur readiness probes, taaki traffic sirf garam pods ko mile. Migration locks: additive changes, chhote backfill batches, replication lag dekho. Flag service outage: safe local default, last known value ya risky features ke liye off, kabhi on-for-everyone nahi. Secrets runtime par secret manager se do; image har jagah copy hoti hai aur git history ka secret leaked rehta hai.

## Example

20-pod, 10,000 RPS fleet par release ghumao. Pipeline image build aur test karti hai, 2 canary pods deploy karti hai, readiness ka intezaar karti hai, aur 5% traffic (500 RPS) unpar bhejti hai. 180 seconds gate canary aur baseline ke errors aur p99 compare karta hai. Healthy: 25% paanch minute, phir gate, phir 100%, phir purane pods hatao. Unhealthy: weight 0%, canary drain karke debugging ke liye rakho, purana version poori der 9,500 RPS par untouched.

Pehla program wahi gate hai: kharab canary, healthy canary, aur kam-traffic window. Error rates basis points mein hain (1 basis point = 0.01%), integer math se, taaki output locale par depend na kare. Pehle har faisle ka andaaza lagao.

```java CanaryGateDemo.java run
// Canary gate: enough samples, error rate, and p99 versus baseline.
public class CanaryGateDemo {
    static String decide(long requests, long errors, int p99Ms, int baselineP99Ms) {
        if (requests < 10_000) {
            return "WAIT (too few samples)";
        }
        long errorBasisPoints = errors * 10_000 / requests;
        if (errorBasisPoints > 50) { // above 0.50%
            return "ROLLBACK (errors " + errorBasisPoints + " bp)";
        }
        if (p99Ms * 10 > baselineP99Ms * 12) { // p99 over 1.2x baseline
            return "ROLLBACK (p99 " + p99Ms + "ms vs baseline " + baselineP99Ms + "ms)";
        }
        return "PROMOTE (errors " + errorBasisPoints + " bp)";
    }

    public static void main(String[] args) {
        // 60s at 500 RPS = 30,000 requests, 960 errors = 3.20%
        System.out.println("bad canary:     " + decide(30_000, 960, 210, 110));
        // 180s at 500 RPS = 90,000 requests, 135 errors = 0.15%
        System.out.println("healthy canary: " + decide(90_000, 135, 115, 110));
        // Low-traffic service: 90 requests, 1 error, still not judgeable
        System.out.println("low traffic:    " + decide(90, 1, 115, 110));
    }
}
```

**Expected output**

```output
bad canary:     ROLLBACK (errors 320 bp)
healthy canary: PROMOTE (errors 15 bp)
low traffic:    WAIT (too few samples)
```

Doosra program feature flag hai: code har jagah deployed, stable bucket se percentage users ko release, phir bina deploy band. Andaaza lagao 25% par users 1 se 20 mein se kitne dekhenge.

```java FeatureFlagDemo.java run
import java.util.ArrayList;
import java.util.List;

// Deploy is not release: a flag buckets users, kill switch overrides.
public class FeatureFlagDemo {
    static boolean enabled(int userId, int rolloutPercent, boolean killSwitchOff) {
        if (killSwitchOff) {
            return false;
        }
        int bucket = (userId * 37) % 100; // stable per user, 0-99
        return bucket < rolloutPercent;
    }

    public static void main(String[] args) {
        List<Integer> on = new ArrayList<>();
        for (int userId = 1; userId <= 20; userId++) {
            if (enabled(userId, 25, false)) {
                on.add(userId);
            }
        }
        System.out.println("code deployed to 100% of pods");
        System.out.println("flag at 25%: users " + on + " (" + on.size() + " of 20)");

        int afterKill = 0;
        for (int userId = 1; userId <= 20; userId++) {
            if (enabled(userId, 25, true)) {
                afterKill++;
            }
        }
        System.out.println("kill switch off: " + afterKill + " of 20 users");
    }
}
```

**Expected output**

```output
code deployed to 100% of pods
flag at 25%: users [3, 6, 11, 14, 19] (5 of 20)
kill switch off: 0 of 20 users
```

## Dry run

Kharab canary 500 RPS par 60 seconds chala: 30,000 requests, 960 errors, matlab 960 × 10,000 / 30,000 = 320 basis points (3.20%), 50 basis point (0.50%) threshold se upar. Woh latency check se pehle errors par rollback karta hai; p99 210 ms baseline 110 ms ke saamne bhi fail hota. Healthy canary 180 seconds chala: 90,000 requests, 135 errors, 15 basis points (0.15%), aur p99 115 ms, 1.2 × 110 = 132 ms ke andar, isliye promote. Kam traffic mein 90 requests aur 1 error hai, lagbhag 1.1%, lekin 10,000-sample minimum se neeche, isliye gate shor par rollback karne ki jagah rukta hai.

Flag program mein user id × 37 mod 100 stable bucket deta hai. Users 3, 6, 11, 14 aur 19, 25 se neeche aate hain, isliye 20 mein se 5 feature dekhte hain jabki code har pod par hai. Kill switch har bucket ko hara deta hai: 20 mein se 0, bina deploy, bina restart. Yahi raftaar flag ki keemat hai; flag baad mein delete karna uski laagat hai.

## Common mistakes

- Big-bang deploys, ya bina automated gate ke canary, jisse bug insaan ke alert padhne se pehle 100% tak jaaye.
- Mutthi-bhar requests ke percentages par faisla, ya downstream outage mein dono versions fail hon tab absolute errors dekhna.
- Code ke saath destructive migrations (`DROP COLUMN`, `RENAME COLUMN`), jisse rollback purane version ko crash kare.
- Flag ko deployment strategy samajhna; binary aur migration deploy par har pod tak phir bhi jaate hain.
- Flags hamesha chhod dena, jab tak kisi ko na pata ho kaun se combinations tested hain ya off path kya karta hai.
- Naye pods ke readiness se pehle purane hataana, capacity tab ghataana jab traffic ko uski zaroorat hai.

## Summary

- **Pehle blast radius.** 10,000 RPS par 5% canary 500 RPS expose karta hai aur 9,500 purane version par chhodta hai; big-bang saare 10,000 expose karta hai.
- **Gates ko samples chahiye.** 500 RPS par 180 seconds matlab 90,000 requests, 0.5% error threshold ke liye kaafi; 90 requests nahi, isliye gate rukta hai.
- **Baseline se compare karo.** Error aur p99 triggers purane version se farq hain, isliye downstream outage bekaar rollback nahi karta.
- **Deploy release nahi hai.** Rolling, blue-green aur canary versions control karte hain; flags deployed code mein features, aur 10 purane flags matlab 1,024 tak combinations.
- **Expand aur contract.** Additive schema, dual-write aur backfill (20 million rows 20,000 per second par, lagbhag 17 minute), purana column baad wali release mein girao.

Agla chapter news-feed hai, jahan sawal surakshit release se badalkar ek post ko millions followers tak bhejna ho jaata hai.

## Practice

1. Service 4,000 RPS deti hai. Canary 5 minute ke liye 2% expose karta hai. Kitne RPS aur kul kitni requests dekhega?

:::answer
4,000 ka 2% matlab 80 RPS. 300 seconds mein 80 × 300 = 24,000 requests, 10,000-sample minimum se upar, isliye error gate faisla kar sakta hai.
:::

2. Canary window mein 40,000 requests, 160 errors, p99 baseline ke barabar. Rollback 0.50% errors se upar ho toh kya hoga?

:::answer
160 / 40,000 = 0.40%, matlab 40 basis points, 50 threshold se neeche. Samples kaafi hain aur p99 theek hai, isliye promote hoga, haalaanki sakht delta gate ruk sakta tha.
:::

3. `total_inr` ko `total_paise` rename karo jab purane aur naye pods database saajha karein. Steps order mein do.

:::answer
Nullable `total_paise` jodo. Dono likhne wala code deploy karo, purana ya fallback ke saath naya padho. Throttled batches mein backfill karke verify karo. Reads `total_paise` par switch karo. 100% rollout aur rollback window ke baad `total_inr` baad wali release mein girao.
:::

4. Team ke paas 12 purane independent flags hain. Kitne combinations hain, aur kaun si do aadatein yeh rokti hain?

:::answer
2^12 = 4,096 combinations, lagbhag koi tested nahi. Har flag ko banate waqt owner aur expiry do, aur use hataana feature khatm karne ka hissa rakho, shipped ho ya chhoda gaya ho.
:::

## Interview Q&A

:::qa
Canary, blue-green ya rolling: kaunsa chunte ho?
---
Bolo: "Rolling base hai, pods ko surge capacity ke saath batches mein badalna. Important services par canary steps jodta hoon, 5% phir 25% phir 100%, automated analysis se gated. Blue-green double fleet tabhi kamata hai jab seconds mein flip-back compute cost se zyada important ho."
:::

:::qa
Automated rollback exactly kya trigger karta hai?
---
Bolo: "Canary banam baseline: errors 0.5% jaise threshold se upar jab baseline 0.1% ke paas ho, p99 lagbhag 20% se zyada kharab, ya business metric girna. Minimum sample count pehle aata hai, isliye 90 requests shor par rollback nahi kar sakte."
:::

:::qa
Feature flag canary deploy se kaise alag hai?
---
Bolo: "Canary tay karta hai kaun se code version ko traffic milega. Flag us feature ko control karta hai jo pehle se har jagah deployed code mein hai, per user, aur bina deploy seconds mein band hota hai. Deploy release nahi hai, aur flag kharab binary ya migration nahi rokta."
:::

:::qa
Rollout ke dauraan database migrate kaise karte ho?
---
Bolo: "Expand aur contract: naya column nullable jodo, dual-write karo, throttled batches mein backfill karo, reads switch karo, purana column rollback window ke baad wali release mein girao. Ek-step rename purane pods todta hai aur rollback crash karta hai."
:::

:::qa
Kam-traffic services par canary analysis kyun fail hota hai?
---
Bolo: "10 RPS ka 5% matlab 0.5 RPS, isliye teen minute mein lagbhag 90 requests aur ek error 1.1% dikhta hai. 10,000 samples ko lagbhag 5.6 ghante lagenge. Main bada pehla step, synthetic checks ya shadow traffic use karta hoon."
:::

:::qa
Flag debt kya hai aur use kaise control karte ho?
---
Bolo: "Har flag ek untested branch hai; 10 flags matlab 1,024 tak combinations. Har flag ko owner aur expiry date deta hoon, off path tested rakhta hoon kyunki wahi rollback hai, aur flag delete karna feature khatm karta hai."
:::

## Problems

Official references:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
3. [PostgreSQL ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)
4. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
6. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)

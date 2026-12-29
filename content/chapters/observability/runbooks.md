---
title: Runbooks
slug: runbooks
section: observability
template: concept
code: java
description: "Runbook structure, RED aur USE first checks, rollback decisions, aur automation kahan rukna chahiye."
tags: [runbook, incident, rollback, automation]
interview:
  prompt: "At 3 a.m. checkout latency pages you and the runbook just says check the server. In 90 seconds: what should a good runbook contain and what do you check first?"
  junior: "Runbook should have all architecture details so on-call understands system. I will restart service first, it usually fixes latency."
  senior: "Title it by symptom for a tired reader: trigger, impact check, exact first commands with expected results, mitigation with undo, verification metric, escalation by role, owner and last-tested date. Check RED first - rate, error ratio, p99 duration; 36 errors at 1200 requests per second is 3 percent, users hurt - then USE for saturation like queue depth. Automate diagnostics and narrow reversible actions only. Guard: rollback decision criteria written in advance, and fix the runbook after every use."
---

## Why it matters

Raat 3 baje kisi ko yaad se debugging plan nahi banana chahiye. Runbook page ko checklist mein badal deta hai: pehle checks, sambhav causes, mitigation steps, aur kab escalate karna hai. Asli job mein: aapke har alert ke saath runbook link hota hai, aur ek runbook likhna aksar naye engineer ka pehla production contribution hota hai.

## Definition

Ek analogy se shuru karte hain: runbook pilot ki emergency checklist hai — ghabraya hua pilot yaad se nahi sochta, card padhkar ek-ek step karta hai. Raat 3 baje page aane par engineer bhi waisa hi hota hai, isliye steps pehle se likhe aur tested hote hain.

**Runbook** ek jaane hue failure ke liye chhoti, tested procedure hai: use kisne trigger kiya, pehle kya check karna hai, mitigate kaise karna hai, recovery verify kaise karni hai, aur kab escalate karna hai. Example: "checkout error burn" runbook RED checks se shuru hota hai, phir rollback decision aata hai agar errors deploy ke turant baad shuru hue hon.

## How it works

### Structure jo stress mein kaam kare

Thake hue reader ke liye likho. Title symptom se rakho, component se nahi. Trigger batao, kaunsa alert aur kaunsa threshold, confirm karne wala user impact, aur exact commands ya dashboard links ke saath pehle teen checks. Phir mitigation steps order mein, har ek ke expected result aur undo ke saath. Aakhir mein verification, kaunsa metric kitni der recover rehna chahiye, role se escalation contacts, aur owner role ke saath last-tested date. Jo runbook kabhi test nahi hua woh draft hai; game days aur asal incidents mein hi use bharosa milta hai, aur har use ke baad jo galat tha use fix karna chahiye.

### Pehle checks: RED, phir USE

User impact se shuru karo **RED** se: **Rate** (requests per second), **Errors** (error ratio), **Duration** (p99 latency, average nahi). Agar 1,200 requests per second par 36 errors per second hain toh error ratio 3% hai, aur 500 ms threshold ke against p99 850 ms confirm karta hai ki users use mehsoos kar rahe hain. Phir resource dhoondho **USE** se: CPU, memory, disk aur connection pools ke liye **Utilization**, **Saturation** (queue depth, thread-pool waiters), **Errors**. Saturation aam taur par chhupa cause hota hai: full utilization wala pool jisme 240 requests queue mein hain, woh koi error aane se pehle hi latency samjha deta hai. RED batata hai ki action lena hai ya nahi; USE batata hai kahan.

### Mitigation aur rollback decision

Root cause diagnose karne se pehle mitigate karo. Agar error ratio deploy ke kuch minutes ke andar 0.2% se 2.4% ho gaya toh rollback sabse tez mitigation hai aur ek test bhi hai: agar rollback ke baad errors gir jayein toh deploy implicated tha. Dusri standard mitigations: kharab zone se traffic hatana, non-critical load shed karna, saturate ho rahi limit badhana, ya fail over karna. Har step ko blast-radius note chahiye: woh kya tod sakta hai, aur use undo kaise karna hai. Verification mitigation ka hissa hai, baad ki soch nahi: wahi RED numbers dekho jinhone page trigger kiya, jab tak woh tay window tak healthy na rahein.

### Automation ki limits

Mechanical ko automate karo, judgement humans par rakho. Automate karna safe hai: diagnostics ikattha karna, ek atke instance ko restart karna, preset bounds ke andar scale karna, links ke saath incident channel kholna. Approval ke saath automate karo: rollback, traffic shifts, limit changes, wide blast radius wala kuch bhi; runbook propose karta hai, human confirm karta hai. Kabhi poori tarah automate mat karo: data deletion, irreversible migrations, security controls band karna, ya woh decisions jo user harm ko cost se taulte hain. Automation ko apne guardrails bhi chahiye: dry-run mode, rate limits, usne kya kiya iska audit log, aur kill switch. Jo automation false alert par human ke rokne se tez action leta hai woh false alarm ko asal incident mein badal deta hai.

### Trade-offs

| Row | Manual runbook | Approval ke saath automated | Poori tarah automated |
| --- | --- | --- | --- |
| Speed | Minutes, human par nirbhar | Ek confirmation ke baad seconds | Seconds, koi human nahi |
| Kis ke liye best hai | Rare, judgement-bhaari failures | Rollback, traffic shift, failover | Diagnostics, single-instance restart |
| Risk | Slow, thakaan mein steps chhoot jate hain | Approver rubber-stamp kar deta hai | False trigger asal nuksaan karta hai |
| Guardrail chahiye | Checklists, expected results | Blast-radius note, undo step | Rate limit, audit log, kill switch |
| Aam galti | Stale steps jo kisi ne test nahi kiye | Bina context dikhaye approval | Irreversible actions automate karna |

Level blast radius aur reversibility se chuno: reversible aur narrow automate ho sakta hai, wide ya irreversible human decision rakhta hai.

### Failure modes aur mitigations

**Stale runbook.** Commands delete hue dashboard ya purane flag ki taraf ishara karte hain, aur yeh incident ke beech mein pata chalta hai. Mitigation: owner role, last-tested date, game-day drills, aur har use ke baad fix-it step.

**Galat symptom ka runbook.** Alert naye cause se fire hota hai aur steps gumrah karte hain. Mitigation: impact checks se shuru karo jo symptom confirm karein, aur saaf branch rakho ki checks match na hon toh escalate karo.

**Automation false alert ko badha deta hai.** Auto-rollback kharab metric par trigger hota hai aur healthy deploy ko baar-baar rollback karta hai. Mitigation: wide actions ke liye approval, rate limits, aur drills mein test kiya kill switch.

**Bina verification ke mitigation.** Team rollback karti hai, jeet ghoshit karti hai, aur miss kar deti hai ki errors abhi bhi zyada hain. Mitigation: recovery metric aur window runbook mein tay karo, aur band karne se pehle use dekho.

**Runbook mein secret.** Paste kiya token ya password git history mein hamesha rehta hai. Mitigation: secret store ko naam se reference karo, value kabhi nahi, aur jo paste hua use rotate karo.

## Example

Pehle outputs guess karo. Pehla program RED check chalata hai; dusra rollback decision leta hai.

```java RedCheckDemo.java run
// RED first check: rate, errors, duration against thresholds.
public class RedCheckDemo {
    public static void main(String[] args) {
        double ratePerSec = 1200;
        double errorsPerSec = 36;
        double p99Ms = 850;
        double errorRatioPercent = 100.0 * errorsPerSec / ratePerSec;
        boolean usersHurt = errorRatioPercent > 1.0 || p99Ms > 500;

        System.out.printf("error ratio=%.1f%%%n", errorRatioPercent);
        System.out.printf("p99=%.0f ms%n", p99Ms);
        System.out.println("users hurt=" + usersHurt);
        System.out.println("next=check USE saturation");
    }
}
```

**Expected output** (hand-traced; build is program ko chalata hai)

```output
error ratio=3.0%
p99=850 ms
users hurt=true
next=check USE saturation
```

```java RollbackDemo.java run
// Errors jumped right after a deploy: roll back or dig deeper?
public class RollbackDemo {
    public static void main(String[] args) {
        double errorBeforePercent = 0.2;
        double errorAfterPercent = 2.4;
        int minutesSinceDeploy = 8;
        double jump = errorAfterPercent / errorBeforePercent;
        boolean rollback = jump >= 5 && minutesSinceDeploy <= 30;

        System.out.printf("error jump=%.1fx%n", jump);
        System.out.println("minutes since deploy=" + minutesSinceDeploy);
        System.out.println("rollback=" + rollback);
        System.out.println("verify=error ratio back under 0.5% for 10 min");
    }
}
```

**Expected output** (hand-traced; build is program ko chalata hai)

```output
error jump=12.0x
minutes since deploy=8
rollback=true
verify=error ratio back under 0.5% for 10 min
```

Dry run: 1,200 requests per second par 36 errors matlab 3.0% error ratio hai, aur p99 850 ms 500 ms threshold ko paar karta hai, isliye users hurt ho rahe hain aur runbook USE saturation checks par jata hai. Alag se, deploy ke 8 minute ke andar errors 2.4 ÷ 0.2 = 12 guna badh gaye, isliye runbook kehta hai pehle rollback karo, phir verify karo ki ratio 10 minute tak 0.5% se neeche rahe. Deploy kyun toota iski diagnosis users ke recover hone ke baad aati hai.

## Common mistakes

- Runbook component se likhna symptom se nahi, jisse paged human use dhoondh nahi pata.
- Bina expected result ke steps, jisse thaka reader bata nahi pata ki step kaam kiya ya nahi.
- Ek ghante root cause debug karna jabki rollback minutes mein mitigate kar deta.
- Bina approval ya kill switch ke irreversible ya wide-blast-radius actions automate karna.
- Koi verification step nahi, isliye recovery ghoshit ho jati hai jabki errors abhi bhi zyada hain.
- Secret store ko reference karne ki jagah secrets runbook mein paste karna.

## Summary

- **Symptom-first structure.** Trigger, impact check, pehle checks, undo ke saath mitigation, verification, escalation, owner, last-tested date.
- **RED phir USE.** Rate, errors, duration user impact confirm karte hain; utilization, saturation, errors resource dhoondhte hain.
- **Diagnose se pehle mitigate karo.** Deploy ke 8 minute baad 12× error jump matlab pehle rollback, 10 minute tak 0.5% se neeche verify karo.
- **Automation judgement par rukta hai.** Diagnostics aur narrow restarts automatic ho sakte hain; rollback ko approval chahiye; irreversible actions manual rehte hain.
- **Runbooks tested hain ya draft hain.** Game days aur post-incident fixes unhe sach rakhte hain.

Aage incident response chapter mein incident ko declare aur command karna dekhenge.

## Practice

1. Ek service 900 requests per second, 9 errors per second aur p99 420 ms dikhati hai. Thresholds 1% errors aur 500 ms p99 hain. Kya in checks se users hurt ho rahe hain, aur aage kya check karoge?

:::answer
Error ratio 9 ÷ 900 = 1.0% hai, bilkul threshold par, aur p99 420 ms 500 ms se neeche hai. Users borderline hain, saaf hurt nahi ho rahe; trend dekho, badhti queue ke liye USE saturation check karo, aur mitigate karne se pehle dekho ki deploy abhi land hua hai ya nahi.
:::

2. Deploy se pehle errors 0.4% the aur bees minute baad 1.2% hain. Rollback rule hai 30 minute ke andar kam se kam 5× jump. Kya rollback karoge, aur aur kya check karoge?

:::answer
Jump 1.2 ÷ 0.4 = 3× hai, 5× rule se neeche, isliye rule abhi rollback trigger nahi karta. Check karo ki rise abhi bhi badh raha hai ya nahi, woh deploy ke changes se match karta hai ya nahi, aur USE saturation dekho; agar burn rate page kare ya ratio badhta rahe toh phir bhi mitigate karo aur escalate karo.
:::

## Interview Q&A

:::qa
Achha runbook kya banata hai?
---
Say: "Woh symptom se titled hota hai aur thake reader ke liye likha hota hai: trigger, impact check, exact commands ke saath pehle checks, expected results aur undo ke saath mitigation steps, verification metric, aur role se escalation. Uska owner aur last-tested date hota hai, aur woh har use ke baad fix hota hai."
:::

:::qa
Runbook mein RED aur USE kaise use karte ho?
---
Say: "RED user impact confirm karta hai: rate, error ratio, aur p99 duration. Baarah sau requests per second par chhattis errors matlab teen percent, isliye users hurt ho rahe hain. Phir USE resource dhoondhta hai: utilization, queue depth jaisi saturation, aur errors, jisme saturation aam taur par latency pehle samjhati hai."
:::

:::qa
Runbook automation kahan rukta hai?
---
Say: "Main diagnostics aur narrow, reversible actions automate karta hoon jaise ek instance restart karna. Rollback ya traffic shift jaise wide actions ko blast radius dikha kar human approval chahiye. Irreversible actions manual rehte hain, aur saari automation ko rate limits, audit log aur kill switch milta hai."
:::

:::qa
Debug karne ki jagah rollback kab karte ho?
---
Say: "Jab deploy ke turant baad errors tez badhein, jaise aath minute mein baarah guna, toh rollback sabse tez mitigation hai aur cause ka test bhi hai. Main verify karta hoon ki error ratio recover ho aur healthy rahe, phir users ke safe hone ke baad deploy debug karta hoon."
:::

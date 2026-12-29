---
title: Postmortems
slug: postmortems
section: observability
template: concept
code: java
description: "Blameless postmortems, impact ka hisaab, contributing factors, aur action items jo asal mein poore hote hain."
tags: [postmortem, blameless, action-items, slo]
interview:
  prompt: "A bad deploy caused 55 minutes of 8 percent checkout errors. In 90 seconds: how do you write the postmortem and measure impact?"
  junior: "Find who deployed wrong code and note root cause as human error. Action item: be more careful and add review."
  senior: "Blameless means assume people acted sensibly with what they knew and list missing defenses - validation, canary, alerting - instead of naming an engineer; accountability lives in owned, dated action items. Impact is measured: 55 minutes at 8 percent errors equals 4.4 full-outage minutes, about 10 percent of a 99.9 percent monthly budget. Trade-off: one root cause is tidy but hides contributing factors. Guard: if a number was not measured, say so instead of inventing it, and track actions to completion."
---

## Why it matters

Jo incident kuch nahi sikhata woh repeat hoga, aam taur par bure time par. Postmortem woh jagah hai jahan buri raat mazboot system banti hai, lekin tabhi jab log usme sach bolen. Asli job mein: aapke pehle SEV2 ke baad timeline aur action items likhna hi woh hai jisse team aapki engineering maturity judge karti hai.

## Definition

Ek analogy se shuru karte hain: postmortem match ke baad ki team review hai — kisi khiladi ko blame nahi kiya jaata, dekha jaata hai ki kya hua aur agle match se pehle kya practice karni hai. Action items wohi practice list hai, owner aur date ke saath.

**Postmortem** ek incident ki likhi hui, **blameless** review hai: impact, timeline, contributing factors, kya kaam aaya, aur owners aur dates ke saath action items. Example: checkout SEV2 postmortem 55 minute ka impact record karta hai, use trigger karne wala deploy, aur burn-rate alert jodne ka action item, jiska owner checkout team hai aur jo do hafte mein due hai.

## How it works

### Blameless matlab systems, narmi nahi

Blameless ka matlab yeh nahi ki koi accountable nahi hai; matlab yeh hai ki review maanta hai ki logon ne us jaankari aur tools ke saath samajhdari se kaam kiya jo unke paas the, aur poochta hai ki system ne ek action ko itna nuksaan kyun karne diya. "Engineer ne bad config deploy kiya" banta hai "config change bina validation, bina canary production pahuncha, aur alert 12 minute der se fire hua." Pehla version logon ko galtiyan chhupana sikhata hai; dusra teen fixes deta hai. Accountability action items mein rehti hai: named owner role, due date, aur poora hone tak follow-up.

### Impact, naapa hua na ki dramatized

Impact un numbers mein batao jinhe reader verify kar sake: duration, error ratio, users ka share, aur kharch hua error budget. 30 din ke 99.9% SLO ke liye budget 43,200 minutes ka 0.1% hai, jo 43.2 full-outage minutes hai. 55 minute tak 8% errors wala incident 55 × 0.08 = 4.4 full-outage minutes ke barabar hai, monthly budget ka lagbhag 10.2%. Yeh framing leadership ko bilkul batati hai ki kitni reliability kharch hui. Agar koi number naapa nahi gaya toh revenue loss invent karne ki jagah saaf kaho.

### Timeline aur contributing factors

Timeline scribe ke notes, alerts, deploys aur chat logs se aati hai, ek time zone mein timestamps ke saath: impact start, detection, declaration, mitigation, resolution. Phir **contributing factors** list karo, plural mein. Asal incidents ka aam taur par ek root cause nahi hota; unka ek trigger aur gayab defenses hote hain: bad deploy, gayab canary, slow alert, runbook ka gap. "Five whys" shuru karne mein madad kar sakta hai, lekin jab jawab blame ya "human error" mein badalne lagein toh ruk jao, aur iski jagah poochho ki kaunsa defense har factor ko pakadta. Yeh bhi record karo ki kya achha gaya, jaise tez rollback, taaki woh behaviors repeat hon aur unhe funding mile.

### Action items jo poore hote hain

Har action item ko chaar cheezein chahiye: ek specific change, ek owner, ek due date, aur woh risk jis se priority judi ho jise woh hatata hai. "Monitoring sudhaaro" ek ichha hai; "checkout ke liye multi-window burn-rate alert jodo, owner checkout on-call lead, due 14 din" ek action item hai. Unhe wahi system mein track karo jisme dusra engineering kaam hai, overdue items ko regular forum mein review karo, aur completion rate gino. Jis postmortem ke actions chup-chaap expire ho jayein woh team ko sikhata hai ki postmortems theatre hain. Un fixes ko pasand karo jo failure ki ek class hatate hain, jaise CI mein config validation, one-off patches ki jagah, aur saaf kaho ki kaunse risks team fix karne ki jagah accept karti hai.

### Trade-offs

| Row | Blameful review | Blameless review |
| --- | --- | --- |
| Kendriya sawaal | Kisne kiya? | System ne kyun karne diya? |
| Aam finding | Engineer ne bad config deploy kiya | Koi validation nahi, koi canary nahi, slow alert |
| Sachchai par asar | Log galtiyan aur near misses chhupate hain | Log jaldi aur poora report karte hain |
| Action items | Zyada dhyaan do, ek insaan ko retrain karo | Owners ke saath guardrails, alerts, runbook fixes |
| Aam galti | Tasalli milti hai, aur incident repeat hota hai | Bilkul koi accountability na rehne ki taraf fisalna |

Daanton wala blameless chuno: trigger ke liye koi blame nahi, action items aur unki dates ke liye poori accountability.

### Failure modes aur mitigations

**Bhesh mein blame.** Document blameless kehta hai lekin ek engineer ko cause named karta hai. Mitigation: actions aur gayab defenses describe karo, publish karne se pehle language review karo, aur facilitator woh rakho jo responder nahi tha.

**Ek root cause.** Review trigger par ruk jata hai aur gayab canary aur slow alert miss kar deta hai. Mitigation: contributing factors plural mein maango, har defense layer ke liye ek jo fail hui ya gayab thi.

**Invent kiya impact.** Revenue ya user numbers bina kisi measurement ke aa jate hain. Mitigation: naapa duration, error ratio aur kharch budget report karo; estimates ko estimates label karo.

**Action items chup-chaap expire hote hain.** Owners team badal lete hain, dates guzar jati hain, koi notice nahi karta. Mitigation: normal work system mein track karo, overdue items regular review karo, aur completion rate report karo.

**Postmortem bahut der se likha gaya.** Do hafte baad memory ne timeline dobara likh di hai. Mitigation: kuch din ke andar draft karo jab logs aur memory ek dusre se milte hon, phir responders ke saath review karo.

**Sirf failures review hote hain.** Near misses, jahan defense kaam kar gaya, kuch nahi sikhate kyunki koi incident declare nahi hua. Mitigation: near misses ke liye bhi chhoti reviews likho; woh muft ke sabak hain.

## Example

Pehle outputs guess karo. Pehla program incident impact ko error budget mein badalta hai; dusra action-item ageing audit karta hai.

```java BudgetImpactDemo.java run
// Incident impact as a share of the 30-day error budget.
public class BudgetImpactDemo {
    public static void main(String[] args) {
        double slo = 0.999;              // 99.9% over 30 days
        double windowMinutes = 30 * 24 * 60;
        double budgetMinutes = (1.0 - slo) * windowMinutes;
        double incidentMinutes = 55;
        double errorRatio = 0.08;        // 8% of requests failed
        double equivalentOutage = incidentMinutes * errorRatio;
        double budgetPercent = 100.0 * equivalentOutage / budgetMinutes;

        System.out.printf("budget=%.1f full-outage min%n", budgetMinutes);
        System.out.printf("incident=%.1f equivalent min%n",
            equivalentOutage);
        System.out.printf("budget consumed=%.1f%%%n", budgetPercent);
    }
}
```

**Expected output** (hand-traced; build is program ko chalata hai)

```output
budget=43.2 full-outage min
incident=4.4 equivalent min
budget consumed=10.2%
```

```java ActionAgingDemo.java run
// Which postmortem action items are overdue, and by how much?
public class ActionAgingDemo {
    public static void main(String[] args) {
        int[] daysOverdue = {0, 6, 0, 21, 3};
        int overdue = 0;
        int worst = 0;
        for (int days : daysOverdue) {
            if (days > 0) {
                overdue++;
            }
            if (days > worst) {
                worst = days;
            }
        }
        System.out.println("action items=" + daysOverdue.length);
        System.out.println("overdue=" + overdue);
        System.out.println("worst overdue=" + worst + " days");
        System.out.println("escalate=" + (worst >= 14));
    }
}
```

**Expected output** (hand-traced; build is program ko chalata hai)

```output
action items=5
overdue=3
worst overdue=21 days
escalate=true
```

Dry run: 43,200 minutes par 99.9% budget 43.2 full-outage minutes hai. 8% errors par pachpan minute 4.4 full-outage minutes ke barabar hai, jo monthly budget ka 10.2% hai ek incident mein; yahi line impact section mein jati hai. Action audit 5 items mein se 3 overdue paata hai, sabse bura 21 din, jo 14 din escalation line se paar hai, isliye un owners ko review forum mein chase kiya jata hai, private messages mein nahi.

## Common mistakes

- Action ke aas-paas gayab defenses ki jagah ek insaan ko root cause named karna.
- Ek root cause par rukna aur alert, canary aur runbook ke gaps miss karna.
- Revenue ya user impact numbers invent karna jinhe kisi ne naapa nahi.
- "Monitoring sudhaaro" jaise action items bina owner, date ya specific change ke.
- Postmortem hafton baad likhna, jab memory timeline edit kar chuki ho.
- Overdue action items kabhi review na karna, isliye wahi incident repeat hota hai.

## Summary

- **Accountability ke saath blameless.** Trigger ke liye koi blame nahi; action items aur dates ki poori ownership.
- **Impact naapa hota hai.** 8% errors par pachpan minute ne 99.9% monthly error budget ka 10.2% kharch kiya.
- **Contributing factors plural hain.** Trigger aur gayab defenses, har fail hui layer ke liye ek fix.
- **Action items specific hote hain.** Change, owner, due date, priority, normal engineering kaam ki tarah tracked.
- **Overdue items escalate hote hain.** Paanch mein se teen overdue, sabse bura 21 din, review-forum ki problem hai, private chase nahi.

Aage monitoring chapters mein wapas jao un alerts ko banane jo yeh postmortems maangte rehte hain.

## Practice

1. SLO 30 din par 99.95% hai. Ek incident 30 minute tak 20% errors karta hai. Kitne full-outage budget minutes hain, aur incident ne kitna percent kharch kiya?

:::answer
Window 43,200 minutes hai aur allowed failure share 0.05% hai, isliye budget 43,200 × 0.0005 = 21.6 full-outage minutes hai. Incident 30 × 0.20 = 6 equivalent minutes ke barabar hai, jo 6 ÷ 21.6 ≈ 27.8% monthly budget hai.
:::

2. Action items 0, 2, 17 aur 9 din overdue hain. Kitne overdue hain, sabse bura kitna hai, aur kya 14 din escalation rule trigger hota hai?

:::answer
Chaar mein se teen items overdue hain, sabse bura 17 din hai, aur 17 kam se kam 14 hai, isliye escalation trigger hota hai. 17 din wale item ko review forum mein owner update aur nayi committed date milti hai.
:::

## Interview Q&A

:::qa
Postmortem mein blameless ka matlab kya hai?
---
Say: "Matlab hum maante hain ki logon ne jo jaante the uske saath samajhdari se kaam kiya, aur poochte hain ki system ne ek action ko itna nuksaan kyun karne diya. Engineer ko named karne ki jagah hum validation, canary aur alerting jaise gayab defenses list karte hain. Accountability owned, dated action items mein rehti hai."
:::

:::qa
Incident impact kaise naapte ho?
---
Say: "Naape duration, error ratio, affected users aur kharch error budget se. Aath percent errors par pachpan minute chaar dashamlav chaar full-outage minutes ke barabar hai, ninety-nine point nine monthly budget ka lagbhag das percent. Agar koi number naapa nahi gaya toh main use invent karne ki jagah saaf kehta hoon."
:::

:::qa
Ek root cause ki jagah contributing factors kyun?
---
Say: "Kyunki incidents ko trigger aur gayab defenses chahiye hote hain. Bad deploy matter karta tha, lekin gayab canary, baarah minute detection aur runbook gap bhi. Har factor ko apna fix milta hai, jo failure ki ek class hatata hai ek instance ki jagah."
:::

:::qa
Action items asal mein poore kaise karwate ho?
---
Say: "Har item owner, due date aur priority ke saath specific change hota hai, normal work system mein tracked. Overdue items regular forum mein review hote hain aur chaudah din jaise threshold se paar escalate hote hain. Main completion rate bhi report karta hoon, taaki postmortems theatre na banein."
:::

---
title: On-call
slug: on-call
section: observability
template: concept
code: java
description: "Primary aur secondary roles, alert fatigue, toil ki limit, aur noise ki jagah SLO burn rate par page karna."
tags: [on-call, alert-fatigue, toil, slo]
interview:
  prompt: "Your on-call gets 14 pages a week and only 5 need action; the team is burning out. In 90 seconds: how do you fix alerting and toil?"
  junior: "Add more alerts so nothing is missed and rotate more people. On-call is part of job, people should respond faster."
  senior: "Page only on user-facing symptoms, best on multi-window SLO burn rate, and send causes to tickets; every page links a runbook whose first step is an action. Review actionable rate weekly - 5 of 14 actionable means 9 alerts get deleted, demoted or fixed. Cap toil near 50 percent of time and automate the biggest item, because uncapped toil eats the time needed to remove it. Guard: primary acknowledges in minutes with secondary escalation, so fewer pages never means missed pages."
---

## Why it matters

Jo monitoring system ek raat mein bees baar page karta hai woh apne humans ko use ignore karna sikha deta hai, us ek asal page ko bhi. On-call ki sehat system ki property hai, toughness ka contest nahi. Asli job mein: aapki pehli rotation, jahan achhe aur bure hafte ka farak yahi hota hai ki har page actionable tha ya nahi.

## Definition

Ek analogy se shuru karte hain: on-call raat ki duty wala chaukidaar hai — ek primary hota hai, ek backup, aur ghanti sirf asli khatre par bajni chahiye. Har raat jhooti ghanti baje to chaukidaar asli ghanti bhi ignore karna seekh jaata hai.

**On-call** ek rotation hai jisme ek named **primary** engineer ko production problems ke liye pehle page jata hai, aur **secondary** backup hota hai agar primary acknowledge na kare. Example: primary ko fast error-budget burn ka page milta hai, woh paanch minute mein acknowledge karta hai, aur incident badhne par secondary ko bulata hai.

## How it works

### Roles, acknowledgement, escalation

Primary pehle response ka owner hota hai: acknowledge karo, severity dekho, mitigate karo ya escalate karo. Secondary missed acknowledgements, gehre incidents aur breaks cover karta hai. Escalation automatic aur time-based hota hai: agar primary, maan lo, 10 minute mein acknowledge na kare toh page secondary ko jata hai, phir manager ya incident commander ko. Kisi ko yeh sochna nahi padna chahiye ki zimmedar kaun hai; rotation, escalation chain aur handoff notes likhe hote hain. Achha handoff open incidents, risky deploys, expiry ke saath silenced alerts, aur aadha-fixed kuch bhi list karta hai. Time zones ke paar follow-the-sun rotations raat ke pages kam karti hain, keemat zyada handoffs ki hai jahan context gir sakta hai.

### Alert fatigue: symptoms par page, causes par ticket

**Alert fatigue** tab hota hai jab zyada pages par koi action nahi chahiye hota: humans dheere acknowledge karne lagte hain, phir ignore karne lagte hain. Ilaaj alert design hai, discipline nahi. Sirf un user-facing symptoms par page karo jinpar abhi action chahiye, sabse achha error-budget burn rate par: 30 din ke 99.9% SLO ke liye ek ghante tak 14.4× burn monthly budget ka 14.4 ÷ 720 = 2% kharch karta hai aur page deserve karta hai. Causes, jaise ek disk 80% par ya ek host ka CPU, working hours ke tickets bante hain jab tak woh users ko pehle se hurt na kar rahe hon. Har alert ko runbook link aur saaf pehla action chahiye; jis alert ka action "wait and see" hai use kisi ko page nahi karna chahiye.

Load naapo. Agar ek hafte mein 14 pages aayein aur sirf 5 par action chahiye tha, toh actionable rate 5 ÷ 14 ≈ 35.7% hai. Yeh number, har hafte review karke, alert tuning chalata hai: baaki 9 ko delete karo, ticket par demote karo, ya unki wajah fix karo.

### Toil aur uski limit

**Toil** manual, repetitive, automatable kaam hai jiska koi lasting value nahi hota: atki job ko haath se restart karna, numbers report mein copy karna, queue ko manually saaf karna. Kuch toil unavoidable hai, lekin is par cap hona chahiye, kyunki toil wahi time kha jata hai jo toil ko khatam karta. Ek aam SRE guideline toil ko engineer ke time ke lagbhag 50% par cap karti hai; healthy team on-call weeks ke liye isse bahut kam aim karti hai. Ise budget ki tarah track karo: 40 ghante ke hafte mein 9 toil ghante 22.5% hain, aur sabse bada toil item agle sprint ka automation candidate banta hai. Agar pages aur toil root causes fix karne ka time hi na chhodein toh rotation understaffed hai ya system under-engineered hai, aur numbers ke saath yeh kehna job ka hissa hai.

### Trade-offs

| Row | Page (human ko jagao) | Ticket (working hours) | Sirf log / dashboard |
| --- | --- | --- | --- |
| Trigger | Fast SLO burn, users abhi hurt ho rahe hain | Slow burn, cause mila, capacity trend | Single errors, debug detail |
| Response time | Minutes | Ghante se din | Koi nahi, jab tak investigate na ho |
| False alarm ki keemat | Neend, bharosa, fatigue | Queue ka noise | Lagbhag kuch nahi |
| Example | 1 ghante tak 14.4× burn | Burn 3×, budget 10 din mein khatam | Ek retried request success ho gaya |
| Aam galti | CPU ya log lines par page karna | Tickets jinhe koi triage nahi karta | Dashboard jise koi dekhta nahi |

Sabse neeche wala level chuno jo phir bhi users ko bachaye: fast burn par page, slow burn aur causes par ticket, aur baaki logs mein rehne do.

### Failure modes aur mitigations

**Alert fatigue.** Noise pages dheere acknowledgement sikhate hain. Mitigation: actionable rate ka weekly review, non-actionable alerts ko demote ya delete karo, burn rate par page karo.

**Human ka single point of failure.** Ek expert ko hamesha page jata hai kyunki system sirf wahi jaanta hai. Mitigation: secondary rotation, runbooks, aur pairing taaki woh insaan chhutti par jaane se pehle knowledge phail jaye.

**Toil spiral.** Manual fixes hafta kha jate hain, isliye kuch automate nahi hota, isliye agle hafte manual fixes aur badh jate hain. Mitigation: toil cap aur measure karo, aur sabse bade automation item ke liye time bachao.

**Silent alert.** Ek threshold incident mein silence hua aur kabhi re-enable nahi hua, isliye agla incident kisi ko page nahi karta. Mitigation: silences hamesha expire hon, aur handoff active silences list kare.

**Hero culture.** Wahi insaan poori raat jagta hai aur tareef paata hai, jo understaffed rotation ko chhupata hai. Mitigation: on-call ka compensation do, raat ke incidents ke baad rest enforce karo, aur page load ko staffing signal samjho.

## Example

Output padhne se pehle guess karo. Pehla program ek hafte ke pages score karta hai; dusra toil ko cap se check karta hai.

```java PageLoadDemo.java run
// How many pages actually needed a human action?
public class PageLoadDemo {
    public static void main(String[] args) {
        int pages = 14;
        int actionable = 5;
        double actionablePercent = 100.0 * actionable / pages;
        double pagesPerDay = pages / 7.0;

        System.out.printf("pages per day=%.1f%n", pagesPerDay);
        System.out.printf("actionable=%.1f%%%n", actionablePercent);
        System.out.println("noise pages=" + (pages - actionable));
        System.out.println("tune alerts=" + (actionablePercent < 50));
    }
}
```

**Expected output** (hand-traced; build is program ko chalata hai)

```output
pages per day=2.0
actionable=35.7%
noise pages=9
tune alerts=true
```

```java ToilDemo.java run
// Toil share of the week against a 50% cap.
public class ToilDemo {
    public static void main(String[] args) {
        double weekHours = 40;
        double toilHours = 9;
        double toilPercent = 100.0 * toilHours / weekHours;
        double capHours = 0.50 * weekHours;

        System.out.printf("toil=%.1f%%%n", toilPercent);
        System.out.printf("cap hours=%.1f%n", capHours);
        System.out.printf("hours left for fixes=%.1f%n",
            weekHours - toilHours);
        System.out.println("over cap=" + (toilHours > capHours));
    }
}
```

**Expected output** (hand-traced; build is program ko chalata hai)

```output
toil=22.5%
cap hours=20.0
hours left for fixes=31.0
over cap=false
```

Dry run: 7 din mein 14 pages matlab 2.0 pages per day, aur 14 mein se 5 actionable matlab 35.7%, jo 50% line se neeche hai, isliye alert tuning due hai: 9 noise pages delete honge, tickets par demote honge, ya cause par fix honge. Toil 40 ghante mein se 9 hai, 22.5%, jo 20 ghante cap se neeche hai, aur asal fixes ke liye 31 ghante bachte hain. Dono numbers weekly review mein jate hain; dono mein se koi engineer ka judgement nahi hai.

## Common mistakes

- User-facing burn rate ki jagah CPU ya single log lines jaise causes par page karna.
- Bina runbook aur bina pehle action ke alerts, jisse page guessing se shuru hota hai.
- Bina expiry ke alert silence karna, phir agla asal incident miss karna.
- Page load ko staffing aur alert-quality signal ki jagah toughness test samajhna.
- Handoffs jo open incidents, risky deploys aur active silences chhod dein.
- Toil ko bina cap ke badhne dena jab tak use automate karne ka time hi na bache.

## Summary

- **Primary, secondary, escalation.** Primary acknowledge karke action leta hai, secondary backup hai, aur bina acknowledgement wale pages timer par escalate hote hain.
- **Burn par page, causes par ticket.** Ek ghante tak 14.4× burn 30 din budget ka 2% kharch karta hai aur page karta hai; slow burn aur causes tickets bante hain.
- **Actionable rate naapo.** 14 mein se paanch actionable pages 35.7% hai; 9 noise pages alert-tuning ka kaam hain.
- **Toil par cap lagao.** 40 mein 9 toil ghante 22.5% hai, 50% cap se neeche, aur sabse bada toil item automation candidate hai.
- **Handoff system ka hissa hai.** Open incidents, risky deploys aur expire hone wale silences har rotation mein likhe jate hain.

Aage runbooks chapter mein woh document dekhenge jo primary page aane par kholta hai.

## Practice

1. Ek rotation week mein 21 pages hain, jinme se 15 par action chahiye tha. Actionable rate aur pages per day kitna hai, aur kya tuning pehli priority hai?

:::answer
Actionable rate 15 ÷ 21 ≈ 71.4% hai, aur pages per day 21 ÷ 7 = 3.0 hai. Alert quality theek hai, isliye pehli priority page volume khud hai: 3 pages per day bhaari load hai, isliye root causes aur staffing dekho, phir 6 noise pages tune karo.
:::

2. Ek engineer 40 ghante ke hafte mein 26 toil ghante log karta hai. Toil kitna percent hai, aur 50% cap se kitne ghante upar hai?

:::answer
Toil 26 ÷ 40 = 65% hai. Cap 0.50 × 40 = 20 ghante hai, isliye hafta cap se 6 ghante upar hai, aur fixes ke liye sirf 14 ghante bachte hain. Sabse bada toil item protected automation kaam banna chahiye.
:::

## Interview Q&A

:::qa
Alert fatigue se kaise ladte ho?
---
Say: "Main sirf user-facing symptoms par page karta hoon, sabse achha multi-window SLO burn rate par, aur causes ko tickets bhejta hoon. Har alert pehle action wale runbook se link hota hai. Main actionable rate har hafte review karta hoon; chaudah mein se paanch actionable pages matlab nau alerts delete, demote ya fix honge."
:::

:::qa
Toil kya hai, aur is par cap kyun?
---
Say: "Toil manual, repetitive, automatable kaam hai jiska koi lasting value nahi hota. Bina cap ke yeh wahi time kha jata hai jo use automate karne ke liye chahiye, isliye load har hafte badhta hai. Main ise hafte ke share ke roop mein naapta hoon, zyada se zyada lagbhag pachaas percent par cap karta hoon, aur sabse bade item ko automation kaam banata hoon."
:::

:::qa
Tumhari rotation mein escalation kaise kaam karta hai?
---
Say: "Primary minutes mein acknowledge karta hai aur pehle response ka owner hota hai. Agar timeout ke andar acknowledgement na mile toh page khud secondary ko escalate ho jata hai, phir incident commander ko. Handoffs open incidents, risky deploys aur expiry wale silences list karte hain, isliye context rotation ke paar bacha rehta hai."
:::

:::qa
Alert ko ticket ki jagah page kab karna chahiye?
---
Say: "Jab users abhi hurt ho rahe hon aur budget tez jal raha ho, jaise ek ghante tak sustainable rate ka chaudah guna. Slow burn, capacity trends aur jaane hue causes working hours ke tickets bante hain. CPU thresholds jaise causes par page karna fatigue banata hai aur asal page ignore ho jata hai."
:::

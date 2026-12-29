---
title: On-call
slug: on-call
section: observability
template: concept
code: java
description: "Primary and secondary roles, alert fatigue, toil limits, and paging on SLO burn rate instead of noise."
tags: [on-call, alert-fatigue, toil, slo]
interview:
  prompt: "Your on-call gets 14 pages a week and only 5 need action; the team is burning out. In 90 seconds: how do you fix alerting and toil?"
  junior: "Add more alerts so nothing is missed and rotate more people. On-call is part of job, people should respond faster."
  senior: "Page only on user-facing symptoms, best on multi-window SLO burn rate, and send causes to tickets; every page links a runbook whose first step is an action. Review actionable rate weekly - 5 of 14 actionable means 9 alerts get deleted, demoted or fixed. Cap toil near 50 percent of time and automate the biggest item, because uncapped toil eats the time needed to remove it. Guard: primary acknowledges in minutes with secondary escalation, so fewer pages never means missed pages."
---

## Why it matters

A monitoring system that pages twenty times a night trains its humans to ignore it, including the one real page. On-call health is a system property, not a toughness contest. Where you'll see this in a real job: your first rotation, where the difference between a good and bad week is whether every page was actionable.

## Definition

Start with an analogy: on-call is the night-duty watchman — one primary, one backup, and the bell should ring only for real danger. If the bell rings falsely every night, the watchman learns to ignore the real one too.

**On-call** is a rotation where a named **primary** engineer is paged first for production problems, with a **secondary** as backup if the primary does not acknowledge. Example: the primary gets paged for a fast error-budget burn, acknowledges in five minutes, and pulls in the secondary when the incident grows.

## How it works

### Roles, acknowledgement, escalation

The primary owns the first response: acknowledge, assess severity, mitigate or escalate. The secondary covers missed acknowledgements, deep incidents, and breaks. Escalation is automatic and time-based: if the primary does not acknowledge within, say, 10 minutes, the page goes to the secondary, then to a manager or incident commander. Nobody should have to wonder who is responsible; the rotation, the escalation chain, and the handoff notes are written down. A good handoff lists open incidents, risky deploys, silenced alerts with expiry, and anything half-fixed. Follow-the-sun rotations across time zones reduce night pages, at the cost of more handoffs where context can drop.

### Alert fatigue: page on symptoms, ticket the causes

**Alert fatigue** is what happens when most pages need no action: humans start acknowledging slowly, then ignoring. The fix is alert design, not discipline. Page only on user-facing symptoms that need action now, ideally error-budget burn rate: for a 99.9% SLO over 30 days, a burn of 14.4× for one hour spends 14.4 ÷ 720 = 2% of the monthly budget and deserves a page. Causes, such as one disk at 80% or a single host's CPU, become tickets for working hours unless they are already hurting users. Every alert needs a runbook link and a clear first action; an alert whose action is "wait and see" should not page anyone.

Measure the load. If a week brings 14 pages and only 5 needed action, the actionable rate is 5 ÷ 14 ≈ 35.7%. That number, reviewed weekly, drives alert tuning: delete, demote to ticket, or fix the cause of the other 9.

### Toil and its limit

**Toil** is manual, repetitive, automatable work with no lasting value: restarting a stuck job by hand, copying numbers into a report, manually clearing a queue. Some toil is unavoidable, but it must be capped, because toil eats the time that would remove toil. A common SRE guideline caps toil near 50% of an engineer's time; a healthy team aims far lower for on-call weeks. Track it like a budget: 9 toil hours in a 40-hour week is 22.5%, and the top toil item becomes next sprint's automation candidate. If pages plus toil leave no time to fix root causes, the rotation is understaffed or the system is under-engineered, and saying so with numbers is part of the job.

### Trade-offs

| Row | Page (wake a human) | Ticket (working hours) | Log / dashboard only |
| --- | --- | --- | --- |
| Trigger | Fast SLO burn, users hurting now | Slow burn, cause found, capacity trend | Single errors, debug detail |
| Response time | Minutes | Hours to days | Nobody, until investigated |
| Cost of false alarm | Sleep, trust, fatigue | Queue noise | Almost none |
| Example | 14.4× burn for 1 hour | Burn 3×, budget gone in 10 days | One retried request succeeded |
| Common pitfall | Paging on CPU or log lines | Tickets nobody ever triages | Dashboard nobody looks at |

Pick the lowest level that still protects users: page on fast burn, ticket slow burn and causes, and let logs hold the rest.

### Failure modes and mitigations

**Alert fatigue.** Noise pages teach slow acknowledgement. Mitigation: weekly review of actionable rate, demote or delete non-actionable alerts, page on burn rate.

**Single point of human failure.** One expert is always paged because only they know the system. Mitigation: secondary rotation, runbooks, and pairing so knowledge spreads before that person is on leave.

**Toil spiral.** Manual fixes consume the week, so nothing gets automated, so next week has more manual fixes. Mitigation: cap and measure toil, and protect time for the top automation item.

**Silent alert.** A threshold was silenced during an incident and never re-enabled, so the next incident pages nobody. Mitigation: silences always expire, and handoff lists active silences.

**Hero culture.** The same person stays up all night and is praised, hiding an understaffed rotation. Mitigation: compensate on-call, enforce rest after night incidents, and treat page load as a staffing signal.

## Example

Guess the outputs before reading them. The first program scores a week of pages; the second checks toil against a cap.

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

**Expected output** (hand-traced; the build runs this program)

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

**Expected output** (hand-traced; the build runs this program)

```output
toil=22.5%
cap hours=20.0
hours left for fixes=31.0
over cap=false
```

Dry run: 14 pages over 7 days is 2.0 pages a day, and 5 actionable of 14 is 35.7%, below the 50% line, so alert tuning is due: the 9 noise pages get deleted, demoted to tickets, or fixed at the cause. Toil is 9 of 40 hours, 22.5%, under the 20-hour cap, leaving 31 hours for real fixes. Both numbers go in the weekly review; neither is a judgement of the engineer.

## Common mistakes

- Paging on causes like CPU or single log lines instead of user-facing burn rate.
- Alerts with no runbook and no first action, so the page starts with guessing.
- Silencing an alert without an expiry, then missing the next real incident.
- Treating page load as a toughness test instead of a staffing and alert-quality signal.
- Handoffs that skip open incidents, risky deploys, and active silences.
- Letting toil grow uncapped until no time remains to automate it away.

## Summary

- **Primary, secondary, escalation.** The primary acknowledges and acts, the secondary backs up, and unacknowledged pages escalate on a timer.
- **Page on burn, ticket causes.** A 14.4× burn for an hour spends 2% of a 30-day budget and pages; slow burn and causes become tickets.
- **Measure actionable rate.** Five actionable pages of 14 is 35.7%; the 9 noise pages are alert-tuning work.
- **Cap toil.** Nine toil hours in 40 is 22.5%, under a 50% cap, and the top toil item is an automation candidate.
- **Handoff is part of the system.** Open incidents, risky deploys, and expiring silences are written down every rotation.

Next, the runbooks chapter covers the document the primary opens when the page arrives.

## Practice

1. A rotation week has 21 pages, of which 15 needed action. What is the actionable rate and pages per day, and is tuning the first priority?

:::answer
Actionable rate is 15 ÷ 21 ≈ 71.4%, and pages per day is 21 ÷ 7 = 3.0. Alert quality is decent, so the first priority is page volume itself: 3 pages a day is heavy load, so look at root causes and staffing, then tune the 6 noise pages.
:::

2. An engineer logs 26 toil hours in a 40-hour week. What percent is toil, and how many hours over a 50% cap?

:::answer
Toil is 26 ÷ 40 = 65%. The cap is 0.50 × 40 = 20 hours, so the week is 6 hours over cap, leaving only 14 hours for fixes. The top toil item should become protected automation work.
:::

## Interview Q&A

:::qa
How do you fight alert fatigue?
---
Say: "I page only on user-facing symptoms, ideally multi-window SLO burn rate, and send causes as tickets. Every alert links a runbook with a first action. I review the actionable rate weekly; five actionable pages of fourteen means nine alerts get deleted, demoted, or fixed."
:::

:::qa
What is toil, and why cap it?
---
Say: "Toil is manual, repetitive, automatable work with no lasting value. Uncapped, it eats the time needed to automate it away, so load grows every week. I measure it as a share of the week, cap it near fifty percent at most, and turn the top item into automation work."
:::

:::qa
How does escalation work in your rotation?
---
Say: "The primary acknowledges within minutes and owns first response. If there is no acknowledgement inside the timeout, the page escalates to the secondary automatically, then to an incident commander. Handoffs list open incidents, risky deploys, and silences with expiry, so context survives the rotation."
:::

:::qa
When should an alert page instead of creating a ticket?
---
Say: "When users are hurting now and budget is burning fast, such as fourteen times the sustainable rate for an hour. Slow burn, capacity trends, and known causes become tickets for working hours. Paging on causes like CPU thresholds creates fatigue and the real page gets ignored."
:::

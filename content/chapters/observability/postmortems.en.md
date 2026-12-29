---
title: Postmortems
slug: postmortems
section: observability
template: concept
code: java
description: "Blameless postmortems, impact math, contributing factors, and action items that actually get done."
tags: [postmortem, blameless, action-items, slo]
interview:
  prompt: "A bad deploy caused 55 minutes of 8 percent checkout errors. In 90 seconds: how do you write the postmortem and measure impact?"
  junior: "Find who deployed wrong code and note root cause as human error. Action item: be more careful and add review."
  senior: "Blameless means assume people acted sensibly with what they knew and list missing defenses - validation, canary, alerting - instead of naming an engineer; accountability lives in owned, dated action items. Impact is measured: 55 minutes at 8 percent errors equals 4.4 full-outage minutes, about 10 percent of a 99.9 percent monthly budget. Trade-off: one root cause is tidy but hides contributing factors. Guard: if a number was not measured, say so instead of inventing it, and track actions to completion."
---

## Why it matters

An incident that teaches nothing will repeat, usually at a worse time. The postmortem is where a bad night becomes a stronger system, but only if people tell the truth in it. Where you'll see this in a real job: after your first SEV2, writing the timeline and action items is how the team judges your engineering maturity.

## Definition

Start with an analogy: a postmortem is the team review after a match — no player is blamed; the team looks at what happened and what to practise before the next match. Action items are that practice list, with owners and dates.

A **postmortem** is a written, **blameless** review of an incident: impact, timeline, contributing factors, what helped, and action items with owners and dates. Example: the checkout SEV2 postmortem records 55 minutes of impact, the deploy that triggered it, and an action item to add a burn-rate alert, owned by the checkout team, due in two weeks.

## How it works

### Blameless means systems, not softness

Blameless does not mean nobody is accountable; it means the review assumes people acted reasonably with the information and tools they had, and asks why the system allowed one action to cause that much harm. "Engineer deployed bad config" becomes "config change reached production with no validation, no canary, and an alert that fired 12 minutes late." The first version teaches people to hide mistakes; the second produces three fixes. Accountability lives in the action items: named owner role, due date, and follow-up until done.

### Impact, measured not dramatized

State impact in numbers a reader can verify: duration, error ratio, share of users, and error budget consumed. For a 99.9% SLO over 30 days, the budget is 0.1% of 43,200 minutes, which is 43.2 full-outage minutes. An incident with 8% errors for 55 minutes is equivalent to 55 × 0.08 = 4.4 full-outage minutes, about 10.2% of the monthly budget. That framing tells leadership exactly how much reliability was spent. If a number was not measured, say so plainly instead of inventing revenue loss.

### Timeline and contributing factors

The timeline comes from the scribe's notes, alerts, deploys, and chat logs, with timestamps in one time zone: impact start, detection, declaration, mitigation, resolution. Then list **contributing factors**, plural. Real incidents rarely have one root cause; they have a trigger plus missing defenses: the bad deploy, the absent canary, the slow alert, the runbook gap. "Five whys" can help start, but stop when answers turn into blame or into "human error", and instead ask what defense would have caught each factor. Also record what went well, such as a fast rollback, so those behaviors get repeated and funded.

### Action items that get done

Every action item needs four things: a specific change, an owner, a due date, and a priority tied to the risk it removes. "Improve monitoring" is a wish; "add multi-window burn-rate alert for checkout, owner checkout on-call lead, due 14 days" is an action item. Track them in the same system as other engineering work, review overdue items in a regular forum, and count completion rate. A postmortem whose actions quietly expire teaches the team that postmortems are theatre. Prefer fixes that remove a class of failure, such as config validation in CI, over one-off patches, and say explicitly which risks the team accepts instead of fixing.

### Trade-offs

| Row | Blameful review | Blameless review |
| --- | --- | --- |
| Central question | Who caused it? | Why did the system allow it? |
| Typical finding | Engineer deployed bad config | No validation, no canary, slow alert |
| Effect on honesty | People hide mistakes and near misses | People report early and fully |
| Action items | Be more careful, retrain one person | Guardrails, alerts, runbook fixes with owners |
| Common pitfall | Comforting, and the incident repeats | Drifting into no accountability at all |

Pick blameless with teeth: no blame for the trigger, full accountability for the action items and their dates.

### Failure modes and mitigations

**Blame in disguise.** The document says blameless but names one engineer as the cause. Mitigation: describe actions and missing defenses, review language before publishing, and have a facilitator who was not the responder.

**Single root cause.** The review stops at the trigger and misses the missing canary and slow alert. Mitigation: require contributing factors in plural, one per defense layer that failed or was absent.

**Invented impact.** Revenue or user numbers appear with no measurement behind them. Mitigation: report measured duration, error ratio, and budget consumed; label estimates as estimates.

**Action items expire silently.** Owners change teams, dates pass, nobody notices. Mitigation: track in the normal work system, review overdue items regularly, and report completion rate.

**Postmortem written too late.** Two weeks later, memory has rewritten the timeline. Mitigation: draft within a few days while logs and memory agree, then review with responders.

**Only failures reviewed.** Near misses, where a defense worked, teach nothing because no incident was declared. Mitigation: write short reviews for near misses too; they are free lessons.

## Example

Guess the outputs first. The first program converts incident impact into error budget; the second audits action-item ageing.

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

**Expected output** (hand-traced; the build runs this program)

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

**Expected output** (hand-traced; the build runs this program)

```output
action items=5
overdue=3
worst overdue=21 days
escalate=true
```

Dry run: the 99.9% budget over 43,200 minutes is 43.2 full-outage minutes. Fifty-five minutes at 8% errors equals 4.4 full-outage minutes, which is 10.2% of the monthly budget in one incident; that sentence belongs in the impact section. The action audit finds 3 of 5 items overdue, worst 21 days, past the 14-day escalation line, so those owners get chased in the review forum, not in private messages.

## Common mistakes

- Naming a person as the root cause instead of the missing defenses around the action.
- Stopping at one root cause and missing the alert, canary, and runbook gaps.
- Inventing revenue or user impact numbers that nobody measured.
- Action items like "improve monitoring" with no owner, date, or specific change.
- Writing the postmortem weeks later, after memory has edited the timeline.
- Never reviewing overdue action items, so the same incident repeats.

## Summary

- **Blameless with accountability.** No blame for the trigger; full ownership of action items and dates.
- **Impact is measured.** Fifty-five minutes at 8% errors consumed 10.2% of a 99.9% monthly error budget.
- **Contributing factors are plural.** Trigger plus missing defenses, one fix per layer that failed.
- **Action items are specific.** Change, owner, due date, priority, tracked like normal engineering work.
- **Overdue items escalate.** Three of five overdue, worst 21 days, is a review-forum problem, not a private chase.

Next, return to the monitoring chapters to build the alerts these postmortems keep asking for.

## Practice

1. An SLO is 99.95% over 30 days. An incident causes 20% errors for 30 minutes. How many full-outage budget minutes exist, and what percent did the incident consume?

:::answer
The window is 43,200 minutes and the allowed failure share is 0.05%, so the budget is 43,200 × 0.0005 = 21.6 full-outage minutes. The incident equals 30 × 0.20 = 6 equivalent minutes, which is 6 ÷ 21.6 ≈ 27.8% of the monthly budget.
:::

2. Action items are overdue by 0, 2, 17, and 9 days. How many are overdue, what is the worst, and does a 14-day escalation rule trigger?

:::answer
Three of four items are overdue, the worst is 17 days, and 17 is at least 14, so escalation triggers. The 17-day item gets an owner update and a new committed date in the review forum.
:::

## Interview Q&A

:::qa
What does blameless mean in a postmortem?
---
Say: "It means we assume people acted reasonably with what they knew, and ask why the system allowed one action to cause that harm. Instead of naming an engineer, we list missing defenses like validation, canary, and alerting. Accountability stays in owned, dated action items."
:::

:::qa
How do you quantify incident impact?
---
Say: "With measured duration, error ratio, users affected, and error budget consumed. Fifty-five minutes at eight percent errors equals four point four full-outage minutes, about ten percent of a ninety-nine point nine monthly budget. If a number was not measured, I say so instead of inventing it."
:::

:::qa
Why contributing factors instead of one root cause?
---
Say: "Because incidents need a trigger plus missing defenses. The bad deploy mattered, but so did the absent canary, the twelve-minute detection, and the runbook gap. Each factor gets its own fix, which removes a class of failure instead of one instance."
:::

:::qa
How do you make action items actually happen?
---
Say: "Each item is a specific change with an owner, due date, and priority, tracked in the normal work system. Overdue items are reviewed in a regular forum and escalated past a threshold like fourteen days. I also report completion rate, so postmortems do not become theatre."
:::

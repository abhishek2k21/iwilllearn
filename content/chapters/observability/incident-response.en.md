---
title: "Incident response"
slug: incident-response
section: observability
template: concept
code: java
description: "Severity levels, incident command roles, mitigate-first discipline, and communication cadence."
tags: [incident, severity, command, mitigate]
interview:
  prompt: "Checkout errors jump to 8 percent after a deploy and users are complaining. In 90 seconds: how do you run the first 15 minutes of this incident?"
  junior: "I will start debugging logs myself to find root cause quickly, then inform team once I know the fix."
  senior: "Declare early, set severity from measured user impact - 8 percent checkout errors is SEV2 in our policy, 40 percent SEV1 - name an incident commander to coordinate, not debug, and mitigate first with rollback while comms updates on a fixed cadence and a scribe keeps timeline. Trade-off: rollback may lose a feature but stops user harm before root cause is known. Guard: resolve only after error ratio stays healthy for a defined window, say 30 minutes."
---

## Why it matters

When checkout is down, five smart people debugging five theories in one chat is slower than one person coordinating. Incident response is the discipline that turns chaos into roles, a timeline, and user recovery first. Where you'll see this in a real job: your first SEV2, where declaring early and mitigating before root-causing is what senior engineers actually judge.

## Definition

Start with an analogy: when a fire breaks out there is one commander, people are brought out first, and the cause is found later. Incident response is the same: mitigate and save the users first, root cause after.

An **incident** is an unplanned disruption to users that needs a coordinated response. **Incident response** is that coordination: declare, assign severity and roles, mitigate, communicate, resolve, and learn. Example: error ratio hits 8% on checkout, you declare a SEV2, roll back the deploy, and users recover before anyone knows the exact bug.

## How it works

### Declare early, set severity by impact

Declaring is cheap; late declaring is expensive. Severity is set by user impact and scope, not by how interesting the bug is, and it can be raised or lowered as facts arrive. A burn-rate page is a natural trigger: for a 99.9% SLO, burning at 14.4× for an hour spends 2% of the 30-day budget, which is incident territory, while a slow 3× burn is a ticket until impact grows. When unsure between two severities, pick the higher one; downgrading later costs nothing, but missing responders costs minutes.

### Command roles

The **incident commander (IC)** owns coordination: severity, priorities, who does what, when to escalate, when to declare resolved. The IC does not debug hands-on; that separation is the point. **Operations** responders do the technical work: mitigation, diagnosis, fixes. **Communications** owns updates to users, support, and leadership on a fixed cadence, so responders are not interrupted by "any update?" The **scribe** keeps the timeline: timestamps of detection, declaration, each action, and each decision. Small incidents merge roles, but the IC role should still be named out loud, and handover of IC on long incidents is explicit, with a summary, not a silent disappearance.

### Mitigate first, root cause second

The goal order is fixed: stop user harm, then understand. Rollback, traffic shift, feature-flag off, load shedding, and failover are mitigations that need no root cause. Debugging while users burn budget is a common failure of smart teams. Every action is announced in the incident channel before or as it happens, with its expected effect, so two people do not apply opposite fixes. Resolution means the user-facing metric recovered and stayed healthy for a defined window, not that someone believes the fix worked.

### Communication cadence

Updates go out on a clock, not when there is good news. A SEV1 might update every 30 minutes internally and on a status page, a SEV2 hourly; the exact cadence is a team policy, but silence is never the policy. Each update states impact, what is being done, and when the next update comes. Say what is known, what is unknown, and do not promise a fix time you do not control. After resolution, the timeline and decisions feed the postmortem, which is why the scribe role matters.

### Trade-offs

| Row | SEV1 | SEV2 | SEV3 | SEV4 |
| --- | --- | --- | --- | --- |
| User impact | Core flow down for most users | Major flow degraded or partial outage | Minor flow or small user group | Cosmetic or internal only |
| Response | Page IC and responders now | Page primary, IC named | Working-hours response | Ticket queue |
| Comms | Status page, frequent updates | Internal updates, support informed | Team channel note | Ticket comment |
| Example | Checkout errors at 40% | Checkout errors at 8% | One report export failing | Wrong label on admin page |
| Common pitfall | Declaring late to avoid attention | No IC because it feels small | Treating it as no incident at all | Paging people for trivia |

Pick severity by measured user impact; when torn between two levels, declare the higher and downgrade with evidence.

### Failure modes and mitigations

**Nobody declares.** Everyone assumes someone else is handling it while impact grows. Mitigation: anyone can declare, declaring is praised, and burn-rate pages auto-open an incident channel.

**IC debugging hands-on.** Coordination stops because the coordinator is in a terminal. Mitigation: IC delegates technical work and keeps the timeline, priorities, and comms moving.

**Root-cause rabbit hole.** An hour of diagnosis while a rollback would mitigate in minutes. Mitigation: mitigation options are listed first in the runbook, and the IC asks "what stops the harm?" before "why did it break?"

**Silent comms.** Support and users hear nothing and flood responders. Mitigation: named comms role, fixed update cadence, next-update time in every message.

**Premature all-clear.** The metric dips once and the incident closes, then errors return. Mitigation: resolution requires the metric healthy for a defined window, plus a watch period.

**Conflicting fixes.** Two responders change the same system in opposite directions. Mitigation: announce actions in the channel, IC approves wide-blast-radius changes.

## Example

Guess the outputs first. The first program classifies severity from impact; the second reads an incident clock.

```java SeverityDemo.java run
// Severity from error ratio and share of users affected.
public class SeverityDemo {
    public static void main(String[] args) {
        double errorPercent = 8.0;
        double usersAffectedPercent = 60;
        String severity;
        if (errorPercent >= 25 && usersAffectedPercent >= 50) {
            severity = "SEV1";
        } else if (errorPercent >= 5) {
            severity = "SEV2";
        } else if (errorPercent >= 1) {
            severity = "SEV3";
        } else {
            severity = "SEV4";
        }
        System.out.printf("errors=%.1f%% users=%.0f%%%n",
            errorPercent, usersAffectedPercent);
        System.out.println("severity=" + severity);
        System.out.println("action=declare, name IC, mitigate first");
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
errors=8.0% users=60%
severity=SEV2
action=declare, name IC, mitigate first
```

```java IncidentClockDemo.java run
// Detection, declaration, mitigation, resolution in minutes.
public class IncidentClockDemo {
    public static void main(String[] args) {
        int detectedAt = 12;    // minutes after impact began
        int declaredAt = 15;
        int mitigatedAt = 38;
        int resolvedAt = 55;
        System.out.println("time to detect=" + detectedAt + " min");
        System.out.println("detect to declare="
            + (declaredAt - detectedAt) + " min");
        System.out.println("declare to mitigate="
            + (mitigatedAt - declaredAt) + " min");
        System.out.println("total impact=" + resolvedAt + " min");
    }
}
```

**Expected output** (hand-traced; the build runs this program)

```output
time to detect=12 min
detect to declare=3 min
declare to mitigate=23 min
total impact=55 min
```

Dry run: 8% errors is below the 25% SEV1 line but above the 5% SEV2 line, so this is a SEV2 even with 60% of users affected; impact, not effort, sets the level. On the clock, detection took 12 minutes, declaration 3 more, and mitigation landed 23 minutes after declaration, for 55 minutes of total impact. The improvement targets write themselves: faster detection, and a runbook that shortens declare-to-mitigate.

## Common mistakes

- Waiting for certainty before declaring, while user impact and budget burn grow.
- Setting severity by how hard the bug looks instead of measured user impact.
- The incident commander debugging hands-on while coordination and comms stall.
- Chasing root cause before mitigation such as rollback or traffic shift.
- No fixed comms cadence, so stakeholders interrupt responders for updates.
- Declaring resolved on one good data point instead of a healthy window.

## Summary

- **Declare early.** Anyone can declare; when torn between severities, pick the higher and downgrade with evidence.
- **Severity is impact.** Eight percent checkout errors is a SEV2 in this policy; forty percent for most users is a SEV1.
- **Roles separate doing from coordinating.** IC coordinates, operations mitigates, comms updates on a clock, scribe keeps the timeline.
- **Mitigate before root cause.** Rollback and traffic shift stop harm first; understanding follows.
- **Measure the clock.** Twelve minutes to detect and 23 from declare to mitigate are the numbers a postmortem improves.

Next, the postmortems chapter turns this timeline into fixes that prevent a repeat.

## Practice

1. Checkout errors reach 30% and 80% of users are affected. Using the severity rules in the example program, what severity is this, and what are the first three actions?

:::answer
Errors at 30% cross the 25% line with 80% of users affected, so it is a SEV1. First actions: declare and name an incident commander, start mitigation such as rollback or traffic shift, and send the first status update with impact and next-update time.
:::

2. Impact begins at minute 0, detection at minute 20, declaration at minute 35, mitigation at minute 50. What are time to detect, detect-to-declare, and declare-to-mitigate, and which gap is most concerning?

:::answer
Time to detect is 20 minutes, detect-to-declare is 15 minutes, and declare-to-mitigate is 15 minutes. The 15-minute declaration gap is most concerning because the team already knew and still did not coordinate; declaring should take minutes, not a quarter hour.
:::

## Interview Q&A

:::qa
Walk me through your incident response.
---
Say: "I declare early, set severity by user impact, and name an incident commander who coordinates rather than debugs. Operations mitigates first, such as rollback, while comms updates stakeholders on a fixed cadence and a scribe keeps the timeline. Resolution needs the metric healthy for a defined window."
:::

:::qa
How do you set severity?
---
Say: "By measured user impact and scope, not by bug difficulty. In our policy eight percent checkout errors was a SEV2 and forty percent for most users a SEV1. When torn between two levels I declare the higher and downgrade with evidence, since missing responders costs more than extra ones."
:::

:::qa
Why mitigate before finding root cause?
---
Say: "Because users and error budget keep burning while we debug. Rollback, traffic shift, or a feature flag stops harm without needing the full explanation. Once the metric recovers and stays healthy, we diagnose with logs and traces and feed the timeline into a postmortem."
:::

:::qa
What does the incident commander actually do?
---
Say: "The IC owns severity, priorities, role assignment, escalation, and the decision to declare resolved. They do not debug hands-on, because coordination stops when the coordinator is in a terminal. On long incidents the IC hands over explicitly with a summary."
:::

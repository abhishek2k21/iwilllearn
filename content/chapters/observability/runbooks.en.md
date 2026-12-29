---
title: Runbooks
slug: runbooks
section: observability
template: concept
code: java
description: "Runbook structure, RED and USE first checks, rollback decisions, and where automation must stop."
tags: [runbook, incident, rollback, automation]
interview:
  prompt: "At 3 a.m. checkout latency pages you and the runbook just says check the server. In 90 seconds: what should a good runbook contain and what do you check first?"
  junior: "Runbook should have all architecture details so on-call understands system. I will restart service first, it usually fixes latency."
  senior: "Title it by symptom for a tired reader: trigger, impact check, exact first commands with expected results, mitigation with undo, verification metric, escalation by role, owner and last-tested date. Check RED first - rate, error ratio, p99 duration; 36 errors at 1200 requests per second is 3 percent, users hurt - then USE for saturation like queue depth. Automate diagnostics and narrow reversible actions only. Guard: rollback decision criteria written in advance, and fix the runbook after every use."
---

## Why it matters

At 3 a.m., nobody should invent a debugging plan from memory. A runbook turns the page into a checklist: first checks, likely causes, mitigation steps, and when to escalate. Where you'll see this in a real job: every alert you own links a runbook, and writing one is often a new engineer's first production contribution.

## Definition

Start with an analogy: a runbook is a pilot's emergency checklist — a stressed pilot does not improvise from memory, but reads the card step by step. An engineer paged at 3 a.m. is in the same state, so the steps are written and tested in advance.

A **runbook** is a short, tested procedure for one known failure: what triggered it, what to check first, how to mitigate, how to verify recovery, and when to escalate. Example: the "checkout error burn" runbook starts with RED checks, then a rollback decision if errors began right after a deploy.

## How it works

### Structure that works under stress

Write for a tired reader. Title it by symptom, not by component. State the trigger (which alert, which threshold), the user impact to confirm, and the first three checks with exact commands or dashboard links. Then mitigation steps in order, each with its expected result and its undo. End with verification (which metric must recover, for how long), escalation contacts by role, and an owner role plus last-tested date. A runbook that has never been tested is a draft; game days and real incidents are where it earns trust, and every use should end with fixing whatever was wrong in it.

### First checks: RED, then USE

Start with user impact using **RED**: **Rate** (requests per second), **Errors** (error ratio), **Duration** (p99 latency, not the average). If errors are 36 per second on 1,200 requests per second, the error ratio is 3%, and p99 of 850 ms against a 500 ms threshold confirms users feel it. Then find the resource with **USE**: **Utilization**, **Saturation** (queue depth, thread-pool waiters), **Errors** for CPU, memory, disk, and connection pools. Saturation is the usual hidden cause: a pool at full utilization with 240 queued requests explains latency before any error appears. RED says whether to act; USE says where.

### Mitigation and the rollback decision

Mitigate before diagnosing root cause. If the error ratio jumped from 0.2% to 2.4% within minutes of a deploy, rollback is the fastest mitigation and also a test: if errors fall after rollback, the deploy was implicated. Other standard mitigations: shift traffic away from a bad zone, shed non-critical load, raise a limit that is saturating, or fail over. Each step needs a blast-radius note: what it can break, and how to undo it. Verification is part of mitigation, not an afterthought: watch the same RED numbers that triggered the page until they stay healthy for a defined window.

### Automation limits

Automate the mechanical, keep humans on judgement. Safe to automate: collecting diagnostics, restarting a single stuck instance, scaling within preset bounds, opening the incident channel with links. Automate with approval: rollback, traffic shifts, limit changes, anything with wide blast radius; the runbook proposes, a human confirms. Never fully automate: data deletion, irreversible migrations, disabling security controls, or decisions that trade user harm against cost. Automation also needs its own guardrails: dry-run mode, rate limits, an audit log of what it did, and a kill switch. An automation that acts on a false alert faster than a human can stop it converts a false alarm into a real incident.

### Trade-offs

| Row | Manual runbook | Automated with approval | Fully automated |
| --- | --- | --- | --- |
| Speed | Minutes, depends on the human | Seconds after one confirmation | Seconds, no human |
| Best for | Rare, judgement-heavy failures | Rollback, traffic shift, failover | Diagnostics, single-instance restart |
| Risk | Slow, steps skipped when tired | Approver rubber-stamps | False trigger causes real harm |
| Guardrail needed | Checklists, expected results | Blast-radius note, undo step | Rate limit, audit log, kill switch |
| Common pitfall | Stale steps nobody tested | Approval with no context shown | Automating irreversible actions |

Pick the level by blast radius and reversibility: reversible and narrow can be automated, wide or irreversible keeps a human decision.

### Failure modes and mitigations

**Stale runbook.** Commands reference a deleted dashboard or old flag, discovered mid-incident. Mitigation: owner role, last-tested date, game-day drills, and a fix-it step after every use.

**Runbook for the wrong symptom.** The alert fires for a new cause and the steps mislead. Mitigation: start with impact checks that confirm the symptom, and an explicit "if checks do not match, escalate" branch.

**Automation amplifies a false alert.** Auto-rollback triggers on a bad metric and rolls back a healthy deploy repeatedly. Mitigation: approval for wide actions, rate limits, and a kill switch tested in drills.

**Mitigation without verification.** The team rolls back, declares victory, and misses that errors stayed high. Mitigation: define the recovery metric and window in the runbook, and watch it before closing.

**Secret in the runbook.** A pasted token or password lives forever in git history. Mitigation: reference the secret store by name, never the value, and rotate anything that was pasted.

## Example

Guess the outputs first. The first program runs the RED check; the second makes the rollback decision.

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

**Expected output** (hand-traced; the build runs this program)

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

**Expected output** (hand-traced; the build runs this program)

```output
error jump=12.0x
minutes since deploy=8
rollback=true
verify=error ratio back under 0.5% for 10 min
```

Dry run: 36 errors on 1,200 requests per second is a 3.0% error ratio, and p99 850 ms crosses the 500 ms threshold, so users are hurt and the runbook moves to USE saturation checks. Separately, errors jumped 2.4 ÷ 0.2 = 12 times within 8 minutes of a deploy, so the runbook says roll back first, then verify the ratio stays under 0.5% for 10 minutes. Diagnosis of why the deploy broke comes after users recover.

## Common mistakes

- Writing the runbook by component instead of symptom, so the paged human cannot find it.
- Steps with no expected result, so a tired reader cannot tell if a step worked.
- Debugging root cause for an hour while a rollback would have mitigated in minutes.
- Automating irreversible or wide-blast-radius actions with no approval or kill switch.
- No verification step, so recovery is declared while errors are still high.
- Pasting secrets into the runbook instead of referencing the secret store.

## Summary

- **Symptom-first structure.** Trigger, impact check, first checks, mitigation with undo, verification, escalation, owner, last-tested date.
- **RED then USE.** Rate, errors, duration confirm user impact; utilization, saturation, errors find the resource.
- **Mitigate before diagnosing.** A 12× error jump 8 minutes after a deploy means rollback first, verify under 0.5% for 10 minutes.
- **Automation stops at judgement.** Diagnostics and narrow restarts can be automatic; rollback needs approval; irreversible actions stay manual.
- **Runbooks are tested or they are drafts.** Game days and post-incident fixes keep them true.

Next, the incident response chapter covers declaring and commanding the incident itself.

## Practice

1. A service shows 900 requests per second, 9 errors per second, and p99 of 420 ms. Thresholds are 1% errors and 500 ms p99. Are users hurt by these checks, and what do you check next?

:::answer
Error ratio is 9 ÷ 900 = 1.0%, exactly at the threshold, and p99 420 ms is under 500 ms. Users are borderline, not clearly hurt; watch the trend, check USE saturation for a growing queue, and look at whether a deploy just landed before mitigating.
:::

2. Errors were 0.4% before a deploy and 1.2% twenty minutes after. Using a rollback rule of jump at least 5× within 30 minutes, do you roll back, and what else do you check?

:::answer
The jump is 1.2 ÷ 0.4 = 3×, below the 5× rule, so the rule does not trigger rollback yet. Check whether the rise is still climbing, whether it matches the deploy's changes, and USE saturation; if burn rate pages or the ratio keeps rising, mitigate anyway and escalate.
:::

## Interview Q&A

:::qa
What makes a good runbook?
---
Say: "It is titled by symptom and written for a tired reader: trigger, impact check, first checks with exact commands, mitigation steps with expected results and undo, verification metric, and escalation by role. It has an owner and a last-tested date, and it gets fixed after every use."
:::

:::qa
How do you use RED and USE in a runbook?
---
Say: "RED confirms user impact: rate, error ratio, and p99 duration. Thirty-six errors on twelve hundred requests a second is three percent, so users are hurt. Then USE finds the resource: utilization, saturation like queue depth, and errors, with saturation usually explaining latency first."
:::

:::qa
Where does runbook automation stop?
---
Say: "I automate diagnostics and narrow, reversible actions like restarting one instance. Wide actions such as rollback or traffic shift need human approval with the blast radius shown. Irreversible actions stay manual, and all automation gets rate limits, an audit log, and a kill switch."
:::

:::qa
When do you roll back instead of debugging?
---
Say: "When errors jump sharply right after a deploy, such as twelve times within eight minutes, rollback is the fastest mitigation and also a test of the cause. I verify the error ratio recovers and stays healthy, then debug the deploy with users already safe."
:::

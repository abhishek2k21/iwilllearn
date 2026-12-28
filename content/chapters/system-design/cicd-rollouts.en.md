---
title: "CI/CD rollouts and production security"
slug: cicd-rollouts
section: system-design
description: "Canary analysis with rollback triggers, blue-green versus rolling versus feature flags, and expand-and-contract database migrations on a 20-pod, 10,000 RPS fleet."
tags: ["cicd", "canary", "rollout", "feature-flags"]
code: java
interview:
  prompt: "You must ship a risky checkout change to 20 pods serving 10,000 requests per second, with a schema change. In 90 seconds: how do you roll out, decide rollback, and migrate safely?"
  junior: "I will deploy to all pods during low traffic and watch the dashboards. If errors rise we can roll back the release, and the database migration can run with the deploy."
  senior: "Canary 5% first: that exposes 500 of 10,000 RPS while 9,500 stay on the old version, using 2 canary pods so there is headroom. Compare against the baseline over a minimum window and sample, for example 180 seconds at 500 RPS gives 90,000 requests, and auto-roll-back if canary errors exceed 0.5% while baseline is near 0.1% or p99 regresses. Use expand-and-contract migrations so old and new code share the schema, and a feature flag to kill the feature without redeploying."
---

## Why it matters

A restaurant that changes its whole menu for every customer on one night learns about a bad dish from a full house of complaints. A careful one serves the new dish to a few tables first, watches reactions, and can pull it in minutes.

Deploying is the same. A bug released to 100% of traffic at once is an outage; the same bug at 5% with automatic rollback is a bad quarter-hour for a few users. The interviewer wants how you limit blast radius, what triggers rollback, and how old and new versions share one database. Where you'll see this in a real job: every production deploy, migration, and feature launch.

## Definition

CI (continuous integration) builds and tests every change automatically. CD means continuous delivery or deployment: releasing that build to production in controlled steps, with health gates that can stop or reverse it.

A rollout is that controlled release. Rolling replaces instances in small batches. Blue-green runs a full old fleet (blue) and a full new fleet (green) and flips traffic between them. Canary sends a small share of real traffic, say 5%, to the new version first and promotes it only if metrics stay healthy. A feature flag is different: a runtime switch inside already-deployed code that turns a feature on or off per user, without a new deploy.

### Requirements first

Functional: deploy with no planned downtime; expose gradually; roll back quickly; run old and new versions against the same database; turn a risky feature off without redeploying. Non-functional, for this chapter: 20 pods serving 10,000 requests per second (RPS), so 500 RPS per pod; first exposure at most 5%; rollback decision automated; capacity must not drop below what traffic needs during rollout.

### Estimation, with the math shown

Blast radius: 5% of 10,000 RPS is 500 RPS exposed; 9,500 RPS stays on the old version. Big-bang exposes all 10,000. That multiplication is the core canary argument. Capacity: 500 RPS is exactly one pod's worth, leaving no headroom, so run 2 canary pods at about 250 RPS each. Traffic percentage and pod count are different knobs; check both.

Analysis samples: 180 seconds at 500 RPS collects 90,000 canary requests. At a healthy 0.1% error rate that is about 90 errors; at a 0.5% threshold, 450. Percentages without sample counts are noise, so the gate demands a minimum request count before judging.

Low traffic breaks this: on a 10 RPS service, 5% is 0.5 RPS, so 180 seconds yields 90 requests, where one error reads as about 1.1%. Collecting 10,000 samples takes 20,000 seconds, about 5.6 hours. Use longer windows, a bigger first step, synthetic checks, or shadow traffic instead of pretending 5% is meaningful.

Rollout time: 5% for 3 minutes, 25% for 5 minutes, then 100%, plus startup and readiness, is roughly 10 minutes. Blue-green pays differently: 20 blue plus 20 green is 40 pods, double compute during verification. Backfill: 20 million rows at 20,000 rows per second (batches of 2,000, ten per second, throttled) takes 1,000 seconds, about 17 minutes. Migrations have duration; plan around it.

### Canary analysis and rollback triggers

Compare the canary against the baseline (the old version on the other 95%), not only a fixed number. If a downstream dependency fails, both versions error together and rolling back fixes nothing. Triggers: error-rate difference (canary above 0.5% while baseline is near 0.1%), p99 latency ratio (canary p99 over about 20% above baseline), saturation such as CPU or connection-pool exhaustion, and one business metric, like checkout success.

Three guardrails: a minimum sample count before deciding; a minimum observation window, because rare code paths and slow leaks need time and a 10-second pause proves almost nothing; and a pre-decided split of automatic rollback, pause-and-page, and promote. A gate that only alerts at 3 a.m. is a slower big-bang deploy.

Rollback must be rehearsed: shift weight back, keep old pods until the canary is proven, drain connections instead of cutting them. If the new version wrote data the old cannot read, traffic rollback alone is not a real rollback; expand-and-contract prevents that.

### Blue-green versus rolling versus feature flags

| Row | Rolling | Blue-green | Canary | Feature flag |
| --- | --- | --- | --- | --- |
| What changes | Pods replaced in batches; versions mix | Whole fleet duplicated; traffic flips | Traffic share grows in gated steps | Switch inside deployed code, per user |
| Blast radius | Grows batch by batch; bug can reach 100% | 100% at flip, but flip back is one change | Smallest first step: 5% = 500 of 10,000 RPS | Flagged users only, but code is on 100% of pods |
| Extra cost | Little; surge pods only | Double fleet: 40 pods here | 2 canary pods, plus pipeline complexity | Flag service, targeting, cleanup |
| Rollback | Another rolling update, minutes | Flip back in seconds, if data stayed compatible | Weight to 0%, seconds to minutes | Flag off in seconds, no deploy |
| Main pitfall | Long version skew; no metric gate alone | Flip is still 100% exposure; schema can block flip-back | Needs traffic and good metrics; slow | Flag debt; combinations multiply |

Which one should you pick? Rolling as the base, canary steps with automated analysis for important services, blue-green when instant flip-back is worth double compute, and flags to release features separately from deploys. They compose; they are not rivals.

Deploy is not release. With a flag, code deploys to every pod Monday and releases to 5% of users Wednesday, then switches off in seconds with no redeploy. But a flag does not protect against a bad binary, a bad migration, or a crash before the flag check. Flags control features; rollouts control versions.

Flag debt is the price. Every flag is a branch to test, and 10 independent flags have up to 2^10 = 1,024 combinations, most untested. Stale flags confuse readers, and a flag that fails open can release to everyone. Give each flag an owner and expiry date, remove it when the feature is fully on or abandoned, and keep the off path tested: it is your rollback.

### Database migrations: expand and contract

Old and new code share one database during rollout, so schema changes must be backward-compatible. Expand: add the new column or table, nullable, removing nothing. Migrate: new code dual-writes old and new, backfill old rows in throttled batches, verify counts. Switch reads once complete. Contract: after 100% rollout and the rollback window, in a later release, drop the old column.

A rename is add, copy, drop across releases, never one `RENAME COLUMN` beside a deploy: old pods use the old name and rollback would crash them. Likewise `NOT NULL` and big indexes can lock or scan large tables; use online options where they exist (for example concurrent index builds in PostgreSQL) and test on production-sized data.

### Failure modes and mitigations

A bad canary metrics miss: rare-path bugs and slow leaks survive 3 minutes, so gate later steps too and keep the previous version after 100%. False-positive rollback: baseline comparison and minimum samples reduce it, and an aborted deploy beats an outage. Capacity dip: surge capacity and readiness probes, so traffic reaches only warmed-up pods. Migration locks: additive changes, small backfill batches, watch replication lag. Flag service outage: safe local default, last known value or off for risky features, never on-for-everyone. Secrets: inject at runtime from a secret manager; an image is copied everywhere and a secret in git history stays leaked.

## Example

Walk a release on the 20-pod, 10,000 RPS fleet. The pipeline builds and tests the image, deploys 2 canary pods, waits for readiness, and shifts 5% of traffic (500 RPS) to them. For 180 seconds the gate compares canary and baseline errors and p99. Healthy: 25% for 5 minutes, gate again, then 100%, then remove old pods. Unhealthy: weight back to 0%, canary drained and kept for debugging, old version untouched at 9,500 RPS throughout.

The first program is that gate: a bad canary, a healthy canary, and a low-traffic window. Error rates use basis points (1 basis point = 0.01%) in integer math, so output never depends on locale. Guess each decision first.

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

The second program is a feature flag: code already deployed everywhere, released to a percentage of users by stable bucket, then killed without a deploy. Guess how many of users 1 to 20 see it at 25%.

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

The bad canary ran 60 seconds at 500 RPS: 30,000 requests, 960 errors, so 960 × 10,000 / 30,000 = 320 basis points (3.20%), above the 50 basis point (0.50%) threshold. It rolls back on errors before latency is even checked; p99 210 ms against baseline 110 ms would also fail. The healthy canary ran 180 seconds: 90,000 requests, 135 errors, 15 basis points (0.15%), and p99 115 ms within 1.2 × 110 = 132 ms, so it promotes. Low traffic has 90 requests and 1 error, about 1.1%, but below the 10,000-sample minimum, so the gate waits instead of rolling back on noise.

In the flag program, user id × 37 mod 100 gives a stable bucket. Users 3, 6, 11, 14, and 19 land below 25, so 5 of 20 see the feature while code sits on every pod. The kill switch overrides every bucket: 0 of 20, no deploy, no restart. That speed is the flag's value; deleting the flag later is its cost.

## Common mistakes

- Big-bang deploys, or a canary with no automated gate, so a bug reaches 100% before a human reads the alert.
- Judging percentages from a handful of requests, or absolute errors while a downstream outage fails both versions.
- Destructive migrations (`DROP COLUMN`, `RENAME COLUMN`) with the code, so rollback crashes the old version.
- Treating a flag as a deployment strategy; binary and migration still reach every pod at deploy time.
- Leaving flags forever, until nobody knows which combinations are tested or what the off path does.
- Removing old pods before new ones pass readiness, shrinking capacity when traffic needs it.

## Summary

- **Blast radius first.** A 5% canary on 10,000 RPS exposes 500 RPS and leaves 9,500 on the old version; big-bang exposes all 10,000.
- **Gates need samples.** 180 seconds at 500 RPS is 90,000 requests, enough for a 0.5% error threshold; 90 requests is not, so the gate waits.
- **Compare to baseline.** Error and p99 triggers are differences against the old version, so a downstream outage causes no useless rollback.
- **Deploy is not release.** Rolling, blue-green, and canary control versions; flags control features in deployed code, and 10 stale flags mean up to 1,024 combinations.
- **Expand and contract.** Additive schema, dual-write and backfill (20 million rows at 20,000 per second, about 17 minutes), drop the old column in a later release.

Next, the news-feed chapter changes the question from releasing safely to fanning one post out to millions of followers.

## Practice

1. A service serves 4,000 RPS. A canary exposes 2% for 5 minutes. How many RPS and total requests does it see?

:::answer
2% of 4,000 is 80 RPS. Over 300 seconds, 80 × 300 = 24,000 requests, above a 10,000-sample minimum, so an error gate can judge it.
:::

2. A canary window has 40,000 requests, 160 errors, p99 equal to baseline. With rollback above 0.50% errors, what happens?

:::answer
160 / 40,000 = 0.40%, or 40 basis points, below the 50 threshold. Samples suffice and p99 is fine, so it promotes, though a stricter delta gate might pause.
:::

3. Rename `total_inr` to `total_paise` while old and new pods share the database. Give the steps in order.

:::answer
Add nullable `total_paise`. Deploy code dual-writing both, reading old or new with fallback. Backfill in throttled batches and verify. Switch reads to `total_paise`. After 100% rollout and the rollback window, drop `total_inr` in a later release.
:::

4. A team has 12 stale independent flags. How many combinations exist, and what two habits prevent this?

:::answer
2^12 = 4,096 combinations, almost none tested. Every flag gets an owner and expiry at creation, and removing it is part of finishing the feature, shipped or abandoned.
:::

## Interview Q&A

:::qa
Canary, blue-green, or rolling: which do you choose?
---
Say: "Rolling is the base, replacing pods in batches with surge capacity. Important services add canary steps, 5% then 25% then 100%, gated by automated analysis. Blue-green earns its double fleet only when flip-back in seconds beats compute cost."
:::

:::qa
What exactly triggers an automated rollback?
---
Say: "Canary versus baseline: errors above a threshold like 0.5% while baseline is near 0.1%, p99 over about 20% worse, or a business metric dropping. A minimum sample count comes first, so 90 requests cannot roll back on noise."
:::

:::qa
How is a feature flag different from a canary deploy?
---
Say: "A canary controls which code version gets traffic. A flag controls a feature inside code already deployed everywhere, per user, and switches off in seconds without a deploy. Deploy is not release, and a flag does not stop a bad binary or migration."
:::

:::qa
How do you migrate a database during a rollout?
---
Say: "Expand and contract: add the new column nullable, dual-write, backfill in throttled batches, switch reads, drop the old column in a later release after the rollback window. A one-step rename breaks old pods and makes rollback crash."
:::

:::qa
Why does canary analysis fail on low-traffic services?
---
Say: "Five percent of 10 RPS is 0.5 RPS, so three minutes gives about 90 requests and one error looks like 1.1%. Ten thousand samples would take about 5.6 hours. I use a bigger first step, synthetic checks, or shadow traffic."
:::

:::qa
What is flag debt and how do you control it?
---
Say: "Every flag is an untested branch; 10 flags mean up to 1,024 combinations. Each flag gets an owner and expiry date, the off path stays tested because it is the rollback, and deleting the flag finishes the feature."
:::

## Problems

Official references:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
3. [PostgreSQL ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)
4. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
6. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)

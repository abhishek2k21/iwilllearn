---
title: Interview framework
slug: interview-framework
section: system-design
description: "A 45-minute design answer in order: clarify, estimate, draw, deep dive, trade-offs, with time boxes and what interviewers score."
tags: [interview, estimates, trade-off]
template: concept
code: java
interview:
  prompt: "You get 45 minutes to design a system you have never seen. In 90 seconds: how do you structure the answer so the interviewer sees senior-level thinking?"
  junior: "I will start drawing boxes for the client, load balancer, services, cache, and database, then add Kafka and sharding for scale. That covers the main components quickly."
  senior: "I time-box it: 5 minutes clarifying scope and non-goals, 5 estimating QPS, storage, and read-write ratio with units, 10 on API, data model, and the box diagram, 15 deep-diving the one hard part, then 5 on bottlenecks and trade-offs, keeping a 5-minute buffer. Estimates drive choices instead of decoration, and I name what breaks first and what I gave up. If a hint changes scale, I revisit the estimate rather than defending the first diagram."
---

## Why it matters

A good doctor asks about symptoms and checks vitals before naming a medicine. A system design interview works the same way: problem first, measurements second, treatment last.

Without an order, candidates name products for ten minutes and never state the problem, so the interviewer cannot score any decision. With an order, even a simple design shows clear thinking, and a hint from the interviewer lands in a known step instead of derailing you. Where you'll see this in a real job: design reviews and RFCs follow the same shape — problem, numbers, proposal, risks.

## Definition

An interview framework is a fixed order for presenting a design: clarify requirements, estimate scale with units, draw a high-level picture with its API and data model, go deep on one part, then close with bottlenecks and trade-offs.

Tiny example: asked for a URL shortener, you first ask who creates links and who clicks them, then estimate clicks per second, then draw client, service, and store, then deep-dive on generating unique codes, and finally name what breaks first as traffic grows. Naming a database product is the last step, not the first.

## How it works

### The five steps, time-boxed

Many design rounds run about 45 minutes, though 35 and 60 also happen; scale the boxes, keep the order. This chapter uses 45.

| Step | Minutes | Output you must leave behind | What goes wrong if skipped |
| --- | --- | --- | --- |
| 1. Clarify requirements | 5 | Functional scope, non-functional targets, explicit out-of-scope list | You design the wrong system, neatly |
| 2. Estimate scale | 5 | QPS, storage, read/write ratio, each with units | Every later choice is a guess |
| 3. High-level design | 10 | API, data model, one box-and-arrow picture | Boxes with no contract between them |
| 4. Deep dive | 15 | One hard part solved in detail | Breadth everywhere, depth nowhere |
| 5. Bottlenecks and trade-offs | 5 | What breaks first, what you gave up, next step | The design looks free of cost, which is never true |
| Buffer and questions | 5 | Room for hints and follow-ups | One surprise question eats the close |

The boxes add to 45 minutes: 5 + 5 + 10 + 15 + 5 + 5. The deep dive gets the largest box because depth is where levels are separated. The buffer is real: interviewers interrupt, and a plan with no slack collapses at the first hint.

Clarifying means splitting requirements in two. Functional requirements say what the system does: create a short link, redirect a click. Non-functional requirements say how well: redirect latency target, availability target, how long links live, whether a deleted link must stop working at once. Then say the out-of-scope list out loud — analytics, custom aliases, abuse detection — so silence is not read as forgetting.

### What interviewers score

Rubrics differ by company and level, so treat this as the common signals, not one company's form.

| Signal | What they watch for | Weak sign |
| --- | --- | --- |
| Problem framing | Questions before boxes; scope stated and defended | Drawing immediately; scope grows silently |
| Quantitative reasoning | Numbers with units, assumptions said out loud | "Millions of users" with no arithmetic |
| Architecture | API and data model match the requirements | Product names with no contract |
| Depth | One part taken to failure cases and fixes | Every part described at slogan level |
| Trade-offs | Each choice names its cost and when it flips | One option presented as simply best |
| Communication | Thinking out loud; hints absorbed visibly | Long silence; arguing with a hint |

Notice that no row says "named the most products". A tool earns its place only when a step above created the job it does.

### Trade-offs you will be pushed on

| Choice | You gain | You pay | Pick it when |
| --- | --- | --- | --- |
| Cache the hot read | Lower latency and database load | Stale value until expiry or delete | Reads dominate and brief staleness is acceptable |
| Queue the write | Spikes absorbed; fast reply | Result is not visible immediately | Work can finish seconds later |
| Add replicas | Read scale and survival of one node loss | Replication lag; more to operate | Reads dominate and lag is tolerable |
| Shard the data | Writes and storage scale past one machine | Cross-shard queries get hard | One machine truly cannot hold the load |

Say the cost in the same breath as the gain. "I cache redirects; a deleted link may keep working until the entry expires, which is acceptable here but would not be for seat inventory" is a complete answer. "I add a cache" is half of one.

### Failure modes and their mitigations

- **Jumping to technology.** You open with product names, so requirements never appear. Mitigation: force step 1 first; write the scope where both of you can see it.
- **Silent designing.** You think for five minutes and the interviewer scores a blank. Mitigation: narrate the current step and the next decision, even while unsure.
- **Over-scoping.** You design analytics, billing, and abuse systems nobody asked for, and run out of time. Mitigation: the out-of-scope list in step 1, revisited when you drift.
- **Numbers without units.** "Traffic is 200" sizes nothing. Mitigation: every number carries per-second, per-day, or bytes, plus its assumption.
- **The endless deep dive.** One part eats 25 minutes and the close never happens. Mitigation: watch the box; park extra detail with "I can return to this if time allows".
- **Ignoring a hint.** The interviewer points at a crack and you defend instead of exploring. Mitigation: treat a hint as free information about the rubric; follow it visibly.

## Example

Prompt: "Design a URL shortener." Here is the framework filled in, with lesson assumptions stated so you can recompute them.

**Clarify (5 min).** Functional: create a short code for a long URL; redirect a click to the long URL. Non-functional: redirects should feel instant, links live for years, a deleted link stopping a little late is acceptable. Out of scope: click analytics, custom aliases, accounts.

**Estimate (5 min).** Assume 10 million redirects per day and 100,000 new links per day, a 100-to-1 read/write ratio. Redirects average 10,000,000 / 86,400 ≈ 116 per second; at a peak factor of 3, about 350 per second. Writes average 100,000 / 86,400 ≈ 1.2 per second. At about 500 bytes per stored link, storage grows 100,000 × 500 = 50 MB per day, about 18 GB in a year (50 × 365 = 18,250 MB). Conclusion said out loud: reads dominate, storage is small, so the hard part is fast, correct redirects — not capacity.

**High-level design (10 min).** API: `POST /links` with a long URL returns a code; `GET /{code}` returns a redirect. Data model: one row per link — code, long URL, created-at, expiry. Picture:

:::diagram
title: URL shortener, high level
caption: A creator posts a long URL and gets a code back. A clicker asks for the code, the service reads one row, and replies with a redirect to the long URL.
lane: creator and clicker | link service | link store
:::

**Deep dive (15 min).** Pick code generation, the part with a correctness trap: two creators must never receive the same code. Options: a counter encoded in base62 (simple, sequential, guessable), random codes with a uniqueness check and retry (unguessable, needs the check), or hashing the URL (same URL, same code — a feature or a bug depending on requirements). State the pick and its cost; then handle the hot redirect path, where a cache in front of the store absorbs repeat clicks.

**Bottlenecks and trade-offs (5 min).** First bottleneck: the store's read load if clicks grow 100-fold, answered by the cache and read replicas. Trade-off named: cached redirects can serve a deleted link until expiry. Next step if given more time: abuse and rate limiting on creation.

Two small programs make the plan checkable. The first prints the time boxes as a timeline. Guess the total before reading the output.

```java InterviewPlanDemo.java run
// Time boxes for a 45-minute design round, printed as a timeline.
public class InterviewPlanDemo {
    public static void main(String[] args) {
        String[] steps = {"clarify", "estimate", "high-level design",
                "deep dive", "trade-offs", "buffer"};
        int[] minutes = {5, 5, 10, 15, 5, 5};
        int clock = 0;
        for (int i = 0; i < steps.length; i++) {
            System.out.println(clock + "-" + (clock + minutes[i]) + " " + steps[i]);
            clock += minutes[i];
        }
        System.out.println("total: " + clock + " minutes");
    }
}
```

**Expected output**

```output
0-5 clarify
5-10 estimate
10-20 high-level design
20-35 deep dive
35-40 trade-offs
40-45 buffer
total: 45 minutes
```

The second program scores a mock answer against an illustrative rubric. The weights are this lesson's, not any company's; the point is that every signal carries weight, so skipping a step costs visible points. Scores are out of 5 per signal.

```java RubricDemo.java run
// Illustrative rubric: skipping a step costs visible points.
public class RubricDemo {
    public static void main(String[] args) {
        String[] signals = {"framing", "numbers", "architecture",
                "depth", "trade-offs", "communication"};
        int[] weights = {20, 15, 25, 20, 10, 10}; // sum to 100
        int[] scores = {4, 3, 4, 3, 2, 5};        // each out of 5
        int total = 0;
        for (int i = 0; i < signals.length; i++) {
            int points = weights[i] * scores[i] / 5;
            total += points;
            System.out.println(signals[i] + ": " + points + "/" + weights[i]);
        }
        System.out.println("total: " + total + "/100");
    }
}
```

**Expected output**

```output
framing: 16/20
numbers: 9/15
architecture: 20/25
depth: 12/20
trade-offs: 4/10
communication: 10/10
total: 71/100
```

Hand-trace: the clock starts at 0 and each step adds its box, so boundaries land at 5, 10, 20, 35, 40, 45 — the deep dive runs 20–35, the single largest box. In the rubric, framing earns 20 × 4 / 5 = 16 and trade-offs only 10 × 2 / 5 = 4; the six parts sum to 16 + 9 + 20 + 12 + 4 + 10 = 71. This candidate designed well but rarely named costs, and the score shows exactly where.

Try it yourself: the round is 60 minutes instead of 45. Which boxes grow, and which stay?

:::answer
Keep clarify and estimate near 5 minutes each; they are bounded by the questions, not the clock. Give the extra 15 mostly to depth and breadth: high-level design 10 → 15, deep dive 15 → 25, and keep trade-offs 5 and buffer 5. That is 5 + 5 + 15 + 25 + 5 + 5 = 60. Scaling every box by a third also works arithmetically, but long clarifying usually means drifting scope, not better scope.
:::

## Common mistakes

- Opening with product names before requirements exist.
- Giving numbers without units or assumptions, so nobody can check them.
- Drawing boxes with no API and no data model between them.
- Going deep on everything a little, and on nothing fully.
- Presenting each choice as free, with no cost and no condition that would flip it.
- Spending the buffer early, then having no time to close when a follow-up arrives.

## Summary

- **Order beats inventory.** Clarify, estimate, draw, deep-dive, trade-offs: the sequence is what gets scored, not the count of product names.
- **Time-box the answer.** In 45 minutes: 5 clarify, 5 estimate, 10 high-level, 15 deep dive, 5 trade-offs, 5 buffer.
- **Numbers carry units and assumptions.** 10 million redirects a day is about 116 per second, about 350 at a peak factor of 3.
- **One deep dive, finished.** Pick the part with a correctness trap or the hot path, and take it to failure cases.
- **Every gain names its cost.** Cache, queue, replicas, and shards each buy something and charge something; say both.

Next, the ride-hailing case runs this same framework on a harder prompt.

## Practice

1. In a 45-minute round you spent 18 minutes on clarifying and estimation together. The deep dive needs 15, trade-offs 5, and buffer 5. How much is left for the high-level design, and what do you do about it?

:::answer
45 − 18 − 15 − 5 − 5 = 2 minutes, which is not enough to draw the picture with its API and data model. You recover by shrinking, not by rushing silently: state the API and data model in one breath each, draw only the boxes on the main path, and say out loud that you are protecting the deep dive and the close. The lesson is upstream — clarifying plus estimation has a 10-minute box, and the overrun is visible by minute 10, not minute 18.
:::

2. New prompt: "Design a file-upload service." Write your first three clarifying questions, one non-functional target you would propose, and two items for the out-of-scope list.

:::answer
One good set: How large can a file be, and which types are allowed? Who downloads, the uploader only or anyone with a link? Must an upload survive a dropped connection and resume? A proposed non-functional target: a 100 MB file on a typical connection finishes without restarting, and a completed upload is never lost. Out of scope for this round: virus scanning and thumbnail generation — named out loud, with a note that both would return as background jobs after upload.
:::

## Interview Q&A

:::qa
How do you structure a system design answer?
---
Say: "I clarify requirements first, functional and non-functional, with an explicit out-of-scope list. Then I estimate scale with units, draw the high-level design with its API and data model, and deep-dive on one hard part. I close with bottlenecks and trade-offs, keeping a few minutes of buffer for follow-ups."
:::

:::qa
What do interviewers actually score?
---
Say: "Common signals are problem framing, quantitative reasoning, architecture that matches the requirements, depth on one part, trade-offs with costs named, and clear communication. Rubrics vary by company and level, so I treat those as signals, not a fixed form. Naming products earns nothing until a requirement creates the job."
:::

:::qa
The interviewer hints your design has a flaw. What do you do?
---
Say: "I treat the hint as information about what is being scored, not as an attack to defend against. I restate the flaw in my own words, explore its size with numbers, and adjust the design visibly. Recovering well usually scores better than never being pushed."
:::

:::qa
How do you stop one deep dive from eating the whole round?
---
Say: "I time-box before I start: in 45 minutes the deep dive gets about 15, and I watch the clock at step boundaries. Extra detail gets parked out loud — I can return to it if time allows. Protecting the trade-off close matters more than one more detail."
:::

:::qa
When do product names enter your answer?
---
Say: "At the end of a step, once the job is defined: the estimate says reads dominate, so a cache fits, and I name its cost in the same breath. A name before requirements hides whether I understood the problem. The tool serves the design, not the reverse."
:::

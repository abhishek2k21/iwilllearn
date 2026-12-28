---
title: "Back-of-the-envelope estimation"
slug: estimation
section: system-design
description: "Estimate QPS, storage, bandwidth, and machines from stated assumptions, with powers of two and ten and a worked example."
tags: ["estimation","assumption","storage"]
code: java
interview:
  prompt: "Estimate capacity for a photo app with 10 million daily users uploading 2 photos a day. In 90 seconds, give QPS, storage per year, and machines, stating every assumption."
  junior: "10 million users means a lot of traffic, so we will need many servers and a big database. We can add more servers later when load increases and use cloud auto-scaling."
  senior: "I state assumptions first: 10M daily users, 2 uploads each, 2 MB per photo. That is 20M uploads a day, about 230 per second average and maybe 700 at peak, and 40 TB a day before replication, roughly 15 PB a year, so object storage with 3 copies, not the database. If an assumption is challenged, I redo the multiplication instead of defending the answer."
---

## Why it matters

Planning food for a wedding starts with guests, not with pots: guests × plates each × food per plate tells you what to buy. System sizing is the same multiplication — users × actions × bytes — and it decides disk, bandwidth, and machine count before you build.

Without numbers, "add more servers" is a guess, and one wrong power of ten means buying ten times too much or falling over at launch. The interviewer checks that your arithmetic can be followed and challenged, not your memory of some company's traffic. Where you'll see this in a real job: capacity reviews and cloud budgets.

## Definition

Back-of-the-envelope estimation means deriving scale from stated assumptions with rough, checkable arithmetic: daily active users, actions per user, bytes per item, copies kept, and days retained.

Tiny example: 10 million daily users doing 20 reads each is 200 million reads a day; dividing by 86,400 seconds gives about 2,300 reads per second on average. Peak, storage, bandwidth, and machines are each one more multiplication or division from stated assumptions. Change an assumption and the answer changes — that is the method working.

### Powers of two and ten

Round numbers keep the arithmetic auditable. Memorise these approximations; they are labelled approximate because 1,024 is not exactly 1,000.

| Power | Exact | Say |
| --- | --- | --- |
| 2^10 | 1,024 | about 1 thousand (1 KB ≈ 10^3 bytes) |
| 2^20 | 1,048,576 | about 1 million (1 MB ≈ 10^6 bytes) |
| 2^30 | 1,073,741,824 | about 1 billion (1 GB ≈ 10^9 bytes) |
| 2^40 | about 1.1 × 10^12 | about 1 trillion (1 TB ≈ 10^12 bytes) |

Time rounds the same way: a day is 86,400 seconds, about 10^5; a year is about 31.5 million seconds. Disks are sold in decimal units while systems often report binary GiB, a gap near 7% at hundreds of GB. Decimal approximations are fine if you label them.

### The five formulas

| Quantity | Formula | Watch out |
| --- | --- | --- |
| Daily actives (DAU) | registered users × active fraction | Registered is not active; the fraction is an assumption |
| Average QPS | requests per day / 86,400 | An average hides the peak |
| Peak QPS | average QPS × peak factor | The factor (often 2–3 in examples) is assumed, not a law |
| Storage | writes/day × bytes/item × retention days × copies × (1 + index overhead) | Forgetting copies, retention, or indexes undercounts badly |
| Bandwidth | QPS × bytes per response | Bits vs bytes: network links are quoted in bits, so multiply by 8 |
| Machines | peak QPS / QPS per machine, rounded up, then divided by target utilisation | Per-machine QPS must come from a load test or a stated assumption |

Estimate reads and writes separately: they differ in size and are served by different parts. The ratio is a design input — 100-to-1 reads argue for caching; 1-to-1 argues for write capacity.

### Trade-offs in estimating

| Choice | You gain | You pay |
| --- | --- | --- |
| Rough powers of ten | Speed; anyone can check you live | Error of tens of percent, acceptable for sizing, not for billing |
| Sizing for peak | Survives the busiest hour | Idle machines the rest of the day, unless you autoscale |
| More copies (replication) | Survives node loss; more read capacity | Storage and bandwidth multiply by the copy count |
| Headroom (target 70% utilisation) | Room for spikes and a dead machine | About 43% more machines than the bare minimum (1 / 0.7 ≈ 1.43) |
| Long retention | History, audits, reprocessing | Storage grows linearly with days kept |

### Failure modes and their mitigations

- **Sizing for the average.** The system dies at peak hour, every day. Mitigation: state a peak factor and size for peak; keep the average for cost estimates.
- **Counting registered users as daily users.** Capacity is overbuilt by the inactive fraction. Mitigation: apply an active fraction first, and say it.
- **Bits and bytes mixed.** Bandwidth is wrong by exactly 8 times. Mitigation: compute bytes per second, then multiply by 8 only when quoting link speed in bits.
- **Copies and indexes forgotten.** Storage comes in two or three times too small. Mitigation: the storage formula carries copies and an overhead factor as explicit terms.
- **Retention forgotten.** One day of data is sized; five years arrive. Mitigation: retention days is a term in the formula, never an afterthought.
- **Invented per-machine capacity, rounded at every step.** The count rests on an unmeasured number and compounding error. Mitigation: label the assumption, name the load test that replaces it, and round only at the end.

## Example

One coherent system, estimated end to end. Assumptions, all stated so you can challenge them: 50 million registered users, 20% active daily, each active user reads 20 times and writes 2 times a day, each write stores about 1 KB of metadata, data is kept 5 years with 3 copies and 30% index overhead, each read response is about 10 KB, peak is 3 times average, and one app server handles 500 QPS.

Step by step: DAU is 50 million × 20% = 10 million. Reads are 200 million a day, averaging 200,000,000 / 86,400 ≈ 2,315 per second, peaking near 6,944. Writes are 20 million a day, averaging about 231, peaking near 694 — a 10-to-1 ratio. Storage grows 20 GB a day raw; over 5 years, × 3 copies × 1.3 for indexes, that is about 142 TB. Read bandwidth averages about 23 MB/s (185 Mbit/s), peaking near 69 MB/s (556 Mbit/s). Peak total is about 7,639 QPS: 16 machines bare at 500 QPS each, 22 at a 70% target.

:::diagram
title: From users to machines
caption: Registered users become daily actives, actives become requests per second, and peak requests divided by per-machine capacity become a machine count.
lane: 50M registered | 10M daily actives | about 7,600 peak QPS | 22 machines at 70%
:::

Guess the machine count before reading the second program's output.

```java PowersDemo.java run
// Powers of two and time constants, rounded for estimation.
public class PowersDemo {
    public static void main(String[] args) {
        System.out.println("2^10 = " + (1 << 10) + " ~ 1 thousand");
        System.out.println("2^20 = " + (1 << 20) + " ~ 1 million");
        System.out.println("2^30 = " + (1 << 30) + " ~ 1 billion");
        System.out.println("seconds/day = " + 24 * 3600);
        System.out.println("seconds/30-day month = " + 30L * 24 * 3600);
        System.out.println("seconds/year = " + 365L * 24 * 3600);
    }
}
```

**Expected output**

```output
2^10 = 1024 ~ 1 thousand
2^20 = 1048576 ~ 1 million
2^30 = 1073741824 ~ 1 billion
seconds/day = 86400
seconds/30-day month = 2592000
seconds/year = 31536000
```

```java EstimationDemo.java run
// One system estimated end to end from stated assumptions.
public class EstimationDemo {
    public static void main(String[] args) {
        long dau = 50_000_000L * 20 / 100;          // 20% active
        long readsPerDay = dau * 20;
        long writesPerDay = dau * 2;
        double readAvg = readsPerDay / 86400.0;
        double writeAvg = writesPerDay / 86400.0;
        double peakFactor = 3.0;
        double storageTb = writesPerDay * 1000.0   // 1 KB per write
                * 365 * 5 * 3 * 1.3 / 1e12;        // 5y, 3 copies, +30% index
        double readMbPerSec = readAvg * 10_000 / 1e6; // 10 KB response
        double peakQps = (readAvg + writeAvg) * peakFactor;
        long bare = (long) Math.ceil(peakQps / 500);
        long withHeadroom = (long) Math.ceil(peakQps / (500 * 0.7));
        System.out.println("DAU: " + dau);
        System.out.printf("reads/day %d, avg %.0f QPS, peak %.0f QPS%n",
                readsPerDay, readAvg, readAvg * peakFactor);
        System.out.printf("writes/day %d, avg %.0f QPS, peak %.0f QPS%n",
                writesPerDay, writeAvg, writeAvg * peakFactor);
        System.out.printf("storage after 5 years: %.0f TB%n", storageTb);
        System.out.printf("read bandwidth avg %.1f MB/s = %.0f Mbit/s%n",
                readMbPerSec, readMbPerSec * 8);
        System.out.printf("read bandwidth peak %.1f MB/s = %.0f Mbit/s%n",
                readMbPerSec * peakFactor, readMbPerSec * peakFactor * 8);
        System.out.println("machines bare: " + bare + ", at 70% target: " + withHeadroom);
    }
}
```

**Expected output**

```output
DAU: 10000000
reads/day 200000000, avg 2315 QPS, peak 6944 QPS
writes/day 20000000, avg 231 QPS, peak 694 QPS
storage after 5 years: 142 TB
read bandwidth avg 23.1 MB/s = 185 Mbit/s
read bandwidth peak 69.4 MB/s = 556 Mbit/s
machines bare: 16, at 70% target: 22
```

## Dry run

Trace the second program by hand. DAU: 50,000,000 × 20 / 100 = 10,000,000. Reads: 10,000,000 × 20 = 200,000,000 a day; divided by 86,400 that is 2,314.8, printed as 2315, and tripled for peak, 6,944.4, printed as 6944. Writes: 10,000,000 × 2 = 20,000,000 a day; the average is 231.48, printed as 231, and peak 694. Storage: 20,000,000 × 1,000 bytes is 20 GB a day; × 365 × 5 is 36.5 TB raw, × 3 copies is 109.5 TB, × 1.3 is 142.35 TB, printed rounded as 142. Bandwidth: 2,314.8 × 10,000 bytes is about 23.1 MB/s, and × 8 is 185 Mbit/s. Machines: peak total (2,314.8 + 231.5) × 3 ≈ 7,639 QPS; / 500 is 15.3, rounded up to 16; / 350 (70% of 500) is 21.8, rounded up to 22.

## Common mistakes

- Sizing for average QPS and meeting the peak unprepared.
- Using registered users where daily actives belong.
- Quoting bandwidth in MB/s against a link sold in Mbit/s, losing a factor of 8.
- Forgetting copies, index overhead, or retention days in storage.
- Rounding every intermediate number, then trusting the final digit.
- Presenting an assumed per-machine QPS as if it were measured.

## Summary

- **Assumptions first, arithmetic second.** DAU, actions, bytes, copies, and retention are stated before any multiplication.
- **Average is not peak.** 200 million reads a day averages about 2,315 QPS and peaks near 6,944 at a factor of 3.
- **Storage is a product of five terms.** Writes × bytes × days × copies × overhead turned 20 GB a day into about 142 TB in five years.
- **Bandwidth changes units.** 23 MB/s is 185 Mbit/s; the factor of 8 is where estimates quietly break.
- **Machines round up, with headroom.** 7,639 peak QPS at 500 per machine is 16 bare and 22 at a 70% target.

Next, the trade-offs chapter weighs what these numbers force you to give up.

## Practice

1. A service has 3 million daily actives, each writing 4 times a day. What are the average and peak write QPS at a peak factor of 3?

:::answer
Writes are 3,000,000 × 4 = 12,000,000 a day. Average is 12,000,000 / 86,400 ≈ 139 QPS. Peak at a factor of 3 is about 417 QPS. The peak factor is the assumption to challenge; the division is not.
:::

2. A system stores 2 million rows a day at 2 KB each, keeps 3 copies, and retains data for 2 years. Ignore index overhead. How much storage?

:::answer
Raw growth is 2,000,000 × 2 KB = 4 GB a day. With 3 copies that is 12 GB a day. Over 730 days: 12 × 730 = 8,760 GB, about 8.8 TB. Adding index overhead would multiply this further, which is why it is a named term, not a footnote.
:::

3. A read path serves 5,000 QPS with 20 KB responses. What bandwidth is that, in MB/s and in Mbit/s?

:::answer
5,000 × 20 KB = 100,000 KB/s, about 100 MB/s. In bits that is 100 × 8 = 800 Mbit/s. A 1 Gbit/s link would be about 80% full on this traffic alone, before overhead and other traffic.
:::

4. Peak load is 9,000 QPS and one machine handles 600 QPS. How many machines bare, and how many at a 70% utilisation target?

:::answer
Bare: 9,000 / 600 = 15 machines exactly, with zero room for a spike or a failure. At 70%, each machine counts as 420 QPS, so 9,000 / 420 ≈ 21.4, rounded up to 22 machines. Headroom costs 7 extra machines here and buys survival of spikes and node loss.
:::

## Interview Q&A

:::qa
How do you start an estimation?
---
Say: "I state assumptions first: registered users, the active fraction, actions per user per day, and bytes per item. Then every number is a multiplication or division the interviewer can check. If an assumption is challenged, I recompute rather than defend the old answer."
:::

:::qa
Why not estimate from registered users directly?
---
Say: "Registered users include people who never come back, so they overstate load. I apply an active fraction to get daily actives — in my example 50 million registered at 20% active is 10 million DAU. The fraction is an assumption I say out loud."
:::

:::qa
How do you get from daily requests to QPS?
---
Say: "I divide by 86,400, the seconds in a day, which gives average QPS. Two hundred million reads a day is about 2,315 per second on average. Then I apply a stated peak factor, because systems are sized for the busy hour, not the average."
:::

:::qa
What peak factor do you use?
---
Say: "It depends on the product's daily pattern, so I state it as an assumption — 3 times average in my example, turning 2,315 into about 6,944 peak QPS. A global product peaks less sharply than a single-timezone one. The factor is challengeable; hiding it is the mistake."
:::

:::qa
Which powers of two do you keep ready?
---
Say: "2^10 is about a thousand, 2^20 about a million, 2^30 about a billion, and 2^40 about a trillion. That lets me move between KB, MB, GB, and TB with powers of ten. They are approximations, and I label them as such."
:::

:::qa
How do you estimate storage?
---
Say: "Writes per day times bytes per item, times retention days, times copies, times one plus index overhead. Twenty million writes at 1 KB is 20 GB a day, and over five years with 3 copies and 30% overhead that becomes about 142 TB. Dropping any term understates it."
:::

:::qa
How do you estimate bandwidth?
---
Say: "QPS times bytes per response gives bytes per second, and I multiply by 8 when comparing against a link quoted in bits. About 2,315 QPS at 10 KB is roughly 23 MB/s, which is 185 Mbit/s. Mixing bits and bytes is the classic factor-of-eight error."
:::

:::qa
How many machines do you need?
---
Say: "Peak QPS divided by measured QPS per machine, rounded up, then adjusted for a utilisation target. About 7,639 peak QPS at 500 per machine is 16 bare and 22 at a 70% target. The per-machine number needs a load test behind it."
:::

:::qa
Why target 70% utilisation instead of 100%?
---
Say: "At 100% there is no room for a spike, a slow deploy, or a dead machine, and queueing delay grows sharply near saturation. Seventy percent costs about 43% more machines than the bare minimum. That is the price of surviving the peak hour."
:::

:::qa
Why estimate reads and writes separately?
---
Say: "They differ in size and are served by different parts of the design. My example has about 6,944 peak read QPS against 694 write QPS, a 10-to-1 ratio that argues for caching and read replicas. A merged number would hide that decision."
:::

:::qa
What if your assumption is wrong by ten times?
---
Say: "Then the design sized from it is wrong by ten times, which is why I show the formula, not just the result. Sensitivity is the point: if DAU doubles, QPS and storage double, and I can say which component breaks first. Estimates are for decisions, not decoration."
:::

:::qa
How do you sanity-check an estimate?
---
Say: "I check units at every step and compare against a known anchor — seconds per day near 10^5, a KB near 10^3 bytes. I also ask whether the result is plausible: 142 TB over five years for 10 million daily users is large but not absurd. Absurd results usually mean a dropped term."
:::

:::qa
Where does index overhead enter?
---
Say: "As an explicit multiplier on storage, because indexes, metadata, and free space are real bytes. I used 30% in my example, turning 109.5 TB of copies into about 142 TB. The percentage is an assumption; omitting it entirely is the error."
:::

:::qa
How does retention change the answer?
---
Say: "Storage grows linearly with days kept, so retention is a product decision with a storage bill. Five years in my example is 1,825 days of writes; keeping one year instead would cut the 142 TB to roughly a fifth. I always ask how long data must live."
:::

:::qa
Decimal or binary units?
---
Say: "For estimation I use decimal — 1 KB as about 10^3 bytes, 1 GB as about 10^9 — and say so. Disks are sold decimal while systems often report binary GiB, a gap near 7% at hundreds of GB. At estimation accuracy the label matters more than the choice."
:::

## Problems

Official docs:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
3. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

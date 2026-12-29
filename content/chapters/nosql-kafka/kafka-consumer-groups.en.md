---
title: "Consumer group"
slug: kafka-consumer-groups
section: nosql-kafka
description: "One group splits the partitions. A second group reads the same topic again. A rebalance gives the remaining member the slice."
tags: ["kafka", "consumer-group", "rebalance"]
code: none
template: concept
interview:
  prompt: "Billing falls behind on a 12-partition topic with 20 consumer instances, and analytics also needs every message. In 90 seconds: how do consumer groups help, and what limits scale?"
  junior: "I will add more billing consumers until lag becomes zero, and analytics can read from the same group so messages are shared. Kafka will distribute work evenly."
  senior: "Inside one group each partition goes to one member, so with 12 partitions at most 12 billing members do work and 8 sit idle; scaling means more partitions, chosen ahead because repartitioning breaks key ordering. Analytics uses a different group.id with its own committed offset, so it reads the same topic independently instead of stealing billing messages. Rebalances pause consumption, cooperative rebalancing reduces that, and a member dying before commit redelivers, so processing must be idempotent. Lag is a rate problem beyond partitions."
---

## Why it matters

Two machines can split billing work so they normally do not process the same event twice, while analytics still needs to read those exact same events independently. Inside a single consumer group, each partition belongs to one member at a time, which prevents duplicate writes in steady state, though a crash before commit can still redeliver. A second group maintains its own offset and can read the topic from the beginning. Interviewers frequently ask about consumer group IDs and rebalancing, and in production you will see separate group names like `billing` and `analytics` reading from the same topic.

Where you'll see this in a real job: `billing` and `analytics` groups on the same orders topic, each scaled by adding members up to the partition count.

## Definition

Think of one team sharing one pile of files: each file goes to exactly one team member, so nobody does the same file twice. A second team gets its own copy of the pile and works at its own speed. A consumer group is that team, and partitions are the files.

A consumer group is a shared name used by a set of consumers to coordinate reading a topic. Within a group, partitions are divided among members so that each partition is read by only one member at a time, whereas a separate group reads the same topic using its own independent offset. When a member leaves or joins, a rebalance reassigns those partitions among the active members.

For example, `--group billing` splits partitions `0` and `1` across two members, while `--group analytics` reads both partitions from its own offset.

## How it works

### One group splits the work

Running `kafka-console-consumer.sh --group billing` registers a consumer in that group. With two members and two partitions, each member takes one slice: Member A reads partition 0 and Member B reads partition 1. Because a partition is never shared within the same group, they do not process the same message twice. The group tracks a committed offset, so if a member restarts and rejoins, it resumes from that committed offset rather than from the beginning unless you explicitly reset it.

Running `kafka-consumer-groups.sh --describe --group billing` shows which member owns each partition along with its current offset and lag. Lag measures how far behind the end of the log a consumer sits—a lag of `0` means the member is completely caught up.

### A second group reads again

`analytics` is a separate group ID, so it does not inherit `billing`'s offset and can read both partitions with `--from-beginning` or from its own saved offset. Two groups represent two independent jobs rather than two workers sharing one job: billing updates payments while analytics builds reports, and both need to see `created`. By contrast, adding a second member inside `billing` will not let it read a partition already owned by another `billing` member.

### Rebalance

When a member leaves, the group redistributes its partitions—if two partitions remain and only one member is left, that member takes over both. Reading can pause briefly during this transition, and partitions split again when a new member joins, so your processing logic must be safe to run twice. After a rebalance, the same message can be delivered again if the previous member crashed before committing its offset—which brings us to commit ordering in the next chapter.

| | One group | Second group |
| --- | --- | --- |
| What it is | Partitions split across members | Its own offset, the same topic |
| Syntax | `--group billing` | `--group analytics` |
| When to use | Scale one job | A second job, read again |
| Speed or memory | One partition, one member | The whole log again |
| Common pitfall | Two members on one partition | Assuming the other group's offset |

Which one should you pick? Workers sharing one job belong in the same group, while a separate job gets a new group.

Keep your group ID stable rather than renaming `billing` to `billing-2` every day, which resets offsets to the start and can replay old payments. Create a new group intentionally only for a distinct job like `analytics`, and never run more consumers than partitions—a third member on a two-partition topic sits idle while still triggering rebalances. Monitor lag on a dashboard: growing lag points to a slow or dead member, whereas a lag of `0` paired with late business data points to the producer or clock rather than the consumer. Remember that `CURRENT-OFFSET` in `describe` is a log cursor, not a business total—offset `2` means two messages were committed, not a balance of `2`, so always read the event payload when counting money. The cursor advances only on commit, and until that commit completes, a message can be redelivered, which we cover next.

### Eager versus cooperative rebalance

A rebalance is not free. With an eager assignor (such as `RangeAssignor`), every member gives up all its partitions first, processing pauses across the group, and then partitions are handed out again; this stop-the-world pause is why frequent rebalances hurt. With the cooperative assignor (`CooperativeStickyAssignor`), only the partitions that must move are revoked, in a second round, so members keep processing the partitions they retain. Cooperative rebalancing needs all members on a client that supports it, and mixing assignors in one group can fail the rebalance. Static membership (`group.instance.id`) also helps: a member that restarts quickly keeps its partitions instead of triggering a rebalance, as long as it returns within `session.timeout.ms`.

Two timers cause surprise rebalances. If heartbeats stop for longer than `session.timeout.ms`, the broker declares the member dead. If one `poll` batch takes longer than `max.poll.interval.ms` to process, the member is removed even though the process is alive, its partitions move, and the same records can be processed twice. Keep batch processing well under that interval, or lower `max.poll.records`.

### Lag is a rate problem, not just a number

Lag is end offset minus committed offset. The committed offset is the next offset to read, so a committed offset of 850 with an end offset of 1,000 means lag 150 and the next record read is 850. Whether lag matters depends on rates: if lag is 9,000, consumers process 1,000 per second, and producers add 700 per second, the group gains only 300 per second and needs about 30 seconds to catch up. If producers add 1,200 per second instead, lag grows forever no matter how healthy each consumer looks. Alert on lag growth and time-to-catch-up, not on one lag value.

### Failure modes and fixes

| Failure | What happens | Mitigation |
| --- | --- | --- |
| Slow batch exceeds `max.poll.interval.ms` | Member is evicted, partitions move, records repeat | Smaller `max.poll.records`, faster processing, or a larger interval with care |
| Deploy restarts all members at once | Repeated eager rebalances pause the whole group | Rolling deploys, cooperative assignor, static membership |
| More members than partitions | Extra members idle but still join rebalances | Cap members at the partition count; raise partitions if you need more parallelism |
| Group ID renamed by accident | New group starts from `auto.offset.reset`, replaying or skipping history | Treat group IDs as production config; review changes like schema changes |
## Example

Guess first: does analytics use billing's offset?

```sh
kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders --group billing
kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders --group analytics --from-beginning
kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group billing
```

Sample describe, after one member has taken both partitions:

```output
GROUP    TOPIC   PARTITION  CURRENT-OFFSET  LAG  CONSUMER-ID
billing  orders  0          2               0    member-a
billing  orders  1          1               0    member-a
```

In Java, `subscribe` joins the group.

```java
consumer.subscribe(List.of("orders"));
```

`group.id=billing` lives in the properties. `subscribe` receives partitions from the group. You `assign` yourself when you do not want a rebalance. The console consumer takes the `subscribe` path.

In the describe output, partition 0 is at offset 2 and lag is 0. Partition 1 is at offset 1. Both belong to `member-a`, because the second member has left. Analytics is not in this table. It has its own describe.

Try it yourself. Billing has two members and two partitions. Do both members read partition 0?

:::answer
No. Inside one group a partition belongs to one member. Member A takes partition 0 and member B takes partition 1. They do not both write the same message. If analytics needs those messages, it is a different group.
:::

## Common mistakes

- Treating two groups as two workers of one job.
- Thinking analytics inherits billing's offset.
- Being surprised by a duplicate after a rebalance, when the member died before the commit.
- Giving one partition to two members.
- Treating `assign` and `subscribe` as the same call.

## Summary

- **Group.** `--group billing` splits partitions across members.
- **One partition.** One member reads it at a time.
- **Second group.** `analytics` keeps its own offset and reads the log again.
- **Describe.** You see the current offset and the lag.
- **Rebalance.** The remaining member takes the partition that was left.

The next chapter is Three kinds of delivery, where a commit first can lose a message and processing first can repeat a message.

**Break & Fix Lab:** [Kafka consumer rebalance](https://github.com/abhishek2k21/iwilllearn/tree/main/labs/kafka-consumer-rebalance) — break it on Docker, fix with poll records and interval tuning.

## Practice

1. A group has lag 12,000. Consumers process 900 messages per second in total and producers add 600 per second. How long until the group catches up, assuming rates stay constant?

:::answer
The group gains 900 - 600 = 300 messages per second. Catching up 12,000 messages takes 12,000 / 300 = 40 seconds. If producers rose above 900 per second, lag would grow instead of shrinking.
:::

2. A topic has 12 partitions and you run 15 consumers in one group. How many consumers can receive partitions, and what do the rest do?

:::answer
At most 12 consumers receive partitions, because one partition goes to one member at a time. The other 3 stay idle in the group and still take part in rebalances. To use them, raise the partition count or run fewer members.
:::

## Interview Q&A

:::qa
What does a consumer group split?
---
Partitions. Inside one group, one member reads a partition. With two members and two partitions, each member takes one. They do not both write the same message. The group keeps a committed offset.
:::

:::qa
Why is a second group different from the first?
---
A different group.id means a different offset. analytics does not read billing's offset. It can read the topic again, from --from-beginning or from its own offset. Two groups are two jobs. Two members of one group are workers of one job.
:::

:::qa
When does a rebalance happen?
---
When a member leaves or a new member joins. The remaining member takes the partitions that were left. Reading can pause for a short time. If a member dies before the commit, the same message can arrive again. So the work should be safe to run twice.
:::

:::qa
What is the difference between subscribe and assign?
---
subscribe joins the group and a rebalance hands out partitions. assign is you choosing the partition yourself, and the group rebalance does not run. The console consumer takes the subscribe path. group.id belongs with that subscribe.
:::

**Say it in the interview:** "Inside one group each partition has one owner; a second group is a second job with its own offsets." "Cooperative rebalancing revokes only moving partitions, while eager rebalancing pauses everyone." 

---
title: "A busy Kafka consumer making zero committed progress"
date: 2026-12-29
tags: [kafka, system-design]
description: When batch processing time exceeds max.poll.interval.ms, the consumer loops forever without committing offsets.
---

Today's math comes from [Kafka Consumer Groups](../../course/nosql-kafka/kafka-consumer-groups/). Suppose one poll fetches `max-poll-records: 20` and each record takes `400 ms` against a slow downstream service. Finishing the batch takes `20 × 400 ms = 8 seconds`.

If `max.poll.interval.ms` is `3000` (3 seconds), the group coordinator expels the consumer after 3 seconds and triggers a rebalance. By the time the listener finishes at 8 seconds, it no longer owns the partition — the batch offset never commits, and the exact same 20 records arrive again.

In dashboards and logs the worker looks busy all day, yet lag never drops. Keep one invariant clear: `max.poll.records × worst-case per-record time` must fit comfortably inside `max.poll.interval.ms`.

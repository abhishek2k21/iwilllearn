---
title: "Kafka consumer busy dikhta hai, par offset zero par atka hai"
date: 2026-12-29
tags: [kafka, system-design]
description: Jab batch processing ka time max.poll.interval.ms se bada ho jaaye, consumer rebalance loop mein phans jaata hai.
---

Aaj ka hisaab [Kafka Consumer Groups](../../course/nosql-kafka/kafka-consumer-groups/) se hai. Maan lo ek poll mein `max-poll-records: 20` aate hain aur har record `400 ms` leta hai. Poora batch khatam karne mein `20 × 400 ms = 8 second` lagenge.

Agar `max.poll.interval.ms: 3000` (3 second) set hai, to 3 second baad broker coordinator sochta hai ki consumer mar gaya. Woh partition revoke karke rebalance chala deta hai. Jab listener 8 second baad batch khatam karke offset commit karne jaata hai, tab tak woh group se nikal chuka hota hai — commit fail, aur wahi 20 records dobara deliver hote hain.

Logs mein consumer din bhar kaam karta dikhta hai, par committed offset ek kadam aage nahi badhta. Rule seedha hai: `max.poll.records × worst-case record latency` hamesha `max.poll.interval.ms` se kaafi chhota hona chahiye.

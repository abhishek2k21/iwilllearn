---
title: "Why a slow HTTP call inside @Transactional starves HikariCP"
date: 2026-12-28
tags: [spring, postgres, hikaricp]
description: Even when SQL takes 2 ms, a 1.8 s external wait inside @Transactional pins DB connections until the pool times out.
---

Today's note connects [H2 and PostgreSQL](../../course/spring/h2-and-postgres/) with our [Break & Fix Labs](../../labs/). When a checkout method is annotated with `@Transactional`, Spring borrows a JDBC connection before the body starts and holds it until the method exits.

If a 1.8-second external payment call sits inside that method, the database works for 2 ms and the connection sits idle for the remaining 1,798 ms. With a small pool (`maximum-pool-size: 2`), concurrent requests queue up and fail after `1200 ms` with `SQLTransientConnectionException`.

Bumping pool size alone only delays saturation because database connections are scarce. The real fix has two parts: move external HTTP calls outside the `@Transactional` boundary, and size the pool and connection timeout for actual concurrency.

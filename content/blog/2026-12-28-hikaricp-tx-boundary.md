---
title: "@Transactional ke andar slow HTTP call pool kyun kha jaata hai"
date: 2026-12-28
tags: [spring, postgres, hikaricp]
description: SQL query 2 ms leti hai, par transaction ke andar 1.8 s payment wait HikariCP pool ko bhookha maar deta hai.
---

Aaj ka note [H2 aur PostgreSQL](../../course/spring/h2-and-postgres/) aur [Break & Fix Labs](../../labs/) se hai. Jab checkout method par `@Transactional` laga ho, to database connection method ke shuru hote hi borrow ho jaata hai aur method khatam hone tak wapas nahi milta.

Agar usi method ke beech mein 1.8 second ki payment API call baithi ho, to SQL sirf 2 ms kaam karti hai aur baaki 1798 ms connection khaali pakda rehta hai. Chhote pool (`maximum-pool-size: 2`) par teesri aur chauthi request queue mein wait karti hai aur `1200 ms` par `SQLTransientConnectionException` dekar gir jaati hai.

Sirf pool size badhana aadha ilaaj hai, kyunki DB connections mehange hote hain. Asli fix do hisson mein aata hai: slow network call ko `@Transactional` method se bahar nikalo, aur pool size plus timeout ko concurrent traffic ke hisaab se tune karo.

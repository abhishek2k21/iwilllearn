---
title: "127 barabar hai, par 200 barabar kyun nahi?"
date: 2026-12-30
tags: [java, jvm]
description: Integer cache sirf -128 se 127 tak reference share karta hai; uske bahar == false deta hai.
---

Aaj ka chhota sa trap [Wrapper Classes](../../course/java-core/wrapper-classes/) se hai. Java mein `Integer a = 127; Integer b = 127;` par `a == b` `true` print karta hai, isliye kai beginners maan lete hain ki `Integer` par `==` kaam karta hai.

Agle hi din jab value `200` hoti hai (`Integer x = 200; Integer y = 200;`), wahi `x == y` achanak `false` de deta hai. Wajah `Integer.valueOf` ka internal cache hai: JVM `-128` se `127` tak ke `Integer` objects pehle se banakar reuse karta hai, par `200` ke liye do alag heap objects bante hain.

`==` hamesha reference (address) compare karta hai, number nahi. Wrapper types (`Integer`, `Long`, `Boolean`) ki value compare karni ho to bina soche `.equals()` ya `Objects.equals(x, y)` likho — test data chhota ho ya production ID badi, result kabhi nahi badlega.

---
title: "Why 127 == 127 is true on Integer, but 200 == 200 is false"
date: 2026-12-30
tags: [java, jvm]
description: Java caches boxed Integer objects only from -128 to 127; outside that range == compares distinct references.
---

Today's trap comes from [Wrapper Classes](../../course/java-core/wrapper-classes/). In Java, `Integer a = 127; Integer b = 127;` makes `a == b` evaluate to `true`, tempting beginners to think `==` compares boxed numbers safely.

As soon as the value grows to `200` (`Integer x = 200; Integer y = 200;`), `x == y` flips to `false`. Autoboxing calls `Integer.valueOf`, which reuses cached instances for `-128` through `127` and allocates fresh heap objects for `200`.

On object references, `==` always checks reference identity, never numeric equality. Use `.equals()` or `Objects.equals(x, y)` whenever you compare wrapper types (`Integer`, `Long`) so small unit-test IDs and large production IDs behave the same way.

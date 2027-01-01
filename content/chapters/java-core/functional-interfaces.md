---
title: Functional interfaces
slug: functional-interfaces
section: java-core
description: Predicate, Function, Consumer, aur Supplier java.util.function mein Java ke standard single-abstract-method interfaces hain.
tags: [predicate, function, consumer, supplier]
template: concept
interview:
  prompt: "You need to filter orders, transform each to a label, print them, and lazily supply a default. In 90 seconds: match Predicate, Function, Consumer and Supplier to the jobs, and say where autoboxing bites."
  junior: "All four are functional interfaces with one method, we can use any of them with lambda. Predicate transforms value, Function checks condition. Boxing is automatic so performance is not a problem in Java."
  senior: "Each shape is fixed by its single abstract method: Predicate.test returns boolean for filtering, Function.apply transforms a value, Consumer.accept returns void for printing, and Supplier.get takes nothing and returns a value, making defaults lazy. Predicates compose with and, or and negate; functions with andThen. In hot numeric loops I use IntPredicate or IntFunction, because Predicate of Integer boxes every int; over a million values that is a million allocations. Picking Consumer when a result is needed is a dead end, since accept returns void."
---

## Why it matters

Kai baar hum method ko data nahi, kaam dena chahte hain. Jaise: "marks pass hai ya nahi, yeh check karo." Functional interface usi ek kaam ka type hai. Lambda us kaam ko chhote roop me likhta hai.

### Pehle ye 3 baatein

- Interface method ke naam batata hai. Class un method ka kaam likhti hai.
- Lambda chhota method hai, jaise `marks -> marks >= 40`. Arrow ke left input hai, right kaam hai.
- `import` dusre package ki class ya interface mangata hai.

## Definition

Functional interface woh interface hai jisme sirf ek abstract method hota hai. Abstract method matlab sirf naam hai, kaam nahi likha. Lambda usi ek method ka kaam deta hai. Isiliye lambda ko functional interface ke type me rakha jata hai.

## How it works

Java me chaar common functional interface pehle se bane hain. Ye `java.util.function` package me hain:

| Interface | Method | Input | Output |
| --- | --- | --- | --- |
| `Predicate<T>` | `test` | Ek value | `boolean` |
| `Function<T, R>` | `apply` | Ek value | Dusri value |
| `Consumer<T>` | `accept` | Ek value | Kuch nahi (`void`) |
| `Supplier<T>` | `get` | Kuch nahi | Ek value |

`<T>` ka matlab hai: type baad me batao. `Predicate<Integer>` matlab input `Integer` hoga. `Function<String, Integer>` matlab input `String`, output `Integer`.

Kaam jodne ke tareeke bhi hain. Do `Predicate` ko `and`, `or`, `negate` se jod sakte hain. Do `Function` ko `andThen` se jod sakte hain: pehla chale, phir dusra.

Ek dhyaan wali baat: `Predicate<Integer>` har `int` ko `Integer` object me badalta hai. Ise boxing kehte hain. Bahut bade number wale loop me `IntPredicate` jaisa primitive wala interface tez hota hai.

:::check
Q: `Predicate<Integer> isPass = marks -> marks >= 40;` ke baad `isPass.test(30)` kya dega?
- [ ] `true`
- [x] `false`
- [ ] `30`
Why: `test` lambda chalata hai. `30 >= 40` false hai, isliye answer `false` hai.
:::

## Example

Ab poora program dekho. Chaaro interface ek-ek baar use hue hain.

```java FunctionalDemo.java run
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.function.Supplier;

public class FunctionalDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Predicate<Integer> isPass = marks -> marks >= 40;
        Function<String, Integer> length = s -> s.length();
        Consumer<String> show = s -> System.out.println(s);
        Supplier<String> fallback = () -> "guest";
        System.out.println(isPass.test(86));
        System.out.println(length.apply("Java"));
        show.accept("Hello");
        System.out.println(fallback.get());
    }
}
```

```output
true
4
Hello
guest
```

Har line ka matlab:

- Chaar `import` line chaaro interface mangati hain.
- `Predicate<Integer> isPass = marks -> marks >= 40;` — check wala kaam bana. Input marks hai, output `true` ya `false`.
- `Function<String, Integer> length = s -> s.length();` — badalne wala kaam bana. Input `String`, output uski length.
- `Consumer<String> show = s -> System.out.println(s);` — sirf print wala kaam bana. Output kuch nahi.
- `Supplier<String> fallback = () -> "guest";` — dene wala kaam bana. Input kuch nahi, output `"guest"`. Khali `()` matlab koi input nahi.
- `System.out.println(isPass.test(86));` — `86 >= 40` true hai, isliye `true` print hua.
- `System.out.println(length.apply("Java"));` — `"Java"` ki length 4 hai, isliye `4` print hua.
- `show.accept("Hello");` — `Hello` print hua. `accept` kuch return nahi karta.
- `System.out.println(fallback.get());` — `get()` ne `"guest"` diya, woh print hua.

:::check
Q: Kaun sa interface bina input liye value deta hai?
- [ ] `Consumer`
- [ ] `Predicate`
- [x] `Supplier`
Why: `Supplier` ka method `get()` hai. Woh input nahi leta, sirf value deta hai.
:::

## Common mistakes

- Galat method bulana, jaise `Predicate` par `apply()`. `Predicate` ka method `test` hai, `Function` ka `apply`.
- `Consumer` se result ki ummeed karna. `accept` kuch return nahi karta.
- Lambda likh kar use na karna. Lambda sirf kaam rakhta hai. Kaam tab chalta hai jab `test`, `apply`, `accept` ya `get` bulao.

## Summary

- Functional interface me sirf ek abstract method hota hai.
- Lambda usi ek method ka kaam deta hai.
- `Predicate` check karta hai, `Function` badalta hai.
- `Consumer` sirf kaam karta hai, `Supplier` value deta hai.
- Method ke naam yaad rakho: `test`, `apply`, `accept`, `get`.

## Practice

1. Khud try karo: `Predicate<String> isLong` banao jo check kare ki string ki length 3 se zyada hai. `isLong.test("Java")` aur `isLong.test("Go")` print karo.

:::answer
```java MyPredicate.java run
import java.util.function.Predicate;

public class MyPredicate {
    public static void main(String[] args) {
        // khud try wala program
        Predicate<String> isLong = s -> s.length() > 3;
        System.out.println(isLong.test("Java"));
        System.out.println(isLong.test("Go"));
    }
}
```

```output
true
false
```

`"Java"` ki length 4 hai, 3 se zyada, isliye `true`. `"Go"` ki length 2 hai, isliye `false`.
:::

:::fix
Task: `Predicate<Integer>` par galat functional method call ko theek karo taaki `true` print ho.
Hint: `apply()` `Function` interface ka method hai; `Predicate` ke liye `isPass.test(86)` call karo.
Why: `Predicate<T>` ka single abstract method `boolean test(T t)` hota hai, `apply()` nahi, isliye `isPass.apply(86)` compile nahi hota.
Expected: true
Code:
import java.util.function.Predicate;

public class FixPredicateCall {
  public static void main(String[] args) {
    Predicate<Integer> isPass = marks -> marks >= 40;
    System.out.println(isPass.apply(86));
  }
}
:::

## Interview Q&A

:::qa
Functional interface kya hota hai?
---
Woh interface jisme sirf ek abstract method hota hai. Lambda usi method ka kaam deta hai.
:::

:::qa
`Predicate`, `Function`, `Consumer` aur `Supplier` me kya farak hai?
---
`Predicate` input lekar `boolean` deta hai. `Function` input ko dusri value me badalta hai. `Consumer` input lekar kuch return nahi karta. `Supplier` bina input ke value deta hai.
:::

:::qa
`Predicate<Integer>` bade loop me slow kyu ho sakta hai?
---
Har `int` ko `Integer` object me badalna padta hai. Ise boxing kehte hain. Aise kaam me `IntPredicate` behtar hai.
:::

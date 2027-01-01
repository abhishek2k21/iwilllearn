---
title: Functional Interfaces
slug: functional-interfaces
section: java-core
description: Predicate, Function, Consumer, and Supplier are Java's standard single-abstract-method interfaces in java.util.function.
tags: [predicate, function, consumer, supplier]
template: concept
interview:
  prompt: "You need to filter orders, transform each to a label, print them, and lazily supply a default. In 90 seconds: match Predicate, Function, Consumer and Supplier to the jobs, and say where autoboxing bites."
  junior: "All four are functional interfaces with one method, we can use any of them with lambda. Predicate transforms value, Function checks condition. Boxing is automatic so performance is not a problem in Java."
  senior: "Each shape is fixed by its single abstract method: Predicate.test returns boolean for filtering, Function.apply transforms a value, Consumer.accept returns void for printing, and Supplier.get takes nothing and returns a value, making defaults lazy. Predicates compose with and, or and negate; functions with andThen. In hot numeric loops I use IntPredicate or IntFunction, because Predicate of Integer boxes every int; over a million values that is a million allocations. Picking Consumer when a result is needed is a dead end, since accept returns void."
---

## Why it matters

Many times we want to give a method not data, but work. Like: "check whether the marks pass or not." A functional interface is the type of that one work. A lambda writes that work in short form.

### First, these 3 things

- An interface tells method names. A class writes the work of those methods.
- A lambda is a short method, like `marks -> marks >= 40`. On the left of the arrow is the input, on the right is the work.
- `import` brings a class or interface of another package.

## Definition

A functional interface is an interface in which there is only one abstract method. Abstract method means only the name is there, the work is not written. A lambda gives the work of that one method. That is why a lambda is kept in the type of a functional interface.

## How it works

In Java, four common functional interfaces are already made. They are in the `java.util.function` package:

| Interface | Method | Input | Output |
| --- | --- | --- | --- |
| `Predicate<T>` | `test` | One value | `boolean` |
| `Function<T, R>` | `apply` | One value | Another value |
| `Consumer<T>` | `accept` | One value | Nothing (`void`) |
| `Supplier<T>` | `get` | Nothing | One value |

`<T>` means: tell the type later. `Predicate<Integer>` means the input will be `Integer`. `Function<String, Integer>` means input `String`, output `Integer`.

There are also ways to join work. Two `Predicate`s can be joined with `and`, `or`, `negate`. Two `Function`s can be joined with `andThen`: the first runs, then the second.

One thing to note: `Predicate<Integer>` changes every `int` into an `Integer` object. This is called boxing. In a very large number loop, a primitive interface like `IntPredicate` is faster.

:::check
Q: After `Predicate<Integer> isPass = marks -> marks >= 40;`, what does `isPass.test(30)` give?
- [ ] `true`
- [x] `false`
- [ ] `30`
Why: `test` runs the lambda. `30 >= 40` is false, so the answer is `false`.
:::

## Example

Now look at the full program. All four interfaces are used one time each.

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

What each line means:

- The four `import` lines bring all four interfaces.
- `Predicate<Integer> isPass = marks -> marks >= 40;` — the checking work is made. Input is marks, output is `true` or `false`.
- `Function<String, Integer> length = s -> s.length();` — the changing work is made. Input `String`, output its length.
- `Consumer<String> show = s -> System.out.println(s);` — only-print work is made. Output is nothing.
- `Supplier<String> fallback = () -> "guest";` — the giving work is made. Input is nothing, output is `"guest"`. Empty `()` means no input.
- `System.out.println(isPass.test(86));` — `86 >= 40` is true, so `true` printed.
- `System.out.println(length.apply("Java"));` — the length of `"Java"` is 4, so `4` printed.
- `show.accept("Hello");` — `Hello` printed. `accept` returns nothing.
- `System.out.println(fallback.get());` — `get()` gave `"guest"`, that printed.

:::check
Q: Which interface gives a value without taking input?
- [ ] `Consumer`
- [ ] `Predicate`
- [x] `Supplier`
Why: The method of `Supplier` is `get()`. It takes no input, it only gives a value.
:::

## Common mistakes

- Calling the wrong method, like `apply()` on a `Predicate`. The method of `Predicate` is `test`, of `Function` is `apply`.
- Expecting a result from a `Consumer`. `accept` returns nothing.
- Writing a lambda and not using it. A lambda only keeps the work. The work runs when you call `test`, `apply`, `accept`, or `get`.

## Summary

- A functional interface has only one abstract method.
- A lambda gives the work of that one method.
- `Predicate` checks, `Function` changes.
- `Consumer` only does work, `Supplier` gives a value.
- Remember the method names: `test`, `apply`, `accept`, `get`.

## Practice

1. Try it yourself: make a `Predicate<String> isLong` that checks whether the length of a string is more than 3. Print `isLong.test("Java")` and `isLong.test("Go")`.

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

The length of `"Java"` is 4, more than 3, so `true`. The length of `"Go"` is 2, so `false`.
:::

:::fix
Task: Call the right functional method on `Predicate<Integer>` so the program compiles and prints `true`.
Hint: `apply()` belongs to `Function`; call `isPass.test(86)` on a `Predicate`.
Why: `Predicate<T>` defines `boolean test(T t)` as its single abstract method rather than `apply()`, so `isPass.apply(86)` fails to compile.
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
What is a functional interface?
---
An interface in which there is only one abstract method. A lambda gives the work of that method.
:::

:::qa
What is the difference between `Predicate`, `Function`, `Consumer`, and `Supplier`?
---
`Predicate` takes input and gives `boolean`. `Function` changes input into another value. `Consumer` takes input and returns nothing. `Supplier` gives a value without input.
:::

:::qa
Why can `Predicate<Integer>` be slow in a large loop?
---
Every `int` has to be changed into an `Integer` object. This is called boxing. In such work, `IntPredicate` is better.
:::

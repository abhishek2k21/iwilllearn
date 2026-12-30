---
title: Method References
slug: method-references
section: java-core
description: A method reference (::) is shorthand for a lambda that does nothing except call one existing method.
tags: [method-reference, lambda]
template: concept
interview:
  prompt: "A team replaces every lambda with ::, including ones with a null check, and is surprised that String::length compiles where a Consumer is expected. In 90 seconds: name the four forms and when a lambda is still clearer."
  junior: "Method reference is always shorter so always better than lambda. Four forms are static, instance, constructor and array. String::length returning int for Consumer should not compile, it is a Java bug."
  senior: "A method reference forwards to an existing method in four forms: static Integer::parseInt, bound instance System.out::println, unbound instance String::length where the first argument is the receiver, and constructor Student::new. Extra logic like a null check or + 1 cannot be expressed, so a lambda is clearer there. String::length compiles as a Consumer because value-returning references are void-compatible and the result is discarded: legal, but a readability trap. Trade-off: :: reads best when the method name says the intent; otherwise the lambda shows parameter flow."
---

## Why it matters

When a known person can do a job, you just say "ask Ravi" instead of explaining the whole task. A method reference is that name: instead of wrapping an existing method inside a lambda, you simply point to it by name.

Look closely at `text -> text.length()`. You are inventing a parameter name (`text`) only to immediately call `.length()` on it and do nothing else. That extra parameter adds noise without adding any new logic.

When a lambda is just a thin wrapper around a single existing method—like calling `s.length()` (`String::length`), `Integer.sum(...)`, or `System.out.println(...)` inside a stream—Java lets you point straight at that method with `::` (`String::length`).

## Definition

A **method reference** (`Owner::method`) is shorthand for a lambda whose entire body is a single call to an existing method.

There is no runtime magic or reflection here: the compiler resolves the target method and checks that its parameter list and return type are compatible with the functional interface's single abstract method (for a `void` target like `Consumer<String>`, a value-returning method such as `String::length` still compiles and its return value is discarded) at **compile time**. Method references come in four forms: **static** (`Integer::sum`), **bound instance** (`System.out::println`), **unbound instance** (`String::length`), and **constructor** (`Card::new`).

## How it works

### Tracing the four forms of `::`

When you read `Owner::method`, look at what sits on the left of `::`. That tells you where the receiver object comes from:

```java
Integer::sum          // static:        (a, b) -> Integer.sum(a, b)
System.out::println   // bound:         x -> System.out.println(x)  (receiver fixed)
String::length        // unbound:       s -> s.length()             (first arg is receiver)
ArrayList::new        // constructor:   () -> new ArrayList<>()
```

Notice the difference between **bound** and **unbound** instance references—this is where most people trip up at first. In `System.out::println`, `System.out` is already an existing object, so the lambda's argument `x` is passed into `println(x)`. In `String::length`, `String` is a class name, not an object; there is no `String` yet, so the first argument passed to the functional interface (`"Meera"`) becomes the receiver on which `.length()` is called.

### Method reference vs. lambda

| | Method reference | Lambda |
| --- | --- | --- |
| What it is | Pointer to one existing method | Inline function body |
| Syntax | `String::length` | `text -> text.length()` |
| When to use | Single direct method call | Null checks, math, or multiple steps |
| Common pitfall | Forcing `::` when extra logic is needed | Writing `x -> System.out.println(x)` |

Use `::` whenever the lambda forwards its arguments straight into one method without touching them. The moment you need a null check, an offset like `+ 1`, or a second statement (`s -> s == null ? 0 : s.length()`), write a regular lambda instead of forcing a helper method just to use `::`.

:::check
Q: What is the method reference equivalent of `s -> System.out.println(s)`?
- [ ] `System.out::print`
- [x] `System.out::println`
- [ ] `println::System.out`
Why: When a lambda simply forwards its argument to an existing method, `instance::methodName` replaces it cleanly.
:::

## Example

First, use `String::length` (unbound instance) and `System.out::println` (bound instance).

```java RefUse.java run
import java.util.ArrayList;
import java.util.function.Function;

public class RefUse {
    public static void main(String[] args) {
        // String::length is the method, not a new class
        Function<String, Integer> len = String::length;
        System.out.println(len.apply("Meera"));
        ArrayList<String> names = new ArrayList<String>();
        names.add("Aman");
        names.add("Meera");
        names.forEach(System.out::println);
    }
}
```

**Expected output**

```output
5
Aman
Meera
```

- `names` is an `ArrayList`, so `forEach(System.out::println)` visits `"Aman"` then `"Meera"` in insertion order.

Next, pass both arguments into a static method reference (`Integer::sum`).

```java SumRef.java run
public class SumRef {
    public static void main(String[] args) {
        // static method, both numbers arrive as arguments
        Add add = Integer::sum;
        System.out.println(add.apply(40, 10));
    }
}

interface Add {
    int apply(int left, int right);
}
```

**Expected output**

```output
50
```

### Try it yourself

`String::length` is applied to `"Aman"`. What integer does `apply("Aman")` return?

:::answer
`4`. `"Aman"` is passed as the receiver to `"Aman".length()`.
:::

:::check
Q: Which functional interface matches the constructor reference `ArrayList::new`?
- [ ] `Consumer<ArrayList>`
- [x] `Supplier<ArrayList>`
- [ ] `Predicate<ArrayList>`
Why: A no-arg constructor takes no input and produces a new object, matching `Supplier.get()`.
:::

## Common mistakes

- Forcing `::` when you actually need extra logic like a null check or `+ 1`; a plain lambda is cleaner than inventing a throwaway wrapper method.
- Expecting `String::length` (returns `int`) to fail when passed to `Consumer<String>` (`void`)—it actually **compiles**, and Java simply discards the returned `int` value.
- Assuming `forEach(System.out::println)` sorts elements or guarantees order everywhere; `Collection.forEach` walks the collection's own iteration order (`ArrayList` keeps insertion order, `HashSet` does not), whereas `Stream.forEach` has no encounter-order guarantee (use `forEachOrdered` on streams when order matters).
- Thinking `::` uses runtime reflection; the compiler resolves and type-checks method references at compile time just like lambdas.

## Summary

- A method reference (`::`) is shorthand for a lambda that only invokes one existing method.
- Four forms exist: static (`Integer::sum`), bound instance (`System.out::println`), unbound instance (`String::length`), and constructor (`Card::new`).
- The compiler checks method existence and compatible signature at compile time (including discarding a return value when targeting a `void` method like `Consumer<String>`).
- Fall back to a lambda whenever you need null checks, transformations, or multiple statements.
- `Collection.forEach` follows the collection's iteration order (`ArrayList` keeps insertion order), while `Stream.forEach` does not guarantee encounter order (use `forEachOrdered` if order matters).

## Practice

1. With `Function<String, Integer> len = String::length;`, what does `len.apply("Meera")` print?

:::answer
`5`.
:::

2. An `ArrayList` adds `"Aman"` then `"Meera"`, and calls `forEach(System.out::println)`. What are the two output lines?

:::answer
`Aman` followed by `Meera`.
:::

:::fix
Task: Replace the broken method call syntax with a valid method reference so `MEERA` prints.
Hint: Method references use `::` without parentheses; change `String.toUpperCase()` to `String::toUpperCase`.
Why: `String.toUpperCase()` tries to invoke an instance method immediately on the class and fails to compile, whereas `String::toUpperCase` passes the method as a `Function`.
Expected: MEERA
Code:
import java.util.function.Function;

public class FixMethodRef {
  public static void main(String[] args) {
    Function<String, String> shout = String.toUpperCase();
    System.out.println(shout.apply("meera"));
  }
}
:::

## Interview Q&A

:::qa
What is a method reference?
---
It is a compact syntax (`Owner::method`) for a lambda that does nothing but call one existing method—such as `String::length` instead of `s -> s.length()`.
:::

:::qa
What are the four forms of method references?
---
Static (`Integer::sum`), bound instance (`System.out::println`—receiver already fixed), unbound instance (`String::length`—first argument becomes receiver), and constructor (`Card::new`).
:::

:::qa
When is a lambda better than a method reference?
---
Whenever you need more than a single direct call—such as null checks (`s -> s == null ? 0 : s.length()`), extra math, or logging before returning.
:::

:::qa
Does a method reference use runtime reflection?
---
No. The compiler resolves and type-checks the target method at compile time, generating the same functional interface implementation as a lambda.
:::

### Say this in the interview:

- "Java has four method-reference forms: static (`Integer::sum`), bound instance (`prefix::concat`), unbound instance (`String::length`), and constructor (`ArrayList::new`)."
- "Use a method reference only when a lambda simply forwards its parameters unchanged to one existing method."
- "A method returning a value, such as `String::length`, can legally match a `void`-returning target like `Consumer<String>`—Java simply discards the return value."

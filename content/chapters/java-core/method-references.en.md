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

A lambda often only calls one already-made method, like `s -> s.toUpperCase()`. There is no need to write that much. In a method reference, only the name of the method is given: `String::toUpperCase`. The work is the same, the writing is shorter.

### First, these 3 things

- A lambda is a short method, like `s -> s.length()`.
- `Predicate`, `Function`, `Consumer`, `Supplier` are one-work interfaces. Their methods are `test`, `apply`, `accept`, `get`.
- A static method is called by the class name, like `Integer.parseInt("42")`.

## Definition

A method reference is the short way to give an already-made method in place of a lambda. It has `::` in it. The method does not run now. It runs later, when a method like `apply` or `accept` is called.

## How it works

There are four forms of a method reference:

| Form | Example | Meaning |
| --- | --- | --- |
| Static method | `Integer::parseInt` | Static method of a class |
| Bound object | `System.out::println` | Method of one fixed object |
| Unbound object | `String::length` | The first input itself is the object |
| Constructor | `StringBuilder::new` | Make a new object |

The unbound object form confuses the most. In `String::length`, no object is fixed beforehand. The `String` that comes in input, `length()` will run on that same one. That means `s -> s.length()` and `String::length` are the same work.

A method reference will work only when the input and output of the method match the lambda. If there is extra work in between, like a null check or `+ 1`, then a lambda will stay clear. There `::` will not work.

:::check
Q: After `Function<String, Integer> len = String::length;`, what does `len.apply("Java")` give?
- [ ] Compile error
- [x] `4`
- [ ] `0`
Why: The input `"Java"` itself is the object on which `length()` runs. The length is 4.
:::

## Example

Now look at the full program. Three forms are used together.

```java MethodRefDemo.java run
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Supplier;

public class MethodRefDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Function<String, String> upper = String::toUpperCase;
        Function<String, Integer> len = String::length;
        Consumer<String> show = System.out::println;
        Supplier<StringBuilder> make = StringBuilder::new;
        System.out.println(upper.apply("java"));
        System.out.println(len.apply("Java"));
        show.accept("Hi");
        System.out.println(make.get().length());
    }
}
```

```output
JAVA
4
Hi
0
```

What each line means:

- The three `import` lines bring `Consumer`, `Function`, and `Supplier`.
- `Function<String, String> upper = String::toUpperCase;` — the short form of `s -> s.toUpperCase()`. The method has not run yet.
- `Function<String, Integer> len = String::length;` — the short form of `s -> s.length()`.
- `Consumer<String> show = System.out::println;` — `System.out` is a fixed object. Its `println` method is given.
- `Supplier<StringBuilder> make = StringBuilder::new;` — the work of making a new `StringBuilder` is given.
- `System.out.println(upper.apply("java"));` — `toUpperCase()` ran on `"java"`, `JAVA` printed.
- `System.out.println(len.apply("Java"));` — the length of `"Java"` is 4, `4` printed.
- `show.accept("Hi");` — `Hi` printed.
- `System.out.println(make.get().length());` — `get()` made an empty `StringBuilder`. The length of empty is 0, so `0` printed.

:::check
Q: Can `s -> s == null ? "" : s.trim()` be changed into a method reference?
- [ ] Yes, `String::trim`
- [x] No, it has an extra null check
- [ ] Yes, `String::new`
Why: A method reference only calls one method. A null check is extra work, so the lambda will stay.
:::

## Common mistakes

- Writing `String::toUpperCase()`. After `::`, `()` does not come. Write only the name: `String::toUpperCase`.
- Changing every lambda into `::`. If there is extra work, a lambda reads clear.
- Thinking that the method ran at once. It does not run. It runs on `apply` or `accept`.

## Summary

- A method reference gives an already-made method in place of a lambda.
- It has `::` in it and `()` does not come.
- There are four forms: static, bound object, unbound object, constructor.
- In `String::length`, the input itself is the object.
- If there is extra work, use a lambda.

## Practice

1. Try it yourself: make `Function<String, Integer> toNumber = Integer::parseInt;`. Print `toNumber.apply("42") + 8`.

:::answer
```java MyMethodRef.java run
import java.util.function.Function;

public class MyMethodRef {
    public static void main(String[] args) {
        // khud try wala program
        Function<String, Integer> toNumber = Integer::parseInt;
        System.out.println(toNumber.apply("42") + 8);
    }
}
```

```output
50
```

`Integer::parseInt` made `"42"` into the number 42. 42 + 8 = 50 printed.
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
It is the short way to give an already-made method in place of a lambda. In place of `s -> s.length()`, we write `String::length`.
:::

:::qa
What are the four forms of a method reference?
---
Static method like `Integer::parseInt`, bound object like `System.out::println`, unbound object like `String::length`, and constructor like `StringBuilder::new`.
:::

:::qa
When is a lambda clearer than a method reference?
---
When there is extra work in between, like a null check or `+ 1`. A method reference can only call one method.
:::

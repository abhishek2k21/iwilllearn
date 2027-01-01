---
title: "Pattern instanceof"
slug: pattern-instanceof
section: java-core
description: "instanceof String name tests the type and binds name in one step, eliminating unsafe manual casts."
tags: ["instanceof", "pattern", "java-16"]
code: java
template: concept
interview:
  prompt: "Code does instanceof, then a cast, then uses the variable, and someone later changes the checked type but not the cast. In 90 seconds: how does pattern instanceof remove that bug class?"
  junior: "Pattern instanceof checks type and creates variable in one line, like if obj instanceof String s. It is shorter than casting. The variable can be used after the if also, like normal variable."
  senior: "if (obj instanceof String s) tests and binds s in one step, so there is no separate cast to drift out of sync and no ClassCastException path. Flow scoping means s exists only where the test provably passed, including the right side of &&, but not in else or after the if. Trade-off is minimal; the guard is remembering null fails instanceof, so s is never bound for null and no null check is needed first."
---

## Why it matters

Sometimes the type of a value is not fixed. First it has to be checked whether it is a `String` or not, then work has to be done by making it a `String`. In the old way, the check was in one line and the cast in another line. Cast means changing the type by force. Because the two lines were separate, a mistake happened: the check changed, the cast was forgotten, and the program fell at runtime.

### First, these 3 things

- In a variable of `Object` type, a value of any type can come.
- `instanceof` checks whether the value is of that type or not.
- The code inside `if` runs only when the condition is `true`.

## Definition

Pattern `instanceof` is from Java 16. `value instanceof String name` does two works in one step: it checks the type, and if the check passes, it gives the value in the `name` variable as a `String`. A separate cast does not have to be written, so the mistake of cast and check becoming separate also does not happen.

## How it works

The `name` variable is not found everywhere. It is found only where the check has surely passed. This is called flow scoping. Scope means where a variable is seen. Inside `if`, `name` will be found. In `else` it will not be found, because there the check has failed. After the `if` also it will not be found.

On the right side of `&&`, `name` is found, like `value instanceof String name && name.length() > 3`. Because the right part of `&&` runs only when the left is `true`. But on the right side of `||` it is not found: `value instanceof String name || name.length() > 3` will not compile, because there the check can also fail.

One more thing: `null instanceof String` is always `false`. So there is no need for a separate `null` check first. If `null` comes, `else` will run directly; an error will not come. And the wrong-cast `ClassCastException` also will not come, because there is no cast at all.

The difference at a glance, after `if (value instanceof String name)`:

| Place | Is `name` found? | Why |
|---|---|---|
| Inside the `if` | Yes | There the check has surely passed |
| On the right side of `&&` | Yes | The right part runs only when the left is `true` |
| In `else` | No | There the check has failed |
| On the right side of OR and after the `if` | No | There the check can also fail, so `name` is not sure |

:::check
Q: After `if (value instanceof String name)`, where can `name` be used?
- [ ] In the whole program
- [x] Only where the check has surely passed, like inside the `if`
- [ ] Only in `else`
Why: By flow scoping, `name` is found only where the type check has surely passed.
:::

## Example

Now look at the full program. One method handles `String`, number, and `null`, all three.

```java PatternDemo.java run
public class PatternDemo {
    static void describe(Object value) {
        if (value instanceof String name) {
            System.out.println(name.toUpperCase());
        } else if (value instanceof Integer number) {
            System.out.println(number + 1);
        } else {
            System.out.println("other");
        }
    }

    public static void main(String[] args) {
        // chhota program, output neeche hai
        describe("meera");
        describe(41);
        describe(null);
    }
}
```

```output
MEERA
42
other
```

What each line means:

- `static void describe(Object value) {` — the method takes a value of any type.
- `if (value instanceof String name) {` — check and binding together. Binding means giving the value into `name`. If the value is a `String`, that same string is in `name`.
- `System.out.println(name.toUpperCase());` — `name` is already a `String`; no cast is needed. Big letters were printed.
- `} else if (value instanceof Integer number) {` — if the value is a number, it was got in the `number` variable.
- `System.out.println(number + 1);` — one was added to the number and printed.
- `} else { System.out.println("other"); }` — neither `String` nor number, so `other` was printed.
- `describe("meera");` — it is a `String`, so `MEERA` was printed.
- `describe(41);` — it is a number; from `41 + 1`, `42` was printed.
- `describe(null);` — `null` is `false` in every `instanceof`, so `other` was printed. No error came.

:::check
Q: Why does `value instanceof String name || name.length() > 3` not compile?
- [ ] `||` is not in Java at all
- [x] On the right side of `||` the check can fail, so `name` is not sure
- [ ] `length()` is private
Why: The right part of `||` can run even when the check fails; there `name` is not bound.
:::

## Common mistakes

- The old way: check in one line, cast in another line. Change one and forget the other, and `ClassCastException` will come.
- Using `name` in `else` or after the `if`. There it is not there at all; a compile error will come.
- Using `name` on the right side of `||`. There the check does not surely pass.
- Writing a separate `null` check before `instanceof`. There is no need; `null` itself gives `false`.

## Summary

- `value instanceof String name` does check and binding in one step.
- There is no separate cast, so the mistake of forgetting the cast does not happen.
- `name` is found only where the check has surely passed. This is called flow scoping.
- In the right of `&&`, `name` is found; in the right of `||`, it is not.
- On `null`, `instanceof` gives `false`, not an error.

## Practice

1. Try it yourself: take `Object value = "Java";`. Make `name` with pattern `instanceof` and print `name.length()`.

:::answer
```java LengthDemo.java run
public class LengthDemo {
    public static void main(String[] args) {
        // khud try wala program
        Object value = "Java";
        if (value instanceof String name) {
            System.out.println(name.length());
        }
    }
}
```

```output
4
```

The value is a `String`, so `"Java"` came in `name` and its length `4` was printed.
:::

:::fix
Task: Fix the flow-scoping bug so `name` is found in the right branch and `MEERA` is printed.
Hint: Remove `!`: write `if (value instanceof String name)`, and keep the `other` print in `else`.
Why: In the `!(...)` branch the check fails, so there `name` is not bound and the code does not compile.
Expected: MEERA
Code:
public class FixPattern {
  public static void main(String[] args) {
    Object value = "meera";
    if (!(value instanceof String name)) {
      System.out.println(name.toUpperCase());
    } else {
      System.out.println("other");
    }
  }
}
:::

## Interview Q&A

:::qa
What does pattern `instanceof` do?
---
It checks the type in one step and gives the value in a new variable in that type. A separate cast does not have to be written.
:::

:::qa
What is flow scoping?
---
The new variable is found only where the check has surely passed, like inside `if` and on the right side of `&&`. It is not found in `else`.
:::

:::qa
What happens if `null` comes?
---
`null instanceof` is always `false`, whether the type is `String` or any other. So the new variable, like `name`, is not bound at all and the `else` part runs directly. No error comes, so there is no need to write a separate `null` check before `instanceof`. In the example, that is why `other` was printed on `describe(null)`.
:::

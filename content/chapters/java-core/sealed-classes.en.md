---
title: Sealed classes
slug: sealed-classes
section: java-core
description: Sealed classes and interfaces restrict which subtypes may extend or implement them, enabling exhaustive pattern-matching switches.
tags: [sealed, permits, pattern]
template: concept
interview:
  prompt: "A Shape hierarchy must allow only Circle, Square and Triangle, and a switch must handle every case. In 90 seconds: how do sealed types make the compiler enforce both?"
  junior: "Make Shape sealed and list permitted classes. Switch over shapes with cases; add default for safety. New shape can be added in another package later if needed."
  senior: "sealed interface Shape permits Circle, Square, Triangle locks subtypes to that list, each final, sealed or non-sealed, in the same module or package. A pattern switch then proves exhaustiveness with no default, so adding a fourth permitted type breaks compilation at every switch until handled, which is the point. Trade-off: less extensibility for library users, so seal domain hierarchies you own, not plugin points."
---

## Why it matters

Any class from anywhere can implement a normal interface. The compiler does not know at all how many classes there are in total. So in a `switch`, `default` has to be put and a new class quietly falls into it. `sealed` closes the list.

### First, these 3 things

- An interface is a list of work. A class does that work by `implements`-ing it.
- `switch` matches a value with cases. A switch expression gives one value.
- A record only holds data. In `record Card(int amount)`, an `amount()` method is made.

## Definition

A `sealed` interface or class is that whose list of subclasses is fixed. After `permits`, that list is written. A class outside the list cannot implement or extend it. A compile error will come.

## How it works

`sealed interface Payment permits Card, Upi` means: only `Card` and `Upi` can become a `Payment`. On trying to make a third class, a compile error will come.

Every permitted class has to write one word: `final`, `sealed`, or `non-sealed`. `final` means no subclass ahead. `sealed` means the list is fixed ahead too. `non-sealed` means the list is open ahead. A record is `final` by itself, so on a record this word does not have to be written.

The classes in the list should be in the same package or module. Package means a group of classes. From outside, no new class can join quietly.

The real benefit is got in a `switch`. The compiler knows all the classes, so it can check whether every case is written or not. There is no need for `default`. Tomorrow, if you add a third class to the list, a compile error will come at every `switch`, until you write the new case. The bug does not hide; it comes in front.

Use `sealed` where the list of types is in your hand, like ways of payment. Where outside people may want to add a new class, do not put `sealed` there.

:::check
Q: In `sealed interface Payment permits Card, Upi {}`, what happens if an unlisted class tries to implement `Payment`?
- [ ] A runtime warning
- [x] A compile error
- [ ] It works normally
Why: A `sealed` type restricts inheritance strictly to the classes listed in `permits`.
:::

|  | `sealed` | Normal interface or class |
| --- | --- | --- |
| Who can become a subclass | Only classes written in `permits` | Any class |
| Adding a new class | The name has to be added in `permits` | It can be added without telling |
| `switch` check | The compiler checks all cases | `default` has to be written |
| When to use it | The list of types is in our hand | Outside people may add a new class |

## Example

Now look at the full program. In `payment` there is a `Upi`, so the second case ran. There is no `default`, still the code ran, because both cases are written.

```java SealedDemo.java run
public class SealedDemo {
    sealed interface Payment permits Card, Upi {
    }

    record Card(int amount) implements Payment {
    }

    record Upi(int amount) implements Payment {
    }

    public static void main(String[] args) {
        // sealed Payment me sirf Card aur Upi hain
        Payment payment = new Upi(40);
        String label = switch (payment) {
            case Card c -> "card " + c.amount();
            case Upi u -> "upi " + u.amount();
        };
        System.out.println(label);
    }
}
```

```output
upi 40
```

What each line means:

- `sealed interface Payment permits Card, Upi {` — the list became fixed. Only `Card` and `Upi` will work.
- `record Card(int amount) implements Payment {` — the `Card` record became a `Payment`. A record is `final`.
- `record Upi(int amount) implements Payment {` — `Upi` also became a `Payment`.
- `Payment payment = new Upi(40);` — a `Upi` object went into `payment`, amount `40`.
- `String label = switch (payment) {` — the switch will see the real class of `payment`.
- `case Card c -> "card " + c.amount();` — if it were a `Card`, the answer would be the amount with `card`. In `c`, that object is got.
- `case Upi u -> "upi " + u.amount();` — it is a `Upi`, so this ran. The answer became `upi 40`.
- `};` — the switch closed. There is no `default`, because both cases are covered.
- `System.out.println(label);` — `upi 40` printed.

:::check
Q: Which modifier must every direct permitted subclass of a `sealed` type declare?
- [ ] `public`
- [x] One of `final`, `sealed`, or `non-sealed`
- [ ] `static`
Why: Every permitted subtype must explicitly state whether inheritance stops (`final`), stays controlled (`sealed`), or opens (`non-sealed`).
:::

## Common mistakes

- Not writing `final`, `sealed`, or `non-sealed` on a permitted class. Leaving a record, one word is necessary on every class.
- Forgetting to write a name in the `permits` list. A class outside the list will give a compile error.
- Putting `default` in every `switch` by habit. As soon as `default` is put, a new class will quietly fall into it and the compiler's check will end.
- Putting `sealed` where outside people may want to add a class.

## Summary

- `sealed` makes the list of subclasses fixed. The list is written in `permits`.
- A class outside the list will give a compile error.
- Every permitted class is `final`, `sealed`, or `non-sealed`. A record is `final` by itself.
- In a `switch`, there is no need for `default`. The compiler checks every case.
- On adding a new class, every `switch` will give an error, until the new case is written.

## Practice

1. Try it yourself: make `sealed interface Pass permits StudentPass`. Keep a name in the `StudentPass` record. Print the name with a switch.

:::answer
```java MySealed.java run
public class MySealed {
    sealed interface Pass permits StudentPass {
    }

    record StudentPass(String name) implements Pass {
    }

    public static void main(String[] args) {
        // khud try: sealed Pass me sirf StudentPass hai
        Pass pass = new StudentPass("Meera");
        String label = switch (pass) {
            case StudentPass s -> s.name();
        };
        System.out.println(label);
    }
}
```

```output
Meera
```

There is only one permitted class, so one case in the switch is enough. `default` is not needed.
:::

:::fix
Task: Add the missing inheritance modifier on `StudentPass` implementing `sealed interface Pass` so `Meera` prints.
Hint: Change `static class StudentPass implements Pass` to `static final class StudentPass implements Pass`.
Why: Every permitted regular class of a `sealed` type must explicitly declare `final`, `sealed`, or `non-sealed`.
Expected: Meera
Code:
public class FixSealedSubtype {
  sealed interface Pass permits StudentPass {}

  static class StudentPass implements Pass {
    final String name;
    StudentPass(String name) { this.name = name; }
  }

  public static void main(String[] args) {
    Pass pass = new StudentPass("Meera");
    String label = switch (pass) {
      case StudentPass s -> s.name;
    };
    System.out.println(label);
  }
}
:::

## Interview Q&A

:::qa
What does `sealed` do?
---
It makes the list of subclasses fixed. Only classes written in `permits` can be made.
:::

:::qa
Which word has to be written on a permitted class?
---
One of `final`, `sealed`, or `non-sealed`. A record is `final` by itself. This word tells whether more subclasses can be made later, so the compiler checks it on every permitted class.
:::

:::qa
What is the benefit of `sealed` in a `switch`?
---
The compiler checks all cases. `default` is not needed. On adding a new class, every switch will give an error.
:::

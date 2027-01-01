---
title: Enums
slug: enums
section: java-core
description: An enum defines a fixed set of named constants, where each constant is a singleton instance that can hold fields and methods.
tags: [enum, constants]
template: concept
interview:
  prompt: "Order status is stored as a String and typos pass silently, ordinal() values are saved in the database, and == is used to compare statuses. In 90 seconds: how do enums fix this, and is == safe here?"
  junior: "String status is flexible, we can add new status anytime without code change. Ordinal is number of constant, saving it saves space in database. == compares reference so for enum we must use equals always."
  senior: "An enum fixes values at compile time, so Status.PAID cannot be mistyped like the string 'piad', and each constant is a singleton that can carry fields via a private constructor. With one instance per constant, == is safe and null-safe. Persisting ordinal() is the trap: inserting a constant shifts later ordinals and silently corrupts stored rows, so I save name() or an explicit code. valueOf needs the exact name or throws IllegalArgumentException. Trade-off: adding a status is a code change, but unknown values then fail loudly instead of flowing through."
---

## Why it matters

If an order's status is kept in a `String`, a spelling mistake quietly enters, like `piad` instead of `PAID`. The program does not catch the mistake at all. In an enum, statuses are fixed from before. Write a wrong name and a compile error comes.

### First, these 3 things

- A `String` is text of letters. `"PAID"` and `"piad"` are two different texts for Java.
- A class has fields, a constructor, and methods.
- `==` checks whether both are the same object or not.

## Definition

An enum is a set of fixed named constants. Constant means a value that does not change. Like an order status can be only `PENDING`, `PAID`, or `CANCELLED`, nothing besides this. Every constant is one object, which can also keep fields and methods.

## How it works

An enum is like a class, only its objects are fixed from before:

- `enum Status { PENDING, PAID, CANCELLED }` — three constants are fixed. `new Status()` cannot be made from outside. The constructor is always `private`.
- Data can be kept with every constant. By writing `PAID(1)`, the constructor gets `1`, which is kept in a field.
- `Status.values()` gives the list of all constants, in the written order.
- `Status.valueOf("PAID")` gives the constant from the name. If the name is wrong, like `"piad"`, `IllegalArgumentException` comes. The mistake does not hide; it comes in front.
- `name()` gives the constant's name, like `"PAID"`. `ordinal()` gives its number: first `0`, second `1`.
- Comparing an enum with `==` is safe. Every constant has one object, so `status == Status.PAID` runs correctly. Even if `status` is `null`, `==` does not give an error.

One trap: do not save `ordinal()` in a database. If a new constant is added in the middle, the later numbers will change and old data will be read wrong. Save `name()`, or keep your own fixed code like the `1` of `PAID(1)`.

### Comparison: enum vs int/String constants

| Point | `enum` | `int` constants | `String` constants |
| --- | --- | --- | --- |
| Wrong value | Stopped at compile time | Any number can enter | A typo still compiles |
| Example | `Status.PAID` | `int PAID = 1;` | `String PAID = "PAID";` |
| Keeping data with it | Yes, through fields and constructor | No, keep it separately | No, keep it separately |
| List of all options | From `Status.values()` | Must be made by hand | Must be made by hand |
| Use in `switch` | Yes, clean and safe | Yes, but a wrong number also runs | Yes, but a typo is found at runtime |

:::check
Q: Why can't an `enum` constructor be `public`?
- [ ] Enums cannot have constructors
- [x] Enum constants are a fixed set, so callers must not create new instances with `new`
- [ ] Enums are always `static` methods
Why: Enum instances are fixed at class load time, so constructors are implicitly `private`.
:::

## Example

Now see the full program. With every status, its code is also kept.

```java EnumDemo.java run
enum Status {
    PENDING(0),
    PAID(1),
    CANCELLED(2);

    private final int code;

    Status(int code) {
        this.code = code;
    }

    int getCode() {
        return code;
    }
}

public class EnumDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Status status = Status.PAID;
        System.out.println(status);
        System.out.println(status.getCode());
        System.out.println(status == Status.PAID);
        for (Status s : Status.values()) {
            System.out.println(s.name() + ":" + s.getCode());
        }
        System.out.println(Status.valueOf("PENDING"));
    }
}
```

```output
PAID
1
true
PENDING:0
PAID:1
CANCELLED:2
PENDING
```

Meaning of every line:

- `enum Status {` — the `Status` enum starts.
- `PENDING(0), PAID(1), CANCELLED(2);` — three constants are fixed. With each, a code went: `0`, `1`, `2`.
- `private final int code;` — every constant will keep its code. It is `final`; it will not change.
- `Status(int code) { this.code = code; }` — the constructor keeps the code in the field. This constructor is `private` only; a new status cannot be made from outside.
- `int getCode() { return code; }` — gives the constant's code.
- `Status status = Status.PAID;` — the `PAID` constant came into `status`.
- `System.out.println(status);` — `PAID` is printed.
- `System.out.println(status.getCode());` — the code of `PAID`, `1`, is printed.
- `System.out.println(status == Status.PAID);` — both are the same object, so `true` is printed. In an enum, `==` is safe.
- `for (Status s : Status.values()) {` — all constants will come one by one into `s`, in the written order.
- `System.out.println(s.name() + ":" + s.getCode());` — `PENDING:0`, then `PAID:1`, then `CANCELLED:2` is printed.
- `System.out.println(Status.valueOf("PENDING"));` — the constant is found from the name `"PENDING"`; `PENDING` is printed.

:::check
Q: In `enum Day { MONDAY, TUESDAY }`, what does `Day.MONDAY.ordinal()` return?
- [ ] `1`
- [x] `0`
- [ ] `"MONDAY"`
Why: `ordinal()` returns the zero-based declaration position (`0` for the first constant).
:::

## Common mistakes

- Keeping the status in a `String`. A spelling mistake quietly enters. In an enum, a wrong name gives a compile error.
- Saving `ordinal()` in a database. If a constant is added in the middle, numbers will change and old data will become wrong.
- Doing `equals` of an enum with a `String`, like `Status.PAID.equals("PAID")`. This will always give `false`. Use `valueOf` or `name()`.
- Giving a wrong name to `valueOf` and not staying ready for the error. If the name is not fixed, check first.

## Summary

- An enum is a set of fixed constants. A wrong name stops at compile time.
- Every constant is one object, so `==` is safe.
- Fields and methods can be kept with a constant.
- `values()` gives all constants, `valueOf` gives a constant from the name.
- Do not save `ordinal()`. Save `name()` or your own code.

## Practice

1. Try yourself: make `enum Day { MONDAY, TUESDAY, WEDNESDAY }`. Loop over `values()` and print all days. Then print `Day.TUESDAY.ordinal()`.

:::answer
```java MyEnum.java run
enum Day {
    MONDAY,
    TUESDAY,
    WEDNESDAY
}

public class MyEnum {
    public static void main(String[] args) {
        // khud try wala program
        for (Day day : Day.values()) {
            System.out.println(day);
        }
        System.out.println(Day.TUESDAY.ordinal());
    }
}
```

```output
MONDAY
TUESDAY
WEDNESDAY
1
```

The days printed in the written order. `TUESDAY` is the second constant, so its `ordinal()` is `1`. Counting starts from `0`.
:::

:::fix
Task: Fix the comparison between `String` `"PAID"` and enum constant `Status.PAID` so `true` prints.
Hint: An enum constant never equals a `String`; use `Status.PAID == Status.valueOf(raw)` or `Status.PAID.name().equals(raw)`.
Why: `Enum.equals` returns `false` for any non-`Status` argument because `Status` and `String` are distinct types; `valueOf(raw)` or `name()` compares matching types.
Expected: true
Code:
public class FixEnumCompare {
  enum Status { PENDING, PAID, CANCELLED }

  public static void main(String[] args) {
    String raw = "PAID";
    boolean paid = Status.PAID.equals(raw);
    System.out.println(paid);
  }
}
:::

## Interview Q&A

:::qa
Why an enum instead of `String` for status?
---
In a `String`, a spelling mistake quietly enters. In an enum there are only fixed constants; on writing a wrong name, a compile error comes.
:::

:::qa
Why is comparing an enum with `==` safe?
---
Every constant has one object. So `status == Status.PAID` runs correctly, and even if `status` is `null`, no error comes.
:::

:::qa
Why is saving `ordinal()` wrong?
---
On adding a new constant in the middle, the later numbers change. Old saved data will read the wrong constant. Save `name()` or your own fixed code.
:::

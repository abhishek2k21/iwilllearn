---
title: Optional
slug: optional
section: java-core
description: Optional explicitly models a value that may be present or empty, replacing silent null returns with safe unwrapping.
tags: [optional, null, orelse]
template: concept
interview:
  prompt: "A repository returns null for missing users and callers keep crashing; a fallback database call also runs even when the user exists. In 90 seconds: fix both with Optional."
  junior: "Return Optional<User> and call get() after isPresent check. Use orElse with the database fallback so empty case is handled. Optional can also be used for fields and parameters to be safe everywhere."
  senior: "Return Optional<User> so absence is in the type, then map/flatMap and finish with orElseGet(supplier), which runs lazily only when empty; orElse(dbCall()) evaluates eagerly even on a hit, wasting one query per call. Never blind get(), which throws NoSuchElementException on empty; use orElseThrow with a domain exception. Keep Optional for return values only, not fields or parameters, and use ofNullable when the value may be null."
---

## Why it matters

A method sometimes gives a value, sometimes nothing is found. Earlier, in such a case, `null` was found. On calling a method on `null`, the program fell. `Optional` clearly tells in the type itself: a value may be there, or may not.

### First, these 3 things

- `null` means no object. On calling a method on `null`, `NullPointerException` comes.
- A lambda is a short method. `Supplier` gives a value without input.
- `String::length` is a method reference. It gives the length of the input string.

## Definition

`Optional<T>` is a box in which one value may be there or the box may be empty. If a value is there, it is present; if not, it is empty. Before opening the box, a check has to be done, or on being empty, another value has to be given.

## How it works

There are three ways to make an Optional:

| Way | When to use |
| --- | --- |
| `Optional.of(value)` | The value is sure, not `null` |
| `Optional.ofNullable(value)` | The value may be `null` |
| `Optional.empty()` | There is no value at all |

Safe ways to take out the value:

- `orElse("guest")` — if a value is there, that; if not, `"guest"`.
- `orElseGet(() -> "guest")` — the lambda runs only on being empty. Keep costly work, like a database call, in this.
- `map(...)` — if a value is there, change it; if empty, it will stay empty. Nothing will run.
- `isPresent()` — whether a value is there or not, `true` or `false`.
- `orElseThrow(...)` — if empty, throw your own error.

There is one difference between `orElse` and `orElseGet`. In `orElse(dbCall())`, `dbCall()` always runs, even when a value is there. In `orElseGet(() -> dbCall())`, the call runs only on being empty.

`get()` takes out the value directly. On an empty box, `get()` gives `NoSuchElementException`. That is why do not call `get()` without a check.

Optional is only for a return value. Do not keep Optional in a field or parameter.

:::check
Q: After `Optional<String> name = Optional.empty();`, what does `name.map(String::length).orElse(0)` give?
- [ ] Error
- [x] `0`
- [ ] `null`
Why: The box is empty, so `map` does nothing. Then from `orElse(0)`, `0` is found.
:::

## Example

Now look at the full program. In one box there is a name, the other is empty.

```java OptionalDemo.java run
import java.util.Optional;

public class OptionalDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Optional<String> name = Optional.of("Meera");
        Optional<String> missing = Optional.empty();
        System.out.println(name.orElse("guest"));
        System.out.println(missing.orElse("guest"));
        System.out.println(name.map(String::length).orElse(0));
        System.out.println(missing.isPresent());
    }
}
```

```output
Meera
guest
5
false
```

What each line means:

- `import java.util.Optional;` — the `Optional` class is brought.
- `Optional<String> name = Optional.of("Meera");` — in the box there is `"Meera"`.
- `Optional<String> missing = Optional.empty();` — the second box is empty.
- `System.out.println(name.orElse("guest"));` — a value is there, so `Meera` printed. `"guest"` was not used.
- `System.out.println(missing.orElse("guest"));` — the box is empty, so `guest` printed.
- `System.out.println(name.map(String::length).orElse(0));` — the length of `"Meera"` is 5, so `5` printed.
- `System.out.println(missing.isPresent());` — in the empty box there is no value, so `false` printed.

:::check
Q: A database call has to run only on being empty. Which way is right?
- [ ] `orElse(dbCall())`
- [x] `orElseGet(() -> dbCall())`
- [ ] `get()`
Why: The call in `orElse` always runs. The lambda in `orElseGet` runs only on being empty.
:::

## Common mistakes

- Calling `get()` without a check. On an empty box, the program falls.
- Writing `Optional.of(null)`. If it may be `null`, use `ofNullable`.
- Keeping Optional in a field or parameter. Optional is only for return.

## Summary

- `Optional` tells that a value may be there, or may not.
- `of` for a sure value, `ofNullable` for maybe-null, `empty` for empty.
- `orElse` gives another value on empty.
- `orElseGet` runs work only on empty.
- Do not call `get()` without a check.

## Practice

1. Try it yourself: make `Optional<String> city = Optional.ofNullable(null);`. Print `city.orElse("unknown")` and `city.isPresent()`.

:::answer
```java MyOptional.java run
import java.util.Optional;

public class MyOptional {
    public static void main(String[] args) {
        // khud try wala program
        Optional<String> city = Optional.ofNullable(null);
        System.out.println(city.orElse("unknown"));
        System.out.println(city.isPresent());
    }
}
```

```output
unknown
false
```

The value was `null`, so an empty box was made. From `orElse`, `unknown` printed and `isPresent()` stayed `false`.
:::

:::fix
Task: Fix the `NoSuchElementException` from calling `get()` on an empty `Optional` so the fallback `guest` prints.
Hint: Replace `user.get()` with `user.orElse("guest")`.
Why: Calling `get()` on `Optional.empty()` throws `NoSuchElementException`, whereas `orElse("guest")` safely returns the fallback value when empty.
Expected: guest
Code:
import java.util.Optional;

public class FixEmptyOptional {
  public static void main(String[] args) {
    Optional<String> user = Optional.empty();
    String label = user.get();
    System.out.println(label);
  }
}
:::

## Interview Q&A

:::qa
Why do we use `Optional`, why not `null`?
---
`Optional` clearly tells in the type that a value may not be there. The caller has to handle the empty case. `null` stays hidden and the program falls.
:::

:::qa
What is the difference between `orElse` and `orElseGet`?
---
The value of `orElse` is always made, even if a value is in the box. The lambda of `orElseGet` runs only on being empty. Keep costly work in `orElseGet`.
:::

:::qa
When is `get()` dangerous?
---
On an empty box, `get()` gives `NoSuchElementException`. `orElse`, `orElseGet`, or `orElseThrow` are safe.
:::

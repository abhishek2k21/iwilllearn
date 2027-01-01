---
title: Wrapper Classes
slug: wrapper-classes
section: java-core
description: Integer wraps a primitive int in an object. Autoboxing hides the conversion, and Integer.valueOf caches -128 through 127—so always compare with equals.
tags: [integer, autoboxing, cache]
template: concept
interview:
  prompt: "Integer ids 127 compare equal with == but 1000 do not, and unboxing a missing map value crashes. In 90 seconds: autoboxing, cache range and parseInt vs valueOf."
  junior: "Integer is object version of int and autoboxing converts automatically. == works for small numbers due to cache, equals for big. parseInt and valueOf both convert string to Integer."
  senior: "Autoboxing hides int to Integer conversion; valueOf caches -128 to 127, so == accidentally passes at 127 and fails at 1000 on default settings, hence always equals or Objects.equals. Unboxing null, e.g. int x = map.get(missing), throws NullPointerException. parseInt returns primitive int, valueOf returns Integer. Trade-off: wrappers enable generics and nulls but cost allocation, so loops and math stay primitive."
---

## Why it matters

`int` is a simple number. But sometimes a number has to be kept like an object, like in a list. Sometimes the text `"42"` has to be made into the number `42`. This work is done by a wrapper class.

### First, these 3 things

- `int`, `double`, `boolean`, `char` are simple types. `String` is for text.
- An object is made from a class and methods run on it with a dot.
- To match text, we use `equals()`, not `==`.

## Definition

Every simple type has a wrapper class, which makes that value an object. The wrapper class of `int` is `Integer`. Of `double` is `Double`, of `boolean` is `Boolean`, of `char` is `Character`. Wrapper means the one that wraps: the simple value is wrapped inside an object.

## How it works

On writing `Integer b = a;`, Java itself makes the `int` into an `Integer`. This is called autoboxing. The opposite also happens: in `int c = b;`, the `Integer` itself becomes an `int`. This is called unboxing. You do not have to write anything extra.

`Integer.parseInt("42")` makes text into a number. This is useful when a number comes in the form of text, like the user typed it. If the text is not a number, like `"abc"`, a mistake comes.

One special thing: do not match two `Integer` values with `==`. `==` matches objects, not values. On a big number, the answer of `==` can come `false`, even if the value is the same. To match the value, use `equals()`, just like `String`.

`Integer.MAX_VALUE` gives the biggest `int` number. Such ready-made values are found in the wrapper class.

:::check
Q: Why does `ArrayList<int>` fail to compile while `ArrayList<Integer>` works?
- [ ] `int` is deprecated
- [x] Java generics only accept reference types (objects), not primitives
- [ ] `Integer` always uses less memory than `int`
Why: Generic type parameters cannot be primitives, so we use the wrapper class `Integer`.
:::

| Simple type | Wrapper class | Example |
| --- | --- | --- |
| `int` | `Integer` | `Integer marks = 90;` |
| `double` | `Double` | `Double price = 99.5;` |
| `boolean` | `Boolean` | `Boolean passed = true;` |
| `char` | `Character` | `Character grade = 'A';` |

## Example

Now look at the full program.

```java WrapperDemo.java run
public class WrapperDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        int a = 10;
        Integer b = a;
        int c = b;
        System.out.println(b);
        System.out.println(c + 5);
        int n = Integer.parseInt("42");
        System.out.println(n + 1);
        Integer x = 1000;
        Integer y = 1000;
        System.out.println(x == y);
        System.out.println(x.equals(y));
        System.out.println(Integer.MAX_VALUE);
    }
}
```

```output
10
15
43
false
true
2147483647
```

What each line means:

- `int a = 10;` — a simple number is made.
- `Integer b = a;` — autoboxing happened. `10` became an object and went into `b`.
- `int c = b;` — unboxing happened. The object became a simple number again.
- `System.out.println(b);` — `10` prints.
- `System.out.println(c + 5);` — the answer of `10 + 5`, `15`, prints.
- `int n = Integer.parseInt("42");` — the text `"42"` became the number `42`.
- `System.out.println(n + 1);` — `43` prints. It is a number, so addition happened; text did not join.
- `Integer x = 1000;` and `Integer y = 1000;` — the value of both is `1000`, but the objects are separate.
- `System.out.println(x == y);` — `==` matched the objects. They are separate objects, so `false` prints.
- `System.out.println(x.equals(y));` — `equals()` matched the value. Both are `1000`, so `true` prints.
- `System.out.println(Integer.MAX_VALUE);` — the biggest `int` prints: `2147483647`.

:::check
Q: What does `Integer a = 200; Integer b = 200; System.out.println(a == b);` print?
- [ ] `true`
- [x] `false`
- [ ] Compile error
Why: Java caches `Integer` instances only for `-128` to `127`; `200` creates two distinct objects, so `==` is `false` (use `.equals()`).
:::

## Common mistakes

- Matching two `Integer` values with `==`. For the value, always use `equals()`.
- Changing a `null` `Integer` into an `int`. On `Integer b = null; int c = b;`, the program will stop with a mistake, because `null` means nothing.
- Giving wrong text to `parseInt`, like `Integer.parseInt("42a")`. A mistake will come. The text must be a full number.

## Summary

- A wrapper class makes a simple value an object. The wrapper of `int` is `Integer`.
- Java itself does autoboxing and unboxing.
- `Integer.parseInt("42")` makes text into a number.
- Match the value of `Integer` with `equals()`, not with `==`.
- `Integer.MAX_VALUE` gives the biggest `int`.

## Practice

1. Try it yourself: take `String s = "100";`. Make a number with `Integer.parseInt(s)`, add `50` to it, and print.

:::answer
```java MyParse.java run
public class MyParse {
    public static void main(String[] args) {
        // khud try wala program
        String s = "100";
        int n = Integer.parseInt(s);
        System.out.println(n + 50);
    }
}
```

```output
150
```

The text became a number; the answer of `100 + 50`, `150`, printed.
:::

:::fix
Task: Fix the `Integer` comparison bug so comparing `200` and `200` prints `true`.
Hint: Replace `a == b` with `a.equals(b)`.
Why: `Integer` caches only `-128` to `127`, so `==` compares two distinct object references for `200` and prints `false`.
Expected: true
Code:
public class FixWrapperEq {
  public static void main(String[] args) {
    Integer a = 200;
    Integer b = 200;
    System.out.println(a == b);
  }
}
:::

## Interview Q&A

:::qa
What is a wrapper class?
---
A wrapper class makes a simple value an object. The wrapper of `int` is `Integer`, and of `double` is `Double`.
:::

:::qa
What are autoboxing and unboxing?
---
Making an `int` into an `Integer` is autoboxing, and making an `Integer` into an `int` is unboxing. Java does both by itself.
:::

:::qa
Why do we not match `Integer` values with `==`?
---
`Integer` is an object, so match the value with `equals()`. To make text into a number, use `Integer.parseInt("42")`.
:::

---
title: Operators
slug: operators
section: java-core
description: Operators compute new values from existing ones—covering integer division, remainder, precedence, short-circuiting, and increments.
tags: [operators, arithmetic, remainder]
template: concept
interview:
  prompt: "A bill split prints 33 instead of 33.33, a null check crashes, and i++ surprises the team. In 90 seconds: explain the operator rules behind all three."
  junior: "Integer division gives whole number, so 100/3 is 33. We can use double somewhere. For null check use && and it should be safe. i++ and ++i both increase i by one, so they are same."
  senior: "100/3 truncates toward zero to 33 because both operands are int; cast one to double for 33.33, and keep money in paise as long instead of comparing doubles with ==. && and || short-circuit, so x != null && x.isEmpty() never dereferences null, but swapping the order crashes. i++ returns the old value then increments, ++i increments first; I use parentheses over relying on precedence when mixing *, % and +."
---

## Why it matters

Storing values is not enough. You also need to calculate with them: a total, an average, money left over. And you need to check whether one number is bigger than another, or equal to it. Operators do this work. This chapter covers only the operators you will use every day.

### First, these 3 things

- A variable is a name that stores a value, like `17` in `a` (`int a = 17;`).
- The type says what kind of value it is: `int` whole number, `double` decimal, `boolean` only `true` (yes) or `false` (no).
- The program starts from `main` (write the class/main lines as they are); `System.out.println(...)` prints the answer on the screen.

## Definition

An operator is a symbol that works on values and makes a new value. `+` adds, `-` subtracts, `*` multiplies, `/` divides, and `%` gives what is left after division. Some operators compare two values and answer `true` or `false`. `=` puts a value in. `==` checks whether two values are equal. These two are different, and this is the most common confusion.

## How it works

First, the calculation operators. Say `a` holds `17` and `b` holds `5`:

| Code | Meaning | Answer |
| --- | --- | --- |
| `a + b` | Add | `22` |
| `a - b` | Subtract | `12` |
| `a * b` | Multiply | `85` |
| `a / b` | Divide | `3` |
| `a % b` | What is left over | `2` |

Stop at `a / b`. The real answer to `17 / 5` is `3.4`, but Java gave `3`. Why? Because `a` and `b` are both `int`. Division of two `int` values always gives an `int`. The decimal part is cut off. It is not rounded. If you want a decimal answer, write one number with a decimal: `17.0 / 5` gives `3.4`.

`a % b` does not mean percent. Divide `17` by `5`: `5` goes three times, that makes `15`, and `2` is left. That left-over `2` is the answer.

Now the comparison operators. Their answer is always `true` or `false`:

| Code | Meaning | Answer when `a = 17`, `b = 5` |
| --- | --- | --- |
| `a > b` | Is `a` bigger? | `true` |
| `a < b` | Is `a` smaller? | `false` |
| `a == b` | Are both equal? | `false` |
| `a != b` | Are both different? | `true` |

Fix the difference between `=` and `==`. `a = 5;` means put `5` into `a`. `a == 5` means check: does `a` hold `5`? One changes a value. The other only asks a question.

Last thing: increment. `count++` means increase the value of `count` by one. It is the short form of `count = count + 1;`.

:::check
Q: What will `System.out.println(10 / 4);` print?
- [ ] `2.5`
- [x] `2`
- [ ] `3`
Why: Both operands are `int`, so integer division truncates the decimal part.
:::

## Example

Now a full program. Match each line with the output.

```java Operators.java run
public class Operators {
        // small program, output is below
    public static void main(String[] args) {
        int a = 17;
        int b = 5;

        System.out.println(a + b);
        System.out.println(a - b);
        System.out.println(a * b);
        System.out.println(a / b);
        System.out.println(a % b);
        System.out.println(17.0 / 5);

        System.out.println(a > b);
        System.out.println(a == b);

        int count = 10;
        count++;
        System.out.println(count);
    }
}
```

```output
22
12
85
3
2
3.4
true
false
11
```

What each line means:

- `int a = 17;` and `int b = 5;` — two variables are created. `a` holds `17` and `b` holds `5`.
- `System.out.println(a + b);` — `17 + 5` is calculated and `22` prints. The values of `a` and `b` do not change.
- The next two lines print `12` from `17 - 5` and `85` from `17 * 5`.
- `System.out.println(a / b);` — both are `int`, so `3` prints. The decimal part is cut off.
- `System.out.println(a % b);` — the left-over part, `2`, prints.
- `System.out.println(17.0 / 5);` — one number has a decimal, so the full answer `3.4` prints.
- `System.out.println(a > b);` — `17` is bigger than `5`, so `true` prints.
- `System.out.println(a == b);` — `17` and `5` are not equal, so `false` prints.
- `int count = 10;` then `count++;` — `count` increases by one and becomes `11`.
- `System.out.println(count);` — `11` prints.

:::check
Q: What will `int i = 5; System.out.println(i++);` print?
- [x] `5`
- [ ] `6`
- [ ] `4`
Why: Post-increment (`i++`) returns the current value (`5`) first, then increments `i` to `6`.
:::

## Common mistakes

- Expecting `3.4` from `17 / 5`. Both are `int`, so the answer is `3`. For a decimal answer, write `17.0 / 5`.
- Writing `=` when you want to check. `a = 5` puts a value in. To check, write `a == 5`.
- Thinking `%` means percent. `%` gives what is left after division, like `2` from `17 % 5`.

## Summary

- `+`, `-`, `*`, `/`, and `%` are the calculation operators.
- Division of two `int` values gives an `int`. The decimal part is cut off.
- `%` gives what is left after division.
- A comparison operator answers `true` or `false`.
- `=` puts a value in, `==` checks equality, and `count++` increases a value by one.

## Practice

1. Try it yourself: take `int x = 20;` and `int y = 6;`. Print `x / y`, `x % y`, and `x > y`. Write the answers on paper first, then run the program and compare.

:::answer
```java TryOps.java run
public class TryOps {
    public static void main(String[] args) {
        // khud try wala program
        int x = 20;
        int y = 6;
        System.out.println(x / y);
        System.out.println(x % y);
        System.out.println(x > y);
    }
}
```

```output
3
2
true
```

The output comes on three lines: `3`, then `2`, then `true`. In `20 / 6` the decimal is cut, so the answer is `3`. `6` goes three times and `2` is left.
:::

:::fix
Task: Fix the integer division bug so this code prints `2.5`.
Hint: Make at least one operand a `double`, such as `10.0 / 4`.
Why: Dividing two `int` values performs integer division and truncates the decimal part.
Expected: 2.5
Code:
public class FixDivision {
  public static void main(String[] args) {
    System.out.println(10 / 4);
  }
}
:::

## Interview Q&A

:::qa
Why does `17 / 5` give `3` in Java?
---
Both numbers are `int`. Division of two `int` values gives an `int` and the decimal part is cut off. Writing `17.0 / 5` gives `3.4`.
:::

:::qa
What is the difference between `=` and `==`?
---
`=` puts a value in. `==` checks whether two values are equal and answers `true` or `false`.
:::

:::qa
What does the `%` operator do?
---
It gives what is left after division. The answer to `17 % 5` is `2`. Always use one `=` to put a value and two to check.
:::

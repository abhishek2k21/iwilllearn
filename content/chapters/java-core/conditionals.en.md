---
title: Conditionals
slug: conditionals
section: java-core
description: Conditionals branch execution—if/else tests boolean expressions, while switch jumps to discrete case labels.
tags: [if, else, switch]
template: concept
interview:
  prompt: "A student with 95 marks gets grade D, a classic switch runs two cases, and if (flag = true) always executes. In 90 seconds: explain all three and how you write conditionals defensively."
  junior: "Grade D comes because conditions are checked in order and 95 is greater than 40, so maybe we should use separate if statements. Switch runs all matching cases. flag = true sets value, that is normal assignment in condition."
  senior: "An else-if chain takes the first true branch, so the narrow check marks >= 75 must come before the broad marks >= 40, otherwise 95 stops at D and the merit branch is dead code. Java requires a boolean inside if, which saves us from if (age = 18), but if (flag = true) compiles because assignment yields a boolean; writing if (flag) removes the trap. Classic switch falls through without break, so I prefer arrow cases, case 1 -> ..., which never fall through. For validation I use early-return guard clauses, which keep the happy path flat instead of nesting five levels deep."
---

## Why it matters

A program has to decide. If marks are high, print `Pass`. If marks are low, print `Fail`. Both cannot run together. This decision is made with `if` and `else`.

### First, these 3 things

- A variable is a name that stores a value; `int` means a whole number, like `int age = 17;`.
- A comparison means comparing two values; its answer is only `true` or `false`.
- A program starts from `main` (write the class/`main` lines as they are); `System.out.println(...)` prints.

## Definition

A condition is a question whose answer is `true` or `false`, like `marks >= 50`. You write it in brackets after `if`. If the answer is `true`, the code inside the `{ }` of `if` runs. If it is `false`, that code is skipped and the `else` code runs. `else if` lets you check more conditions. Only the first `true` block runs.

## How it works

If age is 18 or more, you can vote. Otherwise, you cannot.

```java Vote.java run
public class Vote {
        // small program, output is below
    public static void main(String[] args) {
        int age = 20;
        if (age >= 18) {
            System.out.println("You can vote");
        } else {
            System.out.println("You cannot vote");
        }
    }
}
```

```output
You can vote
```

What each new line means:

- `int age = 20;` — the value `20` is stored in `age`.
- `if (age >= 18) {` — the condition is checked: is `20` equal to `18` or bigger? The answer is `true`.
- `System.out.println("You can vote");` — the condition was `true`, so this line ran.
- `} else {` — if the condition had been `false`, the code here would run. If `age` held `16`, `You cannot vote` would print.

Learn the comparison signs:

| Sign | Meaning | Example | Answer |
| --- | --- | --- | --- |
| `>` | Is bigger | `20 > 18` | `true` |
| `<` | Is smaller | `20 < 18` | `false` |
| `>=` | Bigger or equal | `18 >= 18` | `true` |
| `<=` | Smaller or equal | `17 <= 18` | `true` |
| `==` | Is it equal | `age == 20` | `true` |
| `!=` | Is not equal | `age != 20` | `false` |

One `=` puts a value in (`age = 20;`). Two `==` compares (`age == 20`). In a condition, write `==`.

You can check two conditions together. `&&` means both must be `true`. `||` means even one `true` is enough.

```java
if (age >= 18 && age <= 60) {
    System.out.println("You can work");
}
```

Here `age` must be between 18 and 60, so both parts must be true. In `age < 5 || age > 60`, one true part is enough.

:::check
Q: What does `int x = 15; if (x > 20) System.out.println("A"); else if (x > 10) System.out.println("B"); else System.out.println("C");` print?
- [ ] `A`
- [x] `B`
- [ ] `C`
Why: `15 > 20` is false, `15 > 10` is true, so `B` prints and the `else` branch is skipped.
:::

## Example

Now print a grade from marks with `else if`.

```java Grade.java run
public class Grade {
        // small program, output is below
    public static void main(String[] args) {
        int marks = 72;
        if (marks >= 90) {
            System.out.println("Grade A");
        } else if (marks >= 75) {
            System.out.println("Grade B");
        } else if (marks >= 50) {
            System.out.println("Grade C");
        } else {
            System.out.println("Fail");
        }
        if (marks >= 50 && marks < 90) {
            System.out.println("You passed, work harder");
        }
    }
}
```

```output
Grade C
You passed, work harder
```

What each line means:

- `int marks = 72;` — the value `72` is stored in `marks`.
- `if (marks >= 90)` — `72 >= 90` is false. `Grade A` is skipped.
- `else if (marks >= 75)` — `72 >= 75` is also false. `Grade B` is skipped.
- `else if (marks >= 50)` — `72 >= 50` is true. `Grade C` prints, and the `Fail` in `else` is skipped.
- `if (marks >= 50 && marks < 90)` — both parts are true, so the second line also prints.

Write the bigger condition first. If `marks >= 50` came first, even `95` marks would print `Grade C`.

:::check
Q: What happens if you forget `break;` in a classic `switch` case?
- [ ] A compile error
- [x] Execution falls through into the cases below it
- [ ] A runtime crash
Why: Without `break;`, control continues straight into subsequent `case` blocks until a `break` or the end of `switch`.
:::

## Common mistakes

- Writing one `=` in a condition. To compare, write `==`: `if (age == 18)`.
- Putting a semicolon at the end of the `if` line, like `if (age >= 18);`. Do not add it.
- Keeping the `else if` order wrong. Always write the bigger condition first.

## Summary

- The answer of a condition is only `true` or `false`.
- The `if` code runs when the condition is `true`; otherwise the `else` code runs.
- With `else if`, many conditions are checked one by one; only the first `true` block runs.
- `==` is for comparing, `=` is for putting a value in.
- In `&&` both conditions must be `true`; in `||` one `true` is enough.

## Practice

1. Try it yourself: set `int number = -5;`. Bigger than `0` prints `Positive`, equal to `0` prints `Zero`, otherwise `Negative`.

:::answer
```java NumberCheck.java run
public class NumberCheck {
    public static void main(String[] args) {
        // try-it-yourself program
        int number = -5;
        if (number > 0) {
            System.out.println("Positive");
        } else if (number == 0) {
            System.out.println("Zero");
        } else {
            System.out.println("Negative");
        }
    }
}
```

```output
Negative
```

Both conditions are false, so the `Negative` in `else` prints.
:::

:::fix
Task: Remove the stray semicolon after `if` so `score = 30` prints only `Done` and not `Pass`.
Hint: Delete the `;` right after `if (score >= 40)`.
Why: A semicolon right after `if (...)` ends the conditional as an empty statement, so the `{ ... }` block always runs.
Expected: Done
Code:
public class FixIf {
  public static void main(String[] args) {
    int score = 30;
    if (score >= 40); {
      System.out.println("Pass");
    }
    System.out.println("Done");
  }
}
:::

## Interview Q&A

:::qa
What is the difference between `=` and `==`?
---
One `=` puts a value into a variable, like `age = 20;`. Two `==` compares two values and gives `true` or `false`, like `age == 20`.
:::

:::qa
Why is order important in an `else if` chain?
---
It stops after the first `true` block runs. So `marks >= 90` is written before `marks >= 50`.
:::

:::qa
What is the difference between `&&` and `||`?
---
In `&&`, the answer is `true` only when both conditions are `true`. In `||`, the answer is `true` when even one condition is `true`.
:::

---
title: Switch expressions
slug: switch-expressions
section: java-core
description: Switch expressions use arrow syntax (->) and yield to return a single value without classic fall-through bugs.
tags: [switch, yield, enum]
template: concept
interview:
  prompt: "A classic switch falls through and sets the wrong status, and a value must be returned from each branch. In 90 seconds: arrow switch, yield and exhaustiveness."
  junior: "Use arrow switch so no break needed and no fall-through. Yield returns value from block. Add default always, compiler cannot check enum cases by itself."
  senior: "Arrow arms do not fall through, so each case is isolated and break bugs vanish; switch as an expression must produce a value on every path, with yield for block arms. Over an enum or sealed type the compiler checks exhaustiveness, so a new enum constant breaks compilation until handled, better than a silent default. Guard mixing colon and arrow styles in one switch, which does not compile."
---

## Why it matters

In the old `switch`, if you forget `break`, the code falls into the next case. No error comes either; the value quietly becomes wrong. The new switch expression gives one value and does not fall into the next case at all.

### First, these 3 things

- `switch` matches one value with many cases. The case that matches, that one runs.
- In `if-else`, a condition is checked and one path runs.
- Enum means a fixed list of values, like `MONDAY`, `TUESDAY`.

## Definition

A switch expression is that `switch` which returns one value. Return means giving a value back. In it, `->` is put after every case. The case that matches, only that runs. Falling into the next case, which is called fall-through, does not happen in it at all.

## How it works

`case 10, 9 -> "A";` means: if the value is `10` or `9`, the answer is `"A"`. Many values can be written together in one case.

Sometimes, if more than one line has to run in a case, make a `{ }` block. Inside the block, the answer is given with `yield`. `yield "B";` means: the answer of this switch is `"B"`. Note, `yield` works only inside a switch block. To come out of a method, `return` is still there.

A switch expression has to give a value in every case. So all cases should be covered. This is called exhaustiveness. On an `int`, `default` has to be put, because there are very many numbers. On an enum, if you write all enum values, there is no need for `default`. Tomorrow, if a new enum value is added, the compiler will give an error and you will have to write a new case. This is a good thing; the bug does not hide.

In one switch, the old `:` style and the new `->` style cannot be mixed. Choose one style.

:::check
Q: Why don't arrow cases (`case 1 -> "One";`) in a `switch` expression need `break;`?
- [ ] `->` exits the whole method
- [x] Arrow cases never fall through to the next branch
- [ ] `break` is only for loops
Why: The `->` syntax executes only the matching branch, eliminating accidental fall-through.
:::

|  | Old switch | Switch expression |
| --- | --- | --- |
| Gives a value | No, it only runs code | Yes, the answer goes into a variable |
| `break` | It has to be written in every case | Not needed in a `->` case |
| Fall-through | Happens on forgetting `break` | Does not happen in a `->` case |
| All cases | The compiler does not check | An answer for every value is necessary |

## Example

Now look at the full program. From `marks / 10`, `8` was made, so `case 8` ran and `yield` gave `"B"`.

```java SwitchDemo.java run
public class SwitchDemo {
    public static void main(String[] args) {
        // switch expression grade ki value deta hai
        int marks = 86;
        String grade = switch (marks / 10) {
            case 10, 9 -> "A";
            case 8 -> {
                System.out.println("grade ban raha hai");
                yield "B";
            }
            default -> "C";
        };
        System.out.println(grade);
    }
}
```

```output
grade ban raha hai
B
```

What each line means:

- `int marks = 86;` — marks are kept.
- `String grade = switch (marks / 10) {` — from `86 / 10`, `8` was made. The switch will match this `8` with the cases. The answer will go into `grade`.
- `case 10, 9 -> "A";` — if the value were `10` or `9`, the answer would be `"A"`. Here the value is `8`, so this case did not run.
- `case 8 -> {` — the value `8` matched; this block ran.
- `System.out.println("grade ban raha hai");` — first this line printed.
- `yield "B";` — the answer of the switch was decided as `"B"`. `"B"` went into `grade`.
- `default -> "C";` — if no case matched, the answer would be `"C"`. Here it was not needed.
- `};` — the switch closed. Note, there is a `;` at the end, because this is an expression.
- `System.out.println(grade);` — `B` printed.

:::check
Q: When using `switch` as an expression that returns a value, what does the compiler require?
- [ ] Nothing; unmatched values return `null`
- [x] All possible input values must be covered (exhaustive, usually with `default`)
- [ ] Unmatched values return `0`
Why: An expression must always produce a value, so the compiler enforces exhaustiveness.
:::

## Common mistakes

- Forgetting the `;` at the end of a switch expression. After `}`, put `;` for sure.
- Writing `return` in place of `yield` in a block case. The answer of a block is got from `yield`.
- Not putting `default` in an `int` switch. Every value should be covered, otherwise a compile error.
- Mixing the old `:` and the new `->` in one switch.

## Summary

- A switch expression returns one value.
- In a `->` case, fall-through does not happen. There is no need for `break`.
- Many values can be written in one case: `case 10, 9 ->`.
- In a block case, give the answer with `yield`.
- Cover all cases. On an `int`, put `default`.

## Practice

1. Try it yourself: keep `day = 6`. With a switch, give `"weekend"` on `6` or `7`, otherwise `"weekday"`. Print the answer.

:::answer
```java MySwitch.java run
public class MySwitch {
    public static void main(String[] args) {
        // khud try: day 6 hai, isliye weekend aayega
        int day = 6;
        String type = switch (day) {
            case 6, 7 -> "weekend";
            default -> "weekday";
        };
        System.out.println(type);
    }
}
```

```output
weekend
```

The value of `day` is `6`, so `case 6, 7` ran and `weekend` printed.
:::

:::fix
Task: Make the non-exhaustive `switch` expression complete so unmatched scores produce `C` and `C` prints.
Hint: Add `default -> "C";` after `case 8 -> "B";` to cover every remaining `int` value.
Why: A switch expression over `int` must produce a value on every path, so omitting `default` fails to compile.
Expected: C
Code:
public class FixSwitchExhaustive {
  public static void main(String[] args) {
    int marks = 72;
    String grade = switch (marks / 10) {
      case 10, 9 -> "A";
      case 8 -> "B";
    };
    System.out.println(grade);
  }
}
:::

## Interview Q&A

:::qa
How is a switch expression different from the old switch?
---
It returns one value and in a `->` case fall-through does not happen, so the bug of forgetting `break` does not come.
:::

:::qa
When is `yield` used?
---
When there is a `{ }` block in a case. Inside the block, the answer of the switch is given with `yield`.
:::

:::qa
What is exhaustiveness?
---
There should be an answer for every possible value. On an `int`, `default` is put. If all enum values are written, `default` is not needed.
:::

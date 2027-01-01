---
title: Project Marks Report
slug: marks-report
section: java-core
description: Read five marks, then print the total, average, highest, lowest, grade, and pass or fail for each subject.
tags: [project, arrays, loops, input]
template: concept
interview:
  prompt: "A marks report for 5 subjects shows lowest as 0, average loses its fraction, and 95 marks gets grade D. In 90 seconds: walk through how you structure this small program and fix each bug."
  junior: "Lowest starting from 0 is correct because marks cannot be negative. Average of integers is integer, fraction is not important. Grade D for 95 because first condition matched, we can add more conditions to fix."
  senior: "I split read, compute and print so logic is testable without typing input. Highest and lowest start from marks[0], not 0, because lowest initialized to 0 sticks there when all marks are positive. Average casts before dividing, (double) total / marks.length, so 437 over 5 gives 87.4, not 87; casting after integer division is too late. Grade checks run narrow to broad, >= 90 before >= 40, so 95 cannot land in D. I validate marks are 0 to 100 and print pass or fail per subject. Trade-off: an array fits exactly 5 subjects; a List handles a changing count."
---

## Why it matters

A student has marks in 4 subjects. You need the total, the average, and the grade. This work joins an array, a loop, and `if` together. This chapter joins all three in one small program.

### First, these 3 things

- An array holds many values in one name, like `int[] marks = {80, 90, 70};`. The first value is `marks[0]`.
- A `for` loop runs code again and again. In `for (int i = 0; i < 3; i++)`, `i` is first `0`, then `1`, then `2`.
- `if` checks a condition. If the condition is `true`, the `if` code runs; otherwise the `else` code runs.

## Definition

A marks report is not a new Java thing. It is a small program where three old things work together: keep the marks in an array, find the total with a loop, then decide the grade with `if`. For the average, divide the total by the number of subjects.

## How it works

First understand how the total is found. Start a variable `total` at `0`. The loop adds each mark to `total`, one by one. In the first round, `total` becomes `80`. In the second round, `80 + 90 = 170`. In the third, `240`, and in the fourth, `300`.

The average should be a decimal number, so we write `(double) total`. This means: treat `total` as a decimal number before dividing. If both numbers are `int`, Java cuts off the decimal part. The average of `300 / 4` will be `75.0`.

For the grade, conditions are checked from top to bottom. First `average >= 75` is checked. If it is `true`, the other conditions are not checked at all. That is why the bigger condition is always written first.

:::check
Q: To get the exact average of 5 integer marks, how should you divide `sum`?
- [ ] `sum / marks.length`
- [x] `(double) sum / marks.length`
- [ ] `marks.length / sum`
Why: Casting `sum` to `double` preserves the decimal part instead of truncating it with integer division.
:::

| Thing | How it is made | Example |
| --- | --- | --- |
| Total | Add each mark in a loop | `total = total + marks[i];` |
| Average | Divide the total by the number of subjects | `(double) total / marks.length` |
| Grade | Put an `if` condition on the average | `if (average >= 75)` |

## Example

Now look at the full program.

```java MarksReport.java run
public class MarksReport {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        int[] marks = {80, 90, 70, 60};
        int total = 0;
        for (int i = 0; i < marks.length; i++) {
            total = total + marks[i];
        }
        double average = (double) total / marks.length;
        System.out.println("Total: " + total);
        System.out.println("Average: " + average);
        if (average >= 75) {
            System.out.println("Grade: A");
        } else if (average >= 60) {
            System.out.println("Grade: B");
        } else {
            System.out.println("Grade: C");
        }
    }
}
```

```output
Total: 300
Average: 75.0
Grade: A
```

What each line means:

- `int[] marks = {80, 90, 70, 60};` — 4 marks are kept in one array. The value of `marks.length` is `4`.
- `int total = 0;` — the total starts at `0`. The loop will add marks to it.
- `for (int i = 0; i < marks.length; i++) {` — `i` goes from `0` to `3`, 4 rounds in all.
- `total = total + marks[i];` — in each round, one mark is added to the total. In the end, the total is `300`.
- `double average = (double) total / marks.length;` — `300` is divided by `4`. Because of `(double)`, the answer is `75.0`.
- `System.out.println("Total: " + total);` — text and number join with `+` and `Total: 300` prints.
- `if (average >= 75) {` — the average is `75.0`, the condition is `true`, so `Grade: A` prints. The `else if` and `else` do not run.

:::check
Q: When finding the maximum value in an array, what should `max` be initialized to?
- [ ] Always `0`
- [x] `marks[0]` (the first element)
- [ ] `marks.length`
Why: Starting at `marks[0]` works correctly even if all values in the array are negative.
:::

## Common mistakes

- Not starting `total` at `0`. Without a starting value, Java gives an error, because `total` has nothing in it yet.
- Forgetting `(double)` in the average. Dividing an `int` by an `int` cuts off the decimal part, so `301 / 4` gives `75`, not `75.25`.
- Writing the smaller grade condition first, like `average >= 60` first. Then even an average of `90` prints `B`, because the first condition itself becomes `true`.

## Summary

- Keep marks in an array, so a loop can read them one by one.
- Start `total` at `0` and add each mark in the loop.
- For the average, write `(double) total / marks.length`, so the decimal part is not cut off.
- Write grade conditions in order from big to small.
- In the end, print the total, the average, and the grade.

## Practice

1. Try it yourself: take `int[] marks = {50, 60, 70};`. Find the total with a loop, find the average, and print both.

:::answer
```java MyReport.java run
public class MyReport {
    public static void main(String[] args) {
        // khud try wala program
        int[] marks = {50, 60, 70};
        int total = 0;
        for (int i = 0; i < marks.length; i++) {
            total = total + marks[i];
        }
        double average = (double) total / marks.length;
        System.out.println("Total: " + total);
        System.out.println("Average: " + average);
    }
}
```

```output
Total: 180
Average: 60.0
```

The total is `180` and the average is `60.0`, because `180` is divided by `3`.
:::

:::fix
Task: Fix the integer division bug in the average calculation so it prints `82.5`.
Hint: Cast `sum` to `(double)` before dividing by `marks.length`.
Why: Dividing two `int` values truncates `.5` before assigning to `double`, producing `82.0` instead of `82.5`.
Expected: 82.5
Code:
public class FixMarksAvg {
  public static void main(String[] args) {
    int[] marks = {80, 75, 90, 85};
    int sum = 0;
    for (int m : marks) {
      sum += m;
    }
    double avg = sum / marks.length;
    System.out.println(avg);
  }
}
:::

## Interview Q&A

:::qa
Why do we use an array in a marks report?
---
All marks stay in one place. A loop can read them one by one, so finding the total is easy.
:::

:::qa
Why do we write `(double)` in the average?
---
`total` and `marks.length` are both `int`. Without `(double)`, the decimal part is cut off. With `(double)`, the average comes with decimals.
:::

:::qa
Why are grade conditions written from big to small?
---
Conditions are checked from top to bottom. If a small condition comes first, it becomes true even for a big average and the grade is wrong.
:::

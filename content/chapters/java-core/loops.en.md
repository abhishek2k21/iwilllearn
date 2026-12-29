---
title: Loops
slug: loops
section: java-core
description: Loops repeat a block while a condition holds—for manages a counter, while checks an event condition, and break/continue control flow.
tags: [for, while, loops]
template: concept
interview:
  prompt: "Printing 1 to 3 misses the 3, a while loop spins forever at 100 percent CPU, a sum resets every pass, and incrementing the index inside the body skips elements. In 90 seconds: trace the loop mechanics behind each bug."
  junior: "Loop missing 3 is because condition is less than, we should always use less than equal. While loop infinite means condition is wrong type. Sum inside loop is fine because it adds each time. Index increment in body makes loop faster."
  senior: "A for loop inits once, checks before each pass, then updates: i < 3 from 0 gives 0, 1, 2, right for 3 elements, while i <= length crashes. The while loop spins because the body never updates its variable, so the condition never turns false. Declaring sum inside the body recreates it at 0 each pass; accumulators live before the loop, and updating i in body and header skips elements. I use for for a known count, while for an event, do-while for one guaranteed pass, enhanced for when no index is needed, and break or continue sparingly."
---

## Why it matters

The same work has to be done again and again. To print 1 to 5 without a loop, you need five `println` lines. A loop runs the same code again and again.

### First, these 3 things

- A variable is a name that stores a value; after `int i = 1;`, `i = 2;` changes it.
- A comparison means comparing two values; its answer is only `true` or `false`, like `i <= 5`.
- `i++` means increase the value of `i` by 1; it is the same as writing `i = i + 1;`.

## Definition

A loop runs one piece of code again and again. Each time, the condition is checked first. If it is `true`, the code runs, then the condition is checked again. When it becomes `false`, the loop stops. If you know how many times to run, use `for`. If you stop based on a condition, use `while`.

## How it works

First, print 1 to 5 with a `for` loop.

```java Count.java run
public class Count {
        // small program, output is below
    public static void main(String[] args) {
        for (int i = 1; i <= 5; i++) {
            System.out.println(i);
        }
    }
}
```

```output
1
2
3
4
5
```

The `for` line has three parts. They are separated by semicolons `;`:

| Part | Meaning | When it runs |
| --- | --- | --- |
| `int i = 1` | `i` starts from `1` | Only once, at the very start |
| `i <= 5` | Condition: is `i` 5 or smaller | Every time, before the code runs |
| `i++` | Increase `i` by 1 | Every time, after the code runs |

`i` starts at `1`. `1 <= 5` is true, `1` prints, and `i++` makes `i` become `2`. In the same way `2`, `3`, `4`, `5` print. When `i` becomes `6`, `6 <= 5` is false and the loop stops.

The same work with `while`. It has only the condition; the start comes before it, `i++` inside it.

```java
int i = 1;
while (i <= 5) {
    System.out.println(i);
    i++;
}
```

- `int i = 1;` — `i` starts before the loop.
- `while (i <= 5) {` — if the condition is `true`, the code inside runs.
- `System.out.println(i);` — the current value of `i` prints.
- `i++;` — `i` increases by 1. This line is the most important.

Warning: if you forget `i++`, `i` stays `1`, the condition stays `true`, and the loop never stops. This is an infinite loop. Stop the program and check `i++`.

:::check
Q: What does `for (int i = 0; i < 3; i++) { System.out.print(i); }` print?
- [ ] `123`
- [x] `012`
- [ ] `0123`
Why: `i` starts at `0` and stops when `i < 3` becomes false at `3`, so it prints `0`, `1`, `2`.
:::

## Example

Now find the sum of 1 to 5. Sum means total.

```java Sum.java run
public class Sum {
        // small program, output is below
    public static void main(String[] args) {
        int sum = 0;
        for (int i = 1; i <= 5; i++) {
            System.out.println(i);
            sum = sum + i;
        }
        System.out.println("Sum: " + sum);
    }
}
```

```output
1
2
3
4
5
Sum: 15
```

What each line means:

- `int sum = 0;` — `sum` is created before the loop. The total collects here.
- `for (int i = 1; i <= 5; i++) {` — `i` runs from `1` to `5`, increasing by 1 each time.
- `System.out.println(i);` — `i` prints: `1`, `2`, up to `5`.
- `sum = sum + i;` — `i` is added to the old `sum` and put back into `sum`.
- `System.out.println("Sum: " + sum);` — after the loop, the total prints.

`sum` grows like this: `0`, then `1`, `3`, `6`, `10`, and finally `15`. So `Sum: 15` prints.

:::check
Q: When the condition is `false` from the start, how do `while` and `do-while` differ?
- [ ] Both run zero times
- [x] `while` runs zero times, while `do-while` runs at least once
- [ ] Both run once
Why: `do-while` executes the loop body first and checks the condition at the end.
:::

## Common mistakes

- Forgetting `i++` in a `while` loop. The condition stays `true` forever and the loop never stops. This is an infinite loop.
- Using the wrong sign, like `i < 5` for 1 to 5. Only 1 to 4 prints. Correct is `i <= 5`.
- Creating `sum` inside the loop. Every time, `sum` becomes `0` again. Create it before the loop.

## Summary

- A loop runs one piece of code again and again, as long as the condition is `true`.
- In a `for` loop, the start, the condition, and `i++` are in one line.
- In a `while` loop, there is only the condition; the start is written before it and `i++` inside it.
- Forgetting `i++` makes an infinite loop, which never stops.
- A variable that collects a total, like `sum`, is created before the loop.

## Practice

1. Try it yourself: print 5 to 1 in reverse with `while`. Start with `int i = 5;`, print each time, then write `i--;`. `i--` means decrease by 1.

:::answer
```java Countdown.java run
public class Countdown {
    public static void main(String[] args) {
        // try-it-yourself program
        int i = 5;
        while (i >= 1) {
            System.out.println(i);
            i--;
        }
    }
}
```

```output
5
4
3
2
1
```

`i` started at `5` and decreased by 1 after each print. When `i` became `0`, the condition `0 >= 1` became `false` and the loop stopped.
:::

:::fix
Task: Fix the off-by-one loop condition so the sum of 1 through 5 prints `15`.
Hint: `i < 5` stops at 4; change it to `i <= 5` to include 5.
Why: Using `<` instead of `<=` skips `5` and prints `10` instead of `15`.
Expected: 15
Code:
public class FixLoop {
  public static void main(String[] args) {
    int sum = 0;
    for (int i = 1; i < 5; i++) {
      sum += i;
    }
    System.out.println(sum);
  }
}
:::

## Interview Q&A

:::qa
What is the difference between a `for` loop and a `while` loop?
---
In `for`, the start, condition, and `i++` are in one line. In `while`, there is only the condition.
:::

:::qa
Why does an infinite loop happen?
---
When the condition never becomes `false`, the loop never stops. The most common reason is forgetting `i++` in a `while` loop, because then the value of `i` never changes and the condition stays `true` forever.
:::

:::qa
What is the difference between `i < 5` and `i <= 5` when `i` starts at `1`?
---
With `i < 5`, the loop runs for 1, 2, 3, 4, a total of 4 times. With `i <= 5`, the loop runs from 1 to 5, a total of 5 times.
:::

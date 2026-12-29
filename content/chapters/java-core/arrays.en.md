---
title: Arrays
slug: arrays
section: java-core
description: An array stores a fixed-size, 0-indexed row of same-type values under one variable name, with utilities in java.util.Arrays.
tags: [arrays, index, length]
template: concept
interview:
  prompt: "A marks array of 5 crashes in a loop, printing it shows [I@1a2b3c, and == says two identical arrays are different. In 90 seconds: explain each bug and when you would abandon the array for a List."
  junior: "Array index starts from 1, so loop should go till length. Printing array gives address because Java does not print values. == compares values but maybe types are different. List is always better than array, so we should never use array."
  senior: "Arrays are fixed-size and 0-indexed, so 5 marks live at indexes 0 to 4 and length is a field, not a method; i <= marks.length reads one slot past the end and throws ArrayIndexOutOfBoundsException, so the loop is i < marks.length. Printing the array shows its identity, so I use Arrays.toString, and == compares references, so content comparison needs Arrays.equals. New slots default to 0 or null. Trade-off: arrays are compact and fast for a known count like 5 subjects, but once the count is unknown or items are inserted and removed, ArrayList wins despite boxing overhead for objects."
---

## Why it matters

You have to store marks for five subjects. Without an array, you need five variables: `marks1`, `marks2`, and so on. In an array, all values come inside one name, and a loop prints them one by one.

### First, these 3 things

- A variable is a name that stores a value, and the type says what kind of value it is; in `int age = 17;`, the type is `int`.
- `int` means a whole number, without a decimal, like `17` or `80`.
- A `for` loop means running one piece of code again and again; in `for (int i = 0; i < 3; i++)`, `i` becomes `0`, then `1`, then `2`.

## Definition

An array holds many values inside one name, all of the same type, like all `int`. Every value has a number, called its index. The index starts from `0`, not `1`. The size is fixed when you create it; you cannot add a value later. `length` tells the total count.

## How it works

First, make a small array and look at its values.

```java Marks.java run
public class Marks {
        // small program, output is below
    public static void main(String[] args) {
        int[] marks = {80, 90, 70};
        System.out.println(marks[0]);
        System.out.println(marks[1]);
        System.out.println(marks.length);
    }
}
```

```output
80
90
3
```

What each new line means:

- `int[] marks = {80, 90, 70};` — an array named `marks` is created. `int[]` means: an array of `int` values. Inside the `{ }` there are three values: `80`, `90`, `70`.
- `System.out.println(marks[0]);` — `marks[0]` means the first value. The index starts from `0`, so `80` prints.
- `System.out.println(marks[1]);` — `marks[1]` means the second value, so `90` prints.
- `System.out.println(marks.length);` — `marks.length` means how many values there are in total. There are three values, so `3` prints. Notice, there are no brackets `()` after `length`.

Learn the table of index and value:

| Index | Value |
| --- | --- |
| `marks[0]` | `80` |
| `marks[1]` | `90` |
| `marks[2]` | `70` |

There are three values, but the last index is `2`, not `3`. This is because counting starts from `0`. The last index is always `length - 1`.

Changing a value is also easy. Writing `marks[1] = 95;` changes the second value from `90` to `95`. The size stays the same. Only the value changes.

:::check
Q: For `int[] a = new int[4];`, what is the last valid index of `a`?
- [ ] `4`
- [x] `3`
- [ ] `5`
Why: Array indices start at `0`, so an array of length `4` has valid indices `0, 1, 2, 3`.
:::

## Example

Now print all values with a loop.

```java PrintMarks.java run
public class PrintMarks {
        // small program, output is below
    public static void main(String[] args) {
        int[] marks = {80, 90, 70, 60};
        for (int i = 0; i < marks.length; i++) {
            System.out.println(marks[i]);
        }
    }
}
```

```output
80
90
70
60
```

What each line means:

- `int[] marks = {80, 90, 70, 60};` — an array of four values is created. The value of `marks.length` is `4`.
- `for (int i = 0; i < marks.length; i++) {` — `i` starts from `0`. The condition is `i < 4`. Each time, `i` increases by 1.
- `System.out.println(marks[i]);` — whatever `i` is, the value at that index prints.

Watch it step by step. At `i` `0`, `marks[0]`, that is `80`, prints. At `i` `1`, `marks[1]`, that is `90`, prints. At `i` `2`, `70` prints, and at `i` `3`, `60` prints. Then `i` becomes `4`. The condition `4 < 4` is `false`, and the loop stops.

One warning. Do not try to write `marks[4]`. The index is only from `0` to `3`. At `marks[4]`, the program stops with an error. The name of this error is `ArrayIndexOutOfBoundsException`. Its meaning is simple: the index went outside the range. That is why in the loop we write `i < marks.length`, not `i <= marks.length`.

:::check
Q: What does `int[] a = {1, 2}; int[] b = {1, 2}; System.out.println(a == b);` print?
- [ ] `true`
- [x] `false`
- [ ] `[1, 2]`
Why: `==` compares object references in memory, not array contents; use `Arrays.equals(a, b)` to compare elements.
:::

## Common mistakes

- Thinking the index starts from `1`. The first value is `marks[0]`. `marks[1]` is the second value.
- Writing `i <= marks.length` in the loop. In the last round, `i` becomes equal to the length and the index goes outside the range. The correct condition is `i < marks.length`.
- Writing `marks.length()` with brackets. In an array, there are no brackets after `length`. The correct form is `marks.length`.

## Summary

- An array holds many values inside one name, all of the same type.
- An array is created like this: `int[] marks = {80, 90, 70};`.
- The index starts from `0`; the first value is `marks[0]`.
- `marks.length` gives the total count of values, without brackets.
- Writing `i < marks.length` in the loop prints all values safely.

## Practice

1. Try it yourself: create `int[] prices = {10, 20, 30};`. Put a `for` loop and print all three prices, one on each line. Use `prices.length` in the condition.

:::answer
```java Prices.java run
public class Prices {
    public static void main(String[] args) {
        // try-it-yourself program
        int[] prices = {10, 20, 30};
        for (int i = 0; i < prices.length; i++) {
            System.out.println(prices[i]);
        }
    }
}
```

```output
10
20
30
```

`i` became `0`, `1`, `2` and all three values printed. As soon as `i` became `3`, the condition `3 < 3` became `false` and the loop stopped.
:::

:::fix
Task: Fix the out-of-bounds array index so the last mark `90` is printed.
Hint: A 3-element array has valid indices `0, 1, 2`, not `3`.
Why: Zero-based indexing puts the last element of a 3-item array at `marks[2]`.
Expected: 90
Code:
public class FixArray {
  public static void main(String[] args) {
    int[] marks = {70, 80, 90};
    System.out.println(marks[3]);
  }
}
:::

## Interview Q&A

:::qa
Why does an array index start from `0`?
---
In Java, the first index of an array is always `0`. So an array of three values has indexes `0`, `1`, `2`, and the last index is `length - 1`.
:::

:::qa
What does `marks.length` give?
---
It gives the total count of values in the array. There are no brackets `()` after it.
:::

:::qa
When does `ArrayIndexOutOfBoundsException` come?
---
When the index is outside the range, like trying to read `marks[4]` in an array of four values. Writing `i < marks.length` in the loop avoids this error.
:::

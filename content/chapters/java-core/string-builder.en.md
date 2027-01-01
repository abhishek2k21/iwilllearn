---
title: StringBuilder
slug: string-builder
section: java-core
description: StringBuilder provides a mutable character buffer so loops can assemble text in place without allocating a new String every pass.
tags: [stringbuilder, stringbuffer, append]
template: concept
interview:
  prompt: "Building a report with += in a loop over 100k rows is slow, and someone suggests StringBuffer everywhere. In 90 seconds: explain the buffer, capacity and thread-safety trade-off."
  junior: "String is immutable so plus in loop makes many objects; StringBuilder appends in same buffer. StringBuffer is synchronized version, use it to be safe in all code."
  senior: "Each += creates a new String copying prior text, so 100k rows trend quadratic; StringBuilder appends into one mutable char buffer, growing capacity roughly by doubling, making length versus capacity distinct. Presize when size is known to avoid copies. StringBuffer adds synchronized methods most code does not need since builders are usually thread-confined; guard by never sharing one builder across threads without locking."
---

## Why it matters

Sometimes text is made in pieces: first a name, then a sign, then a number. If text is joined again and again in a loop, `String` makes new text every time. `StringBuilder` keeps changing text in one place, so it is fast and clean.

### First, these 3 things

- `String` is immutable: old text does not change, work like `trim()` gives new text.
- A method is a ready-made piece of work that runs with a name and brackets, like `name.length()`.
- Text and number join with `+`, like `"Total: " + total`.

## Definition

`StringBuilder` is a changing place for making text. `append(...)` joins text at the end. `insert(...)` puts text in the middle. `delete(...)` removes one part. When the work is done, `toString()` gives the final `String`. Opposite to `String`, here the old text itself changes; new text is not made.

## How it works

To make a `StringBuilder`, write `new StringBuilder()`. `new` means: make a new thing. Empty brackets mean the text is empty at the start. If you want starting text, write `new StringBuilder("Java")`.

| Work | What it does |
| --- | --- |
| `append("Rahul")` | Joins `Rahul` at the end |
| `append(90)` | Joins the number `90` at the end |
| `insert(0, "Name: ")` | Puts text at index `0`, that is, at the very start |
| `delete(0, 6)` | Removes letters from index `0` to `5` |
| `reverse()` | Turns all letters around |
| `length()` | Gives how many letters there are now |
| `toString()` | Gives the final text as a `String` |

In `delete(0, 6)` also, the end index is not included, just like `substring`. In all, 6 letters from index `0` to `5` are removed.

:::check
Q: Why use `StringBuilder` instead of `String +` when joining text 10,000 times inside a loop?
- [ ] `StringBuilder` is automatically thread-safe
- [x] `StringBuilder` mutates one buffer instead of allocating a new `String` on every iteration
- [ ] `String +` does not compile inside loops
Why: `String +` allocates a new object each iteration (`O(n^2)`), while `StringBuilder.append()` runs in `O(n)` time.
:::

## Example

Now look at the full program. First the name and marks are joined, then `Name: ` is put at the start, then that same part is removed.

```java BuildText.java run
public class BuildText {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        StringBuilder sb = new StringBuilder();
        sb.append("Rahul");
        sb.append(" - ");
        sb.append(90);
        System.out.println(sb.toString());
        sb.insert(0, "Name: ");
        System.out.println(sb.toString());
        sb.delete(0, 6);
        System.out.println(sb.length());
        StringBuilder word = new StringBuilder("Java");
        word.reverse();
        System.out.println(word.toString());
    }
}
```

```output
Rahul - 90
Name: Rahul - 90
10
avaJ
```

What each line means:

- `StringBuilder sb = new StringBuilder();` — an empty text-making place is made, named `sb`.
- `sb.append("Rahul");` — the text is now `Rahul`.
- `sb.append(" - ");` — the text is now `Rahul - `.
- `sb.append(90);` — the number also joins. The text is now `Rahul - 90`.
- `System.out.println(sb.toString());` — `Rahul - 90` prints.
- `sb.insert(0, "Name: ");` — `Name: ` goes in at the very start. The text is now `Name: Rahul - 90`.
- `System.out.println(sb.toString());` — `Name: Rahul - 90` prints.
- `sb.delete(0, 6);` — the first 6 letters, that is `Name: `, are removed. The text is `Rahul - 90` again.
- `System.out.println(sb.length());` — `Rahul - 90` has 10 letters, so `10` prints.
- `StringBuilder word = new StringBuilder("Java");` — a second builder is made with the text `Java`.
- `word.reverse();` — the letters turn around: `avaJ`.
- `System.out.println(word.toString());` — `avaJ` prints.

:::check
Q: What does `StringBuilder sb = new StringBuilder("ab"); sb.append("cd").reverse(); System.out.println(sb);` print?
- [ ] `abcd`
- [x] `dcba`
- [ ] `ba`
Why: `append("cd")` produces `"abcd"`, and `reverse()` reverses the same `StringBuilder` in place to `"dcba"`.
:::

### String, StringBuilder, and StringBuffer — which one when

All three hold text. The difference is what happens when the text changes:

| | String | StringBuilder | StringBuffer |
|---|---|---|---|
| Can it change? | No, every `+` makes a new object | Yes, the same buffer changes | Yes, the same buffer changes |
| Thread-safe? | Yes (it never changes) | No | Yes, every method is `synchronized` |
| Speed | Slow in a loop | Fastest | Slower than StringBuilder |
| When to use | Normal text, names, messages | Joining text in a loop | Almost never |

`StringBuffer` is the old class. Its methods run one at a time (`synchronized`), so two threads using it together do not corrupt the text. But in real code one builder is used by one thread, so that safety costs speed for nothing — that is why `StringBuilder` is the one used today.

```java BufferDemo.java run
// StringBuffer aur StringBuilder: output ek, speed alag
public class BufferDemo {
    public static void main(String[] args) {
        StringBuffer buf = new StringBuffer("Namaste");
        buf.append(" Rahul");
        System.out.println(buf.toString());
        StringBuilder sb = new StringBuilder("Namaste");
        sb.append(" Rahul");
        System.out.println(sb.toString());
    }
}
```

Output:

```text
Namaste Rahul
Namaste Rahul
```

Both print the same. If asked in an interview, say: "StringBuffer is thread-safe but slow; StringBuilder is faster and is what we normally use."

## Common mistakes

- Trying to save the result of `sb.append("Rahul")` in a variable. There is no need; `sb` itself changes.
- Forgetting `toString()` when the final text is needed, like `String s = sb;`. The correct way is `String s = sb.toString();`.
- Making a `StringBuilder` even to join one or two texts. For small work, `"Name: " + name` is enough. Use `StringBuilder` when text is made in a loop or in many pieces.

## Summary

- `StringBuilder` is changing text; with `append`, the same text changes.
- An empty builder is made with `new StringBuilder()`.
- `insert` joins in the middle, `delete` removes a part, `reverse` turns it around.
- For the final `String`, use `toString()`.
- To join text in a loop, use `StringBuilder`, not `+` on a `String`.

## Practice

1. Try it yourself: make a `StringBuilder`. Append `"Patna"`, then `" - "`, then `800001` to it. Print `toString()`.

:::answer
```java MyBuilder.java run
public class MyBuilder {
    public static void main(String[] args) {
        // khud try wala program
        StringBuilder sb = new StringBuilder();
        sb.append("Patna");
        sb.append(" - ");
        sb.append(800001);
        System.out.println(sb.toString());
    }
}
```

```output
Patna - 800001
```

The three pieces joined one after another, so `Patna - 800001` printed.
:::

:::fix
Task: Fix the `StringBuilder` constructor call so it prints `50 marks`.
Hint: `new StringBuilder(50)` creates an empty buffer with capacity `50`; pass `"50"` as a `String` instead.
Why: Passing an `int` to `new StringBuilder(int)` sets the initial capacity, not the starting text.
Expected: 50 marks
Code:
public class FixBuilderInit {
  public static void main(String[] args) {
    StringBuilder sb = new StringBuilder(50);
    sb.append(" marks");
    System.out.println(sb);
  }
}
:::

## Interview Q&A

:::qa
What is the difference between `String` and `StringBuilder`?
---
The text of a `String` does not change; every work gives new text. In `StringBuilder`, the same text changes, like `append` joins text at the end.
:::

:::qa
Why do we use `StringBuilder` to join text in a loop?
---
Using `+` on a `String` makes new text every time. In `StringBuilder`, the same text grows, so it is the right choice in a loop.
:::

:::qa
How do we get the final `String`?
---
When the work is done, run `toString()`. It gives the text of the `StringBuilder` as a `String`.
:::

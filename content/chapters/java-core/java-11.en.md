---
title: "Java 11 strings"
slug: java-11
section: java-core
description: "Java 11 added isBlank, strip, and lines to handle whitespace-only input, Unicode trimming, and line streams cleanly."
tags: ["java-11", "isBlank", "strip"]
code: java
template: concept
interview:
  prompt: "Validation with !s.isEmpty() lets a string of spaces through, trim() leaves a Unicode space behind, and lines() counting surprises the team. In 90 seconds: what did Java 11 add here and which method belongs where?"
  junior: "isEmpty and isBlank are same, both check string has nothing. trim removes all spaces from both ends, Unicode space is also space so it will remove. lines() splits and count includes last empty line always."
  senior: "isEmpty checks length zero, so two spaces pass it; isBlank checks that every character is whitespace, which is what form validation actually wants, though a null check is still needed first. trim only removes characters up to U+0020, so a Unicode space like U+2003 survives; strip is Unicode-aware and removes it. lines() returns a stream split on line terminators, handling CRLF as one break and not inventing a trailing empty line. Trade-off: these are small methods, but choosing the Unicode-correct one matters the moment input comes from real users pasting text instead of ASCII test data."
---

## Why it matters

If a user sends a form by pressing only space, the name is empty, but to Java it does not look empty. Empty space stuck at the edges also spoils data. Java 11 gave some new methods in `String` that do this work in a clean way.

### First, these 3 things

- A `String` is a group of letters. `"Java"` is a string.
- `isEmpty()` tells whether the string's length is `0` or not.
- A method is called with a dot, like `name.isEmpty()`.

## Definition

Java 11 is a version of Java that came in 2018. In it, new methods joined the `String` class: `isBlank()`, `strip()`, `stripLeading()`, `stripTrailing()`, and `lines()`. Blank means empty or having only empty space. Strip means removing the empty space at the edges.

## How it works

`isEmpty()` sees only the length. The length of `"   "` is `3`, so `isEmpty()` gives `false`, although there is nothing inside. `isBlank()` checks every character: if all are empty space, then `true`. This is the right one for form validation. Validation means checking whether input is right or not. Remember one thing: if the string is `null`, `isBlank()` will also give an error. Do the `null` check separately first.

`trim()` is the old method. It removes only those characters whose code is `U+0020` or smaller. A Unicode space, like `U+2003`, it leaves behind. Unicode is the system that gives a number to all characters of the world. `strip()` understands Unicode, so it removes that space too. In new code, use `strip()`.

`lines()` breaks the string line by line and gives a stream. A stream means a flow of values, on which work like `count()` can run. `lines()` treats `\r\n` as one line break, and does not make an empty line at the end. So the lines of `"a\nb\n"` are `2`, not `3`.

More also came in Java 11: with `var`, Java itself understands the type of a local variable, a one-file program runs directly with `java Main.java`, and with `java.net.http.HttpClient`, an HTTP request goes without an outside library.

The difference at a glance:

| Method | What it sees or removes | Result on the example |
|---|---|---|
| `isEmpty()` | Only whether the length is `0` | `false` on `"   "`, because the length is `3` |
| `isBlank()` | Whether all characters are empty space | `true` on `"   "`; the right one for form validation |
| `trim()` | Edge characters whose code is `U+0020` or smaller | The Unicode space `U+2003` stays behind |
| `strip()` | Unicode empty space at the edges too | `U+2003` is also removed; use this in new code |

:::check
Q: What do `"   ".isBlank()` and `"   ".isEmpty()` give?
- [ ] Both `true`
- [x] `isBlank()` `true`, `isEmpty()` `false`
- [ ] Both `false`
Why: The length is `3`, so `isEmpty()` is `false`, but all characters are empty space, so `isBlank()` is `true`.
:::

## Example

Now look at the full program. The difference of a space string and a Unicode space, both will be seen clearly.

```java Java11Demo.java run
public class Java11Demo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        String name = "   ";
        System.out.println(name.isBlank());
        System.out.println(name.isEmpty());
        String city = "\u2003Java\u2003";
        System.out.println("[" + city.strip() + "]");
        System.out.println("[" + city.trim() + "]");
        String text = "a\nb\n";
        System.out.println(text.lines().count());
    }
}
```

```output
true
false
[Java]
[ Java ]
2
```

What each line means:

- `String name = "   ";` — in the name there are only three spaces.
- `System.out.println(name.isBlank());` — all is empty space, so `true` was printed.
- `System.out.println(name.isEmpty());` — the length is `3`, not `0`, so `false` was printed.
- `String city = "\u2003Java\u2003";` — on both edges of `Java` there is the Unicode space `U+2003`.
- `System.out.println("[" + city.strip() + "]");` — `strip()` removed the Unicode space too. `[Java]` was printed.
- `System.out.println("[" + city.trim() + "]");` — `trim()` left that space, so empty space was seen at the edges.
- `String text = "a\nb\n";` — there are two lines; at the end also there is a line break.
- `System.out.println(text.lines().count());` — the lines are `2`. No empty line was made from the last line break.

:::check
Q: In Java 11, what came for sending an HTTP request without an outside library?
- [x] `java.net.http.HttpClient`
- [ ] `String.lines()`
- [ ] `var`
Why: In Java 11, `HttpClient` came inside the standard library, so a separate library is no longer necessary.
:::

## Common mistakes

- Using `isEmpty()` in a form check. A space name will pass. Use `isBlank()`.
- Forgetting the `null` check. On `null`, `isBlank()` will also give `NullPointerException`.
- Writing `trim()` in new code. A Unicode space will stay. Use `strip()`.
- Adding a last empty line in the count of `lines()`. It is not made at all.

## Summary

- `isBlank()` treats a space-only string also as empty. `isEmpty()` sees only the length.
- `strip()` removes Unicode space too. `trim()` is old and leaves that space.
- `lines()` breaks line by line and does not make a last empty line.
- In Java 11, `var`, running `java Main.java` directly, and `HttpClient` also came.
- Always do the `null` check separately.

## Practice

1. Try it yourself: take `String input = "  Delhi  ";`. Print `input.isBlank()`, then print `"[" + input.strip() + "]"`.

:::answer
```java StripDemo.java run
public class StripDemo {
    public static void main(String[] args) {
        // khud try wala program
        String input = "  Delhi  ";
        System.out.println(input.isBlank());
        System.out.println("[" + input.strip() + "]");
    }
}
```

```output
false
[Delhi]
```

Inside there is `Delhi`, so `isBlank()` came `false`. `strip()` removed the edge spaces, so `[Delhi]` was printed.
:::

:::fix
Task: Catch the space-only `"   "` input so `REJECTED` is printed.
Hint: Write `name.isBlank()` in place of `name.isEmpty()`.
Why: `isEmpty()` sees length `3` and gives `false`, so the wrong input gets accepted.
Expected: REJECTED
Code:
public class FixJava11 {
  public static void main(String[] args) {
    String name = "   ";
    if (name.isEmpty()) {
      System.out.println("REJECTED");
    } else {
      System.out.println("ACCEPTED");
    }
  }
}
:::

## Interview Q&A

:::qa
What is the difference between `isBlank()` and `isEmpty()`?
---
`isEmpty()` checks only length `0`. `isBlank()` checks whether all characters are empty space or the string is empty.
:::

:::qa
What is the difference between `strip()` and `trim()`?
---
`trim()` removes only characters up to `U+0020`. `strip()` removes Unicode space too, so in new code that is the right one.
:::

:::qa
What does `lines()` do?
---
It breaks the string line by line and gives a stream. `\r\n` is one line break and no empty line is made at the end.
:::

---
title: Strings
slug: strings
section: java-core
description: String is an immutable object for text—literals and interned strings live in the String pool, and text is compared with equals(), never ==.
tags: [string, equals, immutability]
template: concept
interview:
  prompt: "Two equal-looking strings fail ==, a password check uses ==, and text keeps changing in a loop. In 90 seconds: explain immutability, the pool and correct comparison."
  junior: "String is immutable and literals go to pool, so == works for literals. For user input use equals. Changing string in loop creates new strings, but compiler optimizes it fully."
  senior: "Strings are immutable, so every modification creates a new object; that enables safe sharing and pool reuse of literals, which is why == sometimes appears to work. == compares references, equals compares content, so input, database or new String values must use equals, e.g. a login token. Trade-off: immutability costs copies in loops, so use StringBuilder there; guard intern() abuse, which can bloat the pool."
---

## Why it matters

Name, city, email — all of this is text. Cleaning text, making letters capital, and matching text with other text is daily work. This chapter teaches the most used `String` work.

### First, these 3 things

- `String` holds text, in double quotes, like `String name = "Rahul";`. The `S` in `String` is capital.
- A variable value changes with `=`, like `age = 18;`. The type is not written again.
- `System.out.println(...)` prints the thing inside the brackets.

## Definition

`String` is for text. Once a `String` is made, its letters cannot be changed. This is called immutable, which means "cannot be changed". `trim()` or `toUpperCase()` do not change the old text. They make new text and give it back. The new text must be saved in a variable.

## How it works

Learn some work. After each one there are brackets `()`, because these are methods. A method means a ready-made piece of work that runs when you write its name.

| Work | What it does | Example |
| --- | --- | --- |
| `length()` | Gives the count of letters | `"Rahul".length()` is `5` |
| `trim()` | Removes spaces from both ends | `"  Rahul  ".trim()` is `"Rahul"` |
| `toUpperCase()` | Makes all letters capital | `"Rahul"` becomes `"RAHUL"` |
| `equals(...)` | Checks if the other text is exactly the same | `clean.equals("Rahul")` |
| `equalsIgnoreCase(...)` | Matches ignoring capital and small letters | `"Rahul"` and `"rahul"` are the same |
| `substring(0, 3)` | Cuts out one part and gives it | `"Rahul"` becomes `"Rah"` |

In `substring(0, 3)`, the first number is the start and the second number is the end. The letter at the end is not included. So letters at index `0`, `1`, `2` came: `R`, `a`, `h`.

To match text, always use `equals()`. `==` does not match text; it checks something else, so its answer can be right sometimes and wrong sometimes.

:::check
Q: What does `String s = "java"; s.toUpperCase(); System.out.println(s);` print?
- [ ] `JAVA`
- [x] `java`
- [ ] Compile error
Why: `String` is immutable, so `toUpperCase()` returns a new `String` without changing `s`.
:::

## Example

Now look at the full program. The name has spaces at both ends, and it is cleaned and printed.

```java NameText.java run
public class NameText {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        String raw = "  Rahul  ";
        String clean = raw.trim();
        String upper = clean.toUpperCase();
        System.out.println(raw.length());
        System.out.println(clean);
        System.out.println(upper);
        System.out.println(clean.equals("Rahul"));
        System.out.println(clean.equalsIgnoreCase("rahul"));
        System.out.println(clean.substring(0, 3));
    }
}
```

```output
9
Rahul
RAHUL
true
true
Rah
```

What each line means:

- `String raw = "  Rahul  ";` — the text has 2 spaces at the start and 2 at the end.
- `String clean = raw.trim();` — `trim()` removed the spaces and gave new text `"Rahul"`, saved in `clean`. `raw` is still the old one.
- `String upper = clean.toUpperCase();` — new text `"RAHUL"` was made and saved in `upper`.
- `System.out.println(raw.length());` — `raw` has 2 spaces + 5 letters + 2 spaces = `9`, so `9` prints. Notice, there are brackets after `length()`.
- `System.out.println(clean);` — the clean name `Rahul` prints.
- `System.out.println(upper);` — `RAHUL` prints.
- `System.out.println(clean.equals("Rahul"));` — both texts are exactly the same, so `true` prints.
- `System.out.println(clean.equalsIgnoreCase("rahul"));` — capital and small letters are ignored, so `true` prints.
- `System.out.println(clean.substring(0, 3));` — letters from index `0` to `2`, that is `Rah`, print.

:::check
Q: How should you compare the text content of two `String` objects?
- [ ] `a == b`
- [x] `a.equals(b)`
- [ ] `a = b`
Why: `==` compares object references in memory, whereas `.equals()` compares the actual characters.
:::

## Common mistakes

- Writing only `raw.trim();` and not saving the new text. `raw` stays old. The correct way is `raw = raw.trim();` or making a new variable.
- Writing `==` to match text, like `clean == "Rahul"`. The correct way is `clean.equals("Rahul")`.
- Writing `length` without brackets. In an array it is `marks.length`, but in a `String` it is `name.length()`, with brackets.

## Summary

- `String` is immutable: old text does not change, every work gives new text.
- Always save the new text in a variable, like `String clean = raw.trim();`.
- `length()` counts letters, `trim()` removes spaces, `toUpperCase()` makes letters capital.
- Use `equals()` to match text, not `==`.
- In `substring(0, 3)`, the end index is not included.

## Practice

1. Try it yourself: take `String city = "  patna  ";`. Clean it with `trim()`, then print it with `toUpperCase()`. Also print the `length()` of the clean text.

:::answer
```java MyCityText.java run
public class MyCityText {
    public static void main(String[] args) {
        // khud try wala program
        String city = "  patna  ";
        String clean = city.trim();
        System.out.println(clean.toUpperCase());
        System.out.println(clean.length());
    }
}
```

```output
PATNA
5
```

The clean text is `patna`, in capital letters `PATNA`, and its length is `5`.
:::

:::fix
Task: Fix the `String` immutability bug so this program prints `JAVA`.
Hint: Assign the result back with `s = s.toUpperCase();`.
Why: `String` is immutable; `toUpperCase()` returns a new `String` and leaves the original unchanged.
Expected: JAVA
Code:
public class FixStringUpper {
  public static void main(String[] args) {
    String s = "java";
    s.toUpperCase();
    System.out.println(s);
  }
}
:::

## Interview Q&A

:::qa
What does it mean that `String` is immutable?
---
Once text is made, it does not change. `trim()` or `toUpperCase()` do not change the old text; they make new text and give it back.
:::

:::qa
Why do we not use `==` to match text?
---
`==` does not match the letters of the text. Use `equals()` to match text, like `clean.equals("Rahul")`.
:::

:::qa
Which letters come in `substring(0, 3)`?
---
The letters at index `0`, `1`, and `2` come. The end index `3` is not included. So `"Rahul".substring(0, 3)` gives `"Rah"`.
:::

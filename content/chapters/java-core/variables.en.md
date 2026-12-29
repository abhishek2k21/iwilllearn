---
title: Variables and Types
slug: variables
section: java-core
description: A variable is a named memory slot with a declared type that controls what values it can store and how it behaves.
tags: [variables, types, int, string]
template: concept
interview:
  prompt: "An int counter overflows, a byte assignment fails, and a String variable is confused with the object. In 90 seconds: types, ranges and primitive vs reference."
  junior: "Variable is named memory slot with type. Int is big enough for counters. String variable holds text directly like int holds number, and assignment copies the text."
  senior: "Declared type fixes size and range: int tops at 2,147,483,647, so a counter past that wraps negative; use long for ids and money paise. Primitives hold the value in the slot, references hold an address to a heap object, so assigning a String copies the reference, not the text. Guard narrowing: byte b = 200 fails without cast, and double money accumulates rounding, so choose types by range and exactness."
---

## Why it matters

A program must remember values: a name, an age, marks. Give each value a name, then use the value through that name and change it when needed. That is a variable. This chapter teaches only the five types you will use every day.

### First, these 3 things

- A program starts from `main` inside `public class Name { ... }`; write the `main` line as it is for now and put your code between its `{ }`.
- `System.out.println(...)` prints what is inside the brackets on the screen, on a new line.
- Every statement (one line that does one job) ends with a semicolon `;`.

## Definition

A variable is a name that stores one value. When you create a variable, you write the type first, then the name, then the value after `=`. The type says what kind of value it will hold: a whole number, a decimal number, true or false, one letter, or text. Once the type is fixed, only a value of that type can go into the variable. The value can change later. The type cannot.

## How it works

Learn five types. These are all you need for now:

| Type | What it stores | Example |
| --- | --- | --- |
| `int` | Whole number, no decimal | `int age = 17;` |
| `double` | Number with a decimal | `double marks = 87.5;` |
| `boolean` | Only `true` or `false` | `boolean passed = true;` |
| `char` | One letter, in single quotes | `char grade = 'A';` |
| `String` | Text, in double quotes | `String name = "Rahul";` |

The line that creates a variable has four parts. In `int age = 17;`, `int` is the type. `age` is the name. `=` means put the value in. `17` is the value. The line ends with `;`.

Notice: `String` has a capital `S`. The other four types are in small letters. A `char` value goes in single quotes, like `'A'`. A `String` value goes in double quotes, like `"Rahul"`. A `boolean` can hold only two values: `true` or `false`. No quotes are used.

Changing a value is easy. Write the name, write `=`, write the new value. Do not write the type again.

```java
age = 18;
```

After this line, `age` holds `18`, not `17`. The old value is gone.

:::check
Q: Why is the trailing `L` required in `long views = 3_000_000_000L;`?
- [ ] Every `long` variable must end with `L`
- [x] Without `L`, Java treats the literal as `int`, which is out of range above 2.14 billion
- [ ] `L` makes execution faster
Why: Integer literals default to `int`, so values beyond `int` range need the `L` suffix to be parsed as `long`.
:::

## Example

Now a full program. All five types together, then one value changed and printed.

```java Variables.java run
public class Variables {
        // small program, output is below
    public static void main(String[] args) {
        String name = "Rahul";
        int age = 17;
        double marks = 87.5;
        boolean passed = true;
        char grade = 'A';

        System.out.println(name);
        System.out.println(age);
        System.out.println(marks);
        System.out.println(passed);
        System.out.println(grade);

        age = 18;
        System.out.println(age);
    }
}
```

```output
Rahul
17
87.5
true
A
18
```

What each line means:

- `String name = "Rahul";` — a variable named `name` is created and the text `Rahul` is put in it.
- `int age = 17;` — the whole number `17` is put in `age`.
- `double marks = 87.5;` — the decimal number `87.5` is put in `marks`.
- `boolean passed = true;` — `true` is put in `passed`.
- `char grade = 'A';` — one letter, `A`, is put in `grade`.
- `System.out.println(name);` — there are no quotes here, so the value inside `name`, which is `Rahul`, is printed. With quotes, the word `name` would print.
- The other four `println` lines also print the value of their variable, in the same order.
- `age = 18;` — the value of `age` changes from `17` to `18`. The type is not written again.
- `System.out.println(age);` — now `18` prints, because the value has changed.

Fix this one point: when printing, write the variable name without quotes. With quotes, Java treats it as text and prints the name itself.

:::check
Q: What does `int x = 5; x = x + 3; System.out.println(x);` print?
- [ ] `5`
- [x] `8`
- [ ] Compile error
Why: `x` starts at `5`, and `x = x + 3` overwrites it with `8`.
:::

## Common mistakes

- Putting a value of the wrong type, like `int age = "17";`. The `17` in quotes is text, not a number. The correct line is `int age = 17;`.
- Writing the type again when changing a value, like `int age = 18;` a second time. This gives an error. The correct line is only `age = 18;`.
- Using double quotes for `char` or single quotes for `String`. The correct forms are `char grade = 'A';` and `String name = "Rahul";`.

## Summary

- A variable is a name that stores one value.
- To create a variable, write the type, the name, `=`, and the value.
- `int`, `double`, `boolean`, `char`, and `String` are the five basic types.
- A value changes with `age = 18;`. The type is not written again.
- When printing, write the variable name without quotes.

## Practice

1. Try it yourself: store your city in `String city` and your PIN code in `int pin`. Print both. Then change the value of `pin` and print it again.

:::answer
```java MyCity.java run
public class MyCity {
    public static void main(String[] args) {
        // khud try wala program
        String city = "Patna";
        int pin = 800001;
        System.out.println(city);
        System.out.println(pin);
        pin = 800002;
        System.out.println(pin);
    }
}
```

```output
Patna
800001
800002
```

The output comes on three lines: `Patna`, then `800001`, then `800002`.
:::

:::fix
Task: Fix the type mismatch so `age` compiles and prints `17`.
Hint: An `int` variable takes a plain number (`17`) without quotes.
Why: `"17"` is a `String`, which cannot be assigned to an `int` variable.
Expected: 17
Code:
public class FixType {
  public static void main(String[] args) {
    int age = "17";
    System.out.println(age);
  }
}
:::

## Interview Q&A

:::qa
What is a variable?
---
A name that stores one value. The type says what kind of value it holds. The type is written once when the variable is made.
:::

:::qa
What is the difference between `int` and `double`?
---
`int` holds a whole number, like `17`. `double` holds a decimal number, like `87.5`.
:::

:::qa
What is the difference between `char` and `String`?
---
`char` holds one letter in single quotes, like `'A'`. `String` holds text in double quotes, like `"Rahul"`.
:::

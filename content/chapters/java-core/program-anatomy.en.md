---
title: The Shape of a Program
slug: program-anatomy
section: java-core
description: Every runnable Java program starts in main inside a class, and System.out writes lines to standard output.
tags: [class, main, println]
template: concept
interview:
  prompt: "A beginner asks why everything sits inside a class and what each word of public static void main(String[] args) means. In 90 seconds: walk through it and print vs println."
  junior: "Main is entry point and public static void is standard syntax we must write. String[] args takes input. Println prints with new line and print does not. Class is needed because Java is object oriented."
  senior: "The JVM launcher needs a public entry it can call without constructing an object, hence public static; void because it returns nothing to the OS except exit code, and String[] args carries command-line tokens. Everything lives in a class because Java organizes code as types. println adds a newline, print does not, printf formats. Guard: main with wrong signature compiles fine as an overload but the launcher reports main method not found."
---

## Why it matters

Every Java program starts at one fixed place. Write that place wrong and the program will not start, even if the rest of the code is correct. This chapter covers only that fixed structure, line by line. Once you know it, every later program is easy to read.

### First, these 3 things

- **JDK 21 must be installed; if it is not, read the setup chapter first, because the program will not run without it.**
- **Terminal, compile, run** — the terminal is the window where you type commands; `javac Hello.java` checks the code (compile) and `java Hello` runs the program (run).
- **File and class name** — if the code says `public class Hello`, the file name is exactly `Hello.java`.

## Definition

A Java program is written inside a `class`. A class groups code under one name. Inside the class there is a method named `main`; a method is a group of lines with one name. When you run the program, Java first runs the lines inside `main`, from top to bottom, one by one. `System.out.println(...)` prints text on the screen and then moves to a new line. Every line ends with a semicolon `;`. Curly braces `{ }` show where the class and the method start and end.

## How it works

This is the smallest Java program. Write it in a file named `Hello.java`, then run `javac Hello.java` and `java Hello` in the terminal. Look at the code first, then read what each line means.

```java Hello.java run
public class Hello {
        // small program, output is below
    public static void main(String[] args) {
        System.out.println("Hello");
        System.out.println("Java");
    }
}
```

```output
Hello
Java
```

Now each line, one by one:

- `public class Hello {` — this makes a class named `Hello`. The file must also be named `Hello.java`, because the class is `public`.
- `public static void main(String[] args) {` — this is the first line of the `main` method. The program starts here. `String[] args` is the place for words coming from outside; we are not using it yet. Write this whole line exactly as it is.
- `System.out.println("Hello");` — `Hello` is printed on the screen. The text inside the double quotes is printed exactly as written.
- `System.out.println("Java");` — `Java` is printed on the second line, because the first `println` moved to a new line.
- The first `}` — the `main` method ends.
- The second `}` — the class ends.

Notice three things. One, `main` has a small `m`. In Java, capital and small letters are different, so writing `Main` stops the program from starting. Two, every print line ends with `;`. The semicolon means: this line ends here. Three, every `{` that opens has a matching `}` that closes. Miss one brace and you get an error.

`print` and `println` differ in only one way:

| Code | What happens |
| --- | --- |
| `System.out.print("Hello");` | `Hello` is printed and the next thing prints on the same line |
| `System.out.println("Hello");` | `Hello` is printed and the next thing prints on a new line |

:::check
Q: Where does a Java program start executing?
- [ ] At the first line of the file
- [x] Inside `public static void main(String[] args)`
- [ ] At the `import` statement
Why: When launching a program, the JVM looks for `main` and begins execution there.
:::

## Example

One more full program. Write it in a file named `MyInfo.java`, then run `javac MyInfo.java` and `java MyInfo`. It prints three lines.

```java MyInfo.java run
public class MyInfo {
        // small program, output is below
    public static void main(String[] args) {
        System.out.println("Name: Rahul");
        System.out.println("City: Patna");
        System.out.println("Course: Java");
    }
}
```

```output
Name: Rahul
City: Patna
Course: Java
```

- `public class MyInfo {` — the class is named `MyInfo`, so the file is named `MyInfo.java`.
- `public static void main(String[] args) {` — the program starts here.
- The three `println` lines run one after another, so the output comes in the same order.
- The quotes contain `Name: Rahul`, so exactly that appears on the screen, with the colon and the space.
- The last two `}` close `main` first, then the class.

That is all. A class, `main` inside it, and print lines inside `main`. Every Java program has this shape.

:::check
Q: What does `System.out.print("A"); System.out.println("B"); System.out.print("C");` print?
- [ ] `A`, then `B` on a new line, then `C`
- [x] `AB` on one line, then `C` on the next line
- [ ] All three on separate lines
Why: `print` stays on the same line so `A` and `B` join, while `println` moves the cursor to the next line before `C`.
:::

## Common mistakes

- Writing `Main` with a capital `M`. The correct name is `main`, with a small `m`.
- Forgetting the `;` at the end of a line. Put a semicolon at the end of every print line.
- Keeping the class name and file name different. If it is `public class Hello`, the file must be `Hello.java`.

## Summary

- A Java program is written inside a `class`.
- The program starts from the `main` method.
- The lines inside `main` run from top to bottom.
- `System.out.println(...)` prints text and moves to a new line.
- Every line ends with `;` and every `{` has a matching `}`.

## Practice

1. Try it yourself: write a program that prints your name on the first line and your city on the second line. Name the class `AboutMe`.

:::answer
Name the file `AboutMe.java` and write this. Put your own name and city. Then run `javac AboutMe.java` and `java AboutMe`.

```java
public class AboutMe {
    public static void main(String[] args) {
        System.out.println("Rahul");
        System.out.println("Patna");
    }
}
```

The output comes on two lines: first the name, then the city.
:::

:::fix
Task: Add the missing closing brace so this class compiles and prints `Anatomy fixed`.
Hint: Every opening `{` needs a matching closing `}`.
Why: Leaving a class block unclosed triggers a compile-time `reached end of file while parsing` error.
Expected: Anatomy fixed
Code:
public class FixBrace {
  public static void main(String[] args) {
    System.out.println("Anatomy fixed");
  }
:::

## Interview Q&A

:::qa
Where does a Java program start?
---
From the `main` method. Java first runs the lines inside `main`. That is why every program must have a main method; without it the program will not start.
:::

:::qa
What is the difference between `print` and `println`?
---
`println` moves to a new line after printing. `print` stays on the same line. So use println when the next thing should start on a new line.
:::

:::qa
What must the file name be for `public class Hello`?
---
`Hello.java`. The public class name and the file name must be the same. If the names differ, you get a compile error and the program does not run.
:::

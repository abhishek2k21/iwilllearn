---
title: Setup and Hello World
slug: setup-hello-world
section: java-core
description: Install JDK 21, configure PATH, and compile and run your first Java program from the terminal.
tags: [jdk, hello-world, setup]
template: concept
interview:
  prompt: "javac is not recognized, the file is hello.java but class is Hello, and a teammate confuses javac with java. In 90 seconds: fix the setup and the two-step run."
  junior: "Install JDK and restart terminal; PATH maybe. Rename file or class so they match. javac runs program and java compiles it, order is not very important if both work."
  senior: "Install JDK 21 and put its bin on PATH, then verify java -version and javac -version in a fresh terminal; JRE alone has no compiler. A public class Hello must live in Hello.java exactly, case included. javac compiles source to Hello.class bytecode, java launches the JVM on that class. Guard: running java Hello.java single-file mode hides the compile step, so know both when build errors appear."
---
## Why it matters

Before you can run Java code, Java has to be installed on the computer. Without it, no program will run. In this chapter we will install JDK 21, check that it is installed correctly, and run our first program. If this program runs, the setup is correct.

### First, these 3 things

- **Java and the `.java` file** — Java is the language we write code in, and the code sits in a file whose name ends in `.java`.
- **JDK 21** — the Java version this course uses, with the tools for running code.
- **Terminal and command** — the terminal is the window where we type orders for the computer; one such order is called a command.

## Definition

**JDK means Java Development Kit.** It is the package that has the tools for writing and running Java code. It has two main tools: `javac` checks your code and makes a `.class` file — this checking is called compiling, and `java` runs that file. **Hello World** is the smallest Java program; it only prints one line. If it runs, the JDK is working correctly.

## How it works

Do the setup steps one by one:

1. Download **Eclipse Temurin 21** or **Oracle JDK 21**. The version must be 21.
2. Install it, which means put it on the computer so it can be used.
3. Open a **new terminal**. If a terminal is already open, close it and open it again, because the old terminal keeps the old setting.
4. Run this command:

```bash
java -version
```

The sample output looks like this. Your small number may be a little different, but 21 must be there:

```text
openjdk version "21.0.5" 2024-10-15 LTS
```

5. Now run this command:

```bash
javac -version
```

The output will look like `javac 21.0.5`.

If `javac` says "command not found", either the JDK is not installed correctly, or only the runtime is installed. The runtime is only the part that runs programs; it does not have `javac`, the tool that checks code. Install JDK 21 again, open a new terminal, and check again.

| Command | What it does |
| --- | --- |
| `javac Hello.java` | Checks the code and makes the `Hello.class` file |
| `java Hello` | Runs the `Hello.class` file |
| `java -version` | Shows the installed Java version |

:::check
Q: If the file is named `Hello.java`, what must the `public class` name be?
- [ ] `Main`
- [x] `Hello`
- [ ] Any name works
Why: In Java, the `public class` name must match the `.java` filename exactly.
:::

## Example

In an app for writing code (a text editor), make a file named `Hello.java`. Write this full code in it:

```java Hello.java run
public class Hello {
    public static void main(String[] args) {
        // This line shows text on the screen
        System.out.println("Hello");
    }
}
```

Output:

```output
Hello
```


What each line means:

- `public class Hello {` — a `class` holds code under one name; here the name is `Hello`, so the file name must be exactly `Hello.java`.
- `public static void main(String[] args) {` — the program starts from here. `String[] args` is the place for words coming from outside; we are not using it yet.
- `System.out.println("Hello");` — `Hello` is printed on the screen.
- The two `}` lines close the parts opened above.

Now open the folder (the place that holds the file) that has the file in the terminal, and run these two commands:

```bash
javac Hello.java
java Hello
```

The first command makes the `Hello.class` file. The second command runs the program. Note: with `java` we write only `Hello`, not `Hello.class`.


Now look at one more program. It has two `println` lines:

```java SetupCheck.java run
public class SetupCheck {
    public static void main(String[] args) {
        // If both lines print, the setup is correct
        System.out.println("Java chal gaya");
        System.out.println("Setup sahi hai");
    }
}
```

Output:

```output
Java chal gaya
Setup sahi hai
```


Run it the same way: first `javac SetupCheck.java`, then `java SetupCheck`.


Each `println` prints its line and then moves to a new line. That is why the two lines appear separately.

### Try it yourself

In `Hello.java`, change `"Hello"` to `"Namaste"` and save the file. Then run `java Hello` directly, without running `javac`. What will print?

:::answer
`Hello` will still print. The `java` command runs the old `Hello.class` file; it does not read your new file. Run `javac Hello.java` first, then `java Hello`, and then `Namaste` will print.
:::

:::check
Q: After running `javac Hello.java`, which command runs the compiled program?
- [ ] `java Hello.class`
- [x] `java Hello`
- [ ] `javac Hello`
Why: The `java` launcher takes the class name (`Hello`), not the `.class` file extension.
:::

## Common mistakes

- Giving the file the wrong name. If the code says `public class Hello`, the file must be `Hello.java`; `hello.java` will not work.
- Writing `java Hello.class`. With `java` we write only the class name: `java Hello`.
- Changing the code and not running `javac`. Then the old `.class` file runs and the old output comes.

## Summary

- Installing JDK 21 gives you the tools to write and run Java code.
- To check the setup, run `java -version` and `javac -version` in a new terminal; both must show 21.
- If the code says `public class Hello`, the file name must be exactly `Hello.java`.
- Running a program has two steps: first `javac Hello.java`, then `java Hello`.
- After changing code, run `javac` again, or the old output will come.

## Practice

1. `java -version` shows 21, but `javac -version` says "command not found". What is wrong, and what should you do?

:::answer
The JDK is not installed correctly, or only the runtime is installed, which does not have `javac`. Install JDK 21, open a new terminal, and check `javac -version` again.
:::

:::fix
Task: Fix the method name typo so this code prints `Hello World!`.
Hint: The method on `System.out` is spelled `println`, not `printline`.
Why: Java requires the exact method name `println`; any typo fails to compile.
Expected: Hello World!
Code:
public class FixPrint {
  public static void main(String[] args) {
    System.out.printline("Hello World!");
  }
}
:::

## Interview Q&A

:::qa
What is the difference between `javac` and `java`?
---
`javac` is the compiler. It checks the `.java` file and makes a `.class` file. The `java` command runs that `.class` file. First `javac` runs, then `java`.
:::

:::qa
Why must the file name match the class name?
---
It is a Java rule: if the code says `public class Hello`, the file name must be `Hello.java`, with capital and small letters exactly the same. If the name is different, `javac` gives an error and the program does not run.
:::

:::qa
You changed the code, but the old output still came. Why?
---
Because `javac` was not run again. The `java` command runs the old `.class` file. After changing code, run `javac` first, then run `java`.
:::

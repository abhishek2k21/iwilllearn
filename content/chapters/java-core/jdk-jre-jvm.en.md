---
title: JDK, JRE, and the JVM
slug: jdk-jre-jvm
section: java-core
description: javac compiles .java source into portable bytecode, and the JVM executes that bytecode inside a Java runtime (a JDK or a runtime image).
tags: [jdk, jre, jvm, bytecode]
template: concept
interview:
  prompt: "A server gets .java files but no build, a jar compiled on Java 21 fails on a Java 17 runtime, and the same jar runs on Windows and Linux. In 90 seconds: separate javac, bytecode, JVM, JDK and JRE."
  junior: "javac is JVM which runs Java program. Jar fails because Java version is different, we should install same JDK everywhere. Java runs on all OS because bytecode is like exe file for all systems."
  senior: "javac, in the JDK, compiles .java to portable .class bytecode; the JVM in a runtime loads, verifies and executes it, interpreting first and JIT-compiling hot methods to native code, so Java is both compiled and interpreted. JDK means compiler, tools and runtime; JRE is the older name for runtime only. One jar runs on Windows and Linux because each OS has its own JVM for the same bytecode. But class files from Java 21 throw UnsupportedClassVersionError on 17, so I set the release target to production. A runtime-only server needs the built jar."
---
## Why it matters

JDK, JRE, and JVM — these three names will come again and again. The confusion is always about which one does what. In this chapter you will learn the work of each one separately.

### First, these 3 things

- **JDK 21 must be installed; if it is not, read the setup chapter first, because the commands will not run without it.**
- **`javac` and `java`** — `javac` checks the code and makes a `.class` file, and `java` runs that file.
- **The `.java` file and class** — code sits in a `.java` file, and if the code says `public class RunNote`, the file is named `RunNote.java`.

## Definition

The meaning of each one in one line:

- **JVM (Java Virtual Machine)** is the program that actually runs your Java code.
- **JRE (Java Runtime Environment)** has the JVM and a library of ready-made code. It is only for running programs.
- **JDK (Java Development Kit)** has the JRE and also the tools for writing code, like `javac`.

## How it works

Your code runs in four steps:

1. You write code in the `Hello.java` file.
2. In the terminal (the window where you type commands), you run `javac Hello.java`. The `javac` tool checks the code for mistakes; this checking is called compiling.
3. If there is no mistake, the `Hello.class` file is made. Inside this file is **bytecode**.
4. You run `java Hello`. The JVM reads `Hello.class` and runs the program.

Bytecode is not the computer's own language. The JVM reads it and explains it to the computer. That is why the same `.class` file runs on Windows and Linux, if the JVM is present on both.

A `.class` file made with Java 21 will not run on old Java 17. The Java on the computer that runs it must be the same or newer.

These days we do not install a separate JRE. Installing JDK 21 gives you everything: `javac` and also the JVM.

| Name | What it does | Who it is for |
| --- | --- | --- |
| JDK | All the tools to write and run code | For the person making the program |
| JRE | The JVM and the ready-made library | Only for running a program |
| JVM | Actually runs the bytecode | Inside every running Java program |

:::check
Q: If you only need to run an existing Java program (not compile code), what is enough?
- [x] JRE (JVM + core libraries)
- [ ] Only `javac`
- [ ] Only a text editor
Why: Running compiled Java needs the JRE; the JDK is required when you also compile and develop code.
:::

## Example

Write this full program in a file named `RunNote.java`:

```java RunNote.java run
public class RunNote {
    public static void main(String[] args) {
        // The JVM prints both lines
        System.out.println("Code compile ho gaya");
        System.out.println("JVM program chala raha hai");
    }
}
```

Output:

```output
Code compile ho gaya
JVM program chala raha hai
```


What each line means:

- `public class RunNote {` — a `class` holds code under one name; here the name is `RunNote`, so the file name is `RunNote.java`.
- `public static void main(String[] args) {` — the program starts from here. `String[] args` is the place for words coming from outside; we are not using it yet.
- The first `println` line prints `Code compile ho gaya`.
- The second `println` line prints `JVM program chala raha hai`.

The commands to run it:

```bash
javac RunNote.java
java RunNote
```


Now one more full program, in a file named `ClassFile.java`. It prints only one line:

```java ClassFile.java run
public class ClassFile {
    public static void main(String[] args) {
        // This line runs from the .class file
        System.out.println("Class file chal rahi hai");
    }
}
```

Output:

```output
Class file chal rahi hai
```


The commands are the same: first `javac ClassFile.java`, then `java ClassFile`.


After `javac`, the folder will have both `ClassFile.java` and `ClassFile.class`. The `java` command runs the `.class` file; it does not read the `.java` file.

### Try it yourself

After running `javac ClassFile.java`, delete the `ClassFile.class` file. Then run `java ClassFile`. What will happen?

:::answer
An error will come and the program will not run. The JVM runs the `.class` file, and that file is not there now. Run `javac ClassFile.java` again and the `.class` file will be made again.
:::

:::check
Q: What is the correct outer-to-inner nesting order of JDK, JRE, and JVM?
- [ ] JVM > JRE > JDK
- [x] JDK > JRE > JVM
- [ ] JRE > JDK > JVM
Why: The JDK wraps the JRE plus development tools like `javac`, and the JRE contains the JVM and core libraries.
:::

## Common mistakes

- Thinking `javac` is the JVM. The `javac` tool only makes the `.class` file; the JVM runs the program.
- Writing `java RunNote.class`. With `java` we write only the class name: `java RunNote`.
- Sending only the `.java` file to another computer and trying to run it there. To run it there, the `.class` file is needed.

## Summary

- The JVM is the program that actually runs Java bytecode.
- The JRE has the JVM and the ready-made library, only for running programs.
- The JDK has the JRE and also tools like `javac` for writing code.
- The `javac` tool makes a `.class` file from a `.java` file, and the `java` command runs it with the JVM.
- The same `.class` file runs on Windows and Linux, if the JVM is present on both.

## Practice

1. On another computer (a server), `javac` is not installed, but running `java RunNote` still prints both lines. Which file must be in the folder?

:::answer
The `RunNote.class` file must be in the folder. The JVM runs the bytecode inside the `.class` file. The `.java` file is not needed to run the program.
:::

:::fix
Task: Fix the `main` method signature so the JVM launches it and prints `JVM ready`.
Hint: The standard `main` method expects `(String[] args)` as its parameter.
Why: The JVM looks for `public static void main(String[] args)` as the entry point.
Expected: JVM ready
Code:
public class FixMain {
  public static void main() {
    System.out.println("JVM ready");
  }
}
:::

## Interview Q&A

:::qa
What is the difference between JDK, JRE, and JVM?
---
The JVM runs bytecode. The JRE has the JVM and the ready-made library, only for running programs. The JDK has the JRE and also tools like `javac`, for making code.
:::

:::qa
What is bytecode?
---
Bytecode is the code that `javac` writes inside the `.class` file. It is not the computer's own language. The JVM reads it and runs the program.
:::

:::qa
How does the same `.class` file run on both Windows and Linux?
---
The `.class` file stays the same on both. Each system has its own JVM. The JVM reads the bytecode and explains it to its own computer, so the file does not need to change.
:::

---
title: What Java Is
slug: what-is-java
section: java-core
description: James Gosling's Java is a strict, compiled-to-bytecode programming language built for reliable backend services that run across platforms.
tags: [java, history, programming, gosling]
template: concept
code: none
interview:
  prompt: "A teammate says Java launched in 1991 and write-once-run-anywhere means zero setup on any server. In 90 seconds: correct both and place Java against C++ and Python."
  junior: "Java came in 1991 from Oak and runs anywhere because bytecode. It is slower than C++ and faster than Python generally. Any server can run jar directly without installing anything."
  senior: "Oak began in 1991, Java released in 1995, Oracle acquired Sun in 2010; teams standardize on LTS releases like 21. Source compiles to bytecode and a JVM per platform runs it, so portability needs a compatible JRE installed, not zero setup. Trade-off: managed memory and strong typing suit long-running backend services, versus C++ manual control and Python faster scripting; guard version mismatch, since Java 21 bytecode will not run on a Java 17 JVM."
---
## Why it matters

Java is used a lot in the backend. The backend is the part of a website or app that works behind the scenes and handles data. Banks, payment companies, and e-commerce companies write their server programs in Java. This chapter covers only three things: what Java is, where Java is used, and which version we will use. Real code starts in the next chapter.

### First, these 3 things

- **Program** — a set of steps given to a computer, like "print this name".
- **Code** — the text we write those steps in, kept in a file.
- **Computer / server** — a server is a computer that works on requests from other computers, like giving bank data.

## Definition

**Java is a programming language.** A programming language is a fixed set of rules that we use to tell a computer what to do. In Java, we write code in a `.java` file (a file that holds code). Then a Java tool checks that code and makes another file, and that file runs on the computer. In Java, the type of everything — its kind, like a number or text — is fixed in advance. If you write the wrong type, you get an error before the program runs.

## How it works

Java is mostly used in these places:

- **Backend server programs** — the part of a bank, payment, or shopping website that handles the data.
- **Large company systems** — many big programs, old and new, are written in Java.
- **Android apps** — a lot of Android code is written in Java.

A new Java version comes every six months. Companies do not take every new version. They take an **LTS version**. LTS means a version that gets support for a long time. In this course we will use **JDK 21**. The JDK is the package that has the tools for writing and running Java code. In the next chapter we will install JDK 21, which means put it on the computer.

Work on Java started in 1991 at Sun Microsystems, and its first name was Oak. Java came out in 1995, and today Oracle looks after it.

| Question | Answer |
| --- | --- |
| In which file do we write code? | In a `.java` file |
| Which version will we use? | JDK 21 |
| Where is Java used the most? | In backend server programs |
| Will the same program run on Windows and Linux? | Yes, if Java is installed on both |

:::check
Q: What does `javac` convert Java source code into?
- [ ] A Windows-only `.exe` file
- [x] Platform-independent bytecode (`.class`)
- [ ] An HTML webpage
Why: `javac` compiles `.java` source into `.class` bytecode that runs inside a JVM on any OS.
:::

## Example

This is the smallest Java program, the full code of the `Hello.java` file. Running it needs JDK 21 installed; only look at it for now, and in the next chapter you will write it yourself.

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

- `public class Hello {` — a `class` holds code under one name; here the name is `Hello`.
- `public static void main(String[] args) {` — the program starts from here. `String[] args` is the place for words coming from outside; we are not using it yet.
- `System.out.println("Hello");` — `Hello` is printed on the screen.
- The two `}` lines close the parts opened above.

### Try it yourself

Write your own name in place of `"Hello"`. What will the output be?

:::answer
Only your name will print. All the other lines stay the same, because the text that prints is only in the `println` line.
:::

:::check
Q: Once a `.class` file is compiled on one OS, what is needed to run it on another OS?
- [ ] Rewrite the `.java` source file
- [x] Only a JVM for that target OS
- [ ] An active internet connection
Why: Bytecode stays identical; the target OS just needs its own JVM to execute it.
:::

## Common mistakes

- Thinking Java and JavaScript are the same. They are two different languages; only the names look similar.
- Thinking a Java program will run on every computer with nothing installed. Java must be installed on the computer.
- Installing an old version. For this course, install JDK 21, not Java 8.

## Summary

- Java is a programming language in which we write code in a `.java` file.
- Java is mostly used in backend server programs, like bank and payment systems.
- In Java the type is fixed in advance, so a mistake is caught before the program runs.
- In this course we will use JDK 21, which is an LTS version.
- The same Java program can run on Windows and Linux, if Java is installed on both.

## Practice

1. A friend says: "Java and JavaScript are the same thing, and a Java file will run on every computer with nothing installed." He has made two mistakes. Name the two mistakes.

:::answer
First mistake: Java and JavaScript are two different languages. Second mistake: to run a Java program, Java must be installed on the computer; without it, the program will not run.
:::

:::fix
Task: Fix the syntax error in this code so it prints `Java is running`.
Hint: Every Java statement must end with a semicolon `;`.
Why: Missing a semicolon at the end of a statement causes a compile error.
Expected: Java is running
Code:
public class FixSemicolon {
  public static void main(String[] args) {
    System.out.println("Java is running")
  }
}
:::

## Interview Q&A

:::qa
Where is Java used?
---
Java is mostly used in backend server programs, like bank, payment, and e-commerce systems. Many large company systems and a lot of Android code are also written in Java.
:::

:::qa
Why do we use JDK 21?
---
JDK 21 is an LTS version, which means it gets support for a long time. Companies also use LTS versions, so it is the right version to learn with.
:::

:::qa
When did Java come out?
---
Work on Java started in 1991 at Sun Microsystems with the name Oak. Java was released in 1995, and today Oracle looks after it.
:::

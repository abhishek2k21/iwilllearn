---
title: Reading Input
slug: reading-input
section: java-core
description: Scanner reads lines and numbers from standard input, with care around the leftover newline after nextInt().
tags: [scanner, input]
template: concept
interview:
  prompt: "After nextInt, the next nextLine returns empty and the name is skipped. In 90 seconds: explain the newline trap and how many Scanners you keep."
  junior: "Scanner reads input; nextInt reads number and nextLine reads name. Empty name is a Scanner bug, create new Scanner for name. Close scanner after each read to be clean."
  senior: "nextInt consumes digits but leaves the Enter newline buffered, so the following nextLine returns that empty remainder; consume it with one extra nextLine or read lines and parse. Keep exactly one Scanner on System.in for the program and do not close it, since closing closes System.in for everyone. Guard bad input: nextInt on text throws InputMismatchException and leaves the token, so handle or validate with hasNextInt."
---

## Why it matters

Until now, every value was written in the code. A real program takes values from the user: type a name, type an age, and the program uses them. The simplest way to read keyboard input in Java is `Scanner`.

### First, these 3 things

- A variable is a name that stores a value; the type says what kind: `String` text, `int` whole number, `double` decimal.
- The program starts from `main` (write the class/main lines as they are); `System.out.println(...)` prints on the screen.
- The `import` line at the top tells Java which ready-made tool from outside will be used.

## Definition

`Scanner` is a ready-made Java tool that reads input from the keyboard. Input means the value the user types on the keyboard. You create one `Scanner` at the start of the program. Then `nextLine()` gives you a full line of text, `nextInt()` gives you a whole number, and `nextDouble()` gives you a decimal number. You store the value you get in a variable. After that, the variable is used in the rest of the program in the normal way.

## How it works

First, the simplest program: read a name, print the name. The user types `Meera` and presses Enter.

```java Greet.java run stdin:Meera
import java.util.Scanner;

public class Greet {
        // small program, output is below
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String name = sc.nextLine();
        System.out.println("Hello " + name);
    }
}
```

```output
Hello Meera
```

What each new line means:

- `import java.util.Scanner;` — this line sits at the very top of the file, before the class. It means: I want to use Java's `Scanner` tool. Forget this line and `Scanner` gives an error.
- `Scanner sc = new Scanner(System.in);` — a `Scanner` is created and named `sc`. `System.in` means the keyboard. So this scanner reads from the keyboard.
- `String name = sc.nextLine();` — the program stops here and waits. What the user types is stored in `name`. The user typed `Meera`, so `name` holds `Meera`.
- `System.out.println("Hello " + name);` — the text `Hello ` and the value of `name` join and print: `Hello Meera`. Notice the space after `Hello`. That is why the output has a space too.

Learn the three reading methods. A method is a ready-made job that you call by writing its name, like `sc.nextLine()`:

| Method | What it reads | Store it in |
| --- | --- | --- |
| `sc.nextLine()` | A full line of text | `String` |
| `sc.nextInt()` | A whole number | `int` |
| `sc.nextDouble()` | A decimal number | `double` |

Now the mistake that traps everyone. Say you must read an age first, then a name. This code is wrong:

```java
int age = sc.nextInt();
String name = sc.nextLine();
```

The user types `17` and presses Enter. `nextInt()` takes only the `17`. The Enter part stays behind. Then `nextLine()` reads that leftover Enter and returns empty text. The name stays empty.

The fix is one line. Right after `nextInt()`, write one extra `sc.nextLine();`. This line eats the leftover Enter. The `nextLine()` after it reads the real name.

:::check
Q: Why do we write an extra `sc.nextLine();` right after `sc.nextInt();`?
- [ ] To close the `Scanner`
- [x] To consume the leftover newline (`\n`) sitting in the input buffer
- [ ] To read the next number as a `double`
Why: `nextInt()` reads only the digits and leaves the Enter key (`\n`), which the next `nextLine()` would otherwise read as an empty string.
:::

## Example

Now the correct program. First the age, then the name, then the marks. The user types `17`, `Rahul`, `87.5`, pressing Enter each time.

```java StudentInput.java run stdin:17|Rahul|87.5
import java.util.Scanner;

public class StudentInput {
        // small program, output is below
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        int age = sc.nextInt();
        sc.nextLine();
        String name = sc.nextLine();
        double marks = sc.nextDouble();

        System.out.println("Age: " + age);
        System.out.println("Name: " + name);
        System.out.println("Marks: " + marks);
    }
}
```

```output
Age: 17
Name: Rahul
Marks: 87.5
```

What each line means:

- `import java.util.Scanner;` — the `Scanner` tool is brought in. This line is at the very top.
- `Scanner sc = new Scanner(System.in);` — a scanner that reads from the keyboard is created and named `sc`.
- `int age = sc.nextInt();` — the program waits. The user types `17` and presses Enter. `age` holds `17`. The Enter part is still left over.
- `sc.nextLine();` — this extra line eats the leftover Enter. Its result is not stored in any variable, because it is empty. This is the fix.
- `String name = sc.nextLine();` — the program waits again. The user types `Rahul` and presses Enter. `name` holds `Rahul`.
- `double marks = sc.nextDouble();` — the user types `87.5`. `marks` holds `87.5`.
- The three `println` lines print the three values with labels.

Remember the rule: if you read with `nextLine()` after `nextInt()` or `nextDouble()`, write one extra `sc.nextLine();` in between. If you read only with `nextLine()`, no extra line is needed.

:::check
Q: If the user types `"Meera Sharma"` and your code calls `sc.next()`, what does it return?
- [ ] `"Meera Sharma"`
- [x] `"Meera"`
- [ ] Compile error
Why: `next()` stops at the first whitespace; use `nextLine()` to read the entire line.
:::

## Common mistakes

- Forgetting `import java.util.Scanner;`. Write this line at the very top of the file, before the class.
- Not writing the extra `sc.nextLine();` after `nextInt()`. The name will come out empty and the program will move ahead without asking for it.
- Typing text at `nextInt()`, like `Rahul` where the age is expected. The program stops with an error. Type a number where a number is expected.

## Summary

- `Scanner` reads input from the keyboard.
- `import java.util.Scanner;` must be written at the top of the file.
- `nextLine()` reads text, `nextInt()` reads a whole number, and `nextDouble()` reads a decimal number.
- The value you get is stored in a variable.
- After `nextInt()`, write one extra `sc.nextLine();` before reading with `nextLine()`.

## Practice

1. Try it yourself: take a roll number (`int`) from the user first, then a name (`String`). Print both. Do not forget the extra line.

:::answer
```java
import java.util.Scanner;

public class RollName {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int roll = sc.nextInt();
        sc.nextLine();
        String name = sc.nextLine();
        System.out.println("Roll: " + roll);
        System.out.println("Name: " + name);
    }
}
```

If the user types `5` and presses Enter, then types `Meera` and presses Enter, the output is: first line `Roll: 5`, second line `Name: Meera`.
:::

:::fix
Task: Fix the `Scanner` buffer bug so inputs `17` and `Rahul` print `Hello Rahul`.
Hint: Call an extra `sc.nextLine();` right after `sc.nextInt();` to consume the leftover newline.
Why: `nextInt()` leaves the trailing `\n` in the buffer, causing the next `nextLine()` to read an empty string.
Expected: Hello Rahul
Stdin: 17|Rahul
Code:
import java.util.Scanner;

public class FixInput {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int age = sc.nextInt();
    String name = sc.nextLine();
    System.out.println("Hello " + name);
  }
}
:::

## Interview Q&A

:::qa
Why does `nextLine()` return empty after `nextInt()`?
---
`nextInt()` takes the number but leaves the Enter part behind. The next `nextLine()` reads that leftover Enter and returns empty text. Writing one extra `sc.nextLine();` in between fixes it.
:::

:::qa
Why do we write `import java.util.Scanner;`?
---
`Scanner` lives in Java's `java.util` part. The import line tells Java that this tool will be used. Without the import, `Scanner` gives an error.
:::

:::qa
What is the difference between `nextLine()`, `nextInt()`, and `nextDouble()`?
---
`nextLine()` gives a full line of text. `nextInt()` gives a whole number. `nextDouble()` gives a decimal number.
:::

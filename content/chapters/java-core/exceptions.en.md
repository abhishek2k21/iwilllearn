---
title: Exceptions
slug: exceptions
section: java-core
description: Exceptions signal failures cleanly with throw, try/catch, finally, and try-with-resources. Checked exceptions must be declared; unchecked ones do not.
tags: [exceptions, try, checked]
template: concept
interview:
  prompt: "A file-reading method catches Exception with an empty block, sometimes leaves the file open, and a return inside finally hides the real error. In 90 seconds: how do you rewrite its failure handling?"
  junior: "We catch Exception so program does not crash, and close file in finally block. Return in finally is okay because finally always executes, and checked exception we can declare throws Exception on method to handle all cases."
  senior: "An empty catch swallows the failure and lets corrupted state keep running, so I catch the specific exception I can handle, log or wrap it with its cause preserved, and let programming bugs surface as unchecked exceptions. Resources go in try-with-resources, which closes all 2 files in reverse order even when the read throws, so no manual close can be skipped. Nothing returns from finally, because that silently overrides the try result and any exception in flight. Checked exceptions are for recoverable conditions the caller must decide on, declared narrowly, never a blanket throws Exception."
---

## Why it matters

While a program is running, a mistake can happen: divide by zero, wrong age, wrong number. Without preparation, the program stops right there. Exception handling catches the mistake and lets the program move ahead.

### First, these 3 things

- `if` checks a condition. If the condition is `true`, the inside code runs.
- A method can give an answer or can be `void`. A method runs with its name and values.
- `int` is a whole number. Dividing by zero is wrong.

## Definition

An exception is a mistake that comes while the program is running. In the `try` block, keep the code in which a mistake can happen. If a mistake comes, the `catch` block runs and handles the mistake. The `finally` block always runs, whether a mistake comes or not. If you want to send a mistake yourself, write `throw`.

## How it works

Understand the flow. The code of `try` runs. Where the mistake comes, the code stops there and goes straight into `catch`. The remaining lines of `try` do not run. After `catch`, the program moves ahead.

Every mistake has a name. On dividing by zero, `ArithmeticException` comes. `catch (ArithmeticException e)` means: if this mistake comes, run this block. `e` keeps the information of that mistake. `e.getMessage()` gives the message of the mistake.

To send your own mistake, write `throw new IllegalArgumentException("message");`. With `new`, the object of the mistake is made and `throw` sends it. From where the method ran, `catch` there will catch it.

One more thing: some mistakes Java tells beforehand and catching them or sending them ahead is needed. They are called checked exceptions. The mistakes above are not like that; they are called unchecked.

:::check
Q: How does the compiler treat checked exceptions (`IOException`) differently from unchecked exceptions (`NullPointerException`)?
- [ ] Both must be wrapped in `try-catch`
- [x] Checked exceptions must be caught or declared with `throws` at compile time; unchecked ones do not
- [ ] Unchecked exceptions cannot be caught
Why: The compiler enforces handling or `throws` for checked exceptions, while `RuntimeException` subclasses are unchecked.
:::

| Word | Work |
| --- | --- |
| `try` | The code in which a mistake can come |
| `catch` | The handling code when a mistake comes |
| `finally` | Always runs, whether a mistake comes or not |
| `throw` | Sending your own mistake |

## Example

Now look at the full program. First the divide by zero mistake is caught, then the age mistake.

```java ExceptionDemo.java run
public class ExceptionDemo {
    // chhota program, output neeche hai
    static void checkAge(int age) {
        if (age < 18) {
            throw new IllegalArgumentException("Age is less than 18");
        }
        System.out.println("Age OK: " + age);
    }

    public static void main(String[] args) {
        try {
            int result = 10 / 0;
            System.out.println(result);
        } catch (ArithmeticException e) {
            System.out.println("Cannot divide by zero");
        } finally {
            System.out.println("First block done");
        }

        try {
            checkAge(15);
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }

        checkAge(20);
        System.out.println("Program finished");
    }
}
```

```output
Cannot divide by zero
First block done
Age is less than 18
Age OK: 20
Program finished
```

What each line means:

- `static void checkAge(int age) {` — the method to check the age.
- `if (age < 18) {` — check: is the age less than 18 or not.
- `throw new IllegalArgumentException("Age is less than 18");` — if the age is less, the mistake is sent, with a message.
- `System.out.println("Age OK: " + age);` — if the age is correct, this prints.
- `try {` — the code in which a mistake can happen starts.
- `int result = 10 / 0;` — divide by zero. The mistake came here.
- `System.out.println(result);` — this line did not run, because the mistake came before.
- `catch (ArithmeticException e) {` — the zero mistake is caught here.
- `System.out.println("Cannot divide by zero");` — the mistake message prints.
- `finally {` — this block always runs.
- `System.out.println("First block done");` — `First block done` prints.
- `checkAge(15);` — age 15 is sent. The method sent a mistake.
- `catch (IllegalArgumentException e) {` — the age mistake is caught here.
- `System.out.println(e.getMessage());` — the mistake message prints: `Age is less than 18`.
- `checkAge(20);` — the age is correct. `Age OK: 20` prints.
- `System.out.println("Program finished");` — the program ran till the end. It did not stop even after the mistakes.

:::check
Q: In `try { return 1; } finally { System.out.print("F"); }`, does `"F"` print?
- [ ] No, `return` exits immediately before `finally`
- [x] Yes, `finally` runs before the method returns `1`
- [ ] Compile error
Why: `finally` always runs for cleanup whether the `try` block returns normally or throws an exception.
:::

## Common mistakes

- Catching the mistake and becoming silent, leaving an empty `catch` block. Then it will not even be known that a mistake happened. At least print a message.
- Putting one big `catch (Exception e)` for every mistake. Write the name of the correct mistake, so every mistake has a separate treatment.
- Thinking that `finally` runs only on a mistake. `finally` always runs, whether a mistake comes or not.

## Summary

- An exception is a mistake that comes while the program is running.
- In `try` the mistake code, in `catch` the treatment, `finally` always runs.
- As soon as a mistake comes, the remaining lines of `try` do not run.
- Send your own mistake with `throw`, with a message.
- `e.getMessage()` gives the message of the mistake.

## Practice

1. Try it yourself: in `try`, write `int x = Integer.parseInt("abc");`. In `catch (NumberFormatException e)`, print `Not a number`. In `finally`, print `Done`.

:::answer
```java MyTry.java run
public class MyTry {
    public static void main(String[] args) {
        // khud try wala program
        try {
            int x = Integer.parseInt("abc");
            System.out.println(x);
        } catch (NumberFormatException e) {
            System.out.println("Not a number");
        } finally {
            System.out.println("Done");
        }
    }
}
```

```output
Not a number
Done
```

`"abc"` is not a number, so the mistake was caught and `Not a number` printed. `finally` always runs, so `Done` also printed.
:::

:::fix
Task: Fix the order of the `catch` blocks so the code compiles and prints `divide by zero`.
Hint: Place the specific `catch (ArithmeticException e)` block before `catch (Exception e)`.
Why: Catching the parent `Exception` first makes any subsequent subclass `catch` block unreachable and fails compilation.
Expected: divide by zero
Code:
public class FixCatchOrder {
  public static void main(String[] args) {
    try {
      int x = 10 / 0;
      System.out.println(x);
    } catch (Exception e) {
      System.out.println("general error");
    } catch (ArithmeticException e) {
      System.out.println("divide by zero");
    }
  }
}
:::

## Interview Q&A

:::qa
What is an exception?
---
An exception is a mistake that comes while the program is running. As soon as a mistake comes, the rest of the `try` lines do not run and `catch` runs.
:::

:::qa
When does `finally` run?
---
`finally` always runs, whether a mistake comes or not. That is why closing work is kept there.
:::

:::qa
What do `throw` and `e.getMessage()` do?
---
With `throw`, we send our own mistake with a message. `e.getMessage()` gives that message.
:::

---
title: Methods
slug: methods
section: java-core
description: A method is a named reusable block with parameters and an optional return value, and Java is strictly pass-by-value.
tags: [methods, overloading, pass-by-value]
template: concept
interview:
  prompt: "A swap method does not swap the caller's variables, mutating a StringBuilder inside a method is visible outside but reassigning it is not, and overloading by return type fails. In 90 seconds: explain pass-by-value precisely."
  junior: "Java is pass by reference for objects and pass by value for primitives. Swap fails because integers are primitive. Overloading by return type should work because compiler knows which variable we assign to."
  senior: "Java is strictly pass-by-value: a primitive value is copied, and for objects the reference value is copied, so the parameter points at the same heap object. Appending to a StringBuilder parameter is therefore visible to the caller, but reassigning it to a new StringBuilder changes only the local copy, and swapping two ints changes nothing outside. A signature is name plus parameter types, not return type, so int f() and String f() clash; overloads resolve at compile time from argument types. Returning a result object is the honest way to hand back several changed values."
---

## Why it matters

The same work has to be written again and again: adding two numbers, printing a name. A method gives that work a name. Then writing the name runs the work; the code does not have to be written again.

### First, these 3 things

- The program starts from `main`. Code runs between the `{ }` of `main`.
- A variable is a name that stores a value, like `int age = 17;`.
- `System.out.println(...)` prints the thing inside the brackets.

## Definition

A method is a named piece of code. When making a method, we say: what type the answer will be, what the method name is, and what values will go inside. A value that goes inside is called a parameter. `return` sends the answer back. If there is no answer, we write `void` in place of the type. `void` means: nothing will come back.

## How it works

Look carefully at the first line of a method: `static int add(int a, int b)`. Its parts are:

- `static` — for now, write this before every method. Its meaning will come in a later chapter.
- `int` — the type of the answer. This method will give back an `int`.
- `add` — the name of the method.
- `(int a, int b)` — two parameters. When running the method, two `int` values must be given.

Running a method means writing its name and giving values in brackets, like `add(10, 20)`. The first value goes into `a`, the second into `b`. Then `return a + b;` sends the answer `30` back. The answer can be saved in a variable or printed directly.

A method is made outside `main`, but inside the same class. A class means the big part `public class MethodsDemo { ... }`. A method is not made inside another method.

:::check
Q: If a method only prints output and returns no value, what must its return type be?
- [ ] `int`
- [x] `void`
- [ ] `null`
Why: `void` tells Java the method does not return a value to its caller.
:::

|  | Method with `void` | Method with a type |
| --- | --- | --- |
| An answer comes back | No | Yes |
| We write `return` | No, or without a value | Yes, with a value |
| Example | `void printName()` | `int add(int a, int b)` |

## Example

Now look at the full program. One method gives an answer, the other only prints.

```java MethodsDemo.java run
public class MethodsDemo {
    // chhota program, output neeche hai
    static int add(int a, int b) {
        return a + b;
    }

    static void greet(String name) {
        System.out.println("Hello " + name);
    }

    public static void main(String[] args) {
        int sum = add(10, 20);
        System.out.println(sum);
        System.out.println(add(5, 7));
        greet("Rahul");
    }
}
```

```output
30
12
Hello Rahul
```

What each line means:

- `static int add(int a, int b) {` — a method named `add` is made. It will take two `int` values and give one `int` answer.
- `return a + b;` — the two numbers are added and the answer is sent back.
- `static void greet(String name) {` — the `greet` method is made. It is `void`, so no answer will come back. It will take one `String`.
- `System.out.println("Hello " + name);` — `Hello` prints with the name.
- `int sum = add(10, 20);` — `add` runs, `10` goes into `a` and `20` into `b`. The answer `30` comes and is saved in `sum`.
- `System.out.println(sum);` — `30` prints.
- `System.out.println(add(5, 7));` — `add` runs again. The answer `12` prints directly, without a variable.
- `greet("Rahul");` — `greet` runs and `Hello Rahul` prints.

:::check
Q: Given `static void bump(int x) { x = x + 10; }`, what does `int a = 5; bump(a); System.out.println(a);` print?
- [ ] `15`
- [x] `5`
- [ ] `10`
Why: Java passes primitive arguments by value, so `bump` modifies its own copy `x`, leaving `a` as `5`.
:::

## Common mistakes

- Making a method inside `main`. A method is always made outside `main`, but inside the class.
- Saving the answer of a `void` method in a variable, like `int x = greet("Rahul");`. `void` means there is no answer at all.
- Giving wrong values when running a method, like `add(10)` or `add("10", 20)`. As many values as there are parameters must be given, of the same type.

## Summary

- A method is a named piece of code that can run again and again.
- In the first line, write the answer type, the name, and the parameters.
- `return` sends the answer back. If there is no answer, write `void`.
- A method runs with its name and values in brackets, like `add(10, 20)`.
- A method is made outside `main`, inside the class.

## Practice

1. Try it yourself: make a `static int square(int n)` method that returns `n * n`. In `main`, print `square(6)`.

:::answer
```java MySquare.java run
public class MySquare {
    // khud try wala program
    static int square(int n) {
        return n * n;
    }

    public static void main(String[] args) {
        System.out.println(square(6));
    }
}
```

```output
36
```

The answer of `6 * 6` is `36`, so `36` printed.
:::

:::fix
Task: Add the missing `return` statement in `add` so the program prints `12`.
Hint: A `static int` method must return an `int` value, such as `return total;`.
Why: Every execution path in a non-`void` method must return a value of the declared return type.
Expected: 12
Code:
public class FixReturn {
  static int add(int a, int b) {
    int total = a + b;
  }

  public static void main(String[] args) {
    System.out.println(add(5, 7));
  }
}
:::

## Interview Q&A

:::qa
What is a method?
---
A method is a named piece of code. It can run again and again by writing its name.
:::

:::qa
What is a parameter?
---
A parameter is a value that goes inside the method. When making the method, we write its type and name.
:::

:::qa
What does `void` mean?
---
`void` means the method will not send any answer back. To send an answer, write a type and use `return`.
:::

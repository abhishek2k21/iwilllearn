---
title: Lambdas
slug: lambdas
section: java-core
description: A lambda is a concise anonymous function implementing a single-abstract-method interface.
tags: [lambda, effectively-final]
template: concept
interview:
  prompt: "A sort comparator is written as a lambda, capturing and reassigning a local counter fails to compile, and this inside a lambda is not what a teammate expects. In 90 seconds: explain target typing, effectively final, and this."
  junior: "Lambda is short method, it can be used anywhere method is expected. Counter reassign should work because lambda captures variable itself. This inside lambda refers to lambda object like anonymous class."
  senior: "A lambda has no type of its own; it takes the target type from context and works only where that type has exactly one abstract method, annotation or not. Captured locals must be effectively final because the lambda captures a copy of the value, so reassigning counter later would stale the copy; AtomicInteger is the fix when mutation is real. this inside a lambda is the enclosing instance, unlike an anonymous class with its own this. Trade-off: lambdas keep small behaviour inline, like (a, b) -> Integer.compare(a.marks, b.marks), but long ones hurt debugging and should be named methods."
---

## Why it matters

A sort rule is of one small line. Writing a whole class for it is long. A lambda writes that same small work in one line, without making a class with a name.

### First, these 3 things

- An interface has method names. A class writes those methods by `implements`.
- `Comparator` is a sort rule from outside. It has one method `compare`.
- An anonymous class is a class without a name, for one-time work.

## Definition

A lambda is a small method without a name. It does the work of an interface in which there is only one abstract method. Abstract method means only the name, no body. Such an interface is called a functional interface. A lambda has no type of its own; where it is used, from there its type is fixed.

## How it works

The way to write a lambda is: `(a, b) -> a + b`. On the left of the arrow `->` are the parameters, on the right is the work. If there is one parameter, the brackets can be removed: `x -> x + 5`. If the work is more than one line, put `{ }` and write `return`.

A lambda will run only where a functional interface is needed. `Comparator` has one abstract method `compare`, so a lambda runs in sort: `marks.sort((a, b) -> Integer.compare(b, a))` gives big-to-small order.

Two special things:

- An outside local variable can be used inside a lambda, but it cannot be changed. It should be `final` or effectively final. Effectively final means the value was set once and never changed, even if `final` is not written. The reason: the lambda holds a copy of the variable. If the variable changes later, the copy will stay old, so Java stops it. If counting has to change, use a loop, or a thing like `AtomicInteger`.
- Inside a lambda, `this` is the outside class's object. In an anonymous class, `this` is of that anonymous object itself. This difference is asked in interviews.

Keep the lambda small. A long lambda makes reading and finding mistakes hard. If the work is long, make a method with a name.

### Comparison: lambda vs anonymous class vs named method

| Point | Lambda | Anonymous class | Named method |
| --- | --- | --- | --- |
| How much code | Shortest, even one line works | Long, a whole class must be written | Method written separately |
| Where it works | Only for a functional interface | For any interface or class | Anywhere, by calling its name |
| Meaning of `this` | The outside class's object | The anonymous object itself | The object of the class holding the method |
| Reuse | Hard, it has no name | Hard, it has no name | Easy, call it again by name |
| When to choose | Small work, used in one place | More than one method to implement | Long work, or used in many places |

:::check
Q: What kind of target type does a lambda expression like `(a, b) -> a + b` require?
- [ ] Any concrete class
- [x] A functional interface (with exactly one abstract method)
- [ ] Any interface with two abstract methods
Why: A lambda provides the body for one method, so the target interface must have a single abstract method.
:::

## Example

Now see the full program. Two lambdas ran on the same interface, and one lambda held an outside value.

```java LambdaDemo.java run
import java.util.function.IntUnaryOperator;

interface Calculator {
    int apply(int a, int b);
}

public class LambdaDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Calculator add = (a, b) -> a + b;
        Calculator multiply = (a, b) -> a * b;
        System.out.println(add.apply(3, 4));
        System.out.println(multiply.apply(3, 4));
        int bonus = 5;
        IntUnaryOperator addBonus = x -> x + bonus;
        System.out.println(addBonus.applyAsInt(10));
    }
}
```

```output
7
12
15
```

Meaning of every line:

- `import java.util.function.IntUnaryOperator;` — a ready functional interface is brought in. It has one method `applyAsInt`.
- `interface Calculator { int apply(int a, int b); }` — the interface has only one abstract method, so it is a functional interface. A lambda will run on it.
- `Calculator add = (a, b) -> a + b;` — a lambda is made. `a` and `b` are parameters, `a + b` is the work. The type is fixed from `Calculator`.
- `Calculator multiply = (a, b) -> a * b;` — a second lambda; the work is multiplication. One interface, different work.
- `System.out.println(add.apply(3, 4));` — `3 + 4 = 7` is printed.
- `System.out.println(multiply.apply(3, 4));` — `3 * 4 = 12` is printed.
- `int bonus = 5;` — an outside local variable, value `5`. It never changed, so it is effectively final.
- `IntUnaryOperator addBonus = x -> x + bonus;` — the lambda holds the outside `bonus`. There is one parameter, so brackets are not put.
- `System.out.println(addBonus.applyAsInt(10));` — `10 + 5 = 15` is printed.

:::check
Q: Why does modifying a local variable `int count = 0; () -> count++` inside a lambda fail to compile?
- [ ] Lambdas cannot use `int`
- [x] Local variables captured by a lambda must be `final` or effectively `final`
- [ ] `++` is forbidden in Java 21
Why: Lambdas capture local variable values, so captured locals cannot be reassigned.
:::

## Common mistakes

- Changing an outside variable inside a lambda, like `total += f`. A compile error will come. Use a loop for counting.
- Writing a lambda at a place where there is no functional interface. A lambda has no type of its own; it gets the type from the place.
- Making a lambda very long. Reading and finding mistakes becomes hard. Make a method with a name.
- Taking `this` inside a lambda like an anonymous class. In a lambda, `this` is the outside class's object.

## Summary

- A lambda is a small method without a name: `(a, b) -> a + b`.
- It runs only on a functional interface, in which there is one abstract method.
- The type of a lambda is fixed from the place of use.
- An outside variable can be held, but it should be effectively final.
- Inside a lambda, `this` is the outside class's object.

## Practice

1. Try yourself: make a `Greeter` interface with one method `String greet(String name)`. Join the name with `Hello ` by a lambda. Give `Asha` and print.

:::answer
```java MyLambda.java run
interface Greeter {
    String greet(String name);
}

public class MyLambda {
    public static void main(String[] args) {
        // khud try wala program
        Greeter greeter = name -> "Hello " + name;
        System.out.println(greeter.greet("Asha"));
    }
}
```

```output
Hello Asha
```

There is one parameter, so brackets are not put. The lambda joined `Asha` with `Hello ` and `Hello Asha` is printed.
:::

:::fix
Task: Fix the compile error caused by mutating local variable `total` inside a lambda so `90` prints.
Hint: Lambdas cannot reassign captured local variables; replace `fees.forEach(...)` with a plain `for (int f : fees) { total += f; }` loop.
Why: Local variables referenced by a lambda must be effectively final, so `total += f` fails to compile whereas a regular enhanced-for loop mutates `total` safely.
Expected: 90
Code:
import java.util.List;

public class FixLambdaCapture {
  public static void main(String[] args) {
    List<Integer> fees = List.of(20, 30, 40);
    int total = 0;
    fees.forEach(f -> total += f);
    System.out.println(total);
  }
}
:::

## Interview Q&A

:::qa
Where can a lambda run?
---
Only where a functional interface is needed, meaning the interface has only one abstract method. A lambda has no type of its own; the type is fixed from the place of use.
:::

:::qa
Why cannot an outside variable be changed inside a lambda?
---
The lambda holds a copy of the variable. If the variable changes later, the copy will stay old. So the held variable should be effectively final.
:::

:::qa
What is the difference of `this` in a lambda and an anonymous class?
---
In a lambda, `this` is the outside class's object. In an anonymous class, `this` is of that anonymous object itself.
:::

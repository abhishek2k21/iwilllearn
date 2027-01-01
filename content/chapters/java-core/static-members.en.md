---
title: Static Members
slug: static-members
section: java-core
description: A static field is one shared slot on the class. A static method has no instance, so it cannot use this.
tags: [static, class, fields]
template: concept
interview:
  prompt: "A counter shared by all objects keeps resetting expectations, and a static method tries to use this. In 90 seconds: explain static fields, static methods and why main is static."
  junior: "Static means belongs to class, shared by objects. Static method cannot use instance variables directly. Main is static so JVM can call it; we can make counter static for counting objects."
  senior: "A static field is one slot on the class, so 100 objects share one counter, while instance fields are per-object on the heap. A static method has no this, so it cannot touch instance state without an object reference; main is static so the launcher calls it before any object exists. Guard: mutable static state leaks across tests and threads, so prefer instance state and use static mainly for constants and pure helpers."
---

## Why it matters

Every student name is different, but how many students there are in total is one number for all. A thing that is one for all objects is made `static`.

### First, these 3 things

- Every object has its own field values, like every student has its own `name`.
- A constructor runs as soon as the object is made. For every new object, the constructor runs once.
- Till now you have been writing `static` before methods, like `static int add(...)`.

## Definition

A `static` field belongs to the class, not to one object. All objects share that one field. A `static` method also belongs to the class. It can run with the class name, without making an object, like `Student.printTotal();`. A field and method without `static` belong to each object itself.

## How it works

Keep the difference clear:

| | Without `static` | With `static` |
| --- | --- | --- |
| Field belongs to | Each object itself | One for the whole class |
| Example | `name` — different for every student | `totalStudents` — one for all |
| How to use | From the object, like `s1.name` | From the class, like `Student.totalStudents` |

Whenever a new student is made, the constructor runs and `totalStudents++` increases the count by one. `++` means add 1 to the value. Two students were made, so the count became `2`.

Inside a `static` method, only `static` things can be used directly. In `printTotal()`, `totalStudents` will work, but `name` will not work, because `name` is different for every object and the method does not know which student name is needed.

The `main` method is also `static`. That is why the program starts without making an object.

:::check
Q: If `Counter` has `static int count = 0;` and you create 3 `Counter` objects, how many copies of `count` exist?
- [ ] 3 copies (one per object)
- [x] Only 1 copy (shared at the class level)
- [ ] 0 copies
Why: A `static` field belongs to the class itself, so all instances share that single variable.
:::

## Example

Now look at the full program. Two students are made and the total count prints.

```java CounterDemo.java run
class Student {
    String name;
    static int totalStudents = 0;

    Student(String name) {
        this.name = name;
        totalStudents++;
    }

    static void printTotal() {
        System.out.println("Total: " + totalStudents);
    }
}

public class CounterDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Student s1 = new Student("Rahul");
        Student s2 = new Student("Meera");
        System.out.println(s1.name);
        System.out.println(s2.name);
        Student.printTotal();
    }
}
```

```output
Rahul
Meera
Total: 2
```

What each line means:

- `class Student {` — the `Student` class starts.
- `String name;` — a field without `static`. Every student will have its own name.
- `static int totalStudents = 0;` — a `static` field. One count for the whole class, starting from `0`.
- `Student(String name) {` — the constructor, which takes the name.
- `this.name = name;` — the name goes into the `name` field of this object.
- `totalStudents++;` — the count increases by one. This line will run for every new student.
- `static void printTotal() {` — a `static` method is made. It belongs to the class.
- `System.out.println("Total: " + totalStudents);` — the total count prints.
- `Student s1 = new Student("Rahul");` — the first student is made. The count became `1`.
- `Student s2 = new Student("Meera");` — the second student is made. The count became `2`.
- `System.out.println(s1.name);` — `Rahul` prints.
- `System.out.println(s2.name);` — `Meera` prints. Both names are different.
- `Student.printTotal();` — the method runs with the class name, without an object. `Total: 2` prints.

:::check
Q: Why can't a `static` method access an instance field like `this.name` directly?
- [ ] `static` methods are always `private`
- [x] A `static` method runs on the class without any `this` instance
- [ ] Instance fields are deleted at runtime
Why: Without an object reference, a `static` method has no `this` to look up instance fields on.
:::

## Common mistakes

- Using a field without `static` inside a `static` method, like printing `name` in `printTotal()`. An error will come, because `name` belongs to one object.
- Thinking that every object will have its own `static` value. A `static` field is only one; all objects share it.
- Making every field `static`. Then all student names will become one. Put `static` only on the thing that is one for all.

## Summary

- A `static` field is one for the whole class; all objects share it.
- A field without `static` belongs to each object itself.
- A `static` method runs with the class name, like `Student.printTotal();`.
- Inside a `static` method, only `static` things are used directly.
- `main` is also `static`, so the program starts without an object.

## Practice

1. Try it yourself: make a `Book` class with `static int totalBooks = 0;`. In the constructor, do `totalBooks++`. Make three books and print `Book.totalBooks`.

:::answer
```java MyCounter.java run
class Book {
    static int totalBooks = 0;

    Book() {
        totalBooks++;
    }
}

public class MyCounter {
    public static void main(String[] args) {
        // khud try wala program
        Book b1 = new Book();
        Book b2 = new Book();
        Book b3 = new Book();
        System.out.println(Book.totalBooks);
    }
}
```

```output
3
```

Three books were made, the constructor ran three times, so the count `3` printed.
:::

:::fix
Task: Make `count` shared across all `Ticket` instances so creating 2 tickets prints `2`.
Hint: Declare `static int count = 0;` inside `Ticket`.
Why: Without `static`, each `Ticket` object gets its own separate `count` field that only reaches `1`.
Expected: 2
Code:
public class FixStaticCount {
  public static void main(String[] args) {
    new Ticket();
    Ticket t2 = new Ticket();
    System.out.println(t2.count);
  }
}

class Ticket {
  int count = 0;

  Ticket() {
    count++;
  }
}
:::

## Interview Q&A

:::qa
Whose field is a `static` field?
---
A `static` field is one for the whole class. All objects share that one field. If one object changes it, the change is seen by all objects.
:::

:::qa
How do we run a `static` method?
---
With the class name, without making an object. Like `Student.printTotal();`. Making an object is not needed, because the method belongs to the class.
:::

:::qa
Why is the `main` method `static`?
---
When the program starts, there is no object. Being `static`, `main` can run without an object.
:::

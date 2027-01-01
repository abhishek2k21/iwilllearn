---
title: Classes and Objects
slug: classes-and-objects
section: java-core
description: A class is the blueprint defining fields and methods, while each object created with new holds its own independent field values.
tags: [class, object, fields]
template: concept
interview:
  prompt: "Student b = a; then changing b.name also changes a.name, an unset String field prints null, and static main cannot call an instance method. In 90 seconds: explain what is really happening in memory."
  junior: "b = a copies the object, so maybe Java shares memory for saving space. String field should print empty because no value means blank. Main is static so we can make all methods static to call them directly without object."
  senior: "A class is the blueprint; each new creates a heap object with its own fields, defaulting to null, 0 or false. Student b = a copies only the reference, so both alias one object and a write through b is visible through a; a real copy needs a new Student. this.name = name separates field from parameter, and static main must create an object before calling instance methods. Trade-off: aliasing is cheap and often intended, but shared mutable objects surprise callers, so I copy or use immutable types at boundaries."
---

## Why it matters

Keeping a student name and marks in separate variables makes the code scattered. A class ties the name and marks in one place. Then one object is made for each student, with its own values.

### First, these 3 things

- A variable is a name that stores a value, like `String name = "Rahul";`.
- A method is a named piece of code. A `void` method gives no answer back.
- `new` means make a new thing, like `new StringBuilder()`.

## Definition

A class is a design. In it we say what one student will have: `name` and `marks`. A variable inside a class is called a field. An object is the real thing made from that design. `new Student()` makes one object. Every object has its own field values: one student name is `Rahul`, the other is `Meera`.

## How it works

A class is made like this: `class Student { ... }`. Inside it, fields are written, like `String name;`. Giving a value when making a field is not needed. The value is set later on the object.

The line to make an object is `Student s1 = new Student();`. On the left side is the type `Student` and the name `s1`. On the right side, `new Student()` makes the real object.

To reach an object field, a dot `.` is used. `s1.name = "Rahul";` means: put `Rahul` in the `name` field of the `s1` object. `s2.name` is different, because `s2` is another object.

A method can also be made inside a class, like `printInfo()`. This method uses the fields of the same object it runs on. In `s1.printInfo()`, `name` means the name of `s1`. Notice, there is no `static` before this method, because it runs on an object.

:::check
Q: When `Student s = new Student();` runs, what does the variable `s` hold?
- [ ] The entire `Student` class source code
- [x] A reference to the new `Student` object in memory
- [ ] Only an `int` value
Why: `new Student()` allocates the object on the heap and stores its reference in `s`.
:::

|  | Class | Object |
| --- | --- | --- |
| What it is | A design | The real thing made from that design |
| Example | `Student` | `s1` made with `new Student()` |
| Field value | Only the name is written | Every object has its own value |

## Example

Now look at the full program. There is one class, and two objects are made from it.

```java StudentDemo.java run
class Student {
    String name;
    int marks;

    void printInfo() {
        System.out.println(name + " - " + marks);
    }
}

public class StudentDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Student s1 = new Student();
        s1.name = "Rahul";
        s1.marks = 90;
        Student s2 = new Student();
        s2.name = "Meera";
        s2.marks = 85;
        s1.printInfo();
        s2.printInfo();
    }
}
```

```output
Rahul - 90
Meera - 85
```

What each line means:

- `class Student {` — a class named `Student` starts. This is a design.
- `String name;` and `int marks;` — two fields are made. Every student object will have its own name and its own marks.
- `void printInfo() {` — a method is made inside the class. It prints the name and marks.
- `Student s1 = new Student();` — the first object is made, named `s1`.
- `s1.name = "Rahul";` — `Rahul` goes into the `name` field of `s1`.
- `s1.marks = 90;` — `90` goes into the `marks` field of `s1`.
- `Student s2 = new Student();` — the second object is made, named `s2`. It is separate from `s1`.
- `s2.name = "Meera";` and `s2.marks = 85;` — the own values of `s2` are set. There is no effect on `s1`.
- `s1.printInfo();` — the name and marks of `s1` print: `Rahul - 90`.
- `s2.printInfo();` — the name and marks of `s2` print: `Meera - 85`.

:::check
Q: What happens at runtime if `Student s = null;` and you access `s.name`?
- [ ] It returns an empty string `""`
- [x] It throws `NullPointerException`
- [ ] It fails to compile
Why: A `null` reference points to no object, so reading a field or calling a method on it throws `NullPointerException`.
:::

## Common mistakes

- Using a field without making an object, like directly `Student.name = "Rahul";`. First make an object with `new Student()`, then use the dot.
- Forgetting `new`, like `Student s1 = Student();`. An object is always made with `new`.
- Thinking that changing one object value will change the other too. Every object has separate fields.

## Summary

- A class is a design; an object is the real thing made from that design.
- A variable inside a class is called a field.
- An object is made with `new`, like `Student s1 = new Student();`.
- Fields and methods are reached with a dot, like `s1.name` and `s1.printInfo()`.
- Every object has its own field values.

## Practice

1. Try it yourself: make a `Book` class with `String title` and `int pages` fields. Make one object, set the title `"Java Basics"` and pages `200`, and print both.

:::answer
```java MyBook.java run
class Book {
    String title;
    int pages;
}

public class MyBook {
    public static void main(String[] args) {
        // khud try wala program
        Book b = new Book();
        b.title = "Java Basics";
        b.pages = 200;
        System.out.println(b.title);
        System.out.println(b.pages);
    }
}
```

```output
Java Basics
200
```

Both fields of the object printed: first the title, then the pages.
:::

:::fix
Task: Fix the `NullPointerException` by creating a real `Book` object so `120` prints.
Hint: Replace `Book b = null;` with `Book b = new Book();`.
Why: Accessing `b.pages` when `b` is `null` throws `NullPointerException` because no object exists yet.
Expected: 120
Code:
public class FixNullBook {
  public static void main(String[] args) {
    Book b = null;
    b.pages = 120;
    System.out.println(b.pages);
  }
}

class Book {
  int pages;
}
:::

## Interview Q&A

:::qa
What is the difference between a class and an object?
---
A class is a design, in which fields and methods are written. An object is the real thing made from that design, made with `new`.
:::

:::qa
What is a field?
---
A variable inside a class is called a field. Every object has its own value for the field.
:::

:::qa
How do we reach the field of an object?
---
With a dot, like `s1.name`. A method also runs with a dot, like `s1.printInfo()`.
:::

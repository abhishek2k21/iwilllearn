---
title: Constructors
slug: constructors
section: java-core
description: A constructor runs automatically on new to initialize fields—it has the class name, no return type, and removes the empty default once written.
tags: [constructor, new, overloading]
template: concept
interview:
  prompt: "A class with void Student() leaves fields at 0 and null, new Student() stops compiling after a parameterized constructor is added, and name = name does nothing. In 90 seconds: explain each one."
  junior: "void constructor is also constructor, Java calls it automatically. Default constructor is always given by Java, so new Student() should work. name = name assigns value, maybe field is private so it is not updating."
  senior: "A constructor has the class name and no return type; void makes it an ordinary method new never calls, leaving fields 0 and null. The compiler supplies a no-arg constructor only when I declare none, so adding Student(String) removes the free default and new Student() fails until I write it. name = name assigns the parameter to itself; this.name = name targets the field. I validate invariants in the constructor and chain overloads with this(...). Trade-off: many overloads get unreadable, where a factory or builder takes over."
---

## Why it matters

After making an object, setting every field in a separate line is long, and a field can be forgotten. A constructor sets all values together as soon as the object is made.

### First, these 3 things

- A class is a design and an object is the real thing made from it. An object is made with `new`.
- A variable inside a class is called a field. A field is reached with a dot, like `s1.name`.
- A parameter is a value that goes inside a method, like `10` and `20` in `add(10, 20)`.

## Definition

A constructor is a special part inside a class that runs by itself as soon as the object is made. Its name is exactly like the class name. No type is written before it, not even `void`. Its work is to set the starting values of the fields.

## How it works

A constructor is written like this: `Book(String t, int p) { title = t; pages = p; }`. When you write `new Book("Java Basics", 200)`, `"Java Basics"` goes into parameter `t` and `200` goes into parameter `p`. Then `title = t;` puts that value into the field.

One class can have more than one constructor, as long as their parameters are different. In the program above there are two: one with no parameter, one with two parameters. Java looks at the values and runs the right one.

Notice one thing. If you write no constructor in a class, Java itself gives an empty constructor, so `new Book()` works. But as soon as you write a constructor with parameters, Java stops giving the empty one. Then if you want `new Book()`, you must write that one yourself too, like it is written above.

:::check
Q: Once you write a parameterized constructor `Book(String title)`, does Java still generate a default no-arg constructor `Book()`?
- [ ] Yes, Java always generates one
- [x] No, you must write `Book()` explicitly if you still need it
- [ ] Only for `static` classes
Why: The compiler only inserts a default no-arg constructor when a class defines zero constructors.
:::

|  | Constructor | Method |
| --- | --- | --- |
| Name | Same as the class name | Its own separate name |
| Type before it | No type, not even `void` | We write a type or `void` |
| When it runs | By itself when the object is made | It has to be run by writing its name |

## Example

Now look at the full program. One book is made with values, the other without values.

```java BookDemo.java run
class Book {
    String title;
    int pages;

    Book() {
        title = "No Title";
        pages = 0;
    }

    Book(String t, int p) {
        title = t;
        pages = p;
    }
}

public class BookDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Book b1 = new Book("Java Basics", 200);
        Book b2 = new Book();
        System.out.println(b1.title + " - " + b1.pages);
        System.out.println(b2.title + " - " + b2.pages);
    }
}
```

```output
Java Basics - 200
No Title - 0
```

What each line means:

- `class Book {` — the `Book` class starts.
- `String title;` and `int pages;` — two fields are made.
- `Book() {` — the constructor with no parameter. The name is like the class, and there is no type before it.
- `title = "No Title";` and `pages = 0;` — the starting values of a book without values are set.
- `Book(String t, int p) {` — the second constructor, which takes one `String` and one `int`.
- `title = t;` and `pages = p;` — the parameter values go into the fields.
- `Book b1 = new Book("Java Basics", 200);` — the object is made and the second constructor runs. Title and pages are set.
- `Book b2 = new Book();` — the object is made and the first constructor runs.
- `System.out.println(b1.title + " - " + b1.pages);` — `Java Basics - 200` prints.
- `System.out.println(b2.title + " - " + b2.pages);` — `No Title - 0` prints.

:::check
Q: Why does a constructor have no return type (not even `void`)?
- [ ] Return types are optional on constructors
- [x] A constructor initializes a new instance and uses the class name without a return type
- [ ] Adding `void` makes it `static`
Why: Adding `void` turns it into an ordinary method instead of a constructor.
:::

## Common mistakes

- Writing `void` or any type before a constructor, like `void Book()`. Then it is not a constructor, it becomes a normal method and does not run when the object is made.
- Writing the constructor name different from the class. The name must be exactly like the class, including capital and small letters.
- Writing only a constructor with parameters and then trying to run `new Book()`. If you want the empty one, write it too.

## Summary

- A constructor runs by itself as soon as the object is made.
- Its name is like the class name and there is no type before it.
- Values come through parameters and are set in the fields.
- One class can have many constructors with different parameters.
- As soon as you write a constructor with parameters, Java stops giving the empty one.

## Practice

1. Try it yourself: make a `Student` class with `String name` and `int marks` fields. Make one constructor that takes both values. Make an object with `new Student("Meera", 85)` and print both.

:::answer
```java MyStudent.java run
class Student {
    String name;
    int marks;

    Student(String n, int m) {
        name = n;
        marks = m;
    }
}

public class MyStudent {
    public static void main(String[] args) {
        // khud try wala program
        Student s = new Student("Meera", 85);
        System.out.println(s.name + " - " + s.marks);
    }
}
```

```output
Meera - 85
```

The constructor set the name and marks, so `Meera - 85` printed.
:::

:::fix
Task: Remove the stray `void` return type on the `User` constructor so `new User("Aman")` prints `Aman`.
Hint: Constructors never have a return type; change `void User(String n)` to `User(String n)`.
Why: Writing `void` turns `User(String n)` into a regular method instead of a constructor.
Expected: Aman
Code:
public class FixCtor {
  public static void main(String[] args) {
    User u = new User("Aman");
    System.out.println(u.name);
  }
}

class User {
  String name;

  void User(String n) {
    name = n;
  }
}
:::

## Interview Q&A

:::qa
What is a constructor?
---
A constructor is the part of a class that runs by itself as soon as the object is made. Its work is to set the starting values of the fields.
:::

:::qa
Why is no type written before a constructor?
---
A constructor does not send any answer back. So there is no type before it, not even `void`.
:::

:::qa
Why does the empty constructor stop when we write one with parameters?
---
Java gives the empty constructor only when the class has no constructor. As soon as we write even one constructor, Java stops giving the empty one.
:::

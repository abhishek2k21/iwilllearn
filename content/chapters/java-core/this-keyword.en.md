---
title: The this Keyword
slug: this-keyword
section: java-core
description: this refers to the current object executing a method or constructor. this() delegates to another constructor and must be the first statement.
tags: [this, constructor, shadowing]
template: concept
interview:
  prompt: "A constructor does name = name and the field stays null; three constructors duplicate setup. In 90 seconds: explain this, shadowing and this() chaining."
  junior: "this refers to current object, so this.name is field and name is parameter. this() calls another constructor and can be placed anywhere in constructor body."
  senior: "Without this, name = name assigns the parameter to itself and the field stays null; this.name breaks shadowing by naming the current object's field. this(...) delegates to another constructor, must be the first statement, and lets one canonical constructor hold validation for all 3 overloads. Guard: you cannot call both this(...) and super(...) explicitly, and this is unavailable in static methods since no instance exists."
---

## Why it matters

In a constructor, keeping the parameter name the same as the field name feels good: both are named `name`. But then how does Java know which `name` is the field and which is the parameter? This is the work of `this`.

### First, these 3 things

- A field is a variable inside a class. Every object has its own field values.
- A constructor runs as soon as the object is made and sets the starting field values.
- A parameter is a value that comes inside a constructor or method.

## Definition

`this` means: this very object, the one work is happening on now. `this.name` means the `name` field of this object. If you write only `name`, it is understood as the parameter, because the parameter is near. So `this.name = name;` means: put the value of parameter `name` into the field `name` of this object.

## How it works

First look at the wrong way. If in the constructor you write only `name = name;`, both sides are the parameter. The parameter will copy into itself and the field will stay empty. The empty value of a `String` field is `null`, which means nothing. On printing, `null` will show.

The correct way is `this.name = name;`. With `this.` on the left side, it becomes the field. The `name` on the right side is the parameter.

The second work of `this` is running one constructor from another constructor. `this(name, 0);` means: run that constructor of this same class which takes a `String` and an `int`. This line must be the very first line of the constructor. With this, the same work does not have to be written in two places.

:::check
Q: Inside `User(String name)`, why does `name = name;` fail to set the object's field?
- [ ] Parameters are read-only
- [x] Both `name` refer to the parameter; you need `this.name = name;` to target the field
- [ ] Constructors cannot assign fields
Why: The parameter shadows the field name, so `this.name` is required to refer to the current object's field.
:::

| Written | Meaning | When to use it |
| --- | --- | --- |
| `this.name` | The `name` field of this object | When the field and parameter have the same name |
| `name` | The parameter `name` | When we need the value of the parameter |
| `this(...)` | Run another constructor | When one constructor has to run another |

## Example

Now look at the full program. The second constructor runs the first one with `this(...)`.

```java ThisDemo.java run
class Student {
    String name;
    int marks;

    Student(String name, int marks) {
        this.name = name;
        this.marks = marks;
    }

    Student(String name) {
        this(name, 0);
    }

    void printInfo() {
        System.out.println(this.name + " - " + this.marks);
    }
}

public class ThisDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Student s1 = new Student("Rahul", 90);
        Student s2 = new Student("Meera");
        s1.printInfo();
        s2.printInfo();
    }
}
```

```output
Rahul - 90
Meera - 0
```

What each line means:

- `class Student {` — the `Student` class starts, with `name` and `marks` fields.
- `Student(String name, int marks) {` — the constructor parameter names are the same as the fields.
- `this.name = name;` — the `name` on the right is the parameter. Its value goes into the field `name` of this object.
- `this.marks = marks;` — the value of parameter `marks` goes into the field `marks`.
- `Student(String name) {` — the second constructor, which takes only the name.
- `this(name, 0);` — the first constructor runs, with the name and marks `0`. This line is first.
- `void printInfo() {` — the method that prints the name and marks.
- `System.out.println(this.name + " - " + this.marks);` — the fields of this object print. Here it will work even without `this.`, because there is no parameter.
- `Student s1 = new Student("Rahul", 90);` — the first object is made, name `Rahul`, marks `90`.
- `Student s2 = new Student("Meera");` — the second object is made. Marks were not given, so `0` came.
- `s1.printInfo();` — `Rahul - 90` prints.
- `s2.printInfo();` — `Meera - 0` prints.

:::check
Q: Where must `this(...)` appear when one constructor calls another constructor in the same class?
- [ ] At the end of the constructor
- [x] As the very first statement in the constructor
- [ ] Anywhere inside the constructor
Why: Java requires explicit constructor chaining with `this(...)` to be the first statement.
:::

## Common mistakes

- Writing `name = name;` in the constructor. The field will stay empty and `null` will print. The correct way is `this.name = name;`.
- Not keeping `this(name, 0);` as the first line of the constructor. This line must be first, otherwise an error comes.
- Using `this` in a `static` method. A `static` method does not run on one object, so `this` has no meaning there.

## Summary

- `this` means this very object.
- `this.name` is the field, only `name` is the parameter.
- When the parameter and field names are the same, `this.` is needed.
- `this(...)` runs one constructor from another constructor.
- `this(...)` is the very first line of the constructor.

## Practice

1. Try it yourself: make a `Book` class with a `String title` field. Keep the constructor parameter also as `title` and write `this.title = title;`. Make `new Book("Java Basics")` and print the title.

:::answer
```java MyThis.java run
class Book {
    String title;

    Book(String title) {
        this.title = title;
    }
}

public class MyThis {
    public static void main(String[] args) {
        // khud try wala program
        Book b = new Book("Java Basics");
        System.out.println(b.title);
    }
}
```

```output
Java Basics
```

The parameter value went into the `this.title` field, so `Java Basics` printed.
:::

:::fix
Task: Fix the field shadowing bug in `Member` so `Meera` prints instead of `null`.
Hint: Change `name = name;` to `this.name = name;`.
Why: Without `this.`, the parameter assigns to itself and leaves the object's `name` field `null`.
Expected: Meera
Code:
public class FixThis {
  public static void main(String[] args) {
    Member m = new Member("Meera");
    System.out.println(m.name);
  }
}

class Member {
  String name;

  Member(String name) {
    name = name;
  }
}
:::

## Interview Q&A

:::qa
What does `this` mean?
---
`this` means this very object, the one work is happening on now. `this.name` is the `name` field of that object.
:::

:::qa
In `this.name = name;`, how are the two `name` different?
---
The left `this.name` is the field. The right `name` is the parameter. The value of the parameter goes into the field.
:::

:::qa
Where do we write `this(...)`?
---
`this(...)` runs another constructor from one constructor. It is the very first line of the constructor.
:::

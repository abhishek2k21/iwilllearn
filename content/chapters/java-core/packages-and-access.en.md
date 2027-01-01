---
title: Packages and Access
slug: packages-and-access
section: java-core
description: A package maps a namespace to folders. public, protected, package-private, and private control who can access a class or member.
tags: [package, access, private]
template: concept
interview:
  prompt: "Two libraries both have a User class, and a helper meant for one package is being called from everywhere. In 90 seconds: how do packages and access modifiers fix this?"
  junior: "Put classes in different packages so names do not clash. Make things private or public as needed; protected means subclasses can access. Package name should match folder so Java finds files."
  senior: "Package is the namespace, so com.a.User and com.b.User coexist, and the folder path must match the package or compilation and class loading fail. Default to private, widen only as needed: package-private for same-package helpers, protected adds subclasses in other packages, public is API forever. Trade-off: every public member is a maintenance promise, so I keep the helper package-private instead of public just to silence one compile error."
---

## Why it matters

In a big program there are many classes. Keeping them in the right place and deciding which thing will be used from where is the work of package and access.

### First, these 3 things

- A `private` field does not change directly from outside. The value comes from a getter method.
- A `public` method can run from outside.
- A class is a design and an object is made with `new`.

## Definition

A package is a group of classes, like files kept in one folder. In the first line of the file, writing `package` tells which group this class is in. If a class of another package has to be used, we write `import`. Access means: which thing can be used from where. Words like `public` and `private` decide this.

## How it works

The package line looks like this. This is only to explain; it is not in the program below:

```java
package com.example.school;
import java.util.ArrayList;
```

The first line says this class is in the `com.example.school` group. The second line brings the `ArrayList` class from the `java.util` group. `import` always comes after `package` and before the class.

Now understand the four levels of access:

| Word | From where it will be used |
| --- | --- |
| `private` | Only inside that class |
| write nothing | Only inside that package |
| `protected` | In that package, and also in the child class |
| `public` | From everywhere |

The rule is simple: keep fields `private`, keep needed methods `public`. The thing that should not go outside, keep it closed.

:::check
Q: When a class member has no access modifier (package-private), who can access it?
- [ ] Any class in any package
- [x] Only classes in the same package
- [ ] Only subclasses in other packages
Why: Package-private visibility restricts access to classes within the same package.
:::

## Example

Now look at the full program. The name is `private`, so it came from the getter. Marks is `public`, so it came directly.

```java AccessDemo.java run
class Student {
    private String name;
    public int marks;

    Student(String name, int marks) {
        this.name = name;
        this.marks = marks;
    }

    public String getName() {
        return name;
    }
}

public class AccessDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Student s = new Student("Rahul", 90);
        System.out.println(s.getName());
        System.out.println(s.marks);
    }
}
```

```output
Rahul
90
```

What each line means:

- `class Student {` — the Student class starts.
- `private String name;` — the name is `private`. It will not come directly from outside.
- `public int marks;` — marks is `public`. It can come directly from outside.
- `Student(String name, int marks) {` — the constructor takes both values.
- `this.name = name;` and `this.marks = marks;` — both fields are set.
- `public String getName() {` — the getter method; it can run from outside.
- `return name;` — the name is sent back.
- `Student s = new Student("Rahul", 90);` — the object is made.
- `System.out.println(s.getName());` — the name came from the getter. `Rahul` printed.
- `System.out.println(s.marks);` — marks is `public`, it came directly. `90` printed.

:::check
Q: What extra access does `protected` give compared to package-private?
- [ ] Any class in any package can access it
- [x] Subclasses in other packages can also access it, in addition to the same package
- [ ] Only the declaring class can access it
Why: `protected` grants same-package access plus inheritance access for subclasses in other packages.
:::

## Common mistakes

- Using a `private` field directly from outside, like `s.name`. An error will come. Use the getter method.
- Writing `import` inside the class or before `package`. The order is: first `package`, then `import`, then the class.
- Making everything `public`. Then anyone can spoil the value from anywhere. Keep fields `private`.

## Summary

- A package is a group of classes. `package` comes in the first line.
- For a class of another package, we write `import`.
- `private` works only in that class, `public` works everywhere.
- If you write nothing, it works only in that package.
- Field `private`, needed method `public` — this is the correct rule.

## Practice

1. Try it yourself: make a `Book` class with `private String title` and a `public String getTitle()` method. Set the title `"Java Basics"` from the constructor and print it from the getter.

:::answer
```java MyAccess.java run
class Book {
    private String title;

    Book(String title) {
        this.title = title;
    }

    public String getTitle() {
        return title;
    }
}

public class MyAccess {
    public static void main(String[] args) {
        // khud try wala program
        Book b = new Book("Java Basics");
        System.out.println(b.getTitle());
    }
}
```

```output
Java Basics
```

The title was `private`, so it came from the getter and `Java Basics` printed.
:::

:::fix
Task: Fix the access modifier on `Vault.code` so same-package class `FixPkgAccess` can read it and print `42`.
Hint: Remove `private` from `private int code = 42;` so it becomes package-private.
Why: `private` members are hidden even from classes in the same package, whereas package-private members are visible within the package.
Expected: 42
Code:
public class FixPkgAccess {
  public static void main(String[] args) {
    Vault v = new Vault();
    System.out.println(v.code);
  }
}

class Vault {
  private int code = 42;
}
:::

## Interview Q&A

:::qa
What is a package?
---
A package is a group of classes. In the first line of the file, writing `package` tells which group this class is in.
:::

:::qa
When do we write `import`?
---
When a class of another package has to be used. Without `import`, Java does not find that class.
:::

:::qa
What is the difference between `private` and `public`?
---
`private` works only inside that class. `public` works from everywhere. So keep the field `private` and the needed method `public`.
:::

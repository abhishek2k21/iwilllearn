---
title: Nested Classes
slug: nested-classes
section: java-core
description: A class inside another class can be a static nested class, a non-static inner class, a local class inside a method/block, or an anonymous class.
tags: [nested, inner, anonymous]
template: concept
interview:
  prompt: "new Desk.Counter() fails for an inner class, a long-lived inner object keeps a big outer object in memory, and a Builder is written as a static nested class. In 90 seconds: choose between static nested, inner, local and anonymous classes."
  junior: "Nested class is inside class so we create it with outer class name always. Inner class holding outer object is good because it can access fields. Static nested cannot access anything, so it is less useful than inner."
  senior: "A non-static inner class holds a hidden reference to its outer instance, so it is created with new Desk().new Counter() and can read private outer fields; that reference also keeps the whole Desk alive while the Counter is reachable, a leak when a small listener outlives a big screen. A static nested class has no outer reference, which is why Builder-style helpers use it, and it is my default. Local and anonymous classes suit one-off behaviour and follow effectively final capture. Trade-off: inner classes buy easy outer-state access at the cost of coupling and retention."
---

## Why it matters

A small class is of use to only one big class. Keeping it in a separate file is useless. You can keep a class inside a class. But the inside class is of two kinds, and if the wrong kind is chosen, the code does not even compile.

### First, these 3 things

- A `static` thing is of the class, not of the object. It is found by the class name.
- An object is made with `new`. A field is the object's data.
- A `private` field is found only inside that class.

## Definition

A class written inside a class is called a nested class. The outside class is the outer, the inside one is inner or nested. If `static` is written on the inside one, it is a static nested class. If `static` is not there, it is a non-static inner class. The difference of both shows in making objects.

## How it works

There are four kinds:

| Kind | Where it is written | Outer object needed? |
| --- | --- | --- |
| Static nested class | Inside a class, with `static` | No |
| Inner class | Inside a class, without `static` | Yes |
| Local class | Inside a method | Runs inside the method only |
| Anonymous class | Without a name, at the place where the object is needed | For one-time work |

Understand the biggest difference:

- A static nested class stands separate from the outer class. The object is made like this: `new Desk.Label()`. An outer object is not needed. It can see the outer's `private static` things, but not the fields of any one object.
- An inner class is tied with every object. It keeps a hidden reference of the outer object. Reference means the object's address. That is why it can read the outer's `private` fields also. The object is made like this: `new Desk().new Counter()`. First the outer object, then the inner object from it.
- That same hidden reference is also a trap. If the inner object is alive, the outer object will also stay alive in memory, even if it is big. A small listener can keep holding a big screen. This is called a memory leak.
- So keep the first choice as a static nested class. A helping class like Builder is usually static nested. Take an inner class only when the outer object's data is really needed.
- Local and anonymous classes are for one-time small work. Anonymous means a class without a name, like `new Runnable() { ... }`.

:::check
Q: What is the key difference between a `static` nested class and a non-static inner class?
- [ ] Static nested classes cannot have methods
- [x] A static nested class does not hold an implicit reference to an outer instance
- [ ] Inner classes cannot access `private` outer fields
Why: A non-static inner class requires an enclosing `Outer` object, while a `static` nested class does not.
:::

## Example

Now see the full program. `Label` is static nested, `Counter` is inner. The way to make objects of both is different.

```java NestedDemo.java run
class Desk {
    private int cups = 3;

    static class Label {
        String text() {
            return "Desk";
        }
    }

    class Counter {
        int count() {
            return cups;
        }
    }
}

public class NestedDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Desk.Label label = new Desk.Label();
        System.out.println(label.text());
        Desk desk = new Desk();
        Desk.Counter counter = desk.new Counter();
        System.out.println(counter.count());
    }
}
```

```output
Desk
3
```

Meaning of every line:

- `class Desk {` — the outer class `Desk` starts.
- `private int cups = 3;` — every desk object's own `cups` field, value `3`.
- `static class Label {` — a static nested class. It is not tied to an outer object.
- `String text() { return "Desk"; }` — the method of `Label` gives the text `Desk`.
- `class Counter {` — an inner class. There is no `static`, so it is tied to an outer object.
- `int count() { return cups; }` — `Counter` can read the outer object's `private` field `cups`, because it has the outer's reference.
- `Desk.Label label = new Desk.Label();` — the object of the static nested class is made by the class name. An outer object is not needed.
- `System.out.println(label.text());` — `Desk` is printed.
- `Desk desk = new Desk();` — first the outer object is made.
- `Desk.Counter counter = desk.new Counter();` — the inner object is made from the outer object: `desk.new Counter()`. If only `new Counter()` were written, a compile error would come.
- `System.out.println(counter.count());` — the value of `cups`, `3`, is printed.

:::check
Q: When does `Outer.Inner obj = new Outer.Inner();` compile?
- [ ] When `Inner` is non-static
- [x] When `Inner` is a `static` nested class
- [ ] Never in Java
Why: Only a `static` nested class can be instantiated without an `Outer` instance.
:::

## Common mistakes

- Making an inner class object with `new Counter()`. An outer object is needed: write `desk.new Counter()`.
- Taking an inner class without need. It keeps holding the outer object in memory. Keep the first choice static nested.
- Trying to read the outer object's field from a static nested class. It has no outer object.
- Making an anonymous class long. If the work is long, a named class or a separate method stays clean.

## Summary

- A class inside a class is a nested class.
- A static nested class does not need an outer object. It is made with `new Desk.Label()`.
- An inner class is tied to the outer object. It is made with `desk.new Counter()` and can read the outer's `private` fields.
- An inner class keeps the outer object alive in memory. So the first choice is static nested.
- Local and anonymous classes are for one-time small work.

## Practice

1. Try yourself: make a `Runnable` with an anonymous class that prints `Hi`. Then call `run()`. `Runnable` is an interface with one method `run()`.

:::answer
```java MyNested.java run
public class MyNested {
    public static void main(String[] args) {
        // khud try wala program
        Runnable task = new Runnable() {
            @Override
            public void run() {
                System.out.println("Hi");
            }
        };
        task.run();
    }
}
```

```output
Hi
```

The class without a name was made at the place where the object was needed. On calling `run()`, `Hi` is printed.
:::

:::fix
Task: Instantiate the non-static inner class `Counter` properly inside `static main` so `3` prints.
Hint: A non-static inner class requires an outer instance; change `new Counter()` to `new FixInnerClass().new Counter()`.
Why: `Counter` reads the outer instance field `cups`, so it must be constructed through an enclosing `FixInnerClass` instance rather than standalone from `static main`.
Expected: 3
Code:
public class FixInnerClass {
  private final int cups = 3;

  class Counter {
    int count() {
      return cups;
    }
  }

  public static void main(String[] args) {
    Counter c = new Counter();
    System.out.println(c.count());
  }
}
:::

## Interview Q&A

:::qa
What is the biggest difference between a static nested and an inner class?
---
A static nested class does not need an outer object; it is made with `new Desk.Label()`. An inner class is tied to the outer object; it is made with `desk.new Counter()` and can read the outer's fields.
:::

:::qa
Why can an inner class cause a memory leak?
---
It keeps a hidden reference of the outer object. If the inner object is alive, the big outer object will also stay alive in memory, even if its work is finished.
:::

:::qa
Why is a Builder static nested?
---
It does not need the outer object's data. By keeping it static nested, it stands separate and does not keep holding the outer object.
:::

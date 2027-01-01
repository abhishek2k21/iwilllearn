---
title: Interfaces
slug: interfaces
section: java-core
description: An interface defines a method contract that classes implement. A class can implement multiple interfaces and inherit default methods.
tags: [interface, implements, default]
template: concept
interview:
  prompt: "A class must be both Payable and Trackable, two interfaces give conflicting default methods, an implemented method without public fails, and an interface constant is shared by all objects. In 90 seconds: explain the interface rules at play."
  junior: "Class can extend only one class, so it cannot be both Payable and Trackable, we need to merge interfaces. Default method conflict Java will pick first interface. Constant in interface is per object like normal field."
  senior: "A class extends one superclass but implements many interfaces, so Payable plus Trackable is fine: multiple inheritance of type without state. Interface methods are implicitly public abstract, so implementations must be public or compilation fails. When two default methods clash, the class overrides and can delegate via Payable.super.pay(). Interface fields are implicitly public static final, one shared constant, not per-object state. Trade-off: defaults let an interface evolve without breaking implementers, but with no instance fields, shared state still needs an abstract class."
---

## Why it matters

One class can `extends` only one class. But one thing can do many works: a duck flies and also swims. With an interface, one class can take many lists of work together.

### First, these 3 things

- An interface is only a list of work, without code. A class writes `implements` and writes the code itself.
- An abstract class is a half-made class. One class can `extends` only one class.
- If the variable type is kept as the parent or interface, an object of the child can come.

## Definition

An interface is a list of work. In it there is only the line of the method, not the code. The class that takes the list writes `implements` and writes the code of every method itself. One class can take many interfaces together. An object of an interface is not made directly.

## How it works

`class Duck implements Flyable, Swimmable` means Duck will complete both lists. It will have to write `fly()` and also `swim()`. If even one is forgotten, an error will come. Writing `public` before both methods is needed.

There is one more special thing in an interface. In it, a `default` method can be made, in which the code is already there. The class can keep it as it is if it wants, or change it. And a value kept in an interface is always fixed; it cannot be changed.

You can also keep the variable type as an interface. In `Flyable f = new Duck();`, `f.fly()` will work, but `f.swim()` will not work, because `swim` is not in the list of `Flyable` at all. Java looks at the list of the variable type.

:::check
Q: How many interfaces can a single Java class implement using `implements`?
- [ ] Only 1 interface
- [x] Multiple interfaces (comma-separated)
- [ ] At most 2 interfaces
Why: While Java restricts classes to single inheritance (`extends`), a class can implement any number of interfaces.
:::

|  | Interface | Class |
| --- | --- | --- |
| What it is | A list of work, without code | The real code of the list |
| Object is made | No | Yes |
| Joining word | `implements` | A parent is made with `extends` |

## Example

Now look at the full program. The duck does both works.

```java InterfaceDemo.java run
interface Flyable {
    void fly();
}

interface Swimmable {
    void swim();
}

class Duck implements Flyable, Swimmable {
    public void fly() {
        System.out.println("Duck is flying");
    }

    public void swim() {
        System.out.println("Duck is swimming");
    }
}

public class InterfaceDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Duck d = new Duck();
        d.fly();
        d.swim();
        Flyable f = new Duck();
        f.fly();
    }
}
```

```output
Duck is flying
Duck is swimming
Duck is flying
```

What each line means:

- `interface Flyable {` — the first interface: the work of flying.
- `void fly();` — one work in the list: `fly`. There is no code.
- `interface Swimmable {` — the second interface: the work of swimming.
- `void swim();` — one work in the list: `swim`.
- `class Duck implements Flyable, Swimmable {` — Duck took both lists. They are separated by a comma.
- `public void fly() {` — the code of `fly`. `public` is needed.
- `System.out.println("Duck is flying");` — the flying message prints.
- `public void swim() {` — the code of `swim`.
- `System.out.println("Duck is swimming");` — the swimming message prints.
- `Duck d = new Duck();` — the Duck object is made.
- `d.fly();` — `Duck is flying` prints.
- `d.swim();` — `Duck is swimming` prints.
- `Flyable f = new Duck();` — variable type `Flyable`, object Duck.
- `f.fly();` — `fly` is in the list of `Flyable`, so it worked. `Duck is flying` printed.

:::check
Q: A field declared inside an interface (such as `int MAX = 10;`) is implicitly what?
- [ ] `private` and mutable
- [x] `public static final` (a constant)
- [ ] A `protected` instance field
Why: Interfaces do not hold per-object instance state, so every interface field is implicitly `public static final`.
:::

## Common mistakes

- Not writing the code of some method of the interface. Every work of the list will have to be completed.
- Forgetting `public` before the method. The interface method must be `public` in the class.
- Trying to make an object of an interface, like `new Flyable()`. The object is always made of a class.

## Summary

- An interface is a list of work, without code.
- One class can `implements` many interfaces together.
- Every method of the list has to be written by the class with `public`.
- If the variable type is an interface, only the methods of that list will work.
- An object of an interface is not made directly.

## Practice

1. Try it yourself: make a `Drawable` interface with `void draw();`. Make a `Circle` class that `implements` it and prints `Drawing circle`. Make an object and run `draw()`.

:::answer
```java MyDraw.java run
interface Drawable {
    void draw();
}

class Circle implements Drawable {
    public void draw() {
        System.out.println("Drawing circle");
    }
}

public class MyDraw {
    public static void main(String[] args) {
        // khud try wala program
        Circle c = new Circle();
        c.draw();
    }
}
```

```output
Drawing circle
```

Circle completed the work of the list, so `Drawing circle` printed.
:::

:::fix
Task: Add the missing `public` modifier on `UpiPayment.pay()` so the program compiles and prints `500`.
Hint: Change `int pay()` in `UpiPayment` to `public int pay()`.
Why: Interface methods are implicitly `public`, so implementing methods cannot reduce visibility to package-private.
Expected: 500
Code:
public class FixInterfaceVis {
  public static void main(String[] args) {
    Payable p = new UpiPayment();
    System.out.println(p.pay());
  }
}

interface Payable {
  int pay();
}

class UpiPayment implements Payable {
  int pay() {
    return 500;
  }
}
:::

## Interview Q&A

:::qa
What is an interface?
---
An interface is a list of work, without code. The `implements` class writes the code of every method of the list itself.
:::

:::qa
How many interfaces can one class take?
---
It can take many interfaces together. A class can `extend` only one class, but interfaces can be many.
:::

:::qa
Why do the methods of an interface have to be written `public`?
---
The list of an interface is open for everyone. So in the class, every method has to be written with `public`.
:::

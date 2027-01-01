---
title: Abstract Classes
slug: abstract-classes
section: java-core
description: An abstract class cannot be instantiated directly with new. It holds shared state and logic while forcing concrete subclasses to implement abstract methods.
tags: [abstract, class, fare]
template: concept
interview:
  prompt: "A Vehicle base class has shared name and distance state, but each subclass calculates fare differently and one subclass silently charges 0. In 90 seconds: how do you design it with an abstract class, and why not an interface or a dummy method?"
  junior: "Abstract class means we cannot create its object, so we make subclasses for each vehicle. Parent fare method can return 0 and child will override it. Interface also cannot create object, so both are almost same, abstract is used when inheritance is needed."
  senior: "I put shared fields, a constructor and the common template flow in abstract Vehicle, and declare fare() abstract so every concrete subclass must implement it; a dummy return 0 compiles but silently charges 0 when someone forgets an override. The subclass constructor must call super(name) first if the parent has no no-arg constructor. Trade-off: Java allows only one superclass, so I use an abstract class for shared state and identity, and interfaces for extra capabilities a class may combine, such as Payable plus Trackable."
---

## Why it matters

Every shape has a different way to find the area: square has a different way, rectangle has a different way. But all have a name and all have an area. An abstract class keeps the common thing itself and leaves the different work to the child.

### First, these 3 things

- With `extends`, the child class takes the things of the parent. `super(...)` runs the parent constructor.
- Override means the child writes the parent method again in its own way.
- An interface is only a list of work, without code. A class `implements` it and writes the code.

## Definition

An abstract class is a half-made class. In it, some methods are complete, with code. Some methods are only names, without code. A method without code is called an abstract method. An object of an abstract class cannot be made directly. The child class `extends` it and writes the code of the abstract method; then the object is made.

## How it works

In `abstract class Shape` there are three things. There is a `name` field. `printName()` is a complete method, with code. `abstract double area();` is only one line; there is no code. This means: every shape will have an area, but the child will tell the way to find it.

Both `Square` and `Rectangle` `extends` `Shape`. Both will have to write the code of `area()`. If you do not write it, an error will come. The way of both is different: in square `side * side`, in rectangle `length * width`.

`new Shape("Circle")` will not work, because Shape is half-made. The object is always made of the child class. But you can keep the variable type as `Shape`, like `Shape s1 = new Square(5);`.

The difference from an interface is this: in an abstract class there can be fields, a constructor, and complete methods. In an interface, mostly there is only a list of work.

:::check
Q: Can you instantiate an `abstract class Shape` directly with `new Shape()`?
- [ ] Yes, if it defines a constructor
- [x] No, abstract classes cannot be instantiated directly (compile error)
- [ ] Only inside `main`
Why: An abstract class may contain unimplemented abstract methods, so only a concrete subclass can be instantiated.
:::

|  | Abstract method | Complete method |
| --- | --- | --- |
| Has code | No, only the name | Yes, the code is written |
| Who writes the code | The child class | The same class |
| Example | `abstract void sound();` | `void printName() { ... }` |

## Example

Now look at the full program. The name of both shapes printed from the common method; the area came out in their own ways.

```java ShapeDemo.java run
abstract class Shape {
    String name;

    Shape(String name) {
        this.name = name;
    }

    abstract double area();

    void printName() {
        System.out.println("Shape: " + name);
    }
}

class Square extends Shape {
    int side;

    Square(int side) {
        super("Square");
        this.side = side;
    }

    @Override
    double area() {
        return side * side;
    }
}

class Rectangle extends Shape {
    int length;
    int width;

    Rectangle(int length, int width) {
        super("Rectangle");
        this.length = length;
        this.width = width;
    }

    @Override
    double area() {
        return length * width;
    }
}

public class ShapeDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Shape s1 = new Square(5);
        Shape s2 = new Rectangle(4, 6);
        s1.printName();
        System.out.println(s1.area());
        s2.printName();
        System.out.println(s2.area());
    }
}
```

```output
Shape: Square
25.0
Shape: Rectangle
24.0
```

What each line means:

- `abstract class Shape {` — the abstract class starts. Its object will not be made directly.
- `String name;` — the name field, which all shapes will get.
- `Shape(String name) {` — the constructor, which sets the name.
- `abstract double area();` — an abstract method. Only the line is there, no code. The child will write the code.
- `void printName() {` — a complete method, with code. This is the same for all shapes.
- `class Square extends Shape {` — Square took Shape.
- `Square(int side) {` — the Square constructor.
- `super("Square");` — the parent constructor ran, the name `Square` was set.
- `double area() {` — the code of the abstract method is written here.
- `return side * side;` — the area of a square: side multiplied by side.
- `class Rectangle extends Shape {` — Rectangle also took Shape.
- `return length * width;` — the area of a rectangle: length multiplied by width.
- `Shape s1 = new Square(5);` — variable `Shape`, object Square, side `5`.
- `Shape s2 = new Rectangle(4, 6);` — variable `Shape`, object Rectangle.
- `s1.printName();` — the common method ran. `Shape: Square` printed.
- `System.out.println(s1.area());` — the Square area ran. `25.0` printed.
- `s2.printName();` — `Shape: Rectangle` printed.
- `System.out.println(s2.area());` — the Rectangle area ran. `24.0` printed.

:::check
Q: What happens if a concrete class `Circle extends Shape` omits the body for `abstract double area();`?
- [ ] A runtime exception
- [x] A compile error (unless `Circle` is also declared `abstract`)
- [ ] `area()` returns `0.0` automatically
Why: Every concrete subclass must implement all inherited abstract methods.
:::

## Common mistakes

- Trying to make an object of an abstract class, like `new Shape("Circle")`. The object is made of the child class.
- Not writing the code of the abstract method in the child class. An error will come. Either write the code, or make the child also abstract.
- Writing code in an abstract method or forgetting the semicolon. The correct way is `abstract double area();`.

## Summary

- An abstract class is a half-made class; its object is not made directly.
- In it there are complete methods and also abstract methods without code.
- The child has to write the code of every abstract method.
- Keep the variable type as the abstract class, make the object of the child.
- Common thing in the parent, different work in the child — this is its benefit.

## Practice

1. Try it yourself: make an `Animal` abstract class with `abstract void sound();`. Make `Dog extends Animal` and print `Bark` in `sound()`. Make `Animal a = new Dog();` and run `a.sound()`.

:::answer
```java MyAnimal.java run
abstract class Animal {
    abstract void sound();
}

class Dog extends Animal {
    @Override
    void sound() {
        System.out.println("Bark");
    }
}

public class MyAnimal {
    public static void main(String[] args) {
        // khud try wala program
        Animal a = new Dog();
        a.sound();
    }
}
```

```output
Bark
```

Dog wrote the code of the abstract method, so `Bark` printed.
:::

:::fix
Task: Replace the invalid `new Shape()` instantiation with `new Square(4)` so the program prints `16`.
Hint: Change `Shape s = new Shape();` to `Shape s = new Square(4);`.
Why: An `abstract` class cannot be instantiated directly; you must instantiate a concrete subclass.
Expected: 16
Code:
public class FixAbstract {
  public static void main(String[] args) {
    Shape s = new Shape();
    System.out.println(s.area());
  }
}

abstract class Shape {
  abstract int area();
}

class Square extends Shape {
  int side;

  Square(int side) {
    this.side = side;
  }

  int area() {
    return side * side;
  }
}
:::

## Interview Q&A

:::qa
What is an abstract class?
---
An abstract class is a half-made class. In it, some methods are complete and some are abstract methods without code.
:::

:::qa
Why is an object of an abstract class not made directly?
---
Its abstract method has no code at all. First the child class writes that code, then the object of the child is made.
:::

:::qa
What does the child class have to do?
---
The child has to write the code of every abstract method. If even one is left, the child also stays abstract.
:::

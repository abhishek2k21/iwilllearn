---
title: Inheritance
slug: inheritance
section: java-core
description: A child class extends a parent class to reuse methods and add specific behavior. Constructors are not inherited, so the child calls super(...).
tags: [inheritance, extends, super]
template: concept
interview:
  prompt: "StaffCard extends MessCard but new StaffCard('Meera') fails to compile, a print statement before super(name) also fails, and a Car extends Engine just to reuse code. In 90 seconds: explain the constructor rules and when inheritance is the wrong tool."
  junior: "Child inherits everything from parent including constructor, so it should compile. Print before super is small thing, Java should allow. Extending Engine reuses code, that is main benefit of inheritance, so Car extends Engine is fine."
  senior: "Constructors are never inherited: MessCard(String) does not become a StaffCard constructor, and the implicit super() fails because the parent has no no-arg constructor, so the child calls super(name) explicitly as its first statement; even a print before it is illegal. Inheritance must pass the is-a test: a StaffCard is a MessCard, but a Car has an Engine, so composition with a field fits there. Trade-off: inheritance gives free reuse but couples the child to parent internals, the fragile base class problem, so I favour composition unless substitutability is real."
---

## Why it matters

A dog has a name and it also eats. A cat also has a name and it also eats. Writing the same code in both classes is double work. With inheritance, common code stays in one class and the other class takes it.

### First, these 3 things

- A class is a design, an object is the real thing made from it. Fields and methods are inside a class.
- A constructor runs as soon as the object is made and sets the starting field values.
- `this` means this very object. `this.name` is the field of this object.

## Definition

Inheritance means: one class takes the things of another class. `class Dog extends Animal` means Dog is taking the fields and methods of Animal. `extends` is the word that makes this join. Animal is called the parent class and Dog is called the child class. The child has the parent things and also its own separate things.

## How it works

In the `Dog` class, the `name` field is not written, yet `d.name` works, because `name` came from Animal. The `eat()` method also came from Animal. `bark()` is the own method of Dog, which is not in Animal.

There is a special thing in the constructor. The Dog constructor writes `super(name);` in the first line. `super` means the parent class. `super(name)` runs the parent constructor, which sets the `name` field. This line must be the very first line of the constructor.

If the parent constructor takes a value, the child must write `super(...)`. Without writing it, an error will come.

One class can `extends` only one class. Dog cannot take Animal and something else both together.

:::check
Q: How many classes can a Java class directly `extends` at the same time?
- [ ] Any number of classes
- [x] Only one class (single inheritance)
- [ ] Up to two classes
Why: Java allows single class inheritance to avoid multiple-inheritance ambiguity.
:::

|  | Parent class | Child class |
| --- | --- | --- |
| Example | `Animal` | `Dog` |
| What it gets | Its own fields and methods | The parent things and its own things |
| Word | Nothing | We write `extends` |

## Example

Now look at the full program. The Dog object runs the parent method and also its own.

```java InheritanceDemo.java run
class Animal {
    String name;

    Animal(String name) {
        this.name = name;
    }

    void eat() {
        System.out.println(name + " is eating");
    }
}

class Dog extends Animal {
    Dog(String name) {
        super(name);
    }

    void bark() {
        System.out.println(name + " is barking");
    }
}

public class InheritanceDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Dog d = new Dog("Sheru");
        d.eat();
        d.bark();
        System.out.println(d.name);
    }
}
```

```output
Sheru is eating
Sheru is barking
Sheru
```

What each line means:

- `class Animal {` — the parent class starts.
- `String name;` — the name field. Dog will also get this.
- `Animal(String name) {` — the parent constructor, which takes the name.
- `this.name = name;` — the name is set in the field.
- `void eat() {` — the eating method. Dog will also get this.
- `class Dog extends Animal {` — the Dog class is made and takes the things of Animal.
- `Dog(String name) {` — the Dog constructor.
- `super(name);` — the parent constructor runs and the name is set. This is the first line.
- `void bark() {` — the own method of Dog. This is not in Animal.
- `Dog d = new Dog("Sheru");` — the Dog object is made, name `Sheru`.
- `d.eat();` — the method that came from the parent runs. `Sheru is eating` prints.
- `d.bark();` — the own method of Dog runs. `Sheru is barking` prints.
- `System.out.println(d.name);` — the field that came from the parent prints: `Sheru`.

:::check
Q: What does `super(...)` do inside a subclass constructor?
- [ ] Deletes the parent class
- [x] Calls the parent constructor to initialize inherited fields
- [ ] Makes the constructor `static`
Why: The parent part of the object must be initialized first, which `super(...)` triggers.
:::

## Common mistakes

- Forgetting `super(...)` in the child constructor, when the parent constructor takes a value. An error will come.
- Not keeping `super(...)` as the first line. It must be the very first line of the constructor.
- Using the `private` field of the parent directly in the child. A `private` thing does not come directly even to the child.

## Summary

- With `extends`, the child class takes the fields and methods of the parent.
- The child has both the parent things and its own things.
- `super(...)` runs the parent constructor and is the first line.
- One class can `extends` only one class.
- The `private` thing of the parent does not come directly to the child.

## Practice

1. Try it yourself: make a `Vehicle` class with a `String brand` field and a `start()` method that prints `brand + " started"`. Make `Car extends Vehicle`. Make `new Car("Tata")` and run `start()`.

:::answer
```java MyCar.java run
class Vehicle {
    String brand;

    Vehicle(String brand) {
        this.brand = brand;
    }

    void start() {
        System.out.println(brand + " started");
    }
}

class Car extends Vehicle {
    Car(String brand) {
        super(brand);
    }
}

public class MyCar {
    public static void main(String[] args) {
        // khud try wala program
        Car c = new Car("Tata");
        c.start();
    }
}
```

```output
Tata started
```

Car got `brand` and `start()` from Vehicle, so `Tata started` printed.
:::

:::fix
Task: Add the missing `super(name)` call in `Manager` so the program compiles and prints `Ravi`.
Hint: Put `super(name);` inside `Manager(String name)`.
Why: Because `Employee` has no zero-argument constructor, `Manager` must explicitly chain to `super(name)`.
Expected: Ravi
Code:
public class FixSuper {
  public static void main(String[] args) {
    Manager m = new Manager("Ravi");
    System.out.println(m.name);
  }
}

class Employee {
  String name;

  Employee(String name) {
    this.name = name;
  }
}

class Manager extends Employee {
  Manager(String name) {
  }
}
:::

## Interview Q&A

:::qa
What is inheritance?
---
One class takes the fields and methods of another class. In `class Dog extends Animal`, Dog gets the things of Animal.
:::

:::qa
How many classes can one class `extend`?
---
Only one class. In Java, one class can take things from only one parent. If more work is needed, we use interfaces.
:::

:::qa
What does `super(...)` do?
---
`super(...)` runs the constructor of the parent. It is the very first line of the child constructor.
:::

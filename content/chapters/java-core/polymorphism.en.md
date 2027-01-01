---
title: Polymorphism
slug: polymorphism
section: java-core
description: A parent variable can hold a child object, and calling an overridden method runs the child's implementation at runtime. Fields follow the variable type, not the object.
tags: [polymorphism, overriding, overloading]
template: concept
interview:
  prompt: "A Shape variable holds a Circle, a field prints the parent value, and a static method ignores the child. In 90 seconds: explain which type decides what."
  junior: "Polymorphism means parent reference calls child method at runtime. Fields also come from child object because object is Circle. Static methods are overridden too, so child version should run."
  senior: "Method dispatch is runtime: Shape s = new Circle() calls Circle.area() because the object decides, after compile-time checks against Shape. Fields and static methods are bound by the declared variable type, so s.label and s.staticCall() use Shape versions; that mismatch is the classic trap. I avoid field hiding and calling statics through instances, and I downcast only after instanceof, since a blind cast to Circle throws ClassCastException for a Square."
---

## Why it matters

A dog barks, a cat meows. Instead of writing separate code for both, keep one name `sound()`. Whatever the object is, its sound will run. This is polymorphism.

### First, these 3 things

- With `extends`, the child class takes the fields and methods of the parent.
- A method is a named piece of code that runs on an object with a dot, like `d.bark()`.
- An array holds many values in one name and a loop reads them one by one.

## Definition

Polymorphism means: one method name, but different work on different objects. The child class writes the parent method again in its own way. This is called override, which means changing the parent one and keeping your own. When running the method, Java sees which class the object really is, and runs the method of that class.

## How it works

To override, write exactly the same method in the child: the same name, the same parameters. Writing `@Override` above is a good habit. It tells Java that we are changing the parent method. If there is a mistake in the name, Java will give an error; it will not stay silent.

The most special thing is this: `Animal a1 = new Dog();` can work, because a Dog is an Animal. The variable type is `Animal`, but the object is really a `Dog`. On running `a1.sound()`, the Dog `sound()` will run, not the Animal one. Java does not look at the variable type; it looks at the real class of the object.

Because of this, different objects can be kept in one array and the same `sound()` can run on all of them in a loop. If a new animal has to be added, just make a new class; the old code does not have to change.

:::check
Q: Given `Parent p = new Child(); p.speak();` where `Child` overrides `speak()`, which method runs?
- [ ] `Parent.speak()`
- [x] `Child.speak()`
- [ ] Compile error
Why: Runtime polymorphism (dynamic dispatch) selects the method based on the actual `Child` object, not the `Parent` reference.
:::

| Thing | Example | Meaning |
| --- | --- | --- |
| Type of the variable | `Animal a` | The name is of parent type |
| Real class of the object | `new Dog()` | The real object is of Dog |
| Method call | `a.sound()` | The Dog method will run |

## Example

Now look at the full program. All three variables have the type `Animal`, but the output of all three is different.

```java SoundDemo.java run
class Animal {
    void sound() {
        System.out.println("Some sound");
    }
}

class Dog extends Animal {
    @Override
    void sound() {
        System.out.println("Bark");
    }
}

class Cat extends Animal {
    @Override
    void sound() {
        System.out.println("Meow");
    }
}

public class SoundDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Animal a1 = new Dog();
        Animal a2 = new Cat();
        Animal a3 = new Animal();
        a1.sound();
        a2.sound();
        a3.sound();
    }
}
```

```output
Bark
Meow
Some sound
```

What each line means:

- `class Animal {` — the parent class starts.
- `void sound() {` — the parent `sound()` method. It prints `Some sound`.
- `class Dog extends Animal {` — the Dog class is made from Animal.
- `@Override` — tells that the method below is changing the parent method.
- `void sound() {` — the own `sound()` of Dog. The name and parameters are the same as the parent.
- `System.out.println("Bark");` — the Dog sound prints `Bark`.
- `class Cat extends Animal {` — the Cat class is also made from Animal.
- `void sound() {` — the own `sound()` of Cat, which prints `Meow`.
- `Animal a1 = new Dog();` — the variable type is `Animal`, but the object is really a `Dog`.
- `Animal a2 = new Cat();` — variable `Animal`, object `Cat`.
- `Animal a3 = new Animal();` — variable also `Animal`, object also `Animal`.
- `a1.sound();` — the object is Dog, so `Bark` prints.
- `a2.sound();` — the object is Cat, so `Meow` prints.
- `a3.sound();` — the object is Animal, so `Some sound` prints.

:::check
Q: How do method overloading and overriding differ?
- [ ] Overloading resolves at runtime, overriding at compile time
- [x] Overloading resolves at compile time by parameters; overriding resolves at runtime by object type
- [ ] Both require different return types
Why: Overloading uses static binding on parameter signatures, while overriding uses dynamic dispatch on the runtime instance.
:::

## Common mistakes

- Changing the method name or parameters while overriding. Then it becomes a new method, and the parent one itself will run. Putting `@Override` catches this mistake.
- Thinking that the method will run from the variable type. The method always runs from the real class of the object.
- Trying to override the `private` method of the parent. A `private` method does not even come to the child, so it cannot be overridden.

## Summary

- Polymorphism means one method name, different work on different objects.
- The child overrides the parent method and keeps its own way.
- Write `@Override` on an override; a mistake will be caught.
- `Animal a = new Dog();` can work, because a Dog is an Animal.
- The method runs from the real class of the object, not from the variable type.

## Practice

1. Try it yourself: make a `Shape` class with a `draw()` method that prints `Drawing shape`. Make `Circle extends Shape` and override `draw()` to print `Drawing circle`. Make `Shape s = new Circle();` and run `s.draw()`.

:::answer
```java MyShape.java run
class Shape {
    void draw() {
        System.out.println("Drawing shape");
    }
}

class Circle extends Shape {
    @Override
    void draw() {
        System.out.println("Drawing circle");
    }
}

public class MyShape {
    public static void main(String[] args) {
        // khud try wala program
        Shape s = new Circle();
        s.draw();
    }
}
```

```output
Drawing circle
```

The object is Circle, so the Circle `draw()` ran and `Drawing circle` printed.
:::

:::fix
Task: Fix the method name typo in `Dog` so `Animal a = new Dog();` overrides `speak()` and prints `Bark`.
Hint: Rename `speaks()` in `Dog` to `speak()` so it matches `Animal.speak()`.
Why: A misspelled method name creates a separate method instead of overriding `Animal.speak()`.
Expected: Bark
Code:
public class FixOverride {
  public static void main(String[] args) {
    Animal a = new Dog();
    System.out.println(a.speak());
  }
}

class Animal {
  String speak() {
    return "Silent";
  }
}

class Dog extends Animal {
  String speaks() {
    return "Bark";
  }
}
:::

## Interview Q&A

:::qa
What is polymorphism?
---
One method name, but different work on different objects. The child overrides the parent method and keeps its own way.
:::

:::qa
Why do we write `@Override` on an override?
---
If there is a mistake in the name or parameter, Java tells it there itself. Without `@Override`, the mistake can stay hidden.
:::

:::qa
In `Animal a = new Dog();`, which method will run?
---
The Dog method will run. The method runs from the real class of the object, not from the type of the variable.
:::

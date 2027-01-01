---
title: Abstract classes
slug: abstract-classes
section: java-core
description: Abstract class par seedha new nahi hota. Ismein shared state aur logic hota hai aur concrete subclasses ko abstract methods implement karne padte hain.
tags: [abstract, class, fare]
template: concept
interview:
  prompt: "A Vehicle base class has shared name and distance state, but each subclass calculates fare differently and one subclass silently charges 0. In 90 seconds: how do you design it with an abstract class, and why not an interface or a dummy method?"
  junior: "Abstract class means we cannot create its object, so we make subclasses for each vehicle. Parent fare method can return 0 and child will override it. Interface also cannot create object, so both are almost same, abstract is used when inheritance is needed."
  senior: "I put shared fields, a constructor and the common template flow in abstract Vehicle, and declare fare() abstract so every concrete subclass must implement it; a dummy return 0 compiles but silently charges 0 when someone forgets an override. The subclass constructor must call super(name) first if the parent has no no-arg constructor. Trade-off: Java allows only one superclass, so I use an abstract class for shared state and identity, and interfaces for extra capabilities a class may combine, such as Payable plus Trackable."
---

## Why it matters

Har shape ka area nikalne ka tareeka alag hai: square ka alag, rectangle ka alag. Lekin sabke paas naam hai aur sabka area hota hai. Abstract class common cheez khud rakhti hai aur alag wala kaam child par chhod deti hai.

### Pehle ye 3 baatein

- `extends` se child class parent ki cheezein le leti hai. `super(...)` parent ka constructor chalata hai.
- Override matlab child parent ke method ko apne tareeke se dobara likhta hai.
- Interface sirf kaam ki list hai, bina code ke. Class use `implements` karke code likhti hai.

## Definition

Abstract class ek aadhi bani class hai. Usme kuch method poore hote hain, code ke saath. Kuch method sirf naam ke hote hain, bina code ke. Bina code wale method ko abstract method kehte hain. Abstract class ka object seedha nahi ban sakta. Child class use `extends` karke abstract method ka code likhti hai, tab object banta hai.

## How it works

`abstract class Shape` me teen cheezein hain. `name` field hai. `printName()` poora method hai, code ke saath. `abstract double area();` sirf ek line hai, code nahi hai. Iska matlab hai: har shape ka area hoga, lekin nikalne ka tareeka child batayega.

`Square` aur `Rectangle` dono `Shape` ko `extends` karte hain. Dono ko `area()` ka code likhna hi padega. Na likho to error aayega. Dono ka tareeka alag hai: square me `side * side`, rectangle me `length * width`.

`new Shape("Circle")` nahi chalega, kyunki Shape aadhi bani hai. Object hamesha child class ka banta hai. Lekin variable ka type `Shape` rakh sakte ho, jaise `Shape s1 = new Square(5);`.

Interface se farak yeh hai: abstract class me field, constructor aur poore method ho sakte hain. Interface me zyada tar sirf kaam ki list hoti hai.

:::check
Q: Kya aap `new Shape()` likh kar ek `abstract class Shape` ka seedha object bana sakte ho?
- [ ] Haan, agar usmein constructor ho
- [x] Nahi, abstract class ko seedha instantiate nahi kiya ja sakta (compile error)
- [ ] Sirf `main` method ke andar bana sakte ho
Why: Abstract class adhoori (abstract methods wali) ho sakti hai, isliye sirf uski concrete subclass ka object ban sakta hai.
:::

|  | Abstract method | Poora method |
| --- | --- | --- |
| Code hota hai | Nahi, sirf naam hota hai | Haan, code likha hota hai |
| Code kaun likhta hai | Child class | Wahi class |
| Example | `abstract void sound();` | `void printName() { ... }` |

## Example

Ab poora program dekho. Dono shape ka naam common method se print hua, area apne-apne tareeke se nikla.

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

Har line ka matlab:

- `abstract class Shape {` — abstract class shuru hui. Iska object seedha nahi banega.
- `String name;` — naam wala field, jo sab shape ko milega.
- `Shape(String name) {` — constructor, jo naam set karta hai.
- `abstract double area();` — abstract method. Sirf line hai, code nahi. Child code likhega.
- `void printName() {` — poora method, code ke saath. Yeh sab shape ke liye ek jaisa hai.
- `class Square extends Shape {` — Square ne Shape ko liya.
- `Square(int side) {` — Square ka constructor.
- `super("Square");` — parent ka constructor chala, naam `Square` set hua.
- `double area() {` — abstract method ka code yahan likha.
- `return side * side;` — square ka area: side guna side.
- `class Rectangle extends Shape {` — Rectangle ne bhi Shape ko liya.
- `return length * width;` — rectangle ka area: lambai guna chaudai.
- `Shape s1 = new Square(5);` — variable `Shape`, object Square, side `5`.
- `Shape s2 = new Rectangle(4, 6);` — variable `Shape`, object Rectangle.
- `s1.printName();` — common method chala. `Shape: Square` print hua.
- `System.out.println(s1.area());` — Square wala area chala. `25.0` print hua.
- `s2.printName();` — `Shape: Rectangle` print hua.
- `System.out.println(s2.area());` — Rectangle wala area chala. `24.0` print hua.

:::check
Q: Agar ek concrete subclass `Circle extends Shape` parent ke `abstract double area();` method ko implement na kare, toh kya hoga?
- [ ] Runtime error aayega
- [x] Compile error aayega (jab tak `Circle` ko bhi `abstract` na banaya jaye)
- [ ] `area()` `0.0` return karega
Why: Concrete subclass ko parent ke sabhi `abstract` methods ka body dena mandatory hota hai.
:::

## Common mistakes

- Abstract class ka object banane ki koshish karna, jaise `new Shape("Circle")`. Object child class ka banta hai.
- Child class me abstract method ka code na likhna. Error aayega. Ya to code likho, ya child ko bhi abstract banao.
- Abstract method me code likhna ya semicolon bhool jana. Sahi hai `abstract double area();`.

## Summary

- Abstract class aadhi bani class hai; uska object seedha nahi banta.
- Usme poore method bhi hote hain aur bina code wale abstract method bhi.
- Child ko har abstract method ka code likhna padta hai.
- Variable ka type abstract class rakho, object child ka banao.
- Common cheez parent me, alag wala kaam child me — yahi iska fayda hai.

## Practice

1. Khud try karo: `Animal` abstract class banao jisme `abstract void sound();` ho. `Dog extends Animal` banao aur `sound()` me `Bark` print karo. `Animal a = new Dog();` bana kar `a.sound()` chalao.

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

Dog ne abstract method ka code likha, isliye `Bark` print hua.
:::

:::fix
Task: Abstract class `Shape` ko seedha `new Shape()` karne ki galti theek karke `new Square(4)` banao taaki `16` print ho.
Hint: `Shape s = new Shape();` ko `Shape s = new Square(4);` se badlo.
Why: Abstract class ka direct object nahi ban sakta; hamesha uski concrete subclass instantiate karni hoti hai.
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
Abstract class kya hoti hai?
---
Abstract class aadhi bani class hai. Usme poore method bhi hote hain aur bina code wale abstract method bhi.
:::

:::qa
Abstract class ka object seedha kyu nahi banta?
---
Uske abstract method ka code hi nahi hai. Pehle child class woh code likhti hai, phir child ka object banta hai.
:::

:::qa
Child class ko kya karna padta hai?
---
Child ko har abstract method ka code likhna padta hai. Ek bhi chhoda to child bhi abstract rahegi.
:::

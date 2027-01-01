---
title: Inheritance
slug: inheritance
section: java-core
description: Child class parent class ko extend karke methods reuse karti hai aur apna behaviour jodti hai. Constructors inherit nahi hote, isliye child super(...) call karti hai.
tags: [inheritance, extends, super]
template: concept
interview:
  prompt: "StaffCard extends MessCard but new StaffCard('Meera') fails to compile, a print statement before super(name) also fails, and a Car extends Engine just to reuse code. In 90 seconds: explain the constructor rules and when inheritance is the wrong tool."
  junior: "Child inherits everything from parent including constructor, so it should compile. Print before super is small thing, Java should allow. Extending Engine reuses code, that is main benefit of inheritance, so Car extends Engine is fine."
  senior: "Constructors are never inherited: MessCard(String) does not become a StaffCard constructor, and the implicit super() fails because the parent has no no-arg constructor, so the child calls super(name) explicitly as its first statement; even a print before it is illegal. Inheritance must pass the is-a test: a StaffCard is a MessCard, but a Car has an Engine, so composition with a field fits there. Trade-off: inheritance gives free reuse but couples the child to parent internals, the fragile base class problem, so I favour composition unless substitutability is real."
---

## Why it matters

Dog ke paas naam bhi hai aur woh khata bhi hai. Cat ke paas bhi naam hai aur woh bhi khati hai. Ek hi code dono class me likhna dohra kaam hai. Inheritance se common code ek class me rehta hai aur dusri class use le leti hai.

### Pehle ye 3 baatein

- Class ek design hai, object usse bani asal cheez hai. Field aur method class ke andar hote hain.
- Constructor object bante hi chalta hai aur field ki shuruaati value set karta hai.
- `this` ka matlab hai yahi wala object. `this.name` is object ka field hai.

## Definition

Inheritance ka matlab hai: ek class dusri class ki cheezein le leti hai. `class Dog extends Animal` ka matlab hai Dog, Animal ki field aur method le raha hai. `extends` woh shabd hai jo yeh jod banata hai. Animal ko parent class kehte hain aur Dog ko child class. Child ke paas parent ki cheezein bhi hoti hain aur apni alag cheezein bhi.

## How it works

`Dog` class me `name` field nahi likha, phir bhi `d.name` chalta hai, kyunki `name` Animal se aaya hai. `eat()` method bhi Animal se aaya hai. `bark()` Dog ka apna method hai, jo Animal me nahi hai.

Constructor me ek khaas baat hai. Dog ka constructor pehli line me `super(name);` likhta hai. `super` ka matlab hai parent class. `super(name)` parent ka constructor chalata hai, jo `name` field set karta hai. Yeh line constructor ki sabse pehli line honi chahiye.

Agar parent ka constructor koi value leta hai, to child ko `super(...)` likhna hi padega. Bina likhe error aayega.

Ek class sirf ek hi class ko `extends` kar sakti hai. Dog ek saath Animal aur kuch aur dono ko nahi le sakta.

:::check
Q: Java mein ek class `extends` keyword ke saath ek saath kitni classes ko inherit kar sakti hai?
- [ ] Jitni chahe utni classes
- [x] Sirf ek class (single class inheritance)
- [ ] Do classes
Why: Diamond ambiguity se bachne ke liye Java classes mein sirf single inheritance (`extends` one class) allow karta hai.
:::

|  | Parent class | Child class |
| --- | --- | --- |
| Example | `Animal` | `Dog` |
| Kya milta hai | Apni field aur method | Parent ki cheezein aur apni cheezein |
| Shabd | Kuch nahi | `extends` likhte hain |

## Example

Ab poora program dekho. Dog object parent ka method bhi chalata hai aur apna bhi.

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

Har line ka matlab:

- `class Animal {` — parent class shuru hui.
- `String name;` — naam wala field. Yeh Dog ko bhi milega.
- `Animal(String name) {` — parent ka constructor, jo naam leta hai.
- `this.name = name;` — naam field me set hua.
- `void eat() {` — khane wala method. Yeh bhi Dog ko milega.
- `class Dog extends Animal {` — Dog class bani aur Animal ki cheezein le li.
- `Dog(String name) {` — Dog ka constructor.
- `super(name);` — parent ka constructor chala aur naam set hua. Yeh pehli line hai.
- `void bark() {` — Dog ka apna method. Animal me yeh nahi hai.
- `Dog d = new Dog("Sheru");` — Dog object bana, naam `Sheru`.
- `d.eat();` — parent se aaya method chala. `Sheru is eating` print hua.
- `d.bark();` — Dog ka apna method chala. `Sheru is barking` print hua.
- `System.out.println(d.name);` — parent se aaya field print hua: `Sheru`.

:::check
Q: Subclass ke constructor ke andar `super(...)` kis kaam aata hai?
- [ ] Subclass ko delete karne ke liye
- [x] Parent class ke constructor ko call karke parent fields initialize karne ke liye
- [ ] Method ko `static` banane ke liye
Why: Subclass object banate waqt pehle parent part initialize hota hai, jiske liye `super(...)` parent constructor chalata hai.
:::

## Common mistakes

- Child constructor me `super(...)` bhool jana, jab parent ka constructor value leta ho. Error aayega.
- `super(...)` ko pehli line na rakhna. Yeh constructor ki sabse pehli line honi chahiye.
- Parent ki `private` field ko child me seedha use karna. `private` cheez child ko bhi seedha nahi milti.

## Summary

- `extends` se child class parent ki field aur method le leti hai.
- Child ke paas parent ki cheezein aur apni cheezein, dono hoti hain.
- `super(...)` parent ka constructor chalata hai aur pehli line hoti hai.
- Ek class sirf ek class ko `extends` kar sakti hai.
- Parent ki `private` cheez child ko seedha nahi milti.

## Practice

1. Khud try karo: `Vehicle` class banao jisme `String brand` field aur `start()` method ho jo `brand + " started"` print kare. `Car extends Vehicle` banao. `new Car("Tata")` bana kar `start()` chalao.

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

Car ko `brand` aur `start()` Vehicle se mile, isliye `Tata started` print hua.
:::

:::fix
Task: Subclass `Manager` ke constructor mein missing `super(name)` call jodo taaki `Ravi` print ho.
Hint: `Manager(String name)` ki pehli line mein `super(name);` likho.
Why: Jab parent `Employee` mein no-arg constructor na ho, tab subclass ko `super(...)` explicitly call karna padta hai.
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
Inheritance kya hota hai?
---
Ek class dusri class ki field aur method le leti hai. `class Dog extends Animal` me Dog ko Animal ki cheezein mil jati hain.
:::

:::qa
Ek class kitni class ko `extends` kar sakti hai?
---
Sirf ek class ko. Java me ek class ek hi parent se cheezein le sakti hai. Zyada kaam chahiye to interface use karte hain.
:::

:::qa
`super(...)` kya karta hai?
---
`super(...)` parent ka constructor chalata hai. Yeh child ke constructor ki sabse pehli line hoti hai.
:::

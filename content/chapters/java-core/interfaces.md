---
title: Interfaces
slug: interfaces
section: java-core
description: Interface ek method contract hai jise classes implement karti hain. Ek class kai interfaces implement kar sakti hai aur default methods inherit kar sakti hai.
tags: [interface, implements, default]
template: concept
interview:
  prompt: "A class must be both Payable and Trackable, two interfaces give conflicting default methods, an implemented method without public fails, and an interface constant is shared by all objects. In 90 seconds: explain the interface rules at play."
  junior: "Class can extend only one class, so it cannot be both Payable and Trackable, we need to merge interfaces. Default method conflict Java will pick first interface. Constant in interface is per object like normal field."
  senior: "A class extends one superclass but implements many interfaces, so Payable plus Trackable is fine: multiple inheritance of type without state. Interface methods are implicitly public abstract, so implementations must be public or compilation fails. When two default methods clash, the class overrides and can delegate via Payable.super.pay(). Interface fields are implicitly public static final, one shared constant, not per-object state. Trade-off: defaults let an interface evolve without breaking implementers, but with no instance fields, shared state still needs an abstract class."
---

## Why it matters

Ek class sirf ek class ko `extends` kar sakti hai. Lekin ek cheez kai kaam kar sakti hai: duck udti bhi hai aur tairti bhi hai. Interface se ek class kai kaam ki list ek saath le sakti hai.

### Pehle ye 3 baatein

- Interface sirf kaam ki list hai, bina code ke. Class `implements` likh kar code khud likhti hai.
- Abstract class aadhi bani class hai. Ek class sirf ek class ko `extends` kar sakti hai.
- Variable ka type parent ya interface rakho to child ka object aa sakta hai.

## Definition

Interface kaam ki list hai. Usme method ki sirf line hoti hai, code nahi. Jo class list leti hai, woh `implements` likhti hai aur har method ka code khud likhti hai. Ek class kai interface ek saath le sakti hai. Interface ka object seedha nahi banta.

## How it works

`class Duck implements Flyable, Swimmable` ka matlab hai Duck dono list pura karegi. Use `fly()` bhi likhna padega aur `swim()` bhi. Ek bhi bhool gaye to error aayega. Dono method ke aage `public` likhna zaroori hai.

Interface me ek khaas baat aur hai. Usme `default` method ban sakta hai, jisme code pehle se hota hai. Class chahe to use waisa hi rakhe, chahe badal de. Aur interface me rakhi value hamesha fixed hoti hai, badli nahi ja sakti.

Variable ka type interface bhi rakh sakte ho. `Flyable f = new Duck();` me `f.fly()` chalega, lekin `f.swim()` nahi chalega, kyunki `Flyable` ki list me `swim` hai hi nahi. Java variable ke type ki list dekhta hai.

:::check
Q: Ek Java class `implements` keyword ke saath ek saath kitne interfaces implement kar sakti hai?
- [ ] Sirf 1 interface
- [x] Ek se zyada (multiple interfaces, comma se alag karke)
- [ ] Sirf 2 interfaces
Why: Java classes single `extends` allow karti hain, lekin multiple `implements` ke zariye kai contracts follow kar sakti hain.
:::

|  | Interface | Class |
| --- | --- | --- |
| Kya hota hai | Kaam ki list, bina code ke | List ka asal code |
| Object banta hai | Nahi | Haan |
| Jodne ka shabd | `implements` | `extends` se parent banta hai |

## Example

Ab poora program dekho. Duck dono kaam karti hai.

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

Har line ka matlab:

- `interface Flyable {` — pehla interface: udne ka kaam.
- `void fly();` — list me ek kaam: `fly`. Code nahi hai.
- `interface Swimmable {` — dusra interface: tairne ka kaam.
- `void swim();` — list me ek kaam: `swim`.
- `class Duck implements Flyable, Swimmable {` — Duck ne dono list li. Comma se alag kiye hain.
- `public void fly() {` — `fly` ka code. `public` zaroori hai.
- `System.out.println("Duck is flying");` — udne ka message print hua.
- `public void swim() {` — `swim` ka code.
- `System.out.println("Duck is swimming");` — tairne ka message print hua.
- `Duck d = new Duck();` — Duck object bana.
- `d.fly();` — `Duck is flying` print hua.
- `d.swim();` — `Duck is swimming` print hua.
- `Flyable f = new Duck();` — variable ka type `Flyable`, object Duck.
- `f.fly();` — `Flyable` ki list me `fly` hai, isliye chala. `Duck is flying` print hua.

:::check
Q: Interface ke andar declare ki gayi field (jaise `int MAX = 10;`) by default kis tarah ki hoti hai?
- [ ] `private` aur mutable
- [x] `public static final` (constant)
- [ ] `protected` instance variable
Why: Interface instance state hold nahi karta, isliye uski har field automatically `public static final` constant hoti hai.
:::

## Common mistakes

- Interface ke kisi method ka code na likhna. List ka har kaam pura karna padega.
- Method ke aage `public` bhool jana. Interface ka method class me `public` hona chahiye.
- Interface ka object banane ki koshish karna, jaise `new Flyable()`. Object hamesha class ka banta hai.

## Summary

- Interface kaam ki list hai, bina code ke.
- Ek class kai interface ek saath `implements` kar sakti hai.
- List ka har method class ko `public` karke likhna padta hai.
- Variable ka type interface rakho to sirf usi list ke method chalenge.
- Interface ka object seedha nahi banta.

## Practice

1. Khud try karo: `Drawable` interface banao jisme `void draw();` ho. `Circle` class banao jo use `implements` kare aur `Drawing circle` print kare. Object bana kar `draw()` chalao.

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

Circle ne list ka kaam pura kiya, isliye `Drawing circle` print hua.
:::

:::fix
Task: Interface method `pay()` ko implement karte waqt missing `public` modifier lagao taaki `500` print ho.
Hint: `UpiPayment` ke andar `int pay()` ko `public int pay()` banao.
Why: Interface methods implicitly `public` hote hain, isliye implementing class mein unhe package-private nahi rakh sakte.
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
Interface kya hota hai?
---
Interface kaam ki list hai, bina code ke. `implements` wali class list ke har method ka code khud likhti hai.
:::

:::qa
Ek class kitne interface le sakti hai?
---
Kai interface ek saath le sakti hai. Class sirf ek class ko `extends` kar sakti hai, lekin interface kai ho sakte hain.
:::

:::qa
Interface ke method `public` kyu likhne padte hain?
---
Interface ki list sabke liye khuli hoti hai. Isliye class me har method `public` karke likhna padta hai.
:::

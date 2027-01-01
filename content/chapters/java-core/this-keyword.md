---
title: this
slug: this-keyword
section: java-core
description: this us current object ko point karta hai jis par method ya constructor chal raha hai. this() constructor ki pehli line honi chahiye.
tags: [this, constructor, shadowing]
template: concept
interview:
  prompt: "A constructor does name = name and the field stays null; three constructors duplicate setup. In 90 seconds: explain this, shadowing and this() chaining."
  junior: "this refers to current object, so this.name is field and name is parameter. this() calls another constructor and can be placed anywhere in constructor body."
  senior: "Without this, name = name assigns the parameter to itself and the field stays null; this.name breaks shadowing by naming the current object's field. this(...) delegates to another constructor, must be the first statement, and lets one canonical constructor hold validation for all 3 overloads. Guard: you cannot call both this(...) and super(...) explicitly, and this is unavailable in static methods since no instance exists."
---

## Why it matters

Constructor me parameter ka naam aksar field jaisa hi rakhna achha lagta hai: dono ka naam `name`. Lekin phir Java ko kaise pata chale ki kaun sa `name` field hai aur kaun sa parameter? Yahi kaam `this` karta hai.

### Pehle ye 3 baatein

- Field class ke andar wala variable hai. Har object ke field ki apni value hoti hai.
- Constructor object bante hi chalta hai aur field ki shuruaati value set karta hai.
- Parameter woh value hai jo constructor ya method ke andar aati hai.

## Definition

`this` ka matlab hai: yahi wala object, jis par abhi kaam ho raha hai. `this.name` matlab is object ka `name` field. Sirf `name` likho to woh parameter samjha jata hai, kyunki parameter paas me hai. Isliye `this.name = name;` ka matlab hai: parameter `name` ki value is object ke field `name` me daal do.

## How it works

Pehle galat wala tareeka dekho. Agar constructor me sirf `name = name;` likho, to dono taraf parameter hi hai. Parameter apne aap me copy ho jayega aur field khali reh jayega. `String` field ki khali value `null` hoti hai, matlab kuch nahi. Print karne par `null` dikhega.

Sahi tareeka hai `this.name = name;`. Left side me `this.` lagne se woh field ban gaya. Right side wala `name` parameter hai.

`this` ka dusra kaam hai ek constructor se dusra constructor chalana. `this(name, 0);` ka matlab hai: isi class ka woh constructor chalao jo `String` aur `int` leta hai. Yeh line constructor ki sabse pehli line honi chahiye. Isse ek hi kaam do jagah nahi likhna padta.

:::check
Q: Constructor `User(String name)` ke andar `name = name;` likhne par field kyun nahi set hoti?
- [ ] Parameter `name` read-only hota hai
- [x] Dono `name` parameter ko hi refer karte hain; field ke liye `this.name = name;` likhna padta hai
- [ ] Java constructor mein assignment allow nahi karta
Why: Local parameter field ko shadow kar leta hai, isliye current object ki field dikhane ke liye `this.name` zaroori hai.
:::

| Likha | Matlab | Kab use karein |
| --- | --- | --- |
| `this.name` | Is object ka `name` field | Field aur parameter ka naam same ho |
| `name` | Parameter `name` | Parameter ki value chahiye ho |
| `this(...)` | Dusra constructor chalao | Ek constructor se dusra chalana ho |

## Example

Ab poora program dekho. Dusra constructor pehle wale ko `this(...)` se chalata hai.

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

Har line ka matlab:

- `class Student {` — `Student` class shuru hui, `name` aur `marks` field ke saath.
- `Student(String name, int marks) {` — constructor ke parameter ka naam field jaisa hi hai.
- `this.name = name;` — right wala `name` parameter hai. Uski value is object ke field `name` me gayi.
- `this.marks = marks;` — parameter `marks` ki value field `marks` me gayi.
- `Student(String name) {` — dusra constructor, jo sirf naam leta hai.
- `this(name, 0);` — pehla constructor chala, naam ke saath marks `0`. Yeh line sabse pehle hai.
- `void printInfo() {` — naam aur marks print karne wala method.
- `System.out.println(this.name + " - " + this.marks);` — is object ke field print hue. Yahan `this.` na bhi lagao to chalega, kyunki koi parameter nahi hai.
- `Student s1 = new Student("Rahul", 90);` — pehla object bana, naam `Rahul`, marks `90`.
- `Student s2 = new Student("Meera");` — dusra object bana. Marks nahi diye, isliye `0` aaya.
- `s1.printInfo();` — `Rahul - 90` print hua.
- `s2.printInfo();` — `Meera - 0` print hua.

:::check
Q: Ek constructor se usi class ke doosre overloaded constructor ko call karne ke liye `this(...)` kahan likhna hota hai?
- [ ] Constructor ke end mein
- [x] Constructor ki sabse pehli statement ke roop mein
- [ ] Kisi bhi line par chal jata hai
Why: Java rule ke mutabik `this(...)` constructor chaining call hamesha constructor ki pehli line par honi chahiye.
:::

## Common mistakes

- Constructor me `name = name;` likhna. Field khali reh jayega aur `null` print hoga. Sahi hai `this.name = name;`.
- `this(name, 0);` ko constructor ki pehli line na rakhna. Yeh line sabse pehle honi chahiye, warna error aata hai.
- `static` method me `this` use karna. `static` method kisi ek object par nahi chalta, isliye wahan `this` ka koi matlab nahi hai.

## Summary

- `this` ka matlab hai yahi wala object.
- `this.name` field hai, sirf `name` parameter hai.
- Parameter aur field ka naam same ho to `this.` lagana zaroori hai.
- `this(...)` ek constructor se dusra constructor chalata hai.
- `this(...)` constructor ki sabse pehli line hoti hai.

## Practice

1. Khud try karo: `Book` class banao jisme `String title` field ho. Constructor ka parameter bhi `title` rakho aur `this.title = title;` likho. `new Book("Java Basics")` bana kar title print karo.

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

`this.title` field me parameter ki value gayi, isliye `Java Basics` print hua.
:::

:::fix
Task: Field shadowing bug theek karo taaki `null` ki jagah `Meera` print ho.
Hint: Constructor mein `name = name;` ki jagah `this.name = name;` likho.
Why: Bina `this.` ke parameter `name` khud ko hi assign kar leta hai aur instance field `null` reh jati hai.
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
`this` ka matlab kya hai?
---
`this` ka matlab hai yahi wala object, jis par abhi kaam ho raha hai. `this.name` usi object ka `name` field hai.
:::

:::qa
`this.name = name;` me dono `name` alag kaise hain?
---
Left wala `this.name` field hai. Right wala `name` parameter hai. Parameter ki value field me jaati hai.
:::

:::qa
`this(...)` kahan likhte hain?
---
`this(...)` ek constructor se dusra constructor chalata hai. Yeh constructor ki sabse pehli line hoti hai.
:::

---
title: static
slug: static-members
section: java-core
description: static field class par ek shared slot hota hai. static method ka koi instance nahi hota, isliye woh this use nahi kar sakta.
tags: [static, class, fields]
template: concept
interview:
  prompt: "A counter shared by all objects keeps resetting expectations, and a static method tries to use this. In 90 seconds: explain static fields, static methods and why main is static."
  junior: "Static means belongs to class, shared by objects. Static method cannot use instance variables directly. Main is static so JVM can call it; we can make counter static for counting objects."
  senior: "A static field is one slot on the class, so 100 objects share one counter, while instance fields are per-object on the heap. A static method has no this, so it cannot touch instance state without an object reference; main is static so the launcher calls it before any object exists. Guard: mutable static state leaks across tests and threads, so prefer instance state and use static mainly for constants and pure helpers."
---

## Why it matters

Har student ka naam alag hai, lekin kul student kitne hain, yeh sabke liye ek hi number hai. Jo cheez sab object ke liye ek ho, use `static` banate hain.

### Pehle ye 3 baatein

- Har object ke field ki apni value hoti hai, jaise har student ka apna `name`.
- Constructor object bante hi chalta hai. Har naya object bante par constructor ek baar chalta hai.
- Method ke aage abhi tak `static` likhte aaye ho, jaise `static int add(...)`.

## Definition

`static` field class ka hota hai, kisi ek object ka nahi. Saare object usi ek field ko share karte hain. `static` method bhi class ka hota hai. Woh bina object banaye, class ke naam se chal sakta hai, jaise `Student.printTotal();`. Bina `static` wala field aur method har object ka apna hota hai.

## How it works

Farak saaf rakho:

| | Bina `static` | `static` ke saath |
| --- | --- | --- |
| Field kis ka hai | Har object ka apna | Poori class ka ek |
| Example | `name` — har student ka alag | `totalStudents` — sabke liye ek |
| Kaise use karein | Object se, jaise `s1.name` | Class se, jaise `Student.totalStudents` |

Jab bhi naya student banta hai, constructor chalta hai aur `totalStudents++` se ginti ek badh jati hai. `++` ka matlab hai value me 1 jod do. Do student bane, isliye ginti `2` hui.

`static` method ke andar sirf `static` cheezein seedha use ho sakti hain. `printTotal()` me `totalStudents` chalega, lekin `name` nahi chalega, kyunki `name` har object ka alag hai aur method ko pata nahi kis student ka naam chahiye.

`main` method bhi `static` hai. Isliye program bina object banaye start ho jata hai.

:::check
Q: Agar `Counter` class mein `static int count = 0;` hai aur aap 3 `Counter` objects banate ho, toh `count` ki kitni copies banengi?
- [ ] 3 copies (har object ke liye ek)
- [x] Sirf 1 copy (class ke paas shared)
- [ ] 0 copies
Why: `static` field class se judi hoti hai aur sabhi objects ke beech ek hi copy share hoti hai.
:::

## Example

Ab poora program dekho. Do student bane aur kul ginti print hui.

```java CounterDemo.java run
class Student {
    String name;
    static int totalStudents = 0;

    Student(String name) {
        this.name = name;
        totalStudents++;
    }

    static void printTotal() {
        System.out.println("Total: " + totalStudents);
    }
}

public class CounterDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Student s1 = new Student("Rahul");
        Student s2 = new Student("Meera");
        System.out.println(s1.name);
        System.out.println(s2.name);
        Student.printTotal();
    }
}
```

```output
Rahul
Meera
Total: 2
```

Har line ka matlab:

- `class Student {` — `Student` class shuru hui.
- `String name;` — bina `static` wala field. Har student ka apna naam hoga.
- `static int totalStudents = 0;` — `static` field. Poori class ke liye ek hi ginti, shuruaat `0` se.
- `Student(String name) {` — constructor, jo naam leta hai.
- `this.name = name;` — is object ke `name` field me naam gaya.
- `totalStudents++;` — ginti ek badhi. Har naya student bante par yeh line chalegi.
- `static void printTotal() {` — `static` method bana. Yeh class ka hai.
- `System.out.println("Total: " + totalStudents);` — kul ginti print hui.
- `Student s1 = new Student("Rahul");` — pehla student bana. Ginti `1` hui.
- `Student s2 = new Student("Meera");` — dusra student bana. Ginti `2` hui.
- `System.out.println(s1.name);` — `Rahul` print hua.
- `System.out.println(s2.name);` — `Meera` print hua. Dono naam alag hain.
- `Student.printTotal();` — method class ke naam se chala, bina object ke. `Total: 2` print hua.

:::check
Q: `static` method ke andar se seedha non-static instance field (jaise `this.name`) kyun access nahi kar sakte?
- [ ] `static` methods private hote hain
- [x] `static` method bina kisi object ke class par chalta hai, isliye uske paas `this` nahi hota
- [ ] Non-static fields compile nahi hote
Why: `static` context kisi specific instance se juda nahi hota, isliye instance field access karne ke liye object reference chahiye.
:::

## Common mistakes

- `static` method ke andar bina `static` wala field use karna, jaise `printTotal()` me `name` print karna. Error aayega, kyunki `name` kisi ek object ka hai.
- Sochna ki har object ki apni `static` value hogi. `static` field ek hi hota hai, sab object use share karte hain.
- Har field ko `static` bana dena. Phir sab student ka naam ek ho jayega. `static` sirf usi cheez par lagao jo sabke liye ek ho.

## Summary

- `static` field poori class ka ek hota hai, saare object use share karte hain.
- Bina `static` wala field har object ka apna hota hai.
- `static` method class ke naam se chalta hai, jaise `Student.printTotal();`.
- `static` method ke andar sirf `static` cheezein seedha use hoti hain.
- `main` bhi `static` hai, isliye program bina object ke start hota hai.

## Practice

1. Khud try karo: `Book` class banao jisme `static int totalBooks = 0;` ho. Constructor me `totalBooks++` karo. Teen book banao aur `Book.totalBooks` print karo.

:::answer
```java MyCounter.java run
class Book {
    static int totalBooks = 0;

    Book() {
        totalBooks++;
    }
}

public class MyCounter {
    public static void main(String[] args) {
        // khud try wala program
        Book b1 = new Book();
        Book b2 = new Book();
        Book b3 = new Book();
        System.out.println(Book.totalBooks);
    }
}
```

```output
3
```

Teen book bane, constructor teen baar chala, isliye ginti `3` print hui.
:::

:::fix
Task: `count` field ko class-level shared banao taaki 2 `Ticket` banne ke baad `2` print ho.
Hint: `int count = 0;` ke aage `static` lagao.
Why: Bina `static` ke har `Ticket` object apna alag `count` `0` se start karta hai aur `1` par ruk jata hai.
Expected: 2
Code:
public class FixStaticCount {
  public static void main(String[] args) {
    new Ticket();
    Ticket t2 = new Ticket();
    System.out.println(t2.count);
  }
}

class Ticket {
  int count = 0;

  Ticket() {
    count++;
  }
}
:::

## Interview Q&A

:::qa
`static` field kiska hota hai?
---
`static` field poori class ka ek hota hai. Saare object usi ek field ko share karte hain.
:::

:::qa
`static` method kaise chalate hain?
---
Class ke naam se, bina object banaye. Jaise `Student.printTotal();`. Object banana zaroori nahi, kyunki method class ka hai.
:::

:::qa
`main` method `static` kyu hota hai?
---
Program shuru hote time koi object nahi hota. `static` hone se `main` bina object ke chal sakta hai.
:::

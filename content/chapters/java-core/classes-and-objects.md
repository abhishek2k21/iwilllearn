---
title: Classes aur Objects
slug: classes-and-objects
section: java-core
description: Class ek blueprint hai jo fields aur methods define karta hai, jabki new se bana har object apni independent field values rakhta hai.
tags: [class, object, fields]
template: concept
interview:
  prompt: "Student b = a; then changing b.name also changes a.name, an unset String field prints null, and static main cannot call an instance method. In 90 seconds: explain what is really happening in memory."
  junior: "b = a copies the object, so maybe Java shares memory for saving space. String field should print empty because no value means blank. Main is static so we can make all methods static to call them directly without object."
  senior: "A class is the blueprint; each new creates a heap object with its own fields, defaulting to null, 0 or false. Student b = a copies only the reference, so both alias one object and a write through b is visible through a; a real copy needs a new Student. this.name = name separates field from parameter, and static main must create an object before calling instance methods. Trade-off: aliasing is cheap and often intended, but shared mutable objects surprise callers, so I copy or use immutable types at boundaries."
---

## Why it matters

Student ka naam aur marks alag-alag variable me rakhne se code bikhra rehta hai. Class naam aur marks ko ek jagah bandh deti hai. Phir har student ke liye ek object banta hai, jisme uski apni value hoti hai.

### Pehle ye 3 baatein

- Variable ek naam hai jisme value store hoti hai, jaise `String name = "Rahul";`.
- Method code ka naam wala hissa hai. `void` method koi jawab wapas nahi deta.
- `new` ka matlab hai ek nayi cheez banao, jaise `new StringBuilder()`.

## Definition

Class ek design hai. Usme batate hain ki ek student ke paas kya-kya hoga: `name` aur `marks`. Class ke andar wale variable ko field kehte hain. Object us design se bani asal cheez hai. `new Student()` ek object banata hai. Har object ke field ki apni value hoti hai: ek student ka naam `Rahul`, dusre ka `Meera`.

## How it works

Class aise banti hai: `class Student { ... }`. Uske andar field likhte hain, jaise `String name;`. Field banate time value dena zaroori nahi hai. Value baad me object par set hoti hai.

Object banane ki line hai `Student s1 = new Student();`. Left side me type `Student` hai aur naam `s1` hai. Right side me `new Student()` asal object banata hai.

Object ke field tak pahuchne ke liye dot `.` lagta hai. `s1.name = "Rahul";` ka matlab hai: `s1` object ke `name` field me `Rahul` daal do. `s2.name` alag hai, kyunki `s2` dusra object hai.

Class ke andar method bhi ban sakta hai, jaise `printInfo()`. Yeh method usi object ke field use karta hai jis par woh chala. `s1.printInfo()` me `name` ka matlab `s1` ka naam hai. Dhyan do, is method ke aage `static` nahi hai, kyunki yeh ek object par chalta hai.

:::check
Q: `Student s = new Student();` chalane par `s` variable mein kya store hota hai?
- [ ] Poori `Student` class ka code
- [x] Heap mein bane naye `Student` object ka reference
- [ ] Sirf ek `int` value
Why: `new Student()` heap par object banata hai aur `s` us object ka reference hold karta hai.
:::

|  | Class | Object |
| --- | --- | --- |
| Kya hai | Ek design | Us design se bani asal cheez |
| Example | `Student` | `new Student()` se bana `s1` |
| Field ki value | Sirf naam likha hota hai | Har object ki apni value hoti hai |

## Example

Ab poora program dekho. Ek class hai, aur usse do object bane hain.

```java StudentDemo.java run
class Student {
    String name;
    int marks;

    void printInfo() {
        System.out.println(name + " - " + marks);
    }
}

public class StudentDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Student s1 = new Student();
        s1.name = "Rahul";
        s1.marks = 90;
        Student s2 = new Student();
        s2.name = "Meera";
        s2.marks = 85;
        s1.printInfo();
        s2.printInfo();
    }
}
```

```output
Rahul - 90
Meera - 85
```

Har line ka matlab:

- `class Student {` — `Student` naam ki class shuru hui. Yeh ek design hai.
- `String name;` aur `int marks;` — do field bane. Har student object ke paas apna naam aur apne marks honge.
- `void printInfo() {` — class ke andar ek method bana. Yeh naam aur marks print karta hai.
- `Student s1 = new Student();` — pehla object bana, naam `s1`.
- `s1.name = "Rahul";` — `s1` ke `name` field me `Rahul` gaya.
- `s1.marks = 90;` — `s1` ke `marks` field me `90` gaya.
- `Student s2 = new Student();` — dusra object bana, naam `s2`. Yeh `s1` se alag hai.
- `s2.name = "Meera";` aur `s2.marks = 85;` — `s2` ki apni value set hui. `s1` par koi asar nahi pada.
- `s1.printInfo();` — `s1` ka naam aur marks print hue: `Rahul - 90`.
- `s2.printInfo();` — `s2` ka naam aur marks print hue: `Meera - 85`.

:::check
Q: Agar `Student s = null;` ho aur aap `s.name` access karein, toh kya hoga?
- [ ] Empty string `""` milegi
- [x] `NullPointerException` aayegi
- [ ] Compile error aayega
Why: `null` reference kisi object ko point nahi karta, isliye us par field ya method call karne par `NullPointerException` throw hota hai.
:::

## Common mistakes

- Object banaye bina field use karna, jaise seedha `Student.name = "Rahul";`. Pehle `new Student()` se object banao, phir dot lagao.
- `new` bhool jana, jaise `Student s1 = Student();`. Object hamesha `new` se banta hai.
- Sochna ki ek object ki value badalne se dusra bhi badlega. Har object ke field alag hote hain.

## Summary

- Class ek design hai; object us design se bani asal cheez hai.
- Class ke andar wale variable ko field kehte hain.
- Object `new` se banta hai, jaise `Student s1 = new Student();`.
- Field aur method tak dot se pahuchte hain, jaise `s1.name` aur `s1.printInfo()`.
- Har object ke field ki apni value hoti hai.

## Practice

1. Khud try karo: `Book` class banao jisme `String title` aur `int pages` field hon. Ek object banao, title `"Java Basics"` aur pages `200` set karo, dono print karo.

:::answer
```java MyBook.java run
class Book {
    String title;
    int pages;
}

public class MyBook {
    public static void main(String[] args) {
        // khud try wala program
        Book b = new Book();
        b.title = "Java Basics";
        b.pages = 200;
        System.out.println(b.title);
        System.out.println(b.pages);
    }
}
```

```output
Java Basics
200
```

Object ke dono field print hue: pehle title, phir pages.
:::

:::fix
Task: `NullPointerException` theek karo taaki `Book` object ban kar `120` print ho.
Hint: `Book b = null;` ki jagah `new Book()` se asli object banao.
Why: `null` reference kisi object ko point nahi karta, isliye `b.pages` likhne par runtime crash hota hai.
Expected: 120
Code:
public class FixNullBook {
  public static void main(String[] args) {
    Book b = null;
    b.pages = 120;
    System.out.println(b.pages);
  }
}

class Book {
  int pages;
}
:::

## Interview Q&A

:::qa
Class aur object me kya farak hai?
---
Class ek design hai, jisme field aur method likhe hote hain. Object us design se bani asal cheez hai, jo `new` se banta hai.
:::

:::qa
Field kya hota hai?
---
Class ke andar wale variable ko field kehte hain. Har object ke field ki apni value hoti hai.
:::

:::qa
Object ke field tak kaise pahuchte hain?
---
Dot se, jaise `s1.name`. Method bhi dot se chalta hai, jaise `s1.printInfo()`. Dot ka matlab hai: is object ki yeh cheez.
:::

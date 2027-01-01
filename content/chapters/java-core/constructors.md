---
title: Constructors
slug: constructors
section: java-core
description: Constructor new par automatic chalta hai fields initialize karne ke liye—iska naam class jaisa hota hai, koi return type nahi hota, aur likhne par empty default hat jaata hai.
tags: [constructor, new, overloading]
template: concept
interview:
  prompt: "A class with void Student() leaves fields at 0 and null, new Student() stops compiling after a parameterized constructor is added, and name = name does nothing. In 90 seconds: explain each one."
  junior: "void constructor is also constructor, Java calls it automatically. Default constructor is always given by Java, so new Student() should work. name = name assigns value, maybe field is private so it is not updating."
  senior: "A constructor has the class name and no return type; void makes it an ordinary method new never calls, leaving fields 0 and null. The compiler supplies a no-arg constructor only when I declare none, so adding Student(String) removes the free default and new Student() fails until I write it. name = name assigns the parameter to itself; this.name = name targets the field. I validate invariants in the constructor and chain overloads with this(...). Trade-off: many overloads get unreadable, where a factory or builder takes over."
---

## Why it matters

Object banane ke baad har field alag line me set karna lamba padta hai, aur koi field bhool bhi sakte ho. Constructor object bante hi saari value ek saath set kar deta hai.

### Pehle ye 3 baatein

- Class ek design hai aur object usse bani asal cheez hai. Object `new` se banta hai.
- Class ke andar wale variable ko field kehte hain. Field tak dot se pahuchte hain, jaise `s1.name`.
- Parameter woh value hai jo method ke andar jati hai, jaise `add(10, 20)` me `10` aur `20`.

## Definition

Constructor class ke andar ek khaas hissa hai jo object bante hi apne aap chalta hai. Iska naam bilkul class ke naam jaisa hota hai. Iske aage koi type nahi likhte, `void` bhi nahi. Iska kaam hai field ki shuruaati value set karna.

## How it works

Constructor aise likhte hain: `Book(String t, int p) { title = t; pages = p; }`. Jab `new Book("Java Basics", 200)` likhte ho, to `"Java Basics"` parameter `t` me jata hai aur `200` parameter `p` me. Phir `title = t;` se field me woh value aa jati hai.

Ek class me ek se zyada constructor ho sakte hain, bas unke parameter alag hon. Upar wale program me do hain: ek bina parameter wala, ek do parameter wala. Java value dekh kar sahi wala chala deta hai.

Ek baat dhyan do. Agar class me koi constructor na likho, to Java khud ek khali constructor de deta hai, isliye `new Book()` chal jata hai. Lekin jaise hi tum parameter wala constructor likh do, Java khali wala dena band kar deta hai. Phir `new Book()` chahiye to woh bhi khud likhna padega, jaise upar likha hai.

:::check
Q: Agar aapne class mein ek parameterized constructor `Book(String title)` likh diya, toh kya Java default zero-arg constructor `Book()` khud banayega?
- [ ] Haan, Java hamesha zero-arg constructor banata hai
- [x] Nahi, agar chahiye toh `Book()` alag se likhna padega
- [ ] Sirf `static` classes mein banata hai
Why: Jab aap khud koi constructor likh dete ho, toh compiler automatic default no-arg constructor nahi deta.
:::

|  | Constructor | Method |
| --- | --- | --- |
| Naam | Class ke naam jaisa | Apna alag naam |
| Aage type | Koi type nahi, `void` bhi nahi | Type ya `void` likhte hain |
| Kab chalta hai | Object bante hi apne aap | Naam likh kar chalana padta hai |

## Example

Ab poora program dekho. Ek book value ke saath bani, dusri bina value ke.

```java BookDemo.java run
class Book {
    String title;
    int pages;

    Book() {
        title = "No Title";
        pages = 0;
    }

    Book(String t, int p) {
        title = t;
        pages = p;
    }
}

public class BookDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Book b1 = new Book("Java Basics", 200);
        Book b2 = new Book();
        System.out.println(b1.title + " - " + b1.pages);
        System.out.println(b2.title + " - " + b2.pages);
    }
}
```

```output
Java Basics - 200
No Title - 0
```

Har line ka matlab:

- `class Book {` — `Book` class shuru hui.
- `String title;` aur `int pages;` — do field bane.
- `Book() {` — bina parameter wala constructor. Naam class jaisa hai, aage koi type nahi hai.
- `title = "No Title";` aur `pages = 0;` — bina value wali book ki shuruaati value set hui.
- `Book(String t, int p) {` — dusra constructor, jo ek `String` aur ek `int` leta hai.
- `title = t;` aur `pages = p;` — parameter ki value field me gayi.
- `Book b1 = new Book("Java Basics", 200);` — object bana aur dusra constructor chala. Title aur pages set ho gaye.
- `Book b2 = new Book();` — object bana aur pehla constructor chala.
- `System.out.println(b1.title + " - " + b1.pages);` — `Java Basics - 200` print hua.
- `System.out.println(b2.title + " - " + b2.pages);` — `No Title - 0` print hua.

:::check
Q: Constructor ki pehli line mein return type (jaise `void` ya `int`) kyun nahi hota?
- [ ] Constructor return type optional hota hai
- [x] Constructor ka kaam naye object ko initialize karna hai, aur uska naam class ke naam se match hota hai
- [ ] Return type lagane se `static` ban jata hai
Why: Agar aap constructor par `void` likh doge, toh Java use normal method maanne lagega, constructor nahi.
:::

## Common mistakes

- Constructor ke aage `void` ya koi type likhna, jaise `void Book()`. Phir woh constructor nahi, ek aam method ban jata hai aur object bante time nahi chalta.
- Constructor ka naam class se alag likhna. Naam bilkul class jaisa hona chahiye, bade-chhote akshar samet.
- Sirf parameter wala constructor likh kar `new Book()` chalane ki koshish karna. Khali wala chahiye to woh bhi likho.

## Summary

- Constructor object bante hi apne aap chalta hai.
- Uska naam class ke naam jaisa hota hai aur aage koi type nahi hota.
- Parameter se value aati hai aur field me set hoti hai.
- Ek class me alag parameter wale kai constructor ho sakte hain.
- Parameter wala constructor likhte hi Java khali wala dena band kar deta hai.

## Practice

1. Khud try karo: `Student` class banao jisme `String name` aur `int marks` field hon. Ek constructor banao jo dono value le. `new Student("Meera", 85)` se object bana kar dono print karo.

:::answer
```java MyStudent.java run
class Student {
    String name;
    int marks;

    Student(String n, int m) {
        name = n;
        marks = m;
    }
}

public class MyStudent {
    public static void main(String[] args) {
        // khud try wala program
        Student s = new Student("Meera", 85);
        System.out.println(s.name + " - " + s.marks);
    }
}
```

```output
Meera - 85
```

Constructor ne naam aur marks set kiye, isliye `Meera - 85` print hua.
:::

:::fix
Task: `User` constructor par galti se laga `void` hatao taaki `new User("Aman")` chale aur `Aman` print ho.
Hint: Constructor ka koi return type nahi hota; `void User(String n)` se `void` hata do.
Why: Constructor ke aage `void` likhne se compiler use normal method maan leta hai, constructor nahi.
Expected: Aman
Code:
public class FixCtor {
  public static void main(String[] args) {
    User u = new User("Aman");
    System.out.println(u.name);
  }
}

class User {
  String name;

  void User(String n) {
    name = n;
  }
}
:::

## Interview Q&A

:::qa
Constructor kya hota hai?
---
Constructor class ka woh hissa hai jo object bante hi apne aap chalta hai. Uska kaam field ki shuruaati value set karna hai.
:::

:::qa
Constructor ke aage type kyu nahi likhte?
---
Constructor koi jawab wapas nahi bhejta. Isliye uske aage koi type nahi hota, `void` bhi nahi.
:::

:::qa
Parameter wala constructor likhne se khali wala kyu band ho jata hai?
---
Java khali constructor tabhi deta hai jab class me koi constructor na ho. Ek bhi constructor likhte hi Java khali wala dena band kar deta hai.
:::

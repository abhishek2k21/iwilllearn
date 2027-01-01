---
title: Packages aur access
slug: packages-and-access
section: java-core
description: Package namespace ko folders se map karta hai. public, protected, package-private, aur private control karte hain ki class ya member kaun access kar sakta hai.
tags: [package, access, private]
template: concept
interview:
  prompt: "Two libraries both have a User class, and a helper meant for one package is being called from everywhere. In 90 seconds: how do packages and access modifiers fix this?"
  junior: "Put classes in different packages so names do not clash. Make things private or public as needed; protected means subclasses can access. Package name should match folder so Java finds files."
  senior: "Package is the namespace, so com.a.User and com.b.User coexist, and the folder path must match the package or compilation and class loading fail. Default to private, widen only as needed: package-private for same-package helpers, protected adds subclasses in other packages, public is API forever. Trade-off: every public member is a maintenance promise, so I keep the helper package-private instead of public just to silence one compile error."
---

## Why it matters

Bade program me kai class hoti hain. Unhe sahi jagah rakhna aur yeh decide karna ki kaun si cheez kahan se use hogi, yahi package aur access ka kaam hai.

### Pehle ye 3 baatein

- `private` field bahar se seedha nahi badalta. Value getter method se milti hai.
- `public` method bahar se chal sakta hai.
- Class ek design hai aur object `new` se banta hai.

## Definition

Package classon ka ek group hai, jaise ek folder me rakhi files. File ki pehli line me `package` likh kar batate hain ki yeh class kis group me hai. Dusre package ki class use karni ho to `import` likhte hain. Access ka matlab hai: kaun si cheez kahan se use ho sakti hai. Yeh `public`, `private` jaise shabd decide karte hain.

## How it works

Package ki line aise dikhti hai. Yeh sirf samjhane ke liye hai, neeche wale program me nahi hai:

```java
package com.example.school;
import java.util.ArrayList;
```

Pehli line kehti hai yeh class `com.example.school` group me hai. Dusri line `java.util` group se `ArrayList` class mangati hai. `import` hamesha `package` ke baad aur class se pehle aata hai.

Ab access ke chaar level samjho:

| Shabd | Kahan se use hoga |
| --- | --- |
| `private` | Sirf usi class ke andar |
| kuch na likho | Sirf usi package ke andar |
| `protected` | Usi package me, aur child class me bhi |
| `public` | Har jagah se |

Rule simple hai: field `private` rakho, zaroori method `public` rakho. Jo cheez bahar nahi jani chahiye, use band rakho.

:::check
Q: Agar ek member par koi access modifier nahi likha (default / package-private), toh use kaun access kar sakta hai?
- [ ] Poori duniya ki sabhi classes
- [x] Sirf usi package ke andar ki classes
- [ ] Sirf subclasses (chahe alag package mein hon)
Why: Package-private (no modifier) visibility sirf same package ke andar ki classes tak seemit hoti hai.
:::

## Example

Ab poora program dekho. Naam `private` hai, isliye getter se mila. Marks `public` hai, isliye seedha mila.

```java AccessDemo.java run
class Student {
    private String name;
    public int marks;

    Student(String name, int marks) {
        this.name = name;
        this.marks = marks;
    }

    public String getName() {
        return name;
    }
}

public class AccessDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Student s = new Student("Rahul", 90);
        System.out.println(s.getName());
        System.out.println(s.marks);
    }
}
```

```output
Rahul
90
```

Har line ka matlab:

- `class Student {` — Student class shuru hui.
- `private String name;` — naam `private` hai. Bahar se seedha nahi milega.
- `public int marks;` — marks `public` hai. Bahar se seedha mil sakta hai.
- `Student(String name, int marks) {` — constructor dono value leta hai.
- `this.name = name;` aur `this.marks = marks;` — dono field set hue.
- `public String getName() {` — getter method, bahar se chal sakta hai.
- `return name;` — naam wapas bheja.
- `Student s = new Student("Rahul", 90);` — object bana.
- `System.out.println(s.getName());` — naam getter se mila. `Rahul` print hua.
- `System.out.println(s.marks);` — marks `public` hai, seedha mila. `90` print hua.

:::check
Q: `protected` aur package-private mein kya extra access milta hai?
- [ ] `protected` sabhi packages mein har class ko dikhta hai
- [x] `protected` same package ke alawa doosre package ki subclasses ko bhi dikhta hai
- [ ] `protected` sirf usi class mein dikhta hai
Why: `protected` same package ke saath-saath bahar ke packages mein inherit karne wali subclasses ko bhi access deta hai.
:::

## Common mistakes

- `private` field ko bahar se seedha use karna, jaise `s.name`. Error aayega. Getter method use karo.
- `import` ko class ke andar ya `package` se pehle likhna. Order hai: pehle `package`, phir `import`, phir class.
- Sab kuch `public` kar dena. Phir koi bhi kahin se bhi value bigaad sakta hai. Field `private` rakho.

## Summary

- Package classon ka group hai. `package` pehli line me aata hai.
- Dusre package ki class ke liye `import` likhte hain.
- `private` sirf usi class me, `public` har jagah chalta hai.
- Kuch na likho to sirf usi package me chalta hai.
- Field `private`, zaroori method `public` — yahi sahi rule hai.

## Practice

1. Khud try karo: `Book` class banao jisme `private String title` ho aur `public String getTitle()` method ho. Constructor se title `"Java Basics"` set karo aur getter se print karo.

:::answer
```java MyAccess.java run
class Book {
    private String title;

    Book(String title) {
        this.title = title;
    }

    public String getTitle() {
        return title;
    }
}

public class MyAccess {
    public static void main(String[] args) {
        // khud try wala program
        Book b = new Book("Java Basics");
        System.out.println(b.getTitle());
    }
}
```

```output
Java Basics
```

Title `private` tha, isliye getter se mila aur `Java Basics` print hua.
:::

:::fix
Task: Same package mein `Vault` ke `code` field ko accessible banao taaki `42` print ho.
Hint: `private int code = 42;` se `private` hata kar package-private `int code = 42;` karo.
Why: `private` member sirf apni hi class ke andar dikhta hai, jabki package-private same package ki doosri classes ko bhi dikhta hai.
Expected: 42
Code:
public class FixPkgAccess {
  public static void main(String[] args) {
    Vault v = new Vault();
    System.out.println(v.code);
  }
}

class Vault {
  private int code = 42;
}
:::

## Interview Q&A

:::qa
Package kya hota hai?
---
Package classon ka group hai. File ki pehli line me `package` likh kar batate hain ki yeh class kis group me hai.
:::

:::qa
`import` kab likhte hain?
---
Jab dusre package ki class use karni ho. Bina `import` ke Java ko woh class nahi milti.
:::

:::qa
`private` aur `public` me kya farak hai?
---
`private` sirf usi class ke andar chalta hai. `public` har jagah se chalta hai. Isliye field `private` aur zaroori method `public` rakho.
:::

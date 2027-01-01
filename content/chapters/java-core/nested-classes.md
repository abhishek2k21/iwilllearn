---
title: Nested classes
slug: nested-classes
section: java-core
description: Class ke andar class static nested class, non-static inner class, method ke andar local class, ya anonymous class ho sakti hai.
tags: [nested, inner, anonymous]
template: concept
interview:
  prompt: "new Desk.Counter() fails for an inner class, a long-lived inner object keeps a big outer object in memory, and a Builder is written as a static nested class. In 90 seconds: choose between static nested, inner, local and anonymous classes."
  junior: "Nested class is inside class so we create it with outer class name always. Inner class holding outer object is good because it can access fields. Static nested cannot access anything, so it is less useful than inner."
  senior: "A non-static inner class holds a hidden reference to its outer instance, so it is created with new Desk().new Counter() and can read private outer fields; that reference also keeps the whole Desk alive while the Counter is reachable, a leak when a small listener outlives a big screen. A static nested class has no outer reference, which is why Builder-style helpers use it, and it is my default. Local and anonymous classes suit one-off behaviour and follow effectively final capture. Trade-off: inner classes buy easy outer-state access at the cost of coupling and retention."
---

## Why it matters

Ek chhoti class sirf ek badi class ke kaam ki hai. Use alag file me rakhna bekaar hai. Class ke andar class rakh sakte ho. Par andar wali class do tareeke ki hoti hai, aur galat tareeka chuna toh code compile hi nahi hota.

### Pehle ye 3 baatein

- `static` cheez class ki hoti hai, object ki nahi. Class ke naam se milti hai.
- Object `new` se banta hai. Field object ka data hai.
- `private` field sirf usi class ke andar milta hai.

## Definition

Class ke andar likhi class ko nested class kehte hain. Bahar wali class outer hai, andar wali inner ya nested hai. Agar andar wali par `static` likha hai toh woh static nested class hai. `static` na ho toh woh non-static inner class hai. Dono ka farak object banane me dikhta hai.

## How it works

Chaar tareeke hain:

| Tareeka | Kahan likhte hain | Outer object chahiye? |
| --- | --- | --- |
| Static nested class | Class ke andar, `static` ke saath | Nahi |
| Inner class | Class ke andar, bina `static` | Haan |
| Local class | Method ke andar | Method ke andar hi chalti hai |
| Anonymous class | Bina naam, wahi jagah jahan object chahiye | Ek baar ke kaam ke liye |

Sabse bada farak samjho:

- Static nested class outer class se alag khadi hai. Object aise banta hai: `new Desk.Label()`. Outer ka object nahi chahiye. Woh outer ke `private static` cheezein dekh sakti hai, par kisi ek object ke field nahi.
- Inner class har object ke saath bandhi hai. Uske paas outer object ka chhupa hua reference rehta hai. Reference matlab object ka pata. Isi liye woh outer ke `private` field bhi padh sakti hai. Object aise banta hai: `new Desk().new Counter()`. Pehle outer object, phir usse inner object.
- Wahi chhupa reference ek trap bhi hai. Inner object zinda hai toh outer object bhi memory me zinda rahega, chahe woh bada ho. Chhota listener bade screen ko pakde reh sakta hai. Ise memory leak kehte hain.
- Isi liye pehli choice static nested class rakho. Builder jaisi madad wali class aam taur par static nested hoti hai. Inner class tabhi lo jab outer object ka data sach me chahiye.
- Local aur anonymous class ek baar ke chhote kaam ke liye hain. Anonymous matlab bina naam wali class, jaise `new Runnable() { ... }`.

:::check
Q: Static nested class aur non-static inner class mein sabse bada farq kya hai?
- [ ] Static nested class ko methods nahi milte
- [x] Static nested class ko outer class ke instance ki zaroorat nahi hoti
- [ ] Inner class `private` fields access nahi kar sakti
Why: Non-static inner class outer object ka hidden reference rakhti hai, jabki `static` nested class independent hoti hai.
:::

## Example

Ab poora program dekho. `Label` static nested hai, `Counter` inner hai. Dono ke object banane ka tareeka alag hai.

```java NestedDemo.java run
class Desk {
    private int cups = 3;

    static class Label {
        String text() {
            return "Desk";
        }
    }

    class Counter {
        int count() {
            return cups;
        }
    }
}

public class NestedDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Desk.Label label = new Desk.Label();
        System.out.println(label.text());
        Desk desk = new Desk();
        Desk.Counter counter = desk.new Counter();
        System.out.println(counter.count());
    }
}
```

```output
Desk
3
```

Har line ka matlab:

- `class Desk {` — outer class `Desk` shuru hui.
- `private int cups = 3;` — har desk object ka apna `cups` field, value `3`.
- `static class Label {` — static nested class. Yeh outer object se bandhi nahi hai.
- `String text() { return "Desk"; }` — `Label` ka method `Desk` text deta hai.
- `class Counter {` — inner class. `static` nahi hai, isliye yeh outer object se bandhi hai.
- `int count() { return cups; }` — `Counter` outer object ka `private` field `cups` padh sakta hai, kyunki uske paas outer ka reference hai.
- `Desk.Label label = new Desk.Label();` — static nested class ka object class ke naam se bana. Outer object nahi chahiye.
- `System.out.println(label.text());` — `Desk` print hua.
- `Desk desk = new Desk();` — pehle outer object bana.
- `Desk.Counter counter = desk.new Counter();` — inner object outer object se bana: `desk.new Counter()`. Sirf `new Counter()` likhte toh compile error aata.
- `System.out.println(counter.count());` — `cups` ki value `3` print hui.

:::check
Q: `Outer.Inner obj = new Outer.Inner();` kab compile hota hai?
- [ ] Jab `Inner` non-static ho
- [x] Jab `Inner` `static` nested class ho
- [ ] Kabhi nahi
Why: `static` nested class bina `Outer` instance ke seedha `new Outer.Inner()` se ban sakti hai.
:::

## Common mistakes

- Inner class ka object `new Counter()` se banana. Outer object chahiye: `desk.new Counter()` likho.
- Bina zaroorat inner class lena. Woh outer object ko memory me pakde rakhti hai. Pehli choice static nested rakho.
- Static nested class se outer object ke field padhne ki koshish. Uske paas koi outer object nahi hai.
- Anonymous class ko lamba banana. Lamba kaam ho toh naam wali class ya alag method saaf rehta hai.

## Summary

- Class ke andar class nested class hai.
- Static nested class ko outer object nahi chahiye. `new Desk.Label()` se banti hai.
- Inner class outer object se bandhi hai. `desk.new Counter()` se banti hai aur outer ke `private` field padh sakti hai.
- Inner class outer object ko memory me zinda rakhti hai. Isliye pehli choice static nested hai.
- Local aur anonymous class ek baar ke chhote kaam ke liye hain.

## Practice

1. Khud try karo: anonymous class se `Runnable` banao jo `Hi` print kare. Phir `run()` call karo. `Runnable` ek interface hai jisme ek method `run()` hai.

:::answer
```java MyNested.java run
public class MyNested {
    public static void main(String[] args) {
        // khud try wala program
        Runnable task = new Runnable() {
            @Override
            public void run() {
                System.out.println("Hi");
            }
        };
        task.run();
    }
}
```

```output
Hi
```

Bina naam wali class wahi bani jahan object chahiye tha. `run()` call hone par `Hi` print hua.
:::

:::fix
Task: `static main` ke andar non-static inner class `Counter` ka object sahi tarah banao taaki `3` print ho.
Hint: Non-static inner class ko outer object chahiye; `new Counter()` ko `new FixInnerClass().new Counter()` se badlo.
Why: `Counter` outer instance field `cups` padhta hai, isliye `static main` se use outer `FixInnerClass` instance ke bina instantiate nahi kar sakte.
Expected: 3
Code:
public class FixInnerClass {
  private final int cups = 3;

  class Counter {
    int count() {
      return cups;
    }
  }

  public static void main(String[] args) {
    Counter c = new Counter();
    System.out.println(c.count());
  }
}
:::

## Interview Q&A

:::qa
Static nested aur inner class me sabse bada farak kya hai?
---
Static nested class ko outer object nahi chahiye, `new Desk.Label()` se banti hai. Inner class outer object se bandhi hai, `desk.new Counter()` se banti hai aur outer ke field padh sakti hai.
:::

:::qa
Inner class memory leak kyun kar sakti hai?
---
Uske paas outer object ka chhupa reference rehta hai. Inner object zinda hai toh bada outer object bhi memory me zinda rahega, chahe uska kaam khatam ho gaya ho.
:::

:::qa
Builder static nested kyun hota hai?
---
Use outer object ka data nahi chahiye. Static nested rakhne se woh alag khada rehta hai aur outer object ko pakde nahi rakhta.
:::

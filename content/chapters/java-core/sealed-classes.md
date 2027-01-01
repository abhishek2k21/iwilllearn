---
title: Sealed classes
slug: sealed-classes
section: java-core
description: Sealed classes aur interfaces restrict karte hain ki kaun se subtypes unhe extend ya implement kar sakte hain, jisse exhaustive pattern-matching switches bante hain.
tags: [sealed, permits, pattern]
template: concept
interview:
  prompt: "A Shape hierarchy must allow only Circle, Square and Triangle, and a switch must handle every case. In 90 seconds: how do sealed types make the compiler enforce both?"
  junior: "Make Shape sealed and list permitted classes. Switch over shapes with cases; add default for safety. New shape can be added in another package later if needed."
  senior: "sealed interface Shape permits Circle, Square, Triangle locks subtypes to that list, each final, sealed or non-sealed, in the same module or package. A pattern switch then proves exhaustiveness with no default, so adding a fourth permitted type breaks compilation at every switch until handled, which is the point. Trade-off: less extensibility for library users, so seal domain hierarchies you own, not plugin points."
---

## Why it matters

Normal interface ko koi bhi class kahin se bhi implement kar sakti hai. Compiler ko pata hi nahi hota ki kul kitni class hain. Isliye `switch` me `default` lagana padta hai aur nayi class chupchaap usi me gir jati hai. `sealed` list band kar deta hai.

### Pehle ye 3 baatein

- Interface kaam ki list hai. Class use `implements` karke woh kaam karti hai.
- `switch` value ko case se milata hai. Switch expression ek value deta hai.
- Record sirf data rakhta hai. `record Card(int amount)` me `amount()` method banta hai.

## Definition

`sealed` interface ya class woh hai jiski subclass ki list pakki hai. `permits` ke baad woh list likhte hain. List ke bahar ki class use implement ya extend nahi kar sakti. Compile error aayega.

## How it works

`sealed interface Payment permits Card, Upi` ka matlab hai: sirf `Card` aur `Upi` hi `Payment` ban sakte hain. Teesri class banane ki koshish par compile error aayega.

Har permitted class ko ek shabd likhna padta hai: `final`, `sealed` ya `non-sealed`. `final` matlab aage koi subclass nahi. `sealed` matlab aage bhi list pakki. `non-sealed` matlab aage list khuli. Record apne aap `final` hota hai, isliye record par yeh shabd nahi likhna padta.

List wali class usi package ya module me honi chahiye. Package matlab classon ka group. Bahar se koi nayi class chupke se nahi jud sakti.

Asli fayda `switch` me milta hai. Compiler ko saari class pata hain, isliye woh check kar sakta hai ki har case likha hai ya nahi. `default` ki zaroorat nahi. Kal list me teesri class jodo to har `switch` par compile error aayega, jab tak naya case na likho. Bug chhupta nahi, saamne aata hai.

`sealed` wahan use karo jahan type ki list tumhare haath me hai, jaise payment ke tareeke. Jahan bahar ke log nayi class jodna chahein, wahan `sealed` mat lagao.

:::check
Q: `sealed interface Payment permits Card, Upi {}` mein `permits` list ke bahar koi teesri class `Payment` implement kare toh kya hoga?
- [ ] Runtime par warning aayegi
- [x] Compile error aayega
- [ ] Automatically allow ho jayegi
Why: `sealed` type sirf `permits` mein likhi classes ko hi inherit/implement karne deta hai.
:::

|  | `sealed` | Normal interface ya class |
| --- | --- | --- |
| Subclass kaun ban sakta hai | Sirf `permits` me likhi class | Koi bhi class |
| Nayi class jodna | `permits` me naam jodna padta hai | Bina bole jod sakte hain |
| `switch` check | Compiler saare case check karta hai | `default` likhna padta hai |
| Kab use karein | Type ki list apne haath me ho | Bahar wale nayi class jod sakein |

## Example

Ab poora program dekho. `payment` me `Upi` hai, isliye dusra case chala. `default` nahi hai, phir bhi code chala, kyunki dono case likhe hain.

```java SealedDemo.java run
public class SealedDemo {
    sealed interface Payment permits Card, Upi {
    }

    record Card(int amount) implements Payment {
    }

    record Upi(int amount) implements Payment {
    }

    public static void main(String[] args) {
        // sealed Payment me sirf Card aur Upi hain
        Payment payment = new Upi(40);
        String label = switch (payment) {
            case Card c -> "card " + c.amount();
            case Upi u -> "upi " + u.amount();
        };
        System.out.println(label);
    }
}
```

```output
upi 40
```

Har line ka matlab:

- `sealed interface Payment permits Card, Upi {` — list pakki hui. Sirf `Card` aur `Upi` chalenge.
- `record Card(int amount) implements Payment {` — `Card` record `Payment` bana. Record `final` hota hai.
- `record Upi(int amount) implements Payment {` — `Upi` bhi `Payment` bana.
- `Payment payment = new Upi(40);` — `payment` me `Upi` object gaya, amount `40`.
- `String label = switch (payment) {` — switch `payment` ki asal class dekhega.
- `case Card c -> "card " + c.amount();` — `Card` hota to jawab `card` ke saath amount hota. `c` me woh object milta hai.
- `case Upi u -> "upi " + u.amount();` — `Upi` hai, isliye yeh chala. Jawab bana `upi 40`.
- `};` — switch band. `default` nahi hai, kyunki dono case cover hain.
- `System.out.println(label);` — `upi 40` print hua.

:::check
Q: Har permitted subclass ko apni declaration mein kaunsa modifier dena zaroori hota hai?
- [ ] `public`
- [x] `final`, `sealed`, ya `non-sealed` mein se koi ek
- [ ] `static`
Why: Subclass ko batana padta hai ki hierarchy yahin band (`final`), aage restricted (`sealed`), ya khuli (`non-sealed`) hai.
:::

## Common mistakes

- Permitted class par `final`, `sealed` ya `non-sealed` na likhna. Record chhod kar har class par ek shabd zaroori hai.
- `permits` list me naam likhna bhool jana. List ke bahar ki class compile error degi.
- Har `switch` me aadat se `default` lagana. `default` lagate hi nayi class chupchaap usme gir jayegi aur compiler ki check khatam ho jayegi.
- Jahan bahar ke log class jodna chahein wahan `sealed` lagana.

## Summary

- `sealed` subclass ki list pakki kar deta hai. List `permits` me likhte hain.
- List ke bahar ki class compile error degi.
- Har permitted class `final`, `sealed` ya `non-sealed` hoti hai. Record apne aap `final` hai.
- `switch` me `default` ki zaroorat nahi. Compiler har case check karta hai.
- Nayi class jodne par har `switch` error dega, jab tak naya case na likho.

## Practice

1. Khud try karo: `sealed interface Pass permits StudentPass` banao. `StudentPass` record me naam rakho. Switch se naam print karo.

:::answer
```java MySealed.java run
public class MySealed {
    sealed interface Pass permits StudentPass {
    }

    record StudentPass(String name) implements Pass {
    }

    public static void main(String[] args) {
        // khud try: sealed Pass me sirf StudentPass hai
        Pass pass = new StudentPass("Meera");
        String label = switch (pass) {
            case StudentPass s -> s.name();
        };
        System.out.println(label);
    }
}
```

```output
Meera
```

Ek hi permitted class hai, isliye switch me ek hi case kaafi hai. `default` nahi chahiye.
:::

:::fix
Task: `sealed interface Pass` ke permitted class `StudentPass` par missing modifier lagao taaki `Meera` print ho.
Hint: `static class StudentPass implements Pass` ko `static final class StudentPass implements Pass` banao.
Why: `sealed` type ki har permitted regular class ko `final`, `sealed`, ya `non-sealed` declare karna mandatory hota hai.
Expected: Meera
Code:
public class FixSealedSubtype {
  sealed interface Pass permits StudentPass {}

  static class StudentPass implements Pass {
    final String name;
    StudentPass(String name) { this.name = name; }
  }

  public static void main(String[] args) {
    Pass pass = new StudentPass("Meera");
    String label = switch (pass) {
      case StudentPass s -> s.name;
    };
    System.out.println(label);
  }
}
:::

## Interview Q&A

:::qa
`sealed` kya karta hai?
---
Subclass ki list pakki kar deta hai. Sirf `permits` me likhi class hi ban sakti hain.
:::

:::qa
Permitted class par kaunsa shabd likhna padta hai?
---
`final`, `sealed` ya `non-sealed` me se ek. Record apne aap `final` hota hai. Yeh shabd batata hai ki aage subclass ban sakti hai ya nahi, isliye compiler har permitted class par yeh check karta hai.
:::

:::qa
`sealed` se `switch` me kya fayda hai?
---
Compiler saare case check karta hai. `default` nahi chahiye. Nayi class jodne par har switch error dega.
:::

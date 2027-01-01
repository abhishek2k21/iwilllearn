---
title: Records
slug: records
section: java-core
description: Java record ek shallowly immutable data carrier hai jo ek single header se apna constructor, accessors, equals, hashCode, aur toString generate karta hai.
tags: [record, equals, tostring]
template: concept
interview:
  prompt: "A DTO class needs constructor, getters, equals, hashCode and toString, and someone mutates a list inside it. In 90 seconds: what does a record give you and what does it not?"
  junior: "Record is short class for data; compiler makes getters and equals. It is fully immutable, so list inside also cannot change. Use records instead of all classes and beans."
  senior: "record Point(int x, int y) generates canonical constructor, accessors x(), equals, hashCode and toString from the header, and fields are final. It is shallowly immutable: a List component can still be mutated unless the compact constructor copies it with List.copyOf. Trade-off versus a bean: no setters or no-arg constructor, so frameworks needing those may not fit; validation belongs in the compact constructor, e.g. rejecting negative age."
---

## Why it matters

Sirf data rakhne wali class me bhi constructor, getter, `equals`, `hashCode` aur `toString` haath se likhna padta hai. Ek field bhool jao to bug aa jata hai. `record` me ek line me data bata do, baaki compiler bana deta hai.

### Pehle ye 3 baatein

- Class data aur kaam ko ek saath rakhti hai. Object us class se bani asal cheez hai.
- Constructor object banate time value deta hai, jaise `new Student("Meera", 86)`.
- `equals` do object ki value barabar hai ya nahi, yeh check karta hai.

## Definition

`record` sirf data rakhne wali class hai. `record Student(String name, int score)` likhne se compiler khud constructor, `name()` aur `score()` method, `equals`, `hashCode` aur `toString` bana deta hai. Header me likhe `name` aur `score` ko component kehte hain. Component matlab record ke data ka ek hissa.

## How it works

Record ke field `final` hote hain. `final` matlab value ek baar set hone ke baad badlegi nahi. Isliye record me setter nahi hota. Value padhne ke liye `a.name()` likhte hain, `a.getName()` nahi.

Record shallowly immutable hai. Immutable matlab badla na ja sake. Shallowly matlab sirf upar ki value pakki hai. Agar component ek `List` hai, to list ke andar ki value ab bhi badal sakti hai. Use rokne ke liye compact constructor me `List.copyOf(...)` se copy banao.

Compact constructor record ka khaas constructor hai jisme sirf check likhte hain. Upar wale program me `score < 0` ho to error feka jata hai. Value set karne ka kaam compiler khud karta hai.

Record kisi class ko `extends` nahi kar sakta, aur record se koi class bhi nahi ban sakti. Record interface implement kar sakta hai. Jahan value badalni ho ya setter chahiye, wahan normal class use karo. Sirf data bhejna ya rakhna ho, wahan record sahi hai.

:::check
Q: `record Point(int x, int y) {}` mein `x` aur `y` fields ke liye setter methods bante hain kya?
- [ ] Haan, `setX()` aur `setY()` dono bante hain
- [x] Nahi, record shallowly immutable hota hai; sirf `x()` aur `y()` accessors bante hain
- [ ] Sirf `public` records mein setter bante hain
Why: Record data carriers immutable hote hain (`final` fields), isliye compiler `equals`, `hashCode`, `toString`, aur `x()`/`y()` deta hai, setters nahi.
:::

|  | Record | Normal class |
| --- | --- | --- |
| Setter | Nahi, field `final` hai | Haan, bana sakte hain |
| `equals`, `hashCode`, `toString` | Compiler khud banata hai | Khud likhna padta hai |
| Value padhna | `a.name()` | Aam taur par `a.getName()` |
| Kab use karein | Data sirf rakhna ya bhejna ho | Value badalni ho |

## Example

Ab poora program dekho. Do student ek jaise hain, isliye `equals` ne `true` diya.

```java RecordDemo.java run
public class RecordDemo {
    record Student(String name, int score) {
        Student {
            if (score < 0) {
                throw new IllegalArgumentException("score negative nahi ho sakta");
            }
        }
    }

    public static void main(String[] args) {
        // record khud constructor, equals aur toString banata hai
        Student a = new Student("Meera", 86);
        Student b = new Student("Meera", 86);
        System.out.println(a);
        System.out.println(a.name());
        System.out.println(a.score());
        System.out.println(a.equals(b));
    }
}
```

```output
Student[name=Meera, score=86]
Meera
86
true
```

Har line ka matlab:

- `record Student(String name, int score) {` — record bana. Do component hain: `name` aur `score`.
- `Student {` — yeh compact constructor hai. Isme sirf check likha hai.
- `if (score < 0) {` — score negative hai ya nahi, yeh check hua.
- `throw new IllegalArgumentException(...)` — score negative ho to program error ke saath rukega.
- `Student a = new Student("Meera", 86);` — pehla object bana. Constructor compiler ne banaya tha.
- `Student b = new Student("Meera", 86);` — dusra object bana, value bilkul wahi.
- `System.out.println(a);` — `toString` chala aur `Student[name=Meera, score=86]` print hua.
- `System.out.println(a.name());` — `Meera` print hua. Dhyan do, `getName()` nahi, `name()` hai.
- `System.out.println(a.score());` — `86` print hua.
- `System.out.println(a.equals(b));` — dono ki value barabar hai, isliye `true` print hua.

:::check
Q: `new Point(1, 2).equals(new Point(1, 2))` kya return karega jab `Point` ek `record` ho?
- [ ] `false`
- [x] `true`
- [ ] Compile error
Why: Java `record` automatically sabhi components ko compare karne wala `equals()` aur `hashCode()` generate karta hai.
:::

## Common mistakes

- `a.getName()` likhna. Record me method ka naam component jaisa hota hai: `a.name()`.
- Record ki value badalne ki koshish karna. Field `final` hai, setter hai hi nahi. Naya record banao.
- Samajhna ki record ke andar ki list bhi pakki hai. List badal sakti hai. `List.copyOf` se copy banao.
- Har class ko record banana. Jahan value badalni ho, wahan normal class sahi hai.

## Summary

- `record` sirf data rakhne wali class hai. Ek line me component bata do.
- Compiler constructor, `name()` jaise method, `equals`, `hashCode`, `toString` bana deta hai.
- Field `final` hai. Setter nahi hota.
- Check lagana ho to compact constructor me likho.
- Andar ki list badal sakti hai. Copy bana kar rakho.

## Practice

1. Khud try karo: `record Point(int x, int y)` banao. `new Point(3, 4)` bana kar `x()`, `y()` aur poora object print karo.

:::answer
```java MyRecord.java run
public class MyRecord {
    record Point(int x, int y) {
    }

    public static void main(String[] args) {
        // khud try: Point record ke x aur y padho
        Point p = new Point(3, 4);
        System.out.println(p.x());
        System.out.println(p.y());
        System.out.println(p);
    }
}
```

```output
3
4
Point[x=3, y=4]
```

`p` print karne par compiler ka banaya `toString` chala: `Point[x=3, y=4]`.
:::

:::fix
Task: `Card` record par galat JavaBean getter call theek karo taaki `Meera:86` print ho.
Hint: Record accessor mein `get` prefix nahi lagta; `card.getName()` ki jagah `card.name()` call karo.
Why: `record Card(String name, int score)` component ke exact naam se `name()` aur `score()` generate karta hai, `getName()` nahi.
Expected: Meera:86
Code:
public class FixRecordAccessor {
  record Card(String name, int score) {}

  public static void main(String[] args) {
    Card card = new Card("Meera", 86);
    System.out.println(card.getName() + ":" + card.score());
  }
}
:::

## Interview Q&A

:::qa
Record kya-kya khud bana deta hai?
---
Constructor, component wale method jaise `name()`, aur `equals`, `hashCode`, `toString`.
:::

:::qa
Record me setter kyu nahi hota?
---
Field `final` hota hai. Value ek baar set hoti hai, phir badalti nahi. Nayi value chahiye to naya record banao, purana wala waisa hi rehta hai.
:::

:::qa
Record ke andar list ho to kya dhyan rakhein?
---
List badal sakti hai, kyunki record shallowly immutable hai. Compact constructor me `List.copyOf` se copy banao.
:::

---
title: Object class
slug: object-class
section: java-core
description: Har class Object hai, aur toString, equals, aur hashCode print aur same-value check ko theek karte hain.
tags: [object, equals, tostring]
template: concept
interview:
  prompt: "Two Card objects with the same id both enter a HashSet, printing a card shows Card@6d06d69c, and a card vanishes from a HashMap after its id changes. In 90 seconds: explain the Object contract behind all three."
  junior: "HashSet allows duplicates if objects are different memory locations, that is correct. Printing shows address because toString is not called automatically. Changing id after putting in map is fine, map will search again with new id."
  senior: "Every class extends Object, whose default equals and hashCode are identity-based, so two Cards with id 7 are unequal until I override both together: equal objects need equal hash codes, or HashSet buckets them apart and never compares. toString must be overridden to print fields instead of Card@6d06d69c. Mutating a hashCode field after insertion strands the entry in the wrong bucket, so keys stay effectively immutable. I compare String fields with equals, handle null and type, and consider a record, which generates all three consistently."
---

## Why it matters

Do card par ek hi id hai, phir bhi set dono rakh leta hai. Card print karo toh `Card@6d06d69c` jaisa ajeeb text aata hai. Dono galtiyon ki jad ek hai: `Object` class ke default method.

### Pehle ye 3 baatein

- Har class ke object bante hain. `new` naya object banata hai.
- `HashSet` duplicate nahi rakhta. Duplicate pehchanne ke liye woh `hashCode()` aur `equals()` use karta hai.
- `@Override` ka matlab hai: parent class ke method ko apne tareeke se dobara likhna.

## Definition

Java me har class `Object` class ki child hai, chahe `extends` likho ya na likho. Isliye har object ko `Object` ke method milte hain: `toString()`, `equals()` aur `hashCode()`. Default matlab pehle se mila hua. Default tareeka aksar hamare kaam ka nahi hota, isliye hum inhe override karte hain.

## How it works

Teen method samjho:

| Method | Default kya karta hai | Override kyun |
| --- | --- | --- |
| `toString()` | `Card@6d06d69c` jaisa text deta hai | Print me asli data dikhe |
| `equals()` | Sirf wahi object barabar manta hai | Same id wale do object barabar manein |
| `hashCode()` | Har object ko alag number deta hai | Barabar object ko same number mile |

`System.out.println(card)` andar se `card.toString()` call karta hai. Override na karo toh class ka naam aur ek hex number print hota hai. Hex matlab 0-9 aur a-f wala number.

`HashSet` aur `HashMap` pehle `hashCode()` se bucket chunte hain, phir bucket ke andar `equals()` se check karte hain. Isse ek pakka niyam banta hai:

- Do object `equals()` se barabar hon, toh unka `hashCode()` bhi barabar hona chahiye.
- Isliye `equals()` override karo toh `hashCode()` bhi saath override karo. Sirf ek karna bug hai.
- Ulta zaroori nahi: `hashCode()` barabar hone par bhi object barabar nahi ho sakte. Tab `equals()` final check karta hai.

`equals()` likhte waqt teen check rakho: dusra object `null` toh nahi, wohi class ka hai ya nahi, aur asli field barabar hai ya nahi. `instanceof` class check karta hai. `String` field ko `==` se nahi, `equals()` se compare karo.

Ek aur trap: object ko `HashSet` me dalne ke baad woh field badal do jispar `hashCode()` banta hai, toh object galat bucket me phas jata hai. Phir `contains` use dhundh nahi pata. Isliye id jaisi key ko badalne mat do; field ko `final` rakho. `final` matlab ek baar set, phir badal nahi sakta.

Chhoti data class ke liye `record` bhi hai. Woh `toString()`, `equals()` aur `hashCode()` khud sahi bana deta hai.

:::check
Q: Agar aap `equals()` override karte ho lekin `hashCode()` override nahi karte, toh kis collection mein bug aayega?
- [ ] `ArrayList`
- [x] `HashMap` aur `HashSet`
- [ ] `StringBuilder`
Why: Hash-based collections pehle `hashCode()` bucket check karte hain; equal objects ka hashCode alag hone par lookup fail ho jata hai.
:::

## Example

Ab poora program dekho. Do card ki id ek hai, isliye set me ek hi card rehta hai.

```java ObjectDemo.java run
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

class Card {
    final String id;

    Card(String id) {
        this.id = id;
    }

    @Override
    public String toString() {
        return "Card " + id;
    }

    @Override
    public boolean equals(Object o) {
        return (o instanceof Card c) && Objects.equals(id, c.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}

public class ObjectDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Card c1 = new Card("L18");
        Card c2 = new Card("L18");
        Card c3 = new Card("L19");
        System.out.println(c1);
        System.out.println(c1.equals(c2));
        System.out.println(c1.hashCode() == c2.hashCode());
        Set<Card> cards = new HashSet<>();
        cards.add(c1);
        cards.add(c2);
        cards.add(c3);
        System.out.println(cards.size());
    }
}
```

```output
Card L18
true
true
2
```

Har line ka matlab:

- `import java.util.HashSet;` — `HashSet` class mangayi.
- `import java.util.Objects;` — `Objects` class mangayi. Yeh `equals` aur `hashCode` me madad karti hai.
- `import java.util.Set;` — `Set` mangaya.
- `class Card {` — `Card` class shuru hui. Yeh apne aap `Object` ki child hai.
- `final String id;` — har card ki id. `final` hai, isliye ek baar set hokar badlegi nahi.
- `Card(String id) { this.id = id; }` — constructor id ko field me rakhta hai.
- `public String toString() { return "Card " + id; }` — print par `Card L18` jaisa saaf text milega.
- `public boolean equals(Object o) {` — dusre object se barabari check karne wala method.
- `return (o instanceof Card c) && Objects.equals(id, c.id);` — dusra object `Card` ho aur dono ki id barabar ho, tabhi `true`. `o` `null` ho toh `instanceof` `false` deta hai.
- `public int hashCode() { return Objects.hashCode(id); }` — hash number id se banta hai. Same id, same number.
- `Card c1 = new Card("L18");` — pehla card bana, id `L18`.
- `Card c2 = new Card("L18");` — dusra card bana, id phir `L18`. Object alag hai, id ek hai.
- `Card c3 = new Card("L19");` — teesra card bana, id `L19`.
- `System.out.println(c1);` — `toString()` chala, `Card L18` print hua.
- `System.out.println(c1.equals(c2));` — dono ki id ek hai, isliye `true` print hua.
- `System.out.println(c1.hashCode() == c2.hashCode());` — same id se same hash number bana, isliye `true` print hua.
- `Set<Card> cards = new HashSet<>();` — khali set bana.
- `cards.add(c1);` — pehla card set me gaya.
- `cards.add(c2);` — `c2` ka hash aur id `c1` jaisa hai, isliye set ne duplicate mana aur nahi liya.
- `cards.add(c3);` — `L19` alag id hai, isliye yeh card set me gaya.
- `System.out.println(cards.size());` — set me 2 card hain, isliye `2` print hua.

:::check
Q: Agar kisi class mein `toString()` override na karein aur `System.out.println(obj);` chalayein, toh kya print hota hai?
- [ ] Sabhi fields ka JSON
- [x] `ClassName@hexHashCode`
- [ ] Empty string
Why: `Object.toString()` default mein class ka naam aur hex hashCode print karta hai.
:::

## Common mistakes

- Sirf `equals()` override karna, `hashCode()` bhool jana. Barabar object alag bucket me jayenge aur set duplicate rakh lega.
- `toString()` override na karna. Print me data ki jagah `Card@6d06d69c` jaisa text aayega.
- `equals()` ke andar `String` field ko `==` se compare karna. `==` object check karta hai, letters nahi. `Objects.equals` use karo.
- Set me dalne ke baad id badal dena. Object galat bucket me phas jayega aur `contains` use nahi dhundh payega.

## Summary

- Har class `Object` ki child hai. `toString()`, `equals()`, `hashCode()` wahi se milte hain.
- `toString()` override karo toh print me saaf data dikhta hai.
- `equals()` aur `hashCode()` hamesha saath override karo.
- Barabar object ka `hashCode()` barabar hona chahiye.
- Key wali field ko `final` rakho, taaki set me phasne wala bug na aaye.

## Practice

1. Khud try karo: `Student` class banao jisme `final int roll` ho. `equals()` aur `hashCode()` roll par banao. Do student roll `7` ke aur ek roll `8` ka set me dalo. Set ka size print karo.

:::answer
```java MyObject.java run
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

class Student {
    final int roll;

    Student(int roll) {
        this.roll = roll;
    }

    @Override
    public boolean equals(Object o) {
        return (o instanceof Student s) && roll == s.roll;
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(roll);
    }
}

public class MyObject {
    public static void main(String[] args) {
        // khud try wala program
        Set<Student> students = new HashSet<>();
        students.add(new Student(7));
        students.add(new Student(7));
        students.add(new Student(8));
        System.out.println(students.size());
    }
}
```

```output
2
```

Roll `7` wale do student barabar mane gaye, isliye set me ek hi raha. Roll `8` alag hai. Size `2` print hua.
:::

:::fix
Task: `Card` class ka `equals`/`hashCode` contract poora karo taaki `HashSet` duplicate `"L18"` card hata de aur `1` print ho.
Hint: `Card` ke andar `@Override public int hashCode() { return Objects.hashCode(id); }` add karo.
Why: `hashCode` override na karne par do equal `Card` objects ko alag identity hash milta hai aur `HashSet` dono rakh leta hai; `id` se `hashCode` dene par duplicate ruk jaata hai.
Expected: 1
Code:
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class FixCardHash {
  static class Card {
    final String id;
    Card(String id) { this.id = id; }

    @Override
    public boolean equals(Object o) {
      return (o instanceof Card c) && Objects.equals(id, c.id);
    }
  }

  public static void main(String[] args) {
    Set<Card> cards = new HashSet<>();
    cards.add(new Card("L18"));
    cards.add(new Card("L18"));
    System.out.println(cards.size());
  }
}
:::

## Interview Q&A

:::qa
`equals()` override kiya toh `hashCode()` kyun zaroori hai?
---
`HashSet` pehle `hashCode()` se bucket chunta hai. Barabar object ka hash alag hua toh woh alag bucket me jayenge, `equals()` check hi nahi hoga, aur duplicate set me reh jayega.
:::

:::qa
Print me `Card@6d06d69c` kyun aata hai?
---
Yeh `Object` ka default `toString()` hai: class ka naam aur hex hash number. Apni class me `toString()` override karo toh saaf data print hoga.
:::

:::qa
Set me dala object baad me kyun nahi milta?
---
Us field ko badal diya gaya jispar `hashCode()` banta hai. Object purani bucket me hai, par dhundhna nayi bucket me hota hai. Isliye key field `final` rakho.
:::

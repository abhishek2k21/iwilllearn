---
title: "Strategy"
slug: strategy
section: java-core
description: "Strategy pattern interchangeable rules ko ek interface ke peeche rakhta hai taaki callers if-else chains edit kiye bina reference badal kar behavior swap karein."
tags: ["strategy", "interface", "discount"]
code: java
template: concept
interview:
  prompt: "Discount rules keep growing as if-else chains in checkout, and each new rule edits the same method. In 90 seconds: how does Strategy help, and when is it overkill?"
  junior: "Create DiscountStrategy interface with classes for each discount and pass one to checkout. Then new rule is new class. Use strategy for every if-else to keep code clean."
  senior: "Checkout depends on a DiscountStrategy interface; Festival, Student and NoDiscount implement it, and swapping behavior is swapping the reference, so checkout never edits. That pays when rules grow beyond 2-3 or vary per customer, e.g. 5 pricing rules tested independently. Trade-off: more classes and indirection, so a stable two-branch if-else stays plain; guard by keeping strategies stateless so one instance is safely shared."
---

## Why it matters

Discount ke rule badhte jayein to ek hi method me `if-else` ki lambi line ban jati hai. Har naya rule usi chalte code ko khol kar badalna padta hai. Strategy me har rule alag class me rehta hai, main code chhuta hi nahi.

### Pehle ye 3 baatein

- Interface kaam ki list hai. Class use `implements` karke woh kaam karti hai.
- Object ka reference matlab woh naam jisse object ko bulate hain.
- Lambda chhota method hai, jaise `price -> price - 20`.

## Definition

Strategy pattern me ek kaam karne ke alag-alag tareeke alag class me rakhe jate hain. Sab class ek hi interface follow karti hain. Main code interface ko bulata hai, asal class ko nahi. Tareeka badalna ho to sirf reference badal do.

## How it works

Yahan `Discount` interface hai. Usme ek method hai: `apply(price)`. `FlatDiscount` `15` kam karta hai. `PercentDiscount` dasva hissa kam karta hai. Dono `Discount` hain.

`Checkout` ko sirf `Discount` pata hai. Use nahi pata ki andar kaunsi class hai. `total` me woh `rule.apply(price)` bulata hai. Jo class rakhi hai, usi ka rule chalega.

Naya rule chahiye to nayi class banao aur pass kar do. `Checkout` ko kholna hi nahi padega. Ise Open-Closed Principle kehte hain: naya jodne ke liye khula, purana badalne ke liye band.

Interface me ek hi method ho to lambda bhi chalega: `Discount student = price -> price - 20;`. Chhote rule ke liye alag class ki zaroorat nahi.

Strategy tab kaam ka hai jab rule teen se zyada hon ya baar-baar badlein. Do pakke `if-else` ke liye yeh zyada hai. Wahan seedha `if-else` saaf rahega. Rule wali class me badalne wala data mat rakho, taaki ek object sab jagah surakshit chale.

:::check
Q: Strategy pattern kab use karna chahiye?
- [ ] Jab sirf ek hi fixed algorithm ho
- [x] Jab ek hi kaam karne ke kai interchangeable algorithms (jaise discount ya payment rules) runtime par switch karne hon
- [ ] Jab class mein koi method na ho
Why: Strategy har algorithm ko alag class/lambda mein rakhkar `if-else` ke bade chains ko hatata hai.
:::

|  | Strategy | Seedha `if-else` |
| --- | --- | --- |
| Naya rule | Nayi class banao, main code wahi rehta hai | `if-else` me nayi line jodo |
| Main code | Sirf interface ko bulata hai | Har rule ko khud jaanta hai |
| Rule badalna | Object badal do, jaise `setRule(...)` | Code badal kar phir chalao |
| Kab theek hai | Teen se zyada ya badalte rule hon | Do pakke rule hon |

## Example

Ab poora program dekho. Pehle flat rule se `85` aaya, phir rule badla aur `90` aaya. `Checkout` ka code ek baar bhi nahi badla.

```java StrategyDemo.java run
public class StrategyDemo {
    interface Discount {
        int apply(int price);
    }

    static class FlatDiscount implements Discount {
        public int apply(int price) {
            return price - 15;
        }
    }

    static class PercentDiscount implements Discount {
        public int apply(int price) {
            return price - price / 10;
        }
    }

    static class Checkout {
        private Discount rule;

        Checkout(Discount rule) {
            this.rule = rule;
        }

        void setRule(Discount rule) {
            this.rule = rule;
        }

        int total(int price) {
            return rule.apply(price);
        }
    }

    public static void main(String[] args) {
        // ek Checkout, do alag discount rule
        Checkout checkout = new Checkout(new FlatDiscount());
        System.out.println(checkout.total(100));
        checkout.setRule(new PercentDiscount());
        System.out.println(checkout.total(100));
    }
}
```

```output
85
90
```

Har line ka matlab:

- `interface Discount { int apply(int price); }` — rule ka vaada: price lo, nayi price do.
- `static class FlatDiscount implements Discount {` — pehla rule.
- `return price - 15;` — `15` kam. `100` par `85`.
- `static class PercentDiscount implements Discount {` — dusra rule.
- `return price - price / 10;` — dasva hissa kam. `100` par `100 - 10 = 90`.
- `static class Checkout {` — bill banane wali class.
- `private Discount rule;` — rule interface type ka hai, kisi ek class ka nahi.
- `Checkout(Discount rule) { this.rule = rule; }` — banate time rule mila.
- `void setRule(Discount rule) { this.rule = rule; }` — rule baad me badal sakte hain.
- `int total(int price) { return rule.apply(price); }` — `Checkout` khud hisaab nahi karta, rule ko bulata hai.
- `Checkout checkout = new Checkout(new FlatDiscount());` — flat rule ke saath checkout bana.
- `System.out.println(checkout.total(100));` — `85` print hua.
- `checkout.setRule(new PercentDiscount());` — rule badal gaya. `Checkout` ka code nahi badla.
- `System.out.println(checkout.total(100));` — ab `90` print hua.

:::check
Q: Agar nayi `UpiDiscount` strategy add karni ho, toh existing `Checkout` class ko edit karna padega kya?
- [ ] Haan, naya `if-else` add karna padega
- [x] Nahi, bas nayi `DiscountStrategy` pass karni hogi (Open-Closed Principle)
- [ ] Poora package recompile nahi ho sakta
Why: `Checkout` interface par depend karta hai, isliye nayi strategy bina `Checkout` ko chhed-chhad kiye plug ho jati hai.
:::

## Common mistakes

- `Checkout` ke andar `if-else` se rule chunna. Phir strategy ka fayda khatam.
- Rule wali class me badalne wala data rakhna. Ek object kai jagah chale to gadbad hogi.
- Do pakke rule ke liye bhi strategy banana. Wahan `if-else` saaf hai.
- Interface ki jagah asal class ka type likhna. Phir rule badalna mushkil hoga.

## Summary

- Har rule alag class me, sab ek interface ke peeche.
- Main code interface ko bulata hai, asal class ko nahi.
- Rule badalna matlab reference badalna. Main code nahi badalta.
- Naya rule matlab nayi class. Purana code band rehta hai.
- Chhote rule ke liye lambda chalega.

## Practice

1. Khud try karo: lambda se student discount banao jo `20` kam kare. `100` par lagakar print karo.

:::answer
```java MyStrategy.java run
public class MyStrategy {
    interface Discount {
        int apply(int price);
    }

    public static void main(String[] args) {
        // khud try: lambda bhi ek Discount rule hai
        Discount student = price -> price - 20;
        System.out.println(student.apply(100));
    }
}
```

```output
80
```

`100 - 20 = 80` print hua. Ek method wale interface par lambda chalta hai.
:::

:::fix
Task: `checkout` method ko theek karo taaki raw `price` return karne ke bajay passed `Discount` strategy chale aur `85` print ho.
Hint: `checkout` ke andar `return price;` ko `return rule.apply(price);` se replace karo.
Why: Strategy pattern mein caller pricing math khud karne ya skip karne ke bajay injected `Discount` interface par `rule.apply(price)` delegate karta hai.
Expected: 85
Code:
public class FixStrategyCheckout {
  interface Discount {
    int apply(int price);
  }

  static class FlatDiscount implements Discount {
    public int apply(int price) {
      return price - 15;
    }
  }

  static int checkout(int price, Discount rule) {
    return price;
  }

  public static void main(String[] args) {
    System.out.println(checkout(100, new FlatDiscount()));
  }
}
:::

## Interview Q&A

:::qa
Strategy pattern kya hai?
---
Ek kaam ke alag tareeke alag class me rakhna, sab ek interface ke peeche. Main code interface ko bulata hai.
:::

:::qa
Naya rule jodne par kya badalna padta hai?
---
Sirf nayi class banani padti hai. `Checkout` jaisa main code nahi badalta. Nayi class ko pass kar do, purana code chhune ki zaroorat nahi padti.
:::

:::qa
Strategy kab zyada hai?
---
Jab sirf do pakke rule hon. Wahan seedha `if-else` saaf rehta hai. Pattern ka extra code wahan kaam nahi aata, sirf padhna mushkil hota hai.
:::

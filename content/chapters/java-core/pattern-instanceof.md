---
title: "Pattern instanceof"
slug: pattern-instanceof
section: java-core
description: "instanceof String name ek hi step mein type test aur variable bind karta hai, jisse unsafe manual casts khatam hote hain."
tags: ["instanceof", "pattern", "java-16"]
code: java
template: concept
interview:
  prompt: "Code does instanceof, then a cast, then uses the variable, and someone later changes the checked type but not the cast. In 90 seconds: how does pattern instanceof remove that bug class?"
  junior: "Pattern instanceof checks type and creates variable in one line, like if obj instanceof String s. It is shorter than casting. The variable can be used after the if also, like normal variable."
  senior: "if (obj instanceof String s) tests and binds s in one step, so there is no separate cast to drift out of sync and no ClassCastException path. Flow scoping means s exists only where the test provably passed, including the right side of &&, but not in else or after the if. Trade-off is minimal; the guard is remembering null fails instanceof, so s is never bound for null and no null check is needed first."
---

## Why it matters

Kabhi value ka type pakka nahi hota. Pehle check karna padta hai ki woh `String` hai ya nahi, phir use `String` bana kar kaam karna padta hai. Purane tareeke me check ek line me aur cast dusri line me hota tha. Cast matlab type zabardasti badalna. Dono line alag hone se galti hoti thi: check badla, cast bhool gaye, program runtime par gir gaya.

### Pehle ye 3 baatein

- `Object` type ke variable me kisi bhi type ki value aa sakti hai.
- `instanceof` check karta hai ki value us type ki hai ya nahi.
- `if` ke andar wala code tabhi chalta hai jab condition `true` ho.

## Definition

Pattern `instanceof` Java 16 se hai. `value instanceof String name` ek hi step me do kaam karta hai: type check karta hai, aur check pass ho to value ko `name` variable me `String` bana kar de deta hai. Alag se cast likhna nahi padta, isliye cast aur check ke alag hone wali galti bhi nahi hoti.

## How it works

`name` variable har jagah nahi milta. Woh sirf wahan milta hai jahan check pakka pass hua ho. Ise flow scoping kehte hain. Scope matlab variable kahan dikhta hai. `if` ke andar `name` milega. `else` me nahi milega, kyunki wahan check fail hua hai. `if` ke baad bhi nahi milega.

`&&` ke right side me `name` milta hai, jaise `value instanceof String name && name.length() > 3`. Kyunki `&&` ka right hissa tabhi chalta hai jab left `true` ho. Lekin `||` ke right side me nahi milta: `value instanceof String name || name.length() > 3` compile nahi hoga, kyunki wahan check fail bhi ho sakta hai.

Ek aur baat: `null instanceof String` hamesha `false` hota hai. Isliye pehle alag `null` check ki zaroorat nahi. `null` aaye to seedha `else` chalega, error nahi aayega. Aur galat cast wala `ClassCastException` bhi nahi aayega, kyunki cast hai hi nahi.

Farak ek nazar me, `if (value instanceof String name)` ke baad:

| Jagah | `name` milta hai? | Kyun |
|---|---|---|
| `if` ke andar | Haan | Wahan check pakka pass hua hai |
| `&&` ke right side me | Haan | Right hissa tabhi chalta hai jab left `true` ho |
| `else` me | Nahi | Wahan check fail hua hai |
| OR ke right side me aur `if` ke baad | Nahi | Wahan check fail bhi ho sakta hai, isliye `name` pakka nahi hai |

:::check
Q: `if (value instanceof String name)` ke baad `name` kahan use ho sakta hai?
- [ ] Poore program me
- [x] Sirf wahan jahan check pakka pass hua ho, jaise `if` ke andar
- [ ] Sirf `else` me
Why: Flow scoping se `name` sirf wahan milta hai jahan type check pakka pass hua ho.
:::

## Example

Ab poora program dekho. Ek hi method `String`, number aur `null`, teeno sambhalta hai.

```java PatternDemo.java run
public class PatternDemo {
    static void describe(Object value) {
        if (value instanceof String name) {
            System.out.println(name.toUpperCase());
        } else if (value instanceof Integer number) {
            System.out.println(number + 1);
        } else {
            System.out.println("other");
        }
    }

    public static void main(String[] args) {
        // chhota program, output neeche hai
        describe("meera");
        describe(41);
        describe(null);
    }
}
```

```output
MEERA
42
other
```

Har line ka matlab:

- `static void describe(Object value) {` — method kisi bhi type ki value leta hai.
- `if (value instanceof String name) {` — check aur binding ek saath. Binding matlab value ko `name` me dena. Value `String` ho to `name` me wohi string hai.
- `System.out.println(name.toUpperCase());` — `name` pehle se `String` hai, cast nahi chahiye. Bade letters print hue.
- `} else if (value instanceof Integer number) {` — value number ho to `number` variable me mil gaya.
- `System.out.println(number + 1);` — number me ek jod kar print hua.
- `} else { System.out.println("other"); }` — na `String`, na number, to `other` print hua.
- `describe("meera");` — `String` hai, isliye `MEERA` print hua.
- `describe(41);` — number hai, `41 + 1` se `42` print hua.
- `describe(null);` — `null` har `instanceof` me `false` hai, isliye `other` print hua. Error nahi aaya.

:::check
Q: `value instanceof String name || name.length() > 3` kyun compile nahi hota?
- [ ] `||` Java me hai hi nahi
- [x] `||` ke right side me check fail ho sakta hai, isliye `name` pakka nahi hai
- [ ] `length()` private hai
Why: `||` ka right hissa check fail hone par bhi chal sakta hai, wahan `name` bound nahi hota.
:::

## Common mistakes

- Purana tareeka: check ek line, cast dusri line. Ek badlo aur dusra bhool jao to `ClassCastException` aayega.
- `name` ko `else` me ya `if` ke baad use karna. Wahan woh hai hi nahi, compile error aayega.
- `||` ke right side me `name` use karna. Wahan check pakka pass nahi hota.
- `instanceof` se pehle alag `null` check likhna. Zaroorat nahi, `null` khud `false` deta hai.

## Summary

- `value instanceof String name` check aur binding ek step me karta hai.
- Alag cast nahi hai, isliye cast bhoolne wali galti nahi hoti.
- `name` sirf wahan milta hai jahan check pakka pass hua ho. Ise flow scoping kehte hain.
- `&&` ke right me `name` milta hai, `||` ke right me nahi.
- `null` par `instanceof` `false` deta hai, error nahi.

## Practice

1. Khud try karo: `Object value = "Java";` lo. Pattern `instanceof` se `name` banao aur `name.length()` print karo.

:::answer
```java LengthDemo.java run
public class LengthDemo {
    public static void main(String[] args) {
        // khud try wala program
        Object value = "Java";
        if (value instanceof String name) {
            System.out.println(name.length());
        }
    }
}
```

```output
4
```

Value `String` hai, isliye `name` me `"Java"` aaya aur uski length `4` print hui.
:::

:::fix
Task: Flow-scoping bug theek karo taaki `name` sahi branch me mile aur `MEERA` print ho.
Hint: `!` hatao: `if (value instanceof String name)` likho, aur `other` wala print `else` me rakho.
Why: `!(...)` wali branch me check fail hota hai, isliye wahan `name` bound nahi hota aur code compile nahi hota.
Expected: MEERA
Code:
public class FixPattern {
  public static void main(String[] args) {
    Object value = "meera";
    if (!(value instanceof String name)) {
      System.out.println(name.toUpperCase());
    } else {
      System.out.println("other");
    }
  }
}
:::

## Interview Q&A

:::qa
Pattern `instanceof` kya karta hai?
---
Ek hi step me type check karta hai aur value ko naye variable me us type me de deta hai. Alag cast nahi likhna padta.
:::

:::qa
Flow scoping kya hai?
---
Naya variable sirf wahan milta hai jahan check pakka pass hua ho, jaise `if` ke andar aur `&&` ke right side me. `else` me nahi milta.
:::

:::qa
`null` aaye to kya hota hai?
---
`null instanceof` hamesha `false` hota hai, chahe type `String` ho ya koi aur. Isliye naya variable, jaise `name`, bind hi nahi hota aur seedha `else` wala hissa chalta hai. Koi error nahi aata, isliye `instanceof` se pehle alag `null` check likhne ki zaroorat nahi hai. Example me `describe(null)` par isiliye `other` print hua tha.
:::

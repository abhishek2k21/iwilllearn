---
title: Operators
slug: operators
section: java-core
description: Operators purani values se nayi values compute karte hain—integer division, remainder, precedence, short-circuiting, aur increments.
tags: [operators, arithmetic, remainder]
template: concept
interview:
  prompt: "A bill split prints 33 instead of 33.33, a null check crashes, and i++ surprises the team. In 90 seconds: explain the operator rules behind all three."
  junior: "Integer division gives whole number, so 100/3 is 33. We can use double somewhere. For null check use && and it should be safe. i++ and ++i both increase i by one, so they are same."
  senior: "100/3 truncates toward zero to 33 because both operands are int; cast one to double for 33.33, and keep money in paise as long instead of comparing doubles with ==. && and || short-circuit, so x != null && x.isEmpty() never dereferences null, but swapping the order crashes. i++ returns the old value then increments, ++i increments first; I use parentheses over relying on precedence when mixing *, % and +."
---

## Why it matters

Values store karna kaafi nahi hai. Unse hisaab bhi karna padta hai: total, average, bacha hua paisa. Aur yeh bhi check karna padta hai ki ek number dusre se bada hai ya barabar. Yeh kaam operators karte hain. Is chapter me sirf roz wale operators hain.

### Pehle ye 3 baatein

- Variable ek naam hai jisme value store hoti hai, jaise `a` me `17` (`int a = 17;`).
- Type batata hai value kaisi hogi: `int` poora number, `double` decimal, `boolean` sirf `true` (sahi) ya `false` (galat).
- Program `main` se start hota hai (class/main lines aise hi likho); `System.out.println(...)` jawab screen par print karta hai.

## Definition

Operator ek nishan hai jo values par kaam karke nayi value banata hai. `+` jodta hai, `-` ghatata hai, `*` guna karta hai, `/` bhaag deta hai aur `%` bhaag ke baad bacha hua hissa deta hai. Kuch operator do values ko compare karte hain aur jawab `true` ya `false` dete hain. `=` value daalta hai. `==` check karta hai ki do values barabar hain ya nahi. Yeh dono alag hain, aur yahi sabse zyada confuse karta hai.

## How it works

Pehle hisaab wale operator. Maan lo `a` me `17` hai aur `b` me `5` hai:

| Code | Matlab | Jawab |
| --- | --- | --- |
| `a + b` | Jod | `22` |
| `a - b` | Ghatao | `12` |
| `a * b` | Guna | `85` |
| `a / b` | Bhaag | `3` |
| `a % b` | Bacha hua hissa | `2` |

`a / b` par ruko. `17 / 5` ka asli jawab `3.4` hai, lekin Java ne `3` diya. Kyun? Kyunki `a` aur `b` dono `int` hain. Do `int` ka bhaag hamesha `int` deta hai. Decimal wala hissa kat jata hai, round nahi hota. Decimal jawab chahiye to ek number ko decimal me likho: `17.0 / 5` se `3.4` milega.

`a % b` ka matlab percent nahi hai. `17` ko `5` se bhaag do: `5` teen baar jata hai, `15` hua, `2` bach gaya. Wahi bacha hua `2` jawab hai.

Ab compare wale operator. Inka jawab hamesha `true` ya `false` hota hai:

| Code | Matlab | `a = 17`, `b = 5` par jawab |
| --- | --- | --- |
| `a > b` | `a` bada hai? | `true` |
| `a < b` | `a` chhota hai? | `false` |
| `a == b` | Dono barabar hain? | `false` |
| `a != b` | Dono alag hain? | `true` |

`=` aur `==` ka farak pakka kar lo. `a = 5;` ka matlab hai `a` me `5` daal do. `a == 5` ka matlab hai check karo, kya `a` me `5` hai? Ek value badalta hai, dusra sirf sawal poochhta hai.

Aakhri cheez: increment. `count++` ka matlab hai `count` ki value ek badha do. Yeh `count = count + 1;` ka chhota roop hai.

:::check
Q: `System.out.println(10 / 4);` kya print karega?
- [ ] `2.5`
- [x] `2`
- [ ] `3`
Why: Dono operands `int` hain, isliye integer division mein decimal hissa kat jata hai.
:::

## Example

Ab poora program. Har line ka jawab output me dekho.

```java Operators.java run
public class Operators {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        int a = 17;
        int b = 5;

        System.out.println(a + b);
        System.out.println(a - b);
        System.out.println(a * b);
        System.out.println(a / b);
        System.out.println(a % b);
        System.out.println(17.0 / 5);

        System.out.println(a > b);
        System.out.println(a == b);

        int count = 10;
        count++;
        System.out.println(count);
    }
}
```

```output
22
12
85
3
2
3.4
true
false
11
```

Har line ka matlab:

- `int a = 17;` aur `int b = 5;` — do variable bane, `a` me `17` aur `b` me `5`.
- `System.out.println(a + b);` — `17 + 5` hua, `22` print hua. `a` aur `b` ki value nahi badli.
- Agli do lines `17 - 5` se `12` aur `17 * 5` se `85` print karti hain.
- `System.out.println(a / b);` — dono `int` hain, isliye `3` print hua. Decimal hissa kat gaya.
- `System.out.println(a % b);` — bacha hua hissa `2` print hua.
- `System.out.println(17.0 / 5);` — ek number decimal hai, isliye poora jawab `3.4` print hua.
- `System.out.println(a > b);` — `17` bada hai `5` se, isliye `true` print hua.
- `System.out.println(a == b);` — `17` aur `5` barabar nahi hain, isliye `false` print hua.
- `int count = 10;` phir `count++;` — `count` ek badh kar `11` ho gaya.
- `System.out.println(count);` — `11` print hua.

:::check
Q: `int i = 5; System.out.println(i++);` kya print karega?
- [x] `5`
- [ ] `6`
- [ ] `4`
Why: Post-increment (`i++`) pehle purani value (`5`) use karta hai aur baad mein `i` ko `6` banata hai.
:::

## Common mistakes

- `17 / 5` se `3.4` ki ummeed karna. Dono `int` hain to jawab `3` hi milega. Decimal chahiye to `17.0 / 5` likho.
- Check karne ki jagah `=` likh dena. `a = 5` value daalta hai. Check karne ke liye `a == 5` likho.
- `%` ko percent samajhna. `%` bhaag ke baad bacha hua hissa deta hai, jaise `17 % 5` se `2`.

## Summary

- `+`, `-`, `*`, `/` aur `%` hisaab wale operator hain.
- Do `int` ka bhaag `int` deta hai, decimal hissa kat jata hai.
- `%` bhaag ke baad bacha hua hissa deta hai.
- Compare wale operator ka jawab `true` ya `false` hota hai.
- `=` value daalta hai, `==` barabar hai ya nahi check karta hai, aur `count++` value ek badhata hai.

## Practice

1. Khud try karo: `int x = 20;` aur `int y = 6;` lo. `x / y`, `x % y` aur `x > y` print karo. Pehle kagaz par jawab likho, phir program chala kar milao.

:::answer
```java TryOps.java run
public class TryOps {
    public static void main(String[] args) {
        // khud try wala program
        int x = 20;
        int y = 6;
        System.out.println(x / y);
        System.out.println(x % y);
        System.out.println(x > y);
    }
}
```

```output
3
2
true
```

Output teen lines me aayega: `3`, phir `2`, phir `true`. `20 / 6` me decimal kata, isliye `3`. `6` teen baar gaya, `2` bacha.
:::

:::fix
Task: Is code mein integer division bug theek karo taaki `2.5` print ho.
Hint: `10` ya `4` mein se ek ko `double` banao, jaise `10.0 / 4`.
Why: Dono operands `int` hone par Java integer division karta hai aur decimal hissa kaat deta hai.
Expected: 2.5
Code:
public class FixDivision {
  public static void main(String[] args) {
    System.out.println(10 / 4);
  }
}
:::

## Interview Q&A

:::qa
`17 / 5` ka jawab Java me `3` kyun aata hai?
---
Dono number `int` hain. Do `int` ka bhaag `int` deta hai aur decimal hissa kat jata hai. `17.0 / 5` likhne se `3.4` milega.
:::

:::qa
`=` aur `==` me kya farak hai?
---
`=` value daalta hai. `==` check karta hai ki do values barabar hain ya nahi, aur jawab `true` ya `false` deta hai.
:::

:::qa
`%` operator kya karta hai?
---
Bhaag ke baad bacha hua hissa deta hai. `17 % 5` ka jawab `2` hai. Value daalte time hamesha ek `=` use karo, check karte time do.
:::

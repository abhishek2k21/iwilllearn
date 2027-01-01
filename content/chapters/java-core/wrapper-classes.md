---
title: Wrapper classes
slug: wrapper-classes
section: java-core
description: Integer primitive int ko object mein wrap karta hai. Autoboxing conversion chhupati hai, aur Integer.valueOf -128 se 127 tak cache karta hai—isliye equals use karo.
tags: [integer, autoboxing, cache]
template: concept
interview:
  prompt: "Integer ids 127 compare equal with == but 1000 do not, and unboxing a missing map value crashes. In 90 seconds: autoboxing, cache range and parseInt vs valueOf."
  junior: "Integer is object version of int and autoboxing converts automatically. == works for small numbers due to cache, equals for big. parseInt and valueOf both convert string to Integer."
  senior: "Autoboxing hides int to Integer conversion; valueOf caches -128 to 127, so == accidentally passes at 127 and fails at 1000 on default settings, hence always equals or Objects.equals. Unboxing null, e.g. int x = map.get(missing), throws NullPointerException. parseInt returns primitive int, valueOf returns Integer. Trade-off: wrappers enable generics and nulls but cost allocation, so loops and math stay primitive."
---

## Why it matters

`int` ek simple number hai. Lekin kabhi number ko object ki tarah rakhna padta hai, jaise list me. Kabhi text `"42"` ko number `42` banana padta hai. Yeh kaam wrapper class karti hai.

### Pehle ye 3 baatein

- `int`, `double`, `boolean`, `char` simple type hain. `String` text ke liye hai.
- Object class se banta hai aur us par method dot se chalte hain.
- Text milane ke liye `equals()` use karte hain, `==` nahi.

## Definition

Har simple type ki ek wrapper class hoti hai, jo us value ko object bana deti hai. `int` ki wrapper class `Integer` hai. `double` ki `Double`, `boolean` ki `Boolean`, `char` ki `Character`. Wrapper matlab lapetne wala: simple value object ke andar lapeti jati hai.

## How it works

`Integer b = a;` likhne par Java khud `int` ko `Integer` bana deta hai. Ise autoboxing kehte hain. Ulta bhi hota hai: `int c = b;` me `Integer` khud `int` ban jata hai. Ise unboxing kehte hain. Tumhe kuch extra nahi likhna padta.

`Integer.parseInt("42")` text ko number banata hai. Yeh tab kaam aata hai jab number text ke roop me aaye, jaise user ne type kiya ho. Text number na ho, jaise `"abc"`, to galti aati hai.

Ek khaas baat: do `Integer` ko `==` se mat milao. `==` object milata hai, value nahi. Bade number par `==` ka jawab `false` aa sakta hai, chahe value same ho. Value milane ke liye `equals()` use karo, bilkul `String` ki tarah.

`Integer.MAX_VALUE` sabse bada `int` number deta hai. Aisi ready-made value wrapper class me milti hain.

:::check
Q: `ArrayList<int>` kyun compile nahi hota aur uski jagah `ArrayList<Integer>` kyun likhte hain?
- [ ] `int` keyword deprecated ho gaya hai
- [x] Java generics sirf reference types (objects) lete hain, primitives nahi
- [ ] `Integer` hamesha `int` se kam memory leta hai
Why: Generics type-erasure ke kaaran primitives support nahi karte, isliye `int` ka wrapper `Integer` use hota hai.
:::

| Simple type | Wrapper class | Example |
| --- | --- | --- |
| `int` | `Integer` | `Integer marks = 90;` |
| `double` | `Double` | `Double price = 99.5;` |
| `boolean` | `Boolean` | `Boolean passed = true;` |
| `char` | `Character` | `Character grade = 'A';` |

## Example

Ab poora program dekho.

```java WrapperDemo.java run
public class WrapperDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        int a = 10;
        Integer b = a;
        int c = b;
        System.out.println(b);
        System.out.println(c + 5);
        int n = Integer.parseInt("42");
        System.out.println(n + 1);
        Integer x = 1000;
        Integer y = 1000;
        System.out.println(x == y);
        System.out.println(x.equals(y));
        System.out.println(Integer.MAX_VALUE);
    }
}
```

```output
10
15
43
false
true
2147483647
```

Har line ka matlab:

- `int a = 10;` — simple number bana.
- `Integer b = a;` — autoboxing hua. `10` object ban kar `b` me gaya.
- `int c = b;` — unboxing hua. Object wapas simple number bana.
- `System.out.println(b);` — `10` print hua.
- `System.out.println(c + 5);` — `10 + 5` ka jawab `15` print hua.
- `int n = Integer.parseInt("42");` — text `"42"` number `42` bana.
- `System.out.println(n + 1);` — `43` print hua. Number hai, isliye jod hua, text nahi juda.
- `Integer x = 1000;` aur `Integer y = 1000;` — dono ki value `1000` hai, lekin object alag hain.
- `System.out.println(x == y);` — `==` ne object milaye. Alag object hain, isliye `false` print hua.
- `System.out.println(x.equals(y));` — `equals()` ne value milayi. Dono `1000` hain, isliye `true` print hua.
- `System.out.println(Integer.MAX_VALUE);` — sabse bada `int` print hua: `2147483647`.

:::check
Q: `Integer a = 200; Integer b = 200; System.out.println(a == b);` kya print karega?
- [ ] `true`
- [x] `false`
- [ ] Compile error
Why: `Integer` cache sirf `-128` se `127` tak hoti hai, isliye `200` ke liye do alag objects bante hain aur `==` `false` deta hai; `.equals()` use karein.
:::

## Common mistakes

- Do `Integer` ko `==` se milana. Value ke liye hamesha `equals()` use karo.
- `null` wale `Integer` ko `int` me badalna. `Integer b = null; int c = b;` par program galti se ruk jayega, kyunki `null` matlab kuch nahi.
- `parseInt` ko galat text dena, jaise `Integer.parseInt("42a")`. Galti aayegi. Text poora number hona chahiye.

## Summary

- Wrapper class simple value ko object banati hai. `int` ka wrapper `Integer` hai.
- Autoboxing aur unboxing Java khud kar deta hai.
- `Integer.parseInt("42")` text ko number banata hai.
- `Integer` ki value `equals()` se milao, `==` se nahi.
- `Integer.MAX_VALUE` sabse bada `int` deta hai.

## Practice

1. Khud try karo: `String s = "100";` lo. `Integer.parseInt(s)` se number banao, usme `50` jod kar print karo.

:::answer
```java MyParse.java run
public class MyParse {
    public static void main(String[] args) {
        // khud try wala program
        String s = "100";
        int n = Integer.parseInt(s);
        System.out.println(n + 50);
    }
}
```

```output
150
```

Text number bana, `100 + 50` ka jawab `150` print hua.
:::

:::fix
Task: Wrapper `Integer` comparison bug theek karo taaki `200` aur `200` compare hone par `true` print ho.
Hint: `a == b` ki jagah `a.equals(b)` use karo.
Why: `Integer` cache sirf `-128` se `127` tak hoti hai; `200` par `==` references compare karke `false` deta hai.
Expected: true
Code:
public class FixWrapperEq {
  public static void main(String[] args) {
    Integer a = 200;
    Integer b = 200;
    System.out.println(a == b);
  }
}
:::

## Interview Q&A

:::qa
Wrapper class kya hoti hai?
---
Wrapper class simple value ko object banati hai. `int` ka wrapper `Integer` hai, `double` ka `Double`.
:::

:::qa
Autoboxing aur unboxing kya hai?
---
`int` ko `Integer` banana autoboxing hai, aur `Integer` ko `int` banana unboxing. Dono Java khud kar deta hai.
:::

:::qa
`Integer` ki value `==` se kyu nahi milate?
---
`Integer` ek object hai, isliye value `equals()` se milao. Text ko number banana ho to `Integer.parseInt("42")` use karo.
:::

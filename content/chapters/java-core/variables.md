---
title: Variables aur Types
slug: variables
section: java-core
description: Variable ek named memory slot hai jiska declared type decide karta hai ki usmein kaun si value store hogi.
tags: [variables, types, int, string]
template: concept
interview:
  prompt: "An int counter overflows, a byte assignment fails, and a String variable is confused with the object. In 90 seconds: types, ranges and primitive vs reference."
  junior: "Variable is named memory slot with type. Int is big enough for counters. String variable holds text directly like int holds number, and assignment copies the text."
  senior: "Declared type fixes size and range: int tops at 2,147,483,647, so a counter past that wraps negative; use long for ids and money paise. Primitives hold the value in the slot, references hold an address to a heap object, so assigning a String copies the reference, not the text. Guard narrowing: byte b = 200 fails without cast, and double money accumulates rounding, so choose types by range and exactness."
---

## Why it matters

Program ko values yaad rakhni padti hain: naam, age, marks. Har value ko ek naam de do, phir us naam se value use karo aur badal bhi sakte ho. Yahi variable hai. Yeh chapter sirf paanch type sikhata hai jo roz use hote hain.

### Pehle ye 3 baatein

- Program `public class Naam { ... }` ke andar `main` se start hota hai; `main` wali line abhi aise hi likho, code uske `{ }` ke beech rakho.
- `System.out.println(...)` brackets ke andar wali cheez screen par print karta hai, nayi line par.
- Har statement (ek kaam wali line) ke end me semicolon `;` lagta hai.

## Definition

Variable ek naam hai jisme ek value store hoti hai. Variable banate time pehle type likhte hain, phir naam, phir `=` ke baad value. Type batata hai ki value kis tarah ki hogi: poora number, decimal number, sahi ya galat, ek akshar, ya text. Ek baar type fix ho gaya to us variable me sirf usi type ki value ja sakti hai. Value baad me badli ja sakti hai, type nahi.

## How it works

Paanch type yaad karo. Bas yahi abhi chahiye:

| Type | Kya store karta hai | Example |
| --- | --- | --- |
| `int` | Poora number, bina decimal | `int age = 17;` |
| `double` | Decimal wala number | `double marks = 87.5;` |
| `boolean` | Sirf `true` ya `false` | `boolean passed = true;` |
| `char` | Ek akshar, single quotes me | `char grade = 'A';` |
| `String` | Text, double quotes me | `String name = "Rahul";` |

Variable banane ki line ke chaar hisse hain. `int age = 17;` me `int` type hai. `age` naam hai. `=` ka matlab hai value daal do. `17` woh value hai. End me `;` hai.

Dhyan do: `String` me `S` capital hai. Baaki chaar type chhote aksharon me hain. `char` ki value single quotes me hoti hai, jaise `'A'`. `String` ki value double quotes me hoti hai, jaise `"Rahul"`. `boolean` me sirf do value ho sakti hain: `true` ya `false`. Quotes nahi lagte.

Value badalna easy hai. Naam likho, `=` likho, nayi value likho. Type dobara mat likho.

```java
age = 18;
```

Is line ke baad `age` me `17` nahi, `18` hai. Purani value gayab ho gayi.

:::check
Q: `long views = 3_000_000_000L;` mein aakhir mein `L` lagana kyun zaroori hai?
- [ ] `long` variable ka naam `L` se khatam hota hai
- [x] Bina `L` ke Java number ko `int` maanta hai, jo 2.14 billion se upar overflow ho jata hai
- [ ] `L` lagane se code fast chalta hai
Why: Integer literals default mein `int` hote hain, isliye `int` range se bada number likhne ke liye `L` suffix zaroori hai.
:::

## Example

Ab poora program. Paancho type ek saath, phir ek value badal kar print ki hai.

```java Variables.java run
public class Variables {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        String name = "Rahul";
        int age = 17;
        double marks = 87.5;
        boolean passed = true;
        char grade = 'A';

        System.out.println(name);
        System.out.println(age);
        System.out.println(marks);
        System.out.println(passed);
        System.out.println(grade);

        age = 18;
        System.out.println(age);
    }
}
```

```output
Rahul
17
87.5
true
A
18
```

Har line ka matlab:

- `String name = "Rahul";` — `name` naam ka variable bana, usme text `Rahul` daala.
- `int age = 17;` — `age` me poora number `17` daala.
- `double marks = 87.5;` — `marks` me decimal number `87.5` daala.
- `boolean passed = true;` — `passed` me `true` daala.
- `char grade = 'A';` — `grade` me ek akshar `A` daala.
- `System.out.println(name);` — yahan quotes nahi hain, isliye `name` ke andar wali value `Rahul` print hui. Quotes hote to word `name` print hota.
- Baaki chaar `println` lines bhi apne variable ki value print karti hain, usi order me.
- `age = 18;` — `age` ki value `17` se badal kar `18` ho gayi. Type dobara nahi likha.
- `System.out.println(age);` — ab `18` print hua, kyunki value badal chuki hai.

Ek baat pakki kar lo: print karte time variable ka naam bina quotes ke likhte hain. Quotes laga diye to Java use text samjhega aur naam hi print kar dega.

:::check
Q: `int x = 5; x = x + 3; System.out.println(x);` kya print karega?
- [ ] `5`
- [x] `8`
- [ ] Compile error
Why: `x` mein pehle `5` tha, phir `x + 3` (`8`) wapas `x` mein store ho gaya.
:::

## Common mistakes

- Galat type ki value daalna, jaise `int age = "17";`. Quotes wala `17` text hai, number nahi. Sahi hai `int age = 17;`.
- Value badalte time type dobara likhna, jaise dobara `int age = 18;`. Isse error aata hai. Sahi hai sirf `age = 18;`.
- `char` me double quotes ya `String` me single quotes lagana. `char grade = 'A';` aur `String name = "Rahul";` sahi hai.

## Summary

- Variable ek naam hai jisme ek value store hoti hai.
- Variable banate time type, naam, `=` aur value likhte hain.
- `int`, `double`, `boolean`, `char` aur `String` paanch basic type hain.
- Value `age = 18;` se badalti hai, type dobara nahi likhte.
- Print karte time variable ka naam bina quotes ke likhte hain.

## Practice

1. Khud try karo: `String city` me apna sheher aur `int pin` me apna PIN code store karo. Dono print karo. Phir `pin` ki value badal kar dobara print karo.

:::answer
```java MyCity.java run
public class MyCity {
    public static void main(String[] args) {
        // khud try wala program
        String city = "Patna";
        int pin = 800001;
        System.out.println(city);
        System.out.println(pin);
        pin = 800002;
        System.out.println(pin);
    }
}
```

```output
Patna
800001
800002
```

Output teen lines me aayega: `Patna`, phir `800001`, phir `800002`.
:::

:::fix
Task: Type mismatch theek karo taaki `age` variable sahi se `17` print kare.
Hint: `int` variable mein double quotes ke bina number (`17`) store hota hai.
Why: `"17"` ek `String` hai, jise `int` variable mein seedha assign nahi kar sakte.
Expected: 17
Code:
public class FixType {
  public static void main(String[] args) {
    int age = "17";
    System.out.println(age);
  }
}
:::

## Interview Q&A

:::qa
Variable kya hota hai?
---
Ek naam jisme ek value store hoti hai. Type batata hai ki value kis tarah ki hogi.
:::

:::qa
`int` aur `double` me kya farak hai?
---
`int` poora number rakhta hai, jaise `17`. `double` decimal number rakhta hai, jaise `87.5`.
:::

:::qa
`char` aur `String` me kya farak hai?
---
`char` ek akshar rakhta hai single quotes me, jaise `'A'`. `String` text rakhta hai double quotes me, jaise `"Rahul"`.
:::

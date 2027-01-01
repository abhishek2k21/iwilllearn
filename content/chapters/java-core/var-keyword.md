---
title: var
slug: var-keyword
section: java-core
description: var keyword compile time par initializer se local variable ka static type infer karta hai aur Java ko strongly typed rakhta hai.
tags: [var, local, inference]
template: concept
interview:
  prompt: "A reviewer says var makes Java dynamically typed like Python, and var x = null fails. In 90 seconds: what does var actually do and where do you avoid it?"
  junior: "var infers type from value, so Java becomes flexible. Use var everywhere to reduce typing, including fields and method parameters. var x = null should work as Object."
  senior: "var is compile-time inference for local variables only: var list = new ArrayList<String>() is statically ArrayList<String> in bytecode, still strongly typed, and reassignment to another type fails. It needs an initializer, so var x = null cannot infer. Trade-off is readability: use it when the type is obvious from the right side, avoid it when var result = service.process() hides an important type; never for fields, parameters or returns."
---

## Why it matters

Lamba type baar-baar likhne se code bhari ho jata hai. `var` likhne se compiler right side ki value dekh kar type khud tay kar deta hai. Type phir bhi pakka rehta hai, badalta nahi.

### Pehle ye 3 baatein

- Variable value rakhne ka naam hai, jaise `int marks = 86;`.
- Type batata hai ki value kis tarah ki hai, jaise `int` number ke liye aur `String` text ke liye.
- Compiler woh program hai jo Java code ko chalane se pehle check karta hai. Galti ho to wohi rok deta hai.

## Definition

`var` local variable ke liye hai. Local variable matlab method ke andar bana variable. `var` likhne par compiler right side ki value dekh kar type tay karta hai. Yeh kaam compile time par hota hai, program chalte time nahi. Isliye Java ab bhi strongly typed hai. Strongly typed matlab har variable ka type pakka hai aur galat type ki value nahi ja sakti.

## How it works

`var name = "Meera";` me right side text hai, isliye `name` ka type `String` ban gaya. `var marks = 86;` me `marks` ka type `int` ban gaya. Baad me `marks = 90;` chalega, kyunki `90` bhi `int` hai. Lekin `marks = "hello";` compile error dega.

`var` ke liye right side par value dena zaroori hai. Bina value ke compiler type nahi jaan sakta. Isliye `var x;` aur `var x = null;` dono galat hain. `null` ka koi type nahi hota.

`var` sirf local variable par chalta hai. Class ke field, method ke parameter aur return type par `var` nahi chalega. Wahan type saaf likhna padta hai.

`var` tab use karo jab right side dekh kar type saaf dikhe, jaise `var list = new ArrayList<String>();`. Jab right side se type saaf na dikhe, jaise `var result = service.process();`, to type likhna behtar hai. Padne wale ko turant pata chalna chahiye ki value kis type ki hai.

:::check
Q: `var x = 10;` likhne par `x` ka type runtime par badla ja sakta hai kya (jaise `x = "hello";`)?
- [ ] Haan, `var` JavaScript ki tarah dynamic type hai
- [x] Nahi, `var` compile-time type inference hai; `x` `int` ban chuka hai aur `x = "hello"` compile error dega
- [ ] Sirf loop ke bahar badal sakte hain
Why: Java statically typed hi rehta hai; compiler initializer (`10`) se `x` ka type `int` fix kar deta hai.
:::

|  | `var` | Type likhna |
| --- | --- | --- |
| Type kaun tay karta hai | Compiler, right side dekh kar | Hum khud likhte hain |
| Kahan chalega | Sirf local variable, value ke saath | Field, parameter, return aur local, har jagah |
| Example | `var marks = 86;` | `int marks = 86;` |
| Type badal sakta hai | Nahi, type pakka rehta hai | Nahi, type pakka rehta hai |

## Example

Ab poora program dekho. Teeno variable `var` se bane hain, lekin teeno ke type alag aur pakke hain.

```java VarDemo.java run
import java.util.ArrayList;

public class VarDemo {
    public static void main(String[] args) {
        // var ka type right side ki value se tay hota hai
        var name = "Meera";
        var marks = 86;
        var subjects = new ArrayList<String>();
        subjects.add("Java");
        subjects.add("SQL");
        marks = 90;
        System.out.println(name);
        System.out.println(marks);
        System.out.println(subjects);
    }
}
```

```output
Meera
90
[Java, SQL]
```

Har line ka matlab:

- `import java.util.ArrayList;` — `ArrayList` class mangayi. `ArrayList` values ki list hai jo badh sakti hai.
- `var name = "Meera";` — right side text hai, isliye `name` ka type `String` bana.
- `var marks = 86;` — right side number hai, isliye `marks` ka type `int` bana.
- `var subjects = new ArrayList<String>();` — `subjects` ka type `ArrayList<String>` bana. Isme sirf `String` jayega.
- `subjects.add("Java");` aur `subjects.add("SQL");` — list me do subject jude.
- `marks = 90;` — nayi value bhi `int` hai, isliye chal gaya.
- `System.out.println(name);` — `Meera` print hua.
- `System.out.println(marks);` — `90` print hua, kyunki value badal chuki hai.
- `System.out.println(subjects);` — list print hui: `[Java, SQL]`.

:::check
Q: `var` keyword kahan use kiya ja sakta hai?
- [ ] Class ke instance fields aur method parameters mein
- [x] Initializer ke saath local variables (aur `for`/`try` variables) mein
- [ ] Return type ki jagah
Why: `var` sirf local variables ke liye allowed hai jahan turant initializer value maujood ho.
:::

## Common mistakes

- `var` ko dynamic type samajhna. Type compile time par pakka ho jata hai. Baad me dusre type ki value nahi ja sakti.
- `var x = null;` likhna. `null` se type nahi banta, compile error aayega.
- Field ya parameter par `var` likhna. `var` sirf local variable ke liye hai.
- Har jagah `var` lagana. Jahan type saaf na dikhe, wahan type likho.

## Summary

- `var` compiler ko right side dekh kar type tay karne deta hai.
- Type compile time par pakka ho jata hai. Java strongly typed hi rehta hai.
- Right side par value dena zaroori hai. `var x = null;` galat hai.
- `var` sirf local variable par chalta hai, field aur parameter par nahi.
- Type saaf dikhe tab `var`, warna type likho.

## Practice

1. Khud try karo: `var` se ek city ka naam aur ek pin code rakho. Dono print karo.

:::answer
```java MyVar.java run
public class MyVar {
    public static void main(String[] args) {
        // khud try: var se city aur pin ka type tay hua
        var city = "Patna";
        var pin = 800001;
        System.out.println(city);
        System.out.println(pin);
    }
}
```

```output
Patna
800001
```

`city` ka type `String` aur `pin` ka type `int` compiler ne khud tay kiya.
:::

:::fix
Task: Class field par illegal `var` declaration ko theek karo taaki code compile ho aur `Meera` print ho.
Hint: `var` sirf local variables par allowed hai; `static var name = "Meera";` ko `static String name = "Meera";` mein badlo.
Why: `var` local variable type inference ke liye hai aur class fields par compile error deta hai kyunki field types explicit class contract ka hissa hote hain.
Expected: Meera
Code:
public class FixVarScope {
  static var name = "Meera";

  public static void main(String[] args) {
    System.out.println(name);
  }
}
:::

## Interview Q&A

:::qa
`var` kya karta hai?
---
Compiler right side ki value dekh kar local variable ka type tay karta hai. Yeh compile time par hota hai.
:::

:::qa
Kya `var` se Java dynamic type ho jata hai?
---
Nahi. Type pakka rehta hai. `var marks = 86;` ke baad `marks = "hello";` compile error dega.
:::

:::qa
`var` kahan nahi chalega?
---
Field, parameter aur return type par nahi chalega. Bina value ke bhi nahi chalega, jaise `var x = null;`.
:::

---
title: Method references
slug: method-references
section: java-core
description: Method reference (::) ek aise lambda ka shorthand hai jo sirf ek maujood method ko call karta hai.
tags: [method-reference, lambda]
template: concept
interview:
  prompt: "A team replaces every lambda with ::, including ones with a null check, and is surprised that String::length compiles where a Consumer is expected. In 90 seconds: name the four forms and when a lambda is still clearer."
  junior: "Method reference is always shorter so always better than lambda. Four forms are static, instance, constructor and array. String::length returning int for Consumer should not compile, it is a Java bug."
  senior: "A method reference forwards to an existing method in four forms: static Integer::parseInt, bound instance System.out::println, unbound instance String::length where the first argument is the receiver, and constructor Student::new. Extra logic like a null check or + 1 cannot be expressed, so a lambda is clearer there. String::length compiles as a Consumer because value-returning references are void-compatible and the result is discarded: legal, but a readability trap. Trade-off: :: reads best when the method name says the intent; otherwise the lambda shows parameter flow."
---

## Why it matters

Lambda aksar sirf ek bane hue method ko bulata hai, jaise `s -> s.toUpperCase()`. Itna lamba likhne ki zaroorat nahi. Method reference me sirf method ka naam de dete hain: `String::toUpperCase`. Kaam wahi, likhna chhota.

### Pehle ye 3 baatein

- Lambda chhota method hai, jaise `s -> s.length()`.
- `Predicate`, `Function`, `Consumer`, `Supplier` ek-kaam wale interface hain. Unke method hain `test`, `apply`, `accept`, `get`.
- Static method class ke naam se bulta hai, jaise `Integer.parseInt("42")`.

## Definition

Method reference ek bane hue method ko lambda ki jagah dene ka chhota tareeka hai. Isme `::` lagta hai. Method abhi chalta nahi. Woh baad me chalta hai, jab `apply` ya `accept` jaisa method bulaya jata hai.

## How it works

Method reference ke chaar roop hain:

| Roop | Example | Matlab |
| --- | --- | --- |
| Static method | `Integer::parseInt` | Class ka static method |
| Bandha object | `System.out::println` | Ek pakke object ka method |
| Khula object | `String::length` | Pehla input hi object hai |
| Constructor | `StringBuilder::new` | Naya object banao |

Khule object wala roop sabse zyada confuse karta hai. `String::length` me koi object pehle se nahi hai. Jo `String` input me aayegi, usi par `length()` chalega. Matlab `s -> s.length()` aur `String::length` ek hi kaam hai.

Method reference tabhi chalega jab method ka input aur output lambda se mile. Agar beech me extra kaam hai, jaise null check ya `+ 1`, to lambda hi saaf rahega. Wahan `::` nahi chalega.

:::check
Q: `Function<String, Integer> len = String::length;` ke baad `len.apply("Java")` kya dega?
- [ ] Compile error
- [x] `4`
- [ ] `0`
Why: Input `"Java"` hi woh object hai jis par `length()` chalta hai. Length 4 hai.
:::

## Example

Ab poora program dekho. Teen roop ek saath use hue hain.

```java MethodRefDemo.java run
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Supplier;

public class MethodRefDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Function<String, String> upper = String::toUpperCase;
        Function<String, Integer> len = String::length;
        Consumer<String> show = System.out::println;
        Supplier<StringBuilder> make = StringBuilder::new;
        System.out.println(upper.apply("java"));
        System.out.println(len.apply("Java"));
        show.accept("Hi");
        System.out.println(make.get().length());
    }
}
```

```output
JAVA
4
Hi
0
```

Har line ka matlab:

- Teen `import` line `Consumer`, `Function` aur `Supplier` mangati hain.
- `Function<String, String> upper = String::toUpperCase;` — `s -> s.toUpperCase()` ka chhota roop. Method abhi nahi chala.
- `Function<String, Integer> len = String::length;` — `s -> s.length()` ka chhota roop.
- `Consumer<String> show = System.out::println;` — `System.out` pakka object hai. Uska `println` method diya.
- `Supplier<StringBuilder> make = StringBuilder::new;` — naya `StringBuilder` banane wala kaam diya.
- `System.out.println(upper.apply("java"));` — `"java"` par `toUpperCase()` chala, `JAVA` print hua.
- `System.out.println(len.apply("Java"));` — `"Java"` ki length 4 hai, `4` print hua.
- `show.accept("Hi");` — `Hi` print hua.
- `System.out.println(make.get().length());` — `get()` ne khali `StringBuilder` banaya. Khali ki length 0 hai, isliye `0` print hua.

:::check
Q: `s -> s == null ? "" : s.trim()` ko method reference me badal sakte hain?
- [ ] Haan, `String::trim`
- [x] Nahi, isme extra null check hai
- [ ] Haan, `String::new`
Why: Method reference sirf ek method bulata hai. Null check extra kaam hai, isliye lambda hi rahega.
:::

## Common mistakes

- `String::toUpperCase()` likhna. `::` ke baad `()` nahi lagta. Sirf naam likho: `String::toUpperCase`.
- Har lambda ko `::` me badalna. Extra kaam ho to lambda saaf padhta hai.
- Samajhna ki method turant chal gaya. Nahi chalta. Woh `apply` ya `accept` par chalta hai.

## Summary

- Method reference bane hue method ko lambda ki jagah deta hai.
- Isme `::` lagta hai aur `()` nahi lagta.
- Chaar roop hain: static, bandha object, khula object, constructor.
- `String::length` me input hi object hai.
- Extra kaam ho to lambda use karo.

## Practice

1. Khud try karo: `Function<String, Integer> toNumber = Integer::parseInt;` banao. `toNumber.apply("42") + 8` print karo.

:::answer
```java MyMethodRef.java run
import java.util.function.Function;

public class MyMethodRef {
    public static void main(String[] args) {
        // khud try wala program
        Function<String, Integer> toNumber = Integer::parseInt;
        System.out.println(toNumber.apply("42") + 8);
    }
}
```

```output
50
```

`Integer::parseInt` ne `"42"` ko number 42 banaya. 42 + 8 = 50 print hua.
:::

:::fix
Task: Method call syntax ko sahi method reference mein badlo taaki `"meera"` uppercase hokar `MEERA` print ho.
Hint: Method reference mein dot aur parentheses nahi lagte; `String.toUpperCase()` ki jagah `String::toUpperCase` likho.
Why: `String.toUpperCase()` turant method call karne ki koshish karta hai aur compile fail hota hai, jabki `String::toUpperCase` `Function<String, String>` reference deta hai.
Expected: MEERA
Code:
import java.util.function.Function;

public class FixMethodRef {
  public static void main(String[] args) {
    Function<String, String> shout = String.toUpperCase();
    System.out.println(shout.apply("meera"));
  }
}
:::

## Interview Q&A

:::qa
Method reference kya hai?
---
Bane hue method ko lambda ki jagah dene ka chhota tareeka hai. `s -> s.length()` ki jagah `String::length` likhte hain.
:::

:::qa
Method reference ke chaar roop kaun se hain?
---
Static method jaise `Integer::parseInt`, bandha object jaise `System.out::println`, khula object jaise `String::length`, aur constructor jaise `StringBuilder::new`.
:::

:::qa
Lambda kab method reference se saaf hai?
---
Jab beech me extra kaam ho, jaise null check ya `+ 1`. Method reference sirf ek method bula sakta hai.
:::

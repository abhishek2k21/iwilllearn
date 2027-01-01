---
title: Methods
slug: methods
section: java-core
description: Method parameters aur optional return value ke saath ek named reusable block hai, aur Java strictly pass-by-value hai.
tags: [methods, overloading, pass-by-value]
template: concept
interview:
  prompt: "A swap method does not swap the caller's variables, mutating a StringBuilder inside a method is visible outside but reassigning it is not, and overloading by return type fails. In 90 seconds: explain pass-by-value precisely."
  junior: "Java is pass by reference for objects and pass by value for primitives. Swap fails because integers are primitive. Overloading by return type should work because compiler knows which variable we assign to."
  senior: "Java is strictly pass-by-value: a primitive value is copied, and for objects the reference value is copied, so the parameter points at the same heap object. Appending to a StringBuilder parameter is therefore visible to the caller, but reassigning it to a new StringBuilder changes only the local copy, and swapping two ints changes nothing outside. A signature is name plus parameter types, not return type, so int f() and String f() clash; overloads resolve at compile time from argument types. Returning a result object is the honest way to hand back several changed values."
---

## Why it matters

Ek hi kaam baar-baar likhna padta hai: do number jodna, naam print karna. Method us kaam ko ek naam de deta hai. Phir naam likh kar kaam chal jata hai, code dobara nahi likhna padta.

### Pehle ye 3 baatein

- Program `main` se start hota hai. Code `main` ke `{ }` ke beech chalta hai.
- Variable ek naam hai jisme value store hoti hai, jaise `int age = 17;`.
- `System.out.println(...)` brackets ke andar wali cheez print karta hai.

## Definition

Method code ka ek naam wala hissa hai. Method banate time batate hain: jawab kis type ka hoga, method ka naam kya hai, aur andar kya-kya value jayegi. Andar jaane wali value ko parameter kehte hain. `return` jawab wapas bhejta hai. Agar jawab nahi hai to type ki jagah `void` likhte hain. `void` ka matlab hai: kuch wapas nahi aayega.

## How it works

Method ki pehli line ko dhyan se dekho: `static int add(int a, int b)`. Iske hisse hain:

- `static` — abhi ke liye har method ke aage yeh likho. Iska matlab baad wale chapter me aayega.
- `int` — jawab ka type. Yeh method ek `int` wapas dega.
- `add` — method ka naam.
- `(int a, int b)` — do parameter. Method chalate time do `int` value deni hongi.

Method chalana matlab naam likhna aur brackets me value dena, jaise `add(10, 20)`. Pehli value `a` me jati hai, dusri `b` me. Phir `return a + b;` jawab `30` wapas bhejta hai. Jawab ko variable me save kar sakte ho ya seedha print kar sakte ho.

Method `main` ke bahar banta hai, lekin usi class ke andar. Class matlab `public class MethodsDemo { ... }` wala bada hissa. Method ko dusre method ke andar nahi banate.

:::check
Q: Agar ek method koi value wapas nahi bhejta aur sirf print karta hai, toh uska return type kya hoga?
- [ ] `int`
- [x] `void`
- [ ] `null`
Why: `void` ka matlab hai ki method caller ko koi value return nahi karega.
:::

|  | `void` wala method | Type wala method |
| --- | --- | --- |
| Jawab wapas aata hai | Nahi | Haan |
| `return` likhte hain | Nahi, ya bina value ke | Haan, value ke saath |
| Example | `void printName()` | `int add(int a, int b)` |

## Example

Ab poora program dekho. Ek method jawab deta hai, dusra sirf print karta hai.

```java MethodsDemo.java run
public class MethodsDemo {
    // chhota program, output neeche hai
    static int add(int a, int b) {
        return a + b;
    }

    static void greet(String name) {
        System.out.println("Hello " + name);
    }

    public static void main(String[] args) {
        int sum = add(10, 20);
        System.out.println(sum);
        System.out.println(add(5, 7));
        greet("Rahul");
    }
}
```

```output
30
12
Hello Rahul
```

Har line ka matlab:

- `static int add(int a, int b) {` — `add` naam ka method bana. Yeh do `int` lega aur ek `int` jawab dega.
- `return a + b;` — dono number jod kar jawab wapas bheja.
- `static void greet(String name) {` — `greet` method bana. `void` hai, isliye koi jawab wapas nahi aayega. Yeh ek `String` lega.
- `System.out.println("Hello " + name);` — naam ke saath `Hello` print hua.
- `int sum = add(10, 20);` — `add` chala, `a` me `10` aur `b` me `20` gaya. Jawab `30` aaya aur `sum` me save hua.
- `System.out.println(sum);` — `30` print hua.
- `System.out.println(add(5, 7));` — `add` phir chala. Jawab `12` seedha print hua, bina variable ke.
- `greet("Rahul");` — `greet` chala aur `Hello Rahul` print hua.

:::check
Q: `static void bump(int x) { x = x + 10; }` ko `int a = 5; bump(a);` ke saath chalane par `a` kya print karega?
- [ ] `15`
- [x] `5`
- [ ] `10`
Why: Java pass-by-value hai, isliye `bump` ko `a` ki copy milti hai aur `a` unchanged rehta hai.
:::

## Common mistakes

- Method ko `main` ke andar banana. Method hamesha `main` ke bahar, lekin class ke andar banta hai.
- `void` method ka jawab variable me save karna, jaise `int x = greet("Rahul");`. `void` matlab jawab hai hi nahi.
- Method chalate time galat value dena, jaise `add(10)` ya `add("10", 20)`. Jitne parameter hain, utni hi value, usi type ki deni hongi.

## Summary

- Method code ka naam wala hissa hai, jo baar-baar chal sakta hai.
- Pehli line me jawab ka type, naam aur parameter likhte hain.
- `return` jawab wapas bhejta hai. Jawab na ho to `void` likhte hain.
- Method naam aur brackets wali value se chalta hai, jaise `add(10, 20)`.
- Method `main` ke bahar, class ke andar banta hai.

## Practice

1. Khud try karo: `static int square(int n)` method banao jo `n * n` return kare. `main` me `square(6)` print karo.

:::answer
```java MySquare.java run
public class MySquare {
    // khud try wala program
    static int square(int n) {
        return n * n;
    }

    public static void main(String[] args) {
        System.out.println(square(6));
    }
}
```

```output
36
```

`6 * 6` ka jawab `36` hai, isliye `36` print hua.
:::

:::fix
Task: `add` method mein missing `return` theek karo taaki `12` print ho.
Hint: Non-void method `static int add(...)` ko `return total;` karna zaroori hai.
Why: Jab return type `int` ho, tab bina `return` statement ke method compile nahi hota.
Expected: 12
Code:
public class FixReturn {
  static int add(int a, int b) {
    int total = a + b;
  }

  public static void main(String[] args) {
    System.out.println(add(5, 7));
  }
}
:::

## Interview Q&A

:::qa
Method kya hota hai?
---
Method code ka naam wala hissa hai. Naam likh kar use baar-baar chalaya ja sakta hai.
:::

:::qa
Parameter kya hota hai?
---
Parameter woh value hai jo method ke andar jaati hai. Method banate time uska type aur naam likhte hain.
:::

:::qa
`void` ka matlab kya hai?
---
`void` ka matlab hai method koi jawab wapas nahi bhejega. Jawab bhejna ho to type likho aur `return` use karo.
:::

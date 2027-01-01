---
title: Lambdas
slug: lambdas
section: java-core
description: Lambda ek concise anonymous function hai jo single-abstract-method interface ko implement karta hai.
tags: [lambda, effectively-final]
template: concept
interview:
  prompt: "A sort comparator is written as a lambda, capturing and reassigning a local counter fails to compile, and this inside a lambda is not what a teammate expects. In 90 seconds: explain target typing, effectively final, and this."
  junior: "Lambda is short method, it can be used anywhere method is expected. Counter reassign should work because lambda captures variable itself. This inside lambda refers to lambda object like anonymous class."
  senior: "A lambda has no type of its own; it takes the target type from context and works only where that type has exactly one abstract method, annotation or not. Captured locals must be effectively final because the lambda captures a copy of the value, so reassigning counter later would stale the copy; AtomicInteger is the fix when mutation is real. this inside a lambda is the enclosing instance, unlike an anonymous class with its own this. Trade-off: lambdas keep small behaviour inline, like (a, b) -> Integer.compare(a.marks, b.marks), but long ones hurt debugging and should be named methods."
---

## Why it matters

Sort ka niyam ek chhoti si line ka hai. Uske liye poori class likhna lamba padta hai. Lambda wahi chhota kaam ek line me likh deta hai, bina naam wali class banaye.

### Pehle ye 3 baatein

- Interface me method ke naam hote hain. Class `implements` karke woh method likhti hai.
- `Comparator` bahar ka sort niyam hai. Usme ek method `compare` hai.
- Anonymous class bina naam wali class hai, ek baar ke kaam ke liye.

## Definition

Lambda ek chhota bina naam wala method hai. Woh ek aise interface ka kaam karta hai jisme sirf ek abstract method ho. Abstract method matlab sirf naam, body nahi. Aise interface ko functional interface kehte hain. Lambda ka apna type nahi hota; jahan use hota hai, wahi se uska type tay hota hai.

## How it works

Lambda likhne ka tareeka hai: `(a, b) -> a + b`. Teer `->` ke left me parameter hain, right me kaam hai. Ek parameter ho toh bracket hata sakte ho: `x -> x + 5`. Kaam ek line se zyada ho toh `{ }` lagao aur `return` likho.

Lambda wahi chalega jahan functional interface chahiye. `Comparator` me ek abstract method `compare` hai, isliye sort me lambda chalta hai: `marks.sort((a, b) -> Integer.compare(b, a))` bade se chhota order deta hai.

Do khaas baatein:

- Bahar ka local variable lambda ke andar use kar sakte ho, par use badal nahi sakte. Woh `final` ya effectively final hona chahiye. Effectively final matlab value ek baar set hui aur kabhi badli nahi, chahe `final` na likha ho. Wajah: lambda variable ki copy pakadta hai. Baad me variable badal jaye toh copy purani reh jayegi, isliye Java rok deta hai. Ginti badalni hi ho toh loop use karo, ya `AtomicInteger` jaisi cheez.
- Lambda ke andar `this` bahar wali class ka object hai. Anonymous class me `this` usi anonymous object ka hota hai. Yeh farak interview me poochha jata hai.

Lambda chhota rakho. Lamba lambda padhna aur galti dhundhna mushkil karta hai. Lamba kaam ho toh naam wala method banao.

### Comparison: lambda vs anonymous class vs named method

| Baat | Lambda | Anonymous class | Named method |
| --- | --- | --- | --- |
| Kitna code | Sabse chhota, ek line bhi chalti hai | Lamba, poora class likhna padta hai | Method alag se likhna padta hai |
| Kab chalega | Sirf functional interface ke liye | Kisi bhi interface ya class ke liye | Kahin bhi, naam se call karke |
| `this` ka matlab | Bahar wali class ka object | Anonymous object khud | Us class ka object jisme method hai |
| Dobara use | Mushkil, naam nahi hai | Mushkil, naam nahi hai | Aasan, naam se baar-baar call karo |
| Kab chunein | Chhota kaam, ek hi jagah | Ek se zyada method badalna ho | Lamba kaam ya kai jagah use ho |

:::check
Q: Lambda expression `(a, b) -> a + b` ko Java kis tarah ke interface ke saath use karne deta hai?
- [ ] Koi bhi normal class
- [x] Functional interface (jismein sirf 1 abstract method ho)
- [ ] Jis interface mein 2 abstract methods hon
Why: Lambda ek hi method ka inline implementation hota hai, isliye target interface mein exactly ek abstract method hona chahiye.
:::

## Example

Ab poora program dekho. Ek hi interface par do lambda chale, aur ek lambda ne bahar ki value pakdi.

```java LambdaDemo.java run
import java.util.function.IntUnaryOperator;

interface Calculator {
    int apply(int a, int b);
}

public class LambdaDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Calculator add = (a, b) -> a + b;
        Calculator multiply = (a, b) -> a * b;
        System.out.println(add.apply(3, 4));
        System.out.println(multiply.apply(3, 4));
        int bonus = 5;
        IntUnaryOperator addBonus = x -> x + bonus;
        System.out.println(addBonus.applyAsInt(10));
    }
}
```

```output
7
12
15
```

Har line ka matlab:

- `import java.util.function.IntUnaryOperator;` — taiyaar functional interface mangaya. Isme ek method `applyAsInt` hai.
- `interface Calculator { int apply(int a, int b); }` — interface me sirf ek abstract method hai, isliye yeh functional interface hai. Lambda ispar chalega.
- `Calculator add = (a, b) -> a + b;` — lambda bana. `a` aur `b` parameter hain, `a + b` kaam hai. Type `Calculator` se tay hua.
- `Calculator multiply = (a, b) -> a * b;` — dusra lambda, kaam guna ka hai. Interface ek, kaam alag-alag.
- `System.out.println(add.apply(3, 4));` — `3 + 4 = 7` print hua.
- `System.out.println(multiply.apply(3, 4));` — `3 * 4 = 12` print hua.
- `int bonus = 5;` — bahar ka local variable, value `5`. Yeh kabhi badla nahi, isliye effectively final hai.
- `IntUnaryOperator addBonus = x -> x + bonus;` — lambda bahar ke `bonus` ko pakadta hai. Ek parameter hai, isliye bracket nahi lage.
- `System.out.println(addBonus.applyAsInt(10));` — `10 + 5 = 15` print hua.

:::check
Q: Lambda ke andar bahar ka local variable `int count = 0;` use karne par `count++` kyun compile nahi hota?
- [ ] Lambdas `int` support nahi karte
- [x] Lambda ke andar use hone wale local variables `final` ya effectively `final` hone chahiye
- [ ] `++` operator lambda mein banned hai
Why: Local variables stack par hote hain, isliye lambda unki effectively-final value capture karta hai, reassign karne nahi deta.
:::

## Common mistakes

- Lambda ke andar bahar ka variable badalna, jaise `total += f`. Compile error aayega. Ginti ke liye loop use karo.
- Lambda ko aisi jagah likhna jahan functional interface nahi hai. Lambda ka apna type nahi hota, use jagah se type milta hai.
- Lambda ko bahut lamba banana. Padhna aur galti dhundhna mushkil ho jata hai. Naam wala method banao.
- Lambda ke andar `this` ko anonymous class jaisa samajhna. Lambda me `this` bahar wali class ka object hai.

## Summary

- Lambda chhota bina naam wala method hai: `(a, b) -> a + b`.
- Woh sirf functional interface par chalta hai, jisme ek abstract method ho.
- Lambda ka type use ki jagah se tay hota hai.
- Bahar ka variable pakad sakte ho, par woh effectively final hona chahiye.
- Lambda ke andar `this` bahar wali class ka object hai.

## Practice

1. Khud try karo: `Greeter` interface banao jisme ek method `String greet(String name)` ho. Lambda se `Hello ` ke saath naam jodo. `Asha` dekar print karo.

:::answer
```java MyLambda.java run
interface Greeter {
    String greet(String name);
}

public class MyLambda {
    public static void main(String[] args) {
        // khud try wala program
        Greeter greeter = name -> "Hello " + name;
        System.out.println(greeter.greet("Asha"));
    }
}
```

```output
Hello Asha
```

Ek parameter hai, isliye bracket nahi lage. Lambda ne `Hello ` ke saath `Asha` joda aur `Hello Asha` print hua.
:::

:::fix
Task: Lambda ke andar local variable `total` mutate karne se aane wala compile error theek karo taaki `90` print ho.
Hint: Lambda captured local variable ko badal nahi sakta; `forEach` lambda ki jagah `for (int f : fees) { total += f; }` loop use karo.
Why: Lambda mein capture hone wale local variables effectively final hone chahiye, isliye `total += f` compile error deta hai jabki normal for-each loop safely sum karta hai.
Expected: 90
Code:
import java.util.List;

public class FixLambdaCapture {
  public static void main(String[] args) {
    List<Integer> fees = List.of(20, 30, 40);
    int total = 0;
    fees.forEach(f -> total += f);
    System.out.println(total);
  }
}
:::

## Interview Q&A

:::qa
Lambda kahan chal sakta hai?
---
Sirf wahan jahan functional interface chahiye, matlab interface me ek hi abstract method ho. Lambda ka apna type nahi hota; use ki jagah se type tay hota hai.
:::

:::qa
Lambda ke andar bahar ka variable kyun nahi badal sakte?
---
Lambda variable ki copy pakadta hai. Variable baad me badle toh copy purani reh jayegi. Isliye pakda gaya variable effectively final hona chahiye.
:::

:::qa
Lambda aur anonymous class me `this` ka farak kya hai?
---
Lambda me `this` bahar wali class ka object hai. Anonymous class me `this` usi anonymous object ka hota hai.
:::

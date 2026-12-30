---
title: Functional interfaces
slug: functional-interfaces
section: java-core
description: Predicate, Function, Consumer, aur Supplier java.util.function mein Java ke standard single-abstract-method interfaces hain.
tags: [predicate, function, consumer, supplier]
template: concept
interview:
  prompt: "You need to filter orders, transform each to a label, print them, and lazily supply a default. In 90 seconds: match Predicate, Function, Consumer and Supplier to the jobs, and say where autoboxing bites."
  junior: "All four are functional interfaces with one method, we can use any of them with lambda. Predicate transforms value, Function checks condition. Boxing is automatic so performance is not a problem in Java."
  senior: "Each shape is fixed by its single abstract method: Predicate.test returns boolean for filtering, Function.apply transforms a value, Consumer.accept returns void for printing, and Supplier.get takes nothing and returns a value, making defaults lazy. Predicates compose with and, or and negate; functions with andThen. In hot numeric loops I use IntPredicate or IntFunction, because Predicate of Integer boxes every int; over a million values that is a million allocations. Picking Consumer when a result is needed is a dead end, since accept returns void."
---

## Why it matters

Ek form jisme sirf ek khaana khaali ho: "yeh kaam karo." Jo bhi form bharega, woh ek kaam apne tareeke se likhega. Functional interface bhi waisa hi form hai: usmein sirf ek abstract method hota hai, aur lambda usi ek khaane ko bhar deta hai.

Java 8 se pehle, agar aapko ek chhota sa behaviour pass karna hota—jaise "check karo marks 40 se upar hain ya nahi" ya "user ka naam print karo"—to har baar ek naya interface (`Checker`, `Transformer`, `Printer`) banana padta tha. Bade codebase mein aise hi ek-method wale darjanon interfaces jama ho jaate the jo aapas mein compatible bhi nahi hote the.

Isliye har developer ko alag interface banane ke bajaye Java ne `java.util.function` mein chaar core shapes (saath mein `BiFunction`, `UnaryOperator`, aur primitive variants) de diye, aur Streams (ch43) tatha `Optional` (ch44) jaise APIs seedhe inhi par chalte hain.

## Definition

**Functional interface** woh interface hai jisme **exact ek abstract method** hoti hai. Uske andar kitne bhi `default` ya `static` helper methods ho sakte hain—aur `java.lang.Object` ke public methods (`equals`, `hashCode`, `toString`) se match karne wale abstract methods bhi single-abstract-method ginti mein nahi gine jaate—bas apna abstract method ek hi hona chahiye taaki lambda usse bind ho sake.

`java.util.function` ke chaar main interfaces yeh hain:
- `Predicate<T>` ek condition check karke `boolean` deta hai (`test(T t)`).
- `Function<T, R>` ek `T` lekar use `R` mein transform karta hai (`apply(T t)`).
- `Consumer<T>` ek `T` lekar side effect chalata hai, jaise print ya save karna, aur kuch return nahi karta (`accept(T t)`).
- `Supplier<T>` bina kisi input ke maange jaane par ek `T` produce karta hai (`get()`).

## How it works

### Whiteboard par chaaron shapes ko kaise pehchanein

Jab bhi aap lambda likho, bas ek sawal poocho: *andar kya ja raha hai, aur bahar kya aa raha hai?* Isi ek sawal se sahi interface turant pakad mein aa jata hai.

- Kuch andar nahi, value bahar (`() -> "guest"`) matlab `Supplier<T>`.
- Value andar, kuch bahar nahi (`text -> System.out.println(text)`) matlab `Consumer<T>`.
- Value andar, `boolean` bahar (`marks -> marks >= 40`) matlab `Predicate<T>`.
- Value andar, nayi transformed value bahar (`text -> text.length()`) matlab `Function<T, R>`.

Kyunki har interface mein sirf ek abstract method hai, compiler bina confusion ke samajh jata hai ki lambda kis method ko implement kar raha hai. Agar `Predicate` mein `and(...)`, `or(...)`, ya `negate()` jaise `default` methods bhi hon, to unki body pehle se likhi hoti hai—isliye `test(T t)` akeli abstract method bani rehti hai aur lambda aaram se bind ho jata hai:

```java
Predicate<Integer> pass = marks -> marks >= 40;
boolean ok = pass.and(m -> m < 100).test(86); // true
```

### Chaaron core interfaces ki tulna

| | Predicate | Function | Consumer | Supplier |
| --- | --- | --- | --- | --- |
| Signature | `boolean test(T)` | `R apply(T)` | `void accept(T)` | `T get()` |
| Syntax | `m -> m >= 40` | `s -> s.length()` | `s -> log(s)` | `() -> "guest"` |
| Kab use karo | Filtering / validation | Mapping / conversion | Logging / saving | Lazy defaults / factories |
| Common pitfall | `test` ke bajaye `apply` call | `void` return karna | Return value expect karna | Fallback pehle hi compute karna |

Custom `@FunctionalInterface` (jaise koi domain-specific `DiscountRule`) sirf tabhi banao jab domain ka method name call site ko sach mein zyada readable banaye. Baaki har jagah built-in `java.util.function` interfaces ko use karo taaki tumhara code Streams (ch43) aur `Optional` (ch44) ke saath seedha fit ho jaye.

### `Function` compose karna aur primitive variants se autoboxing bachana

`Function<T, R>` mein do `default` composition methods hote hain:
- **`f.andThen(g)`** pehle `f` chalata hai, phir uska result `g` ko deta hai (`g(f(x))`).
- **`f.compose(g)`** pehle `g` chalata hai, phir uska result `f` ko deta hai (`f(g(x))`).

Chaar core shapes ke alawa `java.util.function` mein do-argument aur same-type variants (`BiFunction<T, U, R>`, `UnaryOperator<T>`) aur **primitive specializations** jaise `IntPredicate`, `IntFunction<R>`, aur `ToIntFunction<T>` bhi milte hain. Primitive variants seedha `int`, `long`, ya `double` lete/dete hain taaki tight loops mein `Integer` boxing ka overhead na ho.

:::check
Q: `Predicate<String>` aur `Function<String, Integer>` mein kya farq hai?
- [ ] Dono `void` return karte hain
- [x] `Predicate` `boolean` return karta hai (test), jabki `Function` ek type se doosre type mein transform karta hai
- [ ] `Predicate` bina argument ke chalta hai
Why: `Predicate<T>` `test(T)` se `boolean` deta hai aur `Function<T, R>` `apply(T)` se `R` return karta hai.
:::

## Example

Pehle chaaron core functional interfaces ko ek hi program mein saath use karein.

```java PredUse.java run
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.function.Supplier;

public class PredUse {
    public static void main(String[] args) {
        // four shapes, four library interfaces
        Predicate<Integer> pass = marks -> marks >= 40;
        Function<String, Integer> len = text -> text.length();
        Consumer<String> say = text -> System.out.println(text);
        Supplier<String> guest = () -> "guest";
        System.out.println(pass.test(86));
        System.out.println(pass.test(30));
        System.out.println(len.apply("Meera"));
        say.accept(guest.get());
    }
}
```

**Expected output**

```output
true
false
5
guest
```

Agla, `default` method `and` use karke do `Predicate`s ko compose karein.

```java PassAnd.java run
import java.util.function.Predicate;

public class PassAnd {
    public static void main(String[] args) {
        // and is default; test is still the one abstract method
        Predicate<Integer> pass = marks -> marks >= 40;
        Predicate<Integer> room = marks -> marks < 100;
        System.out.println(pass.and(room).test(86));
        System.out.println(pass.and(room).test(30));
    }
}
```

**Expected output**

```output
true
false
```

Aakhiri example mein `andThen` aur `compose` se do `Function`s ko jodein, aur bina boxing ke `IntPredicate` tatha `IntFunction` chalayein.

```java FuncCompose.java run
import java.util.function.Function;
import java.util.function.IntFunction;
import java.util.function.IntPredicate;

public class FuncCompose {
    public static void main(String[] args) {
        // andThen runs left-to-right; compose runs right-to-left
        Function<Integer, Integer> addTwo = x -> x + 2;
        Function<Integer, Integer> timesThree = x -> x * 3;
        System.out.println(addTwo.andThen(timesThree).apply(4));
        System.out.println(addTwo.compose(timesThree).apply(4));

        // primitive variants avoid Integer boxing
        IntPredicate isEven = n -> n % 2 == 0;
        IntFunction<String> label = n -> "num=" + n;
        System.out.println(isEven.test(4));
        System.out.println(label.apply(4));
    }
}
```

**Expected output**

```output
18
14
true
num=4
```

### Khud try karo

`pass.test(40)` `marks -> marks >= 40` chalata hai. Yeh kaun sa boolean return karega?

:::answer
`true`. `40 >= 40` `true` hota hai, aur `Predicate` `test(...)` invoke karta hai.
:::

:::check
Q: `@FunctionalInterface` annotation lagane ka kya fayda hai?
- [ ] Runtime speed double ho jati hai
- [x] Agar galti se doosra abstract method add ho jaye, toh compiler turant error de deta hai
- [ ] Bina uske lambda chal hi nahi sakta
Why: `@FunctionalInterface` compiler guard hai jo single-abstract-method contract ko tootne se rokta hai.
:::

## Common mistakes

- `Predicate` par `apply` ya `Function` par `test` call kar dena—yaad rakho `Predicate` `test`, `Function` `apply`, `Consumer` `accept`, aur `Supplier` `get` use karta hai.
- `Supplier` ke lambda mein parameter de dena; `get()` zero arguments leta hai, isliye lambda `()` se hi shuru hona chahiye.
- Jab transformed result wapas chahiye ho tab galti se `Consumer` le lena; `accept` `void` return karta hai, isliye result ke liye `Function` use karo.
- Jis interface par lambdas chal rahe hain usmein doosri abstract method jod dena; `@FunctionalInterface` annotation lagane se compiler is galti ko turant pakad leta hai.

## Summary

- Functional interface mein exact ek abstract method hoti hai (`default` aur `static` methods isse break nahi karte).
- `Predicate<T>.test(T)` filtering aur validation ke liye `boolean` return karta hai.
- `Function<T, R>.apply(T)` input `T` ko output `R` mein convert karta hai.
- `Consumer<T>.accept(T)` side effect chalata hai aur `void` return karta hai.
- `Supplier<T>.get()` bina arguments liye maange jaane par lazily value produce karta hai; `Function`s ko `andThen`/`compose` se jodein aur autoboxing bachane ke liye primitive variants (`IntPredicate`, `IntFunction`) use karein.

## Practice

1. `Predicate<Integer> pass = marks -> marks >= 40;` ke saath `pass.test(86)` aur `pass.test(30)` kya print karenge?

:::answer
`true` aur `false`.
:::

2. `Function<String, Integer> len = text -> text.length();` ke saath `len.apply("Meera")` kya return karega?

:::answer
`5`.
:::

:::fix
Task: `Predicate<Integer>` par galat functional method call ko theek karo taaki `true` print ho.
Hint: `apply()` `Function` interface ka method hai; `Predicate` ke liye `isPass.test(86)` call karo.
Why: `Predicate<T>` ka single abstract method `boolean test(T t)` hota hai, `apply()` nahi, isliye `isPass.apply(86)` compile nahi hota.
Expected: true
Code:
import java.util.function.Predicate;

public class FixPredicateCall {
  public static void main(String[] args) {
    Predicate<Integer> isPass = marks -> marks >= 40;
    System.out.println(isPass.apply(86));
  }
}
:::

## Interview Q&A

:::qa
Interface ko functional interface kya banata hai?
---
Usmein exact ek abstract method honi chahiye. Kitne bhi `default` ya `static` methods, aur `java.lang.Object` (`equals`, `hashCode`, `toString`) se match karne wale abstract methods allowed hain (jaise `Predicate.and`), aur `@FunctionalInterface` annotation compiler ko yeh rule enforce karne ke liye kehta hai.
:::

:::qa
Function ke bajaye Predicate kab chunein?
---
Jab aapko sirf `boolean` decision chahiye ho (`test`) tab `Predicate<T>` use karein, aur jab aap input ko kisi doosri value mein transform kar rahe hon (`apply`) tab `Function<T, R>` use karein.
:::

:::qa
Fallback values ke liye Supplier kyun zaroori hai?
---
`Supplier<T>` computation ko tab tak rokta hai jab tak `get()` call na ho. `Optional.orElseGet(supplier)` jaise APIs primary value maujood hone par mehnge fallback objects banane se bachte hain.
:::

:::qa
java.util.function mein chaar abstract method names kaun se hain?
---
Chaar core abstract methods hain: `Predicate.test(T)` (`boolean` deta hai), `Function.apply(T)` (`R` deta hai), `Consumer.accept(T)` (`void` deta hai), aur `Supplier.get()` (`T` deta hai).
:::

### Interview me ye bolo:

- "Char core functional interfaces yaad rakho: `Predicate` (`T -> boolean`), `Function` (`T -> R`), `Consumer` (`T -> void`), aur `Supplier` (`() -> T`)."
- "Interface mein `default`, `static`, aur `java.lang.Object` (`equals`, `hashCode`, `toString`) se match karne wale methods kitne bhi hon, bas apna abstract method sirf ek hona chahiye."
- "Loops ya heavy streams mein autoboxing bachane ke liye `IntPredicate` aur `ToIntFunction` jaise primitive variants use hote hain."

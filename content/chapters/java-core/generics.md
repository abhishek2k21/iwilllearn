---
title: Generics
slug: generics
section: java-core
description: Generics <T> aur bounds (<T extends Comparable<T>>) ke saath compile-time type safety dete hain, jabki compile-time type erasure <T> hata deta hai (Signature metadata bytecode mein bachta hai).
tags: [generics, erasure, bounds]
template: concept
interview:
  prompt: "A method taking List of Number rejects a List of Integer, a raw list lets a wrong type in and crashes later with ClassCastException, and new T does not compile. In 90 seconds: explain all three."
  junior: "Generics give type safety, so List of Integer should be accepted where Number is expected because Integer extends Number. Raw list is old style but works, and new T fails because compiler does not know which constructor to call."
  senior: "Generics are invariant, so List of Integer is not a List of Number, otherwise code could add a Double through the Number view and corrupt the list. I use wildcards with PECS: extends when the method only reads Numbers out, super when it only writes Integers in. A raw list switches off compile-time checks, so the wrong type enters silently and explodes as ClassCastException far from the mistake, raw types never pass review. Erasure explains new T: after checking, type arguments are removed and one Box class serves every T at runtime, so the JVM cannot construct a T it no longer knows."
---

## Why it matters

List me galti se number ki jagah naam ghus jaye, toh program baad me kahin aur girta hai. Galti pakadni mushkil hoti hai. Generics galti ko compile time par hi rok deta hai. Compile time matlab code chalne se pehle, jab Java code check karta hai.

### Pehle ye 3 baatein

- `List<String>` ka matlab hai: is list me sirf `String` jayega.
- `<>` ko diamond kehte hain. Type dobara likhna nahi padta, Java samajh jata hai.
- Class me field aur method hote hain. Constructor object banate waqt chalta hai.

## Definition

Generics matlab class ya method me type ko ek naam de dena, jaise `<T>`. `T` ek khali jagah hai. Use karte waqt asli type bharte hain, jaise `Box<String>` ya `Box<Integer>`. Phir Java check karta hai ki galat type andar na jaye.

## How it works

`class Box<T>` likhne se ek hi class har type ke liye kaam karti hai. `Box<String>` me `set` sirf `String` lega aur `get` `String` dega. Cast matlab zabardasti type badalna, jaise `(String)`. Generics ke saath cast ki zaroorat nahi padti.

Teen baatein interview me poochhi jati hain:

- Raw type mat use karo. Raw matlab bina `<...>` ke, jaise sirf `List`. Raw list me kuch bhi ghus jata hai aur baad me `ClassCastException` aata hai. `List<String>` likho, galti compile time par pakdi jayegi.
- `List<Integer>` ko `List<Number>` me nahi dal sakte, chahe `Integer` `Number` ka child hai. Ise invariance kehte hain. Agar dalne dete, toh `List<Number>` se `Double` ghusakar `List<Integer>` kharab ho jati. Sirf padhna ho toh `List<? extends Number>` likhte hain. `?` ka matlab hai: koi ek type, jo `Number` ya uska child ho. Sirf likhna ho toh `List<? super Integer>` chalta hai. Yaad rakhne ka chhota niyam hai PECS: padhne ke liye `extends`, likhne ke liye `super`.
- Type par limit laga sakte ho, jaise `<T extends Comparable<T>>`. Iska matlab: `T` wahi type hoga jo khud ko compare kar sakta hai. Tab `T` par `compareTo` call kar sakte ho.

Andar ki baat: compile ke baad Java `<T>` hata deta hai. Ise type erasure kehte hain. Runtime par ek hi `Box` class rehti hai, chahe `Box<String>` ho ya `Box<Integer>`. Isi liye `new T()` nahi likh sakte. Java ko runtime par pata hi nahi `T` asal me kya hai.

### Comparison: raw, exact aur wildcard

| Form | Padhna (read) | Likhna (write) | Kab use karein |
| --- | --- | --- | --- |
| `List` (raw) | `Object` milta hai, cast chahiye | Kuch bhi dal sakta hai | Kabhi nahi; type safety khatm ho jati hai |
| `List<String>` | `String` milta hai, cast nahi | Sirf `String` dal sakta hai | Aam choice, jab type pakka ho |
| `List<? extends Number>` | `Number` milta hai | `null` ke alawa kuch nahi dal sakta | Sirf padhna ho (producer) |
| `List<? super Integer>` | `Object` milta hai | `Integer` dal sakta hai | Sirf likhna ho (consumer) |

:::check
Q: `List<String> list = new ArrayList<>();` mein `list.add(42);` likhne par error kab aata hai?
- [ ] Runtime par `ClassCastException`
- [x] Compile time par hi error aa jata hai
- [ ] Koi error nahi aata
Why: Generics compile time par type safety check karte hain, isliye galat type add karne par code compile hi nahi hota.
:::

## Example

Ab poora program dekho. Ek hi `Box` class `String` ke liye bhi chali aur `Integer` ke liye bhi.

```java GenericsDemo.java run
import java.util.ArrayList;
import java.util.List;

class Box<T> {
    private T value;

    void set(T value) {
        this.value = value;
    }

    T get() {
        return value;
    }
}

public class GenericsDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Box<String> city = new Box<>();
        city.set("Delhi");
        System.out.println(city.get());
        Box<Integer> marks = new Box<>();
        marks.set(90);
        System.out.println(marks.get());
        List<String> names = new ArrayList<>();
        names.add("Asha");
        names.add("Ravi");
        System.out.println(names);
    }
}
```

```output
Delhi
90
[Asha, Ravi]
```

Har line ka matlab:

- `import java.util.ArrayList;` — `ArrayList` class mangayi.
- `import java.util.List;` — `List` mangaya.
- `class Box<T> {` — `Box` class bani. `T` type ki khali jagah hai.
- `private T value;` — box ke andar ek value rahegi, type `T` jo baad me bhara jayega.
- `void set(T value) { this.value = value; }` — value box me rakhta hai. Sirf `T` type ki value aayegi.
- `T get() { return value; }` — box ki value deta hai. Cast ki zaroorat nahi, type pehle se pakka hai.
- `Box<String> city = new Box<>();` — yahan `T` ki jagah `String` bhara. Ab yeh box sirf `String` lega.
- `city.set("Delhi");` — box me `Delhi` gaya. Yahan `city.set(90)` likhte toh compile error aata.
- `System.out.println(city.get());` — `Delhi` print hua.
- `Box<Integer> marks = new Box<>();` — dusra box bana, yahan `T` ki jagah `Integer` bhara.
- `marks.set(90);` — box me `90` gaya.
- `System.out.println(marks.get());` — `90` print hua.
- `List<String> names = new ArrayList<>();` — sirf `String` wali list bani.
- `names.add("Asha");` — `Asha` list me gaya.
- `names.add("Ravi");` — `Ravi` list me gaya.
- `System.out.println(names);` — `[Asha, Ravi]` print hua.

:::check
Q: `List<Integer>` ko `List<Number>` variable mein assign kyun nahi kar sakte?
- [ ] `Integer` `Number` ko extend nahi karta
- [x] Java generics invariant hote hain; read-only upper bound ke liye `List<? extends Number>` use karte hain
- [ ] `List` ek class hai, interface nahi
Why: Agar assign karne diya jata toh `List<Number>` mein `Double` add karke `List<Integer>` ko corrupt kiya ja sakta tha.
:::

## Common mistakes

- Raw type use karna, jaise sirf `List`. Galat type ghus jata hai aur program baad me `ClassCastException` se girta hai.
- `List<Integer>` ko `List<Number>` samajhna. Generics me aisa nahi chalta. Padhne ke liye `List<? extends Number>` likho.
- `new T()` likhne ki koshish. Runtime par `T` ka asli type pata nahi hota, isliye compile error aata hai.
- `Box<int>` likhna. Generics me primitive type nahi chalta. `Box<Integer>` likho.

## Summary

- `<T>` type ki khali jagah hai. Use karte waqt asli type bharte hain.
- Galat type compile time par ruk jata hai. Cast ki zaroorat nahi padti.
- Raw type kabhi mat use karo.
- `List<Integer>` `List<Number>` nahi hai. Padhne ke liye `? extends`, likhne ke liye `? super`.
- Compile ke baad `<T>` hat jata hai. Ise type erasure kehte hain.

## Practice

1. Khud try karo: upar wali `Box<T>` class use karo. `Box<Double>` me `99.5` rakho aur print karo. `Box<Boolean>` me `true` rakho aur print karo.

:::answer
```java MyBox.java run
class Box<T> {
    private T value;

    void set(T value) {
        this.value = value;
    }

    T get() {
        return value;
    }
}

public class MyBox {
    public static void main(String[] args) {
        // khud try wala program
        Box<Double> price = new Box<>();
        price.set(99.5);
        System.out.println(price.get());
        Box<Boolean> passed = new Box<>();
        passed.set(true);
        System.out.println(passed.get());
    }
}
```

```output
99.5
true
```

Ek hi `Box` class `Double` ke liye bhi chali aur `Boolean` ke liye bhi. Har box me sirf usi type ki value gayi.
:::

:::fix
Task: Raw `List` ko `List<String>` banakar galat `Integer` entry ko `"86"` mein badlo taaki `ClassCastException` na aaye aur `Meera-86` print ho.
Hint: `List<String> names = new ArrayList<>();` use karo aur `names.add(86)` ko `names.add("86")` karo.
Why: Raw `List` bina compile error ke `Integer` `86` accept kar leti hai jo `String` cast par `ClassCastException` fekta hai, jabki `List<String>` type mismatch compile time par pakad leti hai.
Expected: Meera-86
Code:
import java.util.ArrayList;
import java.util.List;

public class FixRawList {
  public static void main(String[] args) {
    List names = new ArrayList();
    names.add("Meera");
    names.add(86);
    String second = (String) names.get(1);
    System.out.println(names.get(0) + "-" + second);
  }
}
:::

## Interview Q&A

:::qa
Generics ka sabse bada fayda kya hai?
---
Galat type compile time par ruk jata hai. Program chalne ke baad `ClassCastException` se girne ki jagah, galti pehle hi pakdi jati hai. Cast bhi nahi likhna padta.
:::

:::qa
`List<Integer>` ko `List<Number>` me kyun nahi dal sakte?
---
Agar dalne dete, toh `List<Number>` ke raste `Double` ghus jata aur `List<Integer>` kharab ho jati. Isliye generics invariant hai. Sirf padhna ho toh `List<? extends Number>` use karo.
:::

:::qa
`new T()` kyun nahi likh sakte?
---
Compile ke baad `<T>` hat jata hai, jise type erasure kehte hain. Runtime par Java ko pata nahi `T` asal me kaun si class hai, isliye uska object nahi bana sakta.
:::

---
title: JVM memory aur GC
slug: jvm-memory
section: java-core
description: Local variables stack par, objects heap par rehte hain (jab tak JIT escape analysis optimize na kare), final assignment lock karta hai, finally exit par chalta hai (JVM halt ke alawa), aur finalize deprecated hai.
tags: [stack, heap, final, gc]
template: concept
interview:
  prompt: "Production throws OutOfMemoryError after two days, a static list keeps growing, and a teammate suggests System.gc calls and doubling the heap. In 90 seconds: where is the memory going, and what do you do?"
  junior: "Objects are stored in heap and local variables in stack, garbage collector removes unused objects. If memory is full we increase heap size with Xmx and call System.gc to free memory, and finalize method can clean resources before object removal."
  senior: "Local references live in stack frames, but the objects live on the heap, and the collector only reclaims what is unreachable from GC roots like active stack frames and static fields. A growing static list is a root, so its contents stay live forever; that is a leak, not a sizing problem, and doubling a 512 MB heap only delays the crash while lengthening GC pauses. I take a heap dump, find the retaining path, and bound the structure with a size cap or TTL. System.gc is only a hint that can cause stop-the-world pauses, and finalize is deprecated, so resources close via try-with-resources."
---

## Why it matters

Program chalte samay memory do jagah banti hai: stack aur heap. Kaun si cheez kahan rehti hai, yeh samajh lo to kai galti saaf ho jati hain. Jaise method ke andar badli value bahar kyu nahi dikhti.

### Pehle ye 3 baatein

- Variable value ko naam deta hai, jaise `int score = 40;`.
- `new` se object banta hai, jaise `new String("Meera")`.
- Method value return kar sakta hai. Return ki value variable me rakhni padti hai.

## Definition

Stack har method call ki apni jagah hai. Method ke local variable wahan rehte hain. Heap woh badi jagah hai jahan saare object rehte hain. Variable me object nahi, object ka pata rehta hai. Us pate ko reference kehte hain.

## How it works

Method bulta hai to stack par uska frame banta hai. Frame matlab us method ke local variable ki jagah. Method khatam, frame khatam. Local variable bhi khatam.

Object heap par rehta hai. Jab koi variable us object ko nahi dikhata, object bekaar ho jata hai. Garbage collector, yani GC, aise bekaar object hata deta hai. GC kab chalega, yeh Java tay karta hai, hum nahi.

Jo cheez GC ko object tak pahunchati hai, use GC root kehte hain. Jaise chalte method ke local variable aur `static` variable. `static` list me cheezein jodte raho aur kabhi na hatao, to woh kabhi bekaar nahi hongi. Memory bharti jayegi. Ise memory leak kehte hain. Aakhir me `OutOfMemoryError` aata hai.

Heap bada karne se leak theek nahi hota. Sirf girna der se hota hai. Sahi ilaaj hai: list ki had rakho, purani cheez hatao.

Teen milte-julte shabd, teeno alag:

| Shabd | Matlab |
| --- | --- |
| `final` | Value ek baar rakhi, phir nahi badlegi |
| `finally` | `try` ke baad hamesha chalne wala block |
| `finalize` | Purana method, ab use nahi karna. Deprecated hai |

`System.gc()` sirf salah hai, hukm nahi. Java chahe to na mane. Program me use mat likho.

Ek chhoti baat: kabhi-kabhi JIT compiler chhote object ko heap par rakhta hi nahi, agar woh method ke bahar ja hi nahi sakta. Ise escape analysis kehte hain. Samajhne ke liye niyam wahi hai: object heap par.

:::check
Q: `int score = 40; addBonus(score); System.out.println(score);` — `addBonus` andar `score + 10` return karta hai, par return rakha nahi gaya. Kya print hoga?
- [ ] `50`
- [x] `40`
- [ ] Compile error
Why: Method ko value ki copy milti hai. Andar ka badlaav bahar nahi dikhta. Return ki value rakhni padti hai: `score = addBonus(score);`
:::

## Example

Ab poora program dekho. Return ki value sahi se rakhi hai.

```java MemoryDemo.java run
public class MemoryDemo {
    static int addBonus(int score) {
        score = score + 10;
        return score;
    }

    public static void main(String[] args) {
        // chhota program, output neeche hai
        int score = 40;
        String name = new String("Meera");
        final int MAX = 100;
        score = addBonus(score);
        System.out.println(score);
        System.out.println(name);
        System.out.println(name.length());
        System.out.println(MAX);
    }
}
```

```output
50
Meera
5
100
```

Har line ka matlab:

- `static int addBonus(int score)` — method number leta hai, number deta hai.
- `score = score + 10;` — yeh `score` method ke frame ki copy hai. Bahar wala `score` alag hai.
- `return score;` — nayi value bahar bheji.
- `int score = 40;` — `main` ke frame me `score` bana, value 40.
- `String name = new String("Meera");` — object heap par bana. `name` me uska pata, yani reference, raha.
- `final int MAX = 100;` — `MAX` ab badal nahi sakta.
- `score = addBonus(score);` — copy gayi, 50 wapas aaya, `score` me rakha. Yahi line zaroori hai.
- `System.out.println(score);` — `50` print hua.
- `System.out.println(name);` — `Meera` print hua.
- `System.out.println(name.length());` — length 5 hai, `5` print hua.
- `System.out.println(MAX);` — `100` print hua.

:::check
Q: `static` list me cheezein jodte rahe aur kabhi na hataye to kya hoga?
- [ ] GC khud hata dega
- [x] Memory bharti jayegi, leak hoga
- [ ] Kuch nahi hoga
Why: `static` variable GC root hai. List ki cheezein hamesha pahunch me rehti hain, isliye GC unhe bekaar nahi manta.
:::

## Common mistakes

- Return ki value na rakhna. Method ke andar ka badlaav bahar nahi dikhta.
- `final`, `finally` aur `finalize` ko ek samajhna. Teeno alag hain.
- Memory bharne par sirf heap bada karna. Leak hai to pehle leak band karo.
- `System.gc()` likhna. Woh sirf salah hai, kaam pakka nahi.

## Summary

- Local variable stack par, object heap par rehta hai.
- Variable me object ka pata, yani reference, rehta hai.
- Method ko value ki copy milti hai. Return rakho.
- Bekaar object GC hata deta hai.
- `static` list bina had ke leak ban jati hai.

## Practice

1. Khud try karo: `int price = 200;` rakho. Ek method `discount` banao jo 50 kam karke return kare. Return ki value rakh kar print karo.

:::answer
```java MyMemory.java run
public class MyMemory {
    static int discount(int price) {
        return price - 50;
    }

    public static void main(String[] args) {
        // khud try wala program
        int price = 200;
        price = discount(price);
        System.out.println(price);
    }
}
```

```output
150
```

Method ko 200 ki copy mili. 150 return aaya aur `price` me rakha, isliye `150` print hua.
:::

:::fix
Task: Stack pass-by-value bug theek karo taaki `addBonus` ka updated result `main` mein save ho aur `50` print ho.
Hint: `addBonus(score);` sirf apni local stack copy badalta hai; returned value pakadne ke liye `score = addBonus(score);` likho.
Why: Primitive `int` value se pass hota hai, isliye helper method ke stack frame mein kiya gaya reassignment `main` ke local `score` ko tabhi badalta hai jab returned value wapas assign ho.
Expected: 50
Code:
public class FixStackCopy {
  static int addBonus(int score) {
    score = score + 10;
    return score;
  }

  public static void main(String[] args) {
    int score = 40;
    addBonus(score);
    System.out.println(score);
  }
}
:::

## Interview Q&A

:::qa
Stack aur heap me kya farak hai?
---
Stack par har method ke local variable rehte hain. Method khatam, woh jagah khatam. Heap par object rehte hain. Variable me object ka reference rehta hai.
:::

:::qa
Memory leak Java me kaise hota hai, GC hote hue bhi?
---
GC sirf bekaar object hatata hai. `static` list jaisi jagah se object pahunch me rahe to woh bekaar nahi hota. List badhti rehti hai aur memory bhar jati hai.
:::

:::qa
`final`, `finally` aur `finalize` me kya farak hai?
---
`final` value ko badalne se rokta hai. `finally` woh block hai jo `try` ke baad hamesha chalta hai. `finalize` purana method hai, deprecated hai, use nahi karna.
:::

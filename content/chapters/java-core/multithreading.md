---
title: Multithreading
slug: multithreading
section: java-core
description: start naye thread par kaam chalaata hai jabki run caller thread par rehta hai; synchronized compound updates bachata hai aur volatile visibility deta hai.
tags: [thread, runnable, synchronized, volatile]
template: concept
interview:
  prompt: "Two threads increment a shared counter 10,000 times using volatile int count, yet the final sum is ~14,200. In 90 seconds: why did volatile fail and how do you fix it?"
  junior: "volatile makes the variable thread-safe by reading from main memory, so maybe the threads still had timing issues and we should use synchronized."
  senior: "volatile guarantees visibility and happens-before ordering, NOT atomicity—count++ is a 3-step read-modify-write race. Use AtomicInteger (lock-free CAS) for single-variable counters, LongAdder under high contention (striped cells), or synchronized/ReentrantLock when updating multiple invariants together."
---

## Why it matters

Ek program me kai kaam ek saath chal sakte hain. Jaise ek taraf file download ho, dusri taraf screen chale. Har kaam ko thread kehte hain. Kaam tez hota hai, par saanjha data bigad sakta hai. Isiliye niyam chahiye.

### Pehle ye 3 baatein

- `main` method program ka pehla kaam hai. Woh bhi ek thread par chalta hai.
- Lambda chhota method hai, jaise `() -> System.out.println("hi")`.
- `static` variable poori class ka ek hi hota hai. Saare method use dekhte hain.

## Definition

Thread program ke andar chalne wala ek kaam hai. Ek program me kai thread ek saath chal sakte hain. Memory sabki saanjhi hoti hai. Matlab ek thread ka badlaav dusra thread dekh sakta hai.

## How it works

Thread banane ka tareeka: kaam lambda me do, `Thread` banao, `start()` bulao.

- `start()` naya thread shuru karta hai. Kaam us naye thread par chalta hai.
- `run()` seedha bulane se naya thread nahi banta. Kaam usi thread par chalta hai jisne bulaya. Yeh aam galti hai.
- `join()` intezaar karta hai. `worker.join()` matlab: worker khatam ho, tab aage badho.

Sabse badi dikkat saanjha data hai. `count++` ek kaam lagta hai, par andar teen step hain: value padho, ek jodo, wapas likho. Do thread ek saath karein to ek ka badlaav kho sakta hai. Ise race condition kehte hain.

`synchronized` iska ilaaj hai. `synchronized (LOCK) { ... }` ke andar ek samay me sirf ek thread jata hai. Dusra intezaar karta hai.

`volatile` dusri cheez hai. Woh sirf dikhai dena pakka karta hai: ek thread ne likha, dusra naya hi padhega. Par `count++` ke teen step woh ek nahi karta. Isiliye `volatile` akele counter ko sahi nahi rakhta.

Dono ka farak ek table me:

| Baat | `synchronized` | `volatile` |
| --- | --- | --- |
| Kaam | Ek samay me sirf ek thread andar | Nayi value sabko dikhai dena pakka |
| `count++` surakshit? | Haan, teen step bina roke hote hain | Nahi, badlaav kho sakta hai |
| Kab use karein | Saanjha data badalna ho | Sirf ek value padhni-likhni ho, jaise `ready` flag |

:::check
Q: `Thread t = new Thread(() -> System.out.println("hi")); t.run();` me `hi` kis thread par print hoga?
- [ ] Naye thread par
- [x] Usi thread par jisne `run()` bulaya
- [ ] Print hi nahi hoga
Why: Naya thread sirf `start()` se banta hai. `run()` seedha bulana aam method bulane jaisa hai.
:::

## Example

Ab poora program dekho. Do thread ek hi counter badhate hain. `synchronized` aur `join` se jawab har baar pakka hai.

```java ThreadDemo.java run
public class ThreadDemo {
    static int count = 0;
    static final Object LOCK = new Object();

    public static void main(String[] args) throws Exception {
        // chhota program, output neeche hai
        Runnable task = () -> {
            for (int i = 0; i < 1000; i++) {
                synchronized (LOCK) {
                    count++;
                }
            }
        };
        Thread t1 = new Thread(task);
        Thread t2 = new Thread(task);
        t1.start();
        t2.start();
        t1.join();
        t2.join();
        System.out.println(count);
        System.out.println("done");
    }
}
```

```output
2000
done
```

Har line ka matlab:

- `static int count = 0;` — saanjha counter. Dono thread isi ko badhayenge.
- `static final Object LOCK = new Object();` — taala. `synchronized` isi par lagega.
- `Runnable task = () -> { ... };` — kaam lambda me rakha. `Runnable` matlab: chalaya ja sakne wala kaam.
- `for (int i = 0; i < 1000; i++)` — kaam 1000 baar chalega.
- `synchronized (LOCK) { count++; }` — ek samay me ek hi thread counter badhayega. Koi badlaav nahi khoyega.
- `Thread t1 = new Thread(task);` aur `Thread t2 = new Thread(task);` — do thread bane, dono ka kaam ek hai.
- `t1.start(); t2.start();` — dono thread shuru hue. Kaun pehle chalega, yeh pakka nahi. Isiliye output me thread ka naam nahi hai.
- `t1.join(); t2.join();` — main thread intezaar karta hai. Dono khatam hon, tab aage.
- `System.out.println(count);` — 1000 + 1000 = 2000. Har baar `2000` print hoga.
- `System.out.println("done");` — dono thread ke baad print hota hai, isliye hamesha aakhir me hai.

:::check
Q: Upar wale program se `synchronized` hata dein to `count` kya hoga?
- [ ] Hamesha 2000
- [x] 2000 se kam ho sakta hai
- [ ] Hamesha 1000
Why: Bina taale ke do thread ek saath `count++` karenge. Kuch badlaav kho jayenge, isliye jawab 2000 se kam aa sakta hai.
:::

## Common mistakes

- `start()` ki jagah `run()` bulana. Naya thread nahi banta.
- `join()` na bulana aur turant result print karna. Kaam abhi chal raha hota hai, purani value print hoti hai.
- `volatile` ko counter ka ilaaj samajhna. Woh sirf dikhai pakka karta hai, `count++` ko ek step nahi karta.

## Summary

- Thread program ke andar chalne wala ek kaam hai.
- `start()` naya thread banata hai, `run()` nahi.
- `join()` thread ke khatam hone ka intezaar karta hai.
- `count++` teen step hai. Do thread me badlaav kho sakta hai.
- `synchronized` ek samay me ek thread ko andar jane deta hai.

## Practice

1. Khud try karo: ek thread banao jo `ready` naam ke `static volatile int` ko 1 kare. `start()` ke baad `join()` bulao, phir `ready` print karo.

:::answer
```java MyThread.java run
public class MyThread {
    static volatile int ready = 0;

    public static void main(String[] args) throws Exception {
        // khud try wala program
        Thread worker = new Thread(() -> ready = 1);
        worker.start();
        worker.join();
        System.out.println(ready);
    }
}
```

```output
1
```

`join()` ne worker ke khatam hone ka intezaar kiya. Isliye `ready` ki nayi value `1` print hui, har baar.
:::

:::fix
Task: `main` thread ko `worker` thread khatam hone ka intezaar karwao taaki `ready` ki updated value `1` print ho.
Hint: `worker.start();` aur `System.out.println(ready);` ke beech `worker.join();` add karo.
Why: Bina `join()` ke `main` thread turant aage badh kar `0` print kar deta hai jabki `worker` abhi chal raha hota hai; `worker.join()` `worker` ke poora hone tak wait karta hai.
Expected: 1
Code:
public class FixMissingJoin {
  static volatile int ready = 0;

  public static void main(String[] args) throws Exception {
    Thread worker = new Thread(() -> {
      try { Thread.sleep(60); } catch (InterruptedException ignored) {}
      ready = 1;
    });
    worker.start();
    System.out.println(ready);
  }
}
:::

## Interview Q&A

:::qa
`start()` aur `run()` me kya farak hai?
---
`start()` naya thread shuru karta hai aur kaam us par chalta hai. `run()` seedha bulane se kaam usi thread par chalta hai jisne bulaya.
:::

:::qa
`volatile` counter ko sahi kyu nahi rakhta?
---
`count++` teen step hai: padho, jodo, likho. `volatile` sirf naya value dikhai dena pakka karta hai. Teen step ek nahi hote, isliye badlaav kho sakta hai. `synchronized` ya `AtomicInteger` chahiye.
:::

:::qa
`join()` kya karta hai?
---
Bulane wala thread intezaar karta hai. Dusra thread khatam ho jaye, tab woh aage badhta hai. Isse result pakka milta hai.
:::

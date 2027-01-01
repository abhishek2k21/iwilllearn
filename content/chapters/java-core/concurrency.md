---
title: Concurrency basics
slug: concurrency
section: java-core
description: Tasks ke liye ExecutorService pools, deadlocks rokne ke liye fixed lock order, lock-free CAS counters ke liye AtomicInteger, thread-safe map ke liye ConcurrentHashMap, aur explicit locking ke liye ReentrantLock use karein.
tags: [executor, lock, atomic, concurrenthashmap]
template: concept
interview:
  prompt: "Four threads increment a shared counter and the total is short, a plain HashMap loses entries, two locks deadlock, and the program never exits. In 90 seconds: what do you reach for in each case?"
  junior: "Making counter volatile will fix increment because all threads see latest value. HashMap is fine if we synchronize sometimes. Deadlock happens due to slow threads, and program not exiting is because main thread is waiting."
  senior: "counter++ is read-modify-write, so threads overwrite each other; volatile gives visibility only, so I use AtomicInteger.incrementAndGet with compare-and-swap retry, and 4 threads times 250,000 must reach exactly 1,000,000. Concurrent writes go in ConcurrentHashMap via atomic putIfAbsent or compute, not check-then-act. Deadlock needs circular waiting, so all threads lock in one global order, A before B. Tasks run on a bounded ExecutorService, and shutdown plus awaitTermination stops non-daemon workers keeping the JVM alive. Trade-off: finer locking raises throughput but adds ordering rules."
---

## Why it matters

Har kaam ke liye naya thread banana mehenga hai. Aur saanjha data sambhalna bhi mushkil hai. Java me iske liye bane hue auzaar hain: thread pool, atomic counter, thread-safe map. Auzaar sahi chuno, galti kam hogi.

### Pehle ye 3 baatein

- Thread program ke andar chalne wala ek kaam hai. `start()` naya thread banata hai, `join()` intezaar karta hai.
- `count++` teen step hai: padho, jodo, likho. Do thread me badlaav kho sakta hai.
- `Map` me key se value milti hai, jaise naam se number.

## Definition

Concurrency matlab kai kaam ek saath aage badhna, aur saanjhe data ko bigadne se bachana. Is chapter me chaar auzaar hain: `ExecutorService`, `AtomicInteger`, `ConcurrentHashMap` aur lock ka order.

## How it works

| Auzaar | Kaam |
| --- | --- |
| `ExecutorService` | Thread pool. Kaam do, pool ke thread chalate hain |
| `Future` | Baad me milne wala result. `get()` intezaar karke result deta hai |
| `AtomicInteger` | Counter jo bina taale ke sahi badhta hai |
| `ConcurrentHashMap` | Map jisme kai thread ek saath surakshit kaam karein |
| `ReentrantLock` | Haath se lagaya taala, `lock()` aur `unlock()` |

`Executors.newFixedThreadPool(2)` do thread ka pool banata hai. `submit` kaam deta hai. Kaam zyada hon to woh line me intezaar karte hain, naya thread nahi banta.

Pool band karna zaroori hai. `shutdown()` kehta hai: naya kaam nahi, purana khatam karo. `awaitTermination` intezaar karta hai ki sab khatam ho. Band na karo to program khatam hi nahi hoga, kyunki pool ke thread zinda rehte hain.

`AtomicInteger.incrementAndGet()` ek hi step me badhata hai. Andar compare-and-swap chalta hai: purani value wahi hai to nayi likho, nahi to dobara koshish karo. Isiliye counter kabhi galat nahi hota.

`ConcurrentHashMap` me `putIfAbsent` aur `compute` ek step me hote hain. Pehle check, phir put — yeh do step wala tareeka do thread me galat ho sakta hai.

Deadlock matlab: do thread ek dusre ka intezaar karein, koi aage na badhe. Yeh tab hota hai jab ek thread pehle taala A le, dusra pehle taala B le. Ilaaj: sab thread hamesha ek hi order me taala lein, pehle A phir B.

:::check
Q: `Future<Integer> f = pool.submit(() -> 21 * 2);` ke baad result kaise milega?
- [ ] `System.out.println(f);`
- [x] `System.out.println(f.get());`
- [ ] `f` khud number hai
Why: `submit` result nahi, `Future` deta hai. `get()` kaam khatam hone ka intezaar karke asal number deta hai.
:::

## Example

Ab poora program dekho. Do thread ke pool par chaar kaam diye. Har kaam counter badhata hai.

```java ConcurrencyDemo.java run
import java.util.concurrent.AtomicInteger;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

public class ConcurrencyDemo {
    public static void main(String[] args) throws Exception {
        // chhota program, output neeche hai
        ExecutorService pool = Executors.newFixedThreadPool(2);
        AtomicInteger done = new AtomicInteger(0);
        for (int i = 0; i < 4; i++) {
            pool.submit(() -> done.incrementAndGet());
        }
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println(done.get());
        System.out.println(pool.isTerminated());
    }
}
```

```output
4
true
```

Har line ka matlab:

- Chaar `import` line pool aur counter wali class mangati hain.
- `ExecutorService pool = Executors.newFixedThreadPool(2);` — do thread ka pool bana.
- `AtomicInteger done = new AtomicInteger(0);` — counter 0 se shuru hua.
- `for (int i = 0; i < 4; i++)` — chaar kaam diye jayenge.
- `pool.submit(() -> done.incrementAndGet());` — har kaam counter ko ek badhata hai. Kaun sa kaam pehle chalega, pakka nahi. Par kul badhaav chaar hi hoga.
- `pool.shutdown();` — naya kaam band. Diye hue chaar kaam khatam honge.
- `pool.awaitTermination(5, TimeUnit.SECONDS);` — sab kaam khatam hone ka intezaar, zyada se zyada 5 second.
- `System.out.println(done.get());` — chaar kaam, har ek ne ek badhaya, isliye `4` print hua. Har baar yahi hoga.
- `System.out.println(pool.isTerminated());` — pool poori tarah band hai, isliye `true` print hua.

:::check
Q: Pool par `shutdown()` na bulayein to kya hoga?
- [ ] Kuch nahi
- [x] Program khatam nahi hoga
- [ ] Kaam tez chalega
Why: Pool ke thread zinda rehte hain. Woh program ko band nahi hone dete. `shutdown()` zaroori hai.
:::

## Common mistakes

- Pool band na karna. Program atka rahega.
- `Future` ko seedha print karna. Result `get()` se milta hai.
- Saanjhe counter par aam `int` aur `volatile` use karna. `AtomicInteger` use karo.
- Taale alag-alag order me lena. Deadlock hoga. Ek hi order rakho.

## Summary

- `ExecutorService` thread pool hai. Kaam do, thread pool chalata hai.
- `Future.get()` intezaar karke result deta hai.
- `AtomicInteger` bina taale ke sahi counter hai.
- `ConcurrentHashMap` kai thread ke liye surakshit map hai.
- Pool band karo, taale ek order me lo.

## Practice

1. Khud try karo: ek thread ka pool banao. `submit` se `() -> 21 * 2` do. `Future` se `get()` karke result print karo. Pool band karo.

:::answer
```java MyPool.java run
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class MyPool {
    public static void main(String[] args) throws Exception {
        // khud try wala program
        ExecutorService pool = Executors.newSingleThreadExecutor();
        Future<Integer> future = pool.submit(() -> 21 * 2);
        System.out.println(future.get());
        pool.shutdown();
    }
}
```

```output
42
```

Kaam pool ke thread par chala. `get()` ne intezaar karke result `42` diya.
:::

:::fix
Task: `Future<Integer>` object print karne ke bajay uske andar ka computed result unwrap karke `42` print karo.
Hint: `System.out.println(future)` `FutureTask` reference print karta hai; result paane ke liye `future.get()` print karo.
Why: `pool.submit(Callable)` ek `Future` wrapper lautaata hai; `future.get()` worker task ke poora hone tak wait karke actual `Integer` `42` deta hai.
Expected: 42
Code:
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class FixFutureResult {
  public static void main(String[] args) throws Exception {
    ExecutorService pool = Executors.newSingleThreadExecutor();
    Future<Integer> future = pool.submit(() -> 21 * 2);
    pool.shutdown();
    System.out.println(future);
  }
}
:::

## Interview Q&A

:::qa
Thread pool kyu use karte hain, har kaam par naya thread kyu nahi?
---
Thread banana mehenga hai. Pool bane hue thread ko dobara use karta hai. Kaam zyada hon to woh line me intezaar karte hain, system par bojh nahi padta.
:::

:::qa
`AtomicInteger` aam `int` se kaise alag hai?
---
`incrementAndGet()` ek step me badhata hai, compare-and-swap se. Aam `count++` teen step hai, do thread me badlaav kho sakta hai.
:::

:::qa
Deadlock kaise rokte hain?
---
Sab thread taale ek hi order me lein, jaise pehle A phir B. Order ek ho to gol intezaar banta hi nahi.
:::

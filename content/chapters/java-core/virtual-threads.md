---
title: "Virtual threads"
slug: virtual-threads
section: java-core
description: "Virtual threads lightweight JVM-managed threads (Java 21+) hain jo zyada-tar blocking I/O (jaise socket I/O aur Thread.sleep) par wait karte waqt carrier thread chhod dete hain."
tags: ["virtual-thread", "join", "atomic"]
code: java
template: concept
interview:
  prompt: "You migrated a blocking Spring service to Java 21 virtual threads, but throughput collapsed under load. In 90 seconds: why does pinning happen and when do virtual threads NOT help?"
  junior: "Virtual threads are lightweight so you can spawn millions of them, and they make both CPU and database tasks much faster."
  senior: "Virtual threads unmount on blocking I/O so ~8 carrier threads can serve 100K+ concurrent waits, but in Java 21 entering a synchronized block or native call pins the virtual thread to its carrier platform thread—starving throughput. Replace synchronized around I/O with ReentrantLock, use a bounded semaphore/pool for downstream limits, and keep CPU-bound loops on platform thread pools."
---

## Why it matters

Server par hazaaron request ek saath aati hain. Har request zyada samay database ya dusri service ke jawab ka intezaar karti hai. Purana platform thread intezaar me bhi ek OS thread pakde rehta hai, isliye hazaaron thread bhaari padte hain. Virtual thread intezaar ke samay jagah chhod deta hai, isliye bahut saare ban sakte hain.

### Pehle ye 3 baatein

- Thread program ka ek alag chalne wala hissa hai.
- `join()` matlab dusre thread ke khatam hone ka intezaar karo.
- Lambda `() -> ...` ek chhota kaam hai jo baad me chalta hai.

## Definition

Virtual thread Java 21 se hai. Yeh JVM ke dwara sambhala gaya halka thread hai. Platform thread OS thread se bandha hota hai: ek platform thread matlab ek OS thread. Virtual thread OS thread par chalta hai, par intezaar ke samay use chhod deta hai. Jis OS thread par woh chalta hai, use carrier thread kehte hain.

## How it works

`Thread.startVirtualThread(...)` virtual thread banata aur chalata hai. Jab woh `Thread.sleep` ya socket I/O par rukta hai, to woh carrier ko chhod deta hai. Ise unmount kehte hain. Carrier ab dusra virtual thread chala sakta hai. Isi liye kuch carrier thread hazaaron intezaar sambhal lete hain. I/O matlab bahar se data lena ya bhejna.

Ek dikkat hai: pinning. Java 21 me agar virtual thread `synchronized` block ke andar ruke, ya native code me ruke, to woh carrier ko chhod nahi pata. Native code matlab Java ke bahar ka code. Carrier bandh jata hai aur kaam slow ho jata hai. Iska ilaaj hai: I/O ke aas-paas `synchronized` ki jagah `ReentrantLock` use karo.

Virtual thread CPU wale kaam ko tez nahi karta. CPU matlab processor, jo hisaab karta hai. Hisaab wala kaam carrier par hi hoga; wahan platform thread wala pool hi sahi hai. Aur virtual thread ko pool me mat rakho: har kaam ke liye naya banao, woh sasta hai. Haan, database jaise bahari hisse par limit lagani ho to semaphore use karo, taaki ek saath zyada request na jayein.

Shared data ka dhyan rakho. Do thread ek hi `int` badhayein to ginti galat ho sakti hai. `AtomicInteger` ka `incrementAndGet()` ek hi step me badhata hai, isliye ginti sahi rehti hai.

Farak ek nazar me:

| Baat | Platform thread | Virtual thread |
|---|---|---|
| Bandhan | Ek platform thread matlab ek OS thread | JVM sambhalta hai, carrier OS thread par chalta hai |
| Intezaar me | OS thread pakde rehta hai | Carrier chhod deta hai, carrier dusra kaam chala sakta hai |
| Kitne ban sakte hain | Hazaaron bhaari padte hain, pool me rakho | Bahut saare ban sakte hain, har kaam ke liye naya banao |
| CPU hisaab wala kaam | Pool wala tareeka sahi hai | Tez nahi hota, hisaab carrier par hi hoga |

:::check
Q: Virtual thread sabse zyada fayda kis kaam me deta hai?
- [ ] CPU hisaab wale kaam me
- [x] Intezaar wale kaam me, jaise database ya network I/O
- [ ] File ka naam badalne me
Why: Intezaar ke samay virtual thread carrier chhod deta hai, isliye bahut saare intezaar ek saath sambhal sakte hain.
:::

## Example

Ab poora program dekho. Do virtual thread ek hi counter badhate hain, phir `join()` se intezaar karke result print hota hai.

```java VirtualDemo.java run
import java.util.concurrent.atomic.AtomicInteger;

public class VirtualDemo {
    public static void main(String[] args) throws InterruptedException {
        // chhota program, output neeche hai
        AtomicInteger counter = new AtomicInteger(0);
        Thread t1 = Thread.startVirtualThread(() -> counter.incrementAndGet());
        Thread t2 = Thread.startVirtualThread(() -> counter.incrementAndGet());
        t1.join();
        t2.join();
        System.out.println(counter.get());
        System.out.println(t1.isVirtual());
    }
}
```

```output
2
true
```

Har line ka matlab:

- `import java.util.concurrent.atomic.AtomicInteger;` — surakshit counter wali class mangayi.
- `public static void main(String[] args) throws InterruptedException {` — `join()` intezaar me ruk sakta hai, isliye yeh likha hai.
- `AtomicInteger counter = new AtomicInteger(0);` — counter `0` se shuru hua.
- `Thread t1 = Thread.startVirtualThread(() -> counter.incrementAndGet());` — pehla virtual thread bana aur chala. Uska kaam counter ek badhana hai.
- `Thread t2 = Thread.startVirtualThread(() -> counter.incrementAndGet());` — dusra virtual thread bhi wahi kaam karega.
- `t1.join();` — pehle thread ke khatam hone ka intezaar kiya.
- `t2.join();` — dusre thread ka bhi intezaar kiya. Ab dono ka kaam ho gaya.
- `System.out.println(counter.get());` — dono ne ek-ek badhaya, isliye `2` print hua.
- `System.out.println(t1.isVirtual());` — `t1` virtual thread hai, isliye `true` print hua.

:::check
Q: Java 21 me `synchronized` ke andar lamba network call rakhne se kya hota hai?
- [ ] Kaam tez ho jata hai
- [x] Pinning hota hai: virtual thread carrier ko chhod nahi pata
- [ ] Compile error aata hai
Why: `synchronized` ke andar rukne par virtual thread carrier se bandh jata hai; I/O ke aas-paas `ReentrantLock` use karo.
:::

## Common mistakes

- CPU hisaab ke liye virtual thread banana. Woh tez nahi hoga; carrier utne hi hain.
- Virtual thread ko pool me rakh kar reuse karna. Har kaam ke liye naya banao.
- `join()` bhool jana. Main thread pehle print kar dega, counter abhi badha hi nahi hoga.
- Do thread se ek hi aam `int` badhana. Ginti galat ho sakti hai; `AtomicInteger` use karo.
- Database par bina limit ke hazaaron request bhej dena. Semaphore se limit lagao.

## Summary

- Virtual thread JVM ka halka thread hai, Java 21 se.
- Intezaar me woh carrier chhod deta hai, isliye hazaaron intezaar sambhal sakte hain.
- `synchronized` ke andar rukna pinning hai. I/O ke paas `ReentrantLock` use karo.
- CPU kaam tez nahi hota. Virtual thread pool mat karo, har kaam ke liye naya banao.
- Shared counter ke liye `AtomicInteger` aur result se pehle `join()` zaroori hai.

## Practice

1. Khud try karo: ek virtual thread banao jo `AtomicInteger` counter ek badhaye. `join()` ke baad counter print karo.

:::answer
```java VirtualOne.java run
import java.util.concurrent.atomic.AtomicInteger;

public class VirtualOne {
    public static void main(String[] args) throws InterruptedException {
        // khud try wala program
        AtomicInteger counter = new AtomicInteger(0);
        Thread t = Thread.startVirtualThread(() -> counter.incrementAndGet());
        t.join();
        System.out.println(counter.get());
    }
}
```

```output
1
```

`join()` ne intezaar kiya, isliye print ke samay counter badh chuka tha aur `1` print hua.
:::

:::fix
Task: Race theek karo taaki counter virtual thread ke khatam hone ke baad print ho aur `1` aaye.
Hint: Print se pehle `t.join();` likho.
Why: Bina `join()` ke main thread pehle print kar deta hai; counter abhi `0` hota hai.
Expected: 1
Code:
import java.util.concurrent.atomic.AtomicInteger;

public class FixVirtual {
  public static void main(String[] args) throws InterruptedException {
    AtomicInteger counter = new AtomicInteger(0);
    Thread t = Thread.startVirtualThread(() -> {
      try { Thread.sleep(50); } catch (InterruptedException e) { }
      counter.incrementAndGet();
    });
    System.out.println(counter.get());
  }
}
:::

## Interview Q&A

:::qa
Virtual thread kya hai?
---
JVM ka halka thread hai. Intezaar ke samay woh carrier OS thread chhod deta hai, isliye bahut saare ban sakte hain.
:::

:::qa
Pinning kya hai?
---
Java 21 me `synchronized` ya native code ke andar rukne par virtual thread carrier ko chhod nahi pata. I/O ke aas-paas `ReentrantLock` use karte hain.
:::

:::qa
Virtual thread kab fayda nahi deta?
---
CPU hisaab wale kaam me. Wahan carrier hi kaam karta hai, isliye platform thread pool sahi rehta hai.
:::

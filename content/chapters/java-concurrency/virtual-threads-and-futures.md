---
title: "Virtual threads aur CompletableFuture"
slug: virtual-threads-and-futures
section: java-concurrency
description: "Virtual thread blocking kaam ke liye sasta worker hai. CompletableFuture result ko agli calculation se jodta hai, aur join print se pehle wait karta hai."
tags: ["virtual-thread", "completable-future", "carrier"]
code: java
template: concept
interview:
  prompt: "Ten thousand requests block on database calls, a CPU loop got no faster on virtual threads, and a long call inside synchronized stalls everything on Java 21. In 90 seconds: where do virtual threads help, where do they not, and how does CompletableFuture fit?"
  junior: "Virtual threads are lightweight so they speed up every workload including CPU loops. We can create unlimited virtual threads for database calls, and synchronized block works same as before without any problem."
  senior: "A virtual thread mounts on a carrier only while running; on blocking IO it unmounts, so few carriers serve thousands of waiting requests. A CPU loop never blocks, so nothing unmounts and there is no speedup. In Java 21 a long call inside synchronized pins the carrier, so I move it outside or use ReentrantLock. Cheap threads do not make the database infinite: I bound downstream work, say 50 permits for 50 connections. CompletableFuture chains stages: exceptionally supplies a fallback, handle runs either way, whenComplete observes, join throws CompletionException, get ExecutionException."
---

## Why it matters

Help desk socho, jahan zyada tar visitors doosre office ke reply ka intezaar kar rahe hain. Har waiting visitor ke saath staff member bandhe rakhna waste hai, isliye desk case side rakh kar kisi aur ko serve karta hai. Virtual threads waiting kaam park kar sakte hain; `CompletableFuture` baad wale result ko track karta hai.

Platform thread ek operating-system thread ka wrapper hota hai, isliye har blocked request ke liye ek naya platform thread rakhna kaafi mehnga padta hai. Virtual thread bhi `java.lang.Thread` hi hai, lekin JVM use sirf kaam ke waqt ek carrier thread par mount karta hai. `CompletableFuture` doosra tool hai: jab async value aati hai to agla function chalta hai aur `join()` final result ka intezaar karta hai. Interviewer aksar Java 21 mein pinning aur `join()` bhoolne ke asar ke baare mein poochta hai. Asli job mein hazaaron requests database ke jawab ka intezaar karti hain, aur carrier threads un waits ke beech doosre kaam chala sakti hain.

## Definition

Ek desk socho jahan kai files replies ka wait karti hain. File desk par tabhi rehti hai jab koi uspar sach mein kaam kar raha ho; reply ka wait karte time woh shelf par wapas chali jati hai aur doosri file desk le leti hai.

**Virtual thread** ek halka `Thread` hai jise JVM ek platform thread—jise **carrier** kehte hain—par tabhi chalata hai jab uske paas CPU ka kaam ho. Blocking I/O aane par virtual thread **unmount** ho jaata hai taaki carrier kisi aur virtual thread ko chala sake, aur I/O poora hone par wapas **mount** ho jaata hai. Java 21 mein `synchronized` block, native method, ya foreign function ke andar virtual thread apne carrier par **pin** ho jaata hai, yani us block ke khatam hone tak carrier ko nahi chhodta (program galat nahi hota, bas scalability rukti hai). Chhota example: virtual-thread executor par `isVirtual()` `true` deta hai, aur `40 + 60` ka `get()` `100` lautaata hai.

## How it works

### Carrier, unmount, aur pinning

`new Thread(...)` ek platform thread banata hai jo apne operating-system thread par chalta hai aur aksar shuru se hi lagbhag ek megabyte stack reserve kar leta hai. Iske ulta, virtual thread ka stack bahut chhota shuru hota hai aur zaroorat padne par badhta hai, isliye ek hi JVM mein laakhon blocked calls virtual threads par fit ho sakti hain. Lekin tight CPU loop par virtual threads ka koi faayda nahi hota kyunki wahan unmount karne ke liye koi blocking wait hai hi nahi—CPU-heavy kaam ke liye platform thread ya chhota pool behtar rehta hai.

`Executors.newVirtualThreadPerTaskExecutor()` har submitted task ke liye ek naya virtual thread banata hai. `VirtualScore` mein task ke andar `isVirtual()` `true` print hota hai (jabki `main` par wahi call `false` hoti), aur `future.get()` `100` ka wait karta hai taaki `100` hamesha `true` ke baad print ho. `try`-with-resources block band hote hi executor shut down hota hai aur saare tasks khatam hone ka wait karta hai.

Java 21 mein virtual thread `synchronized` block ya method, native method, ya foreign function ke andar apne carrier par pin ho jaata hai, jisse block khatam hone tak carrier unmount nahi ho paata. Chhota `synchronized` block theek hai, lekin uske andar lambi blocking I/O call rakhne se carrier atka rehta hai aur baaki virtual threads aage nahi badh paatin—isliye Java 21 mein lambi call ko `synchronized` se bahar rakho ya `ReentrantLock` use karo. Pinning memory visibility ya locking ke rules ko nahi badalta: happens-before, `join()`, aur `volatile` bilkul pehle ki tarah hi kaam karte hain.

### CompletableFuture chain hai

Bina executor diye `CompletableFuture.supplyAsync(...)` call karne par woh `ForkJoinPool.commonPool()` use karta hai, jiske threads daemon hote hain. Agar `main` unka kaam poora hone se pehle return ho jaye, to JVM turant exit kar sakti hai aur output gayab ho sakta hai. `NextScore` mein `supplyAsync(() -> 40)` `40` deta hai, `.thenApply(n -> n + 60)` use `100` banata hai, aur `.join()` `main` ko tab tak rokta hai jab tak `100` mil na jaye. Fail hone par `join()` unchecked `CompletionException` throw karta hai (jabki `Future.get()` checked `ExecutionException` deta hai), isliye `main` par `throws` likhna zaroori nahi hota.

Aap chaho to `supplyAsync` ko virtual-thread executor bhi de sakte ho, halanki yeh file default pool rakhti hai taaki dono concepts alag-alag saaf dikhein. Virtual thread `join()` ki jagah nahi leta aur `CompletableFuture` `synchronized` ki jagah nahi leta: ek blocking par carrier chhodne wala sasta thread hai, aur doosra async stages ko aapas mein jodne ka tarika.

| | Platform thread | Virtual thread |
| --- | --- | --- |
| Kya hai | Operating-system thread ka wrapper | Carrier pe mount hone wala `Thread` |
| Syntax | `new Thread` | `newVirtualThreadPerTaskExecutor` |
| Kab use karo | CPU pe lamba hisaab | Kai blocking calls |
| Speed ya memory | Bada stack aksar shuru se | Chhota stack, jo badhta hai |
| Common pitfall | Har blocked request pe ek thread | Java 21 mein `synchronized` ke andar lamba block |

Kaun sa chunoon? Blocking calls ki badi sankhya ho to virtual thread. CPU loop ho to platform thread ya chhota pool. Result ko agli calculation se jodna ho to `CompletableFuture`, aur print se pehle `join`.

### Stage fail ho to: exceptionally, handle, whenComplete

Fail hui stage normal `thenApply` steps ko chhod deti hai aur apni exception ko aakhir tak le jati hai, jahan `join()` use `CompletionException` mein lapet kar phir deta hai. Teen methods isse nipat-te hain. `exceptionally(fn)` sirf failure par chalta hai aur ek fallback value deta hai, isliye chain uske baad normal chalti hai. `handle(fn)` dono haal mein chalta hai aur value aur exception dono pata hai, jinmein se ek `null` hota hai, isliye woh failure ko value mein ya success ko kuch aur mein badal sakta hai. `whenComplete(fn)` bhi dono haal mein chalta hai lekin sirf dekhta hai, logging ya cleanup ke liye; woh original value ya exception ko bina badle aage bhej deta hai, jab tak ki observer khud successful stage par exception na de de.

Isse do pool wale jaal nikalte hain. Pehla, bina executor wala `supplyAsync` common pool use karta hai, jiski parallelism cores se lagbhag ek kam hoti hai aur jo parallel streams ke saath shared hai; wahan lamba blocking call doosre kaam ko bhooka rakhta hai, isliye blocking stages ke liye apna executor do, aksar virtual-thread wala. Doosra, `thenApply` usi thread par chal sakta hai jisne pichli stage poori ki, jabki `thenApplyAsync` hamesha pool ko submit karta hai, isliye plain `thenApply` kis thread par chalega yeh kabhi mat maano. Aur chupchaap default return karne wala `exceptionally` outages ko chhupa deta hai; fallback se pehle uske andar log karo.

| | exceptionally | handle | whenComplete |
| --- | --- | --- | --- |
| Kya hai | Sirf failure par fallback | Dono outcomes ke liye ek function | Dono outcomes ka observer |
| Syntax | `.exceptionally(ex -> 25)` | `.handle((v, ex) -> ...)` | `.whenComplete((v, ex) -> ...)` |
| Kab use karo | Default value sahi ho | Success aur failure dono badlein | Sirf logging ya cleanup |
| Speed ya memory | Sirf zaroorat par chalta hai | Hamesha chalta hai | Hamesha chalta hai, result nahi badalta |
| Common pitfall | Error ko chupchaap nigal lena | Ek argument null hai, bhool jana | Result badalne ki koshish karna |

Kaun sa chunoon? Fallback ke liye `exceptionally`, dono raaste agla value dein to `handle`, sirf dekhna ho to `whenComplete`. Inmein se koi bhi aakhir mein `join()` ki jagah nahi leta.

Structured concurrency, jisme ek scope apne child tasks ka malik hota hai aur unhe ek saath cancel karta hai, Java 21 mein JEP 453 ke tehat ek **preview** feature tha: use `--enable-preview` chahiye tha aur uski API abhi badal sakti thi, isliye use final Java 21 API samajh kar na padhao na uspar nirbhar raho. Upar wala thread-per-request style, har blocking request ke liye ek virtual thread aur aam blocking code, hi final aur supported hissa hai.

## Example

Task virtual thread pe `isVirtual` print karti hai aur `100` return karti hai. `get` doosri line karta hai. Dono lines guess karo.

```java VirtualScore.java run
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
public class VirtualScore {
    public static void main(String[] args) throws Exception {
        // the worker is a virtual thread, and get waits before the second print
        try (ExecutorService exec = Executors.newVirtualThreadPerTaskExecutor()) {
            Future<Integer> future = exec.submit(() -> {
                System.out.println(Thread.currentThread().isVirtual());
                return 40 + 60;
            });
            System.out.println(future.get());
        }
    }
}
```

**Expected output**

```output
true
100
```

`isVirtual` us thread pe `true` hai jise executor ne start kiya. Task `100` return karti hai. `get` uske baad print karta hai, isliye `100` `true` se pehle nahi aata. Close executor ka wait karta hai. Id print nahi hoti.

`supplyAsync` `40` deta hai. `thenApply` `60` jodta hai. `join` ke baad wali line guess karo.

```java NextScore.java run
import java.util.concurrent.CompletableFuture;
public class NextScore {
    public static void main(String[] args) {
        // join waits until 60 has been added, then main prints
        int score = CompletableFuture.supplyAsync(() -> 40)
            .thenApply(n -> n + 60)
            .join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
100
```

Common pool supplier aur function chalata hai. `join` `main` ko rokta hai. Print `100` hai, `40` nahi. `40` agli step ka input hai, line nahi. `join` hataoge to daemon pool `main` ke khatam hote hi process ko nahi rokta.

Supplier exception deta hai, isliye fallback chalta hai. Line guess karo.

```java FutureFallback.java run
import java.util.concurrent.CompletableFuture;
public class FutureFallback {
    public static void main(String[] args) {
        // the failure becomes 25, then 15 is added
        int score = CompletableFuture.<Integer>supplyAsync(() -> {
                throw new IllegalStateException("down");
            })
            .exceptionally(ex -> 25)
            .thenApply(n -> n + 15)
            .join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
40
```

`IllegalStateException` seedha `exceptionally` tak jati hai, jo `25` return karta hai. Chain phir sehatmand hai, isliye `thenApply` `15` jodta hai aur `join` `40` deta hai. `exceptionally` na hota to `join` `CompletionException` deta aur kuch print nahi hota.

Khud try karo. `NextScore` se `join` hata do aur `System.out.println` ko chain ke bina chhod do. Line ka kya banta hai?

:::answer
`main` stage ke khatam hone ka wait nahi karta. Common-pool threads daemon hain, isliye process print se pehle exit kar sakta hai. `join` wahi wait hai jo `100` ko print se pehle pakka karta hai. Sample use rakhta hai.
:::

## Common mistakes

- CPU loop tez karne ke liye virtual threads use karna. Woh tab madad karte hain jab kaam block kare.
- Java 21 mein `synchronized` ke andar lambi blocking call chhodna. Carrier pin ho jata hai.
- Pinning ko galat jawab padhna. Program sahi reh sakta hai. Seemaa scalability pe hai.
- `join` ya `get` hata dena. Caller stage se race karta hai, aur daemon pool pehle exit kar sakta hai.

- Bina executor wale `supplyAsync` ke andar lambi der block karna. Yeh us common-pool thread ko rok deta hai jo sabke saath shared hai.

- Structured concurrency ko Java 21 mein final samajhna. Yeh JEP 453 ke tehat preview tha aur use `--enable-preview` chahiye tha.

## Summary

- **Carrier.** Virtual thread platform thread pe mount hota hai aur blocking pe unmount ho sakta hai.
- **Pinning.** Java 21 mein `synchronized` aur native code carrier ko chipka dete hain. Lambi call wahan mat rakho.
- **VirtualScore.** `true` phir `100` print hota hai. `get` doosri line se pehle wait karta hai.
- **Chain.** `supplyAsync`, `thenApply`, aur `join` `100` dete hain. `join` wait hai.
- **Daemon pool.** Bina `join` ke `main` khatam ho sakta hai aur line gayab ho sakti hai.

Agla course NoSQL, Redis and Kafka hai. Wahan data is JVM ki heap se bahar, store aur log mein, jaata hai.

## Practice

1. Ek chain `supplyAsync(() -> 18).thenApply(n -> n * 2).exceptionally(ex -> 5).join()` chalti hai. Kya print hoga, aur kya `exceptionally` chalega?

:::answer
`36` print hoga, kyunki 18 guna 2 barabar 36 hai aur kuch fail nahi hua. `exceptionally` bilkul nahi chalega; woh sirf tab chalta hai jab koi pehle wali stage exception ke saath poori ho.
:::

2. Java 21 par ek virtual thread `synchronized` block pakde hue database ko call karti hai jisme 2 seconds lagte hain. Jawab sahi aata hai, to asal mein khota kya hai, aur do fix batao.

:::answer
Scalability khoti hai: virtual thread un 2 seconds ke liye apne carrier ko pin kar deti hai, isliye woh carrier us beech doosri virtual threads nahi chala sakta. Database call ko `synchronized` block ke bahar le jao, ya block ko `ReentrantLock` se guard karo, jo Java 21 mein pin nahi karta.
:::

## Interview Q&A

:::qa
Virtual thread platform thread se kaise alag hai?
---
Platform thread ek operating-system thread wrap karta hai, aur uska stack aksar shuru se bada hota hai. Virtual thread `Thread` hi hai, par JVM use carrier pe mount karta hai. Blocking IO pe woh unmount ho sakta hai, taaki carrier doosra virtual thread chala sake. CPU loop pe unmount hone ko kuch hai hi nahi.
:::

:::qa
Java 21 mein pinning kya hai?
---
Virtual thread `synchronized` ke andar, native method mein, ya foreign function mein carrier pe chipak jata hai. Carrier unmount nahi kar sakta jab tak woh code khatam na ho. Program galat nahi hota. Lambi blocking call scalability rok sakti hai. Us call ko block se bahar rakho, ya Java 21 mein `ReentrantLock` use karo.
:::

:::qa
CompletableFuture mein join get se kaise alag hai?
---
Dono stage ka wait karte hain. `join` fail pe unchecked `CompletionException` throw karta hai. `get` checked `ExecutionException` throw karta hai. `NextScore` `join` karta hai, phir `100` print karta hai. `join` hataoge to common pool daemon hone ki wajah se process print se pehle exit kar sakta hai.
:::

:::qa
Virtual thread lock aur join ki jagah kyun nahi leta?
---
Yeh sasta worker hai, memory order ka naya rule nahi. `start` aur `join` ka happens-before wahi hai. `synchronized` aur `volatile` wahi hain. `CompletableFuture` result ko agli calculation se jodta hai. Dono tools ek doosre ko cancel nahi karte. Print us wait ke baad rakho jo value banata hai.
:::

:::qa
exceptionally, handle, aur whenComplete mein kya farak hai?
---
`exceptionally` sirf failure par chalta hai aur fallback value deta hai. `handle` dono haal mein value aur exception ke saath chalta hai, jinmein se ek null hota hai, aur agla value banata hai. `whenComplete` sirf logging ya cleanup ke liye dekhta hai aur original result ko aage bhej deta hai. `FutureFallback` mein fallback `25` chain ko `40` par khatam hone deta hai.
:::

Interview mein aise bolo: "Virtual threads blocking thread-per-request code ko phir sasta bana dete hain, lekin CPU kaam ko tez nahi karte, aur Java 21 mein `synchronized` ke andar lamba block carrier ko pin kar deta hai. `CompletableFuture` stages ko jodta hai, `exceptionally` fallback deta hai, aur `join` wait karta hai, jahan `get` checked `ExecutionException` deta hai wahan `CompletionException` dekar."

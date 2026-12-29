---
title: "ExecutorService"
slug: executor-service
section: java-concurrency
description: "Pool task leta hai. Future.get result ka wait karta hai. shutdown worker ko process ke saath khatam hone deta hai."
tags: ["executor", "future", "shutdown"]
code: java
template: concept
interview:
  prompt: "Your API calls three slow downstream services per request and response time keeps growing under load. In 90 seconds, explain how you would use ExecutorService, size the pool, and what happens when it saturates."
  junior: "I will create a fixed thread pool with Executors.newFixedThreadPool and submit tasks. Future.get will give results, and more threads will make the API faster under load."
  senior: "I submit each downstream call to a bounded pool and collect results with Future.get under a timeout, so one slow call cannot hang the request forever. For CPU work I size near core count; for blocking I/O I allow more, say 32 threads, but the queue must be bounded too, because an unbounded queue hides overload until memory or latency explodes. On saturation I reject or shed load with a clear fallback, and I always shutdown the pool so worker threads do not keep the JVM alive."
---

## Why it matters

Ek service desk socho jahan har visitor ke liye naya banda rakhne ke bajaye fixed team hai. Visitors requests queue mein chhodte hain, agla free team member ek request utha leta hai, aur har visitor result ke liye receipt rakhta hai. `ExecutorService` tasks ko usi queue aur receipt wale tareeke se chalata hai.

Har request par `new Thread` banane se har baar naya stack allocate hota hai, aur agar koi non-daemon worker band karna bhool jaao to woh JVM process ko chalu rakhta hai. Thread pool workers ko khud manage aur reuse karta hai: aap task submit karte ho, `Future` se result lete ho, aur kaam khatam hone par pool ko shut down kar dete ho. Interviewer aksar `shutdown()` aur `shutdownNow()` ka farak, aur `get()` mein aane wali exception ke baare mein poochta hai. Asli job mein ek server har click par naya thread banane ke bajaye ek chhoti worker pool par hazaaron requests chalata hai.

## Definition

Ek kitchen counter socho. Orders ek queue mein khade hain, aur fixed number ke cooks free hote hi agla order utha lete hain. Aap order dekar ek token lete ho; result usi token se milta hai.

`ExecutorService` tasks ki ek queue aur un workers ka set hai jo us queue se tasks utha kar chalate hain—English mein ise **thread pool** kehte hain. `submit()` task ko queue mein daal kar ek `Future` deta hai, aur `Future.get()` caller ko tab tak rokta hai jab tak task ka result na aa jaye. `shutdown()` naye tasks lena band karta hai aur pehle se queue mein pade tasks ko poora hone deta hai. Chhota example: `40 + 60` submit karo, `get()` `100` lautaata hai, aur `finally` pool ko shut down kar deta hai.

## How it works

### Worker aapke haath mein nahi hota

`Executors.newSingleThreadExecutor()` ek single non-daemon worker thread banata hai. Kyunki woh daemon nahi hai, `main` return hone ke baad bhi woh JVM ko zinda rakhta hai jab tak `shutdown()` call na ho. `PoolResult` `get()` ke baad `finally` mein `shutdown()` call karta hai taaki `get()` throw kare tab bhi pool band ho jaye. `shutdown()` aage ke `submit()` reject karta hai lekin pehle se submitted tasks ko poora hone deta hai; iske ulta, `shutdownNow()` chal rahe task ko interrupt karne ki koshish karta hai aur jo tasks shuru nahi hue unki list lautaata hai. Yeh examples `shutdown()` use karte hain kyunki yahan har submitted task ko poora hona hai.

`newFixedThreadPool` kai workers banata hai, jahan submission order ki guarantee nahi hoti: doosra task kisi free worker par chal sakta hai jabki pehla task abhi busy ho. Isi liye `PoolOrder` single-thread executor use karta hai taaki har run par `first` pehle aur `second` baad mein print ho.

### Future result ka wait hai

`submit()` ek `Callable` le sakta hai jo koi value return kare—`PoolResult` mein task `40 + 60` return karta hai aur `get()` `100` aane tak wait karke use `main` ko deta hai. Agar task ke andar exception aaye, to `get()` use `ExecutionException` mein wrap karke throw karta hai jiska asli cause `getCause()` se milta hai. Dhyan rahe ki `get()` task ko caller par nahi chalata; task pool ka worker hi chalata hai, aur caller sirf result ka wait karta hai.

Side-effect wale task ka result uska printed output hota hai. `PoolOrder` do prints submit karta hai aur phir dono `Future` par `get()` call karta hai. Ek akela worker pehla task return hone ke baad hi doosra shuru karta hai, isliye pehle `first` aur phir `second` print hota hai—yeh order queue banati hai, jabki `get()` `main` ko prints poore hone tak rokta hai aur `shutdown()` worker ko exit hone deta hai. Yahan timeout wala wait nahi hai taaki output clock par depend na kare.

`Runnable` ko `submit()` karne par bhi ek `Future` milta hai, jiska `get()` kaam poora hone par `null` deta hai kyunki `Runnable` koi value return nahi karta. `PoolOrder` us `null` ko ignore karta hai aur `get()` ko sirf wait karne ke liye use karta hai.

### start se pehle wali baat yahan bhi hai

`submit()` se pehle caller ne jo kuch likha hai woh task ko dikhta hai, aur task ki likhai `get()` return hone se pehle happen-before hoti hai—bilkul `join()` jaisa memory-visibility order, bas bina `Thread` object pakde. `get()` se pehle kisi shared field ko padhna wahi race hai jo `join()` se pehle padhne mein thi; `PoolResult` shared field ke bajaye seedha return value `get()` se laata hai.

Pool `Thread` ki jagah tab nahi leta jab sirf ek chhota kaam ho jise aap khud `join()` kar sako. Pool tab kaam aata hai jab tasks kai hon aur aap har baar naya stack banane ke bajaye workers ko reuse karna chahte ho.

| | new Thread | ExecutorService |
| --- | --- | --- |
| Kya hai | Ek task, ek worker, aap join karte ho | Queue aur workers, aap submit karte ho |
| Syntax | `start` aur `join` | `submit`, `get`, `shutdown` |
| Kab use karo | Ek worker, uska object aapke paas ho | Kai tasks, workers reuse hon |
| Speed ya memory | Har start pe naya stack | Workers queue pe tike rehte hain |
| Common pitfall | Non-daemon ko chhod dena | `shutdown` bhoolna, process ruk jana |

Kaun sa chunoon? Kai tasks ek chhoti worker list pe hon to pool, `get`, phir `shutdown`. Ek hi thread jise aap khud `join` karte ho, seedha `Thread` theek hai.

### Kitne workers: CPU ka kaam versus wait wala kaam

Pool size ek shuruaati andaza hai, koi kanoon nahi, aur baad mein measure karna padta hai. CPU-bound kaam ke liye lagbhag ek worker per core sahi hai, kyunki extra workers unhi cores par baari-baari chalte hain. Jo kaam zyadatar wait karta hai, uske liye cores guna ek jod wait-to-compute ratio lo. 4 cores hon aur task 10 ms compute karke 90 ms wait kare, to ratio 9 hai, isliye 4 guna 10 matlab lagbhag 40 workers. Har worker ke saath ek stack bhi aata hai, isliye bahut bada pool khaali baitha bhi memory khata hai.

### Queue tay karti hai ki overload kaisa dikhega

`newFixedThreadPool` ek unbounded `LinkedBlockingQueue` use karta hai. Phir tasks kabhi reject nahi hote; woh memory mein jama hote rehte hain, aur lagatar overload mein heap bhar kar process `OutOfMemoryError` se mar sakta hai. Bounded `ArrayBlockingQueue` overload ko jaldi dikha deti hai. `SynchronousQueue`, jo cached pool use karta hai, kuch rakhti hi nahi: task seedha worker ko milta hai ya naya worker shuru hota hai.

Bounded queue bhar jaye to rejection policy chalti hai. `AbortPolicy`, jo default hai, `RejectedExecutionException` deti hai taaki caller ko turant pata chale. `CallerRunsPolicy` task ko submit karne wali thread par hi chala deti hai, jo producer ko dheema kar deta hai lekin us thread ko bhi rok sakta hai jise free rehna chahiye tha. `DiscardPolicy` aur `DiscardOldestPolicy` kaam chupchaap gira deti hain, jo tabhi theek hai jab woh kaam khona sach mein chal sakta ho.

| | Unbounded queue | Bounded queue, Abort | Bounded queue, CallerRuns |
| --- | --- | --- | --- |
| Kya hai | Tasks bina limit ke wait karte hain | Bhari queue caller ko exception deti hai | Bhari queue caller par chalti hai |
| Syntax | `newFixedThreadPool(n)` | `ArrayBlockingQueue<>(100)` | `new ThreadPoolExecutor.CallerRunsPolicy()` |
| Kab use karo | Bursts chhote hon aur memory bahut ho | Overload dikhna aur sambhalna zaroori ho | Producer ka dheema hona chal sakta ho |
| Speed ya memory | Backlog ke saath heap badhta hai | Backlog ki limit hai | Backlog ki limit hai, keemat caller deta hai |
| Common pitfall | Chupchaap jama hona, phir OOM | Exception ko ignore karna | Request thread ko rok dena |

Kaun sa chunoon? Queue ko bound karo aur rejection ka behaviour soch kar chuno. Unbounded queue overload ko tab tak chhupati hai jab tak memory khatam na ho jaye.

## Example

`submit` calculation deta hai. `get` result ka wait karta hai. `shutdown` `finally` mein hai. Line guess karo.

```java PoolResult.java run
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
public class PoolResult {
    public static void main(String[] args) throws Exception {
        // get waits for 100, and shutdown lets the worker exit
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            Future<Integer> future = pool.submit(() -> 40 + 60);
            System.out.println(future.get());
        } finally {
            pool.shutdown();
        }
    }
}
```

**Expected output**

```output
100
```

Worker `100` nikalta hai. `get` woh number `main` ko deta hai. Print uske baad hai. `finally` pool shut down karta hai, isliye non-daemon worker process ko pakad kar nahi baithta. `get` hata do to `main` ke paas `100` hai hi nahi.

Ek worker queue ko submission order mein chalata hai. Dono lines guess karo.

```java PoolOrder.java run
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
public class PoolOrder {
    public static void main(String[] args) throws Exception {
        // one worker runs the queued tasks in submission order
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            Future<?> first = pool.submit(() -> System.out.println("first"));
            Future<?> second = pool.submit(() -> System.out.println("second"));
            first.get();
            second.get();
        } finally {
            pool.shutdown();
        }
    }
}
```

**Expected output**

```output
first
second
```

Pehla task `first` print karke return hota hai. Uske baad hi wahi worker `second` chalata hai. Do workers yeh order nahi dete. Dono `get` `main` ko tab tak rokte hain jab tak prints ho chuke hon. `shutdown` worker ko exit karne deta hai.

Ek worker busy hai, ek task queue mein hai, aur teesra aa jata hai. Dono lines guess karo.

```java RejectedTask.java run
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
public class RejectedTask {
    public static void main(String[] args) throws Exception {
        // one worker, room for one queued task, then rejection
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
            1, 1, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(1),
            new ThreadPoolExecutor.AbortPolicy());
        CountDownLatch started = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        pool.submit(() -> {
            started.countDown();
            release.await();
            return null;
        });
        started.await();
        pool.submit(() -> null);
        try {
            pool.submit(() -> null);
            System.out.println("accepted");
        } catch (RejectedExecutionException ex) {
            System.out.println("rejected");
        }
        release.countDown();
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("done");
    }
}
```

**Expected output**

```output
rejected
done
```

Latch pakka karta hai ki doosra submit hone se pehle pehla task chal raha hai, isliye capacity ek wali queue doosre ko rakhti hai aur teesre ke liye jagah nahi bachti. `AbortPolicy` exception deti hai, catch `rejected` print karta hai, aur release ke baad pool khaali hokar `done` print karta hai. Yahan kuch bhi timing ki kismat par nahi tika hai.

Khud try karo. `PoolResult` mein `shutdown` hata do aur `main` return ho jaye. Process turant kyun nahi rukta?

:::answer
Single-thread pool ka worker daemon nahi hai. Bina `shutdown` ke woh thread process ko zinda rakhta hai, chahe `main` return ho chuka ho. `shutdown` naye task rokta hai aur worker ko kaam ke baad exit karne deta hai. Sample `finally` mein isi liye `shutdown` rakhta hai.
:::

## Common mistakes

- Non-daemon pool pe `shutdown` bhoolna. Process `main` ke baad bhi rukta nahi.
- `shutdownNow` tab call karna jab queued tasks ko ab bhi chalna ho.
- Do workers se submission order ki lines expect karna. Woh order ek worker deta hai.
- Task ki exception ko `get` ke `ExecutionException` ke bina dhundhna. Cause andar hota hai.

- Unbounded queue par bharosa karna. Overload saaf rejection ki jagah heap growth aur phir `OutOfMemoryError` ban jata hai.

- Pool ka task usi chhote pool mein submit karke `get` par ruk jaye. Saare workers aise ruk jayein to andar wala task chalane ke liye koi worker nahi bachta.

## Summary

- **Pool.** `ExecutorService` tasks ki queue rakhta hai aur workers reuse karta hai.
- **get.** `Future.get` result ka wait karta hai. `PoolResult` `100` print karta hai.
- **Ek worker.** Single-thread pool pehle `first` chalata hai, phir `second`.
- **shutdown.** Naye task rukte hain, purane khatam hote hain, aur worker exit kar sakta hai.
- **shutdownNow.** Woh interrupt karta hai aur na chale tasks lautata hai. Yeh samples use nahi karte.

Agla chapter Concurrent collections hai. Wahan `ConcurrentHashMap` ek key ka merge atomic rakhta hai.

**Break & Fix Lab:** [Thread-pool queue saturation](https://github.com/abhishek2k21/iwilllearn/tree/main/labs/thread-pool-queue-saturation) ko local Docker par khud tod kar theek karo — unbounded queue overload chhupati hai, bounded queue + rejection fix hai.

## Practice

1. Ek machine mein 8 cores hain. Har task 20 ms compute karta hai aur database par 60 ms wait karta hai. Wait-ratio formula shuruaati pool size kya deta hai, aur 8 kyun kam hai?

:::answer
Ratio 60 / 20 = 3 hai, isliye 8 guna (1 + 3) = 32 workers. Sirf 8 workers hon to unmein se zyadatar wait mein baithe rahenge aur cores khaali rahenge, jabki wait karne wali threads CPU use hi nahi karti. Yeh shuruaati andaza hai; measure karke badlo.
:::

2. Ek pool mein 2 workers aur capacity 3 wali bounded queue hai, `AbortPolicy` ke saath. Dono workers busy hain aur 3 tasks queue mein hain. Agle submit kiye gaye task ka kya hoga, aur `CallerRunsPolicy` se kya badlega?

:::answer
`AbortPolicy` ke saath submit `RejectedExecutionException` dega aur task nahi chalega. `CallerRunsPolicy` ke saath submit karne wali thread task ko khud chalayegi, isliye kaam hoga lekin producer tab tak dheema rahega jab tak woh khatam na ho.
:::

## Interview Q&A

:::qa
ExecutorService new Thread se alag kya karta hai?
---
`new Thread` har task ke liye naya stack banata hai, aur aap `join` karte ho. Pool workers reuse karta hai aur task queue mein rakhta hai. `submit` `Future` deta hai. `get` result ka wait hai. Kaam khatam hone pe `shutdown` worker ko exit karne deta hai.
:::

:::qa
shutdown aur shutdownNow mein kya farak hai?
---
`shutdown` naye task reject karta hai aur jo submit ho chuke hain unhe chalata hai. `shutdownNow` chal rahe task ko interrupt karne ki koshish karta hai aur jo start nahi hue unhe list mein lautata hai. Yeh samples `shutdown` use karte hain, kyunki `first` aur `second` dono ko khatam hona hai.
:::

:::qa
Future.get exception ko kaise dikhata hai?
---
Task throw kare to `get` `ExecutionException` throw karta hai. Task wali exception `getCause()` mein hoti hai. `get` task ko caller pe nahi chalata. Worker chalata hai, caller wait karta hai. `PoolResult` throw nahi karta, isliye line `100` hai.
:::

:::qa
Single-thread pool order kyun deta hai?
---
Ek worker ek waqt pe ek task chalata hai, jis order mein `submit` hua. Doosra task pehle ke return se pehle start nahi hota. `PoolOrder` isliye `first` phir `second` print karta hai. Do workers wala pool yeh order nahi deta. Sample wahi ek worker rakhta hai.
:::

:::qa
Thread pool ka size kaise tay karte ho, aur uske peeche queue kaun si rakhte ho?
---
CPU-bound kaam ko lagbhag ek worker per core milta hai. Wait wale kaam ko cores guna ek jod wait-to-compute ratio milta hai, phir main measure karta hoon. Queue ko main bound rakhta hoon, kyunki unbounded queue overload ko heap growth aur OOM bana deti hai, aur rejection policy soch kar chunta hoon: dikhane ke liye abort, ya producer ko dheema karne ke liye caller-runs.
:::

Interview mein aise bolo: "Pool ek queue aur reuse hone wale workers hain; `submit` `Future` deta hai, `get` wait karke failure ko `ExecutionException` mein lapet-ta hai, aur `shutdown` queue wale kaam ko khatam hone deta hai. Size cores aur wait ratio se tay karta hoon, queue bound rakhta hoon, aur rejection kya karega woh chunta hoon."

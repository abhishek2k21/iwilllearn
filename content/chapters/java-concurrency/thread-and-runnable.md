---
title: "Thread aur Runnable"
slug: thread-and-runnable
section: java-concurrency
description: "Runnable task hai. start use schedule karta hai. run caller pe chalta hai. join worker ka wait karta hai."
tags: ["thread", "runnable", "start", "join"]
code: java
template: concept
interview:
  prompt: "Your worker code runs on the main thread, a second start throws, the result is read before the worker writes it, and an empty catch swallows interrupts. In 90 seconds: explain Runnable, start, join, and interrupt handling."
  junior: "Runnable and Thread are same, calling run starts new thread with that code. If start throws we can call start again after some time, and catching InterruptedException with empty block is fine because thread continues work."
  senior: "Runnable is the task; Thread is the worker, and separating them lets the task move to a pool later. Calling run is an ordinary call on the caller, state stays NEW; only start schedules a thread, and a second start throws IllegalThreadStateException. Of the 6 states, only NEW and TERMINATED after join are safe to assert. Join waits and makes worker writes visible, so dependent reads go after it. Interrupt sets a flag; blocked sleep or join throws and clears it, so I restore the flag and stop, and setDaemon goes before start."
---

## Why it matters

Ek job card socho jisme sirf kaam likha hai, aur ek worker socho jo woh card utha sakta hai. Card likhne se kaam nahi hota, aur card khud padhna use worker ko dene jaisa nahi hai. `Runnable` woh job card hai, aur `Thread` woh worker hai jo use alag se chalata hai.

Zyada tar beginner galtiyaan teen calls mix karne se hoti hain: `run()`, `start()`, `join()`. Galat call kaam aapki thread par chalati hai, exception throw karti hai, ya worker ke likhne se pehle result padhti hai. Interviewer states ke exact naam aur interrupt poochta hai. Asli job mein kaam task object mein rehta hai, isliye wahi task baad mein thread pool ko de sakte ho.

## Definition

`Runnable` ko ek order slip samjho jis par likha hai ki kaam kya karna hai, aur `Thread` ko woh worker samjho jo woh kaam karta hai. Java ke shabdon mein **`Runnable`** task hai: uski ek method `run()` hai aur woh koi value return nahi karta. **`Thread`** woh worker hai jo task ko naye stack par chala sakta hai. `new Thread(task)` sirf worker object banata hai; abhi kuch chalta nahi. `worker.run()` kaam aap khud karte ho, caller ki thread par. `worker.start()` slip worker ko deta hai, jo use nayi thread par chalata hai. `worker.join()` caller ko tab tak rukata hai jab tak worker khatam na ho jaye. Chhota example: `worker.run()` ke baad task `main` par chala hai; `worker.start()` aur `join()` ke baad woh worker par chala hai.

## How it works

### Pehle object banta hai, schedule baad mein aata hai

Constructor task store karke thread ko `NEW` mein chhodta hai. `start()` runtime ko nayi thread schedule karne ko kehta hai jo task ki `run()` call karegi. Doosra `start()` `IllegalThreadStateException` throw karta hai: ek `Thread` object ek hi baar start hota hai. Task return par thread `TERMINATED` hai, restart kabhi nahi; dobara chalane ke liye naya `Thread` chahiye, wahi `Runnable` chalega.

`Thread` khud `Runnable` hai; uski `run()` store kiye task ko call karti hai. Isliye `worker.run()` caller ke stack par aam method call hai: nayi thread nahi, state `NEW` hi rehti hai, baad wala `start()` legal hai. Pehla example naam ke bajaye thread references compare karta hai, isliye output har run ek jaisa hai.

`start()` se pehle caller ka likha nayi thread ki pehli action se pehle happen-before hota hai, isliye task woh fields surakshit padhta hai. Lekin `start()` nahi batata worker kab chalega; agli line par usne shayad kuch likha hi na ho.

### Chhah thread states, exact naam

`Thread.getState()` chhah values mein se ek deta hai. Naam exact yaad karo, kyunki interview mein wahi use hote hain:

- `NEW`: ban gayi hai, `start()` abhi call nahi hua.
- `RUNNABLE`: start ho chuki hai aur ya to CPU par chal rahi hai ya CPU ke intezaar mein taiyaar khadi hai. Java "running" aur "ready" ko alag nahi karta; dono `RUNNABLE` hain.
- `BLOCKED`: kisi `synchronized` block ya method mein ghusne ka intezaar kar rahi hai jiska monitor doosri thread ke paas hai.
- `WAITING`: bina time limit ke intezaar kar rahi hai, jaise `join()`, `wait()` ya `LockSupport.park()` mein.
- `TIMED_WAITING`: time limit ke saath intezaar kar rahi hai, jaise `Thread.sleep(...)`, `join(millis)` ya `wait(millis)` mein.
- `TERMINATED`: `run()` khatam ho chuki hai, normal tareeke se ya throw karke.

Sirf do states print karna surakshit hai: `start()` se pehle `NEW`, `join()` ke baad `TERMINATED`. Beech wali timing par depend karti hain, isliye chapter unhe print nahi karta.

### join woh wait hai jo print ko stable rakhta hai

`join()` worker ki `run()` khatam hone ke baad return hota hai, normal ya throw, aur worker ka kiya sab usse pehle happen-before hota hai. `JoinSequence` isi par tika hai: worker `"saved"`, `main` `" sent"` sirf `join()` ke baad jodta hai. `StringBuilder` concurrent calls ke liye surakshit nahi; append upar le jaane se `" sent"` pehle aa sakta hai ya builder kharab ho sakta hai. `join(millis)` time ke baad haar maan leta hai, phir guarantee tabhi hai jab worker asal mein khatam ho. Chapter timed join se bachta hai taaki output clock par depend na kare.

Worker ka uncaught exception `main` tak nahi pahunchta: worker khatam, `join()` phir bhi return, exception object nahi milta. Result aur exception saath paana `Future` ka kaam hai, aage pool mein. `join()` khud `InterruptedException` throw kar sakta hai, isliye `main` `throws Exception` likhta hai.

### Daemon threads process ko zinda nahi rakhti

`setDaemon(true)`, `start()` se pehle, thread ko **daemon** banata hai: background madad jo JVM zinda nahi rakhti. Sirf daemon bachein to JVM exit kar jaata hai, chahe daemon `run()` ke beech ho. Non-daemon khatam hone tak JVM chalati hain, isliye bhooli worker program latka sakti hai. `start()` ke baad `setDaemon(true)` `IllegalThreadStateException` throw karta hai. Daemon sirf kho sakne wale kaam ke liye, jaise background logger; result wale kaam ke liye kabhi nahi, exit use beech mein kaat sakta hai.

`Thread` subclass karne ke bajaye `Runnable` pass karna behtar hai. Task phir worker se alag rehta hai, isliye wahi task baad mein pool mein ja sakta hai. `Runnable` ki ek hi abstract method hai, isliye lambda seedha `Runnable` ban jaata hai.

### Interrupt: request karo, zabardasti nahi

Thread ko surakshit maarne ka raasta nahi hai. `worker.interrupt()` sirf **interrupt status** flag set karta hai, rukne ki polite request. Worker `sleep()`/`join()`/`wait()` mein blocked ho to woh call `InterruptedException` throw karke flag clear kar deti hai. Normal chal rahi ho to kuch throw nahi hota; use khud `isInterrupted()` check karke rukna padta hai.

Rule: `InterruptedException` kabhi niglo mat. Khaali `catch` rukne ki request mita deta hai. Ya exception aage jaane do, ya `Thread.currentThread().interrupt()` se flag restore karke kaam roko, taaki upar wala caller request dekhe. Teesra example set, clear aur restore ek hi thread par dikhata hai, isliye output pakka hai.

| | `run()` | `start()` | `join()` |
| --- | --- | --- | --- |
| Kya hai | Task caller ki thread par | Task nayi thread par schedule | Worker khatam hone tak ka wait |
| Syntax | `worker.run()` | `worker.start()` | `worker.join()` |
| Kab use karo | Kaam caller par hi rehna chahiye | Kaam ko apna stack chahiye | Aap worker ka likha padhoge |
| Speed ya memory | Naya stack nahi | Naya stack, aam taur par 512 KB se 1 MB | Caller `WAITING` mein park rehta hai |
| Common pitfall | Samajhna ki thread ban gayi | Doosri call throw karti hai | `join()` se pehle result padhna |

Kaun sa chunoon? Doosre stack par kaam chahiye to `start()` call karo, phir `join()`, phir result padho. `run()` sirf tab call karo jab task isi thread par rehna chahiye, jaise unit test mein.

### Production trade-offs

Raw `Thread` ek-do workers ke liye theek hai, scale nahi karta: har thread stack reserve karti hai, cap ya reuse kuch nahi. Pool fixed threads reuse karta hai; keemat, saare busy hon to kaam queue mein khada rehta hai. Pool ExecutorService chapter mein aayega; yahi task-worker split use mumkin banata hai.

### Failure modes aur mitigations

| Failure | Kya hota hai | Mitigation |
| --- | --- | --- |
| `start()` ke bajaye `run()` | Kaam caller par; parallelism nahi, caller block | Nayi thread ke liye `start()`; `run()` tests ke liye |
| `start()` do baar call karna | `IllegalThreadStateException` aata hai | Task ke har run ke liye naya `Thread` object banao |
| `join()` ke bina result padhna | Worker ne shayad likha hi na ho; purana result | Padhne se pehle `join()`, ya pool se `Future` |
| `InterruptedException` nigal jaana | Rukne ki request mit jaati hai aur thread chalti rehti hai | `interrupt()` se flag restore karo ya exception aage jaane do |
| Non-daemon worker kabhi khatam na ho | `main` return hone ke baad bhi JVM zinda rehta hai | Workers ko join karo, ya asal background kaam ko `start()` se pehle daemon banao |

## Example

Worker object banta hai, `run()` caller par call hota hai, phir `start()` aur `join()` wahi task worker par chalate hain. Chaaron lines guess karo. `true` ka matlab hai task caller par chala.

```java StartVersusRun.java run
public class StartVersusRun {
    public static void main(String[] args) throws Exception {
        // run stays on the caller; start moves the task off the caller
        Thread caller = Thread.currentThread();
        boolean[] onCaller = new boolean[1];
        Thread worker = new Thread(() -> onCaller[0] = Thread.currentThread() == caller);
        System.out.println(worker.getState());
        worker.run();
        System.out.println(onCaller[0]);
        worker.start();
        worker.join();
        System.out.println(onCaller[0]);
        System.out.println(worker.getState());
    }
}
```

**Expected output**

```output
NEW
true
false
TERMINATED
```

`start()` se pehle `NEW`. `worker.run()` lambda `main` par chalata hai, comparison `true`, state `NEW` hi. `start()` wahi lambda worker par chalata hai, comparison `false`, aur `join()` write ko print se pehle visible karta hai. Baad mein state `TERMINATED`. Koi line timing par depend nahi karti.

Worker `saved` likhta hai. `main` `join()` return hone ke baad ` sent` jodta hai. Poori line guess karo.

```java JoinSequence.java run
public class JoinSequence {
    public static void main(String[] args) throws Exception {
        // the second append happens after join, so the text is stable
        StringBuilder box = new StringBuilder();
        Thread worker = new Thread(() -> box.append("saved"));
        worker.start();
        worker.join();
        box.append(" sent");
        System.out.println(box);
    }
}
```

**Expected output**

```output
saved sent
```

Worker `saved` jodta hai; `join()` append khatam aur visible hone ke baad hi return hota hai, tab `main` ` sent` jodta hai. Appends overlap nahi karte, isliye line har run `saved sent` hai.

Teesra program khud ko interrupt karta hai, phir sone ki koshish karta hai. Dono lines guess karo.

```java InterruptFlag.java run
public class InterruptFlag {
    public static void main(String[] args) {
        // sleep throws at once because the flag is already set, and clears it
        Thread.currentThread().interrupt();
        try {
            Thread.sleep(10_000);
            System.out.println("slept");
        } catch (InterruptedException ex) {
            System.out.println("interrupted, flag now " + Thread.currentThread().isInterrupted());
            Thread.currentThread().interrupt();
        }
        System.out.println("restored, flag now " + Thread.currentThread().isInterrupted());
    }
}
```

**Expected output**

```output
interrupted, flag now false
restored, flag now true
```

Flag pehle set hai, isliye `sleep(10_000)` turant `InterruptedException` throw karta hai aur flag clear ho jaata hai: pehli line `false`. `catch` `interrupt()` se flag restore karta hai: doosri line `true`. Yeh restore chhodna hi request nigalna hai.

### Dry run

Trace: constructor lambda store karta hai, state `NEW`, pehli line `NEW`. `worker.run()` saada call hai: lambda `main` par, comparison `true`, state abhi `NEW`. `start()` worker schedule karta hai, jo `false` store karta hai; `join()` use visible karta hai, teesri line `false`. Khatam thread `TERMINATED`, chauthi line. Har line calls se pakki hai, scheduler se nahi.

Try it yourself. `StartVersusRun` mein `start()` aur `join()` wali lines hata do aur sirf `run()` rakho. Kya print hoga, aur task kis thread par chala?

:::answer
Agar aakhri do prints bhi hata do to sirf `NEW` aur `true` print hoga, kyunki doosri assignment us run mein hai jo `start()` karta hai. Sirf `run()` ke saath task `main` par, caller par, chalta hai. Bana hua `Thread` object schedule nahi hai. `start()` schedule hai.
:::

## Common mistakes

- `run()` call karke use started worker samajhna. Kaam caller par rehta hai aur state `NEW` rehti hai.
- Ek `Thread` object par `start()` do baar call karna. Doosri call `IllegalThreadStateException` throw karti hai.
- `join()` se pehle shared result padhna. Worker ne shayad abhi likha hi na ho.
- `start()` ke baad `setDaemon(true)` call karna. Woh `IllegalThreadStateException` throw karta hai.
- `InterruptedException` ko khaali block se pakadna. Rukne ki request mit jaati hai; uske bajaye flag restore karo.
- `RUNNABLE` jaisi beech wali state print karke har run mein wahi expect karna. Yahan sirf `NEW` aur `TERMINATED` timing se pakki hain.

## Summary

- **Task aur worker.** `Runnable` kaam hai aur `Thread` worker hai; sirf constructor kuch nahi chalata.
- **`run` banam `start`.** `run()` caller par rehta hai, jabki `start()` task ko nayi thread par schedule karta hai, ek `Thread` object par ek hi baar.
- **States.** Chhah states hain: `NEW`, `RUNNABLE`, `BLOCKED`, `WAITING`, `TIMED_WAITING` aur `TERMINATED`.
- **`join`.** Successful `join()` worker ke kiye hue sab ke baad aata hai, isliye uska result `join()` ke baad padhna surakshit hai.
- **Daemon aur interrupt.** Daemon JVM ko zinda nahi rakhta, aur interrupt ek request hai jise nigalna nahi chahiye.

Agla chapter Race aur synchronized hai. Wahan do threads ek hi purana number padhti hain aur ek update gayab ho jaata hai.

## Practice

1. Ek worker `StringBuilder` mein `"packed"` jodta hai. `main` `start()` call karta hai, phir `join()`, phir `" shipped"` jod kar print karta hai. Kya print hoga? Agar `join()` wali line hata di jaye to kya print ho sakta hai?

:::answer
`packed shipped` print hoga, kyunki `join()` worker ke append ke khatam aur visible hone ke baad hi return hota hai. `join()` ke bina `main` pehle append karke ` shippedpacked` print kar sakta hai, ya dono appends builder ke andar overlap kar sakte hain, jo concurrent calls ke liye surakshit nahi hai. Galat output exact kya hoga, woh timing par depend karta hai, aur wahi bug hai.
:::

2. Ek worker loop `InterruptedException` pakad kar kuch nahi karta, phir loop karke dobara `sleep(1000)` call karta hai. Doosri thread ek baar `worker.interrupt()` call karti hai. Kya worker rukega? Fix kya hai?

:::answer
Nahi. Pehla `sleep` throw karke interrupt flag clear kar deta hai, khaali catch request mita deta hai, aur agla `sleep(1000)` normal intezaar karta hai kyunki flag ab clear hai. Fix yeh hai ki catch block mein `Thread.currentThread().interrupt()` se flag restore karo aur loop se bahar niklo, ya exception ko aage jaane do.
:::

## Interview Q&A

:::qa
Runnable aur Thread mein kya farak hai?
---
`Runnable` task hai, ek `run()` method bina return value ke. `Thread` woh worker hai jo task ko naye stack par chala sakta hai. Dono ko alag rakhne se wahi task baad mein thread pool mein ja sakta hai bina task code badle.
:::

:::qa
run() call karne se nayi thread kyun nahi banti?
---
`run()` ek aam method hai, isliye call usi thread par rehti hai jisne use call kiya. `Thread` object maujood hai, lekin uski state `start()` call hone tak `NEW` rehti hai. Sirf `start()` runtime ko nayi thread schedule karne ko kehta hai.
:::

:::qa
Thread states ke naam batao aur batao test mein kaun si assert karna surakshit hai.
---
States hain `NEW`, `RUNNABLE`, `BLOCKED`, `WAITING`, `TIMED_WAITING` aur `TERMINATED`. Sirf `start()` se pehle `NEW` aur `join()` ke baad `TERMINATED` pakki hain. Beech wali chaar scheduling aur timing par depend karti hain, isliye test ko unhe assert nahi karna chahiye.
:::

:::qa
interrupt() kya karta hai, aur InterruptedException ko kaise handle karna chahiye?
---
`interrupt()` ek flag set karta hai; woh thread ko maarta nahi. Blocked `sleep`, `join` ya `wait` phir `InterruptedException` throw karke flag clear kar deta hai. Use kabhi niglo mat: `Thread.currentThread().interrupt()` se flag restore karke ruko, ya exception aage jaane do.
:::

---
title: "Process aur thread"
slug: process-vs-thread
section: java-concurrency
description: "Process ki apni memory hoti hai. Threads usi JVM ka heap share karte hain aur apna stack rakhte hain."
tags: ["process", "thread", "heap", "stack"]
code: java
template: concept
interview:
  prompt: "A static counter is shared by request threads but a second JVM shows a different value, a local variable is invisible to a worker, and someone wants 10000 raw threads. In 90 seconds: explain the memory boundaries and the limit."
  junior: "Each thread is like small process with its own memory, so static field is separate per thread. Starting many threads is cheap because they share everything, and local variable can be read by worker thread if it is final."
  senior: "A process has its own address space, so each JVM has its own static field; threads share the heap, where statics and objects live, but each has its own stack, so locals are private. A lambda captures a copy of an effectively final local, though a captured reference points at the same heap object both threads can mutate. Join makes worker writes visible to the caller; reading before join can see the old value. Threads trade isolation for cheap sharing and race risk, and 10000 raw threads each reserve stack memory, so I bound them with a pool."
---

## Why it matters

Do alag shops socho, har shop ka apna stock register hai jise doosri shop seedha padh ya badal nahi sakti. Ab ek hi shop ke do counters socho: dono cashiers wahi register share karte hain, lekin har ek ka apna private notepad hai. Process alag shop jaisa hai, aur thread ek counter jaisa.

Do alag programs ek doosre ke variables nahi padh sakte, lekin ek hi program ke do threads padh sakte hain. Agar aap yeh do boundaries mix kar doge to shared counter galat jagah dhoondhoge aur purani ya missing value milegi. Interviewer poochta hai ki static field kahan rehta hai, local variable kahan rehta hai, aur `join()` visibility ki kya guarantee deta hai. Asli job mein server ki har request thread heap par rakha ek hi configuration object padhti hai, aur har method ke local variables usi call ke private rehte hain.

## Definition

Process ko ek alag ghar samjho: uske apne kamre hain, aur pados wala ghar andar nahi aa sakta. Threads usi ghar mein rehne wale log hain: kitchen sab share karte hain, lekin har bande ki apni desk hoti hai. Java ke shabdon mein **process** ek running program hai jiska apna **address space** hota hai, aur operating system use doosre processes se alag rakhta hai. **Thread** usi process ke andar ek execution path hai. Ek JVM ki saari threads **heap** share karti hain, jahan objects aur static fields rehte hain, aur har thread ka apna **stack** hota hai, jahan uske method calls aur local variables rehte hain. Chhota example: static `score` ek hi slot hai jo dono threads dekhte hain, lekin do threads mein local `mine` do alag slots hain.

## How it works

### Process apni memory alag rakhta hai

Jab aap `java SharedScore` chalate ho to operating system ek process banata hai jiske andar JVM hota hai. Uska address space alag hota hai, isliye is process ka koi address doosre process ki memory mein point nahi karta. Crash ya kharab object usi process ke andar rehta hai, jab tak aap file, pipe, socket ya shared memory se data jaan-boojh kar share na karo. `Thread.start()` yeh deewaar paar nahi karta. Woh usi process ke andar ek aur execution path maangta hai. Apni memory wala alag program `ProcessBuilder` se banta hai, jo is chapter mein nahi chalta kyunki lesson ek JVM ke andar sharing ka hai.

Static field processes ke beech kabhi share nahi hota. Doosra JVM process class ki apni copy load karta hai, isliye uska `score` `0` se shuru hota hai aur pehle JVM ka likha `40` use kabhi nahi dikhta. Agar do processes ko ek number par agree karna hai to unhe bahar ka channel chahiye, field nahi.

### Ek heap, har thread ka apna stack

Heap shared hota hai. Jab class load hoti hai to `score` class ke saath ek hi baar banta hai, aur dono threads usi slot ko padhte aur likhte hain. `score = 40` likhne se woh `int` usi jagah update hota hai. Har thread ke liye copy nahi banti.

Stack private hota hai kyunki har thread apne method calls track karti hai. Har call ek frame push karta hai jisme us call ke local variables rehte hain, aur method return hote hi frame gayab ho jaata hai. Worker ka `mine` worker ke stack par hai aur `main` ka `mine` main thread ke stack par hai. Naam ek hai, slot alag hai, isliye ek mein `2` likhne se doosra kabhi nahi badalta. Gehri recursion sirf usi thread ka stack badhati hai, isliye ek thread ka `StackOverflowError` doosri thread ka stack nahi bharta. Har thread ka apna program counter bhi hota hai, isliye do threads ek hi method ki alag lines par ruke ho sakte hain.

Object heap par rehta hai, chahe uska reference local hi kyun na ho. `Object box = new Object()` mein `box` stack par ek reference hai aur object heap par baitha hai. Doosri thread woh object tabhi dekhegi jab aap reference use doge, jaise kisi static field ke through. Sirf local reference apne aap doosre stack par kabhi nahi jaata.

Lambda effectively final local ki value ki copy pakadta hai. Woh aapka stack slot share nahi karta, isliye compiler us local ko capture karne se mana kar deta hai jise aap baad mein dobara assign karte ho. Agar captured value ek reference hai to copy bhi usi heap object ko point karti hai, isliye dono threads us object ke fields badal sakte hain. Isi liye shared counter ko field chahiye, local nahi.

### Happens-before: visibility ke edges

Heap share karne se hi yeh promise nahi milta ki ek thread ko doosri thread ki latest write dikhegi. Java Memory Model visibility ka promise sirf **happens-before** edges par deta hai. Is course mein jo edges chahiye, woh exact yeh hain:

- Program order: ek thread ki pehle wali action usi thread ki baad wali action se pehle happen-before hoti hai.
- Thread start: caller ne `start()` se pehle jo kuch kiya, woh nayi thread ki pehli action se pehle happen-before hota hai.
- Thread join: worker ke andar jo kuch hua, woh caller mein `join()` ke successfully return hone se pehle happen-before hota hai.
- Monitor: kisi monitor ka unlock usi monitor ke har baad wale lock se pehle happen-before hota hai. Yeh aap race wale chapter mein use karoge.
- Volatile: `volatile` field ki write usi field ki baad wali read se pehle happen-before hoti hai. `volatile` aap Atomics chapter mein seekhoge.

To `SharedScore` mein pehli thread `40` likhti hai, `main` use join karta hai, aur tabhi doosri thread start hoti hai jo `40` padh kar `100` likhti hai. Joins order aur visibility dono pakke kar dete hain, isliye print har run mein `100` hai. Join se pehle `score` padhne par purani value dikh sakti hai, kyunki write ko us read se jodne wala koi edge abhi bana hi nahi. Yaad rakho, `main` bhi ek thread hai, uska apna stack hai aur wahi shared heap hai. Worker start karne se ek stack aur judta hai. Heap ek aur nahi banta.

### Thread ki keemat kya hai

Process poore address space ki keemat deta hai. Thread ki keemat zyada tar uska stack hai. Default stack size JVM aur platform par depend karta hai, aam taur par 512 KB se 1 MB ke aas-paas hota hai, aur `-Xss` se badla ja sakta hai. Bade scale par hisaab matter karta hai: 1 MB wali 2,000 platform threads lagbhag 2,000 MB, yani kareeb 2 GB, stack space reserve karti hain, heap objects se pehle hi. Yeh reservation hai, saara ek saath commit nahi hota, lekin isi liye "har request ke liye ek thread, bina limit ke" memory khatam kar deta hai. Thread pool, jo aap is section mein aage seekhoge, is count par cap lagata hai.

| | Process | Thread |
| --- | --- | --- |
| Kya hai | Apne address space wala running program | Usi process ke andar ek execution path |
| Syntax | `ProcessBuilder` | `new Thread(...).start()` |
| Kab use karo | Alag memory aur alag crash chahiye | Kaam ko isi JVM ke objects share karne hain |
| Speed ya memory | Naya address space, start karna bhaari | Naya stack, wahi heap |
| Common pitfall | Doosre JVM mein static field dhoondhna | Local ka doosri thread par dikhne ki umeed karna |

Kaun sa chunoon? Kaam ko isi JVM ke objects share karne hain to thread use karo. Kaam ko apni memory chahiye ya doosre program ke crash se bachna hai to process start karo.

### Production trade-offs

Threads ke through share karna sasta hai, aur wahi unka risk bhi hai: ek thread shared object kharab kare to har thread ko woh kharabi dikhti hai, aur ek JVM crash sab ko khatam kar deta hai. Processes faults aur memory ko alag rakhte hain, lekin phir har shared value ko serialization aur bahar ka channel chahiye, jo slow bhi hai aur code bhi zyada hai. Zyada tar Java services ek process mein kai threads chalati hain aur alag processes sirf isolation ke liye rakhti hain, jaise untrusted code chalane wala worker.

### Failure modes aur mitigations

| Failure | Kya hota hai | Mitigation |
| --- | --- | --- |
| `join()` se pehle shared field padhna | Read ko purani value dikh sakti hai; happens-before edge abhi bana hi nahi | Print ya read `join()` ke baad karo, ya field ko lock se guard karo |
| Static field ke JVM paar jaane ki umeed | Har process ki apni copy hai, isliye value kabhi pahunchti hi nahi | File, socket ya database ke through share karo |
| Bina limit ke threads start karna | Stacks judte jaate hain, default mein lagbhag 1 MB har ek, aur memory khatam ho jaati hai | Pool se count cap karo; `-Xss` se stack size sirf zaroorat par badlo |
| Ek thread shared state kharab kar de | Process ki har thread ko woh kharabi dikhti hai | Shared mutable state chhota aur guarded rakho, jaise aage ke chapters dikhate hain |

## Example

Pehla program ek static `score` dono threads ko dikhata hai. Pehli thread `40` likhti hai. Doosri `60` jodti hai. Joins ke baad wali line guess karo.

```java SharedScore.java run
public class SharedScore {
    static int score = 0;
    public static void main(String[] args) throws Exception {
        // one static field is visible to both threads after each join
        Thread first = new Thread(() -> score = 40);
        first.start();
        first.join();
        Thread second = new Thread(() -> score = score + 60);
        second.start();
        second.join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
100
```

`score` heap par ek hi slot hai. Pehli thread `40` likhti hai. Pehla `join()` us write ko doosre `start()` se pehle visible kar deta hai. Doosri thread `40 + 60 = 100` likhti hai. Doosra `join()` print se pehle hai, isliye line har run mein `100` hai.

Doosra program ek shared `1` rakhta hai. Worker apna local `2` jodta hai. `main` apna local `3` jodta hai. Dono lines guess karo.

```java TwoStacks.java run
public class TwoStacks {
    static int shared = 1;
    static int workerLine = 0;
    public static void main(String[] args) throws Exception {
        // the worker local is a different slot from the local in main
        Thread worker = new Thread(() -> {
            int mine = 2;
            workerLine = shared + mine;
        });
        worker.start();
        worker.join();
        int mine = 3;
        System.out.println(workerLine);
        System.out.println(shared + mine);
    }
}
```

**Expected output**

```output
3
4
```

`shared` dono threads ke liye `1` hai. Worker ka `mine` uske stack par `2` hai, isliye `workerLine` `1 + 2 = 3` banta hai. `main` ka `mine` doosra slot hai jiski value `3` hai, isliye doosri line `1 + 3 = 4` hai. Dono prints `join()` ke baad hain, isliye `workerLine` pehle se likha aur visible hai.

### Dry run

`TwoStacks` ko line by line trace karo. Class load hote hi heap par `shared` `1` aur `workerLine` `0` set hota hai. `start()` worker ka stack banata hai; `start()` se pehle likhi har cheez worker ko visible hai, isliye woh `shared` ko `1` padhta hai. Uske frame mein `mine = 2` hai, woh `workerLine = 3` likhta hai, aur khatam hote hi uska stack khatam ho jaata hai. `join()` uske baad hi return hota hai, aur join wala edge `workerLine = 3` ko `main` ke liye visible kar deta hai. Phir `main` apne stack par apna `mine = 3` banata hai aur `3` aur `4` print karta hai, isi order mein, har run mein.

Try it yourself. `SharedScore` mein pehla `join()` hata do, aur doosri thread ko pehli write visible hone se pehle `score + 60` calculate karne do. Kya `100` har run mein pakka hai?

:::answer
Nahi. Pehle `join()` ke bina doosri thread purana `0` padh kar `60` likh sakti hai, aur pehli thread ka `40` uske baad bhi aa sakta hai. `start()` sirf itna promise karta hai ki `start()` se pehle ki writes nayi thread ko visible hongi. Join woh edge hai jo pehli write ko doosri read se pehle order karta hai. Dono joins program mein rehte hain taaki print `100` ho.
:::

## Common mistakes

- `new Thread(...)` ko naya process samajhna. Woh usi JVM mein doosra stack hai, heap shared hai.
- Local variable ke doosri thread ko dikhne ki umeed karna. Woh caller ke stack frame mein rehta hai.
- `join()` se pehle shared field print karna. Write hua hi na ho, ya visible na ho, dono ho sakta hai.
- Lambda capture ko shared stack slot samajhna. Woh effectively final local ki value copy karta hai.
- Do JVM processes ke beech ek static field dhoondhna. Har process class ki apni copy load karta hai.
- Bina limit ke threads start karna aur bhool jaana ki har stack memory reserve karta hai.

## Summary

- **Address space.** Process apni memory doosre processes se alag rakhta hai, aur `Thread.start()` naya process nahi maangta.
- **Shared heap.** Static field ek hi baar banta hai, isliye JVM ki har thread wahi `SharedScore.score` slot padhti hai.
- **Private stack.** Har thread ke locals uske apne frames mein rehte hain, chahe do locals ka naam `mine` hi kyun na ho.
- **Happens-before.** `start()` se pehle ki writes nayi thread ko visible hoti hain, aur successful `join()` worker ki writes ko uske baad visible kar deta hai.
- **Keemat.** Thread ki keemat zyada tar uska stack hai, aam taur par 512 KB se 1 MB, isliye bade scale par thread count par cap chahiye.

Agla chapter Thread aur Runnable hai. Wahan `start`, `run` aur `join` teen alag calls hain, aur thread states ke exact naam milte hain.

## Practice

1. Ek program mein `static int visits = 7` hai. Worker thread `visits += 5` karta hai, `main` use join karta hai, phir `main` `visits += 3` karke print karta hai. Kya print hoga, aur kaun sa edge use pakka karta hai?

:::answer
`15` print hoga, kyunki `7 + 5 + 3 = 15` hai. Worker ki write `join()` ke return hone se pehle happen-before hoti hai, isliye `main` `3` jodne se pehle `12` padhta hai, purana `7` nahi. Join ke bina `main` `7` padh sakta tha aur final value `10` ya `12` ho sakti thi, is par depend karke ki aakhri write kiski thi.
:::

2. Wahi program ek saath do baar launch hota hai, do JVM processes ke roop mein. Ek process apna `visits` `50` set karta hai. Doosra process `visits` ke liye kya print karega, aur kyun?

:::answer
Woh apni value print karega, is example mein `7` se shuru hone wali, kabhi `50` nahi. Har process ka apna address space hai aur class ki apni copy hai, isliye static field har JVM mein alag slot hai. Number share karne ke liye file, socket ya database chahiye hoga.
:::

## Interview Q&A

:::qa
Thread.start() kya banata hai, process ya thread?
---
Woh pehle se chal rahe JVM process ke andar ek thread banata hai, apne stack ke saath aur shared heap ke saath. Naya address space nahi banta. Naya process `ProcessBuilder` se aata hai, `Thread.start()` se nahi.
:::

:::qa
Static field kahan rehta hai, aur local variable kahan rehta hai?
---
Static field heap par class ke saath rehta hai, isliye process ki har thread wahi slot dekhti hai. Local us thread ke stack frame mein rehta hai jo method chala rahi hai, isliye ek naam wale do locals do variables hain. Doosri thread local ki value tabhi dekhti hai jab woh kahin shared jagah store ho jaye.
:::

:::qa
Successful join() memory ke baare mein kya guarantee deta hai?
---
Worker ne jo kuch kiya, woh caller mein `join()` ke return hone se pehle happen-before hota hai. Isliye `join()` ke baad `main` ko worker ki writes dikhna pakka hai. Wahi read `join()` se pehle purani value dikha sakti hai, isliye dependent prints join ke baad jaate hain.
:::

:::qa
Lambda local variable ko kaise capture karta hai?
---
Woh effectively final local ki value ki copy pakadta hai, stack slot khud nahi. Isliye worker caller ke frame mein wapas nahi likh sakta. Agar copy ek reference hai to dono threads phir bhi usi heap object ko point karti hain aur uske fields badal sakti hain.
:::

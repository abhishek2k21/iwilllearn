---
title: "Locks"
slug: locks
section: java-concurrency
description: "ReentrantLock lock aur unlock maangta hai. finally unlock bhoolne se bachata hai. Same thread har lock ka unlock karti hai."
tags: ["reentrant-lock", "unlock", "hold-count"]
code: java
template: concept
interview:
  prompt: "A method locks a ReentrantLock, throws, and every later request hangs; a nested call locks twice and unlocks once. In 90 seconds: how do you use this lock safely and when is it better than synchronized?"
  junior: "ReentrantLock is advanced synchronized, we call lock at start and unlock at end of method. Fair lock means first thread always gets it, and tryLock also follows fair queue, so starvation cannot happen."
  senior: "Synchronized releases automatically, even on exception; ReentrantLock releases only on unlock, so lock goes before the try and unlock in finally, or one exception leaks it and all waiters hang. Reentrancy is counted: locking twice needs 2 unlocks, freeing only at hold count 0, and unlocking without holding throws IllegalMonitorStateException. In return: tryLock, timed and interruptible waiting, fairness, multiple conditions. A fair lock serves the longest waiter at throughput cost; plain tryLock barges even then, timed tryLock respects the queue, and two locks still need one global order."
---

## Why it matters

Storeroom ki chaabi socho, jo ek samay par sirf ek bande ke paas ho sakti hai; baaki bahar intezaar karte hain. Khud band hone wala darwaza chaabi wapas kar deta hai, lekin manual chaabi aapko khud wapas karni padti hai. `ReentrantLock` wahi manual chaabi hai, use maangne ke extra options ke saath.

`synchronized` block khatam hote hi monitor apne aap chhod deta hai, exception par bhi. `ReentrantLock` extra taakat deta hai, jaise bina intezaar lock try karna, lekin zimmedari bhi aapki hai: ek `unlock()` bhool jao to baaki har thread hamesha intezaar karegi. Interviewer poochta hai ki `unlock()` `finally` mein kyun hota hai, hold count aur fair flag kya promise karte hain. Asli job mein ek bhoola `unlock()` poori request queue rok deta hai.

## Definition

`synchronized` ko woh darwaza samjho jo aapke guzarne par khud lock aur unlock ho jaata hai. `ReentrantLock` ek chaabi hai jo aap lete ho aur khud wapas karni padti hai. Java ke shabdon mein yeh ek **explicit lock** hai: aap use `lock()` se lete ho aur `unlock()` se chhodte ho. Ek hi thread chaabi ek se zyada baar le sakti hai; har `lock()` **hold count** badhata hai aur har `unlock()` use ghatata hai, aur lock doosri thread ke liye tabhi khaali hota hai jab count zero ho jaye. Chhota example: do `lock()` calls aur ek `unlock()` count ko `1` par chhod dete hain, isliye lock abhi bhi pakda hua hai.

## How it works

### lock, try, finally, unlock

Standard shape: `lock.lock()`, shared update `try` mein, `lock.unlock()` `finally` mein. `finally` sajawat nahi hai: body throw kare aur `unlock()` normal flow mein ho to woh skip hoga, count zero se upar rahega, aur agli thread hamesha intezaar karegi. `finally` se unlock har raaste par chalta hai. Order bhi matter karta hai: pehle acquire, phir `try`. `lock()` `try` ke andar throw kare to `finally` woh lock unlock karega jo liya hi nahi tha.

`unlock()` sirf pakde hue thread call kar sakti hai; doosri thread par `IllegalMonitorStateException` aata hai. Counts balance rakho: har `lock()` ke liye ek `unlock()`, har raaste par. `LockAdds` `100` ke baad `isLocked()` se `false` print karta hai, matlab koi thread lock nahi pakde hue hai.

Memory ka rule monitors jaisa hi hai: ek `unlock()` usi `ReentrantLock` ke agle successful `lock()` se pehle happen-before hota hai. Pehli thread ne apne hold ke andar jo likha, woh doosri thread ko uske `lock()` ke return hote hi visible ho jaata hai. Poora read-modify-write ek hi hold ke andar rakho, bilkul `synchronized` ki tarah.

### Hold count aur reentrancy

`getHoldCount()` sirf current thread ke holds batata hai, doosri threads ke nahi. `isLocked()` batata hai koi bhi thread pakde hue hai ya nahi; `isHeldByCurrentThread()` sirf caller ke baare mein. Reentrancy se lock pakdi method doosri method ko call kar sakti hai jo wahi lock leti hai: andar wala `lock()` self-deadlock ke bajaye count badhata hai, aur har method apna `unlock()` apne `finally` mein rakhti hai. `synchronized` bhi reentrant hai; yeh sirf count dikhata hai.

### tryLock, fairness, aur interruptible wait

`lock()` jitna lage utna intezaar karta hai aur intezaar ke dauran interrupts ko ignore karta hai; interrupt flag set ho jaata hai, lekin intezaar chalta rehta hai. Teen variants ise badalte hain:

- `tryLock()` kabhi intezaar nahi karta: lock turant mile (dobara ghusna samet) to `true`, doosri thread pakde ho to `false`. `tryLock(timeout, unit)` utni der intezaar karta hai. `false` timing par depend karta hai, isliye chapter `tryLock()` sirf wahan print karta hai jahan `true` pakka hai.
- `lockInterruptibly()` `lock()` ki tarah intezaar karta hai, lekin intezaar ke dauran thread interrupt ho jaye to `InterruptedException` throw karta hai. Use tab rakho jab intezaar karti thread ko request par haar maan sakna chahiye. Us exception ko flag restore karke ya aage jaane dekar handle karo, nigal kar kabhi nahi.
- Fairness: `new ReentrantLock()` default unfair hai; nayi thread waiters se aage nikal sakti hai. `new ReentrantLock(true)` fair hai: lock sabse lambe waiter ko pehle, throughput ki keemat par. Jaal: saada `tryLock()` fair lock par bhi queue ignore karta hai; timed `tryLock(0, TimeUnit.SECONDS)` fairness ka samman karta hai.

`newCondition()` ka `Condition` `await()`/`signal()` deta hai, pichle chapter wale flag-aur-`while` discipline ke saath. Fayda: ek lock par kai conditions, isliye "khaali nahi" aur "bhari nahi" wale waiters wait set share nahi karte aur signal galat group ko nahi jaata.

### Lock ordering yahan bhi lagta hai

Explicit locks deadlock nahi hatate: A ke paas lock 1, B ke paas lock 2, aur dono doosra maangein to dono hamesha intezaar karti hain. Bachaav wahi global order hai: har thread locks ek fixed sequence mein le. Doosra bachaav `tryLock()`: doosra lock na mile to pehla chhod kar dobara try karo. Retry mein rukna ya pause random karna padta hai, warna livelock ho sakta hai.

| | `synchronized` | `ReentrantLock` |
| --- | --- | --- |
| Kya hai | Block se juda monitor, block khatam hone par chhoot-ta hai | Explicit lock object jise aap lete aur chhodte ho |
| Syntax | `synchronized (obj) { ... }` | `lock.lock(); try { ... } finally { lock.unlock(); }` |
| Kab use karo | Critical section ek block hai | `tryLock`, fairness, interruptible wait, ya kai conditions chahiye |
| Speed ya memory | JVM ka monitor, extra object nahi | Ek lock object aur queue state; fairness throughput ki keemat leta hai |
| Common pitfall | Do alag objects par synchronize karna | `finally` bhool jaana, isliye count kabhi zero hota hi nahi |

Kaun sa chunoon? Jab block wali shape fit ho to default `synchronized` rakho, kyunki release apne aap hota hai aur bhoola nahi ja sakta. `ReentrantLock` tabhi uthao jab woh feature chahiye jo `synchronized` ke paas nahi hai, aur phir har `lock()` ko `finally` mein `unlock()` ke saath jodo.

### Production trade-offs

Control ki keemat haath ka hisaab hai, sabse upar bhoola hold. Production mein bhoola lock throw nahi karta; woh chup-chaap har zarooratmand thread jama deta hai, exception se mushkil se pakda jaata hai. Scopes chhote rakho, lock pakde anjaan code mat call karo, explicit lock tabhi rakho jab koi feature majboor kare.

### Failure modes aur mitigations

| Failure | Kya hota hai | Mitigation |
| --- | --- | --- |
| `finally` ke bahar `unlock()` | Exception unlock skip karta hai; lock leak, waiters latke | `finally` mein `unlock()`, `try` se pehle acquire |
| Counts balance na hon | Do `lock()` calls, ek `unlock()`; count `1` par rehta hai aur baaki block rehte hain | Har acquire ko har raaste par ek release ke saath jodo |
| Doosri thread se `unlock()` | `IllegalMonitorStateException` aata hai | Sirf pakde hue thread se release karo; locks threads ke beech haath mein mat do |
| Ulta lock order | Dono ek-ek lock pakde ek doosre ka intezaar karti hain | Ek global order, ya chhod-kar-retry wala `tryLock` |
| Fair lock ke saath saada `tryLock()` | `tryLock()` queue se aage nikal jaata hai, woh fairness tod kar jiski keemat di thi | Jab fairness bani rehni chahiye to timed `tryLock(0, ...)` use karo |
| `lockInterruptibly()` mein nigla hua interrupt | Rukne ki request gayab ho jaati hai aur thread intezaar karti rehti hai | Interrupt flag restore karo ya exception aage jaane do |

## Example

Do threads ek `ReentrantLock` ke neeche `50` jodti hain, `unlock()` `finally` mein hai. Dono lines guess karo.

```java LockAdds.java run
import java.util.concurrent.locks.ReentrantLock;
public class LockAdds {
    static final ReentrantLock lock = new ReentrantLock();
    static int score = 0;
    public static void main(String[] args) throws Exception {
        // both adds unlock in finally, and the print is after both joins
        Thread a = new Thread(() -> add(50));
        Thread b = new Thread(() -> add(50));
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(score);
        System.out.println(lock.isLocked());
    }
    static void add(int n) {
        lock.lock();
        try {
            score += n;
        } finally {
            lock.unlock();
        }
    }
}
```

**Expected output**

```output
100
false
```

Pehli thread `50` jod kar `finally` mein chhodti hai. Doosri lock lekar, happen-before ki wajah se `50` dekh kar, `100` likhti hai. Joins prints se pehle hote hain; `isLocked()` `false` hai kyunki count zero hai. Total dono order mein `100` hai.

Ek thread lock karti hai, `tryLock()` se dobara ghusti hai, aur kadam-dar-kadam unlock karti hai. Chaaron lines guess karo.

```java HoldCount.java run
import java.util.concurrent.locks.ReentrantLock;
public class HoldCount {
    public static void main(String[] args) {
        // tryLock reenters for the holding thread, so true is certain here
        ReentrantLock lock = new ReentrantLock();
        lock.lock();
        System.out.println(lock.tryLock());
        System.out.println(lock.getHoldCount());
        lock.unlock();
        System.out.println(lock.getHoldCount());
        lock.unlock();
        System.out.println(lock.getHoldCount());
    }
}
```

**Expected output**

```output
true
2
1
0
```

Pehla `lock()` count `1` karta hai. Usi thread ka `tryLock()` dobara ghus kar `true` deta hai, count `2`. Pehla `unlock()` count `1` par laata hai, lock abhi bhi pakda hai. Doosra `0` par lock khaali karta hai. Ek `unlock()` do holds saaf nahi karta.

### Dry run

`HoldCount` sirf `main` ka counter hai: count `0` se `lock()` par `1`, `tryLock()` par `true` print karke `2`, phir `getHoldCount()` `2` print karta hai. Pehla `unlock()` count `1` (lock abhi pakda), doosra `0`. Koi doosri thread nahi, isliye koi line timing par depend nahi karti.

Try it yourself. `HoldCount` mein doosra `unlock()` hata do. Aakhri printed count kya hai, aur kya ab doosri thread lock le sakti hai?

:::answer
Aakhri printed count `1` hai, aur nahi, doosri thread use nahi le sakti. Do acquires ko do releases chahiye; ek release missing ho to count `1` par rehta hai aur lock `main` ke paas pakda rehta hai. Doosri thread ka agla `lock()` intezaar karega. Sample dono unlocks rakhta hai taaki count `0` par khatam ho.
:::

## Common mistakes

- `unlock()` ko `finally` ke bahar chhodna. Ek exception phir lock leak kar deta hai aur har waiter latak jaata hai.
- `lock()` do baar aur `unlock()` ek baar call karna. Count `1` par rehta hai aur lock kabhi khaali nahi hota.
- Us thread se `unlock()` call karna jo lock pakde hue nahi hai. Woh `IllegalMonitorStateException` throw karta hai.
- `lock()` ko `try` ke andar rakhna. Acquire throw kar de to `finally` us lock ko unlock kar deta hai jo aapne kabhi liya hi nahi tha.
- Saade `tryLock()` se fair lock ki queue ka samman expect karna. Woh aage nikal jaata hai; timed `tryLock` fairness ka samman karta hai.
- `getHoldCount()` ko doosri thread ka count samajhna. Woh sirf current thread ke holds batata hai.

## Summary

- **Explicit release.** `ReentrantLock` block khatam hone par nahi chhoot-ta; har `lock()` ko `finally` mein `unlock()` chahiye.
- **Hold count.** Pakde hue thread dobara ghus sakti hai, har acquire count badhata hai, aur lock sirf zero par khaali hota hai.
- **Happens-before.** Ek `unlock()` usi lock ke agle successful `lock()` se pehle happen-before hota hai, isliye hold ke andar ki writes visible hoti hain.
- **Extra taakat.** `tryLock()`, fairness, `lockInterruptibly()` aur kai `Condition` objects woh hain jo `synchronized` nahi kar sakta.
- **Default pasand.** Jab block fit ho to `synchronized` ko pehle chuno; explicit lock sirf us feature ke liye rakho jiski asal mein zaroorat hai.

Agla chapter Atomics hai. Wahan ek add ek step ban jaata hai, aur `volatile` apni limits dikhata hai.

## Practice

1. Ek thread ek `ReentrantLock` par `lock()` teen baar call karti hai, phir `unlock()` do baar call karti hai, aur `getHoldCount()` aur `isLocked()` print karti hai. Kya print hoga, aur kya ab doosri thread lock le sakti hai?

:::answer
`1` aur `true` print hoga. Teen acquires mein se do releases ghatane par hold count `1` bachta hai, isliye lock abhi bhi is thread ke paas pakda hai. `lock()` call karne wali doosri thread tab tak intezaar karegi jab tak teesra `unlock()` count ko `0` na kar de. Counts bilkul balance hone chahiye.
:::

2. Thread A ke paas lock 1 hai aur woh lock 2 par `tryLock()` call karti hai, jo thread B ke paas hai. Thread B phir lock 1 par `tryLock()` call karti hai. Koi block nahi hoti. Dono ke atakne se bachne ke liye har thread ko aage kya karna chahiye, aur yeh pattern kis cheez ko rok raha hai?

:::answer
Har `tryLock()` turant `false` deta hai, isliye koi thread lock pakde hue intezaar nahi karti. Jo thread fail hui use apna pakda hua lock chhodna chahiye, thodi der rukna chahiye, aur dono ko ek hi global order mein dobara lene ki koshish karni chahiye. Yeh deadlock ko rokta hai, woh ghaira jahan har thread ek lock pakde hue doosre ka hamesha intezaar karti hai. Rukna matter karta hai: ek saath dobara try karne se uske bajaye livelock ho sakta hai.
:::

## Interview Q&A

:::qa
ReentrantLock synchronized se kaise alag hai?
---
`synchronized` block khatam hone par apna monitor apne aap chhod deta hai, exceptions par bhi. `ReentrantLock` sirf tab chhoot-ta hai jab aap `unlock()` call karo, isliye use `finally` mein rehna padta hai. Badle mein woh `tryLock`, fairness, interruptible wait aur kai conditions deta hai, jo `synchronized` nahi kar sakta.
:::

:::qa
Hold count aapko kya batata hai?
---
`getHoldCount()` current thread ki us lock par bina jode `lock()` calls ginta hai. Lock doosri threads ke liye tabhi khaali hota hai jab count zero ho jaye. Woh doosri threads ke baare mein kuch nahi batata; `isLocked()` jawab deta hai ki koi use pakde hue hai ya nahi.
:::

:::qa
Fairness aur tryLock exact kya promise karte hain?
---
Fair lock, `new ReentrantLock(true)`, lock sabse lambe samay se intezaar karte thread ko deta hai, kuch throughput ki keemat par; default unfair lock naye aane walon ko aage nikalne deta hai. `tryLock()` kabhi intezaar nahi karta aur doosri thread ke lock pakde hone par `false` deta hai. Saada `tryLock()` fair lock par bhi aage nikal jaata hai, jabki timed `tryLock` queue ka samman karta hai.
:::

:::qa
Do explicit locks ke saath deadlock kaise rokte ho?
---
Har thread mein locks ko ek global order mein lo, taaki intezaar ka ghaira ban hi na sake. Ya phir doosre lock ke liye `tryLock()` use karo aur fail hone par pehla chhod kar dobara try karo, taaki koi thread pakde hue intezaar na kare. Us retry ko rukna padta hai, warna threads livelock kar sakti hain.
:::

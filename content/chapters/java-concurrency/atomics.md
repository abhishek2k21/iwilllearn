---
title: "Atomics"
slug: atomics
section: java-concurrency
description: "addAndGet 50 aur 50 ko 100 banata hai. compareAndSet jo 0 expect kare, value 100 hone ke baad fail hota hai."
tags: ["atomic", "compare-and-set", "volatile"]
code: java
template: concept
interview:
  prompt: "Two threads increment a volatile counter 50 times each and the total keeps landing below 100, and a compareAndSet that returns false is being ignored. In 90 seconds: what do you use and why does volatile not save you?"
  junior: "Volatile means latest value is visible to all threads, so increment on volatile counter is thread safe. AtomicInteger is just faster version, and if compareAndSet returns false we can ignore because value will update next time."
  senior: "Volatile gives visibility, but increment is load, add, store, so two threads read the same old value and one update is lost. AtomicInteger addAndGet runs a compare-and-set loop: read, add, swap only if unchanged, retry if another thread won, so 50 plus 50 ends at 100 without a monitor. A false compareAndSet means the expected value was stale and nothing stored, so I re-read and retry. Two atomics are not one atomic pair; I swap one immutable object, and add a stamp for the ABA case. Heavy contention can spin the retry loop, the trade-off against a lock."
---

## Why it matters

Counter par ek token counter socho jahan har visitor ko agla number lena hai, chahe kai log ek saath aa jayen. Yaad se ek-ek karke number dene par do logon ko ek hi number mil sakta hai. Atomic counter agla number lena ek indivisible step bana deta hai, isliye koi increment kho nahi jaata.

`synchronized` poora block ek waqt par ek thread ko deta hai, jo sirf ek number update karne ke liye zaroorat se zyada bhaari pad sakta hai. `AtomicInteger` wahi read, add, aur write bina monitor lock ke ek atomic step mein karta hai. Interviewer aksar isko `volatile` se mix karke poochta hai kyunki dono latest value dikhane ki baat karte hain. Asli job mein jab do requests ek shared counter badhati hain, to `volatile` par likha `++` ek request ka update kho sakta hai.

## Definition

Ek board socho jisme ek number likha hai. Aap clerk se kehte ho: number tabhi badlo jab board par abhi bhi wahi number ho jo maine abhi padha tha. Bas yahi poora idea hai.

**Atomic update** ka matlab hai kisi variable ki nayi value ya to poori tarah update ho jaye, ya bilkul na ho—beech ka aadha-adhoora state kabhi dikhai na de. English mein is step ko **compare-and-set (CAS)** kehte hain. `AtomicInteger` ek `int` rakhta hai aur use isi step se badalta hai: `addAndGet(50)` tab tak retry karta hai jab tak woh dekhi hui value ko `value + 50` se replace na kar de. Chhota example: agar value pehle se `100` ho aur `compareAndSet(0, 50)` abhi bhi `0` expect kare, to call `false` return karti hai aur `100` waisa hi rehta hai.

## How it works

### addAndGet andar loop hai

`addAndGet()` bahar se ek call dikhta hai, lekin andar ek loop chalata hai: woh current value padhta hai, usme delta jodta hai, aur `compareAndSet` se purani value ko nayi se badalne ki koshish karta hai. `compareAndSet` tabhi likhta hai jab slot mein abhi bhi wahi value ho jo abhi padhi gayi thi. Agar do threads dono `0` dekhein, to sirf ek swap `50` likh paayega; doosra swap fail hoga, nayi value `50` padhega, aur retry mein `100` likh kar jeet jaayega. Isi liye `AtomicAdds` ka total thread order par depend nahi karta, halanki `main` ko phir bhi dono `join()` ke baad hi `get()` print karna hota hai taaki print jaldi chalkar `0` ya `50` na dekh le.

`compareAndSet` se `false` aana koi error ya crash nahi hai—iska matlab bas itna hai ki kisi aur ne beech mein value badal di, isliye aapki nayi value store nahi hui. `addAndGet` yeh retry khud sambhalta hai, jabki `CasScore` retry nahi karta taaki failure saaf dikhe: pehli call `0` ko `100` bana kar `true` deti hai, aur doosri call phir `0` expect karti hai jabki slot `100` ho chuka hai, isliye `false` aata hai aur `get()` `100` hi rehta hai (failed call `50` nahi likhti).

### volatile latest value dikhata hai, increment nahi bachata

Ek `volatile` write usi variable ki baad wali `volatile` read se pehle happen-before hoti hai. Agar writer `ready = true` set kare aur reader baad mein `ready` padhe, to reader ko `true` dikhega aur us `volatile` write se pehle ki saari writes bhi visible ho jaayengi. Yeh visibility (publication) ki guarantee hai, compound increment ki nahi.

`volatile int score; score++` ab bhi load, add, aur store teen steps mein hi toot-ta hai. Do threads ek saath `0` load karke dono `1` store kar sakti hain, aur `volatile` ek store ko doosre se overwrite hone se nahi bachata. Isliye aisa flag jise ek thread likhe aur baaki padhein `volatile` ho sakta hai, lekin agar kai threads ek counter ko badhati hain to `AtomicInteger` chahiye.

### Ek variable, ek kahani

Do alag `AtomicInteger` objects mil kar ek atomic transaction nahi bante: pehle price aur phir quantity badalne ke beech ka state doosri thread ko dikh sakta hai. Agar dono numbers ko ek saath atomic roop se badalna ho, to dono ko ek object mein rakh kar uska reference ek `AtomicReference` se swap karna padta hai (yeh chapter us class ko run nahi karta; yahan mukhya baat yeh hai ki atomic boundary ek single variable par hoti hai).

`get()` latest value deta hai, aur `addAndGet()` us thread ke increment ke baad ki nayi value return karta hai. Sample har thread ke return ko ignore karke dono `join()` ke baad `get()` print karta hai taaki dono updates jud kar `100` dikhein. `compareAndSet(expect, update)` tab `true` dekar `update` store karta hai jab current value `expect` se match kare; match na hone par `false` deta hai aur slot waisa hi rehta hai.

| | volatile | AtomicInteger | synchronized |
| --- | --- | --- | --- |
| Kya hai | Ek read ya ek write ko publish karna | Ek variable ka CAS | Ek block ko guard karta monitor |
| Syntax | `volatile int ready` | `score.addAndGet(50)` | `synchronized (lock) { ... }` |
| Kab use karo | Ek writer flag likhe, baaki padhein | Kai threads ek counter badlen | Kai fields ek saath badalne hon |
| Speed ya memory | Ek variable, koi loop nahi | Swap haare to retry loop | Threads monitor ke liye rukti hain |
| Common pitfall | `++` ko atomic maan lena | Do atomics ko ek transaction maan lena | Slow kaam ke time lock pakde rehna |

Kaun sa chunoon? Flag publish karna ho to `volatile`, ek shared counter ho to `AtomicInteger`, aur kai fields ek saath badalne hon to `synchronized`. Teeno ek doosre ka kaam nahi karte.

### ABA problem: value wahi, history alag

CAS sirf current value check karta hai. Agar value A se B ho aur phir A par wapas aa jaye, to A expect karne wala CAS succeed ho jata hai aur use pata hi nahi chalta ki beech mein kuch hua tha. Yahi **ABA problem** hai. Plain counter mein yeh aam taur par nuksan nahi karta, kyunki wahan sirf number matter karta hai. Asli dikkat reference mein aati hai: ek node hat sakta hai, badal sakta hai, aur wapas aa sakta hai, aur purana CAS us structure par likh deta hai jo ab woh raha hi nahi jo usne padha tha.

`AtomicStampedReference` isko reference ke saath ek `int` stamp jod kar theek karta hai. Iska `compareAndSet(expectedRef, newRef, expectedStamp, newStamp)` tabhi succeed hota hai jab dono match karein, aur har successful change stamp ko aage badha deta hai, isliye stamp `0` wala A aur stamp `2` wala A ek nahi hote. `AtomicMarkableReference` iska chhota bhai hai: stamp ki jagah ek boolean mark, jo tab kaafi hai jab sirf "chhua gaya ya nahi" jaanna ho.

Do failure modes phir bhi bachte hain. Bahut zyada contention mein kai threads ek hi CAS ko retry karti rehti hain, to CPU kaam ki jagah spin mein kharch hota hai; aise hot counter ke liye jahan sirf lagbhag total chahiye, `LongAdder` updates ko alag cells mein baant deta hai aur `sum()` unhe jod deta hai, lekin woh sum ek atomic snapshot nahi hota. Aur CAS fairness bhi nahi deta: ek badkismat thread kai rounds lagatar haar sakti hai, jo lock ki queue rok deti hai.

## Example

Do threads `addAndGet(50)` call karti hain. `main` unhe `join` karke value print karta hai. Line guess karo.

```java AtomicAdds.java run
import java.util.concurrent.atomic.AtomicInteger;
public class AtomicAdds {
    public static void main(String[] args) throws Exception {
        // addAndGet is one atomic step, and the print is after both joins
        AtomicInteger score = new AtomicInteger(0);
        Thread a = new Thread(() -> score.addAndGet(50));
        Thread b = new Thread(() -> score.addAndGet(50));
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(score.get());
    }
}
```

**Expected output**

```output
100
```

Ek call `0` ko `50` karti hai. Doosri `50` ko `100` karti hai, chahe dono ne shuru mein `0` dekha ho. Jo pehle swap haar jati hai woh retry karke jeet ti hai. `join` print ko itna late karta hai ki dono dikhein. Kaun pehle chali, line `100` hi rehti hai.

`compareAndSet(0, 100)` pehle chalti hai. Phir `compareAndSet(0, 50)`. Teesri line value hai. Teen lines guess karo.

```java CasScore.java run
import java.util.concurrent.atomic.AtomicInteger;
public class CasScore {
    public static void main(String[] args) {
        // the second compareAndSet expects 0 after the value is already 100
        AtomicInteger score = new AtomicInteger(0);
        System.out.println(score.compareAndSet(0, 100));
        System.out.println(score.compareAndSet(0, 50));
        System.out.println(score.get());
    }
}
```

**Expected output**

```output
true
false
100
```

`true` ka matlab expect match hua aur `100` store hua. `false` ka matlab slot ab `0` nahi hai. Failed call `50` nahi likhti. Teesri line `100` hai. Yeh file ek thread pe hai, isliye order fixed hai. Retry chahiye to nayi value padho aur call dubara karo. Sample failure chhupata nahi.

Value `A` par wapas aa gayi hai, lekin stamp aage badh chuka hai. Teen lines guess karo.

```java StampedCas.java run
import java.util.concurrent.atomic.AtomicStampedReference;
public class StampedCas {
    public static void main(String[] args) {
        // A -> B -> A, but the stamp moved 0 -> 1 -> 2
        AtomicStampedReference<String> ref = new AtomicStampedReference<>("A", 0);
        ref.compareAndSet("A", "B", 0, 1);
        ref.compareAndSet("B", "A", 1, 2);
        System.out.println(ref.compareAndSet("A", "C", 0, 3));
        System.out.println(ref.getReference());
        System.out.println(ref.getStamp());
    }
}
```

**Expected output**

```output
false
A
2
```

Aakhri `compareAndSet` stamp `0` ke saath `A` expect karta hai. Reference match karta hai, stamp nahi karta, isliye `false` print hota hai aur `C` store nahi hota. Plain `AtomicReference` yahan `true` keh deta. Stamp hi woh cheez hai jo is round trip ko yaad rakhta hai.

Khud try karo. `CasScore` ki doosri call `compareAndSet(100, 50)` ho. `false` ki jagah kya aayega, aur aakhri `get` kya hoga?

:::answer
Doosri line `true` hogi. Expect `100` ab slot se milta hai, isliye update `50` store hota hai. Aakhri `get` `50` hoga. Purani file `0` expect karti hai, isliye wahan `false` aur `100` hain. Failed call likhti nahi. Match wali call likhti hai.
:::

## Common mistakes

- `volatile` pe `++` likh kar use atomic kehna. Woh ab bhi load aur store hai.
- `false` `compareAndSet` ko ignore karna. Value badal chuki hai, aur aapka update laga nahi.
- Do `AtomicInteger` update karke us pair ko ek atomic action kehna.
- `addAndGet` ke baad `join` chhod dena aur caller se jaldi `get` print karna.
- `addAndGet` ki return value ko total samajhna. Woh us call ke baad ki value hai, dono threads ka end nahi.

- Aise reference par CAS par bharosa karna jo apni purani value par wapas aa sakta hai. Yeh ABA hai; history matter kare to stamp lagao.

## Summary

- **Ek step.** `addAndGet` dekhi hui value ko nayi value se tab tak badalta hai jab tak swap na jeete.
- **Do adds.** `50` ki do calls `100` print karti hain, kyunki haara hua swap retry karta hai.
- **false.** Jo `compareAndSet` expect se match na kare woh likhta nahi. `CasScore` `100` pe rukta hai.
- **volatile.** Woh ek write ko baad ki read tak dikhata hai. Woh `++` ko atomic nahi banata.
- **Ek variable.** Do atomic fields ek transaction nahi hain. Print `join` ke baad hai.

Agla chapter ExecutorService hai. Wahan pool task leta hai, aur `Future` result ka wait karta hai.

## Practice

1. Teen threads `0` se shuru hue `AtomicInteger` par `addAndGet(30)`, `addAndGet(40)`, aur `addAndGet(-10)` call karti hain. Teeno joins ke baad `get()` kya print karega, aur order kyun matter nahi karta?

:::answer
`60`, kyunki 30 + 40 - 10 = 60. Har call tab tak retry karti hai jab tak uska delta exactly ek baar na lag jaye, isliye na koi update khota hai na do baar gina jata hai. Joins pakka karte hain ki print se pehle teeno khatam ho gayi hain.
:::

2. Ek reference mein stamp `5` ke saath `"X"` hai. Doosri thread use stamp `6` ke saath `"Y"` karti hai, phir stamp `7` ke saath wapas `"X"` kar deti hai. Ab aapka `compareAndSet("X", "Z", 5, 8)` chalta hai. Yeh kya return karega, aur kya store hoga?

:::answer
Yeh `false` return karega aur kuch store nahi karega. Reference phir `"X"` hai, lekin stamp `7` hai, expected `5` nahi. Stamp ke bina yeh ABA round trip aisa lagta jaise kuch badla hi nahi.
:::

## Interview Q&A

:::qa
AtomicInteger ka addAndGet andar kya karta hai?
---
Woh current value padhta hai, delta jodta hai, aur compare-and-set se purani value ko nayi se badalta hai. Koi aur beech mein jeet jaye to swap fail hota hai aur loop nayi value se dubara try karta hai. Aapko ek call dikhti hai. Do threads `50` jod kar `100` pe rukti hain.
:::

:::qa
compareAndSet false hone ka matlab kya hai?
---
Slot woh value nahi hai jo aapne expect ki. Call update store nahi karti, aur exception bhi nahi deti. `CasScore` mein doosri call `0` expect karti hai jab value `100` hai, isliye `false` aata hai aur `get` `100` rehta hai. Retry ke liye nayi value padh kar call dubara karo.
:::

:::qa
volatile increment ko atomic kyun nahi banata?
---
`volatile` ek write ko usi variable ki baad wali read se pehle happen-before banata hai. `++` load, add, aur store hai. Do threads dono purana number padh sakti hain aur dono wahi naya number likh sakti hain. Flag publish karne ke liye `volatile` theek hai. Shared counter ke liye `AtomicInteger` chahiye.
:::

:::qa
Do AtomicInteger ek saath update karna atomic kyun nahi hai?
---
Har object apni value ko alag step mein badalta hai. Pehli update dikh sakti hai jab doosri abhi purani ho. Dono numbers ek kahani hon to ek object banao aur uska reference ek swap se badlo. Is chapter ka sample ek hi counter hai.
:::

:::qa
ABA problem kya hai, aur stamp use kaise theek karta hai?
---
Value A se B hokar wapas A ho jati hai, to A expect karne wala CAS bina jaane succeed ho jata hai ki beech mein kuch hua tha. `AtomicStampedReference` value ke saath ek stamp jodta hai jo har change par aage badhta hai, isliye purane stamp wala A ab match nahi karta. `StampedCas` mein value phir `A` hai lekin stamp `2` hai, isliye purana CAS `false` print karta hai.
:::

Interview mein aise bolo: "CAS tab tak retry karta hai jab tak padhi hui value wahi na mile. `volatile` sirf publish karta hai, `++` ko atomic nahi banata. Reference purani value par wapas aa sakta ho to main stamp lagata hoon, taaki ABA swap ko dhokha na de sake."

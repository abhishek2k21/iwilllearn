---
title: "Deadlock aur livelock"
slug: deadlock-and-livelock
section: java-concurrency
description: "Deadlock waits ka circle hai. Ek lock order use todta hai. Livelock mein threads chalti rehti hain aur kaam aage nahi badhta."
tags: ["deadlock", "livelock", "lock-order"]
code: java
template: concept
interview:
  prompt: "Two transfer threads lock account A then B and B then A, and the service hangs forever; a tryLock retry version keeps both threads busy but no transfer completes. In 90 seconds: name both failures and fix them."
  junior: "This is deadlock because threads are stuck, and adding tryLock with immediate retry will solve it. If threads keep retrying they will eventually get both locks, and JDK will detect cycle and release one lock automatically."
  senior: "The hang is deadlock, a circle of waits needing mutual exclusion, hold-and-wait, no preemption, and circular wait; the JDK does not order locks for you. I impose one global order by account id, so every thread takes first then second, and never call a listener I do not control while holding a lock. tryLock breaks hold-and-wait by releasing the first lock, but immediate retry in step creates livelock, running without progress, so retries need timeout, random backoff, and a bound. I find a live one via jstack or ThreadMXBean.findDeadlockedThreads, checking the 2 lock owners."
---

## Why it matters

Ek tang corridor mein do log socho, har ek woh darwaza pakde hai jisse doosre ko guzarna hai. Koi aage nahi badh sakta, aur baar-baar side hona bhi fail ho sakta hai agar dono ek doosre ki nakal karte rahen. Pehla atka hua pattern deadlock hai; doosra, busy lekin bina progress wala, livelock hai.

Jab do threads do locks ko ulte order mein leti hain, to dono ek doosre ka intezaar karti reh jaati hain aur `join()` kabhi return nahi hota. Build aise program par atak jaayega, isliye ulta order yahan run nahi kiya gaya hai. Interviewer aksar is cycle, lock ordering, aur deadlock vs livelock ka farak poochta hai. Asli job mein do services transfer ke dauran accounts lock karti hain, aur har request locks ko ek hi fixed order mein leti hai taaki poori queue hamesha ke liye jam na ho.

## Definition

Ek one-lane bridge par do trucks socho, dono aadhe paar pahunche hue. Na koi aage badh sakta hai, na koi peeche hatne ko taiyaar hai. Locks bhi aise hi deadlock karte hain jab har thread woh pakde ho jo doosre ko chahiye.

**Deadlock** waits ka ek aisa circle hai jisme har thread woh lock hold karti hai jo agli thread ko chahiye, aur koi bhi `unlock` nahi chal paata kyunki har thread agle lock ki call par ruki hai—English mein ise **circular wait** kehte hain. Ek fixed order (hamesha pehle `first`, phir `second`) is circle ko tod deta hai kyunki koi bhi thread baad wala lock pakad kar pehle wale lock ka intezaar nahi karti. Chhota example: dono threads yahi order follow karke `50` jodti hain, aur `join()` ke baad `100` print hota hai.

## How it works

### Circle tab banta hai jab order ulta ho

Maan lo Thread A ne `first` hold kiya hai aur `second` ka wait kar rahi hai, jabki Thread B ne `second` hold kiya hai aur `first` ka wait kar rahi hai. Dono apne bahar wale `synchronized` block ke andar atki hain, isliye pehla lock kabhi release nahi hota aur `join()` dono par wait karta rehta hai. JDK aapke `new` se banaye do objects ka koi order khud tay nahi karta—order aapko khud chunn-na hota hai aur har jagah usi ko follow karna hota hai. `SameLockOrder` mein dono threads pehle `first` aur phir `second` lock karti hain: agar ek thread `first` le chuki hai, to doosri `first` par wait karti hai jab tak pehli `second` lekar `50` jode aur dono blocks se bahar aa kar locks release na kar de.

Ulta nest (ek jagah `second` ke andar `first`) is runnable file mein nahi rakha gaya hai kyunki woh deadlock hokar build ko rok dega.

### Chaar shartein, ek practical tod

Deadlock tabhi ho sakta hai jab chaar shartein ek saath poori hon: **mutual exclusion** (ek waqt par ek thread lock rakhe), **hold and wait** (ek lock pakad kar doosre ka wait kare), **no preemption** (koi bahar se lock chheen na sake), aur **circular wait** (har thread agli thread ka lock chahe). Sabhi threads mein ek hi lock order rakhne se circular wait toot jaata hai. `tryLock()` se hold-and-wait toda ja sakta hai—doosra lock na mile to pehla chhod do—lekin agar dono threads ek saath baar-baar lock chhod kar retry karein to woh livelock ban sakta hai (yeh loop yahan run nahi kiya gaya kyunki iska khatam hona timing par depend karta hai).

Nested `synchronized` blocks ant mein ulte order mein release hote hain: pehle `second` chhoot-ta hai, phir `first`, aur dono threads isi order mein release karti hain. Reentrancy yahan deadlock nahi banati kyunki wahi thread `first` dubara le sakti hai; deadlock ka circle do threads ke beech banta hai.

### Livelock chalta rehta hai, aage nahi badhta

**Livelock** mein threads park ya block nahi hotin, balki ek doosre ko rasta dene ke chakkar mein lagataar side hatt-ti rehti hain—CPU core busy rehta hai par kaam aage nahi badhta. `PoliteOnce` is situation ko ek thread par dikhata hai: dono flags `true` se shuru hote hain, ek baar side hatna count hota hai, `aYields` `false` ho jaata hai, aur program `done` print kar deta hai. Agar `aYields` loop mein `true` hi rehta, to count badhta rehta aur `done` kabhi nahi aata.

**Starvation** teesri problem hai, jahan ek thread runnable ya waiting rehti hai jabki baaki threads baar-baar usse pehle lock le leti hain; fair `ReentrantLock` is starvation ko kam karne mein madad karta hai. Seedhe shabdon mein: deadlock hamesha ka wait hai, livelock bina progress ke hilna-dulna hai, aur starvation ek thread ka peechhe chhoot jaana hai jabki baaki aage badh rahi hon.

| | Deadlock | Livelock | Starvation |
| --- | --- | --- | --- |
| Kya hai | Waits ka circle, koi unlock nahi chalta | Threads hat-ti rehti hain | Ek thread lock haarti rehti hai |
| Syntax | Ulta `synchronized` nest | Dono flags hamesha yield karein | Unfair lock, busy contenders |
| Kab use karo | Kabhi nahi; ek lock order rakho | Ek baar hato, backoff ke saath | Fair lock ise kam kar sakta hai |
| Speed ya memory | Threads parked, `join` wapas nahi aata | Core busy, progress nahi | Baaki aage badhte hain, ek rukti hai |
| Common pitfall | Lock order kismat par chhodna | Bina rukne wala polite retry | Wait ka matlab fairness maan lena |

Kaun sa chunoon? Do locks hon to har thread pehle `first`, phir `second`. Hatna ho to ek baar hat kar flag false karo, taaki `done` aa sake.

### Asli code mein deadlock dhoondhna aur todna

Atke hue process ka ilaaj andaze se nahi, jaanch se hota hai. `jstack` ka thread dump har thread ko, uske pakde hue lock ko, aur jis lock ka woh wait kar rahi hai use dikhata hai, isliye circle naam ke saath dikh jata hai. Code mein `ThreadMXBean.findDeadlockedThreads()` un threads ki ids deta hai jo monitor ya ownable-synchronizer cycle mein hain, jinhe health check log kar sakta hai. Dono tools kuch theek nahi karte; woh bas batate hain ki kaun se do orders takraye.

Rokne ke ek se zyada tareeke hain. Locks ko kisi stable key se order karo, jaise account id, taaki ulte direction ke transfers bhi ek hi sequence mein lock karein. Ids barabar ho sakti hon to us tie ke liye alag rule chahiye, kyunki identity hash codes ke unique hone ki guarantee nahi hoti. Ya timeout ke saath `tryLock` use karo: doosra lock na mile to pehla chhodo, thodi random der ruko, aur phir try karo. Random hissa zaroori hai, kyunki ek hi taal mein retry karne wali do threads bilkul upar wala livelock hai. Lock ka scope chhota rakhna bhi madad karta hai: lock pakde hue woh code kabhi mat chalao jo aapke control mein nahi hai, jaise koi listener, kyunki woh apne locks lene ki koshish kar sakta hai.

## Example

Dono threads pehle `first` aur phir `second` lock karti hain, `50` jodti hain, aur `main` print karta hai. Line guess karo. Ulta order chalta nahi.

```java SameLockOrder.java run
public class SameLockOrder {
    static final Object first = new Object();
    static final Object second = new Object();
    static int score = 0;
    public static void main(String[] args) throws Exception {
        // both threads lock first, then second, so the adds can finish
        Thread a = new Thread(() -> add(50));
        Thread b = new Thread(() -> add(50));
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(score);
    }
    static void add(int n) {
        synchronized (first) {
            synchronized (second) {
                score += n;
            }
        }
    }
}
```

**Expected output**

```output
100
```

Jo thread pehle `first` leti hai woh `second` bhi leti hai, `50` jodti hai, aur dono blocks chhodti hai. Doosri tab `first` leti hai. Koi thread `second` pakad kar `first` ka wait nahi karti. Dono `join` ke baad `100` dikhta hai. Ulta nest is method mein likha hi nahi gaya.

Picture ek aside ginti hai, yield rokti hai, aur `done` print karti hai. Dono lines guess karo.

```java PoliteOnce.java run
public class PoliteOnce {
    public static void main(String[] args) {
        // one step aside, then stop yielding so the work can finish
        boolean aYields = true;
        boolean bYields = true;
        int asides = 0;
        if (aYields && bYields) {
            asides += 1;
            aYields = false;
        }
        System.out.println("aside " + asides);
        System.out.println("done");
    }
}
```

**Expected output**

```output
aside 1
done
```

`asides` `1` hota hai aur `aYields` false ho jata hai. Agli line `done` hai. Yeh do threads nahi hain. Yeh woh kahani hai jisme ghumta hua yield hata diya gaya hai. Flags true chhod kar loop lagana livelock hota. File use chalti nahi.

Do transfers ulte directions mein chalte hain, 30 ek taraf aur 10 wapas. Dono lines guess karo.

```java OrderedTransfer.java run
public class OrderedTransfer {
    static class Account {
        final int id;
        int balance;
        Account(int id, int balance) { this.id = id; this.balance = balance; }
    }
    static void transfer(Account from, Account to, int amount) {
        Account first = from.id < to.id ? from : to;
        Account second = first == from ? to : from;
        synchronized (first) {
            synchronized (second) {
                from.balance -= amount;
                to.balance += amount;
            }
        }
    }
    public static void main(String[] args) throws Exception {
        // both directions lock the lower id first
        Account a = new Account(1, 100);
        Account b = new Account(2, 100);
        Thread t1 = new Thread(() -> transfer(a, b, 30));
        Thread t2 = new Thread(() -> transfer(b, a, 10));
        t1.start();
        t2.start();
        t1.join();
        t2.join();
        System.out.println(a.balance);
        System.out.println(b.balance);
    }
}
```

**Expected output**

```output
80
120
```

Dono calls account `1` ko account `2` se pehle lock karti hain, chahe paisa ulte directions mein jaye, isliye circle ban hi nahi sakta. Balances 100 - 30 + 10 = 80 aur 100 + 30 - 10 = 120 hain, chahe pehle koi bhi transfer chale.

Khud try karo. `add` ki ek copy `second` ke andar `first` lock kare, aur doosri copy purana order rakhe. `join` ka kya hota hai?

:::answer
Woh deadlock ho sakta hai. Ek thread `second` hold karke `first` ka wait kare, doosri `first` hold karke `second` ka wait kare. Dono `join` return nahi karte. Isliye sample dono threads pe ek hi order rakhta hai aur ulta nest chalaata nahi.
:::

## Common mistakes

- Ulta lock order test mein chalana. `join` return nahi hota aur run atak jata hai.
- Yeh maan lena ki JDK aapke do objects ka order bana dega. Order aap likhte ho.
- Livelock ko deadlock kehna. Deadlock park karta hai. Livelock chalta rehta hai aur khatam nahi hota.
- Bina bound ke polite retry. Flag hamesha true ho to aside rukta nahi.

- Lock pakde hue listener ya woh code chalana jo aapke control mein nahi hai. Woh aise lock ki taraf haath badha sakta hai jo aapko dikhai nahi deta.

- `tryLock` ko turant aur doosri thread ki taal mein retry karna. Timeout aur random backoff lagao, warna deadlock livelock ban jata hai.

## Summary

- **Circle.** Deadlock mein har thread woh lock hold karti hai jo agli chahti hai, aur unlock chalta nahi.
- **Ek order.** `SameLockOrder` pehle `first` aur phir `second` lock karta hai, isliye `100` print hota hai.
- **Chalao mat.** Ulta nest is chapter mein execute nahi hota, kyunki `join` wapas nahi aata.
- **Livelock.** Threads hatt-ti rehti hain aur shared step hota nahi. `PoliteOnce` ek aside ke baad `done` print karta hai.
- **Starvation.** Ek thread peechhe reh jati hai jab baaki lock lete rehte hain. Woh schedule yahan nahi chalta.

Agla chapter Virtual threads aur CompletableFuture hai. Wahan sasta worker blocking kaam ke liye hai, aur future agli calculation se judta hai.

## Practice

1. Account `1` mein `200` hai aur account `2` mein `50`. Ek thread `1` se `2` ko 70 transfer karti hai; doosri `2` se `1` ko 20. Dono chhoti id ko pehle lock karti hain. Aakhri balances kya honge, aur deadlock kyun nahi ho sakta?

:::answer
Account `1` 200 - 70 + 20 = 150 par khatam hoga aur account `2` 50 + 70 - 20 = 100 par. Dono threads lock `1` ko lock `2` se pehle leti hain, isliye haarne wali bina kuch pakde wait karti hai aur circle nahi banta.
:::

2. Do threads `tryLock` use karti hain: har ek ek lock leti hai, doosre par fail hoti hai, chhodti hai, aur bilkul ek jitni fixed der baad retry karti hai. Kaam kabhi khatam nahi hota, lekin dono threads chal rahi hain. Failure ka naam batao aur fix do.

:::answer
Yeh livelock hai: progress ke bina harkat, kyunki retries ek hi taal mein rehti hain. Fix random backoff hai, ya isse behtar, ek global lock order taaki retry ki zaroorat hi na pade.
:::

## Interview Q&A

:::qa
Deadlock kya hai?
---
Yeh waits ka circle hai. Har thread woh lock hold karti hai jo agli thread chahti hai, aur unlock us call ke andar atka hai jo agli lock maangti hai. `join` return nahi hota. JDK aapke do objects ka order nahi banata. Aap ek order chunte ho aur har thread use maanti hai.
:::

:::qa
Lock order circle kaise todta hai?
---
Har thread pehle `first` lock karti hai, phir `second`. Koi thread baad wala lock pakad kar pehle wale ka wait nahi karti. `SameLockOrder` yahi karta hai, dono adds `100` tak pahunchte hain, aur dono `join` print se pehle hain. Ulta nest is file mein chalta nahi.
:::

:::qa
Livelock deadlock se kaise alag hai?
---
Deadlock mein threads park ho kar wait karti hain. Livelock mein threads chalti rehti hain, har ek doosri ki wajah se hat-ti hai, aur shared step hota nahi. `PoliteOnce` ek aside ginta hai, flag false karta hai, aur `done` print karta hai. Hamesha yield wala loop yahan nahi chalta.
:::

:::qa
tryLock deadlock kyun hata sakta hai aur livelock kyun bana sakta hai?
---
`tryLock` doosri lock na de to pehli chhod sakta hai, isliye hold-and-wait toot-ta hai. Dono threads baar-baar chhod dein aur dubara try karen to kaam aage nahi badhta. Woh livelock hai. Is chapter ka sample fixed order rakhta hai aur woh retry loop nahi chalata.
:::

:::qa
Chalte hue process mein deadlock kaise dhoondhte ho?
---
`jstack` se thread dump lo aur padho ki har thread kaun sa lock pakde hai aur kis ka wait kar rahi hai; cycle naam ke saath dikh jata hai. Code mein `ThreadMXBean.findDeadlockedThreads()` cycle wali threads ki ids deta hai jinhe health check log kar sakta hai. Phir wajah theek karo, aam taur par har jagah ek lock order laga kar.
:::

Interview mein aise bolo: "Deadlock ko mutual exclusion, hold-and-wait, no preemption, aur circular wait chahiye; ek global lock order circle ko tod deta hai. Livelock progress ke bina chalta rehta hai, isliye retries ko random backoff chahiye. Live deadlock main thread dump se dhoondhta hoon, andaze se nahi."

---
title: "wait aur notify"
slug: wait-notify
section: java-concurrency
description: "wait lock chhod kar sota hai. notifyAll jagata hai. Condition while aur flag ke saath check hoti hai."
tags: ["wait", "notify", "monitor"]
code: java
template: concept
interview:
  prompt: "A worker polls a ready flag inside synchronized and burns CPU while blocking the writer, another uses if instead of while, and notify wakes the wrong waiter. In 90 seconds: design the wait correctly."
  junior: "Polling flag in loop is simple and works if we check frequently. If condition is checked once with if, notify will wake thread when ready, and notify is better than notifyAll because only one thread wakes."
  senior: "Wait and notify need that object monitor held, else IllegalMonitorStateException; holding it makes checking the flag and waiting atomic, and wait releases the lock so the writer can enter. I recheck in a while loop because spurious wakeups and notifyAll can wake a thread whose condition is false. The flag remembers a signal sent before anyone waited, preventing a missed signal. Notify wakes one arbitrary waiter, so with 2 conditions on one object it can lose the wakeup; notifyAll is safe but costs extra wakeups. Spinning inside synchronized blocks the writer from ever setting the flag."
---

## Why it matters

Counter par parcel ka intezaar socho, bina counter baaki sab ke liye roke. Aap side ho jaate ho, clerk doosron ko serve karta hai, aur parcel aane par aapko wapas bulaya jaata hai, phir aap check karte ho ki woh aapka hai. `wait()` aur `notify()` thread ko wahi side-hone aur wapas-bulaye-jaane wala behaviour dete hain.

Kabhi thread ko tab tak rukna padta hai jab tak doosri thread condition true na kar de, bina poori der lock pakde hue. Flag ko loop mein check karna CPU core khaata hai, aur lock pakde rehna usi thread ko rok deta hai jo flag set karegi. Interviewer poochta hai ki check `if` ke bajaye `while` se kyun hota hai, missed signal kya hai, aur `notify()` kab wakeup kho deta hai. Asli job mein ek worker tab tak rukta hai jab tak doosra result ready mark na kar de, aur beech mein lock us doosre worker ke liye khaali rehta hai.

## Definition

Ek waiting room socho jisme counter ki ek hi chaabi hai. Result ready nahi hai, isliye aap chaabi wapas karke baith jaate ho. Naam pukare jaane par chaabi dobara lete ho aur aage badhne se pehle board check karte ho. Java ke shabdon mein yeh ek **condition wait** hai: `wait()` kisi object ka monitor chhod kar caller ko park kar deta hai, aur `notify()` ya `notifyAll()` us object par park hui threads ko jagata hai. Teeno calls sirf tab legal hain jab caller ke paas us object ka monitor ho. Condition khud ek flag hai, jo usi lock ke andar `while` loop mein check hota hai. Chhota example: agar `ready` pehle se `true` hai to loop ka body kabhi chalta hi nahi, `wait()` kabhi call nahi hota, aur score turant padh liya jaata hai.

## How it works

### wait lock chhodta hai, notify use haath mein nahi deta

`box.wait()` sirf `synchronized (box)` ke andar legal hai. Wahi rule `notify()` aur `notifyAll()` par bhi hai. Us object ka monitor pakde bina inme se koi bhi call karne par `IllegalMonitorStateException` aata hai. Yeh methods `Object` par rehte hain, `Thread` par nahi, kyunki wait set monitor ka hota hai, thread ka nahi.

`wait()` monitor poori tarah chhod deta hai, reentrant holds samet: thread `synchronized (box)` mein do baar ghusi ho to bhi monitor chhoot jaata hai, aur dobara lene par hold count utna hi wapas aata hai. Park rehte hue thread `WAITING` mein hoti hai, ya `wait(millis)` ke liye `TIMED_WAITING` mein. Ab writer `box` mein ghus kar `score = 100`, `ready = true` set karke `notifyAll()` call kar sakta hai. Woh call monitor waiter ko haath mein nahi deti; writer ko pehle block se bahar nikalna padta hai. Tabhi waiter monitor dobara le kar `wait()` se return hota hai aur flag usi lock mein dobara padhta hai. Writer ka unlock waiter ke dobara lock se pehle happen-before hota hai, jo `score` aur `ready` ko visible kar deta hai.

### while, flag, aur missed signal

Java `wait()` ko bina notify ke return hone deta hai. Yeh **spurious wakeup** hai, aur specification iski ijazat deti hai, isliye sahi code ko ise jhelna padta hai. `if (!ready) box.wait()` ke saath wakeup ko saboot maan liya jaata hai aur thread `ready` false hote hue aage badh jaati hai. `while (!ready) box.wait()` ke saath har wakeup ke baad flag dobara check hota hai, aur false ho to thread dobara wait karti hai. Loop condition ki hifazat karta hai; akela wakeup kuch saabit nahi karta.

**Missed signal** iski ulti failure hai. Writer waiter ke `wait()` tak pahunchne se pehle hi `ready = true` set karke `notifyAll()` call kar deta hai. Signal kisi ko nahi jagata, kyunki abhi koi wait hi nahi kar raha, aur signals yaad nahi rakhe jaate. Flag ke bina waiter phir so jaayega aur jagane wala signal bacha hi nahi hoga. Flag ise theek karta hai: waiter pehle `ready` check karke `true` dekhta hai aur kabhi wait hi nahi karta. Yahi `FlagBeforeWait` dikhata hai, aur yahi `WaitForScore` guarantee karta hai, chahe jo pehle chale.

Flag aur uska data dono usi monitor ke andar padhe-likhe jaane chahiye. Lock ke bahar `ready` padhna khud race hai, writer tak koi happens-before edge nahi. Sample mein writer `score`, phir `ready`, phir notify ek block mein karta hai, aur `main` `score` joins ke baad padhta hai.

### notify banam notifyAll aur lost wakeup

`notify()` ek waiting thread ko jagata hai, JVM ki pasand se. `notifyAll()` har waiter ko jagata hai, aur har ek apni condition `while` loop mein dobara check karti hai. Ek condition ho aur sab waiters ek hi cheez chahte hon to `notify()` kaafi ho sakta hai. Jaal tab hai jab do conditions ek object share karti hain: kuch threads "queue khaali nahi hai" aur kuch "queue bhari nahi hai" ka intezaar karti hain, ek hi monitor par. Producer item jod kar `notify()` call karta hai. JVM consumer ke bajaye producer ko jaga de to woh dobara check karke dobara wait kar lega. Consumer kabhi jaga hi nahi, halanki item maujood hai. Yeh **lost wakeup** hai: signal galat waiter ne kha liya. `notifyAll()` sab ko jaga kar isse bachata hai. Shak ho to `notifyAll()` use karo.

Waiting thread interrupt ho to `wait()` `InterruptedException` throw karke flag clear kar deta hai, aur exception aage jaane se pehle thread ko monitor dobara lena padta hai. Sample catch mein flag restore karta hai, nigalta nahi. Yahan koi interrupt nahi karta, isliye waiter sirf `ready` true hone par bahar aata hai.

### Yeh spin se kaise alag hai

Flag ko khaali `while (!ready) { }` loop mein check karna **spin** hai. Bahut chhote wait mein woh chal sakta hai, lekin flag badalne tak ek CPU core bina kaam busy rehta hai. Usse bura, `synchronized` ke andar spin monitor kabhi nahi chhodta, isliye writer `ready = true` set karne ghus hi nahi sakta. Yeh self-deadlock hai. `wait()` park karke aur monitor chhod kar dono problems se bachata hai. `Thread.sleep()` bhi galat tool hai: woh samay ka intezaar karta hai, condition ka nahi, aur monitor nahi chhodta.

Explicit `Lock` yahi pattern `Condition` se deta hai, `await()` aur `signal()` ke saath, agle chapter mein. Flag aur `while` loop wahan bhi chahiye.

| | Flag par spin | `wait` aur `notifyAll` |
| --- | --- | --- |
| Kya hai | `ready` ko baar-baar padhna | Monitor chhod kar park hona, phir signal par jagna |
| Syntax | `while (!ready) { }` | `while (!ready) box.wait();` aur `box.notifyAll();` |
| Kab use karo | Wait bahut chhota hai aur lock pakda nahi hai | Doosri thread condition true kare tab aage badho |
| Speed ya memory | Poore wait mein ek core busy rehta hai | Thread `WAITING` mein park rehti hai; monitor khaali hai |
| Common pitfall | Lock ke andar spin, isliye writer kabhi ghusta hi nahi | Flag nahi, isliye jaldi aaya signal hamesha ke liye kho gaya |

Kaun sa chunoon? Doosri thread ka result chahiye to flag, `while` loop aur `wait()` use karo. Spin un waits ke liye chhodo jo itne chhote hon ki park karna mehenga pade, aur us lock ko pakde hue kabhi spin mat karo jiski writer ko zaroorat hai.

### Production trade-offs

`notifyAll()` surakshit hai, lekin har waiter jag kar dobara check karta hai aur zyada tar dobara so jaate hain. Kai waiters ke saath yeh bheed CPU aur lock takraav barbaad karti hai. `notify()` sasta hai, lekin tabhi sahi hai jab har waiter ek hi condition ka intezaar karta ho. Ek `ReentrantLock` se alag `Condition` objects, agla chapter, mixed-condition jaal hata kar single wakeups bacha lete hain. Production mein blocking queue jaisi unchi cheez fit ho to use pehle chuno.

### Failure modes aur mitigations

| Failure | Kya hota hai | Mitigation |
| --- | --- | --- |
| Monitor ke bina `wait` ya `notify` | Runtime par `IllegalMonitorStateException` aata hai | Teeno ko sirf usi object par `synchronized` ke andar call karo |
| `while` ke bajaye `if` | Spurious wakeup thread ko condition false hote hue aage badha deta hai | Jagne ke baad flag ko hamesha `while` loop mein dobara check karo |
| Wait se pehle notify, flag nahi | Signal kho jaata hai aur waiter hamesha ke liye so jaata hai | Usi lock ke andar, wait se pehle check hone wale flag se guard karo |
| Mixed conditions ke saath `notify()` | Galat waiter jagta hai, dobara wait karta hai, aur sahi wala kabhi chalta hi nahi | `notifyAll()` use karo, ya har condition ke liye alag `Condition` object rakho |
| `synchronized` ke andar spin | Writer kabhi ghus hi nahi sakta; self-deadlock hota hai | `wait()` use karo, jo park rehte hue monitor chhod deta hai |
| `InterruptedException` nigal jaana | Rukne ki request gayab ho jaati hai aur waiter latak sakta hai | Interrupt flag restore karke bahar niklo, jaise sample karta hai |

## Example

Waiter `ready` false hote hue `wait()` call karta hai. Writer `100` store karta hai, flag set karta hai, aur `notifyAll()` call karta hai. Joins ke baad wali line guess karo.

```java WaitForScore.java run
public class WaitForScore {
    static final Object box = new Object();
    static int score = 0;
    static boolean ready = false;
    public static void main(String[] args) throws Exception {
        // the waiter leaves only after ready is true, and main prints after both joins
        Thread waiter = new Thread(() -> {
            synchronized (box) {
                try {
                    while (!ready) {
                        box.wait();
                    }
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                }
            }
        });
        Thread writer = new Thread(() -> {
            synchronized (box) {
                score = 100;
                ready = true;
                box.notifyAll();
            }
        });
        waiter.start();
        writer.start();
        waiter.join();
        writer.join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
100
```

Agar writer pehle chale to `ready` pehle se `true` hai aur waiter loop ke body mein kabhi ghusta hi nahi. Agar waiter pehle chale to woh `wait()` mein park hokar monitor chhod deta hai, writer ghusta hai, `score = 100` aur `ready = true` set karta hai, notify karta hai, aur block se bahar nikalta hai. Phir waiter monitor dobara leta hai, `ready` dobara check karta hai, `true` dekhta hai, aur bahar nikalta hai. Dono raaston par `score` `ready` set hone se pehle `100` hai, aur dono joins print se pehle hote hain.

`ready` true se shuru hota hai. Guess karo loop `wait()` call karega ya nahi.

```java FlagBeforeWait.java run
public class FlagBeforeWait {
    public static void main(String[] args) throws Exception {
        // a true flag skips wait, so an early signal is not required
        final Object box = new Object();
        boolean ready = true;
        int score = 100;
        synchronized (box) {
            while (!ready) {
                box.wait();
            }
            System.out.println("already " + score);
        }
    }
}
```

**Expected output**

```output
already 100
```

Condition pehli check par true hai, isliye `while (!ready)` false hai aur body kabhi chalta hi nahi. Kisi signal ki zaroorat nahi, kyunki flag pehle se khabar liye hue hai. Agar `ready` false hota aur `notifyAll()` pehle hi ho chuka hota, bina use record karne wale flag ke, to `wait()` bina bache signal ke so jaata. Woh latakne wala version jaan-boojh kar yahan nahi chalaya gaya hai.

### Dry run

`WaitForScore` ko waiter pehle wale order mein trace karo. Waiter `box` lock karke `ready` `false` dekhta hai aur `box.wait()` call karta hai, jo monitor chhod kar use `WAITING` mein park kar deta hai. Writer `box` lock karke `score = 100`, `ready = true` likhta hai, `notifyAll()` call karta hai, aur block khatam hone par unlock karta hai. Waiter jag kar `box` dobara leta hai aur condition par loop karta hai: `ready` `true` hai, isliye woh bahar nikalta hai. Dono joins return hote hain, `main` `100` print karta hai. Writer pehle chale to waiter loop skip kar deta hai; line wahi rehti hai.

Try it yourself. `WaitForScore` mein `while` ko `if (!ready) box.wait();` se badal do aur socho `ready` abhi bhi `false` hote hue ek spurious wakeup aa gaya. Waiter galat kya maan lega?

:::answer
Woh maan lega ki condition true ho gayi, sirf isliye ki `wait()` return ho gaya. `if` ke saath doosri check hai hi nahi, isliye waiter aage badh jaata hai jabki `score` abhi bhi `0` ho sakta hai. `while` loop har wakeup ke baad `ready` dobara padhta hai aur false hone par dobara wait karta hai. Wakeup dobara check karne ka ishara hai, saboot kabhi nahi.
:::

## Common mistakes

- Us object ka monitor pakde bina `wait()`, `notify()` ya `notifyAll()` call karna. Nateeja `IllegalMonitorStateException` hai.
- Condition ko `if` se check karna. Spurious wakeup phir program ko jaldi aage badha deta hai.
- Kisi ke wait karne se pehle notify karna aur flag na rakhna. Missed signal waiter ko hamesha ke liye phansa sakta hai.
- Samajhna ki `notifyAll()` monitor seedha waiter ko de deta hai. Notify karne wale ko pehle block se bahar nikalna padta hai.
- Jab alag conditions ek object share karti hon to `notify()` use karna. Galat waiter signal kha sakta hai.
- `synchronized` ke andar flag par spin karna. Writer flag badalne andar ghus hi nahi sakta.

## Summary

- **Park aur chhodo.** `wait()` monitor chhod deta hai, reentrant holds samet, aur caller ko tab tak park rakhta hai jab tak notify, interrupt ya spurious wakeup na ho.
- **Monitor zaroori hai.** `wait()`, `notify()` aur `notifyAll()` sirf tab legal hain jab us object ka monitor pakda ho.
- **`if` nahi, `while`.** Flag har wakeup ke baad dobara check hota hai, kyunki akela wakeup condition ko saabit nahi karta.
- **Flag missed signal rokta hai.** Agar `ready` pehle se `true` hai to waiter kabhi wait hi nahi karta, isliye jaldi aaya notify khoya nahi jaata.
- **`notifyAll` surakshit default hai.** Conditions mixed hon to `notify()` galat waiter ko jaga sakta hai; `notifyAll()` sab ko dobara check karne jagata hai.

Agla chapter Locks hai. Wahan aap `unlock()` khud likhte ho, aur ek hi thread do baar lock kar sakti hai.

## Practice

1. `WaitForScore` mein writer `100` ke bajaye `75` store karta hai aur `ready = true` set karta hai, aur `main` abhi bhi print se pehle dono threads ko join karta hai. Kya print hoga, aur kya jawab badlega agar waiter writer ke khatam hone ke baad start ho?

:::answer
Dono haalaat mein `75` print hoga. Agar waiter pehle chale to woh park hota hai, writer `score = 75` aur `ready = true` set karke notify karta hai, aur waiter flag dobara check karke bahar nikalta hai. Agar writer pehle khatam ho jaye to `ready` pehle se `true` hai, isliye waiter `wait()` ko poori tarah skip kar deta hai. Faisla flag karta hai, signal ki timing nahi.
:::

2. Do consumers "queue khaali nahi hai" ka intezaar karte hain aur ek producer "queue bhari nahi hai" ka, sab ek hi monitor par. Doosra producer ek item jod kar `notify()` call karta hai. Samjhao program kaise atak sakta hai halanki item maujood hai, aur do fix do.

:::answer
`notify()` JVM ki pasand se ek waiter jagata hai. Agar woh "bhari nahi hai" ka intezaar karte producer ko jaga de to woh producer apni condition dobara check karega, use abhi bhi false payega, aur dobara wait kar lega. Consumers kabhi jage hi nahi, isliye item bina use hue pada rehta hai aur signal kho jaata hai. Pehla fix: `notifyAll()` call karo taaki har waiter dobara check kare. Doosra fix: "khaali nahi hai" aur "bhari nahi hai" ke liye alag `Condition` objects use karo, taaki har signal sirf apne waiters tak pahunche.
:::

## Interview Q&A

:::qa
wait() aur notify() monitor pakde hue hi kyun call hone chahiye?
---
Wait set object ke monitor ka hota hai, isliye caller ke paas woh monitor hona chahiye; warna Java `IllegalMonitorStateException` throw karta hai. Lock pakde rehne se flag check karna aur wait shuru karna ek atomic step bhi ban jaata hai. Uske bina notify check aur wait ke beech ghus kar missed ho sakta tha.
:::

:::qa
Condition while loop mein kyun check hoti hai, if mein kyun nahi?
---
`wait()` bina kisi notify ke return ho sakta hai, ek spurious wakeup, aur `notifyAll()` un threads ko bhi jagata hai jinki condition abhi bhi false hai. `if` pehle wakeup ke baad bina soche aage badh jaata hai. `while` loop flag ko lock ke andar dobara padhta hai aur false hote hue dobara wait karta hai.
:::

:::qa
Missed signal kya hai, aur flag use kaise rokta hai?
---
Agar `notifyAll()` kisi ke wait karne se pehle chal jaye to signal kisi ko nahi jagata aur yaad bhi nahi rakha jaata. Flag ke bina baad wala `wait()` hamesha ke liye so jaayega. Pehle flag check karna ise theek karta hai: agar condition pehle se true ho chuki hai to `while` ka body kabhi chalta hi nahi aur thread kabhi wait hi nahi karti.
:::

:::qa
notify() kab unsafe hai, aur notifyAll() ki keemat kya hai?
---
`notify()` ek manmaana waiter jagata hai, isliye ek object par alag conditions hon to woh galat thread ko jaga sakta hai, jo dobara wait kar leti hai jabki sahi thread soti rehti hai: ek lost wakeup. `notifyAll()` sab ko dobara check karne jagata hai, jo surakshit hai lekin kai waiters hon to extra wakeups aur takraav ki keemat leta hai.
:::

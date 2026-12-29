---
title: "Race aur synchronized"
slug: race-and-synchronized
section: java-concurrency
description: "Do reads ek hi purana number rakh sakte hain. Ek hi monitor dono updates ko 100 tak le jata hai."
tags: ["race", "synchronized", "happens-before"]
code: java
template: concept
interview:
  prompt: "Two requests read the same balance and both write back, one payment disappears, marking the counter volatile did not help, and synchronizing on two different objects changed nothing. In 90 seconds: diagnose and fix the lost update."
  junior: "Balance update is single write so it is atomic, and volatile makes sure both threads see latest balance. Synchronized on any object in method should stop other threads, because synchronized keyword itself is the lock."
  senior: "A single int write never tears, but read-modify-write is load, add, store: two threads read the same balance and one store overwrites the other. Volatile gives visibility, not atomicity. Synchronized locks one object monitor by identity; two different lock objects give no exclusion, and this does not exclude the Class object. I put the whole read and write in one block on a private final lock, or use an atomic for a single counter, accepting contention as the price. One run printing 100 proves nothing; I stress it many times."
---

## Why it matters

Do log ek hi notebook page ek saath badal rahe hain, dono ek hi purane total se shuru karke. Dono apni rakam alag jodte hain, aur last mein likhne wala bina warning doosre ki rakam mita sakta hai. `synchronized` usi page par unhe baari-baari kaam karata hai, taaki doosra updated total se shuru kare.

Shared counters chup-chaap updates kho dete hain. Koi exception throw nahi hota, aur lucky run sahi jawab print bhi kar sakta hai jabki bug code mein abhi bhi hai. Interviewer poochta hai ki lost update kya hai, kaun sa object monitor hai, aur kya `volatile` `count++` ko theek kar deta hai. Asli job mein do requests ek hi account balance padhti hain aur dono us purani read ke basis par naya balance wapas likh deti hain, isliye ek payment gayab ho jaata hai.

## Definition

Do clerks ko ek hi ledger update karte hue socho. Dono balance `0` padhte hain, dono kagaz par `50` jodte hain, aur dono `50` wapas likh dete hain. Ledger `50` dikhata hai, `100` nahi, aur ek deposit gayab hai. Java ke shabdon mein yeh ek **race condition** hai: do threads shared data ko bina kisi happens-before order ke chhuti hain. Is exact roop ko **lost update** kehte hain, kyunki `score += 50` ek **read-modify-write** hai: purani value padho, nayi calculate karo, wapas likho. `synchronized` ek samay par ek thread ko usi object par teeno steps poore karne deta hai, isliye doosra clerk `50` padh kar `100` likhta hai.

## How it works

### Teen steps, ek slot

`+=` ek machine step nahi hai. Woh value load karta hai, jodta hai, aur result store karta hai. Ek thread `0` load kar sakti hai, doosri bhi `0` load kar sakti hai, aur dono phir `50` store kar deti hain. Final value `50` hai, aur ek `50` kho gaya. `LostUpdateSim` bilkul wahi interleaving ek thread par likhta hai, isliye output har run mein `50` hai. Do asal threads ke saath lucky schedule `100` print kar sakta hai agar pehla store doosre load se pehle aa jaye. Lucky `100` sahi hone ka saboot nahi hai. Saboot ka matlab hai code buri interleaving ko namumkin bana de.

Ek `int` write phatta nahi hai: aadha number kabhi nahi dikhta, kyunki Java mein `int` ki reads aur writes atomic hoti hain. Jo atomic nahi hai woh hai padhna aur phir jo padha uske basis par likhna, yeh compound step. Do fields ko update karna bhi saath mein atomic nahi hai. Ek field nayi value dikha sakta hai jabki doosra abhi purani value dikha raha ho.

### Monitor ek object hai

Har object ka ek **monitor** hota hai, uska built-in lock. `synchronized (lock)` mein ghusne se us object ka monitor mil jaata hai. Doosri thread jo usi object par `synchronized` mein ghusne ki koshish karegi, woh `BLOCKED` state mein intezaar karegi. Block se bahar nikalne par, normal tareeke se ya exception se, monitor chhoot jaata hai. Memory ka rule exact hai: kisi monitor ka unlock usi monitor ke har baad wale lock se pehle happen-before hota hai. Isliye pehli thread ne block ke andar jo likha, woh andar aane wali agli thread ko visible hai. `LockedAdds` mein jo thread pehle ghusti hai woh `50` likhti hai, doosri `50` padh kar `100` likhti hai, aur dono joins print se pehle khatam hote hain.

Lock object ki identity hai, variable ka naam ya type nahi. Do `new Object()` calls do monitors banati hain, isliye alag objects par synchronize karne wali threads ek doosre ko bilkul block nahi karti. Isi liye sample ek `static final` object use karta hai. Instance `synchronized` method `this` ko lock karti hai. `static synchronized` method `Class` object ko lock karti hai. Yeh do alag objects hain, isliye instance method wali thread aur static method wali thread ek doosre ko exclude nahi karti.

`synchronized` **reentrant** hota hai: jo thread pehle se monitor pakde hue hai, woh usi object par doosre `synchronized` block mein bina khud ka intezaar kiye ghus sakti hai. Doosri threads sabse bahar wale block ke khatam hone tak blocked rehti hain. Hold count ko number ke roop mein aap Locks chapter mein dekhoge.

### Sirf write ko lock karna kaafi nahi hai

Poora read-modify-write ek hi `synchronized` block ke andar hona chahiye. Agar read bahar hai aur sirf store andar hai to dono threads andar ghusne se pehle `0` padh sakti hain, aur lock sirf `50` ke do stores ko ek ke baad ek kar dega. Usi lock par do alag blocks mein bhi wahi chhed hai: doosri thread read wale block aur write wale block ke beech mein ghus sakti hai.

`LockedAdds` mein print lock ke bahar hai aur phir bhi surakshit hai, kyunki dono `join()` calls usse pehle khatam hoti hain aur join `main` tak happens-before edge banata hai. Joins ke bina woh print `0` padh sakta tha, chahe workers ke beech locking sahi hi kyun na ho. `synchronized` aur `join()` alag kaam karte hain: lock exclude karta hai, join khatam hone ka intezaar karta hai. Is program ko dono chahiye.

### volatile visibility deta hai, atomicity nahi

Ek aam galat fix hai counter ko `volatile` bana dena. `volatile` write usi field ki baad wali read se pehle happen-before hoti hai, isliye readers ko purani value ke bajaye latest value dikhti hai. Yeh sirf visibility hai. `volatile` field par `count++` abhi bhi load, add, store hai, isliye do threads abhi bhi dono `0` padh kar dono `1` likh sakti hain. `volatile` us flag ke liye theek hai jise ek thread likhti hai aur baaki padhti hain. Woh compound update ko atomic nahi banata. `volatile` aap Atomics chapter mein theek se seekhoge.

### Do locks ko ek order chahiye

Do monitors ke saath ek nayi failure aati hai: thread A ke paas lock 1 hai aur use lock 2 chahiye, jabki thread B ke paas lock 2 hai aur use lock 1 chahiye. Dono hamesha ke liye intezaar karti hain. Yeh ghaira **deadlock** hai, aur standard bachaav ek global lock order hai: har thread locks ko ek hi sequence mein leti hai, jaise hamesha lock 1 ke baad lock 2. Phir ghaira ban hi nahi sakta. Deadlock aur livelock chapter ise poora cover karta hai; yahan yaad rakho ki ek lock mein ordering ki problem nahi hoti aur do locks mein hamesha hoti hai.

| | Bina lock wala `+=` | `synchronized` block |
| --- | --- | --- |
| Kya hai | Load, add, store bina exclusion ke | Ek monitor par ek samay par ek thread, poora compound step andar |
| Syntax | Do threads par `score += 50` | `synchronized (lock) { score += 50; }` |
| Kab use karo | Sirf jab ek hi thread field ko chhuti ho | Shared counter jise har update rakhna hai |
| Speed ya memory | Lock object nahi, aur result galat ho sakta hai | Takraane wali threads `BLOCKED` mein intezaar karti hain; bina takraav entry sasti hai |
| Common pitfall | Ek lucky `100` ko saboot samajhna | Do alag objects par synchronize karna |

Kaun sa chunoon? Shared `+=` ke liye ek shared object par `synchronized` use karo, read aur write ek hi block ke andar rakho. Lock sirf tab chhodo jab field ek hi thread tak simit ho.

### Production trade-offs

Lock sahi hona khareedta hai aur intezaar ki keemat leta hai: jab ek thread monitor pakde hue hai to baaki `BLOCKED` mein park rehti hain, isliye lamba critical section aapke program ko ek ke baad ek kar deta hai. Block chhota rakho: shared fields andar update karo, network call jaisa slow kaam bahar karo. Bareek locks, ek global lock ke bajaye har counter ke liye ek, intezaar kam karte hain lekin lock-ordering ka risk badha dete hain. Shared state ke har hisse ke liye ek lock se shuru karo aur tabhi todo jab takraav measure ho, guess na ho.

### Failure modes aur mitigations

| Failure | Kya hota hai | Mitigation |
| --- | --- | --- |
| Lost update | Dono threads purani value padhti hain; ek write doosri ko mita deti hai | Poora read-modify-write ek object par ek `synchronized` block mein rakho |
| Do lock objects | Threads ek doosre ko kabhi block nahi karti; race bani rehti hai | State ke ek hisse ke liye ek `static final` lock object share karo |
| Read block ke bahar | Dono reads kisi store se pehle purani value dekh leti hain | Read ko write wale block ke andar le jao |
| `++` ke saath `volatile` counter | Latest value visible hai, lekin increments phir bhi takraate hain | Yahan lock use karo; atomic classes Atomics chapter mein aati hain |
| Ulta lock order | Do threads ek doosre ka hamesha intezaar karti hain | Kai locks ko har jagah ek global order mein lo |

## Example

Dono reads `0` rakhti hain. Doosra store usi `0` se `50` likhta hai. Aakhri line guess karo. Yeh trace ek thread par chalta hai, isliye number har run mein ek jaisa hai.

```java LostUpdateSim.java run
public class LostUpdateSim {
    public static void main(String[] args) {
        // both reads keep 0, so the second write leaves 50
        int score = 0;
        int readA = score;
        int readB = score;
        score = readA + 50;
        score = readB + 50;
        System.out.println(score);
    }
}
```

**Expected output**

```output
50
```

`readA` aur `readB` dono `0` hain. Pehla store `0 + 50 = 50` likhta hai. Doosra store phir `0 + 50 = 50` likh kar pehle update ko mita deta hai. Expected `100` kabhi banta hi nahi. Asal race yeh steps do threads par chalati hai aur kismat se `100` bhi reh sakta hai; yeh file kismat hata deti hai taaki aap steps dekho.

Dono threads ek monitor ke andar `50` jodti hain. `main` dono ko join karke print karta hai. Line guess karo.

```java LockedAdds.java run
public class LockedAdds {
    static int score = 0;
    static final Object lock = new Object();
    public static void main(String[] args) throws Exception {
        // both adds take the same monitor, then both joins happen before the print
        Thread a = new Thread(() -> { synchronized (lock) { score += 50; } });
        Thread b = new Thread(() -> { synchronized (lock) { score += 50; } });
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
100
```

Jo thread pehle monitor leti hai woh `0` padhti hai, `50` likhti hai aur lock chhod deti hai. Doosri thread phir wahi monitor leti hai, unlock ke uske lock se pehle happen-before hone ki wajah se `50` padhti hai, aur `100` likhti hai. Dono joins print se pehle hote hain, isliye `100` `main` ko visible hai. Kaun si thread pehle ghusi, isse total nahi badalta: dono tarah `50 + 50 = 100` hai.

### Dry run

`LockedAdds` ko us order mein trace karo jahan thread `b` pehle monitor jeet-ti hai. `b` `lock` ko lock karti hai, `score` ko `0` load karti hai, `50` store karti hai, aur unlock kar deti hai. Thread `a`, jo usi monitor par `BLOCKED` thi, ab use lock karti hai; unlock-se-lock wala edge `b` ke `50` ko visible kar deta hai, isliye `a` `50` load karke `100` store karti hai. Dono threads khatam hoti hain, dono joins return hote hain, aur tabhi `main` print karta hai. `a` aur `b` ko badal do to har value wahi rehti hai, kyunki monitor dono compound steps ko ek ke baad ek chalata hai, kabhi beech mein ghusa kar nahi.

Try it yourself. `LockedAdds` mein thread `b` ko `lock` ke bajaye ek fresh `new Object()` do. Kya `100` ab bhi pakka hai?

:::answer
Nahi. Do objects do monitors hain, isliye koi thread doosri ko block nahi karti. Dono `0` load karke dono `50` store kar sakti hain, aur `50` reh jaayega. Exclusion sirf us ek object par hai jise dono blocks share karte hain, isliye sample ek hi `static final` lock rakhta hai.
:::

## Common mistakes

- Ek run ke `100` print karne ko race khatam hone ka saboot samajhna. Kismat happens-before edge nahi hai.
- Do alag objects par synchronize karke ek darwaza expect karna. Identity hi lock hai.
- Read ko block ke bahar chhod kar sirf store ko lock karna. Dono reads abhi bhi purani value dekh sakti hain.
- Counter ko `volatile` karke `count++` ke surakshit hone ki umeed karna. Visibility atomicity nahi hai.
- `synchronized` ko `join()` samajhna. Lock doosri threads ko exclude karta hai; `join()` ek thread ke khatam hone ka intezaar karta hai.
- Instance lock aur class lock ko ek lock samajhna. `this` aur `Class` object alag monitors hain.

## Summary

- **Teen steps.** `score += 50` load, add, store hai, isliye do threads dono purani value padh sakti hain aur ek update kho jaata hai.
- **Fixed trace.** Jab dono reads `0` rakhti hain to result `50` hai, `100` nahi; lucky race ka `100` print karna kuch saabit nahi karta.
- **Ek monitor.** `synchronized` ek object ka monitor lock karta hai, aur doosra object doosra, alag lock hai.
- **Happens-before.** Unlock usi monitor ke agle lock se pehle happen-before hota hai, isliye agli thread ko pichli writes dikhti hain.
- **Poora step andar.** Read aur write ek hi block mein hone chahiye, aur akela `volatile` compound update ko theek nahi karta.

Agla chapter wait aur notify hai. Wahan ek thread lock chhod kar tab tak soti hai jab tak condition true na ho jaye.

## Practice

1. Ek balance `200` se shuru hota hai. Do threads bina lock ke `balance -= 30` chalati hain, aur dono likhne se pehle `200` padh leti hain. Final balance kya hai, aur kya hona chahiye tha?

:::answer
Final balance `170` hai, kyunki dono threads `200 - 30 = 170` calculate karti hain aur doosra store pehle ko overwrite kar deta hai. Hona `140` chahiye tha, jo `200 - 30 - 30` hai. `30` ki ek withdrawal kho gayi. Yeh wahi lost update hai jo `LostUpdateSim` mein tha, jodne ke bajaye ghataane ke saath.
:::

2. Balance `200` hai. Thread A `30` jodti hai aur thread B `40` jodti hai, dono usi object par `synchronized (lock)` ke andar, aur `main` print se pehle dono ko join karta hai. Kya print hoga, chahe jo thread pehle jaye?

:::answer
`270` print hoga, kyunki `200 + 30 + 40 = 270` hai. Monitor dono compound steps ko ek ke baad ek karta hai: pehli thread `230` ya `240` likhti hai, unlock use doosri thread ke lock ke liye visible kar deta hai, aur doosri thread bachi hui rakam jod deti hai. Joins final value ko `main` ke liye visible kar dete hain.
:::

## Interview Q&A

:::qa
Lost update kya hai?
---
Do threads ek hi purani value padhti hain, usi se calculate karti hain, aur ek store doosre ko overwrite kar deta hai, isliye ek update gayab ho jaata hai. Ek `int` write atomic hoti hai aur kabhi phatti nahi. Compound read-modify-write hai jo alag-alag steps mein toot-ta hai.
:::

:::qa
synchronized asal mein kya lock karta hai?
---
Woh ek khaas object ka monitor lock karta hai, identity se chuna hua, variable ke naam ya type se nahi. Instance method `this` ko lock karti hai aur static method `Class` object ko, isliye woh dono ek doosre ko exclude nahi karti. Do alag lock objects bilkul exclusion nahi dete.
:::

:::qa
Kya volatile count++ ko thread-safe banata hai?
---
Nahi. `volatile` visibility deta hai: write baad wali read se pehle happen-before hoti hai, isliye readers ko latest value dikhti hai. Lekin `count++` abhi bhi load, add, store hai, isliye do threads ek hi value padh sakti hain aur ek increment kho jaata hai. Compound update ko lock ya atomic class chahiye.
:::

:::qa
Reentrancy kya hai, aur monitor memory ki kya guarantee deta hai?
---
Monitor pakde hue thread usi object par `synchronized` mein dobara ghus sakti hai bina khud par block hue; doosri threads sabse bahar wale block ke khatam hone tak intezaar karti hain. Memory ke liye, unlock usi monitor ke har baad wale lock se pehle happen-before hota hai, isliye block ke andar ki writes andar aane wali agli thread ko visible hoti hain.
:::

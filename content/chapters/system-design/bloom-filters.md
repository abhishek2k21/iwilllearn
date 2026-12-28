---
title: "Bloom filters"
slug: bloom-filters
section: system-design
description: "Ek bit array jismein false negatives nahi hote aur false-positive rate bandha hota hai: p aur optimal-k ka hisaab, counting aur scalable variants, aur lookup ki bachat."
tags: ["bloom","bits","memory"]
code: java
interview:
  prompt: "Attackers request millions of product ids that do not exist and every miss hits the database. In 90 seconds: how does a Bloom filter help, and what can it never promise?"
  junior: "I will add a Bloom filter in front of the database to check if the id exists. If it says yes we query, if it says no we reject, so the database load should drop a lot."
  senior: "A Bloom filter gives definite negatives and probable positives: a 0 bit means never inserted, all bits set means confirm in the database. At about 9.6 bits per key and k=7, the false-positive rate is near 1%, so of 10,000 bogus requests per second about 9,900 stop in memory and roughly 100 still reach the database. The trade-off is memory and no plain deletes; oversizing the set silently raises false positives, so I monitor fill and rebuild or use a scalable variant."
---

## Why it matters

Librarian index card dekhkar pakka bol sakta hai, "yeh kitaab shelves par nahi hai" — aur shelves tak tabhi jaata hai jab card "shayad hai" bole. Bloom filter wahi card hai: "pakka absent" saste mein, "shayad present" tab jab asli check zaroori ho.

Har missing key ke liye database check mehnga hai, khaaskar jab attackers millions of non-existent IDs probe karein. Har valid key hash set mein rakhna exact lekin bhaari hai. Interviewer sauda chahta hai: thodi memory aur bandhi error rate ke badle zyadaatar bekaar lookups chhod dena. Asli job mein yeh cache-penetration guards, storage-engine file checks aur username-availability pre-checks par dikhta hai.

## Definition

Bloom filter `m` bits ki array aur `k` hash functions hai, jo test karta hai ki koi key set mein ho sakti hai ya nahi.

Key insert karne ke liye use `k` tarah hash karke woh `k` bits 1 set karo. Query karne ke liye use wahi `k` tarah hash karo: koi bit 0 mila toh key pakka kabhi insert nahi hui; saare bits 1 mile toh key shayad present hai, kyunki doosri keys ne woh bits set kiye ho sakte hain. Doosra case false positive hai, aur caller ko asli store se confirm karna hoga.

Chhota example: `k = 3` wale 32-bit filter mein `apple`, `banana` aur `cherry` insert karo. `mango` query karne par 0 bit milta hai, isliye woh pakka absent hai. `potato` query karne par teeno bits doosre shabdon se set milte hain, isliye woh present lagta hai jabki kabhi insert nahi hua.

### Hisaab: false-positive rate aur optimal k

Maan lo hash functions independent uniform random choices jaise behave karte hain. `m` bits mein `k` hashes ke saath `n` keys insert karne ke baad, kisi bit ke abhi 0 hone ki probability lagbhag `e^(-kn/m)` hai, isliye absent key ke liye false-positive probability hai:

`p = (1 - e^(-kn/m))^k`

Fixed memory per key, `m/n`, ke liye sabse achha hash count `k = (m/n) × ln 2` hai, jahan `ln 2` lagbhag 0.693 hai. Usse zyada hashes saboot jodne se tez bits set karte hain; kam hashes tumhare khareede bits barbaad karte hain. Practice mein `k` poori sankhya par round hota hai.

Kaam ke numbers: 1% false-positive rate ke liye formula ko lagbhag 9.6 bits per key chahiye. `m/n = 9.6` ke saath optimal `k = 9.6 × 0.693 = 6.65` hai, isliye `k = 7` lo. Check karo: `kn/m = 7 ÷ 9.6 = 0.729`, `e^(-0.729)` lagbhag 0.482 hai, isliye `p = (1 - 0.482)^7 = 0.518^7`, jo lagbhag 0.010 hai — vaada kiya 1%. 10 million keys ke liye `m = 96 million bits = 12 MB` (11.4 MiB) hai. Maane hue 32 bytes per key par hash set ko lagbhag 320 MB chahiye hoga, lagbhag 27 guna zyada, haalaanki asli hash-set cost key size aur implementation par depend karti hai.

Do imaandaari wali baatein. Pehli, formula independent, uniform hashes maanta hai; asli implementations aksar do base hashes se `k` positions nikaalte hain (double hashing), jo achhe hashes ke saath achha kaam karta hai lekin approximation hai, aur kharaab ya adversarial keys formula se bura kar sakti hain. Doosri, `p` sirf designed `n` ke paas rehta hai: insertions usi 96-million-bit filter mein `k = 7` ke saath dugni hokar 20 million ho jaayein, toh `kn/m = 1.458`, `e^(-1.458)` lagbhag 0.233 hai, aur `p = 0.767^7` lagbhag 0.157 hai — 15.7% false-positive rate, 1% design se kahin upar, haalaanki 100% nahi.

### False negatives nahi — shartein batakar

Standard bloom filter mein false negatives nahi hote: insert hui key ko hamesha apne saare bits set milte hain, kyunki insertion ne unhe set kiya aur kuch unhe clear nahi karta. Yeh guarantee sirf apni sharton par rehti hai: key sach mein insert hui ho, koi deletion ya bit-clearing na hua ho, aur query wahi `m`, `k` aur hash functions use kare. Koi shart todo — bits clear karke delete karo, alag hashes se rebuild karo, array corrupt karo — aur false negatives mumkin ho jaate hain. "Shayad present hai" ko hamesha asli store se confirm karo; "pakka absent hai" woh jawab hai jis par bharosa kar sakte ho.

### Variants: counting aur scalable

| Row | Standard bloom | Counting bloom | Scalable bloom |
| --- | --- | --- | --- |
| Kaise kaam karta hai | `m` bits; insert `k` bits set karta hai | Bits ki jagah `k` counters per key; insert badhata hai, delete ghatata hai | Standard filters ki chain; ek bhar jaaye toh bada wala jodo |
| Deletes | Support nahi; bit clear karna doosri keys tod sakta hai | Support hai, jab tak counters overflow na hon | Har filter ke andar support nahi |
| Memory | `p = 1%` par lagbhag 9.6 bits per key | 4-bit counters ke saath lagbhag 4 guna zyada: 10-million-key example ke liye 48 MB | Set ke saath badhti hai; kul layers ka jod hai |
| Query cost | Ek array mein `k` bit checks | `k` counter checks | Har layer check karo jab tak ek shayad na bole; cost layers ke saath badhti hai |
| Mukhya risk | Design `n` se zyada bharne par `p` tez badhta hai | Counter overflow, aur kabhi insert na hui key delete karna counts bigaadta hai | Layers ki false-positive rates jud jaati hain, jab tak har nayi layer tight na ki jaaye |

Kaunsa chunein? Standard filter se shuru karo aur set badle toh use samay-samay par rebuild karo. Counting tabhi lo jab deletes sach mein zaroori hon, aur scalable tabhi jab final set size sach mein agyaat ho.

### Failure modes aur ilaaj

Zyada bharna shaant failure hai: `n` design point se aage badhta hai toh bits saturate hote hain aur `p` chadhta hai, isliye zyada absent keys database tak jaati hain. Ilaaj: asli `n` ke liye headroom ke saath size karo, set bits ka fraction dekho, aur `p` bigadne se pehle bada rebuild karo ya scalable layer jodo.

"Shayad present hai" ko saboot samajhna correctness failure hai: design point par lagbhag 1% absent keys present lagti hain. Ilaaj: positive ko hamesha database ya disk se confirm karo; filter sirf negative lookups bachaata hai.

Standard filter se bits clear karke delete karna un bits ko share karne wali doosri keys ke liye false negatives banata hai — wahi ek error jo structure kabhi na karne ka vaada karta hai. Ilaaj: counting counters, ya fresh filter rebuild karke swap karna.

Purana filter operational failure hai: database mein judi lekin filter mein abhi na judi keys pakka absent padhti hain. Ilaaj: database write se pehle ya uske saath filter mein insert karo, aur rebuild hue filters atomically swap karo taaki queries aadha bana array kabhi na dekhein.

## Example

### Estimation: bache hue lookups

Maan lo har second 10,000 requests aisi keys maangti hain jo exist nahi karti — cache-patterns chapter wala cache-penetration pattern. Bina filter ke saari 10,000 database tak jaati hain. `p = 1%` wale filter ke saath lagbhag 9,900 memory mein 0 bit par reject ho jaati hain, aur lagbhag 100 false positives per second database tak jaakar kuch nahi paate. Filter present keys ke database checks nahi hatata; absent keys ke zyadaatar checks hatata hai. 10 million valid keys ke liye uski memory upar hisaab ki hui 12 MB hai.

### Code mein bloom filter

Yeh program definition wala 32-bit, `k = 3` filter banata hai. Do base hash functions `h1 + i × h2` ke roop mein judte hain (double hashing), aur positions print hote hain taaki trace haath se check ho sake. Pehle guess karo: chaar queries mein false positive kaun si hai?

```java BloomDemo.java run
import java.util.BitSet;

// Standard bloom filter: definitely absent, or probably present.
public class BloomDemo {
    static final int M = 32; // bits
    static final int K = 3;  // hash positions per key
    static BitSet bits = new BitSet(M);

    static int[] positions(String key) {
        int h1 = 0;
        int h2 = 7;
        for (char c : key.toCharArray()) {
            h1 = h1 * 31 + c;
            h2 = h2 * 37 + c;
        }
        h2 = h2 | 1; // odd step spreads positions better
        int[] pos = new int[K];
        for (int i = 0; i < K; i++) {
            pos[i] = Math.floorMod(h1 + i * h2, M);
        }
        return pos;
    }

    static void add(String key) {
        for (int p : positions(key)) {
            bits.set(p);
        }
        System.out.println("add " + key + " -> bits "
                + java.util.Arrays.toString(positions(key)));
    }

    static void query(String key) {
        boolean maybe = true;
        for (int p : positions(key)) {
            if (!bits.get(p)) {
                maybe = false;
            }
        }
        System.out.println("query " + key + " -> bits "
                + java.util.Arrays.toString(positions(key))
                + " : " + (maybe ? "probably present" : "definitely absent"));
    }

    public static void main(String[] args) {
        add("apple");
        add("banana");
        add("cherry");
        query("apple");
        query("mango");
        query("potato"); // never inserted: watch this one
        System.out.println("bits set: " + bits.cardinality() + " of " + M);
    }
}
```

**Expected output**

```output
add apple -> bits [26, 31, 4]
add banana -> bits [5, 22, 7]
add cherry -> bits [25, 6, 19]
query apple -> bits [26, 31, 4] : probably present
query mango -> bits [2, 31, 28] : definitely absent
query potato -> bits [7, 6, 5] : probably present
bits set: 9 of 32
```

Doosra program dikhata hai standard deletion guarantee kyun todti hai, aur counters use kaise theek karte hain. `guava` aur `peach` bit 17 share karte hain. Guess karo `guava` ko dono tarah delete karne par `peach` ka kya hota hai.

```java CountingBloomDemo.java run
import java.util.BitSet;

// Why clearing bits breaks other keys, and counters fix it.
public class CountingBloomDemo {
    static int[] positions(String key) {
        int h1 = 0;
        int h2 = 7;
        for (char c : key.toCharArray()) {
            h1 = h1 * 31 + c;
            h2 = h2 * 37 + c;
        }
        h2 = h2 | 1;
        int[] pos = new int[3];
        for (int i = 0; i < 3; i++) {
            pos[i] = Math.floorMod(h1 + i * h2, 32);
        }
        return pos;
    }

    public static void main(String[] args) {
        System.out.println("guava bits "
                + java.util.Arrays.toString(positions("guava")));
        System.out.println("peach bits "
                + java.util.Arrays.toString(positions("peach")));

        // Standard filter: delete by clearing bits.
        BitSet bits = new BitSet(32);
        for (int p : positions("guava")) bits.set(p);
        for (int p : positions("peach")) bits.set(p);
        for (int p : positions("guava")) bits.clear(p); // unsafe delete
        boolean peachMaybe = true;
        for (int p : positions("peach")) {
            if (!bits.get(p)) peachMaybe = false;
        }
        System.out.println("standard delete guava -> peach present? " + peachMaybe);

        // Counting filter: delete by decrementing counters.
        int[] counters = new int[32];
        for (int p : positions("guava")) counters[p]++;
        for (int p : positions("peach")) counters[p]++;
        for (int p : positions("guava")) counters[p]--; // safe delete
        boolean peachCounted = true;
        boolean guavaCounted = true;
        for (int p : positions("peach")) {
            if (counters[p] == 0) peachCounted = false;
        }
        for (int p : positions("guava")) {
            if (counters[p] == 0) guavaCounted = false;
        }
        System.out.println("counting delete guava -> peach present? " + peachCounted
                + ", guava present? " + guavaCounted);
        System.out.println("shared counter at bit 17: " + counters[17]);
    }
}
```

**Expected output**

```output
guava bits [30, 17, 4]
peach bits [17, 22, 27]
standard delete guava -> peach present? false
counting delete guava -> peach present? true, guava present? false
shared counter at bit 17: 1
```

## Dry run

Pehle program mein `apple`, `banana` aur `cherry` insert karne se nau alag bits set hote hain: 26, 31, 4, 5, 22, 7, 25, 6 aur 19. `apple` query karne par uske apne teeno bits set milte hain, isliye woh shayad present hai — aur asli system store mein confirm karega. `mango` ko bits 2, 31 aur 28 chahiye; bits 2 aur 28 zero hain, isliye `mango` pakka absent hai aur koi database check nahi chalta. `potato` ko bits 7, 6 aur 5 chahiye, jo `banana` (5 aur 7) aur `cherry` (6) ne set kiye the, isliye teeno 1 hain aur `potato` false positive hai: shayad present, lekin confirm karne wala database check kuch nahi paayega. 32 mein se 9 bits set hain, isliye is chhote filter ki false-positive sambhavna 1% production sizing se kahin zyada hai.

Doosre program mein `guava` bits 30, 17 aur 4 use karta hai, aur `peach` 17, 22 aur 27, isliye bit 17 shared hai. Standard filter mein `guava` ke bits clear karne se 17 bhi clear ho jaata hai, isliye `peach` ab absent padhta hai jabki woh insert hua tha — false negative. Counters ke saath bit 17 dono inserts ke baad 2 rakhta hai aur `guava` delete karne ke baad 1, isliye `peach` present rehta hai jabki `guava` absent padhta hai kyunki uske bits 30 aur 4 zero par laut gaye.

## Common mistakes

- "Shayad present hai" ko saboot samajhkar confirm karne wala database ya disk check chhod dena.
- Standard filter se bits clear karke delete karna, un bits ko share karne wali keys ke liye false negatives banana.
- Aaj ke `n` ke liye bina headroom size karna: insertions dugni hone se worked example 1% se lagbhag 15.7% false positives par gaya.
- Kamzor ya correlated hash functions use karte hue formula ko guarantee bolna; hisaab independent, uniform hashes maanta hai.
- Nayi keys filter mein insert karna bhool jaana, isliye asli keys pakka absent padhti hain.
- Bloom filter wahan use karna jahan exact jawab chahiye aur false positive sirf extra lookup nahi hai, jaise bina confirmation step ke payment ya permission check.

## Summary

- **Sirf do jawab.** 0 bit matlab pakka absent; saare 1 bits matlab shayad present, aur asli store mein confirm karna zaroori hai.
- **Hisaab size tay karta hai.** `p = (1 - e^(-kn/m))^k` aur optimal `k = (m/n) × ln 2`; lagbhag 9.6 bits per key `k = 7` ke saath `p` ko 1% ke paas deta hai.
- **Memory hi jeet hai.** Dus million keys ko `p = 1%` par lagbhag 12 MB chahiye, maane hue 32 bytes per key par hash set ke lagbhag 320 MB ke muqable.
- **False negatives nahi, sharton ke saath.** Guarantee ko asli insertion, bit-clearing deletes ka na hona, aur query samay wahi hashes aur size chahiye.
- **Variants ki keemat hai.** Counting filters 4-bit counters ke saath lagbhag chaar guna memory par deletes dete hain; scalable filters agyaat growth sambhalte hain lekin layer costs aur error rates judte hain.

Agla chapter crdts hai, jo un data types ko dekhta hai jinhe replicas bina coordination merge kar sakti hain.

## Practice

1. Ek filter `n = 2 million` keys ke liye lagbhag 9.6 bits per key aur `k = 7` ke saath design hai. Use kitni memory chahiye, MB mein?

:::answer
`m = 2,000,000 × 9.6 = 19.2 million bits`. 8 se bhaag dene par 2.4 million bytes, lagbhag 2.4 MB milta hai. False-positive rate 1% ke paas tabhi rehta hai jab insertions 2 million ke paas rahein.
:::

2. `m/n = 14.4` bits per key ke saath optimal `k` kya hai, poori sankhya par round karke?

:::answer
`k = (m/n) × ln 2 = 14.4 × 0.693 = 9.98`, isliye `k = 10` lo. Yeh sizing lagbhag 0.1% false-positive rate ko target karti hai.
:::

3. Ek service ko har second 6,000 absent-key requests milti hain aur uske filter ka `p = 2%` hai. Lagbhag kitni requests per second abhi database tak jaati hain?

:::answer
6,000 ka lagbhag 2%, isliye 120 requests per second false positives hain aur database tak jaati hain. Baaki 5,880 memory mein reject ho jaati hain.
:::

4. Tumhara filter 5 million keys ke liye design tha aur ab bina resize 10 million rakhta hai. `p` ka lagbhag kya hota hai, aur do ilaaj kya hain?

:::answer
Insertions design point se dugni ho gayi, isliye `p` tez badhta hai — worked sizing mein lagbhag 1% se lagbhag 15.7%. Ilaaj: bada filter rebuild karke atomically swap karo, ya scalable filter use karo jo nayi layer jodta hai.
:::

## Interview Q&A

:::qa
Bloom filter mein false positives kyun ho sakte hain lekin false negatives kyun nahi?
---
Bolo: "Key insert karne se uske k bits set hote hain, aur kuch unhe clear nahi karta, isliye insert hui key ko hamesha apne saare bits set milte hain. Absent key ko bhi doosri keys se set hue saare bits mil sakte hain, yahi false positive hai. Guarantee tabhi rehti hai jab deletes na hon aur wahi hashes use hon."
:::

:::qa
Bloom filter ka size kaise tay karte ho?
---
Bolo: "Main pehle false-positive rate chunta hoon: lagbhag 9.6 bits per key 1% deta hai. Phir optimal k bits-per-key guna ln 2 hai, isliye lagbhag 7 hashes. 10 million keys ke liye yeh 96 million bits, lagbhag 12 MB hai, aur commit karne se pehle main formula se p check karta hoon."
:::

:::qa
Production mein bloom filter kahan madad karta hai?
---
Bolo: "Yeh absent keys ke mehnge lookups ki raksha karta hai: cache-penetration traffic, ya yeh check karna ki kaun si storage files mein key ho sakti hai. Pakka-absent jawab database ya disk ko poori tarah chhod dete hain. Shayad-present jawab abhi asli store mein confirm hote hain, isliye correctness kabhi filter par depend nahi karti."
:::

:::qa
Set filter se bada ho jaaye toh kya tootta hai?
---
Bolo: "Bits saturate hote hain aur false-positive rate chadhta hai; mere example mein insertions dugni hone se woh 1% se lagbhag 15.7% ho gaya. Main headroom ke saath size karta hoon, set bits ka fraction dekhta hoon, aur bigadne se pehle bada rebuild karta hoon ya scalable layer jodta hoon."
:::

:::qa
Counting ya scalable: variant ki keemat kab dete ho?
---
Bolo: "Counting filters bits ki jagah counters rakhte hain taaki deletes kaam karein, 4-bit counters ke saath lagbhag chaar guna memory par. Scalable filters final size agyaat ho toh badi layers jodte hain, lekin query cost aur error rates layers mein judte hain. Warna main standard filter rakhkar use samay-samay par rebuild karta hoon."
:::

## Problems

Is course ke peeche ke official docs:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
3. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

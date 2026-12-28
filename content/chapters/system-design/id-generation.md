---
title: "ID generation"
slug: id-generation
section: system-design
description: "Snowflake ID (41-bit timestamp, 10-bit worker, 12-bit sequence), UUIDv4 banam UUIDv7, aur segment allocation — bina central lock ke unique ID."
tags: ["snowflake", "uuid", "ids"]
code: java
interview:
  prompt: "Many services must mint order ids that are unique and roughly time-ordered, without a central counter per id. In 90 seconds: what layout do you use and what breaks it?"
  junior: "I will use random UUIDs for every order because collisions are almost impossible. They are unique across services and need no coordination or central database."
  senior: "Snowflake layout in one 64-bit long: 41 bits of millisecond timestamp, 10 bits of worker, 12 bits of sequence, giving 1,024 workers and 4,096 ids per millisecond per worker for about 69.7 years from a custom epoch. That keeps ids compact and roughly time-ordered for index locality, unlike random UUIDv4, while UUIDv7 is the fallback when a standard format matters. The failure modes are duplicate worker ids and clock rollback, so workers get leased ids and the generator waits or refuses when time moves backwards."
---

## Why it matters

Railway ticket samjho: pehle date, phir counter number, phir minute ke andar ka serial. Tickets date se sort ho jaate hain, aur do counter ek ticket nahi chhaapte kyunki counter number alag hain. Snowflake ID ke liye tasveer sahi hai.

Plan na ho toh do writers dono ID `1` de dete hain, ya random ID index writes disk par bikhra dete hain. Interviewer poochta hai kai machines central counter bina unique, lagbhag time-ordered ID kaise banayein. Asli job: order ID, post ID, sharded database ki primary key.

## Definition

**ID generator** woh hai jo machines ke paar unique identifiers deta hai. **Snowflake ID** teen fields ko ek 64-bit integer mein pack karta hai: high bits mein timestamp, beech mein worker ID, aur low bits mein per-millisecond sequence. **UUID** ek 128-bit identifier hai; version 4 random hai, version 7 timestamp se shuru hota hai.

Is chapter ka golden rule yaad rakho: **uniqueness un fields se aati hai jo overlap nahi kar sakte, aur time order time ko sabse upar wale bits mein rakhne se aata hai.**

Chhota example: timestamp 1000 ms, worker 3, sequence 7. Alag bit ranges matlab koi doosra worker, millisecond, ya sequence wahi integer nahi bana sakta.

### How it works

### Snowflake layout, math ke saath

Is chapter mein classic layout hai: 1 sign bit (0 rakha jaata hai, taaki ID positive rahein), custom epoch se millisecond timestamp ke 41 bits, worker ID ke 10 bits, aur sequence ke 12 bits. Kul `1 + 41 + 10 + 12 = 64` bits, ek `long`.

- **Timestamp:** `2^41` milliseconds custom epoch se lagbhag 69.7 saal hain (`2^41 / (1000 × 60 × 60 × 24 × 365.25)`). Epoch launch date par rakho toh field product se zyada jeeyegi; 1970 dashkon ki range bekaar karega.
- **Worker:** `2^10 = 1024` workers, har generator ka alag ID — coordinator/lease se (agla `leader-election`) ya config se. Ek worker ID, millisecond, aur sequence share ho toh duplicate ID: yahi classic Snowflake haadsa hai.
- **Sequence:** `2^12 = 4096` ID per millisecond per worker, lagbhag 4.1 million per second. 1024 workers par format ki chhat `1024 × 4096 ≈ 4.19 million` ID per millisecond hai — throughput ka waada nahi. 4097th ID agle millisecond ka intezaar kare; sequence worker bits mein overflow kabhi na ho.

Time high bits mein hai, isliye baad wale millisecond ki ID pehle ki har ID ke baad sort hoti hai — lagbhag time-ordered keys, append-mostly inserts. Pakka nahi: slow-clock worker ki baad wali ID fast-clock wali se pehle sort ho sakti hai. Per-worker monotonicity pakki, global order lagbhag.

### Clock hi kamzor kadi hai

Timestamp wall clock hai, aur wall clocks kudti hain — NTP unhe use hue millisecond par peeche le jaaye toh sequence repeat hokar ID takra sakti hain. Production mein: chhota backward jump, clock ke aakhri timestamp tak intezaar; bada jump, mana karke alert. Chup-chaap generate karna hi duplicates banata hai.

ID jaankari leak karti hai: Snowflake ID se creation millisecond aur worker padha ja sakta hai, sequence gap volume batate hain. ID na secret hai, na authorization check.

### UUIDv4 banam UUIDv7

**UUIDv4** 16 bytes mein 122 random bits hai (6 fixed version/variant bits), hyphens ke saath 36 characters. Coordination nahi, collision na ke barabar: ek billion IDs par chance lagbhag `10^18 / (2 × 2^122) ≈ 10^-19`. Keemat index locality hai: random keys B-tree mein random jagah insert hoti hain (`indexing`); index memory se bada ho toh inserts random pages split karte hain. Chhoti cached table par farak kam; bahut badi par zyada.

**UUIDv7** (RFC 9562) pehle 48-bit Unix millisecond timestamp, phir 74 random bits rakhta hai. Nayi ID purani ke baad sort hoti hai, inserts right edge par jaate hain — par 16 bytes Snowflake ke 8 ke mukable, aur millisecond ke andar order random hai jab tak counter na use ho. Badle mein worker ID coordinate nahi karne padte. 100 million rows par raw size farak hi `100,000,000 × 8 = 800 MB` hai.

### Database auto-increment aur segment allocation

Ek sequence ya `AUTO_INCREMENT` seedha, compact, pakka ordered hai — aur ek database ko bottleneck aur single point of failure banata hai; do shards dono 1 se shuru karte hain. (Sequence tez hota hai; problem centralization aur sharding hai, speed nahi.)

**Segment allocation** beech ka raasta hai: server database se 1000 IDs ka block le kar local baant-ta hai. Hits block size se ghat-te hain — din ke 2,000,000 ID matlab 2,000 allocations. Keemat: crash par unused hissa hamesha skip (gap aam hai), ordering lagbhag, kyunki A 1–1000 se de raha ho sakta hai jab B 1001–2000 se de. Alag blocks uniqueness dete hain, order ya gaplessness nahi.

| Sawaal | Auto-increment | Segment allocation | UUIDv4 | UUIDv7 | Snowflake |
| --- | --- | --- | --- | --- | --- |
| Size | 8 bytes | 8 bytes | 16 bytes | 16 bytes | 8 bytes |
| Order | Pakka, ek counter | Lagbhag, crash par gap | Koi nahi | Millisecond tak | Millisecond tak, per worker pakka |
| Coordination | Har ID ek DB ko hit karti hai | Har block par ek DB hit | Koi nahi | Koi nahi | Worker ID ek baar assign |
| Index locality | Right edge par append | Zyadaatar append | Random inserts | Append-mostly | Append-mostly |
| Common pitfall | Shards takraate hain; DB bottleneck | Gap; mare server ke paas block | Scale par random page splits | 16 bytes; time leak hota hai | Duplicate worker ID; clock peeche kudta hai |

Chuno: ek database, auto-increment; kai writers, coordinator nahi, UUIDv7; tez rate par compact 64-bit keys worker-ID assignment ke saath, Snowflake; maujooda numeric ID aur bharosemand database, segments.

### Failure modes

- **Duplicate worker ID.** Worker 3 wale do generators ek hi millisecond mein ek jaise ID banate hain. Ilaj: worker ID lease ya coordinator se do, aur purana holder zinda ho sakta ho tab tak use dobara kabhi mat do.
- **Clock peeche chala jaaye.** NTP correction use hue millisecond ko dobara le aata hai. Ilaj: chhote jump ka intezaar karo, bade par mana karke alert karo; aakhri use hue timestamp se neeche ka timestamp kabhi mat use karo.
- **Sequence overflow.** Ek worker par ek millisecond mein 4096 se zyada ID. Ilaj: agle millisecond ka intezaar karo; worker bits mein overflow uniqueness bigaad deta hai.
- **Timestamp field khatam.** Custom epoch se 41 bits lagbhag 69.7 saal baad khatam hote hain. Ilaj: epoch soch kar chuno aur end date jaano; yeh calendar ki problem hai, surprise nahi.
- **Garam right edge.** Sequential keys inserts aakhri index page par jama karti hain, jo bhaari load par contend kar sakta hai. Phaili time-ordered keys (UUIDv7 random tail, Snowflake worker bits) ise naram karti hain.
- **ID ko secret samajhna.** Snowflake/UUIDv7 creation time batate hain; sequential ID volume bata kar guessing bulati hai. Authorization ownership check kare, "ID guess nahi hogi" par na ruke.

## Example

Pehle fixed inputs se Snowflake ID banao aur todo: timestamp 86,400,000 ms (epoch ke ek din baad), worker 3, sequence 7, phir 8, phir agla millisecond. Pehle andaaza lagao sabse bada kaun sa hai.

```java SnowflakeId.java run
public class SnowflakeId {
    // Layout: 41-bit timestamp | 10-bit worker | 12-bit sequence.
    static long compose(long timestampMs, long workerId, long sequence) {
        return (timestampMs << 22) | (workerId << 12) | sequence;
    }

    public static void main(String[] args) {
        long ts = 86_400_000L; // one day after the custom epoch
        long id7 = compose(ts, 3, 7);
        long id8 = compose(ts, 3, 8);
        long nextMs = compose(ts + 1, 3, 0);
        System.out.println("seq 7 id=" + id7);
        System.out.println("seq 8 id=" + id8);
        System.out.println("next ms seq 0 id=" + nextMs);
        System.out.println("decoded ts=" + (id7 >> 22)
                + " worker=" + ((id7 >> 12) & 0x3FF)
                + " seq=" + (id7 & 0xFFF));
        System.out.println("next ms is larger: " + (nextMs > id8));
    }
}
```

**Expected output**

```output
seq 7 id=362387865612295
seq 8 id=362387865612296
next ms seq 0 id=362387869806592
decoded ts=86400000 worker=3 seq=7
next ms is larger: true
```

Line by line: `timestampMs << 22` time ko 10 worker bits aur 12 sequence bits ke upar le jaata hai (`10 + 12 = 22`); `workerId << 12` worker ko sequence ke upar rakhta hai. Fields kabhi overlap nahi karte, isliye unhe OR karna exact hai. Decode shifts ulta karke `0x3FF` (10 bits) aur `0xFFF` (12 bits) se mask karta hai. (Output haath se trace kiye gaye hain; arithmetic dry run mein hai.)

Doosra, segment allocation: do servers 1000 ke block lete hain, ek crash ho jaata hai, aur uski unused IDs gap ban jaati hain.

```java SegmentAllocator.java run
public class SegmentAllocator {
    static long nextBlockStart = 1; // in production this row lives in the database

    static long[] takeBlock(int size) {
        long start = nextBlockStart;
        nextBlockStart += size;
        return new long[]{start, start + size - 1};
    }

    public static void main(String[] args) {
        long[] blockA = takeBlock(1000);
        long[] blockB = takeBlock(1000);
        System.out.println("A block " + blockA[0] + "-" + blockA[1]);
        System.out.println("B block " + blockB[0] + "-" + blockB[1]);
        System.out.println("A issues " + blockA[0] + ", " + (blockA[0] + 1)
                + ", " + (blockA[0] + 2));
        System.out.println("B issues " + blockB[0]);
        long usedByA = 3;
        System.out.println("A crashes; unused IDs skipped: " + (1000 - usedByA));
        long[] blockA2 = takeBlock(1000);
        System.out.println("A restarts with block " + blockA2[0] + "-" + blockA2[1]);
    }
}
```

**Expected output**

```output
A block 1-1000
B block 1001-2000
A issues 1, 2, 3
B issues 1001
A crashes; unused IDs skipped: 997
A restarts with block 2001-3000
```

## Dry run

`SnowflakeId` mein `86,400,000 << 22 = 362,387,865,600,000`; worker 3 `3 << 12 = 12,288` aur sequence 7 jodta hai, kul `362,387,865,612,295`. Agla millisecond poora `2^22 = 4,194,304` jodta hai, isliye uski sequence-0 ID pehle millisecond ki har ID ko hara deti hai. Decode shift aur mask se 86400000, 3, 7 wapas laata hai.

`SegmentAllocator` mein blocks banawat se hi alag hain: 1–1000, 1001–2000, phir crash ke baad 2001–3000. A ne apne block se 3 ID use ki, isliye `1000 - 3 = 997` ID hamesha ke liye skip ho gayin. Uniqueness poori der bani rahi; gaplessness nahi. Yahi trade poora design hai.

## Common mistakes

- **Worker ID share karna.** Duplicate Snowflake ID ka sabse tez raasta. Worker ID lease ya config se do, aur unhe sambhal kar retire karo.
- **Backward clock jump ko nazarandaaz karna.** "NTP sambhal lega" yahi duplicates ki jad hai. Intezaar karo ya mana karo; timestamp dobara kabhi mat use karo.
- **Sequence ko overflow hone dena.** Ek millisecond mein 4097 ID ko intezaar karna hoga, worker bits mein nahi ghusna.
- **Bahut badi table par bina soche UUIDv4 primary key.** Index memory se bada ho jaaye toh random inserts poore index mein pages split karte hain. UUIDv7 format rakhta hai aur locality theek karta hai.
- **Segment ID se gapless hone ki ummeed.** Crash par block ka baaki hissa design se skip hota hai. Gap chalega hi nahi toh yeh galat scheme hai.
- **Snowflake ID sort karke pakke global order ka daava.** Worker clocks skew karti hain; order workers ke paar lagbhag hai, ek ke andar pakka.

## Summary

- Snowflake 41-bit millisecond timestamp, 10-bit worker, aur 12-bit sequence ko 64 bits mein pack karta hai: lagbhag 69.7 saal ki range, 1024 workers, 4096 ID per millisecond per worker.
- Uniqueness overlap na karne wale fields se aati hai; high bits mein time baad wale milliseconds ko bada sort karata hai, jisse append-mostly index inserts aur lagbhag global order milta hai.
- Kamzor kadiyaan operational hain: duplicate worker ID aur backward clock jump collision karate hain, isliye worker lease se do aur clock jump par intezaar-ya-mana karo.
- UUIDv4 ko coordination nahi chahiye aur collision na ke barabar hai, par random keys B-tree inserts bikhra deti hain; UUIDv7 wahi 16-byte size par time order wapas laata hai, Snowflake ke 8 ke mukable.
- Auto-increment ek database par kendrit hota hai; segment allocation blocks se use amortize karta hai, gap aur lagbhag ordering ke badle bahut kam database hits lekar.

Agla `leader-election` taala gaya sawaal suljhata hai: exactly ek node lease kaise pakde — worker ID ke liye, ya leadership ke liye?

## Practice

1. Is chapter ke layout se timestamp 2,000,000 ms, worker 5, sequence 9 ki ID nikalo. Teen hisse dikhao.

:::answer
Timestamp hissa: `2,000,000 << 22 = 2,000,000 × 4,194,304 = 8,388,608,000,000`. Worker hissa: `5 << 12 = 20,480`. Sequence: 9. Fields overlap nahi karte, isliye ID `8,388,608,000,000 + 20,480 + 9 = 8,388,608,020,489` hai.
:::

2. Ek variant layout 39 timestamp bits, 12 worker bits, aur 12 sequence bits use karta hai (sign bit ke saath). Kitne workers, per worker per millisecond kitni ID, aur timestamp range lagbhag kitne saal?

:::answer
Workers: `2^12 = 4096`. Sequence: `2^12 = 4096` ID per millisecond per worker, bina badlaav. Timestamp: `2^39` milliseconds lagbhag `69.7 / 4 ≈ 17.4` saal hain, kyunki 2 bits kam range ko chaar guna chhota kar dete hain. Zyada workers, bahut chhoti zindagi — bit budget yahi trade majboor karta hai.
:::

3. Ek service segment allocation se din ki 5,000,000 ID banati hai, block size 500 hai. Din mein lagbhag kitne database allocations, aur server block ke beech crash ho toh IDs ka kya hota hai?

:::answer
Lagbhag `5,000,000 / 500 = 10,000` allocations roz, 5,000,000 alag counter hits ki jagah. Crash par us server ke block ka unused baaki hissa hamesha ke liye skip ho jaata hai, gap chhod kar; uniqueness par asar nahi padta kyunki blocks kabhi overlap nahi karte.
:::

4. Snowflake ID banate waqt ek worker ki clock 3 second peeche kud jaati hai. Saathi kehta hai: "Generate karte raho; sequence sambhal legi." Yeh galat kyun hai, aur generator ko kya karna chahiye?

:::answer
Worker un milliseconds par wapas jaayega jo woh pehle use kar chuka hai, aur ek hi worker ID aur repeat hoti sequence values ke saath woh wahi ID dobara bana sakta hai jo pehle de chuka hai — duplicates. Generator ko clock ke aakhri use hue timestamp se aage nikalne ka intezaar karna chahiye, aur 3 second jitne bade jump par chup-chaap intezaar ya generate karne ki jagah mana karke alert karna chahiye.
:::

## Interview Q&A

:::qa
Snowflake ID kaise kaam karti hai?
---
Say: "Yeh 41-bit millisecond timestamp, 10-bit worker ID, aur 12-bit per-millisecond sequence ko ek 64-bit integer mein pack karti hai. Isse custom epoch se lagbhag 69.7 saal, 1024 workers, aur 4096 ID per millisecond per worker milte hain. High bits mein time ID ko lagbhag creation time se sort karata hai, isliye index inserts right edge par rehte hain."
:::

:::qa
Production mein Snowflake ID kya todta hai?
---
Say: "Do generators ka ek worker ID share karna, aur clocks ka peeche kudna, dono duplicates banate hain. Main worker ID lease ya coordinator se deta hoon aur purana holder zinda ho sakta ho tab tak use dobara nahi deta. Backward clock jump par generator chhote jump ka intezaar karta hai aur bade par alert ke saath mana kar deta hai, timestamp dobara use karne ki jagah."
:::

:::qa
Primary key ke liye UUIDv4 ya UUIDv7?
---
Say: "Dono 16 bytes hain aur coordination nahi maangte, aur v4 collision na ke barabar hai. Par v4 random hai, isliye inserts B-tree mein bikharte hain aur index memory se bada ho toh pages split karte hain. V7 pehle 48-bit millisecond timestamp rakhta hai, isliye inserts phir append-mostly ho jaate hain; main v7 chunta hoon jab tak creation time ID se leak na hona ho."
:::

:::qa
Segment allocation sahi jawab kab hai?
---
Say: "Jab ID numeric rehni chahiye aur database counter hai par har ID par hit zyada hai: servers 1000 ID ke block le kar local baant-te hain, hits block size se ghat jaate hain. Keemat crash par gap aur lagbhag ordering hai. Gap chalega hi nahi toh yeh galat scheme hai."
:::

:::qa
Kya Snowflake ID pakka time order deti hai?
---
Say: "Ek worker ke andar haan — clock jumps handle hon toh ID monotonic badhti hai. Workers ke paar sirf lagbhag, kyunki unki clocks skew karti hain, isliye slow-clock worker ki baad wali real-time ID pehle sort ho sakti hai. Pakka global order chahiye toh woh consensus ya single-counter ki problem hai, ID format ki nahi."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [RFC 9562: Universally Unique IDentifiers (UUIDs)](https://www.rfc-editor.org/rfc/rfc9562.html)
2. [PostgreSQL: UUID type](https://www.postgresql.org/docs/current/datatype-uuid.html)
3. [PostgreSQL: sequence manipulation functions](https://www.postgresql.org/docs/current/functions-sequence.html)
4. [PostgreSQL B-tree indexes](https://www.postgresql.org/docs/current/btree.html)
5. [DynamoDB partition key design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)
6. [MDN crypto.randomUUID()](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID)

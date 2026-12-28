---
title: "BookMyShow seat booking"
slug: bookmyshow
section: lld
description: "Seat states AVAILABLE, HELD, BOOKED: TTL wala hold, expiry se seat free, aur kai seat ek saath all-or-nothing hold bina oversell ke."
tags: ["booking", "seat", "hold", "ttl", "oversell"]
code: java
template: concept
interview:
  prompt: "Thousands tap the same seat in one minute, payment takes a few minutes, and a family needs several seats together. Design hold and confirm so no seat is sold twice and none stays blocked forever."
  junior: "Each seat has a booked boolean. I check it is free, take payment, then set booked to true. If payment fails I set it back, and for a family I book the seats one by one."
  senior: "Model each seat as AVAILABLE, HELD, or BOOKED, with holder and expiry on a hold. Hold checks every requested seat first, then claims all of them in one atomic step, synchronized in one process or a conditional update across servers verifying rows changed equals seats requested, so a group hold is all-or-nothing. A TTL with lazy expiry plus a sweeper frees abandoned holds; the trade-off is seats look blocked during that window. Confirm rechecks holder and expiry, refunding a late payment, and the lock covers only check-and-claim, never the payment call."
---

## Why it matters

Friday ki shaam ko hazaron log ek hi minute mein ek hi seat tap karte hain. System ko woh seat exactly ek ko deni hai, us insaan ko kuch minute shaanti se payment karne dena hai, aur payment na aaye to seat wapas leni hai. Do baar bech di to do parivaar ek chair ke liye aayenge. Hamesha ke liye hold kar di to hall full dikhega jabki seat khaali padi hain. Interviewer check karta hai ki aapka design dono failure sambhalta hai ya nahi, sirf happy booking nahi.

Asli job mein: ticket, hotel room, aur appointment slot, sab isi hold-then-confirm pattern ko use karte hain.

## Definition

Seat ko ek chair samjho jispay naam ki card lagi hai. Khaali chair: koi card nahi. Aap seat tap karte ho to aapki card das minute ke liye lag jaati hai — yahi **hold** hai, aur das minute uski **TTL** (time to live) hai. Time pe payment kar diya to card permanent ho jaati hai: **booked**. Time khatm ho gaya to card hat jaati hai: seat agle insaan ke liye phir khaali hai. Ek seat, ek card, aur jab tak payment pending hai card pe hamesha expiry time hota hai.

## How it works

### Pehle requirements

- Show mein `A1`, `A2` jaise code wali seats hain. `B9` jaisa unknown code mana hota hai; woh kabhi seat nahi banata.
- User ek ya kai seat hold karta hai, payment karta hai, phir confirm karta hai. Kai seat hold karna all-or-nothing hai: ya har seat held hai, ya koi nahi.
- Hold fixed TTL ke baad expire hota hai, maan lo 10 minute. Expiry ke baad seat koi aur hold kar sakta hai.
- Ek seat kabhi do user ko nahi bikti, chahe dono ek hi moment pe tap karein.
- Sirf holder hi hold confirm kar sakta hai, aur sirf expiry se pehle.

Scope se bahar: payment gateway ke andar ki baatein, refund, aur seat recommendation. Payment ka result success ya failure banke aata hai; yeh design uspe react karta hai.

### Classes aur seat state machine

```text
Show     1 ---- * Seat
Seat     code, state, holder, holdExpiryMinute
Booking  user, seats, state (held / confirmed / expired)
Show     hold(user, codes, now) -> held or refused
         confirm(user, codes, now) -> booked or expired
```

Dil seat ki state machine hai. Code likhne se pehle use table mein likho:

| Current state | Event | Next state | Kaun kar sakta hai |
| --- | --- | --- | --- |
| AVAILABLE | hold | HELD | Koi bhi user |
| HELD | expiry se pehle confirm | BOOKED | Sirf holder |
| HELD | clock expiry ke paar | AVAILABLE | System, lazily ya sweeper se |
| HELD | doosre user ka hold | HELD (bina badlaav) | Koi nahi; mana |
| BOOKED | hold ya confirm | BOOKED (bina badlaav) | Koi nahi; mana |

Dhyan do is design mein AVAILABLE → BOOKED ka seedha jump nahi hai. Har booking HELD se guzarti hai, kyunki payment mein time lagta hai aur us time seat surakshit rehni chahiye. Yeh bhi dekho ki expiry bhi ek event hai: HELD seat jiska expiry guzar gaya, woh AVAILABLE maani jaati hai, chahe background job ne saaf kiya ho ya agli request ne pehle notice kiya ho. Doosre style ko lazy expiry kehte hain, aur pehla program wahi use karta hai: `now >= expiry` wala check `hold` aur `confirm` ke andar chalta hai.

### Design flow: hold, pay, confirm

Hold pehle har maangi seat check karta hai: hai ya nahi, aur AVAILABLE hai ya expired HELD hai. Jab saare check pass ho jaate hain tabhi woh saari seats pe holder aur expiry likhta hai. Koi bhi likhne se pehle sab check karna hi hold ko ek program mein atomic banata hai; `synchronized` keyword pakka karta hai ki do user apne check aur write aapas mein na ghusa dein. Confirm phir holder aur expiry dobara check karta hai, kyunki payment ke dauraan time khatm ho sakta hai. Confirm der se aaye to woh fail hota hai aur seats chhoot jaati hain — user ne kisi cheez ke liye payment kiya hi nahi, isliye payment side ko refund karna hoga; yeh zimmedaari bolna design ka hissa hai.

### Oversell trap

Classic bug: seat ko free padho, phir booked likho, do alag step mein. Dono user free padhte hain, dono likhte hain, dono ko confirmation milta hai. Ilaaj parking lot wala hi hai: check-and-claim ek atomic step. Ek Java program mein woh `synchronized` hai. Kai server pe woh database mein ek conditional update hai — seat ko sirf wahan update karo jahan uski state abhi bhi AVAILABLE hai (ya HELD hai aur expiry beet chuki hai) — aur phir verify karo ki badli hui rows ki ginti maangi seats ke barabar hai. Kam rows badli to koi aur seat jeet gaya; baaki rollback kar do.

### Trade-offs

| | TTL wala hold | Turant book, failure pe refund | Pessimistic lock | Optimistic version check |
| --- | --- | --- | --- | --- |
| Kya hai | Reserve, pay, confirm | Pehle becho, baad mein undo | Faisla karte waqt seat rows lock | Version na badla ho tabhi likho |
| Syntax | state + expiry fields | booked flag + refund flow | `synchronized` / row lock | `WHERE version = ?` |
| Kab use karein | Payment mein minute lagte hain | Free ya turant payment | Ek program, chhota critical section | Kai server, takraav kam |
| Speed ya memory | TTL ke dauraan seat blocked | Takraav pe refund aur gussa | Doosre rukte hain | Takraav pe retry |
| Aam galti | TTL bahut lambi, hall full dikhta hai | Do baar biki seat hall tak pahunchti hai | Payment ke dauraan lock pakde rehna | Rows changed check karna bhoolna |

TTL wala hold aur atomic claim chuno. Lock sirf check-and-write ke aas-paas rakho, payment call ke aas-paas kabhi nahi; minute tak pakda lock sabko rok deta hai.

### Failure modes

| Failure | Kya toot-ta hai | Bachav |
| --- | --- | --- |
| Do user ek seat hold karte hain | Oversell, do confirmation | Atomic check-and-claim; rows changed verify karo |
| Hold kabhi expire nahi hota | Seat hamesha blocked, hall full dikhta hai | Har hold pe TTL; lazy expiry aur ek sweeper job |
| Expiry ke baad confirm | Payment kiye user ke paas seat nahi | Confirm expiry check karta hai; payment side apne aap refund karta hai |
| Group hold ka aadha hissa safal | Parivaar hall mein bikhra | Koi bhi likhne se pehle saari seat check karo; koi fail ho to rollback |
| Unknown seat code `B9` | Bhoot seat ban jaati hai | Show ke seat map mein dekho; na mile matlab mana |
| Server ke clock alag-alag | Hold jaldi ya der se expire | Expiry check ke liye ek time source (database clock) |

### Extensibility, bina over-engineering ke

Premium show ke liye alag TTL: TTL ko parameter bana ke bhejo, nayi class mat banao. Price wali seat category: `Seat` pe price field jod do. Cancellation: BOOKED → AVAILABLE, refund rule ek method mein. Abhi kya nahi banana: recommendation engine, dynamic pricing, ya intezaar karne walon ki queue. Waitlist tab jodo jab product sach mein woh deta ho.

## Example

Seat `A1`: Neha minute 0 pe 10 minute TTL ke saath hold karti hai, Ravi minute 2 pe koshish karta hai, Neha minute 5 pe confirm karti hai, Ravi minute 6 pe phir koshish karta hai. Seat `A2`: Ravi minute 0 pe hold karta hai lekin minute 11 pe confirm karta hai, phir Neha minute 11 pe hold karti hai. Output se pehle saari chhah line guess karo.

```java SeatHold.java run
class Seat {
    final String code;
    String state = "AVAILABLE"; // AVAILABLE, HELD, BOOKED
    String holder;
    int expiryMinute;

    Seat(String code) {
        this.code = code;
    }

    synchronized String hold(String user, int now) {
        if (state.equals("BOOKED")) {
            return code + " taken";
        }
        if (state.equals("HELD") && now < expiryMinute) {
            return code + " held by " + holder;
        }
        // AVAILABLE, or HELD but expired: claim it.
        state = "HELD";
        holder = user;
        expiryMinute = now + 10;
        return code + " held for " + user + " till " + expiryMinute;
    }

    synchronized String confirm(String user, int now) {
        if (state.equals("HELD") && holder.equals(user) && now < expiryMinute) {
            state = "BOOKED";
            return code + " booked for " + user;
        }
        if (state.equals("HELD") && now >= expiryMinute) {
            state = "AVAILABLE";
            holder = null;
            return code + " expired for " + user;
        }
        return code + " cannot confirm for " + user;
    }
}

public class SeatHold {
    public static void main(String[] args) {
        Seat a1 = new Seat("A1");
        System.out.println(a1.hold("Neha", 0));
        System.out.println(a1.hold("Ravi", 2));
        System.out.println(a1.confirm("Neha", 5));
        System.out.println(a1.hold("Ravi", 6));
        Seat a2 = new Seat("A2");
        System.out.println(a2.hold("Ravi", 0));
        System.out.println(a2.confirm("Ravi", 11));
        System.out.println(a2.hold("Neha", 11));
    }
}
```

**Expected output**

```output
A1 held for Neha till 10
A1 held by Neha
A1 booked for Neha
A1 taken
A2 held for Ravi till 10
A2 expired for Ravi
A2 held for Neha till 21
```

Line by line: Neha ka hold expiry 0 + 10 = 10 set karta hai. Ravi minute 2 pe HELD paata hai aur 2 < 10 hai, isliye woh mana sunta hai aur kuch nahi badalta. Neha minute 5 pe, expiry se pehle, confirm karti hai, isliye seat BOOKED ho jaati hai. Ravi minute 6 pe ab `taken` sunta hai, `held by` se alag mana, kyunki booked final hai. `A2` pe Ravi minute 11 pe confirm karta hai, lekin 11 >= 10 hai, isliye hold expired hai, seat AVAILABLE pe wapas aati hai, aur Neha use turant 11 + 10 = 21 tak hold kar sakti hai.

Ab kai seat ek saath. Neha `A1` aur `A2` hold karti hai. Ravi `A2` aur `A3` ek saath maangta hai. Phir Ravi `A3` akeli maangta hai, aur `B9` maangta hai. Chaar line guess karo, khaaskar yeh ki Ravi ki fail hui group request mein `A3` ka kya hota hai.

```java HoldMany.java run
import java.util.LinkedHashMap;
import java.util.Map;

class Show {
    final Map<String, String> holderBySeat = new LinkedHashMap<>();

    void addSeat(String code) {
        holderBySeat.put(code, null); // null means free
    }

    // All-or-nothing: check every seat first, then write every seat.
    synchronized String holdAll(String user, String... codes) {
        for (String code : codes) {
            if (!holderBySeat.containsKey(code)) {
                return "no seat " + code;
            }
            if (holderBySeat.get(code) != null) {
                return code + " taken, nothing held for " + user;
            }
        }
        for (String code : codes) {
            holderBySeat.put(code, user);
        }
        return "held " + String.join(",", codes) + " for " + user;
    }

    String status(String code) {
        String holder = holderBySeat.get(code);
        return code + " " + (holder == null ? "free" : "held by " + holder);
    }
}

public class HoldMany {
    public static void main(String[] args) {
        Show show = new Show();
        show.addSeat("A1");
        show.addSeat("A2");
        show.addSeat("A3");
        System.out.println(show.holdAll("Neha", "A1", "A2"));
        System.out.println(show.holdAll("Ravi", "A2", "A3"));
        System.out.println(show.status("A3"));
        System.out.println(show.holdAll("Ravi", "A3"));
        System.out.println(show.holdAll("Ravi", "B9"));
    }
}
```

**Expected output**

```output
held A1,A2 for Neha
A2 taken, nothing held for Ravi
A3 free
held A3 for Ravi
no seat B9
```

Doosri line poora sabak hai. Ravi ki group request `A2` pe fail hoti hai, aur kyunki check loop koi bhi write loop shuru hone se pehle khatm ho jaata hai, `A3` ko haath hi nahi laga — teesri line saabit karti hai ki woh abhi bhi free hai. Agar code har seat ko check karte-karte likhta jaata, to Ravi fail hui request se chupchaap `A3` ka maalik ban jaata. Aakhir mein `B9` ko `no seat` mana milta hai, kyunki map lookup fail hota hai; seat book karne ki koshish use kabhi banati nahi.

Khud try karo. Seat Neha ke liye minute 10 tak HELD hai. Exactly minute 10 pe Ravi use hold karne ki koshish karta hai. Held ya mana, aur kaun sa comparison faisla karta hai?

:::answer
Ravi ko hold milta hai, minute 20 tak. Mana ki shart `now < expiryMinute` hai, aur 10 < 10 false hai, isliye purana hold apne expiry minute pe expired maana jaata hai. Boundary ka faisla likhna aur test karna chahiye, kyunki "till 10" do tareeke se padha ja sakta hai; yeh code use "minute 10 se free" padhta hai.
:::

## Common mistakes

- "Free" padhna aur "booked" likhna do step mein, taaki dono user read pass karke seat oversell kar dein.
- Group request mein seat ek-ek karke hold karna, aur baad wali seat fail ho to aadha held group chhod dena.
- Hold pe TTL na hona, taaki chhode hue payment seat hamesha ke liye rok dein.
- Expiry aur holder dobara check kiye bina confirm karna, taaki der se aaya ya galat user seat book kar le.
- Poore payment ke dauraan lock pakde rehna, har doosre user ko minute tak rokna.
- Unknown code book ho to seat bana dena, use mana karne ki jagah.

## Summary

- **Pehle state machine.** AVAILABLE → HELD → BOOKED, expiry pe HELD → AVAILABLE. BOOKED pe seedha jump nahi.
- **Har hold pe TTL.** Yahan das minute; expiry hold aur confirm ke andar lazily check hoti hai.
- **Atomic claim.** Check-and-write ek step mein, ya ek conditional update jisme rows changed verify ho.
- **All-or-nothing group.** Koi bhi seat likhne se pehle har seat check karo.
- **Mana bhi jawab hai.** `held by`, `taken`, `expired`, aur `no seat` har ek user ko batata hai ki aage kya kare.

Agla chapter elevator hai, jahan hilne wali cheez seat nahi cabin hai, aur request ki queue tay karti hai ki woh kahan jaayegi.

## Practice

1. Seat `C1` Asha ke liye minute 15 tak HELD hai. Asha minute 15 pe confirm karti hai. Booked ya expired? Minute 14 pe confirm kare to?

:::answer
Minute 15 pe confirm expired banke fail hota hai, kyunki safalta ki shart ko `now < expiryMinute` chahiye aur 15 < 15 false hai. Minute 14 pe 14 < 15 true hai aur Asha holder hai, isliye seat BOOKED ho jaati hai. Ek minute faisla karta hai, isliye boundary ka rule requirements mein hona chahiye, andaze mein nahi.
:::

2. Show mein seats `A1`, `A2`, `A3` hain, sab free. Meera ek request mein `A1`, `A2`, `A3` hold karti hai. Kabir phir ek request mein `A3`, `A1` maangta hai. Kabir kya sunta hai, aur uske liye kya held hai?

:::answer
Woh sunta hai ki `A3` taken hai aur uske liye kuch held nahi hai. Check loop pehle `A3` pe takraata hai, Meera ka hold paata hai, aur koi write se pehle laut jaata hai, isliye `A1` ko bhi haath nahi lagta. Kabir ke liye kuch held nahi hai; group request kabhi aadha hold peeche nahi chhodti.
:::

## Interview Q&A

:::qa
Ek seat do baar bikne se kaise rokoge?
---
Claim atomic hona chahiye. Ek program mein check-and-write ke aas-paas `synchronized`. Server ke paar, ek conditional update jo sirf un seats ko badle jo abhi bhi AVAILABLE hain ya expired-HELD hain, phir verify karo ki badli rows maangi seats ke barabar hain; warna rollback. Ek line mein bolo: "Free padh ke booked likhna do step mein kabhi mat karo."
:::

:::qa
Seedha book karne ki jagah TTL wala hold kyun?
---
Payment mein minute lagte hain, aur un minute mein seat doosre khariddaaron se surakshit rehni chahiye lekin payment fail ho to hamesha ke liye kho bhi nahi jaani chahiye. Hold khariddaar ko sahi window deta hai, aur TTL chhodi hui seat ko bikri pe wapas laata hai. Bahut lambi TTL hall ko full dikhaati hai; bahut chhoti payment ko jaldi mein daalti hai. Das minute product ka faisla hai, aur main use waisa hi bolunga.
:::

:::qa
Group ko chaar seat ek saath chahiye. Ek taken hai. Kya hota hai?
---
Kuch held nahi hota. Main chaaron seat pehle check karta hoon aur tabhi likhta hoon jab chaaron pass hon, ek atomic step ke andar. Aadha hold group ko baant deta hai aur woh seat rok deta hai jo woh shayad use bhi na karein. User sunta hai kaun si seat fail hui aur phir chun sakta hai.
:::

:::qa
Payment safal hua lekin confirm se pehle hold expire ho gaya. Ab kya?
---
Confirm fail hona chahiye, kyunki seat shayad pehle se kisi aur ki hai; phir bhi book karna oversell hoga. Design user ko automatic refund aur saaf message deta hai. Main is case ko design mein bolta hoon, yeh dikhawa karne ki jagah ki payment aur confirm ek hi pal hain.
:::

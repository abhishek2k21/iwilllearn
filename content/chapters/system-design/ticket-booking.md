---
title: Ticket booking
slug: ticket-booking
section: system-design
description: "200,000 buyers 10 minute mein 20,000 seats ke peeche hain, lagbhag 333 arrivals/s; 5 minute ka seat hold aur database constraint overselling rokta hai."
tags: [tickets, seat-hold, queue, optimistic-locking]
code: java
interview:
  prompt: "200,000 buyers chase 20,000 seats in 10 minutes. In 90 seconds: how do holds, payment and the seat map work so no seat is ever sold twice?"
  junior: "Check the seat is free, lock the row while the user pays, then mark it booked. Cache the seat map and overselling should not happen."
  senior: "Expect about 333 arrivals/s and roughly 4,000 live holds, so cache the seat map against about 10,000 polling reads/s but make the hold authoritative: one atomic conditional update in the database with a 300-second TTL, backed by a unique booking constraint. Never hold a row lock through payment. Confirm only after re-checking hold token and expiry with an idempotency key, so a late payment webhook after resale refunds instead of double-selling, and use a waiting room to smooth demand that is 10 buyers per seat."
---

## Why it matters

Ticket booking tay seats ki daud hai. Do buyers aakhri seat ke liye paisa dein to ek ko refund aur gussa milega. Seats hamesha lock ki to chhode checkouts inventory rok denge. Asli job mein yeh concert, train, hotel aur flash sale mein dikhta hai.

## Definition

Cinema counter socho: clerk seat A12 par kuch minute aapka naam lagata hai jab tak aap paisa dete ho; aap chale gaye to naam hat jaata hai. Seat hold wahi karta hai: payment seat pakki karti hai, expiry ya failure use khol deti hai. Yahan hold 5 minute, 300 seconds, ka hai.

### Pehle requirements

Functional: seat map, seats hold karna, payment lena, booking pakki karna, failure ya expiry par seats kholna, general admission count aur number wali seats dono. Non-functional: ek seat do baar kabhi nahi bikti, bots aur retries ko zyada fayda nahi, seat map bheed mein bhi tez, aur dheeri ya duplicate payment se saaf recovery. Hold ke liye speed se zyada sahi hona zaroori hai.

### Estimation, math ke saath

Maan lo ek mashhoor show mein 20,000 seats hain aur pehle 10 minute mein 200,000 buyers aate hain.

| Item | Math | Result |
| --- | --- | --- |
| Buyer arrivals | 200,000 / 600 s | lagbhag 333 arrivals/s |
| Demand vs supply | 200,000 buyers / 20,000 seats | 10 buyers per seat |
| Seat-map reads | 50,000 waiting users, har 5 s polling | lagbhag 10,000 reads/s |
| Concurrent holds | 2,000 holds/min × 2 min average hold | ek saath lagbhag 4,000 holds |
| Hold TTL | Chuna hua checkout window | 300 s (5 minute) |

Concurrent holds mein Little's law lagta hai: 2,000 holds per minute lagbhag 33/s hai, aur 33 × 120 s lagbhag 4,000 live holds hote hain. Storage chhota hai, 20,000 seat rows. Dabav best seats ke liye takraav aur seat-map reads ka hai: reads cache karo, holds ko ek-ek karke chalao.

### TTL ke saath seat holds

Flow hai: pehle hold, phir payment. Hold ek atomic conditional update hai: seat tabhi lo jab woh available ho ya purana hold expire ho chuka ho. PostgreSQL mein yeh ek `UPDATE ... WHERE status = 'AVAILABLE' OR hold_expires_at < now() ... RETURNING` hai; Redis mein `SET hold:show:seat buyer NX EX 300` hai, matlab sirf tab set karo jab na ho, 300 seconds mein expire. Sirf ek buyer jeetega; haarne wale ko `409 Conflict` milega aur woh doosri seat chunege. App code mein pehle read phir write kabhi mat karo: do buyers likhne se pehle dono `AVAILABLE` padh sakte hain.

Har hold ke saath hold ID ya token, buyer aur expiry time hota hai. Confirm karte waqt teeno ek saath check hote hain: seat ab bhi isi buyer ke paas hai, isi token ke saath, aur hold expire nahi hua. Confirmed bookings par database unique constraint, ek show aur seat par ek active booking, aakhri bachaav hai, chahe cache ya lock layer gadbad kare.

General admission mein seat row nahi hoti, isliye count par optimistic locking use karo: `available` aur `version` padho, phir sirf `WHERE version = ? AND available > 0` par update karo. Update 0 rows badle to koi aur pehle ticket le gaya; dobara padh kar kuch baar retry karo, phir sold out batao. Chhoti hold transaction ke liye pessimistic row lock bhi chal sakta hai, lekin user ke payment karne ke minutes tak database lock kabhi mat roko.

### Queue ki fairness

Jab demand 10 buyers per seat ho, to sabko hold endpoint par hamla karne dena tez network, retries aur bots ko inaam deta hai. Virtual waiting room buyers ko us rate par andar leta hai jo checkout sambhal sake, jaise hamare estimate mein 2,000 admissions per minute, aur har admitted buyer ko chhoti umar wala signed token deta hai.

Fairness par imaandaar raho. First-come pehle click karne wale, ya script, ko inaam deta hai. Kai sales pre-sale arrivals ka order random karti hain, phir first-come chalti hai. Rule saaf batao; perfect fairness ka vaada mat karo. Hold limits, rate limits, bot checks aur imaandaar wait estimate rakho.

### Payment timeout aur hold kholna

Payment dheera aur anishchit hissa hai, isliye uski failures ke liye design karo:

- Payment samay par safal ho: hold token aur expiry ke against atomically confirm karo, phir seat `BOOKED` likho.
- Payment fail ho ya user cancel kare: hold turant kholo taaki seat wapas bik sake.
- Payment timeout ho: result unknown hai, fail nahi. Hold ko TTL tak rakho jab tak payment provider se asal status poochhte ho, idempotency key ke saath taaki retry do baar charge na kare. Payment chapter mein yeh detail mein hai.
- Hold expire hone aur seat dobara bikne ke baad payment safal ho: confirm mat karo. Confirm update 0 rows se milega, isliye der wale buyer ko khud refund karo aur saaf batao.

Payment asal mein chal raha ho to hold ek baar, thodi der ke liye, badhana theek hai. Hamesha badhana ruki inventory wali samasya wapas la dega.

### Hot event ka takraav

Seat map ko chhote TTL ke saath cache karo; kuch seconds purana map dekhna theek hai kyunki malik hold tay karta hai, map nahi. Inventory ko show aur section se baanto, hold transactions chhoti rakho, sale se pehle caches garam karo, aur per account holds rate-limit karo. Redis holds takraav achhe se jhelte hain, lekin uski expiry aur failover sahi hone ki chinta ban jaate hain; database constraint ki baat aakhri rehti hai.

### Trade-offs

| Choice | Fayda | Keemat | Kab chuno |
| --- | --- | --- | --- |
| Database row mein hold | Sach ka ek source, constraints taiyaar | Best seats par hot-row takraav | Number wali seats ke liye default |
| Redis mein TTL hold | Bahut tez, expiry khud hoti hai | Failover par sahi rakhne wala extra system | Bahut badi flash sale, DB aakhri bachaav |
| Count par optimistic locking | Lock nahi rukta, simple retries | Zyada takraav par retries badhti hain | General admission inventory |
| Lamba hold TTL | Aaram se checkout, kam khoye payments | Chhodne wale seats rok dete hain | Payment mein OTP ya bank steps hon |
| Chhota hold TTL | Inventory jaldi wapas | Dheere payers seat kho kar retry karte hain | Simple, tez payment methods |
| Waiting room queue | Load smooth, fairness samjhaya ja sakta hai | Extra build, users ko intezaar dikhta hai | Demand supply se bahut zyada ho |

### Failure modes aur ilaaj

- Do buyers, ek seat: atomic conditional update ek ko jeetne deta hai; doosre ko `409` aur taza seat map milta hai.
- Buyer checkout chhod de: 300-second TTL bina cleanup job ke seat khol deta hai; sahi hona sweeper par nirbhar nahi hona chahiye.
- Payment webhook der se aaye, expiry aur dobara bikne ke baad: confirm 0 rows se milta hai, isliye system double-sell ki jagah refund karta hai.
- Duplicate payment confirmation: idempotency key aur unique booking constraint doosri confirmation ko no-op bana dete hain.
- Seat-map cache purana data de: users li hui seat hold karne ki koshish karke `409` pa sakte hain; yeh chalega, kyunki hold check hi asal hai.
- Sale ke beech hold service ya Redis fail ho: database holds par wapas jao, queue se admissions dheere karo, aur database constraint ke bina booking kabhi pakki mat karo.

## Example

Buyer 1 seat A12 ko 300 seconds ke liye hold karke payment karta hai. Buyer 2 usi window mein wahi seat maange to use `409 Conflict` milta hai. Buyer 1 payment na kare to hold expire hota hai aur A12 map par wapas aa jaati hai.

:::diagram
title: Pehle hold, phir payment
caption: Waiting room buyers ko tay rate par andar leta hai, atomic 300-second hold seat ek buyer ke liye rokta hai, payment use pakka karti hai, aur expiry ya failure use khol deti hai.
lane: buyers | waiting room | booking api
lane: booking api | seat inventory db
lane: booking api | payment provider
:::

```http
POST /v1/shows/sh_901/holds HTTP/1.1
Host: tickets.example.com
Content-Type: application/json

{ "seatId": "A12", "buyerId": "usr_101" }
```

```sql illustrative
-- Atomic hold: one winner, expired holds are reclaimable
UPDATE seats
SET status = 'HELD', held_by = 'usr_101',
    hold_token = 'hold_77c1',
    hold_expires_at = now() + interval '300 seconds'
WHERE show_id = 'sh_901' AND seat_id = 'A12'
  AND (status = 'AVAILABLE'
       OR (status = 'HELD' AND hold_expires_at < now()))
RETURNING seat_id, hold_expires_at;

-- Confirm only if this buyer still holds it and it has not expired
UPDATE seats SET status = 'BOOKED'
WHERE show_id = 'sh_901' AND seat_id = 'A12'
  AND status = 'HELD' AND hold_token = 'hold_77c1'
  AND hold_expires_at >= now()
RETURNING seat_id;
-- Final guard: one active booking per seat
CREATE UNIQUE INDEX one_booking_per_seat
  ON bookings (show_id, seat_id) WHERE status = 'CONFIRMED';
```

Pehla program logical clock ke saath hold dikhata hai, taaki expiry trace karna aasan ho. Time sale khulne se seconds mein hai.

```java SeatHold.java run
import java.util.HashMap;
import java.util.Map;

public class SeatHold {
    // seat -> "buyer:expirySecond"; a hold lives for 300 seconds
    static Map<String, String> holds = new HashMap<>();
    static final int TTL = 300;

    static boolean tryHold(String seat, String buyer, int now) {
        String current = holds.get(seat);
        if (current != null) {
            int expiry = Integer.parseInt(current.split(":")[1]);
            if (now < expiry) {
                System.out.println(now + "s " + buyer + " cannot hold " + seat);
                return false;
            }
        }
        holds.put(seat, buyer + ":" + (now + TTL));
        System.out.println(now + "s " + buyer + " holds " + seat
            + " until " + (now + TTL) + "s");
        return true;
    }

    static void confirm(String seat, String buyer, int now) {
        String current = holds.get(seat);
        if (current != null && current.startsWith(buyer + ":")
                && now < Integer.parseInt(current.split(":")[1])) {
            holds.remove(seat);
            System.out.println(now + "s " + buyer + " booked " + seat);
        } else {
            System.out.println(now + "s " + buyer + " confirm failed for " + seat
                + ", refund if paid");
        }
    }

    public static void main(String[] args) {
        tryHold("A12", "buyer1", 0);
        tryHold("A12", "buyer2", 10);
        confirm("A12", "buyer2", 20);
        tryHold("A12", "buyer2", 301);
        confirm("A12", "buyer1", 310);
        confirm("A12", "buyer2", 320);
    }
}
```

**Expected output**

```output
0s buyer1 holds A12 until 300s
10s buyer2 cannot hold A12
20s buyer2 confirm failed for A12, refund if paid
301s buyer2 holds A12 until 601s
310s buyer1 confirm failed for A12, refund if paid
320s buyer2 booked A12
```

Doosra program general admission ke liye optimistic locking dikhata hai: version number ticket count ki hifazat karta hai, aur purana version oversell ki jagah fail ho jaata hai.

```java GeneralAdmission.java run
public class GeneralAdmission {
    // Shared inventory: tickets left, and a version that changes per sale
    static int available = 2;
    static int version = 7;

    static boolean buy(String buyer, int seenVersion) {
        if (seenVersion != version || available == 0) {
            System.out.println(buyer + " failed: version " + seenVersion
                + ", available " + available);
            return false;
        }
        available--;
        version++;
        System.out.println(buyer + " bought, available " + available
            + ", version " + version);
        return true;
    }

    public static void main(String[] args) {
        int seenByA = version;
        int seenByB = version;
        buy("A", seenByA);
        buy("B", seenByB);
        buy("B", version);
        buy("C", version);
    }
}
```

**Expected output**

```output
A bought, available 1, version 8
B failed: version 7, available 1
B bought, available 0, version 9
C failed: version 9, available 0
```

Asal system mein version check ek conditional `UPDATE ... WHERE version = ? AND available > 0` hota hai, taaki check aur ghataana doosra buyer beech mein na kaat sake.

## Dry run

Buyer1 0s par A12 ko 300s tak hold karta hai; buyer2 ko 10s par mana hota hai aur woh woh seat confirm bhi nahi kar sakta jo uske paas hai hi nahi. Buyer1 payment nahi karta, isliye 301s par buyer2 A12 ko 601s tak le leta hai. Buyer1 ka der wala confirm 310s par fail hota hai, aur agar usne paisa diya tha to yahi refund ka pal hai. Buyer2 320s par confirm karta hai. Ek seat, ek booking.

`GeneralAdmission` mein A aur B dono version 7 padhte hain jab 2 tickets bache hain. A pehle khareedta hai: available 1 aur version 8 ho jaata hai. B ki purane version 7 wali koshish bina kuch badle fail hoti hai. B dobara padh kar version 8 se retry karta hai aur aakhri ticket leta hai: available 0, version 9. Phir C fail hota hai kyunki kuch bacha nahi. Count kabhi negative nahi hota, isliye event oversell nahi hota.

## Common mistakes

- App mein seat status padh kar phir likhna, ek atomic conditional update ki jagah.
- Bina TTL ke holds, jisse chhode hue checkouts haath se safaai tak seats rok dein.
- Hold token aur expiry dobara check kiye bina payment success par confirm karna.
- User ke payment karte waqt database row lock rokna, jisse baaki sab minutes tak atkein.
- Bheed mein har poll par seat map database se dena, cache ki jagah.
- Bots, kai accounts aur retry storms ko nazarandaaz karke perfect fair queue ka vaada karna.
- Payment timeout ko failure samajh kar seat dobara bechna, jabki charge ab bhi safal ho sakta hai.

## Summary

- 20,000 seats ke liye 10 minute mein 200,000 buyers par lagbhag 333 arrivals/s aur lagbhag 4,000 live holds ki taiyaari rakho; samasya storage nahi, takraav hai.
- Payment se pehle ek atomic conditional update aur 300-second TTL ke saath hold karo; ek seat sirf ek buyer jeetega.
- Sirf live hold token ke against confirm karo, aur unique database constraint ko oversell ke against aakhri bachaav rakho.
- Waiting room buyers ko checkout ki speed par andar leta hai; fairness ka rule imaandaari se batao aur per account holds seemit rakho.
- Payment timeout matlab unknown: hold ko TTL tak rakho, provider se idempotently check karo, aur dobara bikne ke baad success aaye to refund karo.

Agla chapter notification system hai, jahan daud ki jagah bahut saare messages bina spam kiye bhejna hai.

## Practice

1. Ek stadium mein 50,000 seats hain aur pehle 15 minute mein 600,000 buyers aate hain. Arrivals per second aur buyers per seat ka andaza lagao. Holds 3,000 per minute bante hain aur average 90 seconds rehte hain, to ek saath kitne holds live hain?

:::answer
Arrivals: 600,000 / 900 s lagbhag 667 arrivals/s hai. Buyers per seat: 600,000 / 50,000 = 12. Little's law se live holds: 3,000 per minute matlab 50 per second, aur 50 × 90 s = ek saath 4,500 holds.
:::

2. General admission mein version 20 par 1 ticket bacha hai. Buyers X aur Y dono version 20 padhte hain. X khareedta hai, phir Y version 20 se koshish karta hai, phir Y dobara padh kar retry karta hai. Har step ke baad available aur version batao.

:::answer
X khareedta hai: available 1 se 0 aur version 20 se 21 hota hai. Y purane version 20 se koshish karke fail hota hai; kuch nahi badalta. Y version 21 dobara padh kar retry karta hai, lekin available 0 hai, isliye Y sold out fail hota hai. Aakhri haalat: available 0, version 21, aur sirf ek ticket bika.
:::

3. Ek buyer ka hold 300s par expire hota hai. Uska payment provider 280s par timeout hota hai, seat 305s par dobara bik jaati hai, aur 320s par provider confirm karta hai ki pehle buyer ne asal mein paisa diya tha. System ko kya karna chahiye, aur kaun se design choices nuksaan kam karte?

:::answer
Pehle buyer ka confirm fail hoga; system use khud refund kare, doosri booking cancel na kare. Nuksaan kam karne ke liye timeout ko unknown samajh kar expiry se pehle provider se poochho, payment chal raha ho to hold ek baar badhao, payment idempotent rakho.
:::

## Interview Q&A

:::qa
Do buyers ko ek hi seat book karne se kaise rokoge?
---
Payment se pehle ek atomic conditional update se hold karo: sirf tab lo jab seat available ho ya purana hold expire ho. Ek jeetega, haarne wale ko 409 milega. Confirm token aur expiry dobara check karta hai; unique booking constraint aakhri bachaav hai.
:::

:::qa
Holds ko TTL kyun chahiye, aur kitna lamba ho?
---
Bina TTL ke chhode hue checkouts seats rok dete hain. TTL ko OTP steps samet asal checkout time se naapo; yahan 300 seconds hai. Lamba TTL inventory rokta hai, chhota dheere payers ko saza deta hai. Payment chal raha ho to ek chhoti extension do.
:::

:::qa
Seats se kahin zyada buyers wala hot event kaise sambhaloge?
---
Checkout ki rate par andar lene wala waiting room, cached seat map, chhote atomic holds, show aur section se baanti inventory, per-account hold limits, aur imaandaari se bataya fairness rule.
:::

:::qa
Payment timeout ho to kya hota hai?
---
Timeout matlab unknown hai. Hold ko TTL tak rakho, provider se idempotently asal status poochho, aur hold live ho tabhi confirm karo. Expiry aur dobara bikne ke baad success aaye to khud refund karo.
:::

:::qa
Number wali seats aur general admission mein kya badalta hai?
---
Number wali seats alag rows hain jo conditional update se li jaati hain. General admission ek count hai, isliye optimistic locking use karta hoon: sirf tab update karo jab version wahi ho jo padha tha aur tickets bache hon, kuch retries ke baad sold out batao. Dono mein database bachaav rehta hai.
:::

:::qa
Redis holds ya database holds?
---
Database holds sach ka ek source rakhte hain aur constraints taiyaar milte hain; yahi mera default hai. Redis holds TTL ke saath bahut badi flash sale ka takraav jhelte hain, lekin expiry, persistence aur failover sahi hone ki chinta bante hain. Redis ho to bhi database unique constraint ki baat aakhri hai.
:::

## Problems

Conditional updates, constraints aur conflict semantics par official references:

1. [PostgreSQL UPDATE](https://www.postgresql.org/docs/current/dml-update.html)
2. [PostgreSQL Unique Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
3. [PostgreSQL Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
4. [Redis Distributed Locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
5. [HTTP 409 Conflict (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/409)
6. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

---
title: "BookMyShow seat booking"
slug: bookmyshow
section: lld
description: "Seat states AVAILABLE, HELD, BOOKED: a hold with a TTL, expiry that frees the seat, and all-or-nothing holding of many seats without overselling."
tags: ["booking", "seat", "hold", "ttl", "oversell"]
code: java
template: concept
interview:
  prompt: "Thousands tap the same seat in one minute, payment takes a few minutes, and a family needs several seats together. Design hold and confirm so no seat is sold twice and none stays blocked forever."
  junior: "Each seat has a booked boolean. I check it is free, take payment, then set booked to true. If payment fails I set it back, and for a family I book the seats one by one."
  senior: "Model each seat as AVAILABLE, HELD, or BOOKED, with holder and expiry on a hold. Hold checks every requested seat first, then claims all of them in one atomic step, synchronized in one process or a conditional update across servers verifying rows changed equals seats requested, so a group hold is all-or-nothing. A TTL with lazy expiry plus a sweeper frees abandoned holds; the trade-off is seats look blocked during that window. Confirm rechecks holder and expiry, refunding a late payment, and the lock covers only check-and-claim, never the payment call."
---

## Why it matters

On a Friday evening, thousands of people tap the same seat in the same minute. The system must give that seat to exactly one of them, let that person pay in peace for a few minutes, and take the seat back if payment never comes. Sell it twice and two families arrive for one chair. Hold it forever and the hall looks full while seats sit empty. Interviewers check whether your design handles both failures, not just the happy booking.

Where you'll see this in a real job: tickets, hotel rooms, and appointment slots all use this hold-then-confirm pattern.

## Definition

Think of a seat as a chair with a name card on it. Free chair: no card. When you tap the seat, your card goes on it for ten minutes — that is a **hold**, and the ten minutes are its **TTL** (time to live). Pay in time and the card becomes permanent: **booked**. Let the time run out and the card is removed: the seat is free again for the next person. One seat, one card, and the card always has an expiry time while payment is pending.

## How it works

### Requirements first

- A show has seats with codes like `A1`, `A2`. An unknown code like `B9` is refused; it never creates a seat.
- A user holds one or more seats, pays, then confirms. Holding many seats is all-or-nothing: either every seat is held, or none is.
- A hold expires after a fixed TTL, say 10 minutes. After expiry the seat can be held by someone else.
- The same seat is never sold to two users, even when both tap at the same moment.
- Only the holder can confirm the hold, and only before it expires.

Out of scope: payment gateway internals, refunds, and seat recommendations. The payment result arrives as success or failure; this design reacts to it.

### Classes and the seat state machine

```text
Show     1 ---- * Seat
Seat     code, state, holder, holdExpiryMinute
Booking  user, seats, state (held / confirmed / expired)
Show     hold(user, codes, now) -> held or refused
         confirm(user, codes, now) -> booked or expired
```

The heart is the seat's state machine. Write it as a table before you write code:

| Current state | Event | Next state | Who may do it |
| --- | --- | --- | --- |
| AVAILABLE | hold | HELD | Any user |
| HELD | confirm before expiry | BOOKED | Only the holder |
| HELD | clock passes expiry | AVAILABLE | The system, lazily or by a sweeper |
| HELD | hold by another user | HELD (unchanged) | Nobody; refused |
| BOOKED | hold or confirm | BOOKED (unchanged) | Nobody; refused |

Notice there is no direct AVAILABLE → BOOKED jump in this design. Every booking passes through HELD, because payment takes time and the seat must be protected during that time. Also notice expiry is an event like any other: a HELD seat whose expiry has passed is treated as AVAILABLE, whether a background job cleaned it or the next request notices it first. That second style is called lazy expiry, and the first program uses it: the check `now >= expiry` runs inside `hold` and `confirm`.

### Design flow: hold, pay, confirm

Hold first checks every requested seat: exists, and is AVAILABLE or an expired HELD. Only when all checks pass does it write the holder and expiry on all seats. Checking all before writing any is what makes the hold atomic in one program; the `synchronized` keyword makes sure two users do not interleave their checks and writes. Confirm then checks holder and expiry again, because time may have run out while payment was in progress. If confirm arrives late, it fails and the seats are released — the user paid for nothing, so the payment side must refund; naming that duty is part of the design.

### The oversell trap

The classic bug: read seat as free, then write booked, as two separate steps. Two users both read free, both write, both get confirmation. The cure is the same as the parking lot: check-and-claim as one atomic step. In one Java program that is `synchronized`. Across many servers it is one conditional update in the database — update the seat only where its state is still AVAILABLE (or HELD with expiry in the past) — and then verify the number of rows changed equals the number of seats requested. If fewer rows changed, someone else won a seat; roll back the rest.

### Trade-offs

| | Hold with TTL | Book immediately, refund on failure | Pessimistic lock | Optimistic version check |
| --- | --- | --- | --- | --- |
| What it is | Reserve, pay, confirm | Sell first, undo later | Lock seat rows while deciding | Write only if version unchanged |
| Syntax | state + expiry fields | booked flag + refund flow | `synchronized` / row lock | `WHERE version = ?` |
| When to use | Payment takes minutes | Free or instant payment | One program, short critical section | Many servers, low clash rate |
| Speed or memory | Seats blocked during TTL | Refund and anger on clash | Others wait | Retry on clash |
| Common pitfall | TTL too long, hall looks full | Double-sold seat reaches the hall | Holding lock during payment | Forgetting to check rows changed |

Pick hold-with-TTL and an atomic claim. Keep the lock only around check-and-write, never around the payment call; a lock held for minutes blocks everyone.

### Failure modes

| Failure | What breaks | Mitigation |
| --- | --- | --- |
| Two users hold the same seat | Oversell, two confirmations | Atomic check-and-claim; verify rows changed |
| Hold never expires | Seat blocked forever, hall looks full | TTL on every hold; lazy expiry plus a sweeper job |
| Confirm after expiry | Paid user has no seat | Confirm checks expiry; payment side refunds automatically |
| Half of a group hold succeeds | Family split across the hall | Check all seats before writing any; roll back on any failure |
| Unknown seat code `B9` | Phantom seat created | Look up in the show's seat map; missing means refuse |
| Clock differs between servers | Hold expires early or late | Use one time source (database clock) for expiry checks |

### Extensibility, without over-engineering

Different TTL for premium shows: pass TTL as a parameter, not a new class. Seat categories with prices: add a price field on `Seat`. Cancellation: BOOKED → AVAILABLE with a refund rule in one method. What not to build yet: a recommendation engine, dynamic pricing, or a queue of waiting users. Add a waitlist only when the product truly offers one.

## Example

Seat `A1`: Neha holds at minute 0 with a 10-minute TTL, Ravi tries at minute 2, Neha confirms at minute 5, Ravi tries again at minute 6. Seat `A2`: Ravi holds at minute 0 but confirms at minute 11, then Neha holds at minute 11. Guess all six lines before the output.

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

Line by line: Neha's hold sets expiry 0 + 10 = 10. Ravi at minute 2 finds HELD and 2 < 10, so he is refused and nothing changes. Neha confirms at minute 5, before expiry, so the seat becomes BOOKED. Ravi at minute 6 now hears `taken`, a different refusal from `held by`, because booked is final. On `A2`, Ravi confirms at minute 11, but 11 >= 10, so the hold is expired, the seat returns to AVAILABLE, and Neha can hold it at once till 11 + 10 = 21.

Now many seats at once. Neha holds `A1` and `A2`. Ravi asks for `A2` and `A3` together. Then Ravi asks for `A3` alone, and for `B9`. Guess the four lines, especially what happens to `A3` in Ravi's failed group request.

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

The second line is the whole lesson. Ravi's group request fails on `A2`, and because the check loop finishes before any write loop starts, `A3` was never touched — the third line proves it is still free. If the code wrote each seat as it checked it, Ravi would silently own `A3` from a failed request. Finally `B9` is refused as `no seat`, because the map lookup fails; trying to book a seat never creates it.

Try it yourself. A seat is HELD for Neha till minute 10. At minute 10 exactly, Ravi tries to hold it. Held or refused, and which comparison decides?

:::answer
Ravi gets the hold, till minute 20. The refusal condition is `now < expiryMinute`, and 10 < 10 is false, so the old hold counts as expired at its expiry minute. The boundary choice must be written down and tested, because "till 10" can be read two ways; this code reads it as "free from minute 10".
:::

## Common mistakes

- Reading "free" and writing "booked" as two steps, so two users both pass the read and oversell the seat.
- Holding seats one by one in a group request, leaving a half-held group when a later seat fails.
- No TTL on holds, so abandoned payments block seats forever.
- Confirming without re-checking expiry and holder, so a late or wrong user books the seat.
- Keeping the lock during the whole payment, blocking every other user for minutes.
- Creating a seat when an unknown code is booked, instead of refusing it.

## Summary

- **State machine first.** AVAILABLE → HELD → BOOKED, with HELD → AVAILABLE on expiry. No direct jump to BOOKED.
- **TTL on every hold.** Ten minutes here; expiry is checked lazily inside hold and confirm.
- **Atomic claim.** Check-and-write in one step, or one conditional update with rows-changed verified.
- **All-or-nothing groups.** Check every seat before writing any seat.
- **Refusals are answers.** `held by`, `taken`, `expired`, and `no seat` each tell the user what to do next.

The next chapter is the elevator, where the moving part is not a seat but a cabin, and the queue of requests decides where it goes.

## Practice

1. Seat `C1` is HELD for Asha till minute 15. Asha confirms at minute 15. Booked or expired? What if she confirms at minute 14?

:::answer
At minute 15 the confirm fails as expired, because the success condition needs `now < expiryMinute` and 15 < 15 is false. At minute 14, 14 < 15 is true and Asha is the holder, so the seat becomes BOOKED. One minute decides, which is why the boundary rule belongs in the requirements, not in a guess.
:::

2. A show has seats `A1`, `A2`, `A3`, all free. Meera holds `A1`, `A2`, `A3` in one request. Kabir then asks for `A3`, `A1` in one request. What does Kabir hear, and what is held for him?

:::answer
He hears that `A3` is taken and nothing is held for him. The check loop hits `A3` first, finds Meera's hold, and returns before any write, so `A1` is not touched either. Nothing is held for Kabir; a group request never leaves a partial hold behind.
:::

## Interview Q&A

:::qa
How do you stop the same seat being sold twice?
---
The claim must be atomic. In one program, `synchronized` around check-and-write. Across servers, one conditional update that only changes seats still AVAILABLE or expired-HELD, then verify the rows changed equals the seats requested; otherwise roll back. Say it in one line: "Never read free and then write booked as two steps."
:::

:::qa
Why hold with a TTL instead of booking directly?
---
Payment takes minutes, and during those minutes the seat must be protected from other buyers but not lost forever if payment fails. The hold gives the buyer a fair window, and the TTL returns abandoned seats to sale. Too long a TTL makes the hall look full; too short makes payment rushed. Ten minutes is a product choice, and I would state it as one.
:::

:::qa
A group wants four seats together. One is taken. What happens?
---
Nothing is held. I check all four seats first and write only when all four pass, inside one atomic step. A partial hold splits the group and blocks seats they may not even use. The user hears which seat failed and can pick again.
:::

:::qa
Payment succeeded but the hold expired before confirm. Now what?
---
Confirm must fail, because the seat may already belong to someone else; booking it anyway would oversell. The design owes the user an automatic refund and a clear message. I name this case in the design instead of pretending payment and confirm are one instant.
:::

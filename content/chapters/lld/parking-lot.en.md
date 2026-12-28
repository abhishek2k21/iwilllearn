---
title: "Parking lot"
slug: parking-lot
section: lld
description: "Requirements to classes: best-fit spot allocation, a ticket with entry time, fee on exit, and why two gates must never sell the same spot."
tags: ["parking", "allocation", "ticket", "concurrency"]
code: java
template: concept
interview:
  prompt: "Design a parking lot with bike, car, and truck spots across floors, two entry gates working at once, and a ticket used to charge on exit. How do you allocate spots and never sell one twice?"
  junior: "I will keep a list of spots with an occupied flag and give each vehicle the first free spot in the list. Each gate checks the flag, then sets it, and exit calculates the fee from the entry time."
  senior: "Turn nouns into classes: Spot holds size and the one vehicle in it, Ticket carries spot code, plate, and entry hour. Allocate best fit, the smallest free spot that fits, so a bike does not waste the only truck bay; that costs a full scan versus first fit. Make check-and-claim one atomic step, synchronized park in one process or a conditional update across servers, so two gates cannot both claim the same bay. On exit verify the ticket plate matches before freeing and never emit a negative fee; full is a valid answer, and per-spot locks wait until one lot lock is a measured bottleneck."
---

## Why it matters

A parking lot looks easy until two entry gates hand the same empty spot to two cars in the same second. Then one car reaches a bay that is already taken, and nobody can say which ticket is real. Interviewers use this problem to check three things: can you turn requirements into classes, can you pick a spot sensibly, and can you protect the one rule that must never break. That rule is simple: one spot holds at most one vehicle at a time.

Where you'll see this in a real job: any booking of a limited thing — seats, rooms, slots — has the same shape as this lot.

## Definition

Think of the lot as a hotel for vehicles. A vehicle arrives, the desk finds a free room that fits its size, and the driver gets a ticket that says which room and from what time. On exit, the ticket comes back, the fee is counted from the entry time, and the room becomes free again. In design words, this is **resource allocation**: a fixed set of spots, each either free or taken by exactly one vehicle, with a ticket as the proof of who took it and when.

## How it works

### Requirements first

Ask before you draw classes. A good short list for this chapter:

- The lot has floors, and each floor has spots of different sizes: bike, car, truck.
- A vehicle takes the smallest free spot that fits it, so a bike does not waste a truck bay.
- Entry gives a ticket with the spot code and entry time. Exit takes the ticket, charges by the hour, and frees the spot.
- If no spot fits, entry is refused. The lot never invents a spot.
- Two gates can work at the same time, so the same spot must never be given twice.

Out of scope for now: payment gateways, number-plate cameras, and monthly passes. Naming what you will not build is also a design decision, and it stops the design from growing without a reason.

### Classes from the requirements

Nouns in the requirements become classes. Verbs become methods.

```text
ParkingLot  1 ---- * Floor  1 ---- * Spot
Spot        code, size, vehicle (null = free)
Vehicle     plate, size
Ticket      spot code, plate, entry hour
ParkingLot  park(vehicle) -> ticket or full
            leave(ticket, exit hour) -> fee
```

`Spot` owns the fact "who is parked here" in one field. The lot does not keep a separate free-or-taken string, because two copies of one fact will disagree one day. `Ticket` is a separate class, not three loose values, because the fee needs the entry hour and the exit needs the plate check together. Size is a plain number here (1 bike, 2 car, 3 truck). An enum with the same three values is a fine upgrade, but the number keeps the fit check as one comparison: `spot.size >= vehicle.size`.

### Design flow: park, then leave

Parking is a search plus a claim. The lot scans spots, keeps the smallest free spot that fits (best fit), and then claims it by writing the plate into that spot. Best fit matters: if a bike takes the only truck bay because it was first in the list, the next truck hears "full" while small spots sit empty. First fit is faster to code and sometimes fine, but it wastes big spots early.

Leaving is the reverse. The ticket names the spot, the lot checks the plate on the ticket matches the plate in the spot, counts the fee from entry to exit hour, and only then clears the spot. A wrong plate changes nothing. That check stops one driver from freeing another driver's spot with a copied ticket code.

### The race: two gates, one spot

Here is the trap interviewers wait for. Gate 1 and Gate 2 both scan at the same moment. Both see spot `A2` free. Both write their plate into `A2`. The second write silently replaces the first, and two tickets now point at one bay.

The fix is to make "check free and claim" one unbreakable step. In Java, marking the claim method `synchronized` means only one thread runs it at a time, so the second gate sees `A2` already taken and moves on. The programs below run on one thread, so you will not see the race happen; the guard is there so the design is correct when gates become threads. In a bigger system with many servers, the same idea becomes a database rule: claim the spot with one update that only succeeds while the spot is still free, and check how many rows changed.

### Trade-offs

| | Best fit | First fit | One lock for whole lot | One lock per spot |
| --- | --- | --- | --- | --- |
| What it is | Smallest spot that fits | First spot that fits | All gates take turns | Gates clash only on same spot |
| Syntax | Scan all, keep smallest fit | Scan until first fit | `synchronized park(...)` | `synchronized` on the spot |
| When to use | Mixed vehicle sizes | All spots same size | Small lot, simple code | Many gates, busy lot |
| Speed or memory | Scans every spot | Stops early | Gates queue behind each other | More parallel, more code |
| Common pitfall | Forgetting the size check | Bike wastes truck bay | Slow when lot is huge | Deadlock if two spots locked in opposite order |

Pick best fit with one lot-level lock first. It is correct and easy to explain. Move to per-spot locks only when gate traffic makes the single lock the bottleneck, and say that reason out loud.

### Failure modes

| Failure | What breaks | Mitigation |
| --- | --- | --- |
| Two gates claim one spot | Two tickets, one bay | Claim inside `synchronized`, or one conditional update in a database |
| Wrong plate on exit | Someone else's spot freed | Compare ticket plate with spot plate before clearing |
| Exit hour before entry hour | Negative fee | Reject, or charge the minimum one hour; never print a negative fee |
| Vehicle bigger than every spot | Endless search, then crash | Return "full" when no spot fits; full is an answer, not an error |
| Ticket lost | Car cannot prove entry time | Real lots charge a fixed lost-ticket fee; name the policy, do not guess a time |

### Extensibility, without over-engineering

New vehicle size: add one size value; the fit check does not change. New pricing (weekend rate, first hour free): put the fee rule in one `fee` method so it changes in one place. Reserved spots for staff: add a flag on `Spot` and skip reserved spots in the scan. What not to build yet: a strategy class per vehicle type, or a plugin system for pricing. Three sizes and one fee rule do not need that machinery.

## Example

Spots are `A1` size 1, `A2` size 2, `A3` size 2, `A4` size 3. A car, a bike, a car, and a car arrive, then a truck. Guess which spot each vehicle gets, and what the truck hears, before the output.

```java ParkingLotDemo.java run
import java.util.ArrayList;
import java.util.List;

class Spot {
    final String code;
    final int size;
    String plate; // null means free

    Spot(String code, int size) {
        this.code = code;
        this.size = size;
    }
}

class ParkingLot {
    final List<Spot> spots = new ArrayList<>();

    void addSpot(String code, int size) {
        spots.add(new Spot(code, size));
    }

    // synchronized: check-and-claim is one step, so two gates
    // can never take the same spot.
    synchronized String park(String plate, int vehicleSize) {
        Spot best = null;
        for (Spot spot : spots) {
            if (spot.plate == null && spot.size >= vehicleSize) {
                if (best == null || spot.size < best.size) {
                    best = spot;
                }
            }
        }
        if (best == null) {
            return "full for " + plate;
        }
        best.plate = plate;
        return "parked " + plate + " at " + best.code;
    }
}

public class ParkingLotDemo {
    public static void main(String[] args) {
        ParkingLot lot = new ParkingLot();
        lot.addSpot("A1", 1);
        lot.addSpot("A2", 2);
        lot.addSpot("A3", 2);
        lot.addSpot("A4", 3);
        System.out.println(lot.park("KA01AB1234", 2)); // car
        System.out.println(lot.park("KA02CD5678", 1)); // bike
        System.out.println(lot.park("MH12XY1001", 2)); // car
        System.out.println(lot.park("MH12XY1002", 2)); // car
        System.out.println(lot.park("DL01TR9000", 3)); // truck
    }
}
```

**Expected output**

```output
parked KA01AB1234 at A2
parked KA02CD5678 at A1
parked MH12XY1001 at A3
parked MH12XY1002 at A4
full for DL01TR9000
```

Read it line by line. The first car skips `A1` because size 1 is smaller than the car, and takes `A2`, the smallest spot that fits. The bike then takes `A1`, which first fit would also give, but note the car did not waste it. The second car takes `A3`. The third car finds only `A4` free; size 3 fits a size 2 car, so it parks there. That is best fit doing its best with what is left. The truck then hears `full`, even though the lot once had a truck bay, because a car is sitting in it. That is a real trade-off of best fit: it delays waste, it does not remove it.

Now exit and fee. A car enters at hour 10, a wrong plate tries to leave, then the right plate leaves at hour 13. The rate is 50 per hour, minimum one hour. Guess the three lines.

```java ParkingFee.java run
class Ticket {
    final String spotCode;
    final String plate;
    final int entryHour;

    Ticket(String spotCode, String plate, int entryHour) {
        this.spotCode = spotCode;
        this.plate = plate;
        this.entryHour = entryHour;
    }
}

class Bay {
    final String code;
    String plate;

    Bay(String code) {
        this.code = code;
    }

    String leave(Ticket ticket, int exitHour, int ratePerHour) {
        if (plate == null || !plate.equals(ticket.plate)) {
            return "missing " + ticket.plate;
        }
        int hours = exitHour - ticket.entryHour;
        if (hours < 1) {
            hours = 1;
        }
        plate = null;
        return "left " + ticket.plate + " fee " + (hours * ratePerHour);
    }
}

public class ParkingFee {
    public static void main(String[] args) {
        // Wrong plate first, then the right plate, then the same ticket again.
        Bay bay = new Bay("B2");
        bay.plate = "MH12XY1001";
        Ticket ticket = new Ticket("B2", "MH12XY1001", 10);
        Ticket wrong = new Ticket("B2", "MH99ZZ0000", 10);
        System.out.println(bay.leave(wrong, 13, 50));
        System.out.println(bay.leave(ticket, 13, 50));
        System.out.println(bay.leave(ticket, 13, 50));
    }
}
```

**Expected output**

```output
missing MH99ZZ0000
left MH12XY1001 fee 150
missing MH12XY1001
```

The wrong plate hears `missing` and the spot still holds the car, because the plate check runs before any clearing. The right plate stays 13 − 10 = 3 hours, and 3 × 50 = 150. The third call is the same ticket again: the spot is already empty, so it hears `missing`. One ticket can free a spot only once, which is exactly what stops a copied ticket from being reused.

Try it yourself. Spots `A1` size 2 and `A2` size 3 are both free. A bike of size 1 arrives. Which spot does best fit give, and why not the other?

:::answer
`A1`. Both spots fit a size 1 bike, and best fit keeps the smallest fitting spot, so size 2 beats size 3. `A2` stays free for a vehicle that truly needs size 3. First fit would give the same answer here only because `A1` also comes first in the list; swap the list order and first fit would waste `A2` while best fit still picks `A1`.
:::

## Common mistakes

- Checking "free" and claiming in two separate steps, so two gates both pass the check and take one spot.
- Giving a bike the first free spot even when it is the only truck bay. Fit the size, not just the emptiness.
- Clearing the spot before checking the plate, so a wrong ticket frees someone else's car.
- Computing the fee from a stored "hours" guess instead of entry and exit time on the ticket.
- Treating "full" as a crash. Full is a normal answer; the driver needs a clear refusal, not an exception.
- Building a pricing plugin system for one rate. One `fee` method is enough until a second rule truly arrives.

## Summary

- **Requirements first.** Sizes, ticket, fee, full, and two gates — the classes come from these lines.
- **One fact, one place.** `Spot.plate` is the only record of who is parked; `null` means free.
- **Best fit.** The smallest free spot that fits, so small vehicles do not waste big bays.
- **Race guard.** Check-and-claim inside `synchronized`, so one spot is never sold twice.
- **Exit check.** Plate must match before clearing, fee is hours × rate with a one-hour minimum, and one ticket works once.

The next chapter is BookMyShow, where the same one-owner rule gets a time limit: a seat can be held, and the hold expires.

## Practice

1. Spots: `A1` size 1 free, `A2` size 2 taken, `A3` size 3 free. A car of size 2 arrives, then a bike of size 1. Where does each park under best fit?

:::answer
The car cannot use `A1` (too small) and `A2` is taken, so it takes `A3`, the only fitting free spot. The bike then takes `A1`. Note the order matters: if the bike came first it would still take `A1`, because best fit protects `A3` for bigger vehicles. The car still ends in `A3` either way here.
:::

2. A ticket says entry hour 9. The car leaves at hour 9, rate 40 per hour. What fee is charged, and why is it not zero?

:::answer
40. Hours = 9 − 9 = 0, and the minimum-one-hour rule raises it to 1, so 1 × 40 = 40. A zero fee would let short stays park free and would also hide clock mistakes; the minimum keeps every stay paid and every fee non-negative.
:::

## Interview Q&A

:::qa
Two gates, one free spot. How do you stop both cars getting it?
---
Make check-and-claim one atomic step. In one Java program, `synchronized` on the park method means the second gate waits, then sees the spot taken. Across many servers, use one conditional database update that only succeeds while the spot is free, and check that exactly one row changed. Say this in one line: "The claim must be atomic; a separate check then write is a race."
:::

:::qa
Why best fit instead of first fit?
---
First fit gives the first free spot, so a bike can take the only truck bay and the next truck is refused while small spots sit empty. Best fit gives the smallest spot that fits, which keeps big bays for big vehicles. The cost is scanning every spot instead of stopping early. For a small lot that scan is cheap; for a huge lot, keep free spots grouped by size so the search stays short.
:::

:::qa
Where does the fee rule live, and what if pricing changes?
---
In one method that takes entry hour, exit hour, and rate. Weekend pricing or a free first hour changes that one method, not the parking flow. I would not build a pricing strategy hierarchy for a single rate; I would add it when a second real rule arrives and the method starts branching.
:::

:::qa
What classes would you draw first, and why?
---
`ParkingLot`, `Floor`, `Spot`, `Vehicle`, and `Ticket`, because those are the nouns in the requirements. `Spot` owns who is parked, `Ticket` carries spot, plate, and entry time together for the exit check and fee. I keep payment and cameras out until the interviewer asks, and I say so.
:::

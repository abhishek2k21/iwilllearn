---
title: Ticket booking
slug: ticket-booking
section: system-design
description: "200,000 buyers chase 20,000 seats in 10 minutes, about 333 arrivals/s; a 5-minute seat hold plus a database constraint prevents overselling."
tags: [tickets, seat-hold, queue, optimistic-locking]
code: java
interview:
  prompt: "200,000 buyers chase 20,000 seats in 10 minutes. In 90 seconds: how do holds, payment and the seat map work so no seat is ever sold twice?"
  junior: "Check the seat is free, lock the row while the user pays, then mark it booked. Cache the seat map and overselling should not happen."
  senior: "Expect about 333 arrivals/s and roughly 4,000 live holds, so cache the seat map against about 10,000 polling reads/s but make the hold authoritative: one atomic conditional update in the database with a 300-second TTL, backed by a unique booking constraint. Never hold a row lock through payment. Confirm only after re-checking hold token and expiry with an idempotency key, so a late payment webhook after resale refunds instead of double-selling, and use a waiting room to smooth demand that is 10 buyers per seat."
---

## Why it matters

Ticket booking is a race for a fixed number of seats. If two buyers both see the last seat as free and both pay, one of them gets a refund and an angry story instead of a ticket. If you lock seats forever while people decide, abandoned checkouts strand inventory that others would buy. Where you'll see this in a real job: concert and train booking, hotel rooms, and any limited stock sold under a flash-sale rush.

## Definition

Think of a cinema counter with numbered seats. When you reach the counter, the clerk puts your name on seat A12 for a few minutes while you pay; nobody else can take it, and if you walk away, the name comes off. Ticket booking does the same: a seat hold reserves one seat for one buyer for a short time, payment confirms it, and expiry or payment failure releases it. In this chapter the hold lasts 5 minutes, that is 300 seconds.

### Requirements first

Functional: seat map, hold seats, take payment, confirm, release on failure or expiry, support general admission counts and numbered seats. Non-functional: never sell one seat twice, limit bot and retry advantage, keep the seat map fast, recover from slow or duplicated payment. Correctness beats speed for the hold.

### Estimation, with the math shown

Assume a popular show with 20,000 seats and 200,000 buyers arriving in the first 10 minutes.

| Item | Math | Result |
| --- | --- | --- |
| Buyer arrivals | 200,000 / 600 s | about 333 arrivals/s |
| Demand vs supply | 200,000 buyers / 20,000 seats | 10 buyers per seat |
| Seat-map reads | 50,000 waiting users polling every 5 s | about 10,000 reads/s |
| Concurrent holds | 2,000 holds/min × 2 min average hold | about 4,000 holds at once |
| Hold TTL | Chosen checkout window | 300 s (5 minutes) |

Concurrent holds use Little's law: 2,000 holds a minute is about 33/s, and 33 × 120 s is about 4,000 live holds. Storage is tiny, 20,000 seat rows. Pressure is contention for the best seats plus seat-map reads: cache reads, serialize holds.

### Seat holds with TTL

The flow is hold first, pay second. A hold is one atomic conditional update: claim the seat only if it is available or its old hold has expired. In PostgreSQL that is a single `UPDATE ... WHERE status = 'AVAILABLE' OR hold_expires_at < now() ... RETURNING`; in Redis it is `SET hold:show:seat buyer NX EX 300`, set only if absent, expiring in 300 seconds. Exactly one buyer wins; the loser gets `409 Conflict` and picks another seat. Never do read-then-write in application code: two buyers can both read `AVAILABLE` before either writes.

Every hold carries a hold ID or token, the buyer, and an expiry time. Confirming checks all three atomically: the seat is still held by this buyer, with this token, and the hold has not expired. A database unique constraint on confirmed bookings, one active booking per show and seat, is the final guard even if a cache or lock layer misbehaves.

For general admission there is no seat row, so use optimistic locking on a count: read `available` and `version`, then update only `WHERE version = ? AND available > 0`. If the update changes 0 rows, someone else took a ticket first; re-read and retry a few times, then report sold out. Pessimistic row locks also work for the short hold transaction, but never hold a database lock across the minutes a user spends paying.

### Queue fairness

When demand is 10 buyers per seat, letting everyone hammer the hold endpoint rewards fast networks, retries, and bots. A virtual waiting room admits buyers at a rate the checkout can handle, for example 2,000 admissions a minute in our estimate, and gives each admitted buyer a signed token with a short life.

Be honest about fairness. First-come rewards whoever, or whatever script, clicked first. Many sales randomize pre-sale arrivals, then use first-come order. State your rule; do not promise perfect fairness, since no queue proves one human per account. Add hold limits, rate limits, bot checks, and an honest wait estimate.

### Payment timeout and releasing the hold

Payment is the slow, uncertain part, so design for its failures:

- Payment succeeds in time: confirm atomically against the hold token and expiry, then mark the seat `BOOKED`.
- Payment fails or the user cancels: release the hold at once so the seat returns to sale.
- Payment times out: the result is unknown, not failed. Keep the hold until its TTL while you ask the payment provider for the true status, using an idempotency key so a retry cannot charge twice. The payment chapter covers this in detail.
- Payment succeeds after the hold expired and the seat was resold: do not confirm. The confirm update matches 0 rows, so refund the late payer automatically and tell them plainly.

Extending a hold while payment is genuinely in progress is reasonable, once and briefly. Extending forever recreates the stranded-inventory problem.

### Hot event contention

Cache the seat map with a short TTL; seconds-stale browsing is fine because the hold decides ownership. Partition inventory by show and section, keep hold transactions short, pre-warm caches, and rate-limit holds per account. Redis holds absorb contention, but its expiry and failover become correctness concerns; the database constraint keeps the last word.

### Trade-offs

| Choice | Gain | Cost | Pick when |
| --- | --- | --- | --- |
| Hold in database row | One source of truth, constraints built in | Hot-row contention on best seats | Default for numbered seats |
| Hold in Redis with TTL | Very fast, expiry is automatic | Extra system to keep correct on failover | Extreme flash sales, with DB as final guard |
| Optimistic locking on count | No lock held, simple retries | Retries multiply under heavy contention | General admission inventory |
| Long hold TTL | Relaxed checkout, fewer lost payments | Seats stranded by abandoners | Payment needs OTP or bank steps |
| Short hold TTL | Inventory returns fast | Slow payers lose seats and retry | Simple, fast payment methods |
| Waiting room queue | Smooth load, explainable fairness | Extra build, users wait visibly | Demand far above supply |

### Failure modes and mitigations

- Two buyers, one seat: the atomic conditional update lets one win; the other gets `409` and a refreshed seat map.
- Buyer abandons checkout: the 300-second TTL releases the seat without any cleanup job; a sweeper can tidy rows, but correctness must not depend on it.
- Payment webhook arrives late, after expiry and resale: confirm matches 0 rows, so the system refunds instead of double-selling.
- Duplicate payment confirmation: idempotency key plus the unique booking constraint make the second confirmation a no-op.
- Seat-map cache serves stale data: users may try to hold a taken seat and get `409`; acceptable, because the hold check is authoritative.
- Hold service or Redis fails mid-sale: fall back to database holds, slow admissions from the queue, and never confirm a booking without the database constraint.

## Example

Buyer 1 holds seat A12 for 300 seconds and pays. Buyer 2, asking for the same seat during that window, receives `409 Conflict`. If buyer 1 does not pay, the hold expires and A12 returns to the map.

:::diagram
title: Hold first, then pay
caption: The waiting room admits buyers at a steady rate, an atomic 300-second hold claims the seat for one buyer, payment confirms it, and expiry or failure releases it.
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

The first program models a hold with a logical clock, so expiry is easy to trace. Time is in seconds from the sale opening.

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

The second program shows optimistic locking for general admission: a version number guards the ticket count, and a stale version fails instead of overselling.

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

In a real system the version check is one conditional `UPDATE ... WHERE version = ? AND available > 0`, so the check and the decrement cannot be split by another buyer.

## Dry run

Buyer1 holds A12 at 0s until 300s; buyer2 is refused at 10s and cannot confirm a seat they do not hold. Buyer1 never pays, so at 301s buyer2 takes A12 until 601s. Buyer1's late confirm at 310s fails, triggering a refund if they paid. Buyer2 confirms at 320s. One seat, one booking.

In `GeneralAdmission`, A and B both read version 7 with 2 tickets left. A buys first: available becomes 1 and version becomes 8. B's attempt with the stale version 7 fails without changing anything. B re-reads, retries with version 8, and buys the last ticket: available 0, version 9. C then fails because nothing is left. The count never goes negative, so the event is never oversold.

## Common mistakes

- Reading seat status in the app and then writing, instead of one atomic conditional update.
- Holds without a TTL, so abandoned checkouts lock seats until someone cleans up by hand.
- Confirming on payment success without re-checking hold token and expiry.
- Holding a database row lock while the user pays, blocking everyone else for minutes.
- Serving the seat map from the database on every poll during a rush, instead of caching it.
- Promising a perfectly fair queue while ignoring bots, multiple accounts, and retry storms.
- Treating a payment timeout as failure and reselling the seat while the charge may still succeed.

## Summary

- With 200,000 buyers for 20,000 seats in 10 minutes, expect about 333 arrivals/s and roughly 4,000 live holds; contention, not storage, is the problem.
- Hold before payment with one atomic conditional update and a 300-second TTL; exactly one buyer wins a seat.
- Confirm only against a live hold token, and keep a unique database constraint as the final anti-oversell guard.
- A waiting room admits buyers at checkout speed; state the fairness rule honestly and limit holds per account.
- Payment timeout means unknown: keep the hold to its TTL, check with the provider idempotently, and refund if success arrives after resale.

Next chapter is the notification system, where the race is replaced by delivering many messages without spamming anyone.

## Practice

1. A stadium has 50,000 seats and 600,000 buyers arrive in the first 15 minutes. Estimate arrivals per second and buyers per seat. If holds are created at 3,000 a minute and last 90 seconds on average, how many holds are live at once?

:::answer
Arrivals: 600,000 / 900 s is about 667 arrivals/s. Buyers per seat: 600,000 / 50,000 = 12. Live holds by Little's law: 3,000 a minute is 50 a second, and 50 × 90 s = 4,500 holds at once.
:::

2. General admission has 1 ticket left at version 20. Buyers X and Y both read version 20. X buys, then Y tries with version 20, then Y retries after re-reading. Trace available and version after each step.

:::answer
X buys: available goes 1 to 0 and version goes 20 to 21. Y tries with stale version 20 and fails; nothing changes. Y re-reads version 21 and retries, but available is 0, so Y fails as sold out. Final state: available 0, version 21, and exactly one ticket sold.
:::

3. A buyer's hold expires at 300s. Their payment provider times out at 280s, the seat is resold at 305s, and at 320s the provider confirms the first buyer actually paid. What should the system do, and what design choices would have reduced the harm?

:::answer
The first buyer's confirm must fail because the hold expired and the seat now belongs to someone else, so the system refunds the first buyer automatically and tells them clearly; it must not cancel the second booking. Harm reducers: treat the 280s timeout as unknown and query the provider before expiry, extend the hold briefly once while payment is genuinely in progress, and make the payment idempotent so checking status cannot double-charge.
:::

## Interview Q&A

:::qa
How do you stop two buyers from booking the same seat?
---
Hold before payment with one atomic conditional update: claim only if available or the old hold expired. One winner, loser gets 409. Confirm re-checks token and expiry; a unique booking constraint is the final guard.
:::

:::qa
Why do holds need a TTL, and how long should it be?
---
Without a TTL, abandoned checkouts strand seats. Size it from measured checkout time including OTP steps; here 300 seconds. Longer strands inventory, shorter punishes slow payers. Allow one brief extension while payment is in progress.
:::

:::qa
How do you handle a hot event with far more buyers than seats?
---
Waiting room admitting at checkout rate, cached seat map, short atomic holds, inventory partitioned by show and section, per-account hold limits, and an honestly stated fairness rule.
:::

:::qa
What happens when payment times out?
---
Timeout means unknown. Keep the hold to its TTL, ask the provider idempotently for true status, confirm only if the hold is live. Success after expiry and resale means automatic refund.
:::

:::qa
Numbered seats versus general admission: what changes?
---
Numbered seats are individual rows claimed by conditional update. General admission is a count, so I use optimistic locking: update only where the version matches what I read and tickets remain, retry a few times on conflict, then report sold out. Both end with a database guard so the count or the seat can never be sold twice.
:::

:::qa
Redis holds or database holds?
---
Database holds keep one source of truth with constraints built in, and they are my default. Redis holds with TTL absorb extreme flash-sale contention, but expiry, persistence, and failover become correctness concerns. If I use Redis, the database unique constraint still has the last word on confirmed bookings.
:::

## Problems

Official references on conditional updates, constraints, and conflict semantics:

1. [PostgreSQL UPDATE](https://www.postgresql.org/docs/current/dml-update.html)
2. [PostgreSQL Unique Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
3. [PostgreSQL Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
4. [Redis Distributed Locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
5. [HTTP 409 Conflict (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/409)
6. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

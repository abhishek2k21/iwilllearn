---
title: "2PC and saga"
slug: two-phase-and-saga
section: system-design
description: "Two-phase commit blocking and in-doubt transactions, saga compensations that are new business actions, choreography vs orchestration, missing isolation, and the outbox link."
tags: [2pc, saga, compensation, outbox]
code: java
interview:
  prompt: "An order must reserve stock, take payment and book shipping across three services. In 90 seconds: 2PC or saga, and what happens when a step fails halfway?"
  junior: "Use two-phase commit across the services for atomicity, or a saga that rolls back automatically. Either way users never see a half-finished order."
  senior: "Use a saga of local transactions, each with a named compensation that is a new idempotent business action, not a rollback: release stock, refund payment. Publish each step through an outbox so the local commit and its event cannot separate, and mark intermediate state PENDING because sagas have no isolation and dirty reads are real. With 3 steps at 99.9% each, about 0.3% of sagas need compensation, roughly 30 per 10,000, so retries, a dead-letter queue and manual repair are part of the design; 2PC instead leaves prepared rows locked and in-doubt if the coordinator crashes."
---

## Why it matters

Booking a trip needs a payment service and a seat service to agree: money taken with no seat, or a seat held with no payment, are both broken states a user can see. One database transaction cannot span two services, so you must choose how the agreement happens.

Two-phase commit makes everyone wait locked until a coordinator decides. A saga lets each step commit immediately and repairs failure with new business actions. Where you'll see this in a real job: checkout, booking, and transfer flows split across services that each own their database.

## Definition

**Two-phase commit (2PC)** is a protocol where a **coordinator** first asks every **participant** to prepare: write the change durably, hold its lock, and vote yes or no. If all vote yes, the coordinator records commit and tells everyone to commit; any no means abort everywhere. With two participants, payment and seat, prepare leaves 2 locks held until the decision arrives.

A **saga** is a sequence of local transactions, each committing and releasing its lock immediately. If a later step fails, earlier steps are undone by **compensating actions**: new forward business operations, such as refund the payment or release the seat. A compensation is not a database rollback — the original commit already happened and may have been seen by others.

The golden rule of this chapter: **2PC hides intermediate state by blocking; a saga exposes intermediate state and repairs it.** Every design choice below is that trade in different clothes.

### 2PC blocking and in-doubt transactions

After voting yes in prepare, a participant cannot decide alone. If the coordinator crashes before sending the decision, participants are **in-doubt**: they hold locks, cannot commit, and cannot safely abort, because the coordinator may have recorded commit and told others. They wait — minutes if the coordinator is down that long — while other transactions queue behind those locks. Recovery means the coordinator restarts, reads its decision log, and re-sends the decision; participants must keep prepared state durable until then. A participant that unilaterally guesses (a heuristic decision) can diverge from the others, which is how money and seat end up disagreeing permanently. This blocking window is why 2PC fits short transactions in bounded systems, such as XA across databases in one data center, and fits poorly across independent microservices with their own release and failure cycles.

### Saga compensation vs rollback

Compensations run in reverse order of completed steps, and each must be designed before the saga starts: charge → refund, reserve seat → release seat, create shipment → cancel shipment. Three properties surprise beginners. First, a compensation is semantic, not exact: a refund returns money but the original charge, fees, and notifications already happened. Second, a compensation can itself fail — the refund call times out — so it is retried until it succeeds, which requires it to be **idempotent**: retrying refund for the same payment id must not refund twice (you will learn this in the idempotency chapter). Third, some steps have no true compensation: an email already sent cannot be unsent, only followed by a correction. Such steps belong after the point where failure is unlikely, or the design accepts the correction email as the compensation.

### Choreography vs orchestration

| Row | Choreography | Orchestration |
| --- | --- | --- |
| How it works | Each service reacts to events and emits the next event; no central brain | A coordinator (orchestrator) calls each step and tracks saga state |
| Visibility | Flow is scattered across services; hard to answer "where is order 42 stuck?" | One place shows step, state, and failures |
| Coupling | Services know event names, not each other | Orchestrator knows every step; services stay simple |
| Common pitfall | Cyclic event chains and lost compensations nobody owns | Orchestrator becomes a bottleneck or single point of failure if its state is not durable |

Which one should you pick? Choreography suits few steps with natural event flow. Orchestration suits many steps, branching, and support questions, provided the orchestrator persists its state and can resume after crashing. Either way, compensations and idempotency are your job; the style only decides who remembers the plan.

### Missing isolation in sagas

A saga has atomicity of outcome (all steps or compensations) but not **isolation**: other transactions can see intermediate state. A report may count a payment whose seat step later fails — a **dirty read** of a saga that will be compensated. Countermeasures are application-level. A **semantic lock** marks the record with a status such as `PENDING` that other logic respects, releasing it when the saga completes. **Commutative updates** (add 10, subtract 10 in any order) reduce conflicts because order stops mattering. Conditional updates with version checks stop a compensation from overwriting a newer legitimate change. Reordering steps helps too: reserve the seat before charging, so the visible intermediate state is the harmless one.

### The outbox link

A saga step must update its database and publish an event; doing both without a shared transaction risks publishing an event for a rolled-back change, or committing silently with no event. The **transactional outbox** writes the business row and an outbox row in one local transaction, and a relay publishes outbox rows afterwards. Delivery is at-least-once, so consumers must be idempotent — the same discipline as compensations (you will learn this in the event-driven chapter). The outbox does not make the saga atomic; it makes each step's local commit and its announcement impossible to separate.

### Failure modes and their mitigations

**Coordinator crash after prepare.** Participants sit in-doubt holding locks. Mitigation: durable coordinator decision log, fast coordinator recovery, timeouts that alert humans instead of guessing, and keeping 2PC transactions short so the window is small.

**Compensation keeps failing.** The refund service is down and the saga cannot finish repairing. Mitigation: retry with backoff, a dead-letter queue plus manual intervention path, and monitoring on saga age — a stuck saga is a user-visible broken state, not background noise.

**Dirty reads of intermediate state.** Reports or users act on a payment that later gets refunded. Mitigation: semantic locks (`PENDING` status), commutative updates, and step ordering that exposes the least harmful state first.

**Duplicate compensation.** A retried refund pays twice. Mitigation: idempotency key per compensation, checked in the same local transaction as the refund itself.

## Example

### Estimation: how often compensation runs

Suppose a saga has 3 steps and each succeeds 99.9% of the time, independently. All three succeed with probability 0.999 × 0.999 × 0.999 ≈ 0.997, about 99.7%. So roughly 0.3% of sagas need compensation: per 10,000 sagas, about 30 refunds or releases. Compensation is not a rare code path you can leave untested; at volume it runs every day. The same arithmetic punishes long sagas: more steps, more chances to repair.

For 2PC, the cost is time under lock. If the coordinator is down for 10 minutes after prepare, the prepared rows stay locked for those 10 minutes, and every transaction touching the same seat or account waits or fails. Blocking cost grows with coordinator downtime, not with your traffic.

### 2PC and the in-doubt window in code

This program models prepare, the lock count, and a coordinator crash. Guess first: after the crash, how many locks are held?

```java TwoPcDemo.java run
// 2PC: prepare holds locks; a silent coordinator leaves them held.
public class TwoPcDemo {
    public static void main(String[] args) {
        String[] participants = {"payment", "seat"};
        int locksHeld = 0;
        for (String p : participants) {
            locksHeld++;
            System.out.println(p + " prepared, vote yes, locks held = " + locksHeld);
        }
        boolean coordinatorAlive = false;
        if (coordinatorAlive) {
            System.out.println("coordinator says commit, locks released");
            locksHeld = 0;
        } else {
            System.out.println("coordinator silent: in-doubt, participants must wait");
        }
        System.out.println("locks held now = " + locksHeld);
    }
}
```

**Expected output**

```output
payment prepared, vote yes, locks held = 1
seat prepared, vote yes, locks held = 2
coordinator silent: in-doubt, participants must wait
locks held now = 2
```

The second program runs a saga where the seat step fails and the refund compensation is retried.

```java SagaDemo.java run
// Saga: seat fails after payment; refund compensation is idempotent.
public class SagaDemo {
    static int refundsDone = 0;
    static boolean refundedPayment42 = false;

    static void refund(String paymentId) {
        if (paymentId.equals("pay_42") && refundedPayment42) {
            System.out.println("refund retry for " + paymentId + " skipped, already done");
            return;
        }
        refundedPayment42 = true;
        refundsDone++;
        System.out.println("refund executed for " + paymentId);
    }

    public static void main(String[] args) {
        System.out.println("step 1: payment charged (pay_42), committed, lock released");
        System.out.println("step 2: seat reservation failed");
        System.out.println("compensating in reverse order:");
        refund("pay_42");
        refund("pay_42");
        System.out.println("refunds executed = " + refundsDone);
        System.out.println("seat release not needed: seat was never created");
    }
}
```

**Expected output**

```output
step 1: payment charged (pay_42), committed, lock released
step 2: seat reservation failed
compensating in reverse order:
refund executed for pay_42
refund retry for pay_42 skipped, already done
refunds executed = 1
seat release not needed: seat was never created
```

## Dry run

In the 2PC program, payment prepares and holds 1 lock, seat prepares and holds the second: 2 participants, 2 locks. The coordinator then goes silent, so neither participant may decide alone — aborting could contradict a commit decision already recorded — and the program ends with both locks still held. That frozen state is the in-doubt window; only coordinator recovery with its decision log ends it.

In the saga program, payment commits and releases its lock immediately, then the seat step fails. There is nothing to roll back, so the compensation runs: refund for pay_42 executes once, and the retry with the same payment id is skipped by the idempotency check, leaving refunds executed at 1. Release the seat is correctly absent, because the seat was never created; compensations exist only for steps that completed.

## Common mistakes

- Calling a compensation a rollback; it is a new business action that can fail and be seen.
- Designing saga steps without naming each compensation first, including the non-compensable ones.
- Retrying a refund without an idempotency key, so the user is refunded twice.
- Assuming saga intermediate state is invisible; without semantic locks, dirty reads happen.
- Using 2PC across independent microservices and discovering the in-doubt blocking window in production.
- Publishing saga events without an outbox, so a crash separates the local commit from its announcement.

## Summary

- **2PC blocks to hide state.** Prepare holds one lock per participant until the coordinator decides.
- **In-doubt is the cost.** A crashed coordinator leaves prepared participants waiting with locks held.
- **Saga repairs, not rolls back.** Compensations are new, idempotent business actions that can fail and retry.
- **No isolation in a saga.** Dirty reads need semantic locks, commutative updates, or step reordering.
- **Outbox ties step to event.** Local commit and announcement stay inseparable; consumers stay idempotent.

Next, the id-generation chapter shows how distributed systems mint unique ids without a central counter.

## Practice

1. A 2PC transaction has 4 participants and all vote yes, then the coordinator crashes. How many locks are held, and who can end the wait?

:::answer
4 locks, one per prepared participant. Only coordinator recovery reading its durable decision log can safely end the wait; participants guessing alone risk diverging from a recorded commit.
:::

2. A saga completes charge, reserve hotel, and book cab, then the flight step fails. List the compensations in order.

:::answer
Reverse order of completed steps: cancel cab, release hotel, refund the charge. The failed flight step itself needs no compensation because it never completed.
:::

3. A refund compensation times out twice and succeeds on the third attempt, all with the same payment id. How many refunds should execute, and what enforces that?

:::answer
Exactly 1. An idempotency key on the payment id, checked in the same local transaction as the refund, makes retries skip instead of paying again.
:::

4. A sales report counts payments in `PENDING` sagas, then refunds make the report wrong. Name the problem and two countermeasures.

:::answer
A dirty read of saga intermediate state, because sagas lack isolation. Use a semantic lock — report only counts `COMPLETED` status — and reorder steps or use commutative updates so intermediate state is harmless or order-independent.
:::

5. Your saga grows to 6 steps with branching and support often asks where an order is stuck. Choreography or orchestration, and what must you persist?

:::answer
Orchestration: one coordinator tracks step and state, answering the support question directly. Persist the orchestrator's saga state durably so it can resume after crashing instead of losing the plan.
:::

## Interview Q&A

:::qa
Why does 2PC block, and what is an in-doubt transaction?
---
Say: "After prepare, participants have voted yes and hold locks, but only the coordinator knows the decision. If it crashes, participants are in-doubt: they cannot commit or abort alone without risking divergence, so locks stay held until the coordinator recovers and replays its decision log. That blocking window is 2PC's core cost."
:::

:::qa
How is saga compensation different from rollback?
---
Say: "Rollback erases uncommitted work inside one transaction; compensation is a new forward business action after commits already happened. A refund returns money but does not erase the charge's history or notifications. Compensations can fail, so they retry and must be idempotent."
:::

:::qa
Choreography or orchestration for a saga?
---
Say: "Choreography lets services react to events with no central brain, which suits few steps but scatters the flow. Orchestration puts state and step order in one coordinator, which suits many steps and support visibility, if its state is durable. Either way I design compensations and idempotency myself."
:::

:::qa
Sagas lack isolation. How do you cope?
---
Say: "Other transactions can see intermediate state, so I use semantic locks like a PENDING status that readers respect. Commutative updates and version-checked conditional writes reduce conflicts, and I order steps so the visible intermediate state is the harmless one, such as reserving before charging."
:::

:::qa
Where does the transactional outbox fit?
---
Say: "Each saga step writes its business row and an outbox row in one local transaction, and a relay publishes the event afterwards. That prevents announcing a rolled-back change or committing silently. Delivery is at-least-once, so consumers and compensations stay idempotent."
:::

:::qa
When do you still choose 2PC?
---
Say: "For short transactions in a bounded system where participants can hold locks briefly, such as XA across databases in one data center. Across independent microservices, the in-doubt blocking window and coupled availability usually make a saga the honest choice."
:::

## Problems

Official docs behind this course:

1. [PostgreSQL two-phase transactions](https://www.postgresql.org/docs/current/two-phase.html)
2. [Amazon DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transactions.html)
3. [AWS Step Functions](https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html)
4. [Amazon SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
5. [HTTP idempotent methods (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
6. [Redis transactions](https://redis.io/docs/latest/develop/using-commands/transactions/)

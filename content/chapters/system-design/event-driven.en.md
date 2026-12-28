---
title: "Event-driven architecture"
slug: event-driven
section: system-design
description: "Events announce facts, commands ask for action, queries ask for data. Choreography couples implicitly, the outbox closes the dual-write gap, and schema versioning decides what a consumer may safely ignore."
tags: ["events", "outbox", "schema", "choreography"]
code: java
interview:
  prompt: "Checkout commits an order but sometimes shipping and billing never hear about it. In 90 seconds: how do you publish reliably, and how do consumers survive schema changes?"
  junior: "After saving the order I will publish an OrderPlaced event to the broker for other services. If publishing fails we can retry, and consumers can ignore fields they do not know."
  senior: "The dual write is the bug: order commits, process crashes, event never publishes. I write the event to an outbox table in the same transaction and let a relay publish at-least-once, with consumers deduping on event id. Events state facts, commands request action, and additive schema versions are ignored while breaking versions go to a DLQ instead of being guessed at. Payload size is retention size: at a million events a day, 200-byte events are about 200 MB daily versus roughly 2 GB for 2,000-byte ones."
---

## Why it matters

A notice board, a manager, and a question get work done three ways. Pin "order placed" and whoever cares reacts. Tell the warehouse "ship this order" and one named team must act. Ask "what is the balance?" and no state changes. Event-driven architecture is the notice board: services announce facts, others react, and the announcer neither knows nor waits for them.

The trap is consistency: save the order and crash before announcing it, or announce an order that rolls back, and downstream acts on a ghost or never hears of a real order. The interviewer listens for how row and event stay together, and who decides the next step. Where you'll see this in a real job: order, payment, shipping, and notification services reacting to each other's facts.

## Definition

In an event-driven architecture, a service completes its local write and publishes an event — a past-tense fact such as `OrderPlaced` — and interested services subscribe and react. The publisher does not name the listeners, does not wait for them, and cannot reject their reaction, because the fact already happened.

Tiny example: checkout commits order `ord_501` and publishes `OrderPlaced` with schema version 2. Shipping, billing, and email each react independently. Adding a loyalty-points listener later needs no change to checkout — it just subscribes.

### Events versus commands versus queries

| Row | Event | Command | Query |
| --- | --- | --- | --- |
| Shape | Past tense fact: `OrderPlaced` | Imperative request: `ShipOrder` | Question: `GetOrderStatus` |
| Addressed to | Whoever subscribes; publisher does not know | One named handler | One named responder |
| Can it be rejected | No; it already happened | Yes; the handler may refuse | It can fail, but changes nothing |
| Coupling | Publisher coupled to the event schema only | Sender coupled to handler and its rules | Caller coupled to the response shape |
| When to use | Announcing facts several services may care about | Asking one service to do one thing | Reading current state |
| Common pitfall | Naming it like a command, hiding an order inside a fact | Broadcasting a command and hoping someone acts | Using a query inside an event handler for every field, recreating chatty coupling |

Which one should you pick? Announce facts as events, direct work with commands, and read state with queries. If exactly one service must act and may refuse, it is a command even if you send it through a broker.

### Choreography versus orchestration, honestly

In choreography there is no conductor: each service knows its subscriptions and reactions, and new listeners join without touching existing services. In orchestration, one conductor tells each participant its next step, so the workflow and retry state read in one place.

Choreography removes direct call coupling, not coupling itself. The workflow is implicit, spread across subscriptions, event names, schema and ordering assumptions; no file shows the whole flow, debugging means tracing event ids, and a reaction cycle can loop quietly. Choose choreography for independent services and changing listeners; orchestration when order is strict or someone must answer "where is this stuck?" from one place.

### Event notification versus event-carried state transfer

A thin event carries only an id; consumers fetch current state. Data is fresh and events stay small, but every consumer calls back, loading the source, and state may have moved on or been deleted. A fat event carries a snapshot: no callback, works if the source is down, but possibly stale, larger, copies personal data to every subscriber, and couples schemas tighter. A middle path carries common fields plus the id. State your choice; "events" alone is not a design.

### The dual-write problem and the outbox

The order write and the broker publish are two writes to two systems; no transaction spans both. Commit first and crash before publishing: a real order nobody hears about. Publish first and roll back: listeners act on a ghost. Retrying harder cannot close this dual-write gap, because the crash can always land between the writes.

The transactional outbox makes the event a row: order and outbox row insert in one transaction, both commit or neither. A relay publishes unpublished rows and marks them sent, by polling or by tailing the transaction log (change data capture). Crashing after publish but before marking means it may publish twice — the outbox turns possible loss into possible duplication, so consumers dedup on `event_id` (the delivery-guarantees chapter). Clean up old rows; ordering is per aggregate at best.

### Schema evolution and versioning

Producers and consumers deploy at different times, so the schema must survive old and new readers. Adding an optional field is usually safe for tolerant readers that ignore unknown fields. Removing, renaming, or changing a field's meaning or type is breaking. Carry `schema_version`, prefer additive changes, and run compatibility checks before shipping a new shape.

Honesty about unknown versions: an additive version 3 that a version-2 consumer can safely ignore is different from a version 3 that changes what a field means. Accept and ignore the first; park the second in a dead-letter queue for a human or a later deploy, and never guess at changed meaning. Guessing is how a renamed amount field becomes a silent money bug.

### Failure modes and their mitigations

**Dual write without an outbox.** Order committed, event lost, or event published for a rolled-back order. Mitigation: order row and outbox row in one transaction, relay publishes after commit.

**Relay duplicate.** Relay publishes, crashes before marking the row sent, republishes on restart. Mitigation: consumers dedup on `event_id`; treat delivery as at-least-once.

**Implicit workflow nobody can see.** The flow lives in subscriptions across five services; an order stalls and no single place shows why. Mitigation: propagate a correlation id, log event ids at every hop, and consider orchestration when the flow must be inspectable.

**Event cycle.** Service A reacts to B's event by emitting one B reacts to, looping load forever. Mitigation: draw the reaction graph, make reactions idempotent and state-guarded ("only if not already shipped"), and alarm on event rate per order.

**Breaking schema change.** A producer renames `total_paise` and old consumers read a missing field as zero. Mitigation: additive changes, versioned envelope, compatibility checks, park unknown breaking versions instead of guessing.

**Thin-event callback storm.** A popular event makes fifty consumers fetch from the source at once. Mitigation: carry the commonly needed fields in the event, cache at consumers, or rate-limit the callback path.

## Example

### Estimation: payload size is retention size

At 1,000,000 events per day, thin 200-byte events are about 200 MB daily and fat 2,000-byte events about 2 GB; over 7 days, roughly 1.4 GB versus 14 GB before replication. Fat events are a storage decision — make it with numbers. Polling the outbox every 100 ms likewise adds up to about 100 ms of publish delay.

The outbox write in real SQL looks like this. This page does not run a database server, so treat the fence as copy-ready code, not a live result.

```sql illustrative
BEGIN;
INSERT INTO orders (order_id, user_id, total_paise)
VALUES ('ord_501', 'usr_88', 45000);
INSERT INTO outbox_events (event_id, aggregate_id, event_type, schema_version, payload)
VALUES ('evt_901', 'ord_501', 'OrderPlaced', 2,
        '{"order_id":"ord_501","total_paise":45000}');
COMMIT;
```

### Dual write versus outbox in code

This program runs four orders through a naive dual write, where one publish is lost, then through an outbox whose relay duplicates one event. Guess both gap counts before reading the output.

```java OutboxDemo.java run
// Dual write can lose an event; an outbox can only duplicate it.
public class OutboxDemo {
    public static void main(String[] args) {
        int[] dualWritePublished = {1, 1, 0, 1}; // order 3 crashed
        int dualGaps = 0;
        for (int published : dualWritePublished) {
            if (published == 0) {
                dualGaps++;
            }
        }
        int outboxRows = 4; // every order committed with its event
        int relayDeliveries = 5; // one crash after publish, resent
        int effectsAfterDedup = outboxRows; // dedup on event_id
        System.out.println("dual write: orders=4, missing events=" + dualGaps);
        System.out.println("outbox: orders=4, missing events=" + (4 - outboxRows));
        System.out.println("outbox relay deliveries=" + relayDeliveries
            + ", effects after dedup=" + effectsAfterDedup);
    }
}
```

**Expected output**

```output
dual write: orders=4, missing events=1
outbox: orders=4, missing events=0
outbox relay deliveries=5, effects after dedup=4
```

The second program shows a consumer that knows schema versions 1 and 2 meeting three events: a known version, an additive newer version, and a breaking newer version.

```java SchemaCheckDemo.java run
// Ignore additive fields; park breaking versions, never guess.
public class SchemaCheckDemo {
    public static void main(String[] args) {
        int knownVersion = 2;
        int[] versions = {2, 3, 3};
        boolean[] breaking = {false, false, true};
        int accepted = 0;
        int parked = 0;
        for (int i = 0; i < versions.length; i++) {
            if (versions[i] <= knownVersion || !breaking[i]) {
                accepted++; // known, or additive: ignore new fields
            } else {
                parked++; // changed meaning: dead-letter, no guessing
            }
        }
        System.out.println("accepted=" + accepted);
        System.out.println("parked in DLQ=" + parked);
    }
}
```

**Expected output**

```output
accepted=2
parked in DLQ=1
```

## Dry run

First program: flags `1, 1, 0, 1` mean order 3 committed but never published, so missing events is 1. With the outbox all four orders committed with their event rows: missing 0. The relay delivered 5 times after one crash-and-resend, but dedup on `event_id` keeps effects at 4. Loss became duplication, the failure consumers are built to absorb.

Second program: the version-2 event is known and accepted. The first version-3 event is additive, so the tolerant reader ignores the new field and accepts it. The second version-3 event changes a field's meaning, so it is parked in the DLQ instead of guessed at. Accepted is 2, parked is 1 — version number alone did not decide; compatibility did.

## Common mistakes

- Committing the order and publishing in a separate call, leaving a crash window with a row and no event.
- Publishing first and rolling back, so listeners act on a ghost order.
- Calling a command an event: one named handler must act and may refuse, but the design pretends it is a broadcast fact.
- Claiming choreography has no coupling, while event names, schemas, and ordering assumptions couple every subscriber.
- Renaming or re-meaning a field in a new schema version and letting old consumers guess.
- Making every event fat with personal data, or every event thin so consumers stampede the source for state.

## Summary

- **Events, commands, queries differ.** An event is a past-tense fact for whoever subscribes, a command asks one handler to act and may be refused, and a query reads state without changing it.
- **Choreography couples implicitly.** No conductor means easy new listeners, but the workflow hides across subscriptions; orchestration makes order and stuck points visible in one place.
- **Thin versus fat is a trade-off.** Thin events are fresh and small but cause callbacks; carried state avoids callbacks but can be stale, large, and copy personal data widely. At 1M events a day, 200 B versus 2,000 B is about 200 MB versus 2 GB daily.
- **The outbox closes the dual-write gap.** Order and event rows commit in one transaction; the relay may duplicate, never silently lose, so consumers dedup on `event_id`.
- **Schemas evolve additively or not at all.** Version the envelope, ignore unknown additive fields, and park breaking versions instead of guessing their meaning.

Next, the cqrs-event-sourcing chapter takes the event idea further: storing the events themselves as the source of truth and building read models from them.

## Practice

1. A system emits 500,000 events per day. Compare 30 days of retention for a thin 300-byte event and a fat 3,000-byte event.

:::answer
Thin: 500,000 x 300 bytes = 150 MB per day, times 30 = 4.5 GB. Fat: 500,000 x 3,000 bytes = 1.5 GB per day, times 30 = 45 GB. Both are before replication, so the fat choice costs ten times the storage and copying.
:::

2. A producer wants to rename `total_paise` to `amount_paise` in `OrderPlaced`. Why is shipping it as-is dangerous, and what is the safe path?

:::answer
Old consumers read `total_paise`; after the rename they see it missing and may treat the amount as zero or fail. The safe path is additive: publish both fields, deploy consumers to read the new one, then stop sending the old field in a later version. Bump `schema_version` and check compatibility before shipping.
:::

3. Shipping reacts to `OrderPlaced` by emitting `ShipmentCreated`, and a billing rule reacts to `ShipmentCreated` by re-emitting `OrderPlaced` for a retry. What failure is forming, and name two guards.

:::answer
An event cycle: each reaction triggers the other, so one order generates unbounded events and load. Guards include a state check before reacting (only if not already shipped or billed), dedup on event or order id, and an alarm on events per order. Drawing the reaction graph before launch catches the loop on paper.
:::

4. The outbox relay publishes `evt_901`, then crashes before marking the row sent. On restart it publishes `evt_901` again. Is the outbox broken, and what must the consumer do?

:::answer
No; that duplicate is the designed behaviour. The outbox guarantees the event is not lost, not that it is delivered once. The consumer must dedup on `event_id`, recording it with its effect, so the second delivery is skipped.
:::

## Interview Q&A

:::qa
Event, command, query: how do you tell them apart?
---
Say: "An event is a past-tense fact, like OrderPlaced, announced to whoever subscribes; it cannot be rejected because it already happened. A command asks one named handler to act, like ShipOrder, and may be refused. A query reads state and changes nothing. Naming the shape honestly keeps coupling honest."
:::

:::qa
Choreography or orchestration?
---
Say: "Choreography lets services react independently and new listeners join without changes, but the workflow is implicit across subscriptions, so tracing a stuck order means following event ids. Orchestration puts the steps and retry state in one conductor, easier to inspect, but that conductor is a point of change. I choose by how strict the order and visibility needs are."
:::

:::qa
What is the dual-write problem and how does the outbox solve it?
---
Say: "The database write and the broker publish cannot share one transaction, so a crash between them loses the event or announces a rolled-back order. The outbox writes the event as a row in the same transaction as the order, and a relay publishes it afterwards. Loss becomes possible duplication, which idempotent consumers absorb."
:::

:::qa
Thin events or event-carried state transfer?
---
Say: "Thin events carry an id and consumers fetch fresh state, at the cost of callbacks and load on the source. Carried state puts a snapshot in the payload, so consumers work without the source, but data can be stale, payloads grow, and personal data spreads. I often carry the commonly needed fields plus the id."
:::

:::qa
How do you evolve an event schema safely?
---
Say: "Additively: new optional fields, a schema version in the envelope, and tolerant readers that ignore unknown fields. Removing, renaming, or changing a field's meaning is breaking, so I publish both shapes during migration and park unknown breaking versions in a dead-letter queue instead of guessing."
:::

## Problems

Official docs behind this chapter:

1. [Amazon EventBridge](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html)
2. [Amazon SNS fanout scenarios](https://docs.aws.amazon.com/sns/latest/dg/sns-common-scenarios.html)
3. [PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html)
4. [PostgreSQL logical decoding](https://www.postgresql.org/docs/current/logicaldecoding-explanation.html)
5. [Redis Streams](https://redis.io/docs/latest/develop/data-types/streams/)
6. [JSON media type (RFC 8259)](https://www.rfc-editor.org/rfc/rfc8259.html)

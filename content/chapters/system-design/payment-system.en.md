---
title: Payment system
slug: payment-system
section: system-design
description: "10M payments a day is about 116/s and 580/s at peak; idempotency keys stop retry charges, and a double-entry ledger keeps debits equal to credits."
tags: [ledger, idempotency, webhook, reconciliation]
code: java
interview:
  prompt: "Design payments for 10 million transactions a day. In 90 seconds, cover double-charge prevention, the ledger, and a webhook that arrives twice or out of order."
  junior: "We will call the payment gateway API to charge the card and update payment status in our database. Webhook will confirm success, and we will store transaction details for records."
  senior: "Average load is only about 116 payments per second, 580 at peak, so correctness beats raw scale. One idempotency key per checkout, stored with fingerprint and result, is also sent to the PSP so retries never double-charge. Money moves as double-entry ledger lines in paise that sum to zero, status changes only on verified webhooks, and duplicate or out-of-order webhooks are deduped by event ID and reconciled daily."
---

## Why it matters

A payment looks like one API call, but money moves through retries, timeouts, and another company's systems. If a client retries after a timeout and you charge again, the user pays twice for one order. If you mark an order paid before the provider confirms, you may ship goods for money that never arrived. Where you'll see this in a real job: checkout, subscriptions, refunds, and payout systems, where every rupee must be explainable months later.

## Definition

Think of a careful shop ledger book. Every entry says where money came from and where it went, so the two sides always match. A payment system does the same in software: it asks a payment service provider (PSP), the external company that talks to banks and cards, to move money, and it records each movement in its own ledger. For a ₹499.00 order, the amount is stored as `49900` paise, and the ledger lines for that payment add up to zero.

### Requirements first

Functional: create a payment, charge through a PSP, refund, show status, record who owes whom. Non-functional: never charge twice for one attempt, never lose or invent money, keep raw card data out, survive duplicate and out-of-order notifications, keep a reconcilable audit trail. Correctness beats speed.

### Estimation, with the math shown

Assume 10 million payments a day. One day has 86,400 seconds.

| Item | Math | Result |
| --- | --- | --- |
| Payments | 10,000,000 / 86,400 s | about 116/s average |
| Peak payments | 5 × average | about 580/s |
| Webhook events | 2 per payment × 116 | about 232/s, about 1,160/s at peak |
| Ledger rows | 3 rows per captured payment × 10M | 30M rows/day |
| Ledger storage | 30M × 365 × about 200 bytes | about 2.2 TB/year before indexes and copies |
| Idempotency records | 10M/day kept 7 days × about 300 bytes | 70M records, about 21 GB |

The three rows are clearing, merchant, and fee; a simpler payment may need two. Request rate is modest; correctness and ledger growth are the hard parts.

### Money and the double-entry ledger

Store money as an integer count of minor units: paise for INR, cents for USD. Floating point cannot represent many decimal amounts exactly, so `499.00` as a `double` can drift in sums. Keep the currency beside the amount, and remember that minor units differ by currency; Japanese yen normally has no smaller unit in payment APIs.

Double-entry means every movement writes lines that balance: total debits equal total credits. In this chapter a credit is positive and a debit is negative, so each transaction's lines sum to `0`. For the ₹499.00 order with a 2% platform fee:

| Account | Amount (paise) | Meaning |
| --- | ---: | --- |
| `psp_clearing` | -49,900 | Money expected from the PSP |
| `merchant_payable` | +48,902 | Owed to the merchant |
| `platform_fee` | +998 | Our 2% fee |

-49,900 + 48,902 + 998 = 0. The ledger is append-only: a refund or correction is a new balanced transaction, never an edit or delete of old lines. A cached balance column may exist for fast reads, but it is derived from the ledger, not the source of truth. Write the payment status change and its ledger lines in one database transaction, so they commit together or not at all.

### Idempotency keys: retries must not charge twice

A timeout does not mean the charge failed; it means you do not know. The client therefore sends an idempotency key, a unique ID for one checkout attempt, and reuses the same key on every retry of that attempt. The server stores the key with a fingerprint of the request (amount, currency, order) and the result, under a unique constraint.

- First request: process it and store the outcome.
- Retry, same key and same fingerprint: return the stored outcome; do not call the PSP again.
- Same key, different fingerprint: reject it, for example with `422`. The key was reused for a different payment.
- Retry while the first is still running: return `409` or wait briefly; do not start a second charge.

Pass your payment ID as the PSP's idempotency key too, where supported. Keep keys for a retention window, here 7 days; a replay after expiry is a new payment, so clients must not reuse keys across attempts.

### Payment state machine and webhooks

A payment moves through states, and only some moves are legal: `CREATED -> PROCESSING -> AUTHORIZED -> CAPTURED`, with `FAILED` or `CANCELLED` as endings, and `REFUNDED` or `PARTIALLY_REFUNDED` possible after capture. Authorization reserves money; capture takes it. Some flows combine both in one step, but the states still help you reason.

The PSP reports progress by webhook: an HTTP callback to your server. Webhooks are usually delivered at least once, so duplicates are normal, and they can arrive out of order: `captured` before `authorized`. Defend in layers:

1. Verify the signature over the raw request body with the webhook secret, and reject stale timestamps, so strangers cannot forge events.
2. Store the event under a unique constraint on the PSP event ID. A duplicate insert fails, and you return `200` without reprocessing.
3. Apply only legal state moves. A late `authorized` after `CAPTURED` is recorded but does not move the payment backwards.
4. Answer `200` quickly after durably storing the event, then process it in a worker. Slow answers invite more retries.

If an event seems missing, ask the PSP for the payment status instead of guessing. The synchronous PSP response and the webhook can both confirm; whichever arrives first wins, and the second must be a harmless no-op.

### Card data and PCI scope

Never store raw card numbers or CVV in your database, logs, or queues. Use PSP hosted fields or a redirect so card data goes from browser to PSP; keep only a token and maybe last four digits. This shrinks your PCI DSS scope, but does not erase it: you still protect tokens, secrets, and your systems.

### Reconciliation with the PSP

Reconciliation compares your records with the PSP settlement report, usually daily. Match on PSP reference and amount. Breaks are: settled but missing in your ledger, recorded but not settled, or amount mismatch. Queue breaks for investigation and fix them with new balanced transactions, never silent edits to history.

### Trade-offs

| Choice | Gain | Cost | Pick when |
| --- | --- | --- | --- |
| Confirm from sync PSP response | Fast answer to the user | Response can be lost after PSP charged | Always record it, but treat timeout as unknown |
| Confirm from webhook | Survives lost responses | Delayed, duplicated, out of order | As the safety net for every payment |
| Single balance column | Simple reads | No audit trail, races overwrite history | Only as a derived cache |
| Double-entry ledger | Auditable, refunds and fees fit | More rows, more care | Whenever real money is tracked |
| Store card data yourself | Full control of checkout | Large PCI scope and breach risk | Almost never for a normal product |
| PSP hosted fields | Small PCI scope | Less control over the form | The default choice |

### Failure modes and mitigations

- Client timeout after PSP charged: the retry carries the same idempotency key and gets the stored result, so no second charge.
- Duplicate webhook: unique event ID makes the second delivery a no-op.
- Out-of-order webhook: the state machine refuses backward moves; fetch PSP status if a gap persists.
- Crash after PSP charge, before ledger write: the payment sits in `PROCESSING`; a recovery job asks the PSP for status and then writes the balanced lines, and reconciliation catches anything still missed.
- PSP outage: queue or fail checkout cleanly; never mark orders paid on hope. A second PSP adds routing and reconciliation work, so it is a business decision.
- Amount or currency mismatch in a webhook: do not capture into the ledger; park the payment for review and alert.

## Example

The client creates a payment with an idempotency key. Our API stores the payment, calls the PSP with a card token, and waits for confirmation by response or webhook before writing ledger lines.

:::diagram
title: Payment flow with idempotency and ledger
caption: The client sends an idempotency key, the API records the payment and calls the PSP, a verified webhook confirms capture, and balanced ledger lines are written in one transaction.
lane: client | payment api | ledger db
lane: payment api | psp
lane: psp | webhook worker
:::

```http
POST /v1/payments HTTP/1.1
Host: api.example.com
Idempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d
Content-Type: application/json

{ "orderId": "ord_4021", "amountMinor": 49900, "currency": "INR",
  "paymentMethodToken": "pm_tok_4242" }
```

```sql illustrative
CREATE TABLE payments (
  payment_id      TEXT PRIMARY KEY,
  order_id        TEXT NOT NULL,
  amount_minor    BIGINT NOT NULL,
  currency        CHAR(3) NOT NULL,
  status          TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  request_fingerprint TEXT NOT NULL,
  psp_reference   TEXT UNIQUE
);

CREATE TABLE ledger_entries (
  entry_id     BIGSERIAL PRIMARY KEY,
  tx_id        TEXT NOT NULL,
  account_id   TEXT NOT NULL,
  amount_minor BIGINT NOT NULL,  -- credit positive, debit negative
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Check: every tx_id must sum to 0
SELECT tx_id, SUM(amount_minor) AS net
FROM ledger_entries GROUP BY tx_id HAVING SUM(amount_minor) <> 0;
```

The first program writes the ₹499.00 split as ledger lines and checks that debits equal credits. It also tries an unbalanced transaction and rejects it.

```java LedgerCheck.java run
import java.util.ArrayList;
import java.util.List;

public class LedgerCheck {
    // One ledger line: credit positive, debit negative, amount in paise
    record Line(String account, long amountMinor) {}

    static void post(String txId, List<Line> lines) {
        long sum = 0;
        for (Line line : lines) {
            sum += line.amountMinor();
        }
        if (sum != 0) {
            System.out.println(txId + " rejected: lines sum to " + sum);
            return;
        }
        for (Line line : lines) {
            System.out.println(txId + " " + line.account() + " " + line.amountMinor());
        }
        System.out.println(txId + " balanced");
    }

    public static void main(String[] args) {
        List<Line> capture = new ArrayList<>();
        capture.add(new Line("psp_clearing", -49900));
        capture.add(new Line("merchant_payable", 48902));
        capture.add(new Line("platform_fee", 998));
        post("tx_1", capture);

        List<Line> broken = List.of(
            new Line("psp_clearing", -10000),
            new Line("merchant_payable", 9800));
        post("tx_2", broken);
    }
}
```

**Expected output**

```output
tx_1 psp_clearing -49900
tx_1 merchant_payable 48902
tx_1 platform_fee 998
tx_1 balanced
tx_2 rejected: lines sum to -200
```

The second program is an idempotency gate plus webhook handling. Same key and amount replays; same key with a different amount is rejected; a duplicate webhook and a late out-of-order event change nothing.

```java PaymentGate.java run
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

public class PaymentGate {
    // Stores idempotency key -> amount, seen webhook event ids, and status
    static Map<String, Long> byKey = new HashMap<>();
    static Set<String> seenEvents = new HashSet<>();
    static String status = "CREATED";
    static int charges = 0;

    static void pay(String key, long amountMinor) {
        Long stored = byKey.get(key);
        if (stored == null) {
            byKey.put(key, amountMinor);
            charges++;
            status = "PROCESSING";
            System.out.println(key + " charged " + amountMinor);
        } else if (stored == amountMinor) {
            System.out.println(key + " replay, no new charge");
        } else {
            System.out.println(key + " rejected: amount differs");
        }
    }

    static void webhook(String eventId, String event) {
        if (!seenEvents.add(eventId)) {
            System.out.println(eventId + " duplicate, ignored");
            return;
        }
        if (event.equals("captured") && status.equals("PROCESSING")) {
            status = "CAPTURED";
            System.out.println(eventId + " captured");
        } else {
            System.out.println(eventId + " " + event + " ignored in state " + status);
        }
    }

    public static void main(String[] args) {
        pay("key-1", 49900);
        pay("key-1", 49900);
        pay("key-1", 59900);
        pay("key-2", 25000);
        webhook("evt_1", "captured");
        webhook("evt_1", "captured");
        webhook("evt_2", "authorized");
        System.out.println("charges: " + charges + ", status: " + status);
    }
}
```

**Expected output**

```output
key-1 charged 49900
key-1 replay, no new charge
key-1 rejected: amount differs
key-2 charged 25000
evt_1 captured
evt_1 duplicate, ignored
evt_2 authorized ignored in state CAPTURED
charges: 2, status: CAPTURED
```

In production the maps become database tables with unique constraints, since two servers can receive the same retry together.

## Dry run

For `tx_1`, the lines are -49,900, +48,902, and +998. Their sum is 0, so the transaction posts: the PSP owes us ₹499.00, we owe the merchant ₹489.02, and ₹9.98 is our fee. For `tx_2`, -10,000 + 9,800 = -200, so 200 paise are unexplained and the post is rejected before anything is written.

In `PaymentGate`, the first `key-1` charges 49,900 paise. The retry with the same key and amount replays without charging. The third call reuses `key-1` with 59,900, which does not match the stored fingerprint, so it is rejected. `key-2` is a new attempt and charges, making 2 charges in total. Webhook `evt_1` moves the payment from `PROCESSING` to `CAPTURED`; its duplicate is ignored by event ID; the late `authorized` event cannot move a captured payment backwards.

## Common mistakes

- Marking the order paid when the request is sent, before the PSP confirms capture.
- Generating a fresh idempotency key on each retry, which defeats deduplication completely.
- Storing amounts as `double` rupees instead of integer minor units with a currency.
- Storing raw card numbers or CVV, or logging them, instead of using PSP tokens and hosted fields.
- Processing every webhook delivery as new, without a unique event ID and legal state moves.
- Editing or deleting ledger lines to fix a mistake, instead of posting a correcting transaction.
- Skipping reconciliation because webhooks exist; missed events then stay invisible.

## Summary

- At 10M payments a day, plan for about 116 payments/s, 580/s at peak, and roughly 30M ledger rows a day.
- Money is integer minor units plus currency; every ledger transaction balances, debits equal credits, and history is append-only.
- One idempotency key per checkout attempt, reused on retries, with a stored fingerprint, prevents double charges.
- Webhooks are at-least-once and may be out of order: verify signatures, deduplicate by event ID, and allow only legal state moves.
- Keep raw card data with the PSP to shrink PCI scope, and reconcile against PSP settlement reports to catch what events missed.

This closes the case studies: the same habits, clear requirements, honest math, and named failure modes, carry into every design interview.

## Practice

1. A platform grows to 30M payments a day, still with 2 webhook events and 3 ledger rows per payment. Estimate average payments/s, peak payments/s at 5 times average, and ledger rows per day.

:::answer
Payments: 30,000,000 / 86,400 is about 347/s average. Peak at 5 times average is about 1,736/s. Ledger rows: 30M × 3 = 90M rows a day. Webhooks, if asked, would be about 694/s average.
:::

2. An order is ₹1,250.00 and the platform fee is 1.5%. Write the three ledger lines in paise and check the balance.

:::answer
The amount is 125,000 paise. The fee is 1.5% of 125,000 = 1,875 paise, so the merchant gets 125,000 - 1,875 = 123,125 paise. Lines: `psp_clearing` -125,000, `merchant_payable` +123,125, `platform_fee` +1,875. Sum: -125,000 + 123,125 + 1,875 = 0, so the transaction balances.
:::

3. A payment is `CAPTURED`. Then three webhooks arrive: a duplicate `captured` with a new event ID, a late `authorized`, and a genuine `refunded`. What should happen to each, and what ledger entry does the refund need?

:::answer
Event-ID dedup cannot catch a new ID, so the state machine must: capture is not legal from `CAPTURED`, so it is a no-op with no second ledger transaction. Late `authorized` is ignored. `refunded` is legal, so the payment becomes `REFUNDED` and a new balanced transaction reverses the money, summing to zero.
:::

## Interview Q&A

:::qa
How do you prevent a double charge when the client retries?
---
One idempotency key per checkout attempt, reused on retries. I store key, fingerprint, and result under a unique constraint. Same key and fingerprint returns the stored result without calling the PSP; different fingerprint is rejected. I also pass a key to the PSP.
:::

:::qa
Why a double-entry ledger instead of a balance column?
---
A balance column shows the number, not how it got there. Double-entry records balanced lines, debits equal credits, so fees, refunds, and money in transit are explainable. History is append-only; cached balances are derived.
:::

:::qa
Webhooks arrive twice or out of order. How do you cope?
---
Verify the signature on the raw body, store events under a unique PSP event ID, and apply only legal state moves, so late `authorized` cannot undo capture. Acknowledge after storing, process in a worker, and query the PSP if an event is missing.
:::

:::qa
How do you handle card data and PCI scope?
---
Never store raw card numbers or CVV. Card data goes from browser to PSP through hosted fields; I keep a token and maybe last four digits. That shrinks PCI DSS scope, though I still protect tokens and secrets.
:::

:::qa
If you have webhooks, why reconcile with the PSP?
---
Webhooks can be missed or misapplied. Reconciliation compares ledger and PSP settlement report by reference and amount, surfacing missing or mismatched breaks. Fixes are new balanced transactions, never edits.
:::

:::qa
How should money be represented in code and the database?
---
As an integer count of minor units, such as 49900 paise for ₹499.00, together with the currency code. Floating point cannot represent many decimal amounts exactly, so sums drift. I also remember minor units differ by currency; yen normally has no smaller unit in payment APIs.
:::

## Problems

Official references on transactions, constraints, and HTTP semantics:

1. [PostgreSQL Transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html)
2. [PostgreSQL Unique Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
3. [PostgreSQL Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
4. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [Redis Distributed Locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
6. [AWS DynamoDB Transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)

---
title: Payment system
slug: payment-system
section: system-design
description: "Roz 10M payments matlab lagbhag 116/s aur peak par 580/s; idempotency keys retry charge rokti hain, aur double-entry ledger mein debit aur credit barabar rehte hain."
tags: [ledger, idempotency, webhook, reconciliation]
code: java
interview:
  prompt: "Design payments for 10 million transactions a day. In 90 seconds, cover double-charge prevention, the ledger, and a webhook that arrives twice or out of order."
  junior: "We will call the payment gateway API to charge the card and update payment status in our database. Webhook will confirm success, and we will store transaction details for records."
  senior: "Average load is only about 116 payments per second, 580 at peak, so correctness beats raw scale. One idempotency key per checkout, stored with fingerprint and result, is also sent to the PSP so retries never double-charge. Money moves as double-entry ledger lines in paise that sum to zero, status changes only on verified webhooks, and duplicate or out-of-order webhooks are deduped by event ID and reconciled daily."
---

## Why it matters

Payment ek API call lagta hai, lekin paisa retries, timeouts aur doosri company ke system se jaata hai. Retry par phir charge kiya to user do baar paisa dega; confirmation se pehle paid likha to bina paise samaan ja sakta hai. Asli job mein yeh checkout, refund aur payout mein dikhta hai.

## Definition

Dukaan ki bahi socho: har entry batati hai paisa kahan se aaya, kahan gaya, isliye dono taraf milti hai. Payment system payment service provider (PSP), bank aur card se baat karne wali bahar ki company, se paisa chalata hai aur har movement ledger mein likhta hai. ₹499.00 matlab `49900` paise, aur lines ka yog zero hota hai.

### Pehle requirements

Functional: order ke liye payment banao, PSP se charge karo, refund do, status dikhao, aur likho ki kaun kiska kitna dena hai. Non-functional: ek checkout koshish par do baar charge kabhi nahi, bahi mein paisa na gayab ho na bane, raw card data hamare system mein na aaye, duplicate aur aage-peeche notifications jhel sako, aur finance ke milan ke liye audit trail rahe. Speed se zyada sahi hona zaroori hai.

### Estimation, math ke saath

Maan lo roz 10 million payments hote hain. Ek din mein 86,400 seconds hote hain.

| Item | Math | Result |
| --- | --- | --- |
| Payments | 10,000,000 / 86,400 s | lagbhag 116/s average |
| Peak payments | 5 × average | lagbhag 580/s |
| Webhook events | 2 per payment × 116 | lagbhag 232/s, peak par lagbhag 1,160/s |
| Ledger rows | 3 rows per captured payment × 10M | 30M rows/day |
| Ledger storage | 30M × 365 × lagbhag 200 bytes | lagbhag 2.2 TB/year, indexes aur copies se pehle |
| Idempotency records | 10M/day, 7 din rakhe, × lagbhag 300 bytes | 70M records, lagbhag 21 GB |

Teen rows clearing, merchant aur fee ki hain; simple payment mein do bhi chal sakti hain. Request rate zyada nahi hai. Asli mushkil retry par sahi rehna aur badhti hui ledger hai.

### Paisa aur double-entry ledger

Paisa integer minor units mein rakho: INR ke liye paise, USD ke liye cents. Floating point kai decimal amounts exact nahi rakhta, isliye `double` ka yog bigad sakta hai. Currency saath rakho; yen mein aam taur par chhoti unit nahi hoti.

Double-entry matlab har movement aisi lines likhta hai jo balance hon: kul debit aur kul credit barabar. Is chapter mein credit positive aur debit negative hai, isliye har transaction ki lines ka yog `0` hota hai. ₹499.00 ke order par 2% platform fee ke saath:

| Account | Amount (paise) | Matlab |
| --- | ---: | --- |
| `psp_clearing` | -49,900 | PSP se aana hai |
| `merchant_payable` | +48,902 | Merchant ko dena hai |
| `platform_fee` | +998 | Hamari 2% fee |

-49,900 + 48,902 + 998 = 0. Ledger append-only hoti hai: refund ya sudhaar nayi balanced transaction hai, purani lines edit ya delete nahi hoti. Tez read ke liye cached balance column ho sakta hai, lekin woh ledger se banta hai, sach ka source nahi hai. Payment status aur uski ledger lines ek hi database transaction mein likho, taaki dono saath commit hon ya dono na hon.

### Idempotency keys: retry se do baar charge nahi

Timeout ka matlab charge fail nahi hai; matlab aapko pata nahi hai. Isliye client ek idempotency key bhejta hai, matlab ek checkout koshish ki unique ID, aur usi koshish ki har retry par wahi key dobara bhejta hai. Server key ko request ke fingerprint (amount, currency, order) aur result ke saath unique constraint ke neeche store karta hai.

- Pehli request: process karo aur result store karo.
- Retry, wahi key aur wahi fingerprint: stored result wapas do; PSP ko dobara call mat karo.
- Wahi key, alag fingerprint: reject karo, jaise `422` se. Key doosre payment ke liye reuse hui hai.
- Pehli request abhi chal rahi hai aur retry aa gayi: `409` do ya thoda ruko; doosra charge shuru mat karo.

PSP call par bhi apni payment ID ko PSP ki idempotency key bana kar bhejo, jahan support ho. Keys hamesha nahi rakhi ja sakti, isliye retention window rakho, yahan 7 din. Expiry ke baad replay naya payment hai, isliye client ko alag koshishon mein key reuse nahi karni chahiye. Idempotency ka is section mein apna chapter hai.

### Payment state machine aur webhooks

Payment states se guzarta hai, har move legal nahi hota: `CREATED -> PROCESSING -> AUTHORIZED -> CAPTURED`, ant mein `FAILED` ya `CANCELLED`, capture ke baad `REFUNDED` ho sakta hai. Authorization paisa rokta hai; capture leta hai.

PSP webhook se khabar deta hai: aapke server par ek HTTP callback. Webhooks aam taur par kam se kam ek baar aate hain, isliye duplicates normal hain, aur woh aage-peeche bhi aa sakte hain: `captured` pehle, `authorized` baad mein. Parat-dar-parat bachaav karo:

1. Webhook secret se raw request body par signature check karo aur purane timestamps reject karo, taaki ajnabi jhoothi khabar na bhej sake.
2. Event ko PSP event ID par unique constraint ke saath store karo. Duplicate insert fail hoga, aur aap bina dobara process kiye `200` de doge.
3. Sirf legal state moves lagao. `CAPTURED` ke baad der se aaya `authorized` likha jaayega, lekin payment ko peeche nahi le jaayega.
4. Event pakka store karke jaldi `200` do, phir worker mein process karo. Dheere jawab se aur retries aati hain.

Event gayab lage to andaza mat lagao, PSP se payment status poochho. Synchronous PSP jawab aur webhook dono confirm kar sakte hain; jo pehle aaye woh jeete, doosra bina nuksaan ka no-op hona chahiye.

### Card data aur PCI scope

Raw card number ya CVV apne database, logs ya queues mein kabhi store mat karo. PSP ke hosted fields ya redirect use karo taaki card data browser se seedha PSP ko jaaye, aur aap sirf token aur, PSP de to, aakhri chaar digits rakho. Isse PCI DSS ke zyadaatar card-data kaam PSP ke paas rehte hain aur aapka scope chhota ho jaata hai. Lekin compliance gayab nahi hoti: token, secrets aur apne system ki hifazat ab bhi aapki hai.

### PSP ke saath reconciliation

Webhook ya jawab phir bhi chook sakta hai, isliye reconciliation aapke records ko PSP ki settlement report se milati hai, aam taur par roz. PSP reference aur amount par milan karo. Teen tarah ke break milte hain: PSP par settle hua lekin ledger mein nahi, ledger mein hai lekin settle nahi hua, aur amount alag hai. Breaks ko jaanch ki queue mein daalo aur nayi balanced transactions se theek karo. Report milane ke liye history chupke se edit mat karo.

### Trade-offs

| Choice | Fayda | Keemat | Kab chuno |
| --- | --- | --- | --- |
| Sync PSP jawab se confirm | User ko tez jawab | PSP charge ke baad jawab kho sakta hai | Hamesha likho, lekin timeout ko unknown samjho |
| Webhook se confirm | Khoye jawab se bachta hai | Der, duplicate, aage-peeche | Har payment ki safety net |
| Ek balance column | Simple reads | Audit trail nahi, race history mita sakti hai | Sirf derived cache ke roop mein |
| Double-entry ledger | Audit hota hai, refund aur fee fit hote hain | Zyada rows, zyada dhyaan | Jab asal paisa track ho |
| Card data khud rakho | Checkout par poora control | Bada PCI scope aur breach ka risk | Normal product ke liye lagbhag kabhi nahi |
| PSP hosted fields | Chhota PCI scope | Form par kam control | Default choice |

### Failure modes aur ilaaj

- PSP charge ke baad client timeout: retry wahi idempotency key laati hai aur stored result milta hai, isliye doosra charge nahi hota.
- Duplicate webhook: unique event ID doosri delivery ko no-op bana deti hai.
- Aage-peeche webhook: state machine peeche jaane se mana karti hai; gap rahe to PSP se status lo.
- Charge ke baad crash: payment `PROCESSING` mein rehta hai; recovery job PSP se status poochh kar balanced lines likhti hai, reconciliation bacha hua pakadti hai.
- PSP band hai: checkout saaf taur par queue ya fail karo; ummeed par order paid mat likho. Doosra PSP routing aur reconciliation ka kaam badhata hai, isliye woh business ka faisla hai.
- Webhook mein amount ya currency alag hai: ledger mein capture mat karo; payment ko review ke liye roko aur alert bhejo.

## Example

Client idempotency key ke saath payment banata hai. Hamari API payment store karti hai, card token se PSP ko call karti hai, aur ledger lines likhne se pehle jawab ya webhook se confirmation ka intezaar karti hai.

:::diagram
title: Idempotency aur ledger ke saath payment flow
caption: Client idempotency key bhejta hai, API payment likh kar PSP ko call karti hai, verified webhook capture confirm karta hai, aur balanced ledger lines ek transaction mein likhi jaati hain.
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

Pehla program ₹499.00 ke bantware ko ledger lines mein likhta hai aur check karta hai ki debit aur credit barabar hain. Woh ek unbalanced transaction bhi try karke reject karta hai.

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

Doosra program idempotency gate aur webhook handling hai. Wahi key aur amount replay hota hai; wahi key alag amount ke saath reject hoti hai; duplicate webhook aur der se aaya event kuch nahi badalta.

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

Production mein yeh maps unique constraints wali database tables ban jaati hain, kyunki do servers ko wahi retry ek saath mil sakti hai.

## Dry run

`tx_1` mein lines -49,900, +48,902 aur +998 hain. Inka yog 0 hai, isliye transaction post hoti hai: PSP ko humein ₹499.00 dene hain, humein merchant ko ₹489.02 dene hain, aur ₹9.98 hamari fee hai. `tx_2` mein -10,000 + 9,800 = -200 hai, matlab 200 paise ka hisaab nahi milta, isliye kuch likhne se pehle post reject ho jaati hai.

`PaymentGate` mein pehli `key-1` 49,900 paise charge karti hai. Wahi key aur amount wali retry bina charge kiye replay hoti hai. Teesri call `key-1` ko 59,900 ke saath reuse karti hai, jo stored fingerprint se nahi milta, isliye reject hoti hai. `key-2` nayi koshish hai aur charge karti hai; kul 2 charges hue. Webhook `evt_1` payment ko `PROCESSING` se `CAPTURED` le jaata hai; uska duplicate event ID se rukta hai; der se aaya `authorized` captured payment ko peeche nahi le ja sakta.

## Common mistakes

- Request bhejte hi order paid likh dena, PSP ke capture confirm karne se pehle.
- Har retry par nayi idempotency key banana, jisse deduplication poori tarah bekaar ho jaati hai.
- Amount ko currency ke saath integer minor units ki jagah `double` rupyon mein rakhna.
- Raw card number ya CVV store ya log karna, PSP token aur hosted fields ki jagah.
- Har webhook delivery ko nayi samajh kar process karna, bina unique event ID aur legal state moves ke.
- Galti theek karne ke liye ledger lines edit ya delete karna, sudhaar transaction ki jagah.
- Webhooks hain isliye reconciliation chhod dena; chooki hui khabar phir dikhti hi nahi.

## Summary

- Roz 10M payments par lagbhag 116 payments/s, peak par 580/s, aur roz lagbhag 30M ledger rows ki taiyaari rakho.
- Paisa integer minor units aur currency hai; har ledger transaction balance hoti hai, debit aur credit barabar, aur history append-only hai.
- Ek checkout koshish ke liye ek idempotency key, retry par wahi key, aur stored fingerprint double charge rokta hai.
- Webhooks kam se kam ek baar aate hain aur aage-peeche ho sakte hain: signature check karo, event ID se dedupe karo, sirf legal state moves lagao.
- Raw card data PSP ke paas rakho taaki PCI scope chhota rahe, aur chooki khabar pakadne ke liye PSP settlement report se reconciliation karo.

Yeh case studies yahin khatm hoti hain: saaf requirements, imaandaar math aur naam diye hue failure modes har design interview mein kaam aate hain.

## Practice

1. Ek platform roz 30M payments par pahunch gaya, ab bhi 2 webhook events aur 3 ledger rows per payment hain. Average payments/s, average ke 5 guna peak payments/s, aur roz ki ledger rows ka andaza lagao.

:::answer
Payments: 30,000,000 / 86,400 lagbhag 347/s average hai. Peak 5 guna matlab lagbhag 1,736/s. Ledger rows: 30M × 3 = roz 90M rows. Webhooks poochhe jaayein to lagbhag 694/s average honge.
:::

2. Ek order ₹1,250.00 ka hai aur platform fee 1.5% hai. Teen ledger lines paise mein likho aur balance check karo.

:::answer
Amount 125,000 paise hai. Fee 125,000 ka 1.5% = 1,875 paise hai, isliye merchant ko 125,000 - 1,875 = 123,125 paise milte hain. Lines: `psp_clearing` -125,000, `merchant_payable` +123,125, `platform_fee` +1,875. Yog: -125,000 + 123,125 + 1,875 = 0, isliye transaction balance hai.
:::

3. Ek payment `CAPTURED` hai. Phir teen webhooks aate hain: naye event ID ke saath duplicate `captured`, der se aaya `authorized`, aur asal `refunded`. Har ek ke saath kya hona chahiye, aur refund ko kaisi ledger entry chahiye?

:::answer
Naye ID ko dedup nahi pakdega, state machine pakdegi: `CAPTURED` se capture legal nahi, isliye no-op, doosri ledger transaction nahi. Der wala `authorized` ignore hoga. `refunded` legal hai: payment `REFUNDED` hoga, nayi balanced transaction paisa ulta karegi.
:::

## Interview Q&A

:::qa
Client retry kare to double charge kaise rokoge?
---
Ek checkout koshish ke liye ek idempotency key, retry par wahi key. Main key, fingerprint aur result unique constraint ke saath store karta hoon. Wahi key aur fingerprint stored result deta hai bina PSP ko dobara call kiye; alag fingerprint reject hota hai. PSP ko bhi key bhejta hoon.
:::

:::qa
Balance column ki jagah double-entry ledger kyun?
---
Balance column number dikhata hai, wahan tak pahuncha kaise, yeh nahi. Double-entry balanced lines likhti hai, debit aur credit barabar, isliye fee, refund aur raaste ka paisa samjhaya ja sakta hai. History append-only hai; cached balance usi se banta hai.
:::

:::qa
Webhooks do baar ya aage-peeche aayein to kya karoge?
---
Raw body par signature check karo, events ko unique PSP event ID se store karo, aur sirf legal state moves lagao, taaki der se aaya `authorized` capture ko na palte. Store karke jawab do, worker mein process karo, event gayab ho to PSP se poochho.
:::

:::qa
Card data aur PCI scope kaise sambhaloge?
---
Raw card number ya CVV kabhi store nahi karta. Card data hosted fields se browser se PSP ko jaata hai; main token aur shayad aakhri chaar digits rakhta hoon. Isse PCI DSS scope chhota hota hai, lekin token aur secrets ki hifazat meri hi hai.
:::

:::qa
Webhooks hain to PSP se reconciliation kyun?
---
Webhooks chook sakte hain ya galat lag sakte hain. Reconciliation ledger aur PSP settlement report ko reference aur amount se milati hai aur gayab ya alag breaks dikhati hai. Sudhaar nayi balanced transactions se hota hai, edits se nahi.
:::

:::qa
Paisa code aur database mein kaise rakha jaaye?
---
Integer minor units mein, jaise ₹499.00 ke liye 49900 paise, currency code ke saath. Floating point kai decimal amounts exact nahi rakhta, isliye yog bigadta hai. Minor unit currency ke hisaab se badalta hai; yen mein aam taur par chhoti unit nahi hoti.
:::

## Problems

Transactions, constraints aur HTTP semantics par official references:

1. [PostgreSQL Transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html)
2. [PostgreSQL Unique Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
3. [PostgreSQL Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
4. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
5. [Redis Distributed Locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
6. [AWS DynamoDB Transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)

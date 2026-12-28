---
title: "Idempotency"
slug: idempotency
section: system-design
description: "Client ki banayi idempotency key, stored response ka replay, TTL window, concurrent duplicate race aur fingerprint check, charge hisaab ke saath."
tags: ["idempotency","retry","key"]
code: java
interview:
  prompt: "A payment POST times out and the client retries. In 90 seconds, explain how you guarantee one charge, including two retries arriving at the same moment."
  junior: "We can check in the database if payment already exists for that order before charging again. If it exists, we return success, otherwise we process the payment normally."
  senior: "The client generates one idempotency key per checkout attempt and reuses it on every retry. I store key, request fingerprint, and full response under a unique constraint, so a concurrent duplicate blocks or replays the stored result instead of charging twice. Same key with a different fingerprint gets rejected, and I keep keys at least 24 hours, matching the client retry window."
---

## Why it matters

Lift ka button picture hai: paanch baar dabao, lift ek baar aati hai, kyunki button ko yaad hai woh dab chuka hai. Payment API ko wahi yaad chahiye. Request timeout ho toh client ko pata nahi server ne charge kiya ya request dekhi hi nahi, isliye woh retry karta hai — aur bina yaad wala server ek tap par do baar charge karta hai.

Idempotency wahi yaad hai. Yeh khatarnaak retry ko safe repeat bana deti hai. Asli job mein yeh payment endpoints, order creation, webhooks aur har us message consumer mein dikhta hai jise wahi message do baar mil sakta hai.

## Definition

**Idempotency** ka matlab hai: wahi request kai baar bhejna, ek baar bhejne jaisa hi effect deta hai. Client har user action ke liye ek unique key banata hai aur har retry par wahi bhejta hai; server key ko pehle result ke saath store karta hai aur repeat par wahi stored result replay karta hai. Chhota example: amounts 100, 100, 40 aur keys `k1, k1, k2` charge 140 karte hain, kyunki doosra `k1` repeat hai; bina key ke wahi calls 240 charge karte hain.

### Key design kaise kaam karta hai

Key client banata hai, har user action par ek baar — har attempt par nahi. Har retry par nayi key matlab teen alag payments, bhesh badal kar. Client ek action ki retries mein wahi key rakhta hai, aur sach mein naye action ke liye nayi key use karta hai, amount wahi ho tab bhi. Key ko account aur endpoint ke saath scope karo, taaki ek user ki key doosre user ka result kabhi replay na kare.

Pehli baar server kaam karta hai aur teen cheezein saath store karta hai: key, request ka fingerprint (method, path aur body ka hash), aur poora response — status code aur body, sirf boolean nahi. Wahi key aur wahi fingerprint dobara aaye toh server stored response lautata hai, business logic dobara nahi chalata. Wahi key lekin alag fingerprint matlab client ne ek key doosri request ke liye reuse ki; use reject karo (422 jaisa error aam choice hai), yeh andaaza mat lagao ki kaunsi request asli thi.

Stored key ka TTL kam se kam utna ho jitni der client retry kar sakta hai. Retry window 24 ghante hai toh retention kam se kam 24 ghante ho; key ek second mein expire karna der wali retry ko doosra charge bana deta hai. Expiry ke baad wahi key nayi maani jaati hai — yeh window document karo taaki clients ko guarantee ki hadd pata ho.

### Kin operations ko iski zaroorat hai

Non-idempotent creates ko sabse zyada: `POST /payments`, `POST /orders`, transfers, refunds — jahan repeat naya paisa ya naya record banata hai. Webhook receivers aur queue consumers ko bhi wahi suraksha chahiye, kyunki senders dobara bhejte hain (yeh delivery-guarantees chapter mein seekhoge). Safe reads (`GET`) design se kuch badalte nahi, unhe key nahi chahiye.

Kuch operations state mein naturally idempotent hote hain: wahi body ke saath `PUT` resource replace karna, aur wahi resource `DELETE` karna, repeat par wahi state mein khatam hote hain. Kinare imaandaari se dekho: doosra `DELETE` 404 de sakta hai jab pehle ne 200 diya tha, aur jo `PUT` handler har call par version badhaye, timestamp update kare ya email bheje, woh sach mein repeat-safe nahi hai. Counter badhane wala `PATCH` bilkul idempotent nahi hai. Natural idempotency aapke handler ki property hai, verb ka jaadu nahi.

### Concurrent duplicate race

Ek hi request ki do copies ek hi pal aa sakti hain, dono key store check karein, dono ko kuch na mile, aur dono charge kar dein. Check-then-act lookup yeh race band nahi karta. Ilaaj hai kaam se pehle key ko atomically claim karna: key row ko unique constraint ke neeche insert karo (yeh indexing chapter mein seekhoge), taaki exactly ek request insert jeete aur doosri ko pata chale ki key li ja chuki hai. Haarne wali phir ya toh ruk kar winner ka stored response replay kare, ya 409 jaisa conflict de kar thodi der mein retry ka ishara kare — dono chalega; do baar charge nahi chalega.

Jahan ho sake key aur business write ek hi database transaction mein store karo, taaki crash charge ko bina key record ke na chhode. Jab asli charge external payment gateway par hota hai, wahi idempotency key gateway ko bhi bhej do, taaki uski yaad woh khaali jagah bhare jo aapki yaad nahi bhar sakti.

### Trade-offs

| Row | Bina key | Key + stored response | Natural (PUT/DELETE/client ki id) |
| --- | --- | --- | --- |
| Repeat safety | Koi nahi; har retry naya kaam | Repeat pehla result replay karta hai | Wahi end state, agar handler ke side effects na hon |
| Keemat | Kuch nahi | Storage, lookup, TTL cleanup | API shape par design ki pabandi |
| Repeat par response | Doosra, alag result | Wahi status aur wahi body | Alag ho sakta hai (DELETE par 200 phir 404) |
| Kab use karein | Jahan repeat se nuksaan nahi | Paisa, orders, webhooks, consumers | Full-replace updates aur deletes |
| Aam galti | Timeout ke baad double charge | Har retry par nayi key; TTL retry window se chhota | Verb ko hi safe maan lena |

Kaunsa chunein? Jahan API shape ijazat de wahan natural idempotency use karo, aur har us create ke liye client ki key aur stored-response replay rakho jo paisa ya aisi state hilata hai jo wapas nahi li ja sakti.

### Failure modes aur unke ilaaj

**Har retry par nayi key.** Client retry loop ke andar UUID banata hai, toh server ko teen alag payments dikhte hain. Ilaaj: key user ke action ke samay ek baar banao, pending action ke saath persist karo, aur action confirm hone tak wahi reuse karo.

**Check-then-act race.** Do duplicates saath lookup paar karke dono execute kar dete hain. Ilaaj: unique constraint ya lock se atomic claim; haarne wala ruke ya conflict le, execute kabhi na kare.

**Key retry window ke andar expire.** Expiry ke baad wali retry nayi process hoti hai. Ilaaj: TTL kam se kam maximum retry window jitna, aur woh window API contract mein likho.

**Fingerprint mismatch.** Wahi key alag amount ke saath aati hai. Ilaaj: request fingerprint store karo aur mismatch reject karo, galat response replay mat karo.

**Charge aur key store ke beech crash.** Paisa hil gaya lekin record nahi hai, toh retry phir charge karegi. Ilaaj: local mein ek hi transaction; charge external ho toh key gateway ko bhi do.

**Temporary failure hamesha replay.** Temporary 500 ko final response store karna har retry ko waisa hi fail karta hai. Ilaaj: final outcomes store karo; in-progress ya retryable failures mark karo taaki baad wali retry wahi key par dobara execute kar sake.

## Example

### Estimation: yaad ki keemat

Roz 2,000,000 keyed requests, har stored key lagbhag 512 bytes (stated assumption, vendor figure nahi). 24 ghante ka TTL ek din ki keys rakhta hai: 2,000,000 × 512 bytes lagbhag 1 GB. Yeh double-charge na karne ki keemat hai. TTL 12 ghante karne se storage aadha, lekin 12 ghante baad retry karne wala client toot jaata hai — window pehle correctness ki choice hai.

Client ek action ki har retry par wahi header bhejta hai:

```http
POST /v1/payments HTTP/1.1
Host: api.example.com
Idempotency-Key: k1
Content-Type: application/json

{"order_id": "ord_901", "amount": 100, "currency": "INR"}
```

Pehla program key store model karta hai: matching repeat par replay, fingerprint mismatch par rejection. Output padhne se pehle final total guess karo.

```java IdempotencyKeyDemo.java run
import java.util.HashMap;
import java.util.Map;

// Same key + same request replays; same key + new request is rejected.
public class IdempotencyKeyDemo {
    public static void main(String[] args) {
        Map<String, Integer> storedAmountByKey = new HashMap<>();
        String[] keys = {"k1", "k1", "k2", "k1"};
        int[] amounts = {100, 100, 40, 999};
        int total = 0;
        for (int i = 0; i < keys.length; i++) {
            Integer stored = storedAmountByKey.get(keys[i]);
            if (stored == null) {
                storedAmountByKey.put(keys[i], amounts[i]);
                total += amounts[i];
                System.out.println(keys[i] + " amount=" + amounts[i]
                    + " charged, total=" + total);
            } else if (stored == amounts[i]) {
                System.out.println(keys[i] + " amount=" + amounts[i]
                    + " replayed stored response, total=" + total);
            } else {
                System.out.println(keys[i] + " amount=" + amounts[i]
                    + " rejected: same key, different request, total=" + total);
            }
        }
        System.out.println("final total=" + total);
    }
}
```

**Expected output** (haath se trace kiya; build is program ko chalata hai)

```output
k1 amount=100 charged, total=100
k1 amount=100 replayed stored response, total=100
k2 amount=40 charged, total=140
k1 amount=999 rejected: same key, different request, total=140
final total=140
```

Doosra program natural idempotency imaandaari se dikhata hai: repeat `PUT` aur `DELETE` wahi state mein rukte hain, jabki repeat `POST` creates records jodte rehte hain.

```java NaturalIdempotencyDemo.java run
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// PUT and DELETE repeats settle; POST creates keep adding.
public class NaturalIdempotencyDemo {
    public static void main(String[] args) {
        Map<String, String> order = new HashMap<>();
        order.put("status", "PAID"); // PUT, first time
        order.put("status", "PAID"); // PUT retry, same body
        System.out.println("after PUT twice, status=" + order.get("status"));
        order.remove("status");      // DELETE, first time
        order.remove("status");      // DELETE retry, already gone
        System.out.println("after DELETE twice, status present="
            + order.containsKey("status"));
        List<String> created = new ArrayList<>();
        created.add("order-1");      // POST create
        created.add("order-1");      // POST retry, no key
        System.out.println("after POST twice, orders created=" + created.size());
    }
}
```

**Expected output** (haath se trace kiya; build is program ko chalata hai)

```output
after PUT twice, status=PAID
after DELETE twice, status present=false
after POST twice, orders created=2
```

## Dry run

Pehla program: 100 ke saath `k1` nayi hai, charge karti hai, total 100. 100 ke saath `k1` dobara stored fingerprint se match karti hai, toh stored response replay hota hai aur total 100 rehta hai. 40 ke saath `k2` naya action hai, charge karta hai, total 140 ho jaata hai. 999 ke saath `k1` key ko alag request ke liye reuse karti hai, isliye reject hoti hai aur total 140 rehta hai. Bina key store ke pehli teen calls hi 100 + 100 + 40 = 240 charge karti.

Doosra program: `PAID` do baar rakhna status `PAID` chhodta hai, do baar hatana use gayab chhodta hai, aur create do baar jodna 2 orders chhodta hai. PUT aur DELETE repeats par wahi state; har POST repeat par naya kaam.

Is repo ke `api/` backend ka asal upsert neeche hai — wahi PUT dobara bhejo toh wahi ek row update hoti hai, duplicate nahi banta.

:::code-ref api/src/main/java/com/iwilllearn/api/service/ProgressService.java#L44-L58 "orElseGet"

## Common mistakes

- Har retry attempt par nayi key banana, user action par ek baar ki jagah.
- Key store check karke charge karna, bina atomic claim ke, taaki concurrent duplicates dono execute kar dein.
- Client ke maximum retry window ke khatam hone se pehle keys expire karna.
- Sirf boolean "seen" flag store karna, taaki retry original status aur body lauta hi na sake.
- Wahi key alag amount ke saath aane par bhi stored response replay karna.
- Endpoint ko idempotent kehna kyunki verb PUT hai, jabki handler har call par email bhejta hai ya version badhata hai.

## Summary

- **Ek action, ek key.** Client key user action par ek baar banata hai aur har retry par wahi reuse karta hai; har attempt par nayi key design ko hara deti hai.
- **Response store karo, flag nahi.** Key, request fingerprint, status aur body saath store hote hain, aur matching repeat wahi response replay karta hai: 100, replay, 40 se 140 banta hai, 240 nahi.
- **Key atomically claim karo.** Unique constraint ya lock tay karta hai ki kaunsi concurrent duplicate execute karegi; doosri rukti hai ya conflict leti hai.
- **TTL retry window ko cover kare.** Retention kam se kam utni der jitni der clients retry kar sakte hain — example mein 24 ghante, 512 bytes ki 2,000,000 keys par lagbhag 1 GB.
- **Natural idempotency ke kinare hain.** PUT aur DELETE repeats wahi state mein rukte hain, lekin response alag ho sakta hai aur side effects vaada todte hain; POST creates ko key chahiye.

Agla, schema-design chapter dekhta hai ki key store jaisi rows kahan rehti hain aur kaunsi key unhe dhoondhti hai.

## Practice

1. Requests keys `a, b, a, c` aur amounts 50, 30, 50, 20 ke saath aati hain, saare fingerprints apne pehle use se match karte hain. Final total kya hai, aur kaunsi call replay karti hai?

:::answer
`a` 50 charge karti hai, `b` 30 charge karti hai (total 80), doosri `a` replay karke 0 jodti hai, `c` 20 charge karti hai. Final total 100. Teesri call replay hai.
:::

2. Ek client 48 ghante tak retry kar sakta hai. Traffic roz 1,000,000 keyed requests hai, har stored key 512 bytes ki. Minimum TTL kya rakhoge, aur lagbhag kitni storage chahiye?

:::answer
TTL kam se kam 48 ghante, poori retry window cover karke. Isse lagbhag 2,000,000 keys rehti hain: 2,000,000 × 512 bytes lagbhag 1 GB hai. Chhota TTL storage bachata hai double-charge window dobara khol kar.
:::

3. Key `k9` pehle amount 200 ke saath aati hai aur succeed hoti hai. Baad mein `k9` amount 250 ke saath aati hai. Server kya kare, aur seedha 250 charge ya 200 wala response replay kyun na kare?

:::answer
Use key-reuse error keh kar reject karo. 250 charge karna ek key ko do actions maanta hai; 200 wala response replay karna chupchaap dikhata hai ki 250 wali request succeed ho gayi. Fingerprint mismatch ka matlab client mein bug hai, aur server ko woh kehna chahiye.
:::

4. Key `k7` wali do ek jaisi requests ek hi millisecond mein do servers par aati hain. Dono `k7` lookup karti hain aur kuch nahi paati. Kaunsa design element do charges rokta hai, aur haarne wali request ko kya milta hai?

:::answer
Atomic claim: `k7` ko unique constraint ke neeche insert karna exactly ek request ke liye succeed hota hai. Haarne wali execute nahi karti; woh ruk kar winner ka stored response replay karti hai, ya 409 jaisa conflict lekar thodi der mein retry karke stored result le leti hai.
:::

## Interview Q&A

:::qa
Timeout idempotency design kyun majboor karta hai?
---
Bolo: "Timeout client ko kuch nahi batata: server ne charge kiya bhi ho sakta hai aur request dekhi bhi na ho. Client ko retry karna padega, isliye server ko retry safe banana padega. Client ki banayi key aur stored response ke saath repeat pehla result replay karta hai, dobara charge nahi karta."
:::

:::qa
Idempotency key kaun banata hai, aur kab?
---
Bolo: "Client, har user action par ek baar, har attempt par nahi. Us action ki har retry wahi key reuse karti hai, aur naya action nayi key leta hai, amount wahi ho tab bhi. Main keys ko account aur endpoint ke hisaab se scope karta hoon taaki woh users ke beech takrayein nahi."
:::

:::qa
Do duplicates ek saath aa jayein toh dono ko execute hone se kaise rokoge?
---
Bolo: "Main kaam se pehle key ko atomically claim karta hoon, unique constraint insert se. Ek request jeet kar execute karti hai; doosri ko key li hui dikhti hai aur woh ya ruk kar stored response replay karti hai ya conflict lautati hai. Seedha check-then-act lookup race khuli chhod deta hai."
:::

:::qa
Keys kitni der rakhte ho, aur kya store karte ho?
---
Bolo: "Kam se kam utni der jitni der client retry kar sakta hai — mere example mein 24 ghante. Main key, request ka fingerprint, aur poora response, status aur body, store karta hoon. Wahi key par fingerprint mismatch reject hota hai, aur expiry ke baad key nayi maani jaati hai, jo contract mein likha hota hai."
:::

:::qa
Kin operations ko key chahiye, aur kaunsi naturally idempotent hain?
---
Bolo: "Paisa ya state hilane wale POST creates — payments, orders, transfers — aur webhook aur queue consumers. Wahi body ke saath PUT aur DELETE repeat par wahi state mein rukte hain, lekin response alag ho sakta hai aur email jaise side effects vaada todte hain, isliye main handler check karta hoon, sirf verb nahi."
:::

## Problems

Is course ke peeche ke official docs:

1. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
2. [Idempotent (MDN glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Idempotent)
3. [PUT method (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods/PUT)
4. [DELETE method (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods/DELETE)
5. [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
6. [Redis SET command](https://redis.io/docs/latest/commands/set/)

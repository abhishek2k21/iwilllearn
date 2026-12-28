---
title: "Pagination"
slug: pagination
section: system-design
description: "Offset drift aur deep-page cost banam keyset cursors: tiebreaker ke saath stable sort keys, opaque cursors, bina COUNT ke has_more, aur offset kab theek hai."
tags: ["pagination","offset","cursor"]
code: java
interview:
  prompt: "An infinite feed repeats items and page 5001 is very slow. In 90 seconds: why does offset cause both problems, and what cursor design replaces it?"
  junior: "Use LIMIT and OFFSET with ORDER BY created_at, plus COUNT(*) for total pages. Add an index and deep pages should be as fast as page one."
  senior: "Offset counts positions, so inserts shift pages into duplicates and gaps, and offset 100,000 at page size 20 touches 100,020 rows to return 20. Use a keyset cursor over a stable unique pair such as (created_at, id) in both ORDER BY and the cursor condition; the same depth then reads 21 rows, using limit plus one for has_more instead of COUNT(*). The trade-off is no jump-to-page, so keep capped offset for small bounded lists, and validate or sign opaque cursors."
---

## Why it matters

Register ko har baar upar se ginkar padhna page 2 par kaam karta hai, page 5,000 par fail hota hai — aur beech mein line insert ho jaaye toh ek line do baar padh lete ho. Pagination ki wahi do problems hain: deep pages dheemi, aur badalta data pages ko drift karata hai.

Sab kuch ek saath return karne wali API database, network aur phone ko overload karti hai. Pages mein baantna size theek karta hai, lekin niyam tay karta hai ki deep pages tez rahengi ya nahi aur duplicates ya gaps dikhenge ya nahi. Interviewer cost aur drift dono chahta hai. Asli job mein yeh feeds, order history, search results aur admin tables par dikhta hai.

## Definition

Pagination ek bade result set ko chhote pages mein baantta hai, isliye har request sirf ek tukda return karti hai — yahan, ek baar mein 20 rows.

Offset pagination gini hui rows skip karta hai: size 20 ke saath page `P` par `OFFSET (P-1) × 20 LIMIT 20` chalta hai. Cursor (keyset) pagination return hui aakhri row ki sort key yaad rakhta hai, aur agli query us key ke sakhti se baad wali rows maangti hai. Cursor wahi yaad rakhi position hai, jo aam taur par client ko opaque token ke roop mein bheji jaati hai.

Chhota example: rows newest pehle sorted hon toh page 1 ids 30 se 11 tak deta hai. Offset page 2 bees rows skip karke agli 20 deta hai. Cursor page 2 iski jagah kehta hai "id 11 ke baad wali rows" aur agli 20 seedha padhta hai.

### Offset banam cursor, ek table

| Row | Offset pagination | Cursor (keyset) pagination |
| --- | --- | --- |
| Kaise kaam karta hai | `(page-1) × size` rows skip karo, phir `size` rows lo | Aakhri row ki sort key yaad rakho; uske sakhti se baad wali rows lo |
| Deep-page cost | Depth ke saath badhti hai: offset 100,000 bees return karne ke liye 100,020 rows chhuta hai | Sthir rehti hai: key tak seek karke 20 rows padhta hai, ya `has_more` ke liye 21 |
| Inserts/deletes ke neeche | Rows shift hoti hain, isliye users ko pages ke beech duplicates dikh sakte hain ya rows miss ho sakti hain | Position value hai, ginti nahi, isliye cursor se pehle ke inserts agla page shift nahi karte |
| Page 500 par jump | Aasaan: offset seedha hisaab karo | Support nahi; jaane hue cursor se page-by-page chalte ho |
| Kul ginti | `total_pages` dikhana natural hai, lekin ginna apni cost hai | Aam taur par chhod di jaati hai; exact totals ki jagah `has_more` dikhao |
| Zarooratein | Stable `ORDER BY`; chalne ke liye unique key sakhti se zaroori nahi | Tiebreaker ke saath unique, sortable, stable key, behtar hai indexed ho |

Kaunsa chunein? Feeds, infinite scroll, aur har us list ke liye cursors use karo jismein users gehra chalte hain. Chhoti, bounded lists ke liye offset rakho jahan numbered page par jump hi product ki zaroorat hai.

### Drift: badlav ke neeche duplicates aur gaps

Offset positions ginta hai, aur positions hilti hain. Maan lo page size 3 hai aur newest pehle sorted rows ids 10, 9, 8, 7, 6, 5 hain. Page 1 deta hai 10, 9, 8. Ab nayi row, id 11, saamne insert hoti hai, isliye list 11, 10, 9, 8, 7, 6, 5 hai. Offset page 2 teen rows (11, 10, 9) skip karke 8, 7, 6 deta hai — id 8 dono pages par aata hai. Delete ulta problem karta hai: page 1 ke baad id 10 delete ho jaaye toh list 9, 8, 7, 6, 5 banti hai, offset page 2 nau, aath, saat skip karke 6, 5 deta hai, isliye id 7 kabhi dikhta hi nahi. Cursor page 2 id 8 ke baad wali rows maangta hai aur dono haal mein 7, 6, 5 deta hai, kyunki cursor value ka naam leta hai, position ka nahi.

Cursor stability ki shartein hain. Sort key unique ho, ya tiebreaker se unique bane: sirf `created_at` tab fail hota hai jab do rows timestamp share karein, kyunki "is timestamp ke baad" tied rows skip kar dega. `ORDER BY` aur cursor condition dono mein `(created_at, id)` use karo, taaki order total ho. Key stable bhi ho: walk ke beech sort-key update ho jaaye toh row cursor ke paar hil sakti hai. Filter sort se match ho, warna seek efficient nahi hoga (yeh indexing chapter mein seekhoge).

### Deep offset, kul ginti aur cursor opacity

Deep offset dheema hai kyunki database har skipped row chal kar girata hai, index hone ke baad bhi. Index sort se bachaata hai, lekin engine 100,000 index entries ginkar chalta hai ki row 100,001 kahan hai; standard B-tree filtered ranges ke subtree counts nahi rakhta. Isliye offset 100,000 bees return karne ke liye 100,020 rows chhuta hai, jabki cursor 20 padhta hai — `has_more` ke liye 21.

Exact totals alag cost hai: bade filtered set par `SELECT COUNT(*)` page query jitna hi scan kar sakta hai, aur ginti pages ke beech badalti bhi rehti hai. Cursor APIs aam taur par use chhod deti hain — `limit + 1` rows laao aur extra row se `has_more` set karo. Approximate total cached counter ya table statistics se aa sakta hai, approximate bolkar.

Cursor token opaque hona chahiye: key ko encode karo, jaise `created_at:id` ka base64, taaki clients use bina parse kiye ya values ghade wapas bhejein, aur backend baad mein format badal sake. Opacity security nahi hai — base64 encoding hai, encryption nahi — isliye forged cursor data leak kar sakta ho toh server ko query authorize karni hi hogi aur woh token sign kar sakta hai.

### Offset kab theek hai

Offset sahi hai jab list chhoti ya bounded ho aur users numbered pages par jump karte hon: kuch sau rows wali admin table ya page links wali report. Maximum page cap se guard karo taaki client page 1,000,000 maangkar bada scan na kara sake. Galti unbounded feed ke liye offset use karna hai.

### Failure modes aur ilaaj

Pages ke beech duplicate ya missing rows offset drift ya non-unique sort key se aati hain. Ilaaj: `(created_at, id)` par cursor pagination, `ORDER BY` aur cursor condition mein wahi pair.

Dheemi deep pages bade offsets se aati hain. Ilaaj: deep walks ke liye cursors, offset endpoints ke liye page cap, aur sort aur filter se match karta index.

Mehngi totals har request par `COUNT(*)` se aati hain. Ilaaj: `has_more` ke liye `limit + 1`; approximate counts sirf zaroorat par.

Forged cursors token edit karne se aate hain. Ilaaj: server par validate karo, sign karo jab tampering important ho.

## Example

### Estimation: chhui hui rows

Page size 20 ke saath page 1 ka offset 0 hai aur woh 20 rows chhuta hai. Page 5001 ka offset `(5001-1) × 20 = 100,000` hai, isliye offset 100,000 skipped + 20 returned = 100,020 rows chhuta hai, jismein 99.98% gir jaati hain. Usi depth par cursor request aakhri key tak seek karke 21 rows padhti hai — 20 return karne ke liye aur 1 `has_more` set karne ke liye — depth chahe jo ho. Yeh bataye page size ke neeche rows-touched counts hain, naapa hua latency benchmark nahi; asli samay row width, caching aur hardware par depend karta hai.

### Code mein drift

Yeh program drift example ko model karta hai: page size 3, ids newest pehle sorted, pages ke beech ek insert. Yeh offset page 2 aur cursor page 2 saath-saath print karta hai. Pehle guess karo: offset ke neeche kaun sa id do baar aata hai?

```java OffsetDriftDemo.java run
import java.util.ArrayList;
import java.util.List;

// Offset counts positions; a cursor names a value.
public class OffsetDriftDemo {
    static List<Integer> offsetPage(List<Integer> rows, int page, int size) {
        int from = (page - 1) * size;
        return rows.subList(from, Math.min(from + size, rows.size()));
    }

    static List<Integer> cursorPage(List<Integer> rows, int afterId, int size) {
        List<Integer> out = new ArrayList<>();
        for (int id : rows) {
            if (id < afterId && out.size() < size) {
                out.add(id);
            }
        }
        return out;
    }

    public static void main(String[] args) {
        List<Integer> rows = new ArrayList<>(List.of(10, 9, 8, 7, 6, 5));
        System.out.println("offset page 1: " + offsetPage(rows, 1, 3));
        System.out.println("cursor page 1: " + cursorPage(rows, 11, 3));

        rows.add(0, 11); // a new row arrives at the front
        System.out.println("after insert: " + rows);
        System.out.println("offset page 2: " + offsetPage(rows, 2, 3));
        System.out.println("cursor page 2 (after id 8): " + cursorPage(rows, 8, 3));

        rows.remove(Integer.valueOf(11));
        rows.remove(Integer.valueOf(10)); // now a delete instead
        System.out.println("after delete: " + rows);
        System.out.println("offset page 2: " + offsetPage(rows, 2, 3));
        System.out.println("cursor page 2 (after id 8): " + cursorPage(rows, 8, 3));
    }
}
```

**Expected output**

```output
offset page 1: [10, 9, 8]
cursor page 1: [10, 9, 8]
after insert: [11, 10, 9, 8, 7, 6, 5]
offset page 2: [8, 7, 6]
cursor page 2 (after id 8): [7, 6, 5]
after delete: [9, 8, 7, 6, 5]
offset page 2: [6, 5]
cursor page 2 (after id 8): [7, 6, 5]
```

Doosra program cursor token aur tiebreaker dikhata hai: do rows ek timestamp share karti hain, aur sirf `(created_at, id)` pair unhe order karta hai. Yeh ginne ki jagah `has_more` ke liye `limit + 1` rows bhi laata hai. Output padhne se pehle decoded cursor guess karo.

```java CursorDemo.java run
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;

// Opaque cursor over (created_at, id), limit+1 for has_more.
public class CursorDemo {
    record Row(long createdAt, int id) {}

    public static void main(String[] args) {
        // Sorted by created_at DESC, id DESC. Note the tied timestamp.
        List<Row> rows = List.of(
                new Row(100, 9), new Row(100, 8), new Row(99, 7),
                new Row(98, 6), new Row(97, 5));
        int limit = 2;

        List<Row> fetched = rows.subList(0, limit + 1); // one extra row
        boolean hasMore = fetched.size() > limit;
        List<Row> page = fetched.subList(0, limit);
        System.out.println("page ids: " + page.stream().map(Row::id).toList());
        System.out.println("has_more: " + hasMore);

        Row last = page.get(page.size() - 1);
        String raw = last.createdAt() + ":" + last.id();
        String cursor = Base64.getEncoder()
                .encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        System.out.println("next_cursor: " + cursor);
        String decoded = new String(Base64.getDecoder().decode(cursor),
                StandardCharsets.UTF_8);
        System.out.println("decoded (server side): " + decoded);

        // Next page: rows strictly after (100, 8) in DESC order.
        for (Row r : rows) {
            boolean after = r.createdAt() < 100
                    || (r.createdAt() == 100 && r.id() < 8);
            if (after) {
                System.out.println("next page candidate id: " + r.id());
            }
        }
    }
}
```

**Expected output**

```output
page ids: [9, 8]
has_more: true
next_cursor: MTAwOjg=
decoded (server side): 100:8
next page candidate id: 7
next page candidate id: 6
next page candidate id: 5
```

## Dry run

Pehle program mein dono tarike page 1 ke liye [10, 9, 8] dete hain. Id 11 saamne insert hone ke baad list [11, 10, 9, 8, 7, 6, 5] hai; offset page 2 teen rows skip karke [8, 7, 6] deta hai, isliye id 8 do baar dikhta hai, jabki cursor 8 se chhote ids maangkar bina duplicate [7, 6, 5] deta hai. Delete wale case mein list [9, 8, 7, 6, 5] hai; offset page 2 [6, 5] deta hai aur id 7 poori tarah skip ho jaata hai, jabki cursor abhi [7, 6, 5] deta hai. Cursor sthir hai kyunki woh value 8 ka naam leta hai, "chauthi row" wali position ka nahi.

Doosre program mein page size 2 hai lekin teen rows laayi jaati hain, isliye bina kisi count query ke `has_more` true hai, aur ids 9 aur 8 return hote hain. Return hui aakhri row `(100, 8)` hai, jo opaque cursor `MTAwOjg=` ke roop mein encode hoti hai, jise server wapas `100:8` decode karta hai. Us pair ke sakhti se baad wali rows ids 7, 6 aur 5 hain; dhyaan do id 9 timestamp 100 share karta hai lekin uska id bada hai, isliye tiebreaker use sahi taur par pichhle page par rakhta hai, repeat ya skip nahi karta.

## Common mistakes

- Bina tiebreaker sirf `created_at` se sort karna: tied timestamps page boundaries ko rows skip ya repeat karate hain.
- Sirf 20 return hui rows report karna aur deep offset dwara database ko chalayi gayi 100,000 skipped rows ignore karna.
- Sirf `total_pages` dikhane ke liye har page request par `COUNT(*)` chalana, jabki `limit + 1` `has_more` ka jawab deta hai.
- Base64 cursor ko secure samajhna: woh encoding hai, encryption nahi, aur clients use decode ya forge kar sakte hain.
- Wahan cursor pagination dena jahan product ko sach mein jump-to-page links chahiye, ya wahan offset jahan users unbounded feed scroll karte hain.
- Sort key ko walk ke beech update hone dena, isliye row cursor ke paar hilkar do baar dikhti hai ya bilkul nahi.

## Summary

- **Offset positions ginta hai.** Deep pages har skipped row chalti hain — offset 100,000 bees return karne ke liye 100,020 rows chhuta hai — aur inserts ya deletes pages ko duplicates aur gaps mein shift karte hain.
- **Cursor value ka naam leta hai.** Aakhri key ke sakhti se baad wali rows seedha padhi jaati hain, isliye cost har depth par sthir rehti hai aur cursor se pehle ke badlav agla page shift nahi karte.
- **Key total honi chahiye.** `ORDER BY` aur cursor condition dono mein `(created_at, id)` jaisa unique, stable, sortable pair use karo; akela timestamp kaafi nahi hai.
- **Exact totals default mein chhodo.** `has_more` ke liye `limit + 1` rows laao; exact ginna tabhi karo jab UI ko chahiye aur set kaafi chhota ho.
- **Offset ki jagah abhi hai.** Numbered pages wali chhoti bounded lists offset ke liye sahi hain, maximum page ya offset cap se guarded.

Agla chapter realtime-transports hai, jo pages kheenchne se aage badhkar updates ko hote hi push karne par jaata hai.

## Practice

1. Page size 25 hai aur user offset pagination se page 4001 kholta hai. Database kitni rows chhuta hai, aur `has_more` ke saath cursor kitni padhega?

:::answer
Offset `(4001-1) × 25 = 100,000` hai, isliye database 100,000 skipped + 25 returned = 100,025 rows chhuta hai. Cursor 26 rows padhta hai: 25 return karne ke liye aur 1 extra `has_more` ke liye.
:::

2. Newest pehle sorted rows ids 20, 19, 18, 17, 16 hain, page size 2 hai. Page 1 dikhaya gaya, phir id 21 saamne insert hua. Offset page 2 kya deta hai, aur id 19 ke baad wala cursor kya deta hai?

:::answer
Insert ke baad list 21, 20, 19, 18, 17, 16 hai. Offset page 2 do rows skip karke [19, 18] deta hai, id 19 repeat karke. Id 19 ke baad wala cursor [18, 17] deta hai, bina repeat ke.
:::

3. Do orders `created_at = 500` share karte hain, ids 41 aur 40 ke saath, descending sorted. Cursor ko sirf timestamp ki jagah dono values kyun rakhni chahiye?

:::answer
Sirf `created_at < 500` wala cursor us tied row ko skip kar dega jo abhi dikhayi nahi gayi. `(500, 41)` rakhne se agli query us exact pair ke baad wali rows maang sakti hai, isliye id 40 kho jaane ki jagah agla return hota hai.
:::

4. Ek admin screen numbered page links ke saath 300 users list karti hai, aur koi page 15 se aage nahi jaata. Offset ya cursor, aur kaun sa guard jodoge?

:::answer
Offset, kyunki list bounded hai aur jump-to-page hi zaroorat hai. Maximum page ya offset cap jodo taaki client extreme page maangkar bada scan na kara sake.
:::

## Interview Q&A

:::qa
Deep offset pagination dheemi kyun hoti hai?
---
Bolo: "Database ko page ikattha karne se pehle har skipped row chal kar girani padti hai, sort column par index hone ke baad bhi. Size 20 ke saath offset 100,000 bees return karne ke liye 100,020 rows chhuta hai. Cursor seedha aakhri key tak seek karke sirf page padhta hai."
:::

:::qa
Offset pagination rows duplicate ya skip kaise karti hai?
---
Bolo: "Offset positions ginta hai, aur pages ke beech rows insert ya delete hone par positions hilti hain. Saamne insert sab kuch neeche shift kar deta hai, isliye page 1 ki aakhri row page 2 par repeat hoti hai. Cursor dekhi gayi aakhri value ka naam leta hai, isliye usse pehle ke badlav agla page shift nahi karte."
:::

:::qa
Cursor key kaisi honi chahiye?
---
Bolo: "Woh unique, sortable aur stable honi chahiye, `(created_at, id)` jaise tiebreaker ke saath jo `ORDER BY` aur cursor condition dono mein use ho. Akela timestamp rows tie hone par tootta hai. Clients ko bheja token opaque hai, lekin base64 encoding hai, security nahi."
:::

:::qa
Total pages ke liye COUNT(*) kaise bachaate ho?
---
Bolo: "Main limit plus one rows laakar extra row ke hone se has_more set karta hoon, har request par poora filtered set ginne ki jagah. UI ko total chahiye toh approximate ya cached count use karke bolta hoon ki woh approximate hai. Badalte set par exact totals waise bhi turant purane ho jaate hain."
:::

:::qa
Offset abhi sahi chunav kab hai?
---
Bolo: "Chhoti, bounded lists ke liye jahan users numbered pages par jump karte hain, jaise admin table, offset zyada simple aur kaafi sahi hai. Main maximum page cap karta hoon taaki koi bada scan na kara sake. Unbounded feeds aur deep scrolling ke liye main cursors use karta hoon."
:::

## Problems

Is chapter ke peeche ke official references:

1. [PostgreSQL LIMIT and OFFSET](https://www.postgresql.org/docs/current/queries-limit.html)
2. [PostgreSQL multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html)
3. [PostgreSQL row constructor comparisons](https://www.postgresql.org/docs/current/functions-comparisons.html#ROW-WISE-COMPARISON)
4. [DynamoDB query pagination](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Query.Pagination.html)
5. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
6. [HTTP Link header (RFC 8288)](https://www.rfc-editor.org/rfc/rfc8288.html)

---
title: "Pagination"
slug: pagination
section: system-design
description: "Offset drift and deep-page cost versus keyset cursors: stable sort keys with a tiebreaker, opaque cursors, has_more without COUNT, and when offset is fine."
tags: ["pagination","offset","cursor"]
code: java
interview:
  prompt: "An infinite feed repeats items and page 5001 is very slow. In 90 seconds: why does offset cause both problems, and what cursor design replaces it?"
  junior: "Use LIMIT and OFFSET with ORDER BY created_at, plus COUNT(*) for total pages. Add an index and deep pages should be as fast as page one."
  senior: "Offset counts positions, so inserts shift pages into duplicates and gaps, and offset 100,000 at page size 20 touches 100,020 rows to return 20. Use a keyset cursor over a stable unique pair such as (created_at, id) in both ORDER BY and the cursor condition; the same depth then reads 21 rows, using limit plus one for has_more instead of COUNT(*). The trade-off is no jump-to-page, so keep capped offset for small bounded lists, and validate or sign opaque cursors."
---

## Why it matters

Reading a long register by counting from the top every time works for page 2 and fails for page 5,000 — and if someone inserts a line while you count, you read one line twice. Pagination has the same two problems: deep pages get slow, and changing data makes pages drift.

An API that returns everything at once overloads the database, the network, and the phone. Splitting results into pages fixes the size, but the splitting rule decides whether deep pages stay fast and whether users see duplicates or gaps. The interviewer wants both the cost math and the drift story. Where you'll see this in a real job: feeds, order history, search results, and admin tables.

## Definition

Pagination splits a large result set into small pages, so each request returns only one slice — here, 20 rows at a time.

Offset pagination skips a counted number of rows: page `P` with size 20 runs `OFFSET (P-1) × 20 LIMIT 20`. Cursor (keyset) pagination remembers the sort key of the last row returned, and the next query asks for rows strictly after that key. The cursor is that remembered position, usually sent to the client as an opaque token.

Tiny example: with rows sorted newest first, page 1 returns ids 30 down to 11. Offset page 2 skips 20 rows and returns the next 20. A cursor page 2 instead says "rows after id 11" and reads the next 20 directly.

### Offset versus cursor, one table

| Row | Offset pagination | Cursor (keyset) pagination |
| --- | --- | --- |
| How it works | Skip `(page-1) × size` rows, then take `size` rows | Remember the last row's sort key; take rows strictly after it |
| Deep-page cost | Grows with depth: offset 100,000 touches 100,020 rows to return 20 | Stays flat: seeks to the key and reads 20 rows, or 21 to detect `has_more` |
| Under inserts/deletes | Rows shift, so users can see duplicates or miss rows between pages | Position is a value, not a count, so inserts before the cursor do not shift the next page |
| Jump to page 500 | Easy: compute the offset directly | Not supported; you walk page by page from a known cursor |
| Total count | Natural to show `total_pages`, but counting is its own cost | Usually dropped; show `has_more` instead of exact totals |
| Requirements | A stable `ORDER BY`; no unique key strictly needed to run | A unique, sortable, stable key with a tiebreaker, ideally indexed |

Which one should you pick? Use cursors for feeds, infinite scroll, and any list users walk deeply. Keep offset for small, bounded lists where jumping to a numbered page is the product requirement.

### Drift: duplicates and gaps under change

Offset counts positions, and positions move. Suppose page size is 3 and rows sorted newest first are ids 10, 9, 8, 7, 6, 5. Page 1 returns 10, 9, 8. Now a new row, id 11, is inserted at the front, so the list is 11, 10, 9, 8, 7, 6, 5. Offset page 2 skips 3 rows (11, 10, 9) and returns 8, 7, 6 — id 8 appears on both pages. A delete causes the mirror problem: if id 10 is deleted after page 1, the list becomes 9, 8, 7, 6, 5, offset page 2 skips 9, 8, 7 and returns 6, 5, so id 7 is never shown. A cursor page 2 asks for rows after id 8 and returns 7, 6, 5 in both cases, because the cursor names a value, not a position.

Cursor stability has conditions. The sort key must be unique, or made unique with a tiebreaker: `created_at` alone fails when two rows share a timestamp, because "after this timestamp" skips tied rows. Use `(created_at, id)` in both `ORDER BY` and the cursor condition, so the order is total. The key should also be stable: updating a row's sort key mid-walk can move it across the cursor. The query filter must match the sort for an efficient seek (you will learn this in the indexing chapter).

### Deep offset, total count, and cursor opacity

Deep offset is slow because the database must walk and discard every skipped row, even with an index on the sort column. An index avoids sorting the whole table, but the engine still counts through 100,000 index entries to find where row 100,001 starts; a standard B-tree does not store subtree row counts for arbitrary filtered ranges. So offset 100,000 with size 20 touches 100,020 rows to return 20, while a cursor seek reads 20 rows — or 21 when fetching one extra row to compute `has_more`.

Exact totals are a separate cost: `SELECT COUNT(*)` over a large filtered set can scan as much as the page query, and the count changes between pages anyway. Cursor APIs usually skip it — fetch `limit + 1` rows and set `has_more` from the extra row. An approximate total can come from a cached counter or table statistics, labelled approximate.

The cursor token should be opaque: encode the key, for example base64 of `created_at:id`, so clients pass it back without parsing or inventing values, and the backend can change the format later. Opacity is not security — base64 is encoding, not encryption — so if a forged cursor could leak data, the server must still authorize the query and can sign the token.

### When offset is fine

Offset is the right tool when the list is small or bounded, users genuinely jump to numbered pages, and nobody goes deep: an admin table with a few hundred rows, a settings list, a report with page links. Guard it with a maximum offset or page cap so a client cannot request page 1,000,000 and force a huge scan. The mistake is not using offset; it is using offset for an unbounded, ever-growing feed.

### Failure modes and mitigations

Duplicate or missing rows between pages come from offset drift or a non-unique sort key. Mitigation: cursor pagination over `(created_at, id)`, with the same pair in `ORDER BY` and the cursor condition.

Slow deep pages come from large offsets. Mitigation: cursors for deep walks, a page cap for offset endpoints, and an index matching the sort and filter.

Expensive totals come from `COUNT(*)` on every page request. Mitigation: `limit + 1` for `has_more`, and approximate or cached counts only where the UI truly needs a number.

Broken or forged cursors come from clients editing the token. Mitigation: validate on the server, version the format, and sign it when tampering matters.

## Example

### Estimation: rows touched

With page size 20, page 1 has offset 0 and touches 20 rows. Page 5001 has offset `(5001-1) × 20 = 100,000`, so offset touches 100,000 skipped + 20 returned = 100,020 rows, of which 99.98% are discarded. A cursor request at the same depth seeks to the last key and reads 21 rows — 20 to return plus 1 to set `has_more` — regardless of depth. These are rows-touched counts under the stated page size, not a measured latency benchmark; actual time depends on row width, caching, and hardware.

### Drift in code

This program models the drift example: page size 3, ids sorted newest first, one insert between pages. It prints offset page 2 and cursor page 2 side by side. Guess first: which id appears twice under offset?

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


The second program shows the cursor token and the tiebreaker: two rows share one timestamp, and only the `(created_at, id)` pair orders them. It also fetches `limit + 1` rows for `has_more` instead of counting. Guess the decoded cursor before reading the output.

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

In the first program, both methods return [10, 9, 8] for page 1. After id 11 is inserted at the front, the list is [11, 10, 9, 8, 7, 6, 5]; offset page 2 skips three rows and returns [8, 7, 6], so id 8 is shown twice, while the cursor asks for ids below 8 and returns [7, 6, 5] with no duplicate. In the delete case the list is [9, 8, 7, 6, 5]; offset page 2 returns [6, 5] and id 7 is skipped entirely, while the cursor still returns [7, 6, 5]. The cursor is stable because it names the value 8, not the position "fourth row."

In the second program, the page size is 2 but three rows are fetched, so `has_more` is true without any count query, and ids 9 and 8 are returned. The last returned row is `(100, 8)`, encoded as the opaque cursor `MTAwOjg=`, which the server decodes back to `100:8`. Rows strictly after that pair are ids 7, 6, and 5; note id 9 shares timestamp 100 but has a larger id, so the tiebreaker correctly keeps it on the previous page instead of repeating or skipping it.

## Common mistakes

- Sorting by `created_at` alone with no tiebreaker: tied timestamps make page boundaries skip or repeat rows.
- Reporting only the 20 returned rows and ignoring the 100,000 skipped rows a deep offset forces the database to walk.
- Running `COUNT(*)` on every page request just to render `total_pages`, when `limit + 1` answers `has_more`.
- Treating a base64 cursor as secure: it is encoding, not encryption, and clients can decode or forge it.
- Offering cursor pagination where the product truly needs jump-to-page links, or offset where users scroll an unbounded feed.
- Letting the sort key be updated mid-walk, so a row moves across the cursor and appears twice or not at all.

## Summary

- **Offset counts positions.** Deep pages walk every skipped row — offset 100,000 touches 100,020 rows to return 20 — and inserts or deletes shift pages into duplicates and gaps.
- **Cursor names a value.** Rows strictly after the last key are read directly, so cost stays flat at any depth and changes before the cursor do not shift the next page.
- **The key must be total.** Use a unique, stable, sortable pair such as `(created_at, id)` in both `ORDER BY` and the cursor condition; a timestamp alone is not enough.
- **Skip exact totals by default.** Fetch `limit + 1` rows for `has_more`; count exactly only when the UI needs it and the set is small enough.
- **Offset still has a place.** Small bounded lists with numbered pages suit offset, guarded by a maximum page or offset cap.

Next, the realtime-transports chapter moves from pulling pages to pushing updates as they happen.

## Practice

1. Page size is 25 and a user opens page 4001 with offset pagination. How many rows does the database touch, and how many would a cursor read with `has_more`?

:::answer
Offset is `(4001-1) × 25 = 100,000`, so the database touches 100,000 skipped + 25 returned = 100,025 rows. A cursor reads 26 rows: 25 to return plus 1 extra for `has_more`.
:::

2. Rows sorted newest first are ids 20, 19, 18, 17, 16 with page size 2. Page 1 is shown, then id 21 is inserted at the front. What does offset page 2 return, and what does a cursor after id 19 return?

:::answer
After the insert the list is 21, 20, 19, 18, 17, 16. Offset page 2 skips 2 rows and returns [19, 18], repeating id 19. A cursor after id 19 returns [18, 17], with no repeat.
:::

3. Two orders share `created_at = 500`, with ids 41 and 40, sorted descending. Why must the cursor carry both values instead of only the timestamp?

:::answer
A cursor of only `created_at < 500` would skip whichever tied row was not yet shown. Carrying `(500, 41)` lets the next query ask for rows after that exact pair, so id 40 is returned next instead of being lost.
:::

4. An admin screen lists 300 users with numbered page links, and nobody goes past page 15. Offset or cursor, and what guard do you add?

:::answer
Offset, because the list is bounded and jump-to-page is the requirement. Add a maximum page or offset cap so a client cannot force a huge scan by requesting an extreme page.
:::

## Interview Q&A

:::qa
Why does deep offset pagination get slower?
---
Say: "The database must walk and discard every skipped row before collecting the page, even with an index on the sort column. Offset 100,000 with size 20 touches 100,020 rows to return 20. A cursor seeks straight to the last key and reads only the page."
:::

:::qa
How does offset pagination duplicate or skip rows?
---
Say: "Offset counts positions, and positions move when rows are inserted or deleted between pages. An insert at the front shifts everything down, so the last row of page 1 repeats on page 2. A cursor names the last value seen, so changes before it do not shift the next page."
:::

:::qa
What must a cursor key look like?
---
Say: "It must be unique, sortable, and stable, with a tiebreaker such as (created_at, id) used in both ORDER BY and the cursor condition. A timestamp alone breaks when rows tie. The token sent to clients is opaque, but base64 is encoding, not security."
:::

:::qa
How do you avoid COUNT(*) for total pages?
---
Say: "I fetch limit plus one rows and set has_more from whether the extra row exists, instead of counting the whole filtered set on every request. If the UI needs a total, I use an approximate or cached count and say it is approximate. Exact totals on a changing set are stale immediately anyway."
:::

:::qa
When is offset still the right choice?
---
Say: "For small, bounded lists where users jump to numbered pages, like an admin table, offset is simpler and correct enough. I cap the maximum page so nobody can force a huge scan. For unbounded feeds and deep scrolling, I use cursors."
:::

## Problems

Official references behind this chapter:

1. [PostgreSQL LIMIT and OFFSET](https://www.postgresql.org/docs/current/queries-limit.html)
2. [PostgreSQL multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html)
3. [PostgreSQL row constructor comparisons](https://www.postgresql.org/docs/current/functions-comparisons.html#ROW-WISE-COMPARISON)
4. [DynamoDB query pagination](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Query.Pagination.html)
5. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
6. [HTTP Link header (RFC 8288)](https://www.rfc-editor.org/rfc/rfc8288.html)

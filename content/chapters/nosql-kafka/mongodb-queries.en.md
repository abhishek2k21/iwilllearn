---
title: "Filter and projection"
slug: mongodb-queries
section: nosql-kafka
description: "A filter chooses the documents. A projection chooses the fields. An index makes that filter direct."
tags: ["mongodb", "filter", "projection", "index"]
code: none
template: concept
interview:
  prompt: "A city search on 2 million restaurant documents is slow and returns fields the screen never shows. In 90 seconds: filter, projection, index, and how do you prove the fix?"
  junior: "I will fetch all documents and filter in Java code, then remove extra fields before sending response. Adding more RAM will make the query faster."
  senior: "Filter chooses documents, projection chooses fields, so city Pune with name and price only, _id excluded, cuts both work and network bytes. Without an index the plan is COLLSCAN over 2 million documents; createIndex on city makes find walk straight to Pune documents, at the cost of write overhead and index memory. I prove it with explain, checking IXSCAN and documents examined near documents returned. User input stays a value in the filter object, never string-joined into query text, and totals use an aggregate pipeline with match before group so the index still applies."
---

## Why it matters

Suppose a collection holds a hundred orders, and the screen needs only the `Pune` orders—and from those, only the `name` and `price`. Loading whole documents leaks unnecessary fields like the chef's name and spice level to the client, while a wrong filter computes the wrong total and an unindexed filter scans every document. Interviewers ask about filters, projections, and `explain`, and in production every list screen relies on this `find` pattern.

## Definition

Start with an analogy: in a library you first pick the shelf, then find the book from the list on that shelf, then open only the pages you need. The filter is the shelf, the index is the list outside it, and the projection is the pages you actually read. Three different jobs; none does another's work.

A *filter* is the query object that selects which documents to return, while a *projection* specifies which fields of those documents to include or exclude. For instance, `{ city: "Pune" }` is a filter and `{ name: 1, price: 1, _id: 0 }` is a projection. An *index* is an ordered structure on a field so the filter does not have to scan the entire collection.

For example, querying Pune orders returns only `name` and `price`, omitting `chef` as well as `_id` because the projection sets `_id` to `0`.

## How it works

### The filter runs first

The first argument to `find` is the filter: `{ city: "Pune" }` matches only documents whose `city` equals `"Pune"`, keeping Kabir's Delhi order out and returning Asha's orders. Always pass the filter as a structured object rather than concatenating user strings into query text, so the driver treats `"Pune"` strictly as a value rather than executable syntax.

The second argument to `find` is the projection, where `1` keeps a field and `0` drops it. Because `_id` is returned by default, you explicitly set `_id: 0` when the client does not need it—leaving `name` and `price` while keeping `chef` and `spice` off the wire.

### Index and explain

Calling `createIndex({ city: 1 })` builds an ascending index on `city`. Without an index, `find` performs a collection scan (`COLLSCAN`), reading every document in the collection. With an index, the query plan (`IXSCAN`) jumps straight to matching documents, and `explain("executionStats")` confirms via `totalDocsExamined` that MongoDB read only the Pune documents rather than the whole collection.

Remember that `explain` shows the execution plan for that specific query rather than live production traffic, and knowing `IXSCAN` versus `COLLSCAN` is usually what interviewers look for.

### Aggregate when you need a total

`aggregate` runs a multi-stage pipeline: `$match` filters documents first, and `$group` computes totals—summing `price` for Pune returns `110` when the inserted rows are `40` and `70`, with `_id: "$city"` as the grouping key. While `find` with a projection trims fields for a list screen, `aggregate` computes totals.

| | Filter | Projection | Index |
| --- | --- | --- | --- |
| What it is | Which documents | Which fields | An ordered list for the filter |
| Syntax | `{ city: "Pune" }` | `{ name: 1, price: 1, _id: 0 }` | `createIndex({ city: 1 })` |
| When to use | Cutting the list | The client wants fewer fields | That filter runs every day |
| Speed or memory | Fewer documents | Fewer bytes | Less reading |
| Common pitfall | Joining a string | Leaving `_id` on | A COLLSCAN with no index |

Which one should you pick? Narrow documents with a filter, trim fields with a projection, and index the filters you run every day.

A daily list screen combines all three: first filter by `city` to exclude Delhi, then project out internal fields like `chef`, and finally add an index so querying a hundred documents touches only the matching Pune rows. Run `explain("executionStats")` before each release—if you spot `COLLSCAN`, the index is missing or the filter does not use it. In an `aggregate` pipeline, placing `$match` first lets it use the same index, whereas putting `$group` ahead of it prevents index usage, so always filter early before grouping. Also lock your projection in automated tests by asserting the exact list of expected response keys (not just HTTP status codes) so no extra debug, internal, or sensitive field ever leaks to the client later when someone adds a new property to the collection or updates a document schema during a future release in production. When you also sort Pune orders by price, a compound index like `{ city: 1, price: 1 }` lets MongoDB filter and return sorted results without an extra in-memory sort stage, keeping latency predictable as the collection grows.

### Failure modes and mitigations

The first failure is a compound index in the wrong order. Remember the ESR rule: *Equality* fields first, then the *Sort* field, then the *Range* field. For `city = "Pune"`, sorting by `price`, and `createdAt > yesterday`, the index is `{ city: 1, price: 1, createdAt: 1 }`. Put the range before the sort and the sort no longer comes from the index, so MongoDB sorts separately.

The second failure is indexing every field. Each index makes every write costlier, because an insert updates all indexes, and indexes eat RAM. Index only the daily questions, and prove it with `explain`: `totalDocsExamined` should sit close to the result count. In the example above, 2 of 3 documents match Pune, so with an index examined is near 2 and without one it is 3 — in a real collection that same gap is 2 versus 100,000.

The third failure is deep pagination with `skip`: for page 5,000, MongoDB counts and discards everything before it. The mitigation is range pagination — continue from the last value of the previous page, such as `price > lastPrice`. Aggregation follows the same thinking: `$match` first so the index applies, then `$group`, `$sort`, `$limit`, and finally `$project` for only the needed fields. Put `$match` in the middle and the pipeline lifts all the data first.

## Example

Guess first: does the chef reach the client?

```javascript
db.orders.insertMany([
  { name: "idli", price: 40, city: "Pune", chef: "Asha" },
  { name: "dosa", price: 70, city: "Pune", chef: "Asha" },
  { name: "meals", price: 120, city: "Delhi", chef: "Kabir" }
])
db.orders.find(
  { city: "Pune" },
  { name: 1, price: 1, _id: 0 }
)
```

Sample:

```output
[
  { name: "idli", price: 40 },
  { name: "dosa", price: 70 }
]
```

The index and the plan.

```javascript
db.orders.createIndex({ city: 1 })
db.orders.find({ city: "Pune" }).explain("executionStats")
```

The total comes from a separate pipeline.

```javascript
db.orders.aggregate([
  { $match: { city: "Pune" } },
  { $group: { _id: "$city", total: { $sum: "$price" } } }
])
```

```output
[ { _id: "Pune", total: 110 } ]
```

Find returns only Pune. Delhi's meals stay out. The projection drops the chef. Aggregate shows the sum of 40 and 70, which is 110, because those are the two inserted Pune rows.

Try it yourself. Drop `{ city: "Pune" }` and keep the same projection. What does the client get?

:::answer
All three documents, with only name and price. Delhi's meals come back too, because the filter is gone. The projection still drops the chef. Filter and projection do different jobs.
:::

## Common mistakes

- Joining the user's string into the query text.
- Trusting the projection alone after you remove the filter.
- Leaving `_id` in the projection when the client does not want the id.
- Skipping the index on a daily `city` filter, then being surprised by COLLSCAN.
- Writing aggregate for a list screen when find is enough.

## Summary

- **Filter.** `{ city: "Pune" }` returns only the Pune documents.
- **Projection.** `name` and `price` stay. `chef` and `_id` do not travel.
- **Index.** `createIndex({ city: 1 })` makes that filter direct.
- **Explain.** `IXSCAN` is the index. `COLLSCAN` is the whole collection.
- **Aggregate.** `$match` then `$group` returns the sum of the prices.

The next chapter is Redis types, where string, list, hash, set, and sorted set answer different questions.

## Practice

1. Nagpur orders are needed in rising `price` order, only those after yesterday. What index does the ESR rule give?

:::answer
Equality first `city`, then Sort `price`, then Range `createdAt`: `{ city: 1, price: 1, createdAt: 1 }`. The filter uses `city` and `createdAt`, and the sort comes from index order with no separate sort step.
:::

2. A list screen is very slow at page 2,000 because it uses `skip`. What is the fix?

:::answer
Use range pagination: remember the last sort value of the previous page and continue with a condition like `price > lastPrice`, backed by an index. `skip` counts and discards from the start every time, so deeper pages do more work.
:::

## Interview Q&A

:::qa
What is the difference between a filter and a projection?
---
A filter chooses the documents. { city: "Pune" } leaves Delhi out. A projection chooses the fields. { name: 1, price: 1, _id: 0 } drops the chef. They run together. Removing one does not make the other do its job.
:::

:::qa
Why do you not join the user's string into the query?
---
The filter is an object. The driver sends the value separately. If you join the string, the user's value can become a command. In { city: city } the city stays a value. That object style keeps injection out of the query text.
:::

:::qa
What does createIndex do?
---
It builds an ordered list on a field. createIndex({ city: 1 }) keeps city ascending. find walks that list straight to the Pune documents. Without the index the plan is COLLSCAN and reads every document.
:::

:::qa
When are find and aggregate different?
---
Find returns documents, after the projection. Aggregate is a pipeline that does math. $match is the filter. $group uses $sum to build a total. A list screen uses find. A total uses aggregate.
:::

**Say it like this:** "The filter picks documents, the projection picks fields, and the index makes that filter direct — for compound indexes I follow ESR: equality first, then sort, then range, and I verify with `totalDocsExamined` in `explain`."

---
title: "API design"
slug: api-design
section: system-design
description: "Resource modelling, cursor vs offset pagination, idempotency keys, the ProblemDetail error shape, rate-limit headers, versioning and backward compatibility."
tags: ["api","http","status"]
code: java
interview:
  prompt: "Mobile clients are breaking whenever you add fields or retry POST /orders on flaky 4G. In 90 seconds: how do you design versioning, pagination, and safe retries?"
  junior: "We put /v1/ in the URL and return all orders in a JSON array. If a POST fails, the mobile app can just retry the request until it gets 200 OK."
  senior: "Use additive JSON evolution (never remove/rename fields in v1), cursor-based pagination (limit <= 100, O(1) seek vs OFFSET), and a client-generated Idempotency-Key header stored in Redis/DB for 24h on POSTs so 4G retries never double-charge; return RFC 9457 ProblemDetail on 4xx/5xx."
---

## Why it matters

Picture a printed form: labelled boxes, a wrong form returned, a receipt for a correct one. An API is that form between two programs. Without a fixed contract, clients guess meanings and one small server change breaks them all.

A good API states three things without guessing: the thing's name, whether the work happened, and whether to retry a failure. Interviewers want that, not just endpoint names. Where you'll see this in a real job: order and payment APIs, where a duplicate order or broken old app costs money.

## Definition

API design is the contract by which one program asks another for data or work: the URL names the thing, the HTTP method states the action, the status code states the result, and the error body states why it failed.

Name resources with nouns, such as `/orders` and `/orders/12`, and state the action with the method: `GET` reads, `POST` creates, `PUT` replaces the whole thing, `PATCH` changes some fields, `DELETE` removes. `GET` must never change state, because browsers, proxies and prefetchers may resend it without asking. The status class is the first signal: `2xx` the work happened, `4xx` the client's request has a problem, `5xx` the server failed. One exception is `429 Too Many Requests`: it is `4xx`, but retrying after a wait is correct.

### Resource modelling

The collection is `/orders`, one item `/orders/12`, a thing inside it `/orders/12/items`. Nest at most about three levels; filters and sorting go in the query, such as `/orders?customerId=7&status=PAID`, because they choose the thing, not name it. An action that fits no noun, such as cancelling, may use `POST /orders/12/cancel` — an honest exception, not a pattern for every endpoint. A new resource gets `201 Created` with `Location: /orders/12`, so the client never guesses the address.

### Pagination: offset vs cursor

Never send a whole list. Cap the page size, for example default 20 and maximum 100, or one client will ask for the entire table.

With offset the client says `?offset=40&limit=20`: skip 40, give the next 20. It is simple, and a "jump to page 5" UI is easy. It has two costs. The database must scan the skipped rows too, so a deep page is slow. And if a new row arrives in between, the list shifts: the same item can appear on two pages, or one item can be skipped.

With a cursor the server returns a token for the next page, usually the last row's sort key. The next page starts where the previous stopped, so new rows do not shift old pages and the database seeks straight there via an index. The cost: no jumping to page 5, and the sort order must stay fixed, usually `(createdAt, id)` so equal-time rows are not skipped. Keep the cursor opaque — the client only sends it back. A bad cursor gets `400`, not a silent first page.

The choice: cursor for feeds and large lists; offset can be fine for a small admin list that shows page numbers.

### Idempotency keys

Idempotent means sending the same request again leaves the same result, with no extra work. `GET`, `PUT` and `DELETE` are usually designed to be idempotent. `POST` is not, because every `POST /orders` creates a new order. The danger is a timeout: the server created the order, but the reply was lost. If the client retries, a second order can be created.

The fix is the `Idempotency-Key` header. The client creates one unique key, such as a UUID, per new piece of work and resends it on retry. The server stores the key, a request hash and the first response for some time. Same key and body: replay the first response, do no new work. Same key, different body: `422` or `409` — a client mistake, not new work. Keys expire; 24 hours is a common documented window. Tie the check to a unique constraint or one transaction, or two simultaneous retries can both pass and create two orders.

### Error shape: ProblemDetail

Send every error in one shape, so the client does not write separate parsing per endpoint. RFC 9457 Problem Details is the standard; in Spring its class is `ProblemDetail`. The body carries `type`, `title`, `status`, `detail` and `instance`, and you may add extra fields such as a stable `code` and `requestId`. Use content type `application/problem+json`.

```json
{
  "type": "https://api.example.com/problems/invalid-quantity",
  "title": "Invalid quantity",
  "status": 400,
  "detail": "quantity must be >= 1",
  "instance": "/orders",
  "code": "INVALID_QUANTITY",
  "requestId": "req_9f2a1c",
  "retryable": false
}
```

The client must not program against the words in `detail`, because they can change tomorrow. `code` and status are for machines, `detail` is for humans. Hiding an error inside `200 OK` is wrong: gateways, monitoring and caches all read `200` as success, so an outage never shows on the dashboard.

### Rate-limit headers

A rate limit caps how many requests one client may send in a period. When it is used up, return `429` with `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` headers. Many APIs use older `X-RateLimit-*` names; no universal name is fixed yet, so document yours and do not change them. On `429`, send `Retry-After` (seconds to wait); without it, every client retries in the same second. Clients add jitter on top, so they do not all return at once.

### Versioning and backward compatibility

Bump the version only when a change breaks old clients. Most changes can ship without a new version:

| Change | Breaks an old client? |
| --- | --- |
| Add a new optional field or a new endpoint | Usually not, if the client ignores extra fields |
| Remove a field, rename it, or change its type | Yes |
| Make an optional field required | Yes |
| Tighten validation | Possibly: a request that worked now gets `400` |
| Add a new enum value | Possibly: a strict client can stall on it |
| Change a status code or error `code` | Yes: retry logic is built on it |

For an unavoidable breaking change there are three routes. Path versioning (`/v1/orders`) is most visible: routing, caching and debugging are easy, but the version sits in the URL. Header versioning (`Accept: application/vnd.example.v1+json`) keeps the URL clean but is harder to test by hand. A query parameter (`?version=1`) is simple but easy to forget. None is always right; path versioning is common publicly. Before switching an old version off, announce the date via `Deprecation` and `Sunset` headers and check its actual use.

### Production trade-offs

| Decision | Gain | Cost | Pick when |
| --- | --- | --- | --- |
| Cursor pagination | Deep pages stay fast, no duplicates | Cannot jump to a page number | Feeds, large lists |
| Offset pagination | Simple, page-number UI | Deep pages slow, items duplicate or skip | Small admin lists |
| Storing idempotency keys | No duplicates on retry | Storage and expiry to manage | Order and payment `POST`s |
| `404` for another user's thing | Existence does not leak | Debugging is harder | Multi-tenant, sensitive data |
| `403` when permission is missing | The reason is clear | An attacker learns the id is real | When the id is not secret |

### Failure modes and mitigations

A duplicate `POST` after a timeout: the mitigation is an idempotency key tied to a unique constraint.

A retry storm: retrying every error at once sinks the server further. Never retry `400` or `404`; retry `429` and `503` with `Retry-After` or exponential backoff with jitter, capped at about 3 attempts.

Offset drift: a new row makes an item duplicate or skip. The mitigation is a cursor with a fixed sort order.

Id enumeration: an attacker walks ids looking for other people's data. For sensitive resources return `404` even when permission is missing, and check ownership on every request, not just login.

A silent breaking change: an old app can stay on a phone for months. Mitigate with additive changes first, breaking changes in a new version, and switch the old version off only when its traffic is nearly gone.

## Example

### Estimation: deep pages and wasted retries

Page size is 20 and the client asks for offset 100,000. The database must skip 100,000 rows to give 20, so it may touch about 100,020 rows. With a cursor the index seeks straight to the place, about 20 rows. The difference is 100,020 / 20 = 5,001 times. This is not a measured number from a database; it is the way to count.

Retry math: 2,000 requests per second, 5% returning `400`, is 100 bad requests per second. Retrying each 3 times adds 300 per second — 15% of load wasted. The right policy makes it zero: `400` is never retried.

A limit of 600 per minute averages 10 per second, so many APIs also keep a small burst limit.

### Pagination and idempotency in code

This program shows both: a duplicate on the offset page, none on the cursor page, and a replay on the key. Guess first: which id appears again on the second offset page?

```java ApiDesignDemo.java run
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Offset page duplicates after an insert; cursor page does not.
// Same idempotency key replays the first order instead of creating one.
public class ApiDesignDemo {
    public static void main(String[] args) {
        List<Integer> ids = new ArrayList<>(List.of(9, 8, 7, 6, 5, 4)); // newest first
        int limit = 3;

        System.out.println("offset page1: " + ids.subList(0, limit));
        ids.add(0, 10); // a new order arrives between pages
        System.out.println("offset page2: " + ids.subList(limit, limit * 2));

        int cursor = 7; // last id of page 1, before the insert
        List<Integer> cursorPage2 = new ArrayList<>();
        for (int id : ids) {
            if (id < cursor && cursorPage2.size() < limit) {
                cursorPage2.add(id);
            }
        }
        System.out.println("cursor page2: " + cursorPage2);

        Map<String, Integer> ordersByKey = new HashMap<>();
        int nextOrderId = 101;
        for (int attempt = 1; attempt <= 3; attempt++) {
            String key = "key-abc";
            if (ordersByKey.containsKey(key)) {
                System.out.println("attempt " + attempt + ": replay order " + ordersByKey.get(key));
            } else {
                ordersByKey.put(key, nextOrderId);
                System.out.println("attempt " + attempt + ": created order " + nextOrderId);
                nextOrderId++;
            }
        }
        System.out.println("orders created: " + ordersByKey.size());
    }
}
```

**Expected output**

```output
offset page1: [9, 8, 7]
offset page2: [7, 6, 5]
cursor page2: [6, 5, 4]
attempt 1: created order 101
attempt 2: replay order 101
attempt 3: replay order 101
orders created: 1
```

A second program shows the retry decision: which status to resend, and which to stop on.
```java RetryPolicyDemo.java run
// Retry only 429 and 5xx; a 400 or 404 fails the same way again.
public class RetryPolicyDemo {
    static String decision(int status) {
        if (status == 429) return "wait for Retry-After, then retry";
        if (status >= 500) return "retry with backoff and jitter";
        if (status >= 400) return "do not retry";
        return "done";
    }

    public static void main(String[] args) {
        for (int status : new int[] {200, 400, 404, 429, 503}) {
            System.out.println(status + ": " + decision(status));
        }
    }
}
```

**Expected output**

```output
200: done
400: do not retry
404: do not retry
429: wait for Retry-After, then retry
503: retry with backoff and jitter
```

A real HTTP response looks like this. Rate-limit headers can ride on every response, not only on `429`:

```http
GET /v1/orders?limit=20 HTTP/1.1
Host: api.example.com
Accept: application/json

HTTP/1.1 200 OK
Content-Type: application/json
RateLimit-Limit: 600
RateLimit-Remaining: 587
RateLimit-Reset: 42

{"data": [{"id": 12, "status": "PAID"}], "nextCursor": "eyJpZCI6MTJ9"}
```

## Dry run

The list is `[9, 8, 7, 6, 5, 4]`, newest first. Offset page 1 takes the first 3: `[9, 8, 7]`. A new order 10 arrives at the front, making `[10, 9, 8, 7, 6, 5, 4]`. Offset page 2 takes 3 from index 3: `[7, 6, 5]`. Id 7 is on both pages; that is offset drift. Cursor page 2 takes the first 3 ids below cursor 7: `[6, 5, 4]`, no duplicate, because the cursor remembers a value, not a position.

Attempt 1 creates order 101 under key `key-abc`. Attempts 2 and 3 see the same key, so 101 is replayed: one order in total, though the client sent three times. In the retry program, `200` is done, `400`/`404` stop, `429` waits for `Retry-After`, and `503` retries with backoff and jitter.

## Common mistakes

- Making every endpoint a verb, such as `/createOrder`, or changing state with `GET`, which a prefetcher can resend and repeat.
- Hiding errors inside `200 OK`. Monitoring, caching and retry logic go blind.
- Retrying every `4xx`. A `400` retried is still a `400`; limited retries belong on `429` and `5xx`.
- Sending a whole list with no page-size cap.
- Removing a field or changing its type with no new version. The old app breaks.
- Checking an idempotency key without a unique constraint. Two simultaneous retries both pass.

## Summary

- **Noun and method.** The URL names the thing, the method states the action, the status code states the result.
- **Cursor vs offset.** A cursor stays fast on deep pages and gives no duplicates; offset is simple and gives page numbers.
- **Idempotency key.** Resend the same key on a `POST` retry; the server replays the first response and creates no duplicate.
- **One error shape.** In ProblemDetail the stable `code` is for machines and `detail` is for humans; never hide an error in `200`.
- **Compatibility first, version second.** Additive changes need no version; breaking changes go in a new version while the old one winds down slowly.

The next chapter shows when this contract should be REST, GraphQL, gRPC or a realtime style.

## Practice

1. A feed has page size 25. The client asks for offset 50,000. About how many rows are touched, and how many with a cursor?

:::answer
Offset touches about 50,025 rows: 50,000 skipped and 25 returned. A cursor seeks through the index, about 25 rows. The difference is 50,025 / 25 = 2,001 times.
:::

2. A service takes 5,000 requests per second, 4% return `400`, and the client retries each one 2 times. How much traffic is wasted?

:::answer
4% of 5,000 is 200 bad requests per second. Two retries each add 400 requests per second, 8% of total load wasted. With the right policy `400` is not retried, so this becomes zero.
:::

3. A client sent `POST /payments` with `Idempotency-Key: key-xyz` and timed out. What should it do?

:::answer
Retry with the same key and the same body. If the first payment was created, the server recognises the key and replays that response; no new payment is made. Sending a new key makes the server treat it as new work, and a second payment can be created.
:::

4. You want to remove `totalInr` and add `totalPaise`. What kind of change is this, and what is the right way?

:::answer
It is a breaking change, because old clients look for `totalInr`. Send both fields first, move clients to the new one, then remove the old field in a new version or once old traffic is gone.
:::

## Interview Q&A

:::qa
When is cursor pagination better than offset?
---
Say: "A cursor remembers the last row's value, so a new row does not duplicate or skip items, and deep pages stay fast through the index. Offset is simple and gives page numbers, so it is fine for a small admin list. For feeds and large lists I pick a cursor."
:::

:::qa
How does an idempotency key stop a duplicate order?
---
Say: "The client sends one unique key per new piece of work and repeats it on retry. The server stores the key and the first response, so a repeated request replays that response instead of doing the work again. The key check must be tied to a unique constraint, or two simultaneous retries can win the race."
:::

:::qa
What shape should an error response have?
---
Say: "Every error should use one shape, such as RFC 9457 ProblemDetail, with status, a stable error code and a requestId. The client programs against the code and status, not the words in detail. Hiding errors inside 200 blinds monitoring and retry logic."
:::

:::qa
When should you bump an API version?
---
Say: "Only when a change breaks old clients, such as removing a field or changing its type. A new optional field or endpoint can be added without a version bump. Put breaking changes in a new version and wind the old one down with Deprecation and Sunset headers."
:::

:::qa
What should a client do on a 429?
---
Say: "The client should wait for the Retry-After header and add a little jitter. Retrying at once brings every client back together and sinks the server again. There should also be an attempt cap, so retries do not run forever."
:::

## Problems

Official docs behind this chapter:

1. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
2. [Problem Details, RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)
3. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
4. [Spring ProblemDetail](https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/http/ProblemDetail.html)
5. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
6. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
7. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

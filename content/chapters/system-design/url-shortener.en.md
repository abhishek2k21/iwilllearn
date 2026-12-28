---
title: URL shortener
slug: url-shortener
section: system-design
description: "100M new links a month is about 40 writes/s and, at 100 reads per write, about 3,900 reads/s; 7 base-62 characters give about 3.5 trillion codes for 6B links in 5 years."
tags: [url, redirect, base62]
code: java
interview:
  prompt: "Design a URL shortener for 100 million new links a month with a 100:1 read-to-write ratio. In 90 seconds: ID generation, storage, redirect choice, and your first bottleneck."
  junior: "We generate a short code using hashing or counter and store mapping in database. Redirect with 301 for speed and cache popular links. Database will scale with replicas if traffic grows."
  senior: "That is about 39 writes and 3,900 reads per second, so reads dominate: counter-based base62 IDs avoid collisions, storage is a simple key-value lookup, and 302 redirects keep analytics while a CDN/cache absorbs hot links. First bottleneck is redirect read latency, not writes."
---

## Why it matters

A URL shortener looks small: save a long URL, give back a short code, redirect anyone who opens it. Yet it forces choices about code generation, storage, caching, and abuse, so interviewers like it. Creating links is easy; answering redirects fast when one link goes viral is hard. Where you'll see this in a real job: a campaign link in an SMS or QR code, where a long tracking URL will not fit and the team wants click counts.

## Definition

Think of a phone contact: you tap a short name, and the phone dials the long number saved under it. A URL shortener does the same for web addresses: it saves a mapping from a short code, like `4c92xYz`, to a long URL. When a browser opens `https://sho.rt/4c92xYz`, the service looks up the code and replies with a redirect: "go to this long URL instead." The browser then opens it itself. It stores mappings; it does not serve the destination page.


### Requirements first

Functional: create a short code for a long URL, with optional custom alias and expiry; redirect `GET /{code}`, or return `404` for an unknown or expired code; count clicks per code, at least approximately.

Non-functional: redirects fast, highly available, since every shared link depends on them; one code points to one long URL, never two; abuse handling, because anyone can try to shorten a phishing URL. The system is read-heavy: assume about 100 reads per write.

### Estimation, with the math shown

Assume 100 million new URLs per month. One month is about 30 days, about 2.6 million seconds.

| Item | Math | Result |
| --- | --- | --- |
| Writes | 100,000,000 / 2,600,000 s | about 39, say 40 writes/s |
| Reads | 100 per write × 39 | about 3,900 reads/s |
| Records in 5 years | 100M × 12 × 5 | 6 billion |
| Storage | 6B × about 500 bytes | about 3 TB |
| Read bandwidth | 3,900/s × about 500 bytes | about 2 MB/s |

The 500 bytes covers code, long URL, timestamps, owner, expiry, and index overhead. Three copies of the data would be about 9 TB. Bandwidth is small; request rate and hot links are the real pressure. These are averages, so plan for peaks: five times average is about 200 writes/s and 20,000 reads/s.

### API design

- `POST /urls` with `{"longUrl": "...", "customAlias": "java-notes", "expiresAt": "..."}` returns `201` and the short URL. Alias and expiry are optional.
- `GET /{code}` returns a redirect with a `Location` header, or `404`.

Keep them separate: creation can afford checks; redirect is the hot read path and should stay light.

### Making the code: three options

Base 62 means 62 symbols: digits, lowercase, uppercase. Seven characters give 62^7 = 3,521,614,606,208, about 3.5 trillion codes. Six give about 56.8 billion, enough for 6 billion records on paper, but the space would be about 11% full, so random tries clash often. At 7 characters it is only about 0.17% full after 5 years.

| Point | Counter + base 62 | Hash of the URL | Random + check |
| --- | --- | --- | --- |
| How | Next number encoded, padded to 7 | Hash URL, encode part of it | 7 random symbols, check free |
| Collisions | None if numbers are used once | Yes; retry with a salt | Yes; check and retry |
| Same URL twice | Two codes unless checked | Same code: dedupe is natural | Two codes unless checked |
| Guessing | Easy, codes are sequential | Hard without the URL | Hard |
| Main cost | Shared counter bottleneck | Salt retries; dedupe can leak that a URL was shortened | Database check per try |

Fair picks here: counter blocks handed to app servers (below), or random codes with a uniqueness check. Hashing suits dedupe. In every option the database keeps a unique constraint on `code`: that is the final guard when two writers claim one code at the same time.

### Storage

One table to start: `code` as primary key, plus `long_url`, `created_at`, `expires_at`, `owner_id`. SQL is defensible: writes are only about 40/s and the unique constraint is built in. A key-value store is also defensible: the main access is one lookup, `code -> long_url`, with no joins. Either way the index on `code` matters most, since every redirect is a point lookup by code. Keep its comparison case-sensitive: `aB` and `Ab` are different codes, and a case-insensitive collation would merge them. Indexing and SQL versus NoSQL have later chapters in this section.

### Redirect: 301 or 302

`301` means moved permanently. Browsers may cache it and skip your server later: faster and cheaper, but click counts drop and the destination is hard to change or disable. `302` means go here for now; by default the browser asks again next time, so analytics and control stay yours, at the cost of more requests. For a shortener selling click analytics, `302` is the default here.

### Cache, abuse, alias, expiry, analytics

Most clicks land on a few hot links, so cache hot `code -> long_url` pairs in front of the database: 10 million hot mappings at about 500 bytes is about 5 GB. On a miss, read the database, fill the cache, then redirect. The caching chapter comes next.

Guard creation: rate-limit per user and per IP, reject known spam or phishing URLs, validate URL shape first. Rate limiting has a later chapter. A custom alias is a user-picked code, so it needs the same uniqueness check plus a reserved-word list (`login`, `admin`). Expiry is checked on read: after `expires_at`, return `404` or `410`; delete the row later in a cleanup job.

Do not update a click counter on the link row per click: one viral link makes thousands of writers fight over one row. Send a click event to a queue and let a worker aggregate counts. Counts can be approximate and seconds late; the redirect cannot wait. Queues have a later chapter.

### Bottlenecks, scaling, failure modes

The app tier is stateless, so add servers behind a load balancer as reads grow; stateless design has a later chapter. Send database reads to read replicas, since reads outnumber writes about 100 to 1. When one database is not enough, shard by a hash of the code so codes spread evenly; sharding and consistent hashing have later chapters. For the counter, do not let every creation ask one service for the next number: that is a bottleneck and a single failure point. Hand out blocks instead: a coordinator such as ZooKeeper or etcd, or one database transaction, gives each server a block of, say, 10,000 numbers to spend locally. A crashed server wastes its remaining block, which is fine: codes must be unique, not gapless. ID generation has a later chapter.

Failure modes to name:

- Counter service down: servers create from current blocks until they run out; redirects are unaffected.
- Cache stampede: a viral link leaves cache and thousands of requests hit the database together. Serve the stale entry briefly, or let one request refill while others use stale.
- Hot partition: one code takes most clicks. Cache absorbs most reads, so its shard sees mainly misses.
- Malicious URLs: creation checks reduce them, and takedown must disable a code fast, including cache removal.

## Example

Create writes one row. Redirect checks cache, falls back to the database on a miss, queues a click event, and returns `302` with `Location`.

:::diagram
title: Create writes, redirect reads through cache
caption: POST /urls saves a code to long URL mapping. GET /{code} checks cache first, reads the database only on a miss, queues a click event, and returns 302 with Location.
lane: client | app server | cache
lane: app server | database
lane: app server | click queue
:::

```http
POST /urls HTTP/1.1
Host: sho.rt
Content-Type: application/json

{ "longUrl": "https://example.com/courses/system-design/url-shortener" }
```

```http
HTTP/1.1 302 Found
Location: https://example.com/courses/system-design/url-shortener
```

```sql illustrative
CREATE TABLE short_links (
  code       VARCHAR(32) PRIMARY KEY,
  long_url   TEXT NOT NULL,
  owner_id   BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ
);
```

This program encodes a counter value in base 62 and decodes it back. Alphabet order is digits, lowercase, uppercase; both methods must agree on it. Negative values and characters outside the alphabet are rejected.

```java Base62Codec.java run
public class Base62Codec {
    // Alphabet order is part of the format: digits, lowercase, uppercase
    static final String ALPHABET =
        "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

    static String encode(long value) {
        if (value < 0) {
            throw new IllegalArgumentException("value must not be negative");
        }
        if (value == 0) {
            return "0";
        }
        StringBuilder out = new StringBuilder();
        while (value > 0) {
            int digit = (int) (value % 62);
            out.append(ALPHABET.charAt(digit));
            value = value / 62;
        }
        return out.reverse().toString();
    }

    static String encodePadded(long value, int length) {
        String code = encode(value);
        while (code.length() < length) {
            code = "0" + code;
        }
        return code;
    }

    static long decode(String code) {
        long value = 0;
        for (int i = 0; i < code.length(); i++) {
            int digit = ALPHABET.indexOf(code.charAt(i));
            if (digit < 0) {
                throw new IllegalArgumentException("bad character: " + code.charAt(i));
            }
            value = value * 62 + digit;
        }
        return value;
    }

    public static void main(String[] args) {
        System.out.println("0 -> " + encode(0));
        System.out.println("61 -> " + encode(61));
        System.out.println("62 -> " + encode(62));
        System.out.println("1000000 -> " + encode(1000000));
        System.out.println("padded -> " + encodePadded(1000000, 7));
        System.out.println("4c92 -> " + decode("4c92"));
        try {
            decode("a-b");
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}
```

**Expected output**

```output
0 -> 0
61 -> Z
62 -> 10
1000000 -> 4c92
padded -> 0004c92
4c92 -> 1000000
bad character: -
```

Index 61 is `Z`, the last symbol; 62 rolls over to `10`, like 10 after 9 in decimal.

The second program shows hash codes with collision retry, using only 2 characters (62^2 = 3,844 codes) so a clash is easy to see; these URLs were picked because they clash there. A real system uses 7 characters and a stronger hash, but the shape is the same: code taken by another URL, add a salt and rehash; taken by the same URL, reuse it.

```java CollisionRetry.java run
import java.util.HashMap;

public class CollisionRetry {
    static final String ALPHABET =
        "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

    // Small teaching hash; a real system uses a stronger hash function
    static long hash(String text) {
        long value = 0;
        for (int i = 0; i < text.length(); i++) {
            value = value * 31 + text.charAt(i);
        }
        return value;
    }

    static String codeFor(String text) {
        long slot = Math.floorMod(hash(text), 62L * 62L);
        char first = ALPHABET.charAt((int) (slot / 62));
        char second = ALPHABET.charAt((int) (slot % 62));
        return "" + first + second;
    }

    public static void main(String[] args) {
        HashMap<String, String> store = new HashMap<>();
        String[] urls = {
            "https://example.com/redis",
            "https://example.com/hadoop",
            "https://example.com/redis"
        };
        for (String url : urls) {
            int salt = 0;
            while (true) {
                String input = (salt == 0) ? url : url + "#" + salt;
                String code = codeFor(input);
                String existing = store.get(code);
                if (existing == null) {
                    store.put(code, url);
                    System.out.println(url + " -> " + code + " (salt " + salt + ")");
                    break;
                }
                if (existing.equals(url)) {
                    System.out.println(url + " -> " + code + " (already stored)");
                    break;
                }
                System.out.println("collision: " + code + " taken, retry with salt " + (salt + 1));
                salt++;
            }
        }
        System.out.println("size: " + store.size());
    }
}
```

**Expected output**

```output
https://example.com/redis -> D0 (salt 0)
collision: D0 taken, retry with salt 1
https://example.com/hadoop -> FS (salt 1)
https://example.com/redis -> D0 (already stored)
size: 2
```

## Dry run

Trace `encode(1000000)`: remainders on dividing by 62 are 2 (quotient 16,129), 9 (260), 12, which is `c` (4), then 4 (0). Reversing 2, 9, c, 4 gives `4c92`; padding to 7 gives `0004c92`. Decoding: 4, then 4 × 62 + 12 = 260, then 260 × 62 + 9 = 16,129, then 16,129 × 62 + 2 = 1,000,000.

The redis URL hashes modulo 3,844 to slot 2,418 = 39 × 62 + 0; index 39 is `D`, so the code is `D0`. The hadoop URL hits the same slot, but `D0` points elsewhere, so it retries as `https://example.com/hadoop#1`: slot 2,596 = 41 × 62 + 54, indexes `F` and `S`, code `FS`. Adding redis again reuses `D0`; the store holds 2 entries.

## Common mistakes

- Picking the code length without the math, for example 4 characters for billions of links. Show 62^L against the record count first.
- Updating a click counter on the link row every redirect. One viral link turns reads into a write fight on one row; queue click events instead.
- Returning `301`, then wondering why analytics undercounts. Cached redirects may never reach your server again.
- Trusting the code generator alone and skipping the unique constraint on `code`. Two servers can still race; the database constraint is the final guard.
- Letting one counter service hand out numbers one at a time. It becomes a bottleneck and a failure point; hand out blocks instead.
- Forgetting abuse checks on creation, so the shortener becomes a free redirect service for spam and phishing links.

## Summary

- At 100M new links a month and 100 reads per write, expect about 40 writes/s, about 3,900 reads/s, 6 billion records in 5 years, and about 3 TB of storage before copies.
- Seven base-62 characters give about 3.5 trillion codes, so 6 billion links fill only about 0.17% of the space.
- Counter, hash, and random generation each trade collisions, dedupe, and guessability differently; the unique constraint on `code` stays in every design.
- Use `302` when click analytics and control matter, and `301` only when browser caching matters more.
- Scale reads with a stateless app tier, a hot-link cache, and read replicas; shard by code hash and hand out counter blocks when one node is not enough.

Next chapter is caching, which is exactly the layer that keeps hot redirects off the database.

## Practice

1. A service creates 240M new URLs per month, with 100 reads per write and about 600 bytes per record. Estimate writes/s, reads/s, and storage for 5 years before copies. One campaign link is expected to go viral and marketing wants reliable click counts; a teammate suggests `301` redirects plus a counter column updated on each click. What do you change, and why?

:::answer
Writes: 240,000,000 / 2,600,000 s is about 92 writes/s. Reads are 100 times that, about 9,200 reads/s. Records in 5 years: 240M × 12 × 5 = 14.4 billion. Storage: 14.4B × 600 bytes = 8.64 TB, about 8.6 TB before copies. Use `302` so clicks stay visible, and do not update a counter column per click: the viral link would serialize thousands of writes on one row. Queue click events, aggregate in a worker, accept near-exact counts slightly delayed, and cache the hot mapping.
:::

2. A service expects 20 billion links over its life. A teammate proposes random 6-character base-62 codes to keep links shorter. What share of the code space would be filled, what does that mean for random tries, and what length do you pick instead?

:::answer
Six characters give 62^6, about 56.8 billion codes, so 20 billion links fill about 35% of the space. A uniform random try then has roughly a 35% chance of hitting a taken code, so retries become routine and every try still needs a database check. Seven characters give about 3.5 trillion codes; 20 billion fills only about 0.57%, so collisions stay rare. Pick 7, and keep the unique constraint plus retry loop as the final guard.
:::

3. A counter reaches 3,844. Encode it in base 62 with this chapter's alphabet, pad it to 7 characters, and decode it back. A crashed server also wastes the unused part of its counter block; does that gap break decoding?

:::answer
3,844 = 62^2, so it encodes as `100`, padded to `0000100`. Decoding ignores the leading zeros: 1 × 62^2 + 0 × 62 + 0 = 3,844. The gap breaks nothing: codes must be unique, not gapless, and each code decodes on its own.
:::

## Interview Q&A

:::qa
How do you estimate load for a URL shortener?
---
From 100M new links a month, writes are about 40 per second; at 100 reads per write, reads are about 3,900 per second. Five years means 6 billion records and about 3 TB before copies, so reads and hot links drive the design.
:::

:::qa
Counter, hash, or random codes: which do you pick?
---
Counter codes do not collide when each number is handed out once, but they are guessable, so I hand out counter blocks to app servers. Hashing dedupes naturally but needs salt retries. Random codes hide sequence and need a uniqueness check with retry; all three keep a unique constraint on the code.
:::

:::qa
Why 7 characters for the code?
---
Seven base-62 characters give about 3.5 trillion codes, and 6 billion links fill only about 0.17%, so collisions stay rare. Six characters cover the count but leave the space about 11% full.
:::

:::qa
301 or 302 for the redirect?
---
I use 302 when analytics and control matter, because by default the browser asks my server again. A 301 may be cached: faster and cheaper, but it undercounts clicks and the destination is hard to change.
:::

:::qa
What breaks first as traffic grows, and how do you scale?
---
Redirect reads break first, especially on a viral link. I keep the app tier stateless, cache hot mappings, and use read replicas. Storage growth is handled by sharding on code hash, and counter blocks remove the counter bottleneck.
:::

## Problems

Official references on redirects, unique constraints, and caching:

1. [HTTP 302 Found (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/302)
2. [HTTP 301 Moved Permanently (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/301)
3. [HTTP Semantics — Redirection 3xx (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html#name-redirection-3xx)
4. [PostgreSQL Unique Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
5. [Redis Caching Patterns](https://redis.io/docs/latest/develop/use/client-side-caching/)
6. [DynamoDB Key Design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)

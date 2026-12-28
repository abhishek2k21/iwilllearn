---
title: "Content delivery network"
slug: cdn
section: system-design
description: "Edge caching with TTL and stale-while-revalidate, cache-key design, origin shielding, signed URLs, purge limits, and bandwidth math."
tags: ["cdn","edge","origin"]
code: java
interview:
  prompt: "Images are served from one origin to users worldwide and it is saturating. In 90 seconds: what goes on the CDN, how do you key and expire it, and what must never be cached at the edge?"
  junior: "I will put all responses on a CDN with a long TTL so users get fast replies. If content changes we can purge the cache, and private pages will also load faster."
  senior: "Cache static and public dynamic content at the edge, mark private responses private, no-store, and build the cache key from only response-changing inputs like language, not tracking parameters. A 250 KB image at 8,000 requests per second with a 95% hit ratio sends only 400 requests per second, about 100 MB/s, to the origin instead of roughly 2 GB/s, and a nearby PoP answers in about 15 ms versus 180 ms. Purge is not instant, so hashed filenames and stale-while-revalidate guard freshness and origin stampedes."
---

## Why it matters

A famous sweet shop keeps one kitchen, but opens small counters in every city so customers do not travel across the country for one box. A CDN is those counters: copies of your content sit near users, and the kitchen — the origin — is visited only when a counter runs out.

Without a CDN, every image and script travels from one distant origin, so latency and origin bandwidth grow with every user. With a careless CDN, one user's private page can be served to another. The interviewer wants both: how the edge saves the origin, and how you keep private or fresh content safe. Where you'll see this in a real job: images, JS bundles, videos, and public API responses.

## Definition

A CDN (content delivery network) is a network of edge servers, called PoPs (points of presence), that cache copies of content close to users and serve them without touching the origin.

The origin is the source of truth: your app server or object store. A hit means the edge had a fresh copy and the origin saw no request. A miss means the edge fetched from the origin, served the user, and stored a copy for the next user. TTL (time-to-live) says how long that copy stays fresh.

Tiny example: the first Mumbai user to ask for a hero image misses and waits for the origin; the next thousand Mumbai users hit the edge copy.

### Static, dynamic, and private content

| Row | Static assets | Cacheable dynamic | Private or personalized |
| --- | --- | --- | --- |
| Examples | Images, JS/CSS bundles, fonts, videos | Public product page, menu JSON, price list | Profile, orders, dashboard, anything with a login |
| Cache rule | `public`, long TTL, `immutable` with a hashed filename | `public` with a short TTL, or `s-maxage` for the CDN only | `private, no-store`; the shared edge must not store it |
| Cache key | Host + path; the hash in the name is the version | Host + path + only the query parts that change the response | No shared key; bypass the edge cache |
| Freshness plan | New deploy, new hashed URL; no purge needed | Short TTL plus stale-while-revalidate | Always from origin, or a very short private browser cache |
| Main risk | Long TTL on an unversioned name serves old code | Stale price within the TTL window | Leaking one user's page to another user |

Which rule should you pick? Classify every route first. Most CDN incidents are a classification mistake, not a CDN failure.

### Cache key, TTL, and stale-while-revalidate

The cache key decides which requests share one cached copy: usually host plus path, plus selected query parameters and headers. If a parameter that changes the response, such as `lang=hi` versus `lang=en`, is left out, the first language cached is served to everyone. If a tracking parameter that changes nothing, such as `utm_source`, is left in, every campaign value creates a separate copy and the hit ratio collapses. Cookies are the same trap: all cookies in the key make almost every request unique, while ignoring a response-changing cookie serves the wrong variant. `Vary` tells caches which headers the response depends on, such as `Accept-Encoding`.

TTL is the freshness clock. `max-age` applies to browsers and shared caches; `s-maxage` overrides it for shared caches like a CDN, so the edge can hold a copy for an hour while browsers hold it for a minute. Stale-while-revalidate softens expiry: within a grace window after the TTL, the edge serves the stale copy immediately and refreshes it in the background, so users do not wait for the origin. The trade-off is honest: during that window users can see the previous version, so it fits a menu or a product list, not a balance or a seat count.

### Invalidation limits, shielding, and signed URLs

Purging asks every PoP to drop a copy, but the purge must propagate to all of them. That takes time — typically seconds, sometimes longer — and until it lands, some PoPs still serve the old copy. A purge is not an instant, global delete. For static assets, avoid needing one: put a content hash in the filename, such as `/app.8f3a2c.js`, give it a year-long immutable TTL, and let each deploy publish a new URL.

Origin shielding puts a mid-tier cache between the PoPs and the origin. When many PoPs miss on the same asset at once, the shield collapses those misses into one origin fetch and shares the result.

A signed URL grants time-limited access to a private object: the URL carries an expiry and a signature the edge verifies. It suits paid downloads and private videos. Anyone holding the link can use it until expiry, so keep the expiry short; a leaked link cannot be un-shared except by waiting or rotating the key.

### Anycast versus DNS routing

Users must first reach a nearby PoP. With DNS routing, the DNS answer points each user at a chosen PoP using location and load, but cached answers make changes spread slowly. With anycast, many PoPs announce the same IP and network routing picks a nearby one, with faster failover but less direct control. Either way, routing picks the PoP; the cache key and TTL decide what it may serve.

### Failure modes and mitigations

A purge that has not propagated yet serves stale content from some PoPs while others are fresh, so users see mixed versions. Mitigation: hashed filenames for static assets, short TTLs for dynamic content, and never design a flow that needs an instant global delete.

A wrong cache key poisons the cache: a personalized or wrong-language response stored under a shared key is served to everyone. Mitigation: classify routes, mark private responses `private, no-store`, include response-changing parameters in the key, and exclude tracking parameters.

A cold cache or viral asset makes many PoPs miss together and stampede the origin. Mitigation: origin shielding, stale-while-revalidate, and pre-warming important assets.

An origin outage is partly hidden: fresh and grace-window stale copies keep serving, but uncached and private requests still fail. A CDN reduces origin load; it does not make the origin optional.

## Example

### Estimation: bandwidth and origin load

Suppose a 250 KB image is requested 8,000 times per second and the edge hit ratio is 95%. Hits are 7,600 per second from the edge. Misses are 5% of 8,000, so 400 requests per second reach the origin. Origin bandwidth is 400 × 250 KB = 100,000 KB per second, about 100 MB/s, while the edge serves 7,600 × 250 KB = 1,900,000 KB per second, about 1.9 GB/s. Without the CDN the origin would serve all 8,000 × 250 KB = 2,000,000 KB per second, about 2 GB/s. These are decimal units and a stated assumption, not a measured benchmark.

Latency follows distance: if a nearby PoP answers in about 15 ms and a cross-region origin in about 180 ms, each hit saves about 165 ms. Exact numbers vary by city; hits being much faster is the point.

### Edge behaviour in code

This program models one PoP: a cache map, a simulated clock, a cache key that keeps `lang` but drops `utm_source`, stale-while-revalidate, a private bypass, and a signed-URL expiry check. The signature check is a toy comparison to show the shape; a real edge verifies a cryptographic signature. Guess first: which requests reach the origin?

```java EdgeCacheDemo.java run
import java.util.HashMap;
import java.util.Map;

// One edge PoP: cache key, TTL, stale-while-revalidate, private bypass.
public class EdgeCacheDemo {
    static Map<String, String> edge = new HashMap<>();
    static Map<String, Integer> storedAt = new HashMap<>();
    static int now = 0; // simulated clock, in seconds
    static int originFetches = 0;

    static String key(String path, String lang) {
        // lang changes the response, so it is in the key.
        // utm_source changes nothing, so it is left out.
        return path + "?lang=" + lang;
    }

    static String get(String path, String lang, int ttl, int grace) {
        String k = key(path, lang);
        Integer at = storedAt.get(k);
        if (at != null && now - at < ttl) {
            return "HIT " + k + " -> " + edge.get(k);
        }
        if (at != null && now - at < ttl + grace) {
            String stale = edge.get(k);
            originFetches++; // background refresh, user does not wait
            edge.put(k, "menu-v2");
            storedAt.put(k, now);
            return "STALE " + k + " -> " + stale + " (refreshing)";
        }
        originFetches++;
        edge.put(k, "menu-v1");
        storedAt.put(k, now);
        return "MISS " + k + " -> menu-v1";
    }

    public static void main(String[] args) {
        System.out.println(get("/menu", "en", 60, 30));
        System.out.println(get("/menu", "en", 60, 30)); // utm differs, same key
        System.out.println(get("/menu", "hi", 60, 30)); // lang differs, new key
        now = 70; // past the 60s TTL, inside the 30s grace window
        System.out.println(get("/menu", "en", 60, 30));
        System.out.println(get("/menu", "en", 60, 30));
        // Private route: never stored on the shared edge.
        originFetches++;
        System.out.println("BYPASS /api/me -> origin (private, no-store)");
        // Signed URL: expiry is checked at the edge.
        int expiresAt = 100;
        System.out.println("signed url at t=90 -> " + (90 < expiresAt ? "allowed" : "denied"));
        System.out.println("signed url at t=110 -> " + (110 < expiresAt ? "allowed" : "denied"));
        System.out.println("origin fetches: " + originFetches);
    }
}
```

**Expected output**

```output
MISS /menu?lang=en -> menu-v1
HIT /menu?lang=en -> menu-v1
MISS /menu?lang=hi -> menu-v1
STALE /menu?lang=en -> menu-v1 (refreshing)
HIT /menu?lang=en -> menu-v2
BYPASS /api/me -> origin (private, no-store)
signed url at t=90 -> allowed
signed url at t=110 -> denied
origin fetches: 4
```

The second program shows why a purge is not instant and what an origin shield saves. Four PoPs receive the purge at different seconds; twenty PoPs miss on one asset with and without a shield. Guess how many PoPs still serve the old copy at second 6.

```java PurgeShieldDemo.java run
// Purge propagation delay and origin-shield request collapsing.
public class PurgeShieldDemo {
    public static void main(String[] args) {
        String[] pops = {"Mumbai", "Delhi", "Singapore", "Frankfurt"};
        int[] purgeLandsAt = {2, 5, 9, 20}; // seconds after the purge call
        int checkAt = 6;
        int stillStale = 0;
        for (int i = 0; i < pops.length; i++) {
            boolean stale = checkAt < purgeLandsAt[i];
            if (stale) {
                stillStale++;
            }
            System.out.println(pops[i] + " at t=6 -> " + (stale ? "old copy" : "purged"));
        }
        System.out.println("still stale at t=6: " + stillStale + " of " + pops.length);

        int missingPops = 20;
        System.out.println("origin fetches without shield: " + missingPops);
        System.out.println("origin fetches with shield: 1");
        System.out.println("fetches saved: " + (missingPops - 1));
    }
}
```

**Expected output**

```output
Mumbai at t=6 -> purged
Delhi at t=6 -> purged
Singapore at t=6 -> old copy
Frankfurt at t=6 -> old copy
still stale at t=6: 2 of 4
origin fetches without shield: 20
origin fetches with shield: 1
fetches saved: 19
```


## Dry run

In the first program, the first `/menu?lang=en` request misses, fetches menu-v1 from the origin, and stores it at time 0. The second English request hits the same key, because a different `utm_source` is not part of the key. The Hindi request builds a different key, so it misses and fetches separately — that separation is what stops English content leaking to Hindi users. At t=70 the English copy is 70 seconds old: past its 60-second TTL but inside the 30-second grace window, so the edge serves stale menu-v1 immediately and refreshes in the background; the next request hits menu-v2. The private route bypasses the edge cache entirely. The signed URL is allowed at t=90 and denied at t=110 because it expired at t=100. Origin fetches total 4: the two misses, the background refresh, and the private bypass.

In the second program, the purge lands at seconds 2, 5, 9, and 20. At t=6 only Mumbai and Delhi have applied it, so Singapore and Frankfurt still serve the old copy: 2 of 4 PoPs are stale, which is the purge limit in miniature. Twenty PoPs missing together cost 20 origin fetches without a shield and 1 with a shield, saving 19.

## Common mistakes

- Caching a personalized page on the shared edge without `private, no-store`: one user's page is served to another.
- Leaving a response-changing parameter such as `lang` out of the cache key, or leaving tracking parameters in it and destroying the hit ratio.
- Putting a long TTL on an unversioned filename such as `/app.js` and expecting a purge to fix it instantly everywhere.
- Treating stale-while-revalidate as free freshness: users inside the grace window see the previous version.
- Sharing a signed URL as if it were private to one person: anyone holding the link can use it until expiry.
- Assuming the CDN makes the origin optional: misses, private routes, and cold content still need a healthy origin.

## Summary

- **Edge copies, origin truth.** Hits serve near the user and never touch the origin; misses fetch, serve, and store.
- **Classify before caching.** Static assets get hashed names and long TTLs, public dynamic content gets a short TTL, and private content stays off the shared edge.
- **The cache key is a correctness choice.** Include what changes the response, such as `lang`; exclude what does not, such as `utm_source`; use `Vary` for header-dependent variants.
- **Purge is eventual, not instant.** Propagation takes time, so hashed filenames and TTLs carry freshness; stale-while-revalidate trades a bounded stale window for no waiting.
- **Shield and sign deliberately.** Origin shielding collapses many PoP misses into one origin fetch, and signed URLs grant access to whoever holds the link until expiry.

Next, the cache-patterns chapter returns to the app side: who fills the cache, and who writes the database.

## Practice

1. A 100 KB asset is requested 5,000 times per second with a 90% edge hit ratio. How many requests and how much bandwidth reach the origin each second?

:::answer
Misses are 10% of 5,000, so 500 requests per second reach the origin. Origin bandwidth is 500 × 100 KB = 50,000 KB per second, about 50 MB/s. The edge serves the other 4,500 requests.
:::

2. Your menu response changes with `lang` but not with `utm_source`. What belongs in the cache key, and what breaks if you choose wrongly each way?

:::answer
`lang` belongs in the key and `utm_source` does not. Leaving `lang` out serves the first cached language to everyone. Leaving `utm_source` in creates a separate copy per campaign value and collapses the hit ratio.
:::

3. A purge lands at four PoPs after 3, 8, 15, and 40 seconds. At second 10, how many PoPs still serve the old copy?

:::answer
Two PoPs have applied it (3 and 8 seconds), so the PoPs landing at 15 and 40 seconds still serve the old copy: 2 of 4. A purge is eventual, not an instant global delete.
:::

4. Thirty PoPs miss on the same new video thumbnail at once. How many origin fetches happen with and without an origin shield?

:::answer
Without a shield, up to 30 origin fetches, one per missing PoP. With a shield collapsing the misses, 1 origin fetch serves all thirty. The shield saves 29 fetches.
:::

## Interview Q&A

:::qa
Why is CDN invalidation not instant, and what do you do instead?
---
Say: "A purge must propagate to every PoP, so for a while some PoPs serve the old copy and others the new one. For static assets I use content-hashed filenames with a long immutable TTL, so a deploy publishes a new URL and no purge is needed. Dynamic content gets a short TTL instead."
:::

:::qa
How do you design a cache key?
---
Say: "The key includes whatever changes the response, such as language or encoding, and excludes whatever does not, such as tracking parameters. Including too much destroys the hit ratio; including too little serves the wrong variant to everyone. Private responses do not get a shared key at all."
:::

:::qa
What does stale-while-revalidate trade away?
---
Say: "After the TTL, the edge serves the stale copy immediately and refreshes in the background, so users never wait for the origin. In exchange, users inside the grace window see the previous version. I use it for menus and listings, not for balances or seat counts."
:::

:::qa
What problem does an origin shield solve?
---
Say: "When many PoPs miss on the same asset together, each would fetch from the origin at once. The shield is a mid-tier cache that collapses those misses into one origin fetch and shares the result. It protects the origin during cold starts and viral spikes."
:::

:::qa
Anycast or DNS routing to the edge?
---
Say: "DNS routing chooses a PoP in the DNS answer, which allows location and load choices but spreads slowly because answers are cached. Anycast announces one IP from many PoPs and lets network routing pick a nearby one, with faster failover but less direct control. Both only choose the PoP; TTL and the cache key decide what it serves."
:::

## Problems

Official docs behind this course:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
3. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

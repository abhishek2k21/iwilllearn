---
title: "Search and web crawler"
slug: search-crawler
section: system-design
description: "A polite URL frontier, Bloom-filter dedup, and an inverted index: crawling 1 billion pages in 30 days at about 386 pages per second without hammering any host."
tags: ["crawler", "frontier", "inverted-index", "bloom-filter"]
code: java
interview:
  prompt: "You need to crawl and index 1B web pages without DDoSing small sites or re-crawling duplicates. In 90 seconds: how do you design the frontier and dedupe pipeline?"
  junior: "We use BFS from seed URLs with multiple worker threads and store downloaded HTML in a database. Before fetching a URL, we check if it is already in our database."
  senior: "Split the URL frontier into per-host queues with a politeness delay (>=1s/host) and priority score, separate from DNS-cached async fetchers. Dedupe URLs with a Bloom filter + disk hash set and content with SimHash/MD5 fingerprints, capping depth and redirects (max 5) to block infinite crawler traps."
---

## Why it matters

A librarian who runs to every shelf when you ask a question is slow, and one who knocks on the same author's door every second gets banned. A search system avoids both: a crawler collects pages in the background, and an index answers from a ready-made catalogue.

Without that split, query time grows with the whole web, and one careless crawler can overload a small site. The interviewer wants to hear how you choose the next URL, stay polite, and avoid fetching the same page forever. Where you'll see this in a real job: site search, price comparison, and link checkers.

## Definition

A web crawler fetches pages, extracts their links, and repeats. A search engine adds an inverted index: a map from each word to the documents containing it, so a query reads a short list instead of scanning every page. Parts: seed URLs, a URL frontier (the queue waiting to be fetched), fetchers, a parser, a seen-set of visited URLs, and an indexer writing postings (document id, term frequency, sometimes positions).

### Requirements first

Functional: start from seeds, discover URLs from links, fetch and extract text, answer keyword queries from the index, respect `robots.txt`, and re-crawl fast-changing pages sooner. Non-functional: crawl 1 billion pages in 30 days, never hammer one host, waste no budget on duplicates or endless generated URLs, and keep search latency low. Freshness and coverage trade against each other: every re-crawl spends budget that could discover a new page.

### Estimation, with the math shown

Throughput: 1,000,000,000 / (30 × 86,400) = 1,000,000,000 / 2,592,000 ≈ 386 pages per second, sustained. Provision above the average; hosts fail and slow down.

At an assumed 100 KB per page, bandwidth is 386 × 100 KB ≈ 38.6 MB per second, about 309 megabits per second. Raw pages total 100 TB, so keep extracted text instead (say 10 KB per page, about 10 TB). If a fetch averages 0.5 seconds, Little's law gives 386 × 0.5 ≈ 193 fetches in flight: a few hundred workers or async connections.

Seen-set: 1 billion URLs exactly, at 32 bytes each with overhead, is about 32 GB. A Bloom filter at 1% false positives needs about 9.6 bits per URL, so about 1.2 GB. That gap is why the Bloom filter is in the design.

Freshness budget: re-crawling 360,000 hot pages hourly costs 360,000 / 3,600 = 100 pages per second. That leaves 286 per second for new coverage, reaching 286 × 2,592,000 ≈ 741 million pages in 30 days, not 1 billion. Freshness is not free; say which side you are buying.

### The frontier: priority first, politeness always

A FIFO queue treats a homepage and a forgotten footer link as equals. A real frontier scores URLs by importance of the linking page, change rate, depth from a seed, and waiting time. High score goes first; prioritization decides what your 386 pages per second buy.

Politeness overrides priority. Each host gets a minimum gap between requests, from `robots.txt` crawl-delay where offered or your own default: wait = max(0, lastFetch + delay − now). A common shape is priority front queues feeding per-host back queues, each released only when its host timer allows. Hash by hostname so all URLs for one host reach the same back queue; otherwise two workers each think the host is free and together break the delay.

Politeness also caps a big host. At one request every 5 seconds, its 1 million pages need 5,000,000 seconds, about 58 days. Extra workers cannot fix that: accept partial coverage, ask for a higher rate, or use its sitemap to pick pages that matter.

### robots.txt, DNS, and quiet bottlenecks

`robots.txt` says which paths crawlers may fetch. Fetch it once per host, cache it (a day is a common TTL), and check it before scheduling. Honest details: crawl-delay is a widely honoured extension, not part of the core robots standard, and robots rules are a convention, not access control. If `robots.txt` returns a server error, back off and retry later instead of assuming everything is allowed.

DNS can quietly bottleneck: every new host needs a lookup, and one shared resolver or no caching turns 386 fetches per second into a resolver queue. Cache answers per host for their TTL, run local resolver caches near fetchers, prefetch names for hosts near the front, and reuse connections where politeness allows so TLS handshakes do not repeat per page.

### Dedup: seen-set, Bloom filter, content copies

Normalize before checking the seen-set: lowercase the host, drop the fragment, sort query parameters, remove tracking parameters. `Example.com/a#top` and `example.com/a` are one page with two name tags.

A Bloom filter has one-sided error. "No" is certain: the URL is new. "Yes" means probably seen; at 1% false positives, about 1 in 100 new URLs is wrongly skipped, losing coverage. Either accept that loss for the memory saving, or verify Bloom positives against an exact store on disk, paying a lookup only for positives. Pick by whether coverage or simplicity matters more, and say so.

URL dedup is not content dedup. The same article under ten URLs passes the seen-set ten times. A content hash catches exact copies; near-duplicate detection (shingling, SimHash) catches lightly edited ones.

### Trap URLs, freshness, and coverage

Some sites generate endless URLs: a calendar with a "next day" link forever, session ids in every link, filter pages in every combination. Each URL is new, so the seen-set never saves you, and junk fills the frontier while real pages wait. Layered defences: maximum depth, per-host page cap, URL-length and parameter limits, pattern detection (many URLs differing only in one number), and dropping session or tracking parameters. Watch per-host yield: if 10,000 fetches produced almost nothing useful, slow that host or stop.

A news homepage changes every minute; a 2015 blog post may never change. Estimate each page's change rate from history and schedule fast changers sooner. Sitemap last-modified dates help where provided, as hints, not truth. Name your budget split.

### Trade-offs in one table

| Row | FIFO, exact seen-set | Priority frontier, Bloom dedup | Aggressive, no politeness |
| --- | --- | --- | --- |
| How it works | Discovery order; store every URL hash | Score URLs; per-host back queues; Bloom first | Many workers fetch anything at once |
| Coverage quality | Poor: budget spent on junk early | Best use of a fixed budget | Fast, until hosts block you |
| Memory | About 32 GB for 1 billion URLs | About 1.2 GB at 1% false positives | Same seen-set problem, plus bans |
| Main risk | Important pages wait behind trivia | About 1% of new URLs skipped unless verified | IP bans, overloaded small sites |
| When to use | Small single-site crawls | Web-scale or multi-site crawling | Almost never on others' sites |

Which one should you pick? The priority frontier with politeness and Bloom dedup, verifying positives exactly only if losing about 1% of new pages is unacceptable.

### Failure modes and mitigations

A host slows or returns many 5xx errors: back it off exponentially and do not let its retries crowd out healthy hosts. A fetcher dies: frontier entries need leases or acknowledgements so its URLs return to the queue. The frontier grows unbounded: cap it, drop low-score URLs, store it on disk or in a queue system. A poison page (huge file, endless redirects, decompression bomb) pins a worker: enforce size, redirect, and timeout limits. If the indexer falls behind, slow crawling rather than piling up unindexed pages; the pipelines need backpressure between them.

## Example

Walk one URL through: a seed links to `news.example.com/x`. It is normalized, the Bloom filter says "new", the frontier scores it, and the host's back queue holds it until the politeness timer allows. The fetcher checks cached `robots.txt`, resolves DNS from cache, fetches, and the parser extracts text and links. Links loop back through normalization and dedup; text goes to the indexer.

For search, `sharding` might appear in documents 2, 5, 5, 9 before merging: document 5 mentions it twice. The index stores one entry per document with term frequency, so unique documents are 2, 5, 9, and document 5's frequency of 2 still helps ranking. A query reads that list; it never touches the frontier.

The first program is the frontier decision: priority order, a robots-disallowed URL, and politeness waits. Guess the fetch order first.

```java FrontierDemo.java run
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

// Frontier: highest score first, but robots and politeness can veto.
public class FrontierDemo {
    record Url(String host, String path, int score) {}

    public static void main(String[] args) {
        List<Url> frontier = new ArrayList<>(List.of(
                new Url("shop.example.com", "/private", 95),
                new Url("docs.example.org", "/a", 90),
                new Url("news.example.com", "/x", 80),
                new Url("docs.example.org", "/b", 70),
                new Url("blog.example.org", "/p", 60)));
        frontier.sort(Comparator.comparingInt(Url::score).reversed());

        Map<String, Long> lastFetch = Map.of("docs.example.org", 10L, "news.example.com", 0L);
        Map<String, Long> delay = Map.of("docs.example.org", 5L, "news.example.com", 2L);
        long now = 12;
        int fetched = 0;
        int waiting = 0;

        for (Url url : frontier) {
            if (url.path().equals("/private")) {
                System.out.println("SKIP robots " + url.host() + url.path());
                continue;
            }
            long wait = Math.max(0,
                    lastFetch.getOrDefault(url.host(), -100L)
                            + delay.getOrDefault(url.host(), 1L) - now);
            if (wait > 0) {
                waiting++;
                System.out.println("WAIT " + wait + "s " + url.host() + url.path());
            } else {
                fetched++;
                System.out.println("FETCH " + url.host() + url.path());
            }
        }
        System.out.println("fetched: " + fetched + ", waiting: " + waiting);
    }
}
```

**Expected output**

```output
SKIP robots shop.example.com/private
WAIT 3s docs.example.org/a
FETCH news.example.com/x
WAIT 3s docs.example.org/b
FETCH blog.example.org/p
fetched: 2, waiting: 2
```

The second program is a 32-bit Bloom filter with 3 hash functions, deliberately overloaded so a false positive appears. Guess which test lies.

```java BloomSeenDemo.java run
// Bloom filter: "no" is certain, "yes" is only probable.
public class BloomSeenDemo {
    static final int SIZE = 32;
    static final boolean[] BITS = new boolean[SIZE];

    static int position(String url, int seed) {
        int hash = seed;
        for (int i = 0; i < url.length(); i++) {
            hash = hash * 31 + url.charAt(i);
        }
        hash ^= hash >>> 16; // mix high bits into low bits
        return (hash & Integer.MAX_VALUE) % SIZE;
    }

    static void add(String url) {
        for (int i = 0; i < 3; i++) {
            BITS[position(url, 17 + i * 101)] = true;
        }
    }

    static boolean maybeSeen(String url) {
        for (int i = 0; i < 3; i++) {
            if (!BITS[position(url, 17 + i * 101)]) {
                return false; // one unset bit: definitely new
            }
        }
        return true; // all set: seen, or a false positive
    }

    public static void main(String[] args) {
        add("example.com/a");
        add("example.com/b");
        add("news.com/x");
        System.out.println("example.com/a maybeSeen=" + maybeSeen("example.com/a"));
        System.out.println("example.com/c maybeSeen=" + maybeSeen("example.com/c"));
        System.out.println("blog.com/3 maybeSeen=" + maybeSeen("blog.com/3")
                + " (never inserted)");
    }
}
```

**Expected output**

```output
example.com/a maybeSeen=true
example.com/c maybeSeen=false
blog.com/3 maybeSeen=true (never inserted)
```

## Dry run

Sorting by score puts `shop.example.com/private` (95) first, but robots disallows it: priority does not override permission. `docs.example.org/a` (90) waits max(0, 10 + 5 − 12) = 3 seconds. `news.example.com/x` (80) last fetched at 0 with delay 2, so its wait is 0 and it fetches. `docs.example.org/b` (70) shares the docs host timer, so it also waits 3 seconds: one timer per host, not per URL. `blog.example.org/p` (60) was never fetched, so it fetches. Totals: 2 fetched, 2 waiting, 1 skipped.

Inserting three URLs sets 9 of the 32 Bloom bits. `example.com/a` finds its bits set: maybe-seen, correctly. `example.com/c` finds an unset bit: certainly new. `blog.com/3` was never inserted, yet all its bits are set by others: a false positive. Production sizing near 9.6 bits per URL makes this happen to about 1% of new URLs, not constantly as in this toy.

## Common mistakes

- One global queue with no per-host timer, so workers hit one small site together and get banned.
- Checking `robots.txt` after fetching, or refetching it per URL instead of caching per host.
- Trusting a Bloom "yes" as proof and silently losing new pages, without naming the false-positive rate.
- No trap defences, so calendar and session-id URLs fill the frontier while real pages starve.
- Spending all budget on coverage and going stale, or re-crawling everything and discovering nothing.
- Mixing frontier and index into one structure, so queries compete with crawl work.

## Summary

- **Two pipelines.** Frontier, fetchers, and dedup collect pages in the background; the inverted index answers from postings, like documents 2, 5, 9 for one word.
- **Budget math.** One billion pages in 30 days is about 386 pages per second; hourly re-crawling 360,000 hot pages spends 100, leaving about 741 million pages of new coverage.
- **Priority plus politeness.** Score URLs so important pages go first, but per-host timers and `robots.txt` can veto: wait = max(0, lastFetch + delay − now).
- **Dedup at scale.** Normalization plus a Bloom filter, about 1.2 GB for 1 billion URLs at 1% false positives, replaces a roughly 32 GB exact set.
- **Traps and freshness.** Depth limits, per-host caps, and pattern detection stop infinite URL spaces; change-rate scheduling splits budget between fresh and new.

Next, the payment-system chapter applies the same care about duplicates to money, where a repeated request must never charge twice.

## Practice

1. Crawl 600 million pages in 20 days. What sustained rate do you need, and how many fetches are in flight if each averages 0.4 seconds?

:::answer
20 days is 1,728,000 seconds. Rate = 600,000,000 / 1,728,000 ≈ 347 pages per second. In flight = 347 × 0.4 ≈ 139 fetches; provision a few hundred for headroom.
:::

2. A host allows one request every 2 seconds and has 400,000 pages you want. How long does it take, and what are two honest options?

:::answer
400,000 × 2 = 800,000 seconds, about 9.3 days. Crawl only its most important pages, for example from its sitemap, or ask for a higher rate. More workers do not help; politeness is the limit.
:::

3. A Bloom filter holds 2 billion URLs at 1% false positives. How much memory, and how many of 10 million new URLs checked are wrongly skipped if you trust every "yes"?

:::answer
2 billion × 9.6 bits ≈ 2.4 GB. About 1% of 10 million, roughly 100,000 new URLs, are false positives and skipped unless positives are verified exactly.
:::

4. A calendar generates a new URL for every future date, each linking to the next. Name three defences, and why the seen-set alone cannot save you.

:::answer
Maximum depth, per-host page cap, and pattern detection for URLs differing only in a date or number. The seen-set cannot help because every calendar URL is genuinely new; only budget and pattern rules stop the trap.
:::

## Interview Q&A

:::qa
How do you decide which URL the crawler fetches next?
---
Say: "The frontier scores URLs by importance, change rate, and depth, so valuable pages go first. Politeness overrides score: each host has a timer, and its URLs wait until lastFetch plus delay. Priority front queues feed per-host back queues, hashed by hostname."
:::

:::qa
How do distributed workers avoid hammering one host?
---
Say: "All URLs for one hostname go to the same frontier partition, so one place owns that host's timer and robots rules. The wait is max of zero and lastFetch plus delay minus now. Without host partitioning, two workers together break the delay."
:::

:::qa
Bloom filter or exact seen-set for URL dedup?
---
Say: "For 1 billion URLs, an exact set is roughly 32 GB at 32 bytes each; a Bloom filter at 1% false positives is about 1.2 GB. A Bloom no is certain, but a yes can wrongly skip a new page, so I accept that loss or verify positives exactly."
:::

:::qa
How do you stop crawler traps and infinite URL spaces?
---
Say: "Depth limits, per-host page caps, URL and parameter limits, and pattern detection for URLs differing only in a date or id. I watch per-host yield and slow down junk hosts. Dedup alone cannot help, because trap URLs are each genuinely new."
:::

:::qa
Freshness or coverage: how do you split the crawl budget?
---
Say: "I estimate change rate and re-crawl fast changers sooner. At 386 pages per second, hourly re-crawling 360,000 hot pages costs 100 per second and cuts new coverage to about 741 million pages in 30 days. I name the split instead of promising both."
:::

:::qa
What breaks first at web scale besides bandwidth?
---
Say: "DNS, if every fetch does an uncached lookup through one resolver, so I cache answers per host and run local resolver caches. Then frontier growth and trap URLs, capped by score-based dropping and per-host limits. Slow hosts need backoff so retries do not crowd out healthy hosts."
:::

## Problems

Official references:

1. [Robots Exclusion Protocol (RFC 9309)](https://www.rfc-editor.org/rfc/rfc9309.html)
2. [PostgreSQL Full-Text Search](https://www.postgresql.org/docs/current/textsearch.html)
3. [PostgreSQL GIN indexes](https://www.postgresql.org/docs/current/gin.html)
4. [Redis Bloom filters](https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/)
5. [HTTP caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)
6. [AWS OpenSearch Service overview](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html)

---
title: "Search and web crawler"
slug: search-crawler
section: system-design
description: "Polite URL frontier, Bloom-filter dedup aur inverted index: 1 billion pages 30 din mein, lagbhag 386 pages per second, bina kisi host ko hammer kiye."
tags: ["crawler", "frontier", "inverted-index", "bloom-filter"]
code: java
interview:
  prompt: "You need to crawl and index 1B web pages without DDoSing small sites or re-crawling duplicates. In 90 seconds: how do you design the frontier and dedupe pipeline?"
  junior: "We use BFS from seed URLs with multiple worker threads and store downloaded HTML in a database. Before fetching a URL, we check if it is already in our database."
  senior: "Split the URL frontier into per-host queues with a politeness delay (>=1s/host) and priority score, separate from DNS-cached async fetchers. Dedupe URLs with a Bloom filter + disk hash set and content with SimHash/MD5 fingerprints, capping depth and redirects (max 5) to block infinite crawler traps."
---

## Why it matters

Jo librarian har sawal par har shelf tak bhaagta hai, woh dheema hota hai, aur jo ek hi author ke darwaze par har second knock karta hai, woh ban ho jaata hai. Search system dono se bachta hai: crawler peeche pages ikattha karta hai, aur index taiyaar catalogue se jawab deta hai.

Yeh alagav na ho toh query dheemi hogi aur laparwah crawler chhoti site overload karega. Interviewer agla URL chunna, politeness aur duplicate rokna sunna chahta hai. Asli job mein yeh site search aur link checker mein dikhta hai.

## Definition

Web crawler pages fetch karta hai, unke links nikaalta hai, aur yahi dohraata hai. Search engine usme inverted index jodta hai: har word se un documents ki list, jinme woh word hai, taaki query har page scan karne ki jagah chhoti list padhe. Hisse hain: seed URLs, URL frontier (fetch ke intezaar wali queue), fetchers, parser, dekhe hue URLs ka seen-set, aur postings likhne wala indexer. Posting matlab document id, word kitni baar aaya, aur kabhi positions.

### Requirements pehle

Functional: seeds se shuru karo, links se naye URLs dhoondho, fetch karke text nikaalo, index se keyword queries ka jawab do, `robots.txt` ka paalan karo, aur tez badalne wale pages jaldi dobara crawl karo. Non-functional: 1 billion pages 30 din mein, kisi host ko hammer nahi, duplicates ya ant-heen generated URLs par budget barbaad nahi, aur search latency kam. Freshness aur coverage ek-doosre se takraate hain: har re-crawl woh budget khaata hai jo naya page dhoondh sakta tha.

### Estimation, hisaab ke saath

Throughput: 1,000,000,000 / (30 × 86,400) = 1,000,000,000 / 2,592,000 ≈ 386 pages per second, lagataar. Average se zyada rakho; hosts fail aur dheeme hote hain.

Ek page 100 KB maano toh bandwidth 386 × 100 KB ≈ 38.6 MB per second hai. Raw pages 100 TB honge, isliye extracted text rakho (10 KB per page, lagbhag 10 TB). Fetch average 0.5 second le toh 386 × 0.5 ≈ 193 fetches ek saath chalenge.

Seen-set: 1 billion URLs exact rakho toh 32 bytes per entry par lagbhag 32 GB. Bloom filter 1% false positives par lagbhag 9.6 bits per URL leta hai, matlab lagbhag 1.2 GB. Yahi farq Bloom filter ko design mein laata hai.

Freshness ka budget: 360,000 hot pages har ghante re-crawl karna 360,000 / 3,600 = 100 pages per second khaata hai. Nayi coverage ke liye 286 per second bachte hain, jo 30 din mein 286 × 2,592,000 ≈ 741 million pages hai, 1 billion nahi. Freshness muft nahi hai; bolo kaunsi taraf kharid rahe ho.

### Frontier: priority pehle, politeness hamesha

FIFO queue homepage aur bhoole hue footer link ko barabar maanti hai. Asli frontier URLs ko score deta hai: link dene wale page ki importance, badlav ki raftaar, seed se depth, aur intezaar ka time. Zyada score pehle; prioritization tay karti hai ki 386 pages per second kya kharidenge.

Politeness priority ko hara deti hai. Har host ko requests ke beech minimum gap milta hai, `robots.txt` ke crawl-delay se jahan mile, warna apne default se: wait = max(0, lastFetch + delay − now). Aam shape hai priority front queues aur per-host back queues; back queue tabhi khulti hai jab host ka timer ijazat de. Hostname par hash karo taaki ek host ke saare URLs ek hi back queue mein jaayein; warna do workers dono sochenge host free hai aur milkar delay tod denge.

Politeness bade host ko bhi rok ti hai: har 5 second mein ek request par 1 million pages ko lagbhag 58 din lagenge. Partial coverage maano, zyada rate maango, ya sitemap se important pages chuno.

### robots.txt, DNS aur chhupe bottlenecks

`robots.txt` batata hai crawler kaun se paths fetch kar sakta hai. Har host se ek baar lo, cache karo (ek din ka TTL aam hai), aur schedule karne se pehle check karo. Do imaandaar baatein: crawl-delay ek aam taur par maana jaane wala extension hai, core robots standard ka hissa nahi, aur robots rules ek convention hain, access control nahi. `robots.txt` server error de toh back off karke baad mein try karo; yeh mat maano ki sab allowed hai.

DNS chupchaap bottleneck ban sakta hai: ek shared resolver ya bina cache ke 386 fetches per second usi ki queue ban jaayenge. Jawab per host cache karo, local resolver cache rakho, naam pehle resolve karo, connection reuse karo.

### Dedup: seen-set, Bloom filter, content copies

Seen-set check se pehle URL normalize karo: host lowercase, fragment hatao, query parameters sort karo, tracking parameters hatao. `Example.com/a#top` aur `example.com/a` ek hi page hai, do name tags ke saath.

Bloom filter ki galti ek-tarfa hai: "no" pakka naya, "yes" shayad dekha. 1% false positives par har 100 naye URLs mein lagbhag 1 chhootega. Yeh nuksaan maano, ya positives ko exact store se verify karo.

URL dedup content dedup nahi hai: ek article das URLs par das baar guzrega. Content hash exact copies aur near-duplicate detection (SimHash) halki badli copies pakadta hai.

### Trap URLs, freshness aur coverage

Kuch sites ant-heen URLs banaati hain: hamesha "next day" wala calendar, session ids, filter combinations. Har URL naya hai, seen-set nahi bachaayega. Bachaav: maximum depth, per-host cap, parameter limits, pattern detection, aur kam yield wale host ko dheema karna.

News homepage har minute badalta hai; purana blog post shayad kabhi na badle. Badlav ki raftaar itihaas se andaaza lagao, tez badalne walon ko jaldi schedule karo, aur budget split bolo.

### Trade-offs ek table mein

| Row | FIFO, exact seen-set | Priority frontier, Bloom dedup | Aggressive, bina politeness |
| --- | --- | --- | --- |
| Kaise kaam karta hai | Discovery order; har URL hash store | URLs ko score; per-host back queues; pehle Bloom | Bahut workers kuch bhi ek saath fetch karein |
| Coverage quality | Kharab: budget pehle kachre par | Fixed budget ka sabse achha istemaal | Tez, jab tak hosts block na karein |
| Memory | 1 billion URLs par lagbhag 32 GB | 1% false positives par lagbhag 1.2 GB | Wahi seen-set dikkat, upar se bans |
| Asli risk | Important pages trivia ke peeche | Lagbhag 1% naye URLs chhootein, jab tak verify na karo | IP bans, chhoti sites overload |
| Kab use karein | Chhote single-site crawls | Web-scale ya multi-site crawling | Doosron ki sites par lagbhag kabhi nahi |

Kaunsa chunein? Priority frontier politeness aur Bloom dedup ke saath; positives exact verify tabhi karo jab lagbhag 1% naye pages khona manzoor na ho.

### Failure modes aur bachaav

Host dheema ho ya 5xx de: exponentially back off karo. Fetcher mare toh lease se uske URLs queue mein wapas aayein. Frontier par cap lagao, kam score girao. Poison page ke liye size, redirect, timeout limits rakho. Indexer peeche ho toh crawling dheemi karo; backpressure chahiye.

## Example

Seed `news.example.com/x` ko link karta hai: normalize, Bloom "naya", frontier score, back queue politeness timer tak rokti hai. Fetcher cached `robots.txt` aur DNS cache se fetch karta hai; parser text indexer ko aur links dedup se wapas bhejta hai.

Search ke liye `sharding` merge se pehle documents 2, 5, 5, 9 mein ho sakta hai: document 5 mein woh do baar aaya. Index har document ki ek entry term frequency ke saath rakhta hai, isliye unique documents 2, 5, 9 hain, aur document 5 ki frequency 2 ranking mein phir bhi kaam aati hai. Query wahi list padhti hai; frontier ko chhooti hi nahi.

Pehla program frontier ka faisla hai: priority order, robots se roka URL, aur politeness waits. Pehle fetch order ka andaaza lagao.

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

Doosra program 32-bit Bloom filter hai, 3 hash functions ke saath, jaan-boojhkar overloaded taaki false positive dikhe. Andaaza lagao kaunsa test jhooth bolega.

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

Score se sort karne par `shop.example.com/private` (95) pehle aata hai, lekin robots use rokta hai: priority permission ko nahi haraati. `docs.example.org/a` (90) max(0, 10 + 5 − 12) = 3 seconds rukta hai. `news.example.com/x` (80) aakhri baar 0 par fetch hua tha, delay 2 hai, isliye wait 0 aur woh fetch hota hai. `docs.example.org/b` (70) docs host ka wahi timer saajha karta hai, isliye woh bhi 3 seconds rukta hai: timer per host hai, per URL nahi. `blog.example.org/p` (60) kabhi fetch nahi hua, isliye fetch hota hai. Kul: 2 fetched, 2 waiting, 1 skipped.

Teen URLs daalne se 32 Bloom bits mein se 9 set hote hain. `example.com/a` ko apne bits set milte hain: maybe-seen, sahi. `example.com/c` ko ek unset bit milta hai: pakka naya. `blog.com/3` kabhi daala hi nahi gaya, phir bhi uske saare bits doosron ne set kar diye: false positive. Production mein lagbhag 9.6 bits per URL ka size yeh lagbhag 1% naye URLs ke saath karta hai, is khilone ki tarah lagataar nahi.

## Common mistakes

- Ek global queue bina per-host timer ke, jisse workers ek chhoti site par ek saath toot padte hain aur ban hote hain.
- `robots.txt` fetch ke baad check karna, ya har URL par dobara laana, per host cache karne ki jagah.
- Bloom ke "yes" ko saboot maan lena aur chupchaap naye pages khona, false-positive rate bole bina.
- Trap bachaav na hona, jisse calendar aur session-id URLs frontier bhar dein aur asli pages bhooke rahein.
- Saara budget coverage par lagakar stale ho jaana, ya sab re-crawl karke kuch naya na dhoondhna.
- Frontier aur index ko ek hi structure bana dena, jisse queries crawl kaam se takraayein.

## Summary

- **Do pipelines.** Frontier, fetchers aur dedup peeche pages ikattha karte hain; inverted index postings se jawab deta hai, jaise ek word ke liye documents 2, 5, 9.
- **Budget ka hisaab.** 1 billion pages 30 din mein matlab lagbhag 386 pages per second; 360,000 hot pages har ghante re-crawl karna 100 khaata hai aur nayi coverage lagbhag 741 million pages reh jaati hai.
- **Priority aur politeness.** URLs ko score do taaki important pages pehle jaayein, lekin per-host timer aur `robots.txt` rok sakte hain: wait = max(0, lastFetch + delay − now).
- **Bade scale par dedup.** Normalization aur Bloom filter, 1 billion URLs par 1% false positives ke saath lagbhag 1.2 GB, lagbhag 32 GB ke exact set ki jagah leta hai.
- **Traps aur freshness.** Depth limits, per-host caps aur pattern detection ant-heen URL spaces rokte hain; badlav ki raftaar budget ko fresh aur naye mein baant ti hai.

Agla chapter payment-system hai, jahan duplicates ki yahi savdhani paise par lagti hai: dohraai request kabhi do baar charge na kare.

## Practice

1. 600 million pages 20 din mein crawl karo. Kitni sustained rate chahiye, aur har fetch average 0.4 second le toh kitne fetches ek saath chalenge?

:::answer
20 din matlab 1,728,000 seconds. Rate = 600,000,000 / 1,728,000 ≈ 347 pages per second. Ek saath fetches = 347 × 0.4 ≈ 139; headroom ke liye kuch sau rakho.
:::

2. Ek host har 2 second mein ek request deta hai aur uske 400,000 pages chahiye. Kitna time lagega, aur do imaandaar options kya hain?

:::answer
400,000 × 2 = 800,000 seconds, lagbhag 9.3 din. Sirf important pages crawl karo, jaise sitemap se, ya zyada rate maango. Zyada workers kaam nahi karenge; limit politeness hai.
:::

3. Bloom filter mein 2 billion URLs hain, 1% false positives par. Memory kitni, aur 10 million naye URLs check karne par har "yes" par bharosa karo toh kitne galti se chhootenge?

:::answer
2 billion × 9.6 bits ≈ 2.4 GB. 10 million ka lagbhag 1%, karib 100,000 naye URLs, false positives honge aur chhoot jaayenge, jab tak positives exact verify na karo.
:::

4. Calendar har aane wali date ke liye naya URL banaata hai, har page agle se link hai. Teen bachaav batao, aur seen-set akela kyun nahi bacha sakta?

:::answer
Maximum depth, per-host page cap, aur sirf date ya number mein alag URLs ke liye pattern detection. Seen-set madad nahi kar sakta kyunki har calendar URL sach mein naya hai; trap ko sirf budget aur pattern rules rokte hain.
:::

## Interview Q&A

:::qa
Crawler agla URL kaun sa fetch karega, yeh kaise tay karte ho?
---
Bolo: "Frontier URLs ko importance, badlav ki raftaar aur depth se score deta hai, taaki keemti pages pehle jaayein. Politeness score ko hara deti hai: har host ka timer hai, aur uske URLs lastFetch plus delay tak rukte hain. Priority front queues per-host back queues ko khilaati hain, hostname par hash karke."
:::

:::qa
Distributed workers ek host ko hammer karne se kaise bachte hain?
---
Bolo: "Ek hostname ke saare URLs ek hi frontier partition mein jaate hain, isliye us host ka timer aur robots rules ek hi jagah rehte hain. Wait hai max of zero aur lastFetch plus delay minus now. Host partitioning na ho toh do workers milkar delay tod denge."
:::

:::qa
URL dedup ke liye Bloom filter ya exact seen-set?
---
Bolo: "1 billion URLs par exact set 32 bytes per entry se lagbhag 32 GB hai; Bloom filter 1% false positives par lagbhag 1.2 GB. Bloom ka no pakka hai, lekin yes naya page galti se chhod sakta hai, isliye main woh nuksaan maanta hoon ya positives exact verify karta hoon."
:::

:::qa
Crawler traps aur ant-heen URL spaces kaise rokte ho?
---
Bolo: "Depth limits, per-host page caps, URL aur parameter limits, aur sirf date ya id mein alag URLs ke liye pattern detection. Main per-host yield dekhta hoon aur kachra hosts ko dheema karta hoon. Dedup akela madad nahi kar sakta, kyunki trap URLs har ek sach mein naya hota hai."
:::

:::qa
Freshness ya coverage: crawl budget kaise baant te ho?
---
Bolo: "Main badlav ki raftaar andaaza lagakar tez badalne walon ko jaldi re-crawl karta hoon. 386 pages per second par 360,000 hot pages har ghante re-crawl karna 100 per second khaata hai aur nayi coverage 30 din mein lagbhag 741 million pages reh jaati hai. Main dono ka vaada karne ki jagah split bolta hoon."
:::

:::qa
Web scale par bandwidth ke alawa sabse pehle kya tootta hai?
---
Bolo: "DNS, agar har fetch ek resolver se bina cache lookup kare, isliye main jawab per host cache karta hoon aur local resolver caches chalata hoon. Phir frontier growth aur trap URLs, jinhe score-based dropping aur per-host limits se rokta hoon. Dheeme hosts ko backoff chahiye taaki retries healthy hosts ko na dabayein."
:::

## Problems

Official references:

1. [Robots Exclusion Protocol (RFC 9309)](https://www.rfc-editor.org/rfc/rfc9309.html)
2. [PostgreSQL Full-Text Search](https://www.postgresql.org/docs/current/textsearch.html)
3. [PostgreSQL GIN indexes](https://www.postgresql.org/docs/current/gin.html)
4. [Redis Bloom filters](https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/)
5. [HTTP caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)
6. [AWS OpenSearch Service overview](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html)

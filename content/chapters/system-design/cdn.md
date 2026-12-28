---
title: "Content delivery network"
slug: cdn
section: system-design
description: "Edge caching, TTL aur stale-while-revalidate, cache-key design, origin shielding, signed URLs, purge ki limits, aur bandwidth ka hisaab."
tags: ["cdn","edge","origin"]
code: java
interview:
  prompt: "Images are served from one origin to users worldwide and it is saturating. In 90 seconds: what goes on the CDN, how do you key and expire it, and what must never be cached at the edge?"
  junior: "I will put all responses on a CDN with a long TTL so users get fast replies. If content changes we can purge the cache, and private pages will also load faster."
  senior: "Cache static and public dynamic content at the edge, mark private responses private, no-store, and build the cache key from only response-changing inputs like language, not tracking parameters. A 250 KB image at 8,000 requests per second with a 95% hit ratio sends only 400 requests per second, about 100 MB/s, to the origin instead of roughly 2 GB/s, and a nearby PoP answers in about 15 ms versus 180 ms. Purge is not instant, so hashed filenames and stale-while-revalidate guard freshness and origin stampedes."
---

## Why it matters

Ek mithaas ki dukaan ki kitchen ek hoti hai, lekin counters har sheher mein hote hain taaki graahak ek dabbe ke liye desh na ghume. CDN wahi counters hain: copies users ke paas, aur kitchen — origin — par tabhi jaate hain jab counter khaali ho.

CDN na ho toh har image door origin se aati hai, isliye latency aur origin bandwidth har user ke saath badhte hain. Laparwah CDN ek user ka private page doosre ko serve kar sakta hai. Interviewer dono chahta hai: edge origin ko kaise bachaata hai, aur private content surakshit kaise rehta hai. Asli job mein yeh images, JS bundles, videos aur public API responses par dikhta hai.

## Definition

CDN (content delivery network) edge servers ka network hai, jinhein PoPs (points of presence) kehte hain, jo content ki copies users ke paas cache karke origin ko chhue bina serve karte hain.

Origin source of truth hai: tumhara app server ya object store. Hit matlab edge ke paas fresh copy thi aur origin par koi request nahi gayi. Miss matlab edge ne origin se fetch kiya, user ko serve kiya, aur agle user ke liye copy store kar li. TTL (time-to-live) batata hai copy kitni der fresh rahegi.

Chhota example: hero image maangne wala pehla Mumbai user miss hokar origin ka wait karta hai; agle hazaar Mumbai users edge copy par hit hote hain.

### Static, dynamic aur private content

| Row | Static assets | Cacheable dynamic | Private ya personalized |
| --- | --- | --- | --- |
| Examples | Images, JS/CSS bundles, fonts, videos | Public product page, menu JSON, price list | Profile, orders, dashboard, login wala kuch bhi |
| Cache rule | `public`, lamba TTL, hashed filename ke saath `immutable` | `public` chhote TTL ke saath, ya sirf CDN ke liye `s-maxage` | `private, no-store`; shared edge ise store na kare |
| Cache key | Host + path; naam mein hash hi version hai | Host + path + sirf woh query hisse jo response badalte hain | Koi shared key nahi; edge cache bypass karo |
| Freshness plan | Naya deploy, naya hashed URL; purge ki zaroorat nahi | Chhota TTL aur stale-while-revalidate | Hamesha origin se, ya bahut chhota private browser cache |
| Mukhya risk | Bina version wale naam par lamba TTL purana code serve karta hai | TTL window ke andar stale price | Ek user ka page doosre user ko leak hona |

Kaunsa rule chunein? Pehle har route classify karo; zyadaatar incidents yahi galti hote hain.

### Cache key, TTL aur stale-while-revalidate

Cache key tay karti hai kaun si requests ek cached copy share karengi: aam taur par host + path, aur chune hue query parameters aur headers. Jo parameter response badalta hai, jaise `lang=hi` banam `lang=en`, key se bahar raha toh pehle cache hui language sabko serve hogi. Jo tracking parameter kuch nahi badalta, jaise `utm_source`, key mein raha toh har campaign value alag copy banayegi aur hit ratio gir jaayega. Cookies bhi wahi jaal hain: saari cookies key mein daalne se lagbhag har request unique ho jaati hai, jabki response badalne wali cookie ignore karne se galat variant serve hota hai. `Vary` caches ko batata hai response kin headers par depend karta hai, jaise `Accept-Encoding`.

TTL freshness ki ghadi hai. `max-age` browsers aur shared caches dono par lagta hai; `s-maxage` shared caches, jaise CDN, ke liye use override karta hai, isliye edge copy ek ghanta rakh sakta hai jabki browsers ek minute rakhein. Stale-while-revalidate expiry ko naram karta hai: TTL ke baad grace window ke andar edge stale copy turant serve karke background mein refresh karta hai, isliye users origin ka wait nahi karte. Sauda imaandaar hai: us window mein users ko pichhla version dikh sakta hai, isliye yeh menu ya product list ke liye hai, balance ya seat count ke liye nahi.

### Invalidation ki limits, shielding aur signed URLs

Purge har PoP ko copy girane ko kehta hai, lekin purge ko sab tak propagate hona padta hai. Ismein samay lagta hai — aam taur par seconds, kabhi zyada — aur jab tak woh land na ho, kuch PoPs purani copy serve karte rehte hain. Purge turant wala global delete nahi hai. Static assets ke liye uski zaroorat hi hata do: filename mein content hash daalo, jaise `/app.8f3a2c.js`, saal bhar ka immutable TTL do, aur har deploy ko naya URL publish karne do.

Origin shielding PoPs aur origin ke beech ek mid-tier cache rakhta hai. Jab bahut saare PoPs ek hi asset par ek saath miss hote hain, shield un misses ko ek origin fetch mein collapse karke result share kar deta hai.

Signed URL private object ko samay-seemit access deta hai: URL mein expiry aur signature hota hai jise edge verify karta hai. Yeh paid downloads aur private videos ke kaam aata hai. Link jiske paas hai woh expiry tak use kar sakta hai, isliye expiry chhoti rakho; leak hua link wait kiye ya key rotate kiye bina un-share nahi hota.

### Anycast banam DNS routing

Users ko pehle paas wale PoP tak pahunchna hota hai. DNS routing mein DNS jawab har user ko location aur load dekhkar chune PoP ki taraf bhejta hai, lekin cached jawabon ki wajah se badlav dheeme failte hain. Anycast mein bahut saare PoPs ek hi IP announce karte hain aur network routing paas wala chunti hai, failover tez hota hai lekin control kam seedha hota hai. Dono haal mein routing PoP chunti hai; cache key aur TTL tay karte hain woh kya serve kar sakta hai.

### Failure modes aur ilaaj

Jo purge abhi propagate nahi hua, woh kuch PoPs se stale content aur kuch se fresh serve karta hai, isliye users ko mixed versions dikhte hain. Ilaaj: static assets ke liye hashed filenames, dynamic content ke liye chhote TTL, aur aisa flow kabhi mat banao jise turant global delete chahiye ho.

Galat cache key cache ko poison karti hai: shared key ke neeche store hua personalized ya galat-language response sabko serve hota hai. Ilaaj: routes classify karo, private responses par `private, no-store` lagao, response badalne wale parameters key mein rakho, aur tracking parameters bahar rakho.

Cold cache ya viral asset PoPs ko ek saath miss karke origin par stampede karta hai. Ilaaj: shielding, stale-while-revalidate, pre-warming.

Origin outage kuch had tak chhup jaata hai: fresh aur stale copies serve hoti rehti hain, lekin uncached aur private requests fail hoti hain. CDN origin ko optional nahi banata.

## Example

### Estimation: bandwidth aur origin load

Maan lo 250 KB ki image har second 8,000 baar maangi jaati hai aur edge hit ratio 95% hai. Hits har second 7,600 edge se aate hain. Misses 8,000 ka 5% hain, isliye har second 400 requests origin tak jaati hain. Origin bandwidth 400 × 250 KB = 100,000 KB per second, lagbhag 100 MB/s hai, jabki edge 7,600 × 250 KB = 1,900,000 KB per second, lagbhag 1.9 GB/s serve karta hai. CDN na hota toh origin saari 8,000 × 250 KB = 2,000,000 KB per second, lagbhag 2 GB/s serve karta. Yeh decimal units aur batayi hui assumption hain, naapa hua benchmark nahi.

Latency doori ke saath chalti hai: paas wala PoP lagbhag 15 ms aur cross-region origin lagbhag 180 ms le, toh har hit lagbhag 165 ms bachaata hai.

### Code mein edge behaviour

Yeh program ek PoP ko model karta hai: cache map, simulated clock, aisi cache key jo `lang` rakhti hai lekin `utm_source` girati hai, stale-while-revalidate, private bypass, aur signed-URL expiry check. Signature check aakaar dikhane ke liye toy comparison hai; asli edge cryptographic signature verify karta hai. Pehle guess karo: kaun si requests origin tak jaati hain?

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

Doosra program dikhata hai purge turant kyun nahi hota aur origin shield kya bachaata hai. Chaar PoPs ko purge alag-alag seconds par milta hai; bees PoPs ek asset par shield ke saath aur bina miss hote hain. Guess karo second 6 par kitne PoPs abhi purani copy serve kar rahe hain.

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

Pehle program mein pehli `/menu?lang=en` request miss hoti hai, origin se menu-v1 laati hai, aur use time 0 par store karti hai. Doosri English request usi key par hit hoti hai, kyunki alag `utm_source` key ka hissa nahi hai. Hindi request alag key banati hai, isliye miss hokar alag fetch karti hai — yahi alagav English content ko Hindi users tak leak hone se rokta hai. t=70 par English copy 70 second purani hai: 60-second TTL ke paar lekin 30-second grace window ke andar, isliye edge stale menu-v1 turant serve karke background mein refresh karta hai; agli request menu-v2 par hit hoti hai. Private route edge cache ko poori tarah bypass karti hai. Signed URL t=90 par allowed hai aur t=110 par denied, kyunki woh t=100 par expire ho gaya. Origin fetches kul 4 hain: do misses, background refresh, aur private bypass.

Doosre program mein purge seconds 2, 5, 9 aur 20 par land hota hai. t=6 par sirf Mumbai aur Delhi ne use apply kiya hai, isliye Singapore aur Frankfurt abhi purani copy serve kar rahe hain: 4 mein se 2 PoPs stale hain, yahi purge ki limit chhote roop mein hai. Ek saath miss hone wale bees PoPs bina shield ke 20 origin fetches karte hain aur shield ke saath 1, isliye 19 bachte hain.

## Common mistakes

- Personalized page ko bina `private, no-store` ke shared edge par cache karna: ek user ka page doosre ko serve hota hai.
- Response badalne wala parameter, jaise `lang`, cache key se bahar chhodna, ya tracking parameters andar rakhkar hit ratio barbaad karna.
- Bina version wale filename, jaise `/app.js`, par lamba TTL lagakar ummeed karna ki purge use har jagah turant theek kar dega.
- Stale-while-revalidate ko muft ki freshness samajhna: grace window ke andar users ko pichhla version dikhta hai.
- Signed URL ko ek vyakti ke liye private samajhkar share karna: link jiske paas hai woh expiry tak use kar sakta hai.
- Maan lena ki CDN origin ko optional bana deta hai: misses, private routes aur cold content ko abhi bhi swasth origin chahiye.

## Summary

- **Edge copies, origin sach.** Hits user ke paas serve hote hain aur origin ko kabhi nahi chhute; misses fetch, serve aur store karte hain.
- **Cache se pehle classify karo.** Static assets ko hashed naam aur lambe TTL milte hain, public dynamic content ko chhota TTL, aur private content shared edge se bahar rehta hai.
- **Cache key correctness ka chunav hai.** Jo response badalta hai, jaise `lang`, andar rakho; jo nahi badalta, jaise `utm_source`, bahar rakho; header-dependent variants ke liye `Vary` use karo.
- **Purge eventual hai, turant nahi.** Propagation mein samay lagta hai, isliye hashed filenames aur TTL freshness sambhalte hain; stale-while-revalidate bandhi stale window ke badle wait khatm karta hai.
- **Shield aur sign sochkar karo.** Origin shielding bahut saare PoP misses ko ek origin fetch mein collapse karta hai, aur signed URLs link rakhne wale ko expiry tak access dete hain.

Agla chapter cache-patterns hai, jo app ki taraf lautta hai: cache kaun bharta hai, aur database kaun likhta hai.

## Practice

1. 100 KB ka asset har second 5,000 baar maanga jaata hai, edge hit ratio 90% hai. Har second kitni requests aur kitni bandwidth origin tak jaati hai?

:::answer
Misses 5,000 ka 10% hain, isliye har second 500 requests origin tak jaati hain. Origin bandwidth 500 × 100 KB = 50,000 KB per second, lagbhag 50 MB/s hai. Baaki 4,500 requests edge serve karta hai.
:::

2. Tumhara menu response `lang` se badalta hai lekin `utm_source` se nahi. Cache key mein kya hona chahiye, aur dono taraf galat chunne se kya tootta hai?

:::answer
`lang` key mein hona chahiye aur `utm_source` nahi. `lang` bahar chhodne se pehle cache hui language sabko serve hogi. `utm_source` andar rakhne se har campaign value ki alag copy banegi aur hit ratio gir jaayega.
:::

3. Ek purge chaar PoPs par 3, 8, 15 aur 40 seconds ke baad land hota hai. Second 10 par kitne PoPs abhi purani copy serve kar rahe hain?

:::answer
Do PoPs ne use apply kar liya hai (3 aur 8 seconds), isliye 15 aur 40 seconds par land hone wale PoPs abhi purani copy serve kar rahe hain: 4 mein se 2. Purge eventual hai, turant global delete nahi.
:::

4. Tees PoPs ek hi naye video thumbnail par ek saath miss hote hain. Origin shield ke saath aur bina kitne origin fetches honge?

:::answer
Bina shield ke 30 tak origin fetches honge, har missing PoP se ek. Misses collapse karne wale shield ke saath 1 origin fetch teeson ko serve karega. Shield 29 fetches bachaata hai.
:::

## Interview Q&A

:::qa
CDN invalidation turant kyun nahi hota, aur uski jagah kya karte ho?
---
Bolo: "Purge ko har PoP tak propagate hona padta hai, isliye kuch der kuch PoPs purani copy aur kuch nayi serve karte hain. Static assets ke liye main content-hashed filenames lambe immutable TTL ke saath use karta hoon, isliye deploy naya URL publish karta hai aur purge ki zaroorat nahi padti. Dynamic content ko chhota TTL milta hai."
:::

:::qa
Cache key kaise design karte ho?
---
Bolo: "Key mein woh sab hota hai jo response badalta hai, jaise language ya encoding, aur woh nahi jo nahi badalta, jaise tracking parameters. Zyada daalne se hit ratio barbaad hota hai; kam daalne se galat variant sabko serve hota hai. Private responses ko shared key milti hi nahi."
:::

:::qa
Stale-while-revalidate kya sauda karta hai?
---
Bolo: "TTL ke baad edge stale copy turant serve karke background mein refresh karta hai, isliye users origin ka wait kabhi nahi karte. Badle mein grace window ke andar users ko pichhla version dikhta hai. Main ise menus aur listings ke liye use karta hoon, balances ya seat counts ke liye nahi."
:::

:::qa
Origin shield kaun si problem hal karta hai?
---
Bolo: "Jab bahut saare PoPs ek hi asset par ek saath miss hote hain, har ek origin se fetch karega. Shield ek mid-tier cache hai jo un misses ko ek origin fetch mein collapse karke result share karta hai. Yeh cold starts aur viral spikes mein origin ko bachaata hai."
:::

:::qa
Edge tak anycast ya DNS routing?
---
Bolo: "DNS routing DNS jawab mein PoP chunta hai, jisse location aur load ke chunav milte hain lekin jawab cached hone se badlav dheeme failte hain. Anycast ek IP bahut saare PoPs se announce karta hai aur network routing paas wala chunti hai, failover tez lekin control kam seedha. Dono sirf PoP chunte hain; TTL aur cache key tay karte hain woh kya serve karega."
:::

## Problems

Is course ke peeche ke official docs:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
3. [SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
4. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
7. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
8. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

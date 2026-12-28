---
title: URL shortener
slug: url-shortener
section: system-design
description: "Mahine ke 100M naye links matlab lagbhag 40 writes/s, aur 100 reads per write par lagbhag 3,900 reads/s; 7 base-62 characters se lagbhag 3.5 trillion codes bante hain, 5 saal ke 6B links ke liye."
tags: [url, redirect, base62]
code: java
interview:
  prompt: "Design a URL shortener for 100 million new links a month with a 100:1 read-to-write ratio. In 90 seconds: ID generation, storage, redirect choice, and your first bottleneck."
  junior: "We generate a short code using hashing or counter and store mapping in database. Redirect with 301 for speed and cache popular links. Database will scale with replicas if traffic grows."
  senior: "That is about 39 writes and 3,900 reads per second, so reads dominate: counter-based base62 IDs avoid collisions, storage is a simple key-value lookup, and 302 redirects keep analytics while a CDN/cache absorbs hot links. First bottleneck is redirect read latency, not writes."
---

## Why it matters

URL shortener chhota lagta hai: lamba URL save karo, chhota code do, redirect karo. Phir bhi code generation, storage, caching, aur abuse par asli faisle padte hain, isliye interviewer ise pasand karte hain. Link banana aasaan hai; viral link par redirect tez dena mushkil hai. Asli job mein: SMS ya QR code wala campaign link, jahan lamba tracking URL fit nahi hota aur click counts bhi chahiye.

## Definition

Phone contact jaisa socho: chhote naam par tap karo, phone peeche save lamba number dial kar deta hai. URL shortener web address ke liye wahi karta hai: chhote code, jaise `4c92xYz`, se lambe URL ki mapping save karta hai. Browser `https://sho.rt/4c92xYz` khole to service code lookup karke redirect deti hai: "is lambe URL par jao." Phir browser use kholta hai. Yeh mappings store karti hai, destination page serve nahi karti.


### Pehle requirements

Functional: lambe URL ka chhota code banao, chaaho to alias aur expiry ke saath; `GET /{code}` redirect karo, unknown ya expired par `404` do; clicks gino, lagbhag sahi.

Non-functional: redirects tez, highly available hon; ek code ek hi URL ko point kare; abuse handling ho, kyunki koi bhi phishing URL shorten kar sakta hai. System read-heavy hai: har write par lagbhag 100 reads maano.

### Estimation, math ke saath

Maan lo mahine mein 100 million naye URLs bante hain. Ek mahina lagbhag 30 din, matlab lagbhag 2.6 million seconds.

| Item | Math | Result |
| --- | --- | --- |
| Writes | 100,000,000 / 2,600,000 s | lagbhag 39, maan lo 40 writes/s |
| Reads | 100 per write × 39 | lagbhag 3,900 reads/s |
| 5 saal ke records | 100M × 12 × 5 | 6 billion |
| Storage | 6B × lagbhag 500 bytes | lagbhag 3 TB |
| Read bandwidth | 3,900/s × lagbhag 500 bytes | lagbhag 2 MB/s |

500 bytes mein code, URL, timestamps, owner, expiry, index overhead hai; teen copies matlab lagbhag 9 TB. Bandwidth chhoti hai; dabav request rate aur hot links ka hai. Peak average ka paanch guna maano: lagbhag 200 writes/s, 20,000 reads/s.

### API design

- `POST /urls`, body `{"longUrl": "...", "customAlias": "java-notes", "expiresAt": "..."}` ke saath, `201` aur short URL deta hai. Alias aur expiry optional hain.
- `GET /{code}` `Location` header ke saath redirect deta hai, ya `404` deta hai.

Dono alag rakho: creation checks utha sakti hai; redirect hot read path hai, isliye halka rakho.

### Code banana: teen options

Base 62 matlab 62 symbols: digits, lowercase, uppercase. Saat characters se 62^7 = 3,521,614,606,208, matlab lagbhag 3.5 trillion codes. Chhe se lagbhag 56.8 billion, jo 6 billion records ke liye kagaz par kaafi hain, par space lagbhag 11% bhar jaayegi aur random tries aksar takraayengi. 7 characters par 5 saal baad space sirf lagbhag 0.17% bhari hogi.

| Point | Counter + base 62 | URL ka hash | Random + check |
| --- | --- | --- | --- |
| Kaise | Agla number encode karke, 7 tak pad | URL hash karke hissa encode karo | 7 random symbols, free check karo |
| Collisions | Nahi, agar number ek baar use ho | Haan; salt ke saath retry | Haan; check aur retry |
| Wahi URL dobara | Do codes, check na karo to | Wahi code: dedupe natural | Do codes, check na karo to |
| Guess karna | Aasaan, codes sequence mein hain | URL jaane bina mushkil | Mushkil |
| Main cost | Shared counter bottleneck | Salt retries; dedupe URL shorten hona leak karta hai | Har try par database check |

Sahi picks: counter blocks (neeche), ya uniqueness check ke saath random codes; hashing dedupe ke liye hai. Har option mein `code` par unique constraint rehta hai: do writers ek code claim karein to wahi aakhri guard hai.

### Storage

Ek table: `code` primary key, saath mein `long_url`, `created_at`, `expires_at`, `owner_id`. SQL defend ho sakta hai: writes lagbhag 40/s hain, unique constraint built-in hai. Key-value store bhi: main access ek lookup hai, `code -> long_url`, bina join ke. Dono mein `code` par index sabse zaroori hai, comparison case-sensitive rakho: `aB` aur `Ab` alag codes hain; case-insensitive collation inhe mila degi. Indexing aur SQL banam NoSQL ke chapters aage hain.

### Redirect: 301 ya 302

`301` matlab hamesha ke liye move. Browser use cache karke baad mein server ko chhod sakta hai: tez, sasta, par click counts girte hain aur destination badalna ya band karna mushkil hota hai. `302` matlab abhi ke liye yahan jao; default mein browser agli baar phir poochta hai, isliye analytics aur control aapke paas rehta hai, badle mein requests zyada aati hain. Click analytics bechne wale shortener ke liye yahan `302` default hai.

### Cache, abuse, alias, expiry, analytics

Zyadaatar clicks hot links par aate hain, isliye hot `code -> long_url` pairs cache karo: 10 million mappings × lagbhag 500 bytes = lagbhag 5 GB. Miss par database padho, cache bharo, redirect karo. Caching chapter iske baad hai.

Creation par rate-limit lagao (user, IP), spam ya phishing URLs reject karo, URL shape validate karo. Rate limiting ka chapter aage hai. Custom alias ko wahi uniqueness check aur reserved-word list (`login`, `admin`) chahiye. Expiry read par check karo: `expires_at` ke baad `404` ya `410`; row cleanup job delete karegi.

Har click par counter column update mat karo: viral link hazaaron writers ko ek row par ladwa dega. Click event queue karo, worker counts jodega. Counts lagbhag sahi, kuch seconds late chalenge; redirect intezaar nahi kar sakta. Queues ka chapter aage hai.

### Bottlenecks, scaling, failure modes

App tier stateless hai, isliye reads badhne par load balancer ke peeche servers jod do; stateless design ka chapter aage hai. Database reads read replicas par bhejo, kyunki reads writes se lagbhag 100 guna zyada hain. Ek database kaafi na ho to code ke hash se shard karo, taaki codes barabar bantein; sharding aur consistent hashing ke chapters aage hain. Counter ke liye har creation ko ek service se agla number mat mangwao: woh bottleneck aur failure ka ek point hai. Blocks baanto: coordinator, jaise ZooKeeper ya etcd, ya database transaction, har server ko maan lo 10,000 numbers ka block deta hai, jo woh local kharch karta hai. Crash hua server bacha block barbaad kar deta hai; yeh theek hai: codes unique hone chahiye, bina gap ke nahi. ID generation ka chapter aage hai.

Yeh failure modes naam lekar bolo:

- Counter service down hai: servers current blocks khatm hone tak banate rehte hain; redirects par asar nahi.
- Cache stampede: viral link cache se nikalte hi hazaaron requests database par girti hain. Stale entry kuch der serve karo, ya ek request refill kare aur baaki stale use karein.
- Hot partition: ek code ko sabse zyada clicks milte hain. Cache zyadaatar reads sambhalti hai, isliye shard ko zyadaatar misses dikhte hain.
- Malicious URLs: creation checks inhe kam karte hain; takedown code ko jaldi disable kare, cache se hatane ke saath.

## Example

Create ek row likhta hai. Redirect cache check karta hai, miss par database jaata hai, click event queue karta hai, aur `Location` ke saath `302` deta hai.

:::diagram
title: Create likhta hai, redirect cache se padhta hai
caption: POST /urls code se long URL ki mapping save karta hai. GET /{code} pehle cache, miss par database padhta hai, click event queue karta hai, aur Location ke saath 302 lautata hai.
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

Yeh program counter value ko base 62 mein encode karke decode karta hai. Alphabet order digits, lowercase, uppercase hai; dono methods ko is par agree karna padta hai. Negative value aur alphabet se bahar ka character reject hota hai.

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

Index 61 par `Z` hai, aakhri symbol; 62 do digits par jaata hai, `10`, jaise decimal mein 9 ke baad 10.

Doosra program hash codes collision retry ke saath dikhata hai, sirf 2 characters (62^2 = 3,844 codes) mein taaki takraav aasaani se dikhe; yeh URLs wahan takraate hain. Asli system 7 characters aur mazboot hash use karta hai, par shape wahi hai: code doosre URL ke paas ho to salt jodkar dobara hash karo; wahi URL ke paas ho to reuse karo.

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

`encode(1000000)` trace karo: 62 se divide karne par remainders 2 (quotient 16,129), 9 (260), 12, matlab `c` (4), phir 4 (0) aate hain. 2, 9, c, 4 ko ulta karne par `4c92` banta hai; 7 tak pad karne par `0004c92`. Decoding: 4, phir 4 × 62 + 12 = 260, phir 260 × 62 + 9 = 16,129, phir 16,129 × 62 + 2 = 1,000,000.

Redis URL ka hash 3,844 se modulo par slot 2,418 = 39 × 62 + 0 par girta hai; index 39 par `D`, code `D0`. Hadoop URL bhi wahi slot par girta hai, par `D0` kahin aur point karta hai, isliye retry `https://example.com/hadoop#1` se hota hai: slot 2,596 = 41 × 62 + 54, indexes `F` aur `S`, code `FS`. Redis dobara jodne par `D0` reuse hota hai; store mein 2 entries rehti hain.

## Common mistakes

- Bina math code length chun lena, jaise billions of links ke liye 4 characters. Pehle 62^L record count ke saamne rakho.
- Har redirect par link row ka click counter update karna. Viral link reads ko ek row par write ki ladai bana deta hai; click events queue par bhejo.
- `301` lautakar hairaan hona ki analytics kam kyun ginta hai. Cached redirects server tak dobara pahunch hi nahi sakte.
- Sirf generator par bharosa karke `code` par unique constraint chhod dena. Do servers phir bhi race kar sakte hain; database constraint hi aakhri guard hai.
- Ek counter service se ek-ek karke numbers baantna. Woh bottleneck aur failure point hai; blocks baanto.
- Creation par abuse checks bhoolna: shortener spam aur phishing links ke liye muft redirect service ban jaata hai.

## Summary

- Mahine ke 100M naye links, 100 reads per write par lagbhag 40 writes/s, 3,900 reads/s, 5 saal mein 6 billion records, copies se pehle lagbhag 3 TB storage maano.
- Saat base-62 characters se lagbhag 3.5 trillion codes bante hain; 6 billion links space ka sirf lagbhag 0.17% bharte hain.
- Counter, hash, random generation collisions, dedupe, guessability alag-alag trade karte hain; `code` par unique constraint har design mein rehta hai.
- Jab click analytics aur control zaroori ho to `302` use karo, aur `301` tabhi jab browser caching zyada zaroori ho.
- Reads stateless app tier, hot-link cache, read replicas se scale karo; ek node kaafi na ho to code hash se shard karo, counter blocks baanto.

Agla chapter caching hai: wahi layer hot redirects ko database se door rakhti hai.

## Practice

1. Service mahine mein 240M naye URLs banati hai, 100 reads per write, lagbhag 600 bytes per record. Writes/s, reads/s, copies se pehle 5 saal ki storage ka andaza lagao. Ek campaign link viral hoga aur marketing ko bharosemand click counts chahiye; saathi `301` redirects ke saath har click par counter column update karne ko kehta hai. Aap kya badloge, kyun?

:::answer
Writes: 240,000,000 / 2,600,000 s lagbhag 92 writes/s. Reads uske 100 guna, lagbhag 9,200 reads/s. 5 saal ke records: 240M × 12 × 5 = 14.4 billion. Storage: 14.4B × 600 bytes = 8.64 TB, matlab copies se pehle lagbhag 8.6 TB. `302` use karo taaki clicks dikhte rahein, har click par counter column update mat karo: viral link hazaaron writes ek row par khada kar dega. Click events queue karo, worker mein jodo, lagbhag sahi counts thode late maano, hot mapping cache karo.
:::

2. Service poori life mein 20 billion links ki ummeed rakhti hai. Saathi links chhote rakhne ke liye random 6-character base-62 codes ka sujhaav deta hai. Code space ka lagbhag kitna hissa bharega, random tries ke liye matlab kya hai, aur aap kaunsi length chunoge?

:::answer
Chhe characters se 62^6, lagbhag 56.8 billion codes bante hain; 20 billion links space ka lagbhag 35% bhar denge. Uniform random try ke paas phir lagbhag 35% chance hai ki woh liye hue code par gire, isliye retries aam hongi aur har try par database check phir bhi chahiye. Saat characters se lagbhag 3.5 trillion codes bante hain; 20 billion sirf lagbhag 0.57% bharta hai, isliye collisions kam rehte hain. 7 chuno; unique constraint ke saath retry loop aakhri guard rakho.
:::

3. Counter 3,844 par pahunchta hai. Is chapter ke alphabet se use base 62 mein encode karo, 7 characters tak pad karo, wapas decode karo. Crash hua server apne counter block ka bacha hissa bhi barbaad kar deta hai; kya gap se decoding toot ti hai?

:::answer
3,844 = 62^2 hai, isliye encode hokar `100`, pad karke `0000100`. Decoding mein aage ke zeros se farak nahi padta: 1 × 62^2 + 0 × 62 + 0 = 3,844. Gap se kuch nahi tootta: codes unique hone chahiye, bina gap ke nahi; har code apne aap decode hota hai.
:::

## Interview Q&A

:::qa
URL shortener ke load ka andaza kaise lagate hain?
---
Mahine ke 100M naye links se writes lagbhag 40 per second; 100 reads per write par reads lagbhag 3,900 per second. 5 saal matlab 6 billion records, copies se pehle lagbhag 3 TB, isliye design ko reads aur hot links chalate hain.
:::

:::qa
Counter, hash, ya random codes: aap kya chunte hain?
---
Har number ek hi baar baanta jaaye to counter codes takraate nahi, par guess ho sakte hain, isliye main app servers ko counter blocks baantta hoon. Hashing se dedupe natural hai, par salt retry chahiye. Random codes sequence chhupate hain, uniqueness check ke saath retry maangte hain; teeno mein `code` par unique constraint rehta hai.
:::

:::qa
Code ke liye 7 characters kyun?
---
Saat base-62 characters se lagbhag 3.5 trillion codes bante hain; 6 billion links sirf lagbhag 0.17% bharte hain, isliye collisions kam rehte hain. Chhe characters count cover kar lete, par space lagbhag 11% bhar jaati.
:::

:::qa
Redirect ke liye 301 ya 302?
---
Analytics aur control zaroori ho to main `302` use karta hoon, kyunki default mein browser phir mere server se poochta hai. `301` cache ho sakta hai: tez, sasta, par clicks kam ginta hai, destination badalna mushkil hota hai.
:::

:::qa
Traffic badhne par pehle kya tootta hai, aur aap scale kaise karte hain?
---
Redirect reads pehle tootti hain, khaas taur par viral link par. Main app tier stateless rakhta hoon, hot mappings cache karta hoon, read replicas use karta hoon. Storage ke liye code hash se shard karta hoon; counter blocks counter bottleneck hata dete hain.
:::

## Problems

Redirects, unique constraints, caching par official references:

1. [HTTP 302 Found (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/302)
2. [HTTP 301 Moved Permanently (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/301)
3. [HTTP Semantics — Redirection 3xx (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html#name-redirection-3xx)
4. [PostgreSQL Unique Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS)
5. [Redis Caching Patterns](https://redis.io/docs/latest/develop/use/client-side-caching/)
6. [DynamoDB Key Design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)

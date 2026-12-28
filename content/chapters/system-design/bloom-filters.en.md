---
title: "Bloom filters"
slug: bloom-filters
section: system-design
description: "A bit array with no false negatives and a bounded false-positive rate: the p and optimal-k math, counting and scalable variants, and lookup savings."
tags: ["bloom","bits","memory"]
code: java
interview:
  prompt: "Attackers request millions of product ids that do not exist and every miss hits the database. In 90 seconds: how does a Bloom filter help, and what can it never promise?"
  junior: "I will add a Bloom filter in front of the database to check if the id exists. If it says yes we query, if it says no we reject, so the database load should drop a lot."
  senior: "A Bloom filter gives definite negatives and probable positives: a 0 bit means never inserted, all bits set means confirm in the database. At about 9.6 bits per key and k=7, the false-positive rate is near 1%, so of 10,000 bogus requests per second about 9,900 stop in memory and roughly 100 still reach the database. The trade-off is memory and no plain deletes; oversizing the set silently raises false positives, so I monitor fill and rebuild or use a scalable variant."
---

## Why it matters

A librarian who cannot remember every book can still say with certainty, "that book is not on our shelves," by checking a small index card — and only walk to the shelves when the card says "maybe." A bloom filter is that card for a database: it answers "definitely absent" cheaply, and "probably present" when a real check is needed.

Checking the database or disk for every missing key is expensive, especially when crawlers or attackers probe millions of IDs that do not exist. Storing every valid key in a hash set is exact but heavy. The interviewer wants the trade: a little memory and a bounded error rate in exchange for skipping most useless lookups. Where you'll see this in a real job: cache-penetration guards, storage-engine file checks, and username-availability pre-checks.

## Definition

A bloom filter is a bit array of `m` bits plus `k` hash functions, used to test whether a key might be in a set.

To insert a key, hash it `k` ways and set those `k` bits to 1. To query, hash it the same `k` ways: if any bit is 0, the key was definitely never inserted; if all bits are 1, the key is probably present, because other keys may have set those bits. That second case is a false positive, and the caller must confirm with the real store.

Tiny example: insert `apple`, `banana`, and `cherry` into a 32-bit filter with `k = 3`. Querying `mango` finds a 0 bit, so it is definitely absent. Querying `potato` finds all three bits set by the other words, so it looks present even though it was never inserted.

### The math: false-positive rate and optimal k

Assume the hash functions behave like independent uniform random choices. After inserting `n` keys into `m` bits with `k` hashes each, the probability that a given bit is still 0 is about `e^(-kn/m)`, so the false-positive probability for an absent key is:

`p = (1 - e^(-kn/m))^k`

For a fixed memory per key, `m/n`, the best hash count is `k = (m/n) × ln 2`, where `ln 2` is about 0.693. More hashes than that set bits faster than they add evidence; fewer hashes waste the bits you paid for. In practice `k` is rounded to a whole number.

Worked numbers: for a 1% false-positive rate, the formula needs about 9.6 bits per key. With `m/n = 9.6`, optimal `k = 9.6 × 0.693 = 6.65`, so use `k = 7`. Check: `kn/m = 7 ÷ 9.6 = 0.729`, `e^(-0.729)` is about 0.482, so `p = (1 - 0.482)^7 = 0.518^7`, which is about 0.010 — the promised 1%. For 10 million keys, `m = 96 million bits = 12 MB` (11.4 MiB). A hash set at an assumed 32 bytes per key would need about 320 MB, roughly 27 times more, though the exact hash-set cost depends on key size and implementation.

Two honesty notes. First, the formula assumes independent, uniform hashes; real implementations often derive `k` positions from two base hashes (double hashing), which works well with good hashes but is an approximation, and poor or adversarial keys can do worse than the formula. Second, `p` holds only near the designed `n`: if insertions double to 20 million in the same 96-million-bit filter with `k = 7`, then `kn/m = 1.458`, `e^(-1.458)` is about 0.233, and `p = 0.767^7` is about 0.157 — a 15.7% false-positive rate, far above the 1% design, though not 100%.

### No false negatives — with the conditions stated

A standard bloom filter has no false negatives: an inserted key always finds all its bits set, because insertion set them and nothing clears them. That guarantee holds only under its conditions: the key really was inserted, no deletions or bit-clearing happened, and the query uses the same `m`, `k`, and hash functions. Break any condition — delete by clearing bits, rebuild with different hashes, corrupt the array — and false negatives become possible. "Probably present" must always be confirmed against the real store; "definitely absent" is the answer you may trust.

### Variants: counting and scalable

| Row | Standard bloom | Counting bloom | Scalable bloom |
| --- | --- | --- | --- |
| How it works | `m` bits; insert sets `k` bits | `k` counters per key instead of bits; insert increments, delete decrements | A chain of standard filters; when one fills, add a larger one |
| Deletes | Not supported; clearing a bit can break other keys | Supported, while counters do not overflow | Not supported within each filter |
| Memory | About 9.6 bits per key at `p = 1%` | About 4 times more with 4-bit counters: 48 MB for the 10-million-key example | Grows with the set; total is the sum of the layers |
| Query cost | `k` bit checks in one array | `k` counter checks | Check every layer until one says maybe; cost grows with layers |
| Main risk | Overfilling past design `n` raises `p` sharply | Counter overflow, and deleting a key never inserted corrupts counts | False-positive rates of layers add up unless each new layer is tightened |

Which one should you pick? Start with the standard filter and rebuild it periodically if the set changes. Choose counting only when deletes are truly required, and scalable only when the final set size is genuinely unknown.

### Failure modes and mitigations

Overfilling is the quiet failure: as `n` grows past the design point, bits saturate and `p` climbs, so more absent keys reach the database. Mitigation: size for the real `n` with headroom, monitor the fraction of bits set, and rebuild larger or add a scalable layer before `p` degrades.

Treating "probably present" as proof is the correctness failure: about 1% of absent keys look present at the design point. Mitigation: always confirm a positive against the database or disk; the filter only saves you the negative lookups.

Deleting from a standard filter by clearing bits creates false negatives for other keys sharing those bits — the one error the structure promises never to make. Mitigation: counting counters, or rebuild-and-swap a fresh filter.

A stale filter is the operational failure: keys added to the database but not yet to the filter read as definitely absent. Mitigation: insert into the filter before or with the database write, and swap rebuilt filters atomically so queries never see a half-built array.

## Example

### Estimation: lookups saved

Suppose 10,000 requests per second ask for keys that do not exist — the cache-penetration pattern from the cache-patterns chapter. Without a filter, all 10,000 reach the database. With a filter at `p = 1%`, about 9,900 are rejected in memory on a 0 bit, and about 100 false positives per second reach the database and find nothing. The filter does not remove database checks for present keys; it removes most checks for absent ones. Its memory for 10 million valid keys is the 12 MB computed above.

### Bloom filter in code

This program builds the 32-bit, `k = 3` filter from the definition. Two base hash functions are combined as `h1 + i × h2` (double hashing), and positions are printed so the trace can be checked by hand. Guess first: which of the four queries is the false positive?

```java BloomDemo.java run
import java.util.BitSet;

// Standard bloom filter: definitely absent, or probably present.
public class BloomDemo {
    static final int M = 32; // bits
    static final int K = 3;  // hash positions per key
    static BitSet bits = new BitSet(M);

    static int[] positions(String key) {
        int h1 = 0;
        int h2 = 7;
        for (char c : key.toCharArray()) {
            h1 = h1 * 31 + c;
            h2 = h2 * 37 + c;
        }
        h2 = h2 | 1; // odd step spreads positions better
        int[] pos = new int[K];
        for (int i = 0; i < K; i++) {
            pos[i] = Math.floorMod(h1 + i * h2, M);
        }
        return pos;
    }

    static void add(String key) {
        for (int p : positions(key)) {
            bits.set(p);
        }
        System.out.println("add " + key + " -> bits "
                + java.util.Arrays.toString(positions(key)));
    }

    static void query(String key) {
        boolean maybe = true;
        for (int p : positions(key)) {
            if (!bits.get(p)) {
                maybe = false;
            }
        }
        System.out.println("query " + key + " -> bits "
                + java.util.Arrays.toString(positions(key))
                + " : " + (maybe ? "probably present" : "definitely absent"));
    }

    public static void main(String[] args) {
        add("apple");
        add("banana");
        add("cherry");
        query("apple");
        query("mango");
        query("potato"); // never inserted: watch this one
        System.out.println("bits set: " + bits.cardinality() + " of " + M);
    }
}
```

**Expected output**

```output
add apple -> bits [26, 31, 4]
add banana -> bits [5, 22, 7]
add cherry -> bits [25, 6, 19]
query apple -> bits [26, 31, 4] : probably present
query mango -> bits [2, 31, 28] : definitely absent
query potato -> bits [7, 6, 5] : probably present
bits set: 9 of 32
```

The second program shows why standard deletion breaks the guarantee, and how counters fix it. `guava` and `peach` share bit 17. Guess what happens to `peach` when `guava` is deleted each way.

```java CountingBloomDemo.java run
import java.util.BitSet;

// Why clearing bits breaks other keys, and counters fix it.
public class CountingBloomDemo {
    static int[] positions(String key) {
        int h1 = 0;
        int h2 = 7;
        for (char c : key.toCharArray()) {
            h1 = h1 * 31 + c;
            h2 = h2 * 37 + c;
        }
        h2 = h2 | 1;
        int[] pos = new int[3];
        for (int i = 0; i < 3; i++) {
            pos[i] = Math.floorMod(h1 + i * h2, 32);
        }
        return pos;
    }

    public static void main(String[] args) {
        System.out.println("guava bits "
                + java.util.Arrays.toString(positions("guava")));
        System.out.println("peach bits "
                + java.util.Arrays.toString(positions("peach")));

        // Standard filter: delete by clearing bits.
        BitSet bits = new BitSet(32);
        for (int p : positions("guava")) bits.set(p);
        for (int p : positions("peach")) bits.set(p);
        for (int p : positions("guava")) bits.clear(p); // unsafe delete
        boolean peachMaybe = true;
        for (int p : positions("peach")) {
            if (!bits.get(p)) peachMaybe = false;
        }
        System.out.println("standard delete guava -> peach present? " + peachMaybe);

        // Counting filter: delete by decrementing counters.
        int[] counters = new int[32];
        for (int p : positions("guava")) counters[p]++;
        for (int p : positions("peach")) counters[p]++;
        for (int p : positions("guava")) counters[p]--; // safe delete
        boolean peachCounted = true;
        boolean guavaCounted = true;
        for (int p : positions("peach")) {
            if (counters[p] == 0) peachCounted = false;
        }
        for (int p : positions("guava")) {
            if (counters[p] == 0) guavaCounted = false;
        }
        System.out.println("counting delete guava -> peach present? " + peachCounted
                + ", guava present? " + guavaCounted);
        System.out.println("shared counter at bit 17: " + counters[17]);
    }
}
```

**Expected output**

```output
guava bits [30, 17, 4]
peach bits [17, 22, 27]
standard delete guava -> peach present? false
counting delete guava -> peach present? true, guava present? false
shared counter at bit 17: 1
```

## Dry run

In the first program, inserting `apple`, `banana`, and `cherry` sets nine distinct bits: 26, 31, 4, 5, 22, 7, 25, 6, and 19. Querying `apple` finds its own three bits set, so it is probably present — and a real system would confirm in the store. Querying `mango` needs bits 2, 31, and 28; bits 2 and 28 are 0, so `mango` is definitely absent and no database check runs. Querying `potato` needs bits 7, 6, and 5, which were set by `banana` (5 and 7) and `cherry` (6), so all three are 1 and `potato` is a false positive: probably present, but the confirming database check would find nothing. Nine of 32 bits are set, which is why this tiny filter's false-positive chance is far higher than the 1% production sizing.

In the second program, `guava` uses bits 30, 17, and 4, and `peach` uses 17, 22, and 27, so bit 17 is shared. Clearing `guava`'s bits in a standard filter also clears 17, so `peach` now reads absent even though it was inserted — a false negative. With counters, bit 17 holds 2 after both inserts and 1 after deleting `guava`, so `peach` stays present while `guava` reads absent because its bits 30 and 4 returned to 0.

## Common mistakes

- Treating "probably present" as proof and skipping the confirming database or disk check.
- Deleting from a standard filter by clearing bits, creating false negatives for keys that share those bits.
- Sizing for today's `n` with no headroom: doubling insertions took the worked example from 1% to about 15.7% false positives.
- Quoting the formula as a guarantee while using weak or correlated hash functions; the math assumes independent, uniform hashes.
- Forgetting to insert new keys into the filter, so real keys read as definitely absent.
- Using a bloom filter where an exact answer is required and a false positive is not just an extra lookup, such as a payment or permission check with no confirmation step.

## Summary

- **Two answers only.** A 0 bit means definitely absent; all 1 bits mean probably present and must be confirmed in the real store.
- **The math sizes it.** `p = (1 - e^(-kn/m))^k` and optimal `k = (m/n) × ln 2`; about 9.6 bits per key with `k = 7` gives `p` near 1%.
- **Memory is the win.** Ten million keys need about 12 MB at `p = 1%`, versus roughly 320 MB for a hash set at an assumed 32 bytes per key.
- **No false negatives, conditionally.** The guarantee needs real insertion, no bit-clearing deletes, and the same hashes and size at query time.
- **Variants cost something.** Counting filters allow deletes at about four times the memory; scalable filters handle unknown growth but layer costs and error rates add up.

Next, the crdts chapter looks at data types that replicas can merge without coordination.

## Practice

1. A filter is designed for `n = 2 million` keys at about 9.6 bits per key with `k = 7`. How much memory does it need, in MB?

:::answer
`m = 2,000,000 × 9.6 = 19.2 million bits`. Dividing by 8 gives 2.4 million bytes, about 2.4 MB. The false-positive rate stays near 1% only while insertions stay near 2 million.
:::

2. With `m/n = 14.4` bits per key, what is the optimal `k`, rounded to a whole number?

:::answer
`k = (m/n) × ln 2 = 14.4 × 0.693 = 9.98`, so use `k = 10`. That sizing targets a false-positive rate near 0.1%.
:::

3. A service gets 6,000 absent-key requests per second and its filter has `p = 2%`. About how many requests per second still reach the database?

:::answer
About 2% of 6,000, so 120 requests per second are false positives and reach the database. The other 5,880 are rejected in memory.
:::

4. Your filter was designed for 5 million keys and now holds 10 million, with no resize. What happens to `p`, roughly, and what are two fixes?

:::answer
Insertions doubled past the design point, so `p` rises sharply — in the worked sizing, from about 1% to about 15.7%. Fixes: rebuild a larger filter and swap it in atomically, or use a scalable filter that adds a new layer.
:::

## Interview Q&A

:::qa
Why can a bloom filter have false positives but no false negatives?
---
Say: "Inserting a key sets its k bits, and nothing clears them, so an inserted key always finds all its bits set. An absent key can still find all its bits set by other keys, which is the false positive. The guarantee holds only if there are no deletes and the same hashes are used."
:::

:::qa
How do you size a bloom filter?
---
Say: "I pick the false-positive rate first: about 9.6 bits per key gives 1%. Then optimal k is bits-per-key times ln 2, so about 7 hashes. For 10 million keys that is 96 million bits, about 12 MB, and I check p with the formula before committing."
:::

:::qa
Where does a bloom filter help in production?
---
Say: "It guards expensive lookups for absent keys: cache-penetration traffic, or checking which storage files might hold a key. Definitely-absent answers skip the database or disk entirely. Probably-present answers still confirm in the real store, so correctness never depends on the filter."
:::

:::qa
What breaks when the set outgrows the filter?
---
Say: "Bits saturate and the false-positive rate climbs; doubling insertions in my example took it from 1% to about 15.7%. I size with headroom, watch the fraction of bits set, and rebuild larger or add a scalable layer before it degrades."
:::

:::qa
Counting or scalable: when do you pay for a variant?
---
Say: "Counting filters replace bits with counters so deletes work, at roughly four times the memory with 4-bit counters. Scalable filters chain larger layers when the final size is unknown, but query cost and error rates add across layers. Otherwise I keep the standard filter and rebuild it periodically."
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

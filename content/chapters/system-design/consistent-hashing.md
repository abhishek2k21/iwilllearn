---
title: "Consistent hashing"
slug: consistent-hashing
section: system-design
description: "Hash ring aur virtual nodes (vnodes) se naya node judne par lagbhag 1/(N+1) keys hi hilana, poori reshuffle nahi."
tags: ["hash","ring"]
code: java
interview:
  prompt: "You shard data across cache nodes with hash(key) mod N and must add a node at peak traffic. In 90 seconds: what breaks, and how does consistent hashing with virtual nodes fix it?"
  junior: "Mod N changes when N changes, so many keys move to wrong nodes and cache misses increase. Consistent hashing puts nodes on a ring and only nearby keys move, so it is better for scaling."
  senior: "With mod N, adding one node remaps most keys, so hit ratio collapses exactly when traffic peaks. On a hash ring each key moves only to the next node \u2014 roughly 1/(N+1) of keys \u2014 and virtual nodes smooth load imbalance; I would still warm the new node gradually to protect the origin."
---

## Why it matters

Ek gol sadak par bane ghar samjho, har ghar ka ek number hai. Number 40 ki chitthi 40 par ya usse clockwise agle pehle ghar ko jaati hai. Ek ghar gir jaaye toh sirf uske hisse ki chitthiyan agle ghar ko jaati hain. Tasveer sahi hai: keys aur servers ek hi gole par hain, key clockwise pehle server ki hai.

Iske bina ek cache server add karne se zyadaatar keys hil sakti hain; woh saath cache miss karke database par girti hain. Interviewer ise "shard add karo bina reshuffle kiye" ke standard jawab ke roop mein poochta hai. Asli job mein yeh distributed cache aur sharded database mein dikhta hai.

## Definition

**Consistent hashing** mein `N` servers mein ek add karne par lagbhag `1/(N+1)` keys aur `N` mein se ek hatane par lagbhag `1/N` keys ka owner badalta hai. Keys aur servers ek hi gol number-space, **ring**, par hash hote hain — is chapter mein `0` se `2^32 - 1` tak. Key apne hash se clockwise pehle server ki hoti hai.

Is chapter ka golden rule yaad rakho: **key tabhi hilti hai jab uska clockwise agla server badal jaaye.** Baaki sab — virtual nodes, replication, math — isi ek rule ke aas-paas ki bookkeeping hai.

Chhota example: servers 10, 40, 70 par hain. Key 55, 70 wale server ki hai; key 85 lapet kar 10 wale ki.

### How it works

### `hash(key) % N` kyun fail hota hai

Seedha tarika hai `server = hash(key) % N`. `N` badlo (4 se 5 servers) toh divisor badal jaata hai, isliye lagbhag har key ka remainder naya ho jaata hai. Math dekho: key purane server par tabhi rehti hai jab `hash % 4` aur `hash % 5` barabar hon, jo lagbhag `1/5` keys ke saath hota hai. Matlab lagbhag `4/5 = 80%` keys hilti hain. Aam taur par `N` se `N + 1` par jaane se lagbhag `N/(N+1)` keys hilti hain; 100 servers par bhi lagbhag 99%. Consistent hashing isi reshuffle ko rokta hai.

### Ring

Har server aur key ko hash karke ring par position do. Key ka owner usse clockwise pehla server hai; pichle server se us tak ka hissa uska slice hai.

```text
ring positions 0 ------------------------------------------> 2^32-1, phir lapet kar 0

   [key 55] ----clockwise----> [server C at 70]
   [key 85] ----clockwise----> lapet kar ----> [server A at 10]

   C ka slice = (40, 70] mein hash hone wali keys
   A ka slice = (70, 10] mein hash hone wali keys   <- ant se lapetta hai
```

Ab server add karo (abhi ke liye ek position). Woh ek slice ka woh hissa le leta hai jiske liye ab woh pehla clockwise server hai. Golden rule se sirf us hisse ki keys hilti hain. Server hatao toh sirf uska slice agle clockwise server par jaata hai. Isliye `N` mein ek add karne se lagbhag `1/(N+1)` keys aur `N` mein se ek hatane se lagbhag `1/N` keys hilti hain. 4 se 5 hone par lagbhag `1/5 = 20%` keys hilti hain, `hash % N` ke lagbhag 80% ke badle. 1,000,000 keys par yeh lagbhag 200,000 hai, 800,000 ke badle.

Lookup sorted positions mein search hai: `M` positions par `O(log M)` time.

### Virtual nodes

Har server ko ek position dena kaafi nahi: 4 servers par random positions ek ko ring ka 50% aur doosre ko 10% de sakti hain. Ilaaj **virtual nodes (vnodes)** hai: har physical server ko bahut si positions milti hain — neeche wale example mein 150 — `node-A#0`, `node-A#1` jaise naam hash karke. Chhote slices ka average nikal aata hai, isliye har hissa `1/N` ke paas rehta hai — paas, barabar nahi.

Vnodes balance dete hain bina haath se baithaye, mare server ka load bahut se servers par phailaate hain, aur mili-juli hardware sambhaalte hain: dugni memory wale ko dugne vnodes, toh lagbhag dugni keys.

Keemat metadata aur rebalance hai: ring mein `N × vnodes` entries (5 × 150 = 750), aur har membership change bahut se chhote ranges chhoota hai, isliye streaming ulajh jaati hai. Vnodes zyada hamesha behtar nahi.

### Ring par replication

Key ki `RF` copies rakhni hon (3 aam hai) toh clockwise chalo aur pehle `RF` **alag-alag physical servers** jama karo; pehle se jama server ke vnodes chhod do. Yeh list **preference list** hai: pehli entry is design mein primary, baaki replicas. Chhodna zaroori hai, warna do copies ek machine par saath mar sakti hain. Ring sirf jagah tay karta hai; baaki `databases-replication` chapter mein hai.

### Asli systems kahan khade hain

Amazon ka Dynamo design (paper wala design; DynamoDB ke andar ki baat nahi) aur Apache Cassandra token ring aur vnodes use karte hain, apne-apne variations ke saath. Ketama kuch memcached clients ka purana server-chunne ka tarika hai. Redis Cluster aam jaal hai: woh consistent hashing use **nahi** karta. Woh keys ko 16,384 fixed hash slots mein baantta hai (`CRC16(key) % 16384`; key mein khaali na ho aisa `{...}` hash tag ho toh sirf tag hash hota hai) aur slots nodes ko deta hai; scale karne par poore slots hilte hain. Interview mein use consistent hashing kehna seedha galat hai.

| Sawaal | `hash % N` | Consistent hashing ring | Redis Cluster slots |
| --- | --- | --- | --- |
| 4 → 5 nodes par hili keys | lagbhag 80% | lagbhag 20% | sirf hile hue slots ki keys |
| Balance ka control | koi nahi | har server ke vnode count se | har node ke slot count se |
| Lookup | ek modulo | sorted search, `O(log M)` | ek modulo, phir slot table |
| Badi galti | har change par reshuffle | vnodes kam hon toh imbalance | garam slot phir bhi ek node par |

Kaun sa chunein? Apna cache ya store ho toh ring; Redis Cluster par slots pehle se hain, unhe slots hi kaho.

### Failure modes

- **Hot partition.** Ring keys ki *sankhya* baantta hai, traffic nahi. Ek viral key ek hi server ko peet ti hai; saamne cache, read traffic ke liye read replicas, ya key todna padega.
- **Vnode imbalance.** Vnodes kam hon ya hash jama kar de, toh ek server `1/N` se kahin zyada le leta hai. Balance statistical hai, guarantee nahi.
- **Failure par load shift.** Mare server ka hissa vnodes se phail jaata hai, lekin har bacha server badhta hai — traffic key hisse ke hisaab se ho toh 4 mein se 1 mar jaaye toh har bacha lagbhag 25% se lagbhag 33% traffic par jaata hai. Headroom rakho, warna ek failure doosre ko girayega.
- **Hash quality.** Hash har node par ek jaisa ho, keys ko achhe se phailaye aur restart par wahi rahe. Kamzor hash (key ka sirf pehla akshar) sab ek slice mein jama kar deta hai. Production mein aksar MurmurHash ya xxHash chalta hai; example MD5 use karta hai kyunki woh JDK mein hai aur deterministic hai.

## Example

Yeh program 4 servers (har ke 150 vnodes) ki ring banata hai, paanchva add karta hai, aur 10,000 keys mein hilin keys gin ta hai. Pehle andaaza lagao: theory kehti hai lagbhag 20% banam lagbhag 80%.

```java ConsistentHashRing.java run
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.TreeMap;

public class ConsistentHashRing {
    static final int VNODES = 150;

    // Deterministic hash: first 4 bytes of MD5 as an unsigned 32-bit ring position.
    static long hash(String s) {
        try {
            byte[] d = MessageDigest.getInstance("MD5")
                    .digest(s.getBytes(StandardCharsets.UTF_8));
            long v = 0;
            for (int i = 0; i < 4; i++) {
                v = (v << 8) | (d[i] & 0xffL);
            }
            return v;
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    static TreeMap<Long, String> buildRing(List<String> nodes) {
        TreeMap<Long, String> ring = new TreeMap<>();
        for (String node : nodes) {
            for (int i = 0; i < VNODES; i++) {
                ring.put(hash(node + "#" + i), node);
            }
        }
        return ring;
    }

    static String owner(TreeMap<Long, String> ring, long position) {
        var entry = ring.ceilingEntry(position); // first vnode clockwise
        if (entry == null) {
            entry = ring.firstEntry(); // wrap past the end of the ring
        }
        return entry.getValue();
    }

    static List<String> replicas(TreeMap<Long, String> ring, String key, int rf) {
        long position = hash(key);
        List<String> out = new ArrayList<>();
        // Walk clockwise from the key, wrapping once, keeping distinct servers.
        for (String node : ring.tailMap(position).values()) {
            if (!out.contains(node)) out.add(node);
            if (out.size() == rf) return out;
        }
        for (String node : ring.headMap(position).values()) {
            if (!out.contains(node)) out.add(node);
            if (out.size() == rf) return out;
        }
        return out;
    }

    public static void main(String[] args) {
        List<String> four = List.of("node-A", "node-B", "node-C", "node-D");
        List<String> five = List.of("node-A", "node-B", "node-C", "node-D", "node-E");
        TreeMap<Long, String> ring4 = buildRing(four);
        TreeMap<Long, String> ring5 = buildRing(five);

        int keys = 10_000;
        int movedRing = 0;
        int movedMod = 0;
        for (int i = 0; i < keys; i++) {
            String key = "key-" + i;
            long position = hash(key);
            if (!owner(ring4, position).equals(owner(ring5, position))) movedRing++;
            if (position % 4 != position % 5) movedMod++;
        }
        System.out.println("keys=" + keys);
        System.out.printf(Locale.ROOT, "mod-N moved: %d (%.2f%%)%n",
                movedMod, movedMod * 100.0 / keys);
        System.out.printf(Locale.ROOT, "ring moved: %d (%.2f%%)%n",
                movedRing, movedRing * 100.0 / keys);
        System.out.println("replicas for user:101: " + replicas(ring4, "user:101", 3));
    }
}
```

**Expected output**

```output
keys=10000
mod-N moved: 8018 (80.18%)
ring moved: 2074 (20.74%)
replicas for user:101: [node-A, node-D, node-C]
```

Line by line: `hash` har string ko `0` se `2^32 - 1` tak ki position banata hai, har run mein wahi, kyunki MD5 deterministic hai. `buildRing` har server ki 150 positions sorted `TreeMap` mein rakhta hai. `owner` key par ya uske baad ki pehli position leta hai, ant ke baad lapet kar. `replicas` clockwise chal kar 3 alag servers rakhta hai. `main` dono rings ke owner aur `hash % 4` banam `hash % 5` ki tulna karta hai.

Doosra program bina hashing ke hai: servers 10, 40, 70 par, chaar keys, phir D 60 par judta hai. Output padhne se pehle andaaza lagao ki kaun si keys hilengi.

```java RingWalk.java run
import java.util.TreeMap;

public class RingWalk {
    public static void main(String[] args) {
        // Fixed positions, so every owner below can be traced by hand.
        TreeMap<Integer, String> ring = new TreeMap<>();
        ring.put(10, "A");
        ring.put(40, "B");
        ring.put(70, "C");
        int[] keys = {5, 25, 55, 85};
        for (int key : keys) {
            System.out.println(key + " -> " + owner(ring, key));
        }
        ring.put(60, "D");
        System.out.println("after adding D at 60:");
        for (int key : keys) {
            System.out.println(key + " -> " + owner(ring, key));
        }
    }

    static String owner(TreeMap<Integer, String> ring, int key) {
        var entry = ring.ceilingEntry(key); // first server clockwise
        if (entry == null) {
            entry = ring.firstEntry(); // wrap past the end
        }
        return entry.getValue();
    }
}
```

**Expected output**

```output
5 -> A
25 -> B
55 -> C
85 -> A
after adding D at 60:
5 -> A
25 -> B
55 -> D
85 -> A
```

Sirf key 55 hilti hai, C se D par, kyunki ab D uska clockwise agla server hai — golden rule chhote roop mein.

## Dry run

4-server ring mein `4 × 150 = 600` positions hain; 5-server ring mein 750, extra 150 `node-E` ki. Key ka owner tabhi badalta hai jab `node-E` ka vnode usse clockwise pehla ho — golden rule. `node-E` ring ka lagbhag `1/5` hissa leta hai, isliye takreeban 2,000 keys hilni chahiyein; program 2,074 gin ta hai (20.74%), theory ke paas, barabar nahi. `hash % N` mein count 8,018 hai (80.18%), theory ke 80% ke paas. MD5 deterministic hai, isliye counts har machine par dohraate hain.

`RingWalk` mein key 85, C (70) se lapet kar A (10) par jaati hai, aur D (60) judne se sirf key 55 ka clockwise agla server badalta hai, isliye sirf wahi hilti hai. `user:101` ki chaal `node-A`, phir `node-D`, phir `node-C` se milti hai, repeats chhod kar, isliye preference list `[node-A, node-D, node-C]` hai. `node-A` mar jaaye toh us key ke liye `node-D` agla hai.

## Common mistakes

- **Shards ke liye `hash(key) % N`.** Har membership change lagbhag `N/(N+1)` keys reshuffle karta hai. Ring ya fixed slots use karo.
- **Har server ko ek vnode.** Slices uneven honge aur failure sab ek padosi par girayega. Example ki tarah bahut se vnodes (150) rakho aur balance naapo.
- **Vnodes ko replicas ginna.** Agle 3 vnodes 1 ya 2 physical servers ke ho sakte hain. Hamesha alag physical servers jama karo.
- **Kehna ki Redis Cluster consistent hashing use karta hai.** Woh 16,384 hash slots use karta hai. Maksad milta-julta hai, mechanism alag hai.
- **Ring se garam key theek hone ki ummeed.** Ek key, ek position, ek owner. Key todo ya saamne cache rakho.
- **Bilkul barabar balance ka vaada.** Hisse lagbhag `1/N` hote hain (upar 20.74% dekho). Barabari ka vaada karne wale ne naapa nahi hai.

## Summary

- `hash % N` server add hone par lagbhag `N/(N+1)` keys hilata hai — 4 se 5 par lagbhag 80%.
- Keys aur servers ek ring par hash hote hain; key pehle clockwise server ki hai, aur tabhi hilti hai jab woh badal jaaye.
- Server add karne se lagbhag `1/(N+1)` keys hilti hain aur hatane se lagbhag `1/N` — 4-se-5 wale case mein 80% ke badle lagbhag 20%.
- Virtual nodes (example mein har server par 150) balance smooth karte hain, failure load phailaate hain, bade server ko bada hissa dete hain; keemat zyada metadata aur rebalance ranges hai.
- Replicas clockwise chal kar alag physical servers jama karne se banti hain (preference list); Dynamo/Cassandra ring variants use karte hain, Redis Cluster 16,384 slots, consistent hashing nahi.

Agla chapter `load-balancers` poochta hai: bahut se servers hon toh har request ek server kaise chunti hai?

## Practice

1. Ek cache mein 9 servers aur 500,000 keys hain. Aap dasva server add karte ho. `hash % N` se lagbhag kitni keys hilengi, aur consistent hashing ring se lagbhag kitni?

:::answer
`hash % N` se lagbhag `9/10 = 90%` keys hilengi, takreeban 450,000. Ring par naya server ring ka lagbhag `1/10` hissa leta hai, isliye takreeban 50,000 keys hilengi aur 450,000 apni jagah rahengi.
:::

2. Vnodes wali 8-server ring mein 800,000 keys hain aur ek server mar jaata hai. Lagbhag kitni keys ka owner badlega, aur har bache server ke traffic hisse ka kya hoga?

:::answer
Lagbhag `1/8` keys, takreeban 100,000, ka owner badlega, saato bache servers par phail kar. Traffic keys ke hisse ke hisaab se ho toh har bacha server lagbhag `1/8 = 12.5%` se lagbhag `1/7 ≈ 14.3%` traffic par jaayega.
:::

3. Server X ki memory 32 GB hai aur server Y ki 64 GB. X 120 vnodes chalata hai. Y ko kitne vnodes chalane chahiyein, aur phir X ke muqable Y ke paas lagbhag kitni keys hongi?

:::answer
Y ko lagbhag 240 vnodes chalane chahiyein, X se dugne. Phir uske paas lagbhag dugni keys hongi, kyunki uska kul slice dugna bada hai.
:::

4. Ek saathi kehta hai: "Redis Cluster apni consistent hashing ki wajah se theek scale karta hai." Is line ko ek-do lines mein sahi karo.

:::answer
Redis Cluster consistent hashing use nahi karta. Woh key ko `CRC16(key) % 16384` se 16,384 fixed slots mein rakhta hai (hash tag ho toh sirf tag hash hota hai); scale karne par poore slots hilte hain — alag mechanism hai.
:::

## Interview Q&A

:::qa
Server add karne par `hash(key) % N` kyun toot jaata hai, aur consistent hashing uski jagah kya karta hai?
---
Say: "Modulo hashing mein N badalne se divisor badal jaata hai, isliye 4 se 5 servers par jaane se lagbhag 80% keys hil jaati hain. Consistent hashing keys aur servers ko ek ring par rakhta hai, aur key pehle clockwise server ki hoti hai. Phir server add karne se sirf lagbhag 1/(N+1) keys hilti hain — usi 4-se-5 case mein lagbhag 20%."
:::

:::qa
Virtual nodes kya hain, aur unki keemat kya hai?
---
Say: "Virtual node ek hi physical server ki ring par bahut si positions mein se ek hai, example mein har server par 150; asli systems mein count alag-alag hota hai. Yeh balance smooth karte hain, mare server ka load saare bache servers par phailaate hain, aur bade server ko zyada vnodes dekar bada hissa dete hain. Keemat zyada ring metadata aur rebalance mein stream karne ko zyada chhote ranges hai."
:::

:::qa
Ring par replicas kaise rakhte ho?
---
Say: "Main key ki position se clockwise chalta hoon aur pehle RF alag-alag physical servers jama karta hoon, pehle se jama servers ke vnodes chhod kar. Yeh kram wali list preference list hai: pehli entry is design mein primary hai aur baaki replicas rakhte hain. Duplicates chhodna zaroori hai, warna do copies ek machine par baith kar ek saath mar sakti hain."
:::

:::qa
Kya Redis Cluster consistent hashing use karta hai?
---
Say: "Nahi — Redis Cluster keys ko CRC16 modulo 16384 se 16,384 fixed hash slots mein baantta hai (hash tag wali key mein sirf tag) aur slots nodes ko deta hai. Scale karne par poore slots ek node se doosre par jaate hain, jo movement simit rakhta hai, lekin woh hash ring nahi hai. Dynamo aur Cassandra ring-aur-vnode design use karte hain."
:::

:::qa
Consistent hashing kya solve nahi karta?
---
Say: "Yeh keys ki sankhya baantta hai, traffic nahi, isliye ek garam key phir bhi ek server par jaati hai. Balance bhi sirf lagbhag barabar hota hai, aur server marne par bache servers par load badhta hai, isliye headroom phir bhi chahiye. Garam keys ke liye saamne cache, reads ke liye read replicas, ya key todna padta hai."
:::

## Problems

Ab yeh padho. Yeh AWS, PostgreSQL, HTTP, aur Redis ke official docs hain jin par yeh course khada hai.

1. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
2. [Redis Cluster specification: hash slots](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
3. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)
4. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)

---
title: "LRU cache"
slug: lru-cache
section: lld
description: "O(1) get aur put ke liye HashMap plus doubly linked list, exact eviction trace, aur existing key update karne pe koi evict kyun nahi hona chahiye."
tags: ["lru", "cache", "evict", "linked-list"]
code: java
template: concept
interview:
  prompt: "Design an in-memory cache holding at most 10,000 entries where get and put must both be O(1), and the least recently used entry is evicted. Walk me through it in 90 seconds, including edge cases."
  junior: "I will use a HashMap for fast lookup and remove the oldest entry when size crosses capacity. LinkedHashMap can also do this if we configure it properly in Java."
  senior: "I pair a HashMap from key to node with a doubly linked list ordered by recency, so get and put are both O(1): lookup, unlink, and move the node to the head. On insert beyond capacity, say 10,000, I evict the tail and delete its map entry too, keeping both structures in sync. Updating an existing key must move it to head without evicting anyone, and dummy head and tail nodes remove null checks; the trade-off is extra memory per entry and no thread safety unless I add locking, which then costs throughput."
---

## Why it matters

Aapki study desk par sirf teen kitab aati hain, baaki kamre ke doosre kone wali almari mein rehti hain. Jab chauthi kitab aati hai, to aap woh wapas rakhte ho jo sabse lambe samay se khuli nahi, kyunki aaj chhui kitab kal phir chahiye hogi.

Cache kuch garam item paas rakhta hai taaki slow store kam chhua jaaye. Woh full ho aur naya item aaye to kuch jaana hoga. Galat item nikala to agli request miss hogi, slow store pe jaayegi, aur cache kuch nahi kamayega. LRU — least recently used — shart lagata hai ki jo haal mein use hua woh jald phir use hoga. Yeh sabse zyada poochhe jaane wale design sawalon mein se hai kyunki naive version slow hai aur tez version ko do structure ek saath kaam karte chahiye.

Asli job mein: database buffer pool, CDN edge, aur CPU cache, sab recency ya uske kareebi rishtedaar se evict karte hain.

## Definition

Ek chhoti desk samjho jisme teen kitaabein aati hain. Jab bhi aap kitaab padhte ho, use pile ke upar wapas rakh dete ho. Chauthi kitaab aaye aur desk full ho to sabse neeche wali kitaab — jo sabse der se chhui nahi gayi — shelf pe wapas jaati hai. Wahi neeche wali kitaab **least recently used** entry hai. **Get** use gina jaata hai, bilkul **put** ki tarah, kyunki kitaab padhna hi use garam banata hai.

## How it works

### Pehle requirements

- Fixed capacity, banate waqt chuni hui. Capacity 0 mana hai; jo cache kuch nahi rakhta woh bug hai, design nahi.
- `get(key)` value ya saaf miss lautata hai, aur key ko most recent banata hai.
- `put(key, value)` insert ya update karta hai, key ko promote karta hai, aur size capacity se badhe to least recent key evict karta hai.
- Dono operation O(1) average time mein chalte hain. Victim dhoondhne ke liye poora cache scan nahi hota.
- Existing key update karne pe kabhi koi evict nahi hota, cache full ho tab bhi nahi.

Scope se bahar: time se expiry (TTL), byte mein size, aur thread safety. Har ek neeche naam wali extension hai, chupchaap chhodi hui cheez nahi.

### Classes: do structure kyun

```text
LruCache  capacity, map (key -> node), head, tail
Node      key, value, prev, next
          head = least recent end, tail = most recent end
get       map lookup, move node to tail
put       map lookup or new node, move to tail, evict head if over capacity
```

Koi ek structure kaafi nahi hai. `HashMap` key O(1) mein dhoondhta hai lekin order ke baare mein kuch nahi jaanta, isliye least recent key dhoondhna matlab sab scan karna: O(n). Linked list perfect order rakhti hai aur jaane hue node ko O(1) mein hata sakti hai, lekin key dhoondhna matlab list pe chalna: O(n). Saath mein woh ek doosre ki kamzori dhakte hain: map aapko node seedha deta hai, aur doubly linked list us node ko unlink karke chaar pointer theek karke tail pe dobara link karne deti hai, sab O(1). List doubly linked honi chahiye, kyunki unlink ko previous node chahiye; sirf `next` pointer hon to use dhoondhne ke liye scan karoge. Dummy head aur tail node dono sire ke special case hatate hain, isliye insert aur remove code ka teen ki jagah ek raasta hota hai.

### Design flow: get aur put

`get`: node map mein dekho. Na mile matlab miss value lautao aur kuch mat badlo — miss ko insert nahi karna chahiye, warna fail hue lookup cache ko kachre se bhar denge. Mile matlab node unlink karo, tail pe most recent banke link karo, value lautao. `put`: key hai to uski value update karo aur tail pe le jao; size nahi badalta, koi evict nahi hota. Key nayi hai to tail pe node banao, map mein jodo, aur size ab capacity se badhe to head node evict karo: use list se hatao aur, khaaskar, map se bhi. Map se hatana bhoolna ghost key chhod deta hai jise `get` ab bhi dhoondh leta hai. Insert ke baad evict karo, pehle nahi, taaki naya node surakshit recent sire pe baithe aur victim sach mein least recent ho.

Java yeh idea pehle se deta hai: access-order `true` wala `LinkedHashMap` aur override kiya `removeEldestEntry`. Asli code mein jab fit ho to wahi use karo. Interview mein haath se bana version banao jab poochha jaaye, kyunki sawal yahi test karta hai ki aap jaante ho woh kaam kyun karta hai. Imaandaari ki baat bhi note karo: HashMap operation O(1) average hain, guaranteed nahi; buri hash collision unhe gira sakti hai, aur "average" bolna hi sahi daava hai.

### Trade-offs

| | HashMap + doubly linked list | LinkedHashMap access-order | Keys ki ArrayList | LFU (least frequently used) |
| --- | --- | --- | --- | --- |
| Kya hai | Haath se bana LRU | Library LRU | Victim ke liye scan hoti list | Sabse kam use count evict |
| Syntax | Prev/next wala Node + map | `new LinkedHashMap<>(16, 0.75f, true)` | `list.remove(0)` | Har key ka count + bucket |
| Kab use karein | Interview, custom rule | Asli Java code, plain LRU | Bahut chhoti capacity, sirf sikhana | Stable garam set, scan se bachav |
| Speed ya memory | O(1) average get/put | O(1) average get/put | O(n) move aur search | Dhyaan se O(1), zyada memory |
| Aam galti | Evict pe map se hatana bhoolna | Access-order flag false reh jaana | Promote mein poora shift | Purani popular item kabhi nahi jaati |

Production code mein `LinkedHashMap` chuno aur jab design khud sawal ho to haath se bana version. LFU tab chuno jab ek baar ka scan kai key chhuke cache khaali kar de — LRU ki jaani kamzori, jise scan pollution kehte hain.

### Failure modes

| Failure | Kya toot-ta hai | Bachav |
| --- | --- | --- |
| List se evict, map se nahi | Ghost key `get` se ab bhi milti hai | Dono structure se ek evict step mein hatao |
| `get` promote nahi karta | Garam key agle mein evict | Har hit pe node tail pe le jao |
| Existing key ka update evict karta hai | Full cache ek bekasoor key khota hai | Pehle existence check karo; update raasta kabhi evict nahi karta |
| Miss placeholder insert karta hai | Kachra key cache bhar deti hain | Miss lautata hai aur kuch nahi badalta |
| Capacity 0 ya negative | Har put khud ko evict karta hai ya crash | Constructor mein mana karo |
| Do thread list aur map badalte hain | Bigde pointer, khoi entry | Synchronize karo, ya concurrent cache design; plain LRU yahan single-threaded hai |

### Extensibility, bina over-engineering ke

Har entry pe TTL: node pe expiry rakho, expired ko miss maano aur lazily hatao. Byte-size capacity: kul size ginno, budget ke neeche aane tak evict karo. Thread safety: pehle get/put ke aas-paas ek lock; striped lock tab jab contention naapa gaya ho. Abhi kya nahi banana: distributed cache. Woh hashing aur replication wala system-design sawal hai; yeh chapter woh single-machine core hai jispe woh banta hai.

## Example

Capacity 3. Put 1, 2, 3. Get 1. Put 4. Get 2. Get 3. Put 5. Output se pehle har eviction aur least se most recent tak final order guess karo.

```java LruCacheDemo.java run
import java.util.HashMap;
import java.util.Map;

class LruCache {
    static class Node {
        int key;
        String value;
        Node prev;
        Node next;

        Node(int key, String value) {
            this.key = key;
            this.value = value;
        }
    }

    final int capacity;
    final Map<Integer, Node> map = new HashMap<>();
    final Node head = new Node(-1, null); // dummy, least-recent side
    final Node tail = new Node(-1, null); // dummy, most-recent side

    LruCache(int capacity) {
        if (capacity <= 0) {
            throw new IllegalArgumentException("capacity must be positive");
        }
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
    }

    private void unlink(Node node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
    }

    private void linkAtTail(Node node) {
        node.prev = tail.prev;
        node.next = tail;
        tail.prev.next = node;
        tail.prev = node;
    }

    String get(int key) {
        Node node = map.get(key);
        if (node == null) {
            return "miss";
        }
        unlink(node);
        linkAtTail(node);
        return node.value;
    }

    String put(int key, String value) {
        Node node = map.get(key);
        if (node != null) {
            node.value = value;
            unlink(node);
            linkAtTail(node);
            return "put " + key + " updated";
        }
        node = new Node(key, value);
        map.put(key, node);
        linkAtTail(node);
        if (map.size() > capacity) {
            Node victim = head.next;
            unlink(victim);
            map.remove(victim.key);
            return "put " + key + " evict " + victim.key;
        }
        return "put " + key;
    }

    String order() {
        StringBuilder out = new StringBuilder("order LRU->MRU:");
        for (Node n = head.next; n != tail; n = n.next) {
            out.append(" ").append(n.key);
        }
        return out.toString();
    }
}

public class LruCacheDemo {
    public static void main(String[] args) {
        LruCache cache = new LruCache(3);
        System.out.println(cache.put(1, "A"));
        System.out.println(cache.put(2, "B"));
        System.out.println(cache.put(3, "C"));
        System.out.println("get 1 -> " + cache.get(1));
        System.out.println(cache.put(4, "D"));
        System.out.println("get 2 -> " + cache.get(2));
        System.out.println("get 3 -> " + cache.get(3));
        System.out.println(cache.put(5, "E"));
        System.out.println(cache.order());
    }
}
```

**Expected output**

```output
put 1
put 2
put 3
get 1 -> A
put 4 evict 2
get 2 -> miss
get 3 -> C
put 5 evict 1
order LRU->MRU: 4 3 5
```

Order trace karo, least se most recent. Teen put ke baad: 1, 2, 3. `get 1` 1 ko tail pe promote karta hai: 2, 3, 1. `put 4` size 4 ko capacity 3 se upar le jaata hai, isliye head victim 2 hai — 1 nahi, kyunki get ne use bacha liya. Order: 3, 1, 4. `get 2` miss hota hai aur kuch nahi badalta. `get 3` 3 ko promote karta hai: 1, 4, 3. `put 5` head evict karta hai, jo ab 1 hai. Final order 4, 3, 5. Har eviction ne woh key hatayi jo sabse der se chhui nahi gayi thi, get ko chhuna ginte hue.

Ab update raasta. Capacity 2: put 1, put 2, nayi value ke saath phir put 1, phir put 3, phir get 1 aur get 2. Guess karo kaun evict hota hai aur get 1 kya lautata hai.

```java LruUpdate.java run
import java.util.LinkedHashMap;
import java.util.Map;

class RecentCache extends LinkedHashMap<Integer, String> {
    final int capacity;

    RecentCache(int capacity) {
        super(16, 0.75f, true); // true = access order
        this.capacity = capacity;
    }

    @Override
    protected boolean removeEldestEntry(Map.Entry<Integer, String> eldest) {
        return size() > capacity;
    }
}

public class LruUpdate {
    public static void main(String[] args) {
        RecentCache cache = new RecentCache(2);
        cache.put(1, "A");
        cache.put(2, "B");
        cache.put(1, "A2");
        System.out.println("after update size " + cache.size());
        cache.put(3, "C");
        System.out.println("get 1 -> " + cache.get(1));
        System.out.println("get 2 -> " + cache.get(2));
        System.out.println("get 3 -> " + cache.get(3));
    }
}
```

**Expected output**

```output
after update size 2
get 1 -> A2
get 2 -> null
get 3 -> C
```

Key 1 update karna size 2 rakhta hai aur 1 ko promote karta hai, isliye order 2, 1 ho jaata hai. `put 3` phir eldest, 2, ko evict karta hai. `get 1` nayi value `A2` lautata hai, saabit karke update laga; `get 2` `null` lautata hai, yahan map ka miss signal. Yeh usi design ka library version hai: access-order `true` `get` ko promote karata hai, aur `removeEldestEntry` size capacity paar kare to evict karta hai. Woh `true` `false` hota to order insertion order hota, `get` promote nahi karta, aur garam key evict ho sakti thi — classic ek-flag bug.

Khud try karo. Capacity 2: put 1, put 2, get 1, get 2, put 3. Kaun evict hota hai?

:::answer
Key 1. Put ke baad order 1, 2 hai. `get 1` 1 ko promote karta hai: order 2, 1. `get 2` 2 ko promote karta hai: order 1, 2. Ab 1 phir least recent hai, isliye `put 3` 1 ko evict karta hai. Aakhiri chhuna jeet-ta hai; ek baar bach jaana key ko hamesha nahi bachata.
:::

## Common mistakes

- Sirf HashMap use karke victim ke liye scan karna, eviction ko O(n) banana.
- Singly linked list, taaki node unlink karne ke liye uske previous node ka scan lage.
- Bhoolna ki `get` ek use hai; garam key evict ho jaati hai.
- Full cache mein existing key ke update pe evict karna.
- Victim ko list se hatana lekin map se nahi, ghost key chhodna.
- Guaranteed O(1) bolna; HashMap O(1) average deta hai, aur average shabd matter karta hai.

## Summary

- **Do structure.** HashMap node dhoondhta hai, doubly linked list use order deti hai; har ek doosre ke O(n) chhed ko dhakta hai.
- **Get ek use hai.** Hit most recent pe promote hota hai; miss kuch nahi badalta.
- **Update kabhi evict nahi karta.** Existing key: nayi value, promote, size bina badlaav.
- **Dono se evict karo.** Head node ek hi step mein list aur map chhodta hai.
- **Library hai.** `LinkedHashMap` access-order yahi design hai; jab design khud sawal ho to haath se banao.

Agla chapter Snake and Ladder hai, jahan board jump ka map hai aur design sawal validation aur extensibility hain.

## Practice

1. Capacity 3: put 1, put 2, put 3, nayi value ke saath put 2, put 4. Put 4 kisey evict karta hai, aur final order kya hai?

:::answer
Key 1 evict hoti hai; final order LRU se MRU 3, 2, 4 hai. Teen put ke baad order 1, 2, 3 hai. 2 update karna use promote karta hai: 1, 3, 2, size ab bhi 3, koi evict nahi. `put 4` capacity paar karta hai aur head, 1, ko evict karta hai, 3, 2, 4 chhod ke.
:::

2. Capacity 1: put 7, get 7, put 8, get 7. Aakhiri get kya lautata hai, aur kyun?

:::answer
Miss (ya map version mein `null`). Capacity 1 ek entry rakhti hai; `put 8` 7 ko evict karta hai, ekmatra aur isliye least recent key. Pehle wala `get 7` 7 ko promote karta tha, lekin ek slot ke saath evict karne ke liye doosri key hai hi nahi.
:::

## Interview Q&A

:::qa
HashMap plus doubly linked list kyun? Ek structure kyun nahi?
---
Map akela key O(1) average mein dhoondhta hai lekin least recent ko bina scan nahi dhoondh sakta. List akeli order rakhti hai lekin key dhoondhna chalna hai. Saath mein, map node seedha deta hai aur doubly linked list use unlink karke tail pe O(1) mein dobara link karti hai, kyunki prev aur next dono jaane hue hain. Ek line mein bolo: "Dhoondhne ke liye map, order ke liye list."
:::

:::qa
Time complexity exactly kya hai?
---
Get aur put ke liye O(1) average, kyunki HashMap lookup average O(1) hai aur list pointer ka kaam constant hai. Worst case hash collision se girta hai. Main average bolta hoon, guaranteed nahi, aur dummy head aur tail ka zikr karta hoon jo sire ke case hatate hain.
:::

:::qa
LRU aur LFU — LRU kab haarta hai?
---
Jab ek baar ka scan kai key ek baar chhuta hai, LRU scan kachre se bhar jaata hai aur sach mein garam set evict kar deta hai; yahi scan pollution hai. LFU use count se evict karta hai aur scan se bachta hai, lekin purani popular item thandi hone ke baad bhi tiki reh sakti hai. LRU simple hai aur tez adapt karta hai; scan traffic jaana na ho to main wahi chunta hoon.
:::

:::qa
Is cache ko thread-safe kaise banaoge?
---
Pehla version: get aur put ke aas-paas ek lock, kyunki list aur map ek saath badalne chahiye. Yeh access ko serial karta hai, jo theek ho sakta hai. Contention naapa jaaye aur chubhe to striped lock ya dhyaan wale order ke saath concurrent design pe jao. Interview mein main haath se lock-free pointer surgery nahi banaunga.
:::

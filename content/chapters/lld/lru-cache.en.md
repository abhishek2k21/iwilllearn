---
title: "LRU cache"
slug: lru-cache
section: lld
description: "HashMap plus doubly linked list for O(1) get and put, an exact eviction trace, and why updating an existing key must not evict anyone."
tags: ["lru", "cache", "evict", "linked-list"]
code: java
template: concept
interview:
  prompt: "Design an in-memory cache holding at most 10,000 entries where get and put must both be O(1), and the least recently used entry is evicted. Walk me through it in 90 seconds, including edge cases."
  junior: "I will use a HashMap for fast lookup and remove the oldest entry when size crosses capacity. LinkedHashMap can also do this if we configure it properly in Java."
  senior: "I pair a HashMap from key to node with a doubly linked list ordered by recency, so get and put are both O(1): lookup, unlink, and move the node to the head. On insert beyond capacity, say 10,000, I evict the tail and delete its map entry too, keeping both structures in sync. Updating an existing key must move it to head without evicting anyone, and dummy head and tail nodes remove null checks; the trade-off is extra memory per entry and no thread safety unless I add locking, which then costs throughput."
---

## Why it matters

Your study desk holds only three books, so the rest stay in a cupboard across the room. When a fourth book arrives, you put back the one you have not opened for the longest time, because the books you touched today are likely needed again tomorrow.

A cache holds a few hot items close so the slow store is touched less. When it is full and a new item arrives, something must leave. Evict the wrong item and the next request misses, goes to the slow store, and the cache earns nothing. LRU — least recently used — bets that what was used recently will be used again soon. It is one of the most asked design questions because the naive version is slow and the fast version needs two structures working together.

Where you'll see this in a real job: database buffer pools, CDN edges, and CPU caches all evict by recency or a close cousin.

## Definition

Think of a small desk that holds three books. Every time you read a book, you put it back on top of the pile. When a fourth book arrives and the desk is full, the book at the bottom — the one untouched for longest — goes back to the shelf. That bottom book is the **least recently used** entry. A **get** counts as use, exactly like a **put**, because reading a book is what makes it hot.

## How it works

### Requirements first

- Fixed capacity, chosen at creation. Capacity 0 is rejected; a cache that holds nothing is a bug, not a design.
- `get(key)` returns the value or a clear miss, and promotes the key to most recent.
- `put(key, value)` inserts or updates, promotes the key, and evicts the least recent key when size exceeds capacity.
- Both operations run in O(1) average time. No scanning the whole cache to find the victim.
- Updating an existing key never evicts anyone, even when the cache is full.

Out of scope: expiry by time (TTL), size in bytes, and thread safety. Each is a named extension below, not a silent omission.

### Classes: why two structures

```text
LruCache  capacity, map (key -> node), head, tail
Node      key, value, prev, next
          head = least recent end, tail = most recent end
get       map lookup, move node to tail
put       map lookup or new node, move to tail, evict head if over capacity
```

Neither structure alone is enough. A `HashMap` finds a key in O(1) but knows nothing about order, so finding the least recent key means scanning everything: O(n). A linked list keeps perfect order and can remove a known node in O(1), but finding a key means walking the list: O(n). Together they cover each other's weakness: the map hands you the node directly, and the doubly linked list lets you unlink that node and re-link it at the tail by fixing four pointers, all O(1). The list must be doubly linked, because unlinking needs the previous node; with only `next` pointers you would scan to find it. Dummy head and tail nodes remove the special cases at both ends, so insert and remove code has one path instead of three.

### Design flow: get and put

`get`: look up the node in the map. Missing means return the miss value and change nothing — a miss must not insert, or failed lookups would fill the cache with junk. Found means unlink the node, link it at the tail as most recent, return its value. `put`: if the key exists, update its value and move it to the tail; size does not change, nobody is evicted. If the key is new, create a node at the tail, add it to the map, and if size now exceeds capacity, evict the head node: remove it from the list and, critically, from the map too. Forgetting the map removal leaves a ghost key that `get` still finds. Evict after inserting, not before, so the new node sits safely at the recent end and the victim is truly the least recent.

Java already ships this idea: `LinkedHashMap` with access-order `true` and an overridden `removeEldestEntry`. Use it in real code when it fits. Build the hand-rolled version in the interview when asked, because the question is testing whether you know why it works. Also note the honesty point: HashMap operations are O(1) average, not guaranteed; pathological hash collisions can degrade them, and saying "average" is the correct claim.

### Trade-offs

| | HashMap + doubly linked list | LinkedHashMap access-order | ArrayList of keys | LFU (least frequently used) |
| --- | --- | --- | --- | --- |
| What it is | Hand-rolled LRU | Library LRU | List scanned for victim | Evict lowest use count |
| Syntax | Node with prev/next + map | `new LinkedHashMap<>(16, 0.75f, true)` | `list.remove(0)` | Count per key + buckets |
| When to use | Interview, custom rules | Real Java code, plain LRU | Tiny capacity, teaching only | Stable hot set, scan resistance |
| Speed or memory | O(1) average get/put | O(1) average get/put | O(n) move and search | O(1) with care, more memory |
| Common pitfall | Forgetting map removal on evict | Access-order flag left false | Promoting costs a full shift | Old popular items never leave |

Pick `LinkedHashMap` in production code and the hand-rolled version when the design itself is the question. Pick LFU only when a one-time scan of many keys would flush the cache — LRU's known weakness, called scan pollution.

### Failure modes

| Failure | What breaks | Mitigation |
| --- | --- | --- |
| Evict from list but not map | Ghost key still returned by `get` | Remove from both structures in one evict step |
| `get` does not promote | Hot key evicted next | Move node to tail on every hit |
| Update of existing key evicts | Full cache loses an innocent key | Check existence first; update path never evicts |
| Miss inserts a placeholder | Junk keys fill the cache | Miss returns and changes nothing |
| Capacity 0 or negative | Every put evicts itself or crashes | Reject in constructor |
| Two threads mutate list and map | Corrupted pointers, lost entries | Synchronize, or use a concurrent cache design; plain LRU here is single-threaded |

### Extensibility, without over-engineering

TTL per entry: store expiry on the node, treat expired as miss and remove lazily. Byte-size capacity: track total size, evict until under budget. Thread safety: one lock around get/put first; striped locks only when contention is measured. What not to build yet: a distributed cache. That is a system-design question with hashing and replication; this chapter is the single-machine core it builds on.

## Example

Capacity 3. Put 1, 2, 3. Get 1. Put 4. Get 2. Get 3. Put 5. Guess each eviction and the final order from least to most recent before the output.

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

Trace the order, least to most recent. After three puts: 1, 2, 3. `get 1` promotes 1 to the tail: 2, 3, 1. `put 4` makes size 4 over capacity 3, so the head victim is 2 — not 1, because the get rescued it. Order: 3, 1, 4. `get 2` misses and changes nothing. `get 3` promotes 3: 1, 4, 3. `put 5` evicts the head, which is now 1. Final order 4, 3, 5. Every eviction removed the key untouched for longest, counting gets as touches.

Now the update path. Capacity 2: put 1, put 2, put 1 again with a new value, then put 3, then get 1 and get 2. Guess who is evicted and what get 1 returns.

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

Updating key 1 keeps size at 2 and promotes 1, so order becomes 2, 1. `put 3` then evicts the eldest, 2. `get 1` returns the new value `A2`, proving the update landed; `get 2` returns `null`, the map's miss signal here. This is the library version of the same design: access-order `true` makes `get` promote, and `removeEldestEntry` evicts when size passes capacity. If that `true` were `false`, order would be insertion order, `get` would not promote, and a hot key could be evicted — the classic one-flag bug.

Try it yourself. Capacity 2: put 1, put 2, get 1, get 2, put 3. Who is evicted?

:::answer
Key 1. Order after puts is 1, 2. `get 1` promotes 1: order 2, 1. `get 2` promotes 2: order 1, 2. Now 1 is least recent again, so `put 3` evicts 1. The last touch wins; being rescued once does not protect a key forever.
:::

## Common mistakes

- Using only a HashMap and scanning for the victim, making eviction O(n).
- Singly linked list, so unlinking a node needs a scan for its previous node.
- Forgetting that `get` is a use; the hot key gets evicted.
- Evicting on update of an existing key in a full cache.
- Removing the victim from the list but not the map, leaving a ghost key.
- Claiming guaranteed O(1); HashMap gives O(1) average, and the word average matters.

## Summary

- **Two structures.** HashMap finds the node, doubly linked list orders it; each covers the other's O(n) hole.
- **Get is a use.** Hits promote to most recent; misses change nothing.
- **Update never evicts.** Existing key: new value, promote, size unchanged.
- **Evict from both.** Head node leaves list and map in the same step.
- **Library exists.** `LinkedHashMap` access-order is this design; hand-roll when the design is the question.

The next chapter is Snake and Ladder, where the board is a map of jumps and the design questions are validation and extensibility.

## Practice

1. Capacity 3: put 1, put 2, put 3, put 2 with a new value, put 4. Who is evicted by put 4, and what is the final order?

:::answer
Key 1 is evicted; final order LRU to MRU is 3, 2, 4. After three puts order is 1, 2, 3. Updating 2 promotes it: 1, 3, 2, size still 3, nobody evicted. `put 4` exceeds capacity and evicts the head, 1, leaving 3, 2, 4.
:::

2. Capacity 1: put 7, get 7, put 8, get 7. What does the last get return, and why?

:::answer
Miss (or `null` in the map version). Capacity 1 holds one entry; `put 8` evicts 7, the only and therefore least recent key. The earlier `get 7` promoted 7, but with one slot there is no other key to evict instead.
:::

## Interview Q&A

:::qa
Why HashMap plus doubly linked list? Why not one structure?
---
The map alone finds keys in O(1) average but cannot find the least recent without scanning. The list alone keeps order but finding a key is a walk. Together, the map gives the node directly and the doubly linked list unlinks and re-links it at the tail in O(1), because prev and next are both known. Say it in one line: "Map for finding, list for ordering."
:::

:::qa
What is the time complexity, exactly?
---
O(1) average for get and put, because HashMap lookup is average O(1) and the list pointer work is constant. Worst case degrades with hash collisions. I say average, not guaranteed, and I mention dummy head and tail removing end-case branches.
:::

:::qa
LRU versus LFU — when does LRU lose?
---
When a one-time scan touches many keys once, LRU fills with scan junk and evicts the truly hot set; that is scan pollution. LFU evicts by use count and resists scans, but old popular items can linger after they cool. LRU is simpler and adapts faster; I pick it unless scan traffic is known.
:::

:::qa
How would you make this cache thread-safe?
---
First version: one lock around get and put, because list and map must change together. That serializes access, which may be fine. If contention is measured and hurts, move to striped locks or a concurrent design with careful ordering. I would not hand-roll lock-free pointer surgery in an interview.
:::

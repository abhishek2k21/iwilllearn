---
title: "Concurrent collections"
slug: concurrent-collections
section: java-concurrency
description: "merge adds 50 and 50 on one key. putIfAbsent keeps the first value, and a null value is rejected."
tags: ["concurrent-hash-map", "merge", "put-if-absent"]
code: java
template: concept
interview:
  prompt: "Two requests update the same subject score in a HashMap and entries vanish, containsKey then put overwrites, and someone stores a null value. In 90 seconds: which collection and which methods fix this?"
  junior: "HashMap is fine if we synchronize the put method, and containsKey check before put prevents overwrite. ConcurrentHashMap is same as HashMap but faster, and its iterator gives snapshot of map at that time."
  senior: "HashMap makes no promise under concurrent put; entries can vanish without a clean exception. ConcurrentHashMap makes one key atomic: merge combines two 50s into 100 and putIfAbsent keeps check and store in one step, while containsKey then put is still a race. Null keys and values are rejected so null means absent. The iterator is weakly consistent, not a snapshot, and size can be transient. I keep compute functions short because the bin stays locked while they run, and use CopyOnWriteArrayList only for read-heavy lists, since every write copies the whole array."
---

## Why it matters

Think of a shared notice board where many people pin and replace notes at the same time. If everyone must lock the whole board for every note, work slows down, but letting everyone write freely can lose notes. `ConcurrentHashMap` is built for that shared-board case, coordinating each key without one whole-board lock.

A `HashMap` is not built for concurrent `put()` calls from multiple threads: entries can silently vanish, and the JDK does not even guarantee a clean exception. `ConcurrentHashMap` supports concurrent `put()`, `get()`, and `merge()` without locking the entire table on every call. Interviewers frequently ask about check-then-act bugs and why `null` keys and values are rejected. Where you'll see this in a real job: two requests update the same subject's score, and doing a `containsKey()` check followed by `put()` lets one request overwrite the other.

## Definition

Picture a register where every key has its own page. Two clerks can write on two different pages at once, and the clerk who changes one page locks only that page, not the whole register.

A `ConcurrentHashMap` is a thread-safe map that multiple threads can read and write at the same time without locking the whole map. Its retrievals are **weakly consistent**, meaning a `get()` on a key reflects the most recent completed update for that key. Methods like `merge()` combine the lookup, insert, and update of a single key into one atomic step. For example, two `merge()` calls adding `50` to `"math"` result in `100` from `get()`, while passing a `null` value throws `NullPointerException`.

## How it works

### merge is atomic on one key

`merge(key, value, remapping)` inserts `value` if `key` is absent, or passes the existing value and new `value` to the remapping function and stores the result if `key` is already present. Using `Integer::sum` adds the two integers together. In `MergeScores`, two threads each call `merge("math", 50, Integer::sum)`: the first call finds `"math"` absent and stores `50`, and the second finds `50` and stores `100`. Because that read-and-update happens atomically for that key, neither `50` is lost, and `get("math")` prints `100` after both `join()` calls complete.

Atomicity applies to one key at a time, not across multiple keys: `"math"` can be updated while `"lab"` still holds its old value. If two keys must change together as a single unit, you need a single object holding both values; this chapter keeps the focus on single-key atomicity.

### putIfAbsent and null

`putIfAbsent(key, value)` inserts `value` only when the key is absent, returning the previous value or `null` if none existed. In `PutIfAbsent`, the first call prints `"null"` (via `String.valueOf`) and stores `100`, while the second call returns `100` and leaves `50` unused. Calling `marks.put("lab", null)` throws `NullPointerException`: unlike `HashMap` (which allows one `null` key and `null` values), `ConcurrentHashMap` rejects both because `null` is reserved to mean "no previous mapping existed."

Calling `containsKey()` followed by `put()` is a **check-then-act** race: two threads can both see the key as absent and both call `put()`, letting the second write overwrite the first. Having a `ConcurrentHashMap` does not make two separate calls atomic together—use `putIfAbsent()`, `merge()`, or `compute()` to keep the check and write in one atomic call.

### The iterator is not a snapshot

An iterator over a `ConcurrentHashMap` never throws `ConcurrentModificationException` the way a `HashMap` iterator does. Instead, it is **weakly consistent**: updates made while iterating may or may not appear, so never treat it as a frozen snapshot. Likewise, avoid using `size()` to drive control-flow decisions while other threads are writing, since it reflects a transient count suited for monitoring rather than synchronization.

`Collections.synchronizedMap` wraps an entire map in a single lock, forcing every call to take that lock and requiring you to hold the lock manually during iteration. `ConcurrentHashMap` allows updates to different buckets to proceed concurrently and provides atomic per-key operations like `merge()` and `putIfAbsent()` that a synchronized wrapper does not offer.

| | HashMap | ConcurrentHashMap |
| --- | --- | --- |
| What it is | A map for one thread | Reads and writes from many threads |
| Syntax | `put` | `merge`, `putIfAbsent` |
| When to use | Only one thread writes | Two requests update one key |
| Speed or memory | A simple table | Updates without locking the whole map |
| Common pitfall | `put` from two threads | A separate `put` after `containsKey` |

Which one should you pick? Use a `HashMap` when one thread writes. Use a `ConcurrentHashMap` when two threads change one key, and do the compound step with `merge` or `putIfAbsent`.

### compute: atomic, but keep the function short

`compute(key, fn)` and `computeIfAbsent(key, fn)` do the read, the decision, and the write for one key as one atomic step, so two threads cannot both create a value for the same absent key. Returning `null` from the function removes the entry, or stores nothing if it was absent. The catch is that the function runs while that key's bin is locked: a slow function blocks other updates to keys in the same bin, and calling `compute` on the same map from inside the function can throw `IllegalStateException` or stall. Keep the function short, and never update the same map inside it.

### CopyOnWriteArrayList: pay on write, read for free

`CopyOnWriteArrayList` is the list cousin. Every `add` or `remove` copies the whole internal array, so a write costs O(n) time and a fresh array, while reads take no lock at all. Its iterator is a true snapshot of the array it started with, which is stronger than the weakly consistent iterator above, and it never throws `ConcurrentModificationException`. That trade suits read-heavy lists that change rarely, such as registered listeners. It is a poor fit for a large list with frequent writes, where every write copies everything.

| | ConcurrentHashMap iterator | CopyOnWriteArrayList iterator |
| --- | --- | --- |
| What it is | Weakly consistent view | Snapshot of the starting array |
| Syntax | `marks.keySet().iterator()` | `marks.iterator()` |
| When to use | Updates during iteration are acceptable | Iteration must see one fixed state |
| Speed or memory | No copy, updates may or may not appear | Write copies the array, O(n) |
| Common pitfall | Treating it as a snapshot | Frequent writes on a big list |

Which one should you pick? A map with many writers wants `ConcurrentHashMap`; a list read far more than it is written wants `CopyOnWriteArrayList`. The copy cost is the price of the snapshot.

## Example

Two threads merge `50` into the key `math`. Guess the line after the joins.

```java MergeScores.java run
import java.util.concurrent.ConcurrentHashMap;
public class MergeScores {
    public static void main(String[] args) throws Exception {
        // two merges on one key add 50 and 50, and the print is after both joins
        ConcurrentHashMap<String, Integer> marks = new ConcurrentHashMap<>();
        Thread a = new Thread(() -> marks.merge("math", 50, Integer::sum));
        Thread b = new Thread(() -> marks.merge("math", 50, Integer::sum));
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(marks.get("math"));
    }
}
```

**Expected output**

```output
100
```

The first merge finds `math` absent and stores `50`. The second finds `50` and stores `50 + 50`. Because the step is atomic, the two `50`s do not erase each other. `get` is after both joins.

The first `putIfAbsent` stores `100`. The second returns the old value. `null` is rejected. Guess the four lines.

```java PutIfAbsent.java run
import java.util.concurrent.ConcurrentHashMap;
public class PutIfAbsent {
    public static void main(String[] args) {
        // the first put stores 100, the second keeps it, and a null value is rejected
        ConcurrentHashMap<String, Integer> marks = new ConcurrentHashMap<>();
        System.out.println(String.valueOf(marks.putIfAbsent("math", 100)));
        System.out.println(marks.putIfAbsent("math", 50));
        try {
            marks.put("lab", null);
            System.out.println("stored");
        } catch (NullPointerException ex) {
            System.out.println("null rejected");
        }
        System.out.println(marks.get("math"));
    }
}
```

**Expected output**

```output
null
100
null rejected
100
```

The first return is `null`, which means there was no value yet. `String.valueOf` prints the word `null`. The second call returns the stored `100`, so `50` is ignored. The null put on `lab` does not change the map. The last line reads `math` and prints `100`. This file is one thread, so the returns stay in order.

The iterator starts, then `30` is added. Guess the three lines.

```java CowSnapshot.java run
import java.util.Iterator;
import java.util.concurrent.CopyOnWriteArrayList;
public class CowSnapshot {
    public static void main(String[] args) {
        // the iterator keeps the array it started with
        CopyOnWriteArrayList<Integer> marks = new CopyOnWriteArrayList<>();
        marks.add(10);
        marks.add(20);
        Iterator<Integer> it = marks.iterator();
        marks.add(30);
        while (it.hasNext()) {
            System.out.println(it.next());
        }
        System.out.println(marks);
    }
}
```

**Expected output**

```output
10
20
[10, 20, 30]
```

The iterator holds the old array with `10` and `20`, so `30` never appears in the loop. The list itself did change, which the last line shows. That frozen view is the snapshot you paid for with the copy on `add`.

Try it yourself. Two threads run `if (!marks.containsKey("math")) marks.put("math", 50)`. Does a `ConcurrentHashMap` make that pair safe?

:::answer
It does not. Both threads can see the key as absent, then both can `put`. The second `put` replaces the first. `putIfAbsent` or `merge` keeps the check and the write in one call. A separate `containsKey` does not make that promise.
:::

## Common mistakes

- Sharing a `HashMap` with threads that call `put`. The class does not promise a concurrent update.
- Checking `containsKey` and then calling `put`. That pair is still a race on this map.
- Calling the iterator a snapshot. An update in the middle may or may not appear, and there is no exception.
- Trying to store a `null` value. You get `NullPointerException`, which a `HashMap` would not throw for a null value.

- Doing slow work, or updating the same map, inside a `compute` function. The bin stays locked while it runs.

- Using `CopyOnWriteArrayList` for frequent writes. Every write copies the whole array.

## Summary

- **One key.** `merge` stores the value when the key is absent and replaces it with the function when it is present. Two `50`s become `100`.
- **putIfAbsent.** The first call returns `null` and stores `100`. The second returns `100`.
- **null.** Both a null key and a null value are rejected. The sample prints `null rejected`.
- **Check-then-act.** A separate `put` after `containsKey` is still a race.
- **Weak iterator.** Iteration does not throw, and it is not a snapshot. `get` stays after `join`.

The next chapter is Deadlock and livelock. There a circle of waits breaks with one lock order.

## Practice

1. Two threads merge into `"science"`: one merges `30`, the other merges `40`, then a third merges `-5`, all with `Integer::sum`. After the joins, what does `get("science")` return?

:::answer
`65`, because 30 + 40 - 5 = 65. The first merge stores `30`, and each later merge adds to the current value atomically on that one key, so no delta is lost whatever the order.
:::

2. A `CopyOnWriteArrayList` holds `[5, 15]`. An iterator is created, then `25` is added, then the iterator is drained. What does the iterator print, and what is the list afterwards?

:::answer
The iterator prints `5` and `15` only, because it holds the snapshot array from before the add. The list itself is `[5, 15, 25]`. The add copied the array instead of changing the one the iterator sees.
:::

## Interview Q&A

:::qa
How is ConcurrentHashMap different from HashMap?
---
A `HashMap` makes no promise about `put` from two threads. Entries can disappear, and an exception is not guaranteed. A `ConcurrentHashMap` is built for concurrent reads and writes. `merge` and `putIfAbsent` on one key are atomic. A null key and a null value are both rejected.
:::

:::qa
What does merge do on one key?
---
When the key is absent, it stores the new value. When the key is present, it combines the old value and the new value with the function and stores the result. `Integer::sum` turns two `50`s into `100`. A second key is not part of that step. After both joins, `get` shows that `100`.
:::

:::qa
Why is put after containsKey still a race?
---
Two threads can both see the key as absent in the check. Then both can `put`, and the second erases the first. The map being concurrent does not make that pair one call. `putIfAbsent` keeps the check and the store in one step, and it returns the previous value.
:::

:::qa
Why is the iterator not a snapshot?
---
The iterator does not throw `ConcurrentModificationException`. An update that happens during the iteration may or may not appear. That is called weakly consistent. `size` can also be a transient state while other threads are writing. The sample reads one key with `get`, after `join`.
:::

:::qa
When is CopyOnWriteArrayList the right choice, and when is it a trap?
---
It fits a list that is read constantly and written rarely, like a listener list, because reads take no lock and iterators see a stable snapshot. It is a trap when writes are frequent or the list is large, because every write copies the whole array. `CowSnapshot` shows the snapshot: the iterator prints `10` and `20` even after `30` is added.
:::

Say it in the interview: "`ConcurrentHashMap` makes one key's update atomic with `merge` or `compute`, rejects nulls so `null` can mean absent, and its iterator is weakly consistent, not a snapshot. For a read-heavy list I would pay the copy cost of `CopyOnWriteArrayList` instead."

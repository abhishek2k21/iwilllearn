---
title: Maps
slug: maps
section: java-core
description: A map stores key-value pairs for fast lookup (O(1) average in HashMap), where putting an existing key replaces its value.
tags: [hashmap, treemap, buckets]
template: concept
interview:
  prompt: "Explain HashMap internals in 90 seconds: hashing, buckets, treeification, resize, and why mutable keys are dangerous. What changed after Java 8?"
  junior: "HashMap stores key-value pairs using hashCode and equals. When bucket has many entries it becomes tree for speed. Resize doubles size when load factor crosses. Mutable key is bad practice."
  senior: "Keys are spread by hash into buckets; collisions chain, and a bucket treeifies at 8 entries when capacity is at least 64, giving O(log n) worst case instead of O(n). Resize rehashes at load factor 0.75. A mutated key changes its hash, so the entry sits in the wrong bucket and becomes unreachable."
---

## Why it matters

To find marks by name, scanning the whole list is slow. In a map, the name is the key and the marks are the value. Give the key, get the value at once. One key stays only once.

### First, these 3 things

- In a set, every value is only once. `add`, `contains`, and `size()` are set work.
- `import` brings a class from another package, like `java.util.HashMap`.
- The for-each loop gives every value one by one.

## Definition

A map is a group of key-value pairs. The key is the identity, like a name. The value is that key's data, like marks. Every key is only once. Putting a value again on the same key changes the old value; a new pair is not made.

## How it works

There are three common classes to make a map:

| Class | What order stays |
| --- | --- |
| `HashMap` | No fixed order; the fastest common choice |
| `LinkedHashMap` | The order in which keys were added |
| `TreeMap` | Sorted order of keys |

The main work is this:

- `put(key, value)` puts a pair. If the key is already there, the old value changes.
- `get(key)` gives the value. If the key is not there, you get `null`. `null` means: nothing.
- `getOrDefault(key, 0)` gives `0` if the key is not found. This saves you from the `null` mistake.
- `containsKey(key)` tells whether the key is there. `remove(key)` removes the pair. `size()` gives the count of pairs.
- To see all pairs, loop over `entrySet()`. From every `entry` you get `getKey()` and `getValue()`.

Inside, `HashMap` chooses a bucket from the key's `hashCode()`. A bucket means one small box in which some pairs stay. That is why searching is usually very fast, called O(1) average. If many pairs come into one bucket, after Java 8 it can become a small tree, so searching does not become slow. When pairs grow, the map also makes its size bigger, called resize.

One special thing: after making a key, do not change that key. If the key changes, its `hashCode()` can change. Then the map will search in the wrong bucket and the value will not be found. That is why a not-changing thing like `String` or an id is good for a key.

:::check
Q: What does `Map<String, Integer> m = new HashMap<>(); m.put("a", 1); m.put("a", 2); System.out.println(m.get("a"));` print?
- [ ] `1`
- [x] `2`
- [ ] Compile error
Why: Keys in a `Map` are unique, so calling `put` with an existing key overwrites its previous value.
:::

## Example

Now see the full program. The value of `Aman` was put twice, but the pair stayed one. `LinkedHashMap` is used so the order stays fixed.

```java MapDemo.java run
import java.util.LinkedHashMap;
import java.util.Map;

public class MapDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        LinkedHashMap<String, Integer> scores = new LinkedHashMap<>();
        scores.put("Aman", 80);
        scores.put("Meera", 90);
        scores.put("Aman", 85);
        System.out.println(scores.get("Aman"));
        System.out.println(scores.getOrDefault("Ravi", 0));
        System.out.println(scores.containsKey("Meera"));
        System.out.println(scores.size());
        for (Map.Entry<String, Integer> entry : scores.entrySet()) {
            System.out.println(entry.getKey() + "=" + entry.getValue());
        }
    }
}
```

```output
85
0
true
2
Aman=85
Meera=90
```

Meaning of every line:

- `import java.util.LinkedHashMap;` — the `LinkedHashMap` class is brought in.
- `import java.util.Map;` — `Map` is brought in, because `Map.Entry` is written in the loop.
- `LinkedHashMap<String, Integer> scores = new LinkedHashMap<>();` — an empty map is made. The key will be `String`, the value will be `Integer`.
- `scores.put("Aman", 80);` — `80` is joined with the `Aman` key.
- `scores.put("Meera", 90);` — `90` is joined with the `Meera` key.
- `scores.put("Aman", 85);` — `Aman` is already there, so `80` changed to `85`. A new pair was not made.
- `System.out.println(scores.get("Aman"));` — the value of `Aman`, `85`, is printed.
- `System.out.println(scores.getOrDefault("Ravi", 0));` — `Ravi` is not in the map, so the default `0` is printed.
- `System.out.println(scores.containsKey("Meera"));` — the `Meera` key is there, so `true` is printed.
- `System.out.println(scores.size());` — there are 2 pairs in all, so `2` is printed. `put` was done three times, but one key was repeated.
- `for (Map.Entry<String, Integer> entry : scores.entrySet()) {` — every pair will come one by one into `entry`, in the adding order.
- `System.out.println(entry.getKey() + "=" + entry.getValue());` — first `Aman=85`, then `Meera=90` is printed.

:::check
Q: If key `"x"` is missing from `map`, what does `map.getOrDefault("x", 0)` return?
- [ ] `null`
- [x] `0`
- [ ] `NullPointerException`
Why: `getOrDefault` returns the provided default value (`0`) when the key is absent instead of `null`.
:::

## Common mistakes

- Putting again on the same key and thinking two pairs are made. The old value changes; the size does not grow.
- Putting the `null` from `get` for a missing key straight into an `int`. The program falls with `NullPointerException`. Use `getOrDefault`.
- Trusting the print order of `HashMap`. If fixed order is needed use `LinkedHashMap`; if sorted is needed use `TreeMap`.
- Changing the key after putting it in the map. Then the value is not found on searching.

## Summary

- A map has key-value pairs. Every key is only once.
- Putting again on the same key changes the old value.
- `get` gives `null` when not found. `getOrDefault` gives a safe default.
- `HashMap` is fast but order is not fixed. `LinkedHashMap` keeps adding order, `TreeMap` keeps sorted order.
- Do not change a key after putting it in the map.

## Practice

1. Try yourself: make a `LinkedHashMap<String, Integer>`. Put `50` on `Apple`, `30` on `Banana`, then `55` on `Apple`. Print `get("Apple")` and `size()`, then print all pairs with a loop.

:::answer
```java MyMap.java run
import java.util.LinkedHashMap;
import java.util.Map;

public class MyMap {
    public static void main(String[] args) {
        // khud try wala program
        LinkedHashMap<String, Integer> price = new LinkedHashMap<>();
        price.put("Apple", 50);
        price.put("Banana", 30);
        price.put("Apple", 55);
        System.out.println(price.get("Apple"));
        System.out.println(price.size());
        for (Map.Entry<String, Integer> entry : price.entrySet()) {
            System.out.println(entry.getKey() + "=" + entry.getValue());
        }
    }
}
```

```output
55
2
Apple=55
Banana=30
```

The value of `Apple` changed from `50` to `55`. The pairs stayed 2, so the size is `2`.
:::

:::fix
Task: Fix the `NullPointerException` when looking up missing key `"Meera"` so the program prints `80`.
Hint: `scores.get("Meera")` returns `null`; replace it with `scores.getOrDefault("Meera", 0)`.
Why: Unboxing a `null` `Integer` from `get()` into a primitive `int` throws `NullPointerException`, whereas `getOrDefault("Meera", 0)` safely returns `0`.
Expected: 80
Code:
import java.util.HashMap;
import java.util.Map;

public class FixMapLookup {
  public static void main(String[] args) {
    Map<String, Integer> scores = new HashMap<>();
    scores.put("Aman", 80);
    int bonus = scores.get("Meera");
    System.out.println(scores.get("Aman") + bonus);
  }
}
:::

## Interview Q&A

:::qa
What happens on putting again on the same key in a map?
---
The old value is replaced by the new value. A map keeps only one pair for a key, so no new pair is made and the size does not grow. Example: after `put("a", 1)` and then `put("a", 2)`, `get("a")` now gives `2` and the size stays `1`. If the old value is needed, save it first, because `put` also returns the old value.
:::

:::qa
What is the difference between `get` and `getOrDefault`?
---
If the key is not found, `get` gives `null`, which can crash the program when put into an `int`. `getOrDefault` gives the given default, so it is safe.
:::

:::qa
When do we use `HashMap`, `LinkedHashMap`, and `TreeMap`?
---
For only fast searching, `HashMap`. If adding order is needed, `LinkedHashMap`. If keys sorted are needed, `TreeMap`.
:::

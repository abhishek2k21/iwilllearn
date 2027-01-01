---
title: Sets
slug: sets
section: java-core
description: A Set stores unique values with no duplicates, while HashSet, LinkedHashSet, and TreeSet differ in ordering.
tags: [hashset, treeset, hashcode]
template: concept
interview:
  prompt: "You put mutable User objects into a HashSet, then update user.email and find set.contains(user) returns false. In 90 seconds: why did it vanish and how do HashSet vs TreeSet differ?"
  junior: "HashSet uses hashCode and equals, so if the email changes the object no longer matches what was stored in the set."
  senior: "HashSet hashes into a bucket at insertion time (O(1) average); mutating a field used in hashCode()/equals() strands the object in the wrong bucket so contains()/remove() return false and leak memory. Use immutable keys/IDs in HashSet, LinkedHashSet for insertion order, or TreeSet (O(log N) Red-Black tree) when you need sorted range queries."
---

## Why it matters

If one city comes twice in a list of cities, it is wrong. In a set, one value stays only once. On adding again, nothing happens; the duplicate stops by itself.

### First, these 3 things

- In a list, values stay one after another and a duplicate can also come. `add`, `size()`, and `contains` are list work.
- `import` brings a class of another package.
- The for-each loop gives every value one by one, like `for (String name : names)`.

## Definition

A set is a group of values in which every value is only once. On adding a duplicate value, the set does not take it. There is no index in a set, so there is no work like `get(0)`. Whether a value is there or not is known from `contains`.

## How it works

There are three common classes to make a set:

| Class | How the order will stay |
| --- | --- |
| `HashSet` | No fixed order |
| `LinkedHashSet` | The order in which it was added, that same order |
| `TreeSet` | Sorted order, like A to Z |

In the program below, `LinkedHashSet` is used, so the order of the output stays fixed. In `HashSet`, there is no guarantee that the print order will be the same every time.

The work is just like a list: `add` joins, `remove` removes, `contains` checks, `size()` gives the count. The only difference is that a duplicate will not come and an index will not be found.

:::check
Q: What does `Set<String> s = new HashSet<>(); s.add("a"); s.add("b"); s.add("a"); System.out.println(s.size());` print?
- [ ] `3`
- [x] `2`
- [ ] Compile error
Why: A `Set` rejects duplicates, so the second `s.add("a")` returns `false` and the size stays `2`.
:::

## Example

Now look at the full program. `Patna` was added twice, but it stayed only once.

```java SetDemo.java run
import java.util.LinkedHashSet;

public class SetDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        LinkedHashSet<String> cities = new LinkedHashSet<>();
        cities.add("Patna");
        cities.add("Delhi");
        cities.add("Patna");
        cities.add("Mumbai");
        System.out.println(cities.size());
        System.out.println(cities.contains("Delhi"));
        cities.remove("Delhi");
        System.out.println(cities.contains("Delhi"));
        for (String city : cities) {
            System.out.println(city);
        }
    }
}
```

```output
3
true
false
Patna
Mumbai
```

What each line means:

- `import java.util.LinkedHashSet;` — the `LinkedHashSet` class is brought.
- `LinkedHashSet<String> cities = new LinkedHashSet<>();` — an empty set is made. Only `String` will go in it.
- `cities.add("Patna");` — `Patna` is added.
- `cities.add("Delhi");` — `Delhi` is added.
- `cities.add("Patna");` — there was a try to add `Patna` again. The set did not take it, because it is already there.
- `cities.add("Mumbai");` — `Mumbai` is added.
- `System.out.println(cities.size());` — there are 3 cities in total, so `3` prints. Add was done four times, but one duplicate stopped.
- `System.out.println(cities.contains("Delhi"));` — `Delhi` is in the set, so `true` prints.
- `cities.remove("Delhi");` — `Delhi` was removed.
- `System.out.println(cities.contains("Delhi"));` — now `Delhi` is not there, so `false` prints.
- `for (String city : cities) {` — every city will come one by one into `city`, in the adding order.
- `System.out.println(city);` — first `Patna`, then `Mumbai` printed.

:::check
Q: Which `Set` implementation keeps unique elements in sorted order?
- [ ] `HashSet`
- [x] `TreeSet`
- [ ] `LinkedHashSet`
Why: `HashSet` has no ordering guarantee and `LinkedHashSet` keeps insertion order, while `TreeSet` keeps elements sorted.
:::

## Common mistakes

- Asking for a value by index in a set, like `cities.get(0)`. There is no index in a set at all. If you want a value, run a loop or check with `contains`.
- Trusting the print order of `HashSet`. If a fixed order is needed, use `LinkedHashSet` or `TreeSet`.
- Forgetting `import`. Without import, Java will not find the set class.

## Summary

- In a set, every value is only once. A duplicate stops.
- There is no index in a set. Check with `contains` whether a value is there or not.
- The order of `HashSet` is not fixed; `LinkedHashSet` keeps the adding order.
- `TreeSet` keeps values in sorted order.
- `add`, `remove`, `contains`, `size()` — the work is just like a list.

## Practice

1. Try it yourself: make a `LinkedHashSet<Integer>`. Add `5`, `10`, `5`, `15` to it. Print `size()`, then print all values with a for-each loop.

:::answer
```java MySet.java run
import java.util.LinkedHashSet;

public class MySet {
    public static void main(String[] args) {
        // khud try wala program
        LinkedHashSet<Integer> numbers = new LinkedHashSet<>();
        numbers.add(5);
        numbers.add(10);
        numbers.add(5);
        numbers.add(15);
        System.out.println(numbers.size());
        for (int n : numbers) {
            System.out.println(n);
        }
    }
}
```

```output
3
5
10
15
```

`5` did not come again, so the size is `3` and the values `5`, `10`, `15` printed.
:::

:::fix
Task: Fix the unmodifiable `Set.of(...)` bug so `"api"` can be added and size `3` prints.
Hint: Wrap `Set.of("java", "sql")` in `new HashSet<>(Set.of("java", "sql"))`.
Why: `Set.of(...)` returns an unmodifiable set that throws `UnsupportedOperationException` on `add()`.
Expected: 3
Code:
import java.util.HashSet;
import java.util.Set;

public class FixSetAdd {
  public static void main(String[] args) {
    Set<String> tags = Set.of("java", "sql");
    tags.add("api");
    System.out.println(tags.size());
  }
}
:::

## Interview Q&A

:::qa
What is the difference between a set and a list?
---
In a set, every value stays only once; a duplicate does not come. In a list, the same value can come many times.
:::

:::qa
Why is there no index in a set?
---
In a set, no place of a value is fixed, so there is no work like `get(0)`. Whether a value is there or not is known from `contains`.
:::

:::qa
What is the difference between `HashSet`, `LinkedHashSet`, and `TreeSet`?
---
The order of `HashSet` is not fixed. `LinkedHashSet` keeps the adding order. `TreeSet` keeps sorted order.
:::

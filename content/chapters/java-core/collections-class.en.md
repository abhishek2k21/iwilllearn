---
title: Collections class
slug: collections-class
section: java-core
description: The Collections utility class provides static methods to sort, reverse, search, and protect List instances.
tags: [collections, sort, binarysearch]
template: concept
interview:
  prompt: "binarySearch on a reversed list returns a strange negative number, min on an empty list crashes, and a read-only view still changes. In 90 seconds: explain the Collections helpers involved and their preconditions."
  junior: "binarySearch returns negative when item is not found, we can pass it to get to check. Min crashes because list is empty, Java should return 0. Unmodifiable list means nobody can change it, so our code has some other bug."
  senior: "binarySearch requires the list sorted in the ordering it searches; on a reversed list the result is undefined, not an exception. A negative result encodes the insertion point as -(insertion) - 1, so -3 means insert at index 2, and passing it to get throws IndexOutOfBoundsException. min and max scan the list and throw NoSuchElementException when empty, so I check isEmpty first. unmodifiableList is a read-only view: add throws, but backing-list changes still show through. Trade-off: binary search is O(log n) versus O(n) contains, but only if I keep the list sorted."
---

## Why it matters

Making a new hammer every time you need to drive a nail is silly; a toolbox keeps ready tools you simply pick up and use. The `Collections` class is that toolbox: ready static methods for sorting, reversing, or finding the largest, so you skip writing the loop yourself.

Every time you need to sort a list, find the highest score, or run a fast lookup, writing your own loop from scratch wastes time and invites off-by-one bugs. Java's `java.util.Collections` class gives you battle-tested static methods—like `sort`, `binarySearch`, `reverse`, `min`, `max`, and `unmodifiableList`—that work directly on `List` and `Collection` objects.

Just as importantly, understanding how these helpers behave under the hood saves you from silent traps, like `binarySearch` returning an undefined result on an unsorted list without throwing any error.

## Definition

**`java.util.Collections`** is a utility class of static helper methods—it is not a data structure itself, and you never create an instance of it with `new Collections()`.

Calling `sort(list)` or `reverse(list)` modifies the passed `List` in place rather than creating a new list. Calling `binarySearch(list, key)` finds an element in O(log n) time on a sorted `RandomAccess` list (like `ArrayList`, falling back to O(n) on non-`RandomAccess` lists like `LinkedList`), **provided `list` is already sorted in ascending order** (otherwise the result is undefined). Meanwhile, `min`, `max`, and `frequency` scan every element in O(n) time, so they work fine even when the collection is unsorted.

## How it works

### Why `binarySearch` demands a sorted list

`Collections.sort(list)` arranges elements in place using their natural order (`Comparable`—which `String` and `Integer` already implement; covered in detail in chapter 35). Once the list is sorted ascending, `Collections.binarySearch(list, key)` jumps to the middle element, checks whether your key is smaller or larger, and throws away half the list on every step. That `O(log n)` speed relies on the list implementing the `RandomAccess` marker interface (like `ArrayList`). On a non-`RandomAccess` list (like `LinkedList`), `binarySearch` still returns the right answer if sorted, but falls back to an `O(n)` iterator walk—so `RandomAccess` is about speed, not correctness.

Notice what happens if you forget to sort first, or if you call `Collections.reverse(names)` and then run `binarySearch`: the halving logic assumes smaller values sit on the left and larger values sit on the right. When that assumption is broken, `binarySearch` does not throw an exception—it silently returns an undefined result. Also, when a key is missing, `binarySearch` returns a negative number encoding `-(insertionPoint) - 1`, so never pass its return value directly into `list.get(i)` without checking `idx >= 0`.

```java
Collections.sort(names);                    // ascending: [Aman, Meera, Rahul]
int idx = Collections.binarySearch(names, "Meera"); // 1
Collections.reverse(names);                 // now descending; do NOT binarySearch here
```

### Full-scan helpers and read-only views

Unlike `binarySearch`, `min(coll)` and `max(coll)` walk through every item one by one, so they do not care about order—though they do throw `NoSuchElementException` if you hand them an empty collection. `frequency(coll, target)` walks the collection and counts how many elements match `target` via `equals()`.

When you want to hand a list to another part of your program without letting callers mutate it, `Collections.unmodifiableList(list)` wraps it in a read-only view. Any `add` or `remove` call on that view throws `UnsupportedOperationException`. Keep one subtlety in mind, though: it is a *view*, not a separate copy, so changes made to the original backing list still show through.

### `Collections.sort` vs. `Arrays.sort`

| | Collections.sort | Arrays.sort |
| --- | --- | --- |
| What it sorts | `List<T>` in place | `T[]` or primitive arrays in place |
| Syntax | `Collections.sort(names)` | `Arrays.sort(row)` |
| When to use | Data is already in a `List` | Data is in an array (`String[]`, `int[]`) |
| Common pitfall | Calling `binarySearch` after `reverse` | Copying a `List` to an array just to sort |

Match the utility class to the container you already hold: use `Collections` for a `List`, and `Arrays` for an array. Copying a `List` into an array just to sort it only wastes memory and time.

:::check
Q: What must be true about `list` before calling `Collections.binarySearch(list, key)`?
- [ ] It must be a `LinkedList`
- [x] It must be sorted in ascending order
- [ ] It must contain only `String` elements
Why: Binary search relies on sorted order; an unsorted list yields undefined results.
:::

## Example

First, sort, `binarySearch`, `reverse`, `frequency`, `min`, and `max` on a list of names.

```java SortNames.java run
import java.util.ArrayList;
import java.util.Collections;

public class SortNames {
    public static void main(String[] args) {
        // binarySearch is valid only while the list stays sorted
        ArrayList<String> names = new ArrayList<String>();
        names.add("Rahul");
        names.add("Aman");
        names.add("Meera");
        Collections.sort(names);
        System.out.println(names);
        System.out.println(Collections.binarySearch(names, "Meera"));
        Collections.reverse(names);
        System.out.println(names);
        System.out.println(Collections.frequency(names, "Aman"));
        System.out.println(Collections.min(names));
        System.out.println(Collections.max(names));
    }
}
```

**Expected output**

```output
[Aman, Meera, Rahul]
1
[Rahul, Meera, Aman]
1
Aman
Rahul
```

`binarySearch` ran while `names` was sorted ascending and returned `1`, right before `reverse` flipped the order. Even after reversing, `min` and `max` still returned `"Aman"` and `"Rahul"` because they scan the whole list.

Next, run `max`, `min`, `frequency`, and `reverse` on integer marks.

```java MarkStats.java run
import java.util.ArrayList;
import java.util.Collections;

public class MarkStats {
    public static void main(String[] args) {
        // min and max walk; they do not need a prior sort
        ArrayList<Integer> marks = new ArrayList<Integer>();
        marks.add(71);
        marks.add(90);
        marks.add(40);
        System.out.println(Collections.max(marks));
        System.out.println(Collections.min(marks));
        System.out.println(Collections.frequency(marks, 71));
        Collections.reverse(marks);
        System.out.println(marks);
    }
}
```

**Expected output**

```output
90
40
1
[40, 90, 71]
```

Next, see `Collections.unmodifiableList` in action—it creates a **read-only view**, not a copy, so edits to the backing list still show through.

```java ReadOnlyView.java run
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class ReadOnlyView {
    public static void main(String[] args) {
        // unmodifiableList blocks add() on the view but reflects backing changes
        List<String> backing = new ArrayList<>();
        backing.add("Java");
        List<String> view = Collections.unmodifiableList(backing);
        try {
            view.add("SQL");
        } catch (UnsupportedOperationException e) {
            System.out.println("Blocked write on view");
        }
        backing.add("DSA");
        System.out.println(view);
    }
}
```

**Expected output**

```output
Blocked write on view
[Java, DSA]
```

### Try it yourself

Given the sorted list `[Aman, Meera, Rahul]`, you call `Collections.binarySearch(names, "Zara")`. Can you pass the return value to `names.get(...)`?

:::answer
No. `"Zara"` is absent, so `binarySearch` returns a negative number (`-(insertionPoint) - 1`). Only treat non-negative return values as valid indexes.
:::

:::check
Q: What happens when you call `readOnly.add("x")` on a list returned by `Collections.unmodifiableList(list)`?
- [ ] `"x"` is added
- [x] `UnsupportedOperationException` is thrown
- [ ] It returns `false`
Why: Unmodifiable wrappers block mutating operations at runtime by throwing `UnsupportedOperationException`.
:::

## Common mistakes

- Calling `binarySearch` on an unsorted or reversed list, which silently returns an undefined result instead of throwing an exception.
- Passing a negative return value from `binarySearch` straight into `list.get()`, which crashes with `IndexOutOfBoundsException`.
- Calling `min` or `max` on an empty collection without checking `isEmpty()` first, which throws `NoSuchElementException`.
- Confusing `Collection` (the root interface for `List`, `Set`, and `Queue`) with `Collections` (the static utility class).

## Summary

- `Collections` is a static utility class—not a container—with helper methods for `List` and `Collection` objects.
- `sort` and `reverse` modify the passed `List` directly in place.
- `binarySearch` runs in O(log n) time on a sorted `RandomAccess` list (degrading to O(n) on non-`RandomAccess` lists like `LinkedList`), and produces undefined results if the list is unsorted.
- `min`, `max`, and `frequency` scan all elements in O(n) time and do not require a sorted list.
- Use `Collections.sort` for `List`s, `Arrays.sort` for arrays, and `unmodifiableList` when you need a read-only view.

## Practice

1. A list contains `Rahul`, `Aman`, `Meera`. What prints after `Collections.sort`, and what does `binarySearch` return for `"Meera"`?

:::answer
`[Aman, Meera, Rahul]`, and `binarySearch` returns `1`.
:::

2. Marks are `71`, `90`, and `40`. What are `max` and `min`, and what is the list after `reverse`?

:::answer
`max` is `90`, `min` is `40`, and `reverse` turns the list into `[40, 90, 71]`.
:::

:::fix
Task: Add the missing step before `Collections.binarySearch` so `"Aman"` is found at sorted index `0`.
Hint: `binarySearch` requires a sorted list; call `Collections.sort(names);` right before searching.
Why: Running `binarySearch` on an unsorted list looks in the wrong half and returns `-1`, whereas sorting first places `"Aman"` at index `0`.
Expected: 0
Code:
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class FixBinarySearch {
  public static void main(String[] args) {
    List<String> names = new ArrayList<>(List.of("Rahul", "Meera", "Aman"));
    int index = Collections.binarySearch(names, "Aman");
    System.out.println(index);
  }
}
:::

## Interview Q&A

:::qa
Why must a list be sorted before calling binarySearch?
---
`binarySearch` halves the search space on each step by comparing against the midpoint, assuming smaller values are on the left and larger values are on the right. On an unsorted or reversed list, that assumption fails and the result is undefined.
:::

:::qa
Do min and max require a sorted list?
---
No. Both scan every element linearly in O(n) time, so they work on unsorted collections. However, they throw `NoSuchElementException` if the collection is empty.
:::

:::qa
How does Collections.sort differ from Arrays.sort?
---
`Collections.sort` sorts a `List` in place, while `Arrays.sort` sorts an array (`int[]`, `String[]`, etc.) in place. Use whichever matches your data structure without copying between them just to sort.
:::

:::qa
What is the difference between Collection and Collections?
---
`Collection` is the root interface implemented by `List`, `Set`, and `Queue`. `Collections` is a utility class containing static helper methods (`sort`, `reverse`, `binarySearch`, `unmodifiableList`) that operate on collections.
:::

### Say this in the interview:

- "`Collection` is the root container interface, whereas `Collections` is a utility class offering static helpers like `sort`, `binarySearch`, and `unmodifiableList`."
- "`Collections.binarySearch` achieves `O(log n)` only on a sorted `RandomAccess` list; unsorted input produces undefined results and linked lists degrade to `O(n)`."
- "`Collections.unmodifiableList(list)` wraps the backing list in a read-only view, so mutations to the original list still shine through."

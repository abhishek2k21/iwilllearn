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

Sorting a list, reversing it, finding the biggest — this work comes again and again. Writing the code yourself every time is full of mistakes. In the `Collections` class, this ready work is found.

### First, these 3 things

- In a list, values stay one after another. `ArrayList` is the common class to make a list.
- `List.of(70, 40, 90)` gives a list at once, but it cannot be changed.
- A `static` method is called by the class name, without making an object.

## Definition

`Collections` is a utility class. Utility means ready helping work. All its methods are `static`, so we call like `Collections.sort(list)`. Note: `Collection` (without s) is an interface, and `Collections` (with s) is this helping class.

## How it works

The common work is this:

| Method | What it does |
| --- | --- |
| `Collections.sort(list)` | Puts the list in small-to-big order |
| `Collections.reverse(list)` | Reverses the list |
| `Collections.max(list)` / `min(list)` | Gives the biggest / smallest value |
| `Collections.frequency(list, value)` | Counts how many times the value came |
| `Collections.binarySearch(list, value)` | Gives the index of the value in a sorted list |
| `Collections.unmodifiableList(list)` | Gives a read-only view |
| `Collections.shuffle(list)` | Mixes the order randomly |

Remember three special things:

- `binarySearch` runs correctly only on a sorted list. Sorted means in small-to-big order. If run without sorting, a wrong answer is found; no error comes. If the value is not found, a negative number is found. From that number we know where the value will fit: if the answer is `-3`, the fitting place is index `2`.
- Running `min` or `max` on an empty list brings `NoSuchElementException`. First check with `isEmpty()`.
- `unmodifiableList` is a read-only view. View means another way to see the same list. Adding from the view will bring an error, but if the real list changes, the change will show in the view too.

:::check
Q: What must be true about `list` before calling `Collections.binarySearch(list, key)`?
- [ ] It must be a `LinkedList`
- [x] It must be sorted in ascending order
- [ ] It must contain only `String` elements
Why: Binary search relies on sorted order; an unsorted list yields undefined results.
:::

## Example

Now see the full program. First sorting was done, only then `binarySearch` was run.

```java CollectionsDemo.java run
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class CollectionsDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        List<Integer> marks = new ArrayList<>(List.of(70, 40, 90, 70));
        Collections.sort(marks);
        System.out.println(marks);
        System.out.println(Collections.binarySearch(marks, 90));
        System.out.println(Collections.max(marks));
        System.out.println(Collections.frequency(marks, 70));
        Collections.reverse(marks);
        System.out.println(marks);
    }
}
```

```output
[40, 70, 70, 90]
3
90
2
[90, 70, 70, 40]
```

Meaning of every line:

- `import java.util.ArrayList;` — the `ArrayList` class is brought in.
- `import java.util.Collections;` — the `Collections` class is brought in.
- `import java.util.List;` — `List` is brought in.
- `List<Integer> marks = new ArrayList<>(List.of(70, 40, 90, 70));` — a list with `70, 40, 90, 70` is made. `new ArrayList<>(...)` is there so the list can be changed, because sort and reverse change the list.
- `Collections.sort(marks);` — the list came into small-to-big order: `40, 70, 70, 90`.
- `System.out.println(marks);` — `[40, 70, 70, 90]` is printed.
- `System.out.println(Collections.binarySearch(marks, 90));` — in the sorted list `90` is at index `3`, so `3` is printed.
- `System.out.println(Collections.max(marks));` — the biggest value `90` is printed.
- `System.out.println(Collections.frequency(marks, 70));` — `70` came two times, so `2` is printed.
- `Collections.reverse(marks);` — the list reversed: `90, 70, 70, 40`.
- `System.out.println(marks);` — `[90, 70, 70, 40]` is printed.

:::check
Q: What happens when you call `readOnly.add("x")` on a list returned by `Collections.unmodifiableList(list)`?
- [ ] `"x"` is added
- [x] `UnsupportedOperationException` is thrown
- [ ] It returns `false`
Why: Unmodifiable wrappers block mutating operations at runtime by throwing `UnsupportedOperationException`.
:::

## Common mistakes

- Running `binarySearch` without sorting. The answer will be wrong and no error will come, so the mistake will not be caught.
- Sorting a `List.of(...)` list directly. That list cannot be changed, so first put it in `new ArrayList<>(...)`.
- Running `min` or `max` on an empty list. First check `isEmpty()`.
- Getting confused between `Collection` and `Collections`. The helping methods are in `Collections`, with s.

## Summary

- The methods of `Collections` are `static`. Call them by the class name.
- `sort` does small to big, `reverse` reverses. Both change the real list.
- Before `binarySearch`, the list must be sorted.
- If the value is not found, `binarySearch` gives a negative number.
- `min`/`max` on an empty list gives an error. `unmodifiableList` is a read-only view.

## Practice

1. Try yourself: make a list of names `Rahul, Aman, Meera`. Sort it and print it. Then print the index of `Meera` with `binarySearch`.

:::answer
```java MyCollections.java run
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class MyCollections {
    public static void main(String[] args) {
        // khud try wala program
        List<String> names = new ArrayList<>(List.of("Rahul", "Aman", "Meera"));
        Collections.sort(names);
        System.out.println(names);
        System.out.println(Collections.binarySearch(names, "Meera"));
    }
}
```

```output
[Aman, Meera, Rahul]
1
```

After sorting, the names became `Aman, Meera, Rahul`. `Meera` is at index `1`, so `1` is printed.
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
What is needed before running `binarySearch`?
---
The list must be sorted, in the same order in which you are searching. Without sorting, the answer is wrong; no error comes.
:::

:::qa
What does a negative answer of `binarySearch` tell?
---
The value is not in the list. If the answer is `-3`, the value will fit at index `2`. Do not use the negative number directly as an index.
:::

:::qa
What is `unmodifiableList`?
---
It is a read-only view. Adding from it brings an error, but if the real list changes, the change shows in the view too.
:::

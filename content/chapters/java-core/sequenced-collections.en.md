---
title: "Sequenced collections"
slug: sequenced-collections
section: java-core
description: "Java 21 gives sequenced collections getFirst, getLast, and reversed() as a live view without copying."
tags: ["sequenced", "list", "java-21"]
code: java
template: concept
interview:
  prompt: "Code uses list.get(0), list.get(size-1) and manual reverse loops on lists and sets. In 90 seconds: what do Java 21 sequenced collections change, and is reversed() a copy?"
  junior: "Sequenced collections add getFirst and getLast so index math is less. reversed() returns a new reversed list copy, so changing original after that does not affect it."
  senior: "SequencedCollection standardizes getFirst, getLast, addFirst, addLast across List, Deque and LinkedHashSet, replacing get(size-1) index math that breaks on empty. reversed() is a live view, not a copy: adding to the original appears in the reversed view, which is zero-copy but surprises people expecting a snapshot. Guard empty collections, since getFirst throws NoSuchElementException, and copy explicitly when you need isolation."
---

## Why it matters

The first and last element of a list are needed again and again. Before, for the last one, `list.get(list.size() - 1)` had to be written. If the list is empty, from `size() - 1`, `-1` was made and an error came. Java 21 gave direct names for this work.

### First, these 3 things

- In a `List`, values stay in order. The index starts from `0`.
- `size()` gives how many values in total are in the list.
- `get(index)` gives the value at that index.

## Definition

Sequenced collection is a new interface of Java 21. Interface means a rule of method names. The collection whose order is fixed — who is first, who is last — follows this rule. From it, `getFirst()`, `getLast()`, `addFirst()`, `addLast()`, and `reversed()` are got. On `List`, `Deque`, and `LinkedHashSet`, the same names work on all.

## How it works

Before, every collection had its own names. In `Deque` there was `getFirst()`, in `SortedSet` there was `first()`, and in `LinkedHashSet` there was no direct way for the last element at all. Now on all there are the same names. The index calculation also went: in place of `get(size() - 1)`, `getLast()`.

The most necessary thing: `reversed()` is not a copy; it is a live view. View means seeing that same real list reversed. Add something in the real list, and it will be seen in the reversed view too. The reverse is also right: a change in the view will be seen in the real list. If a copy is needed, make it yourself, like `new ArrayList<>(steps.reversed())`.

On an empty collection, `getFirst()` or `getLast()` throws `NoSuchElementException`. So check `isEmpty()` first. And a `List.of(...)` list cannot be changed; on it `addLast()` will give an error. If it has to be changed, keep it in `new ArrayList<>(...)`, as done in the example.

The difference at a glance:

| Work | Old way | Java 21 way |
|---|---|---|
| First element | `list.get(0)` | `list.getFirst()` |
| Last element | `list.get(list.size() - 1)`; on an empty list the index became `-1` | `list.getLast()`; no index calculation |
| Reversed order | A loop by hand or making a new copy | `list.reversed()`, but this is a live view, not a copy |
| Adding at the end | `list.add(value)` | `list.addLast(value)`; with `addFirst(value)` it also joins at the start |

:::check
Q: In Java 21, from which interface do `getFirst()` and `getLast()` come?
- [x] `SequencedCollection`
- [ ] `Map`
- [ ] `Iterator`
Why: `SequencedCollection` gives these names for an ordered collection.
:::

## Example

Now look at the full program. First, last, reversed order, and live view — all four will be seen.

```java SequencedDemo.java run
import java.util.ArrayList;
import java.util.List;

public class SequencedDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        List<String> steps = new ArrayList<>(List.of("placed", "packed", "shipped"));
        System.out.println(steps.getFirst());
        System.out.println(steps.getLast());
        System.out.println(steps.reversed());
        steps.addLast("delivered");
        System.out.println(steps.reversed().getFirst());
    }
}
```

```output
placed
shipped
[shipped, packed, placed]
delivered
```

What each line means:

- `import java.util.ArrayList;` and `import java.util.List;` — the list classes were brought in.
- `List<String> steps = new ArrayList<>(List.of("placed", "packed", "shipped"));` — a changeable list of three steps was made.
- `System.out.println(steps.getFirst());` — the first step `placed` was printed. No index calculation was done.
- `System.out.println(steps.getLast());` — the last step `shipped` was printed.
- `System.out.println(steps.reversed());` — the reversed order was printed: `[shipped, packed, placed]`.
- `steps.addLast("delivered");` — `delivered` joined at the end of the real list.
- `System.out.println(steps.reversed().getFirst());` — the reversed view is live, so its first is now `delivered`. That was printed.

:::check
Q: What happens on adding an element in the `list.reversed()` view?
- [ ] Only the view changes
- [x] The real list also changes, because the view is live
- [ ] A compile error comes
Why: `reversed()` is not a copy but a live view; a change is seen on both sides.
:::

## Common mistakes

- Writing `get(size() - 1)` and getting an error on an empty list. Before `getLast()`, check `isEmpty()`.
- Thinking `reversed()` is a copy. If the real list changes, the view will also change.
- Running `addLast()` on `List.of(...)`. That list cannot be changed.
- Running `getFirst()` directly on an empty list. `NoSuchElementException` will come.

## Summary

- Java 21's `SequencedCollection` gives the same names to an ordered collection.
- `getFirst()`, `getLast()`, `addFirst()`, `addLast()` are in place of index calculation.
- `reversed()` is a live view, not a copy. A change is seen on both sides.
- On an empty collection, check `isEmpty()` first.
- If a copy is needed, make `new ArrayList<>(list.reversed())` yourself.

## Practice

1. Try it yourself: make a list from `List.of(70, 80, 90)`. Print `getFirst()` and `getLast()`.

:::answer
```java FirstLast.java run
import java.util.ArrayList;
import java.util.List;

public class FirstLast {
    public static void main(String[] args) {
        // khud try wala program
        List<Integer> marks = new ArrayList<>(List.of(70, 80, 90));
        System.out.println(marks.getFirst());
        System.out.println(marks.getLast());
    }
}
```

```output
70
90
```

The first mark `70` and the last `90` were printed. No index calculation was done.
:::

:::fix
Task: Fix the off-by-one bug of the last element with the Java 21 method so `SHIPPED` is printed.
Hint: Write `steps.getLast()` in place of `steps.get(steps.size())`.
Why: Index `size()` is outside the list, so an error comes. `getLast()` directly gives the last element.
Expected: SHIPPED
Code:
import java.util.List;

public class FixSequenced {
  public static void main(String[] args) {
    List<String> steps = List.of("PLACED", "PACKED", "SHIPPED");
    System.out.println(steps.get(steps.size()));
  }
}
:::

## Interview Q&A

:::qa
What is a sequenced collection?
---
It is a Java 21 interface that gives an ordered collection `getFirst()`, `getLast()`, `addFirst()`, `addLast()`, and `reversed()`.
:::

:::qa
Is `reversed()` a copy or a view?
---
It is a live view. A change in the real list is seen in the view and a change in the view is seen in the real list.
:::

:::qa
What will happen if `getFirst()` is run on an empty list?
---
`NoSuchElementException` will come, because in an empty list there is no first element at all. The same thing applies to `getLast()` too. So check `isEmpty()` first: if the list is empty, give a separate answer, and only when it is not empty run `getFirst()` or `getLast()`. This way the program is saved from falling at runtime.
:::

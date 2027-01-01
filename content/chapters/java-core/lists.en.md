---
title: Lists
slug: lists
section: java-core
description: An ArrayList grows dynamically for O(1) index reads, while a LinkedList chains nodes for cheap end operations.
tags: [arraylist, linkedlist, iterator]
template: concept
interview:
  prompt: "Removing items inside a for-each loop throws ConcurrentModificationException, remove(1) deleted the wrong element from a List of Integer, and random access on a LinkedList is slow. In 90 seconds: explain and fix each one."
  junior: "For-each loop is not allowing remove, so we can use normal for loop with index. Remove 1 removes value 1 from list, maybe list was sorted differently. LinkedList is faster for insert and delete, so we should use it for large data."
  senior: "The for-each iterator detects structural change behind its back, so I remove through Iterator.remove or use removeIf. On a List of Integer, remove(1) picks the index overload and deletes the second element; deleting the value needs Integer.valueOf(1). ArrayList reads by index in O(1) and grows by about 1.5 times, making appends amortized O(1), while LinkedList walks nodes in O(n) for get and pays extra pointer memory per element. So ArrayList is my default, presized when roughly 10000 elements are coming, and LinkedList only for a measured end-only queue workload."
---

## Why it matters

The size of an array is fixed. If it is not known beforehand how many names will come, an array will not work. The size of a list increases and decreases by itself. Add a name, remove it, change it — all is easy.

### First, these 3 things

- An array holds many values in one name, but its size is fixed. The index starts from `0`.
- `import` brings a class of another package, like `import java.util.ArrayList;`.
- The wrapper of `int` is `Integer`. If a number has to be kept in a list, `Integer` is used.

## Definition

A list is a place in which values stay one after another and the size can change by itself. `ArrayList` is the most common class to make a list. `ArrayList<String>` means: only `String` values will go in this list. `<String>` is called generics, which means what type of value will be inside the list is told beforehand.

## How it works

Before making a list, `import java.util.ArrayList;` has to be written above. Then an empty list is made with `new ArrayList<>()`. On the right side, there is no need to write the type again; empty `<>` is enough.

| Work | What it does |
| --- | --- |
| `add("Rahul")` | Joins a value at the end |
| `get(0)` | Gives the value at index `0` |
| `set(1, "Priya")` | Changes the value at index `1` |
| `remove(2)` | Removes the value at index `2` |
| `size()` | Gives how many values there are in total |
| `contains("Rahul")` | Gives `true` or `false`, whether the value is there or not |

Notice, in a list it is `size()` with brackets. In an array it was `length` without brackets. And the index here also starts from `0`.

To print all values, the for-each loop is easy: `for (String name : names)`. This means: give every value of `names` one by one into `name`.

:::check
Q: What is the time complexity of `list.get(index)` on `ArrayList` vs `LinkedList`?
- [ ] `O(1)` for both
- [x] `O(1)` for `ArrayList`, `O(n)` for `LinkedList`
- [ ] `O(1)` for `LinkedList`, `O(n)` for `ArrayList`
Why: `ArrayList` jumps directly to the backing array slot, whereas `LinkedList` must walk nodes from an end.
:::

## Example

Now look at the full program. Three names are added, one is changed, one is removed.

```java ListDemo.java run
import java.util.ArrayList;

public class ListDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        ArrayList<String> names = new ArrayList<>();
        names.add("Rahul");
        names.add("Meera");
        names.add("Aman");
        System.out.println(names.size());
        System.out.println(names.get(0));
        names.set(1, "Priya");
        names.remove(2);
        System.out.println(names.contains("Rahul"));
        for (String name : names) {
            System.out.println(name);
        }
    }
}
```

```output
3
Rahul
true
Rahul
Priya
```

What each line means:

- `import java.util.ArrayList;` — the `ArrayList` class is brought. This line is before the class.
- `ArrayList<String> names = new ArrayList<>();` — an empty list is made. Only `String` will go in it.
- `names.add("Rahul");` — the first name is added. It is at index `0`.
- `names.add("Meera");` — the second name is added. It is at index `1`.
- `names.add("Aman");` — the third name is added. It is at index `2`.
- `System.out.println(names.size());` — there are 3 names in total, so `3` prints.
- `System.out.println(names.get(0));` — the name at index `0`, `Rahul`, prints.
- `names.set(1, "Priya");` — at index `1`, `Priya` came in place of `Meera`.
- `names.remove(2);` — `Aman` at index `2` was removed. Now there are 2 names in the list.
- `System.out.println(names.contains("Rahul"));` — `Rahul` is in the list, so `true` prints.
- `for (String name : names) {` — every name will come one by one into `name`.
- `System.out.println(name);` — first `Rahul`, then `Priya` printed.

:::check
Q: What happens when you run `List<Integer> nums = List.of(1, 2, 3); nums.add(4);`?
- [ ] `nums` becomes `[1, 2, 3, 4]`
- [x] It throws `UnsupportedOperationException`
- [ ] `4` is silently ignored
Why: `List.of(...)` creates an unmodifiable list that rejects structural edits at runtime.
:::

## Common mistakes

- Forgetting `import`. Without `import java.util.ArrayList;`, Java will not find `ArrayList`.
- Writing `ArrayList<int>` in a list of numbers. An object goes in a list, so write `ArrayList<Integer>`.
- Writing `names[0]` or `names.length` like an array. In a list it is `names.get(0)` and `names.size()`.

## Summary

- The size of a list increases and decreases by itself; that of an array is fixed.
- `ArrayList<String>` means a list of only `String`.
- `add` joins, `get` gives, `set` changes, `remove` removes.
- `size()` gives the total count, with brackets.
- With the for-each loop, all values come one by one.

## Practice

1. Try it yourself: make an `ArrayList<Integer>`. Add `10`, `20`, `30` to it. Print all three with a for-each loop.

:::answer
```java MyList.java run
import java.util.ArrayList;

public class MyList {
    public static void main(String[] args) {
        // khud try wala program
        ArrayList<Integer> numbers = new ArrayList<>();
        numbers.add(10);
        numbers.add(20);
        numbers.add(30);
        for (int n : numbers) {
            System.out.println(n);
        }
    }
}
```

```output
10
20
30
```

All three numbers printed one by one: `10`, `20`, `30`.
:::

:::fix
Task: Fix the `remove` overload bug on `List<Integer>` so value `20` is removed and `[10, 30]` prints.
Hint: `nums.remove(20)` treats `20` as an index; use `nums.remove(Integer.valueOf(20))` to remove by value.
Why: `remove(int)` deletes at an index (throwing `IndexOutOfBoundsException`), while `remove(Object)` removes the matching `Integer`.
Expected: [10, 30]
Code:
import java.util.ArrayList;
import java.util.List;

public class FixListRemove {
  public static void main(String[] args) {
    List<Integer> nums = new ArrayList<>(List.of(10, 20, 30));
    nums.remove(20);
    System.out.println(nums);
  }
}
:::

## Interview Q&A

:::qa
What is the difference between a list and an array?
---
The size of an array is fixed. The size of a list increases and decreases by itself, like on doing `add`.
:::

:::qa
What does `ArrayList<String>` mean?
---
Only `String` values will go in this list. `<String>` tells beforehand what type of value will be inside.
:::

:::qa
How do we get the count of a list?
---
With `size()`, with brackets. In an array, `length` is without brackets; in a list, it is `size()`.
:::

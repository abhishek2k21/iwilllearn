---
title: Project: Gate register
slug: project-gate-register
section: java-core
description: The gate register turns a list of swipes, unique names, and a fee map into a sorted receipt and a total.
tags: [project, list, map, set]
template: concept
interview:
  prompt: "Gate swipes repeat names, a fee lookup returns null, and the receipt must be sorted with a total. In 90 seconds: which collections hold what, and where is the trap?"
  junior: "Store swipes in a list, use a set for unique names, and map for fees. Sort names and add fees with get. If name missing, get returns null and maybe total becomes zero."
  senior: "Keep the raw swipe list for audit, a HashSet or TreeSet for unique names (TreeSet gives sorted receipt directly), and a HashMap<String,Integer> for fees. Sum with getOrDefault(name, 0) because unboxing a null from get() throws NullPointerException on a missing fee. Trade-off: set loses duplicate counts, so if billing is per swipe, count occurrences in the map instead of deduplicating first and undercharging."
---

## Why it matters

At the gate, the same person can swipe two times. In the receipt, the name should come once, in sorted order. And the fee should be added only once. In this project, list, set, and map all work together.

### First, these 3 things

- In a list, every value stays, duplicate also. `size()` gives the count.
- In a set, every value is only once. `TreeSet` keeps sorted order.
- In a map, the value is found from the key. `getOrDefault(key, 0)` gives `0` if the key is not found.

## Definition

The gate register is a small project. The swipe list is the real record. The set takes out unique names from it. Unique means every name once. The map keeps every name's fee. Then the fee and total are printed with sorted names.

## How it works

The work is divided in three parts:

| Thing | What it keeps | Why |
| --- | --- | --- |
| `List<String> swipes` | Every swipe, with duplicates | The real record, to check later |
| `TreeSet<String> unique` | Every name once, sorted | The receipt is needed sorted |
| `Map<String, Integer> fee` | Fee in front of the name | Give the name, get the fee at once |

The flow is like this:

- Keep all swipes in the list. The list does not remove duplicates, so total swipes can be counted.
- `new TreeSet<>(swipes)` makes a set from the list. The duplicate removes itself and the names become sorted.
- Loop over every unique name. Take the fee with `fee.getOrDefault(name, 0)` and add it to the total.
- `getOrDefault` is used because if the name is not in the fee map, `get` will give `null` and the program will fall on adding to the total.

One thing to think: if the fee is charged on every swipe, removing duplicates with a set will be wrong. Then the count of every name should be kept in a map, like `counts.put(name, counts.getOrDefault(name, 0) + 1)`. In this project, the fee is once per person, so unique names are right.

:::check
Q: In the Gate Register project, which collection is best for mapping each visitor ID or name to their visit count?
- [ ] `ArrayList`
- [x] `HashMap`
- [ ] A fixed `int[]` array
Why: A `Map` gives `O(1)` lookup and update by key without scanning the entire register.
:::

## Example

Now see the full program. `Rahul` swipes two times, but comes once in the receipt and the fee is added once.

```java GateRegister.java run
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

public class GateRegister {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        List<String> swipes = List.of("Rahul", "Meera", "Rahul", "Aman");
        Map<String, Integer> fee = new HashMap<>();
        fee.put("Aman", 40);
        fee.put("Meera", 50);
        fee.put("Rahul", 40);
        TreeSet<String> unique = new TreeSet<>(swipes);
        System.out.println(swipes.size());
        int total = 0;
        for (String name : unique) {
            int amount = fee.getOrDefault(name, 0);
            total += amount;
            System.out.println(name + " " + amount);
        }
        System.out.println("Total: " + total);
    }
}
```

```output
4
Aman 40
Meera 50
Rahul 40
Total: 130
```

Meaning of every line:

- `import java.util.HashMap;` — the `HashMap` class is brought in.
- `import java.util.List;` — `List` is brought in.
- `import java.util.Map;` — `Map` is brought in.
- `import java.util.TreeSet;` — the `TreeSet` class is brought in.
- `List<String> swipes = List.of("Rahul", "Meera", "Rahul", "Aman");` — a list of four swipes is made. `Rahul` is two times.
- `Map<String, Integer> fee = new HashMap<>();` — an empty fee map is made.
- `fee.put("Aman", 40);` — the fee of `Aman` is kept as `40`.
- `fee.put("Meera", 50);` — the fee of `Meera` is kept as `50`.
- `fee.put("Rahul", 40);` — the fee of `Rahul` is kept as `40`.
- `TreeSet<String> unique = new TreeSet<>(swipes);` — a set is made from the list. The duplicate `Rahul` is removed and the names become sorted: `Aman, Meera, Rahul`.
- `System.out.println(swipes.size());` — total swipes are `4`, so `4` is printed.
- `int total = 0;` — the total starts from `0`.
- `for (String name : unique) {` — every unique name will come one by one into `name`, in sorted order.
- `int amount = fee.getOrDefault(name, 0);` — the fee of the name is found. If the name is not in the map, `0` will be found.
- `total += amount;` — the fee is added to the total. First `40`, then `90`, then `130`.
- `System.out.println(name + " " + amount);` — `Aman 40`, then `Meera 50`, then `Rahul 40` is printed.
- `System.out.println("Total: " + total);` — `Total: 130` is printed. The fee of `Rahul` was added only once.

:::check
Q: What is the cleanest way to increment a visitor's count (starting at `1` if unseen) in a `Map<String, Integer>`?
- [ ] Loop through all entries every time
- [x] `counts.put(name, counts.getOrDefault(name, 0) + 1)`
- [ ] `counts.remove(name)`
Why: `getOrDefault(name, 0) + 1` safely handles the first visit without a separate `containsKey` check.
:::

## Common mistakes

- Adding the fee straight on the swipe list. `Rahul` is two times, so the fee will be added two times and the total `170` will be wrong.
- Using `fee.get(name)` for the fee. If the name is not in the map, `null` will come and the program will fall. Use `getOrDefault`.
- Using `HashSet` for a sorted receipt. Its order is not fixed. `TreeSet` gives sorted.
- Removing duplicates with a set even when the fee is charged on every swipe. Then the count should be kept, not the name removed.

## Summary

- The swipe list is the real record. The duplicate stays in it.
- `TreeSet` removes duplicates and gives names sorted.
- The fee stays in a map. Give the name, get the fee.
- `getOrDefault(name, 0)` saves the program from falling on a missing name.
- If the fee is on every swipe, keep the count; do not remove duplicates.

## Practice

1. Try yourself: make a swipe list `Asha, Ravi, Asha`. In the fee map keep `30` for `Asha` and `20` for `Ravi`. Take unique names with `TreeSet`, print every name and fee, then print the total.

:::answer
```java MyGate.java run
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

public class MyGate {
    public static void main(String[] args) {
        // khud try wala program
        List<String> swipes = List.of("Asha", "Ravi", "Asha");
        Map<String, Integer> fee = new HashMap<>();
        fee.put("Asha", 30);
        fee.put("Ravi", 20);
        TreeSet<String> unique = new TreeSet<>(swipes);
        int total = 0;
        for (String name : unique) {
            int amount = fee.getOrDefault(name, 0);
            total += amount;
            System.out.println(name + " " + amount);
        }
        System.out.println("Total: " + total);
    }
}
```

```output
Asha 30
Ravi 20
Total: 50
```

`Asha` swipes two times, but the name came once. The total is `30 + 20 = 50`.
:::

:::fix
Task: Stop billing duplicate gate swipes twice so the unique visitor total prints `130`.
Hint: Guard the fee addition with `if (seen.add(name))` so the second `"Rahul"` swipe is skipped.
Why: Summing over the raw `swipes` list charges `"Rahul"` twice for `170`, whereas `seen.add(name)` returns `false` on duplicates and keeps the total at `130`.
Expected: 130
Code:
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class FixGateBilling {
  public static void main(String[] args) {
    List<String> swipes = List.of("Rahul", "Meera", "Rahul", "Aman");
    Map<String, Integer> fee = new HashMap<>(Map.of("Aman", 40, "Meera", 50, "Rahul", 40));
    Set<String> seen = new HashSet<>();
    int total = 0;
    for (String name : swipes) {
      total += fee.getOrDefault(name, 0);
    }
    System.out.println(total);
  }
}
:::

## Interview Q&A

:::qa
Why are list, set, and map all needed in this project?
---
The list keeps the record of every swipe. The set removes duplicates and gives unique names. The map gives the fee from the name. Each one's work is different.
:::

:::qa
Why does the receipt come sorted?
---
The unique names are in a `TreeSet`. `TreeSet` keeps values in sorted order, so the loop runs in `Aman, Meera, Rahul` order.
:::

:::qa
Why `getOrDefault` instead of `get` for the fee?
---
If the name is not in the fee map, `get` gives `null` and the program falls on adding to the total. `getOrDefault(name, 0)` gives a safe `0`.
:::

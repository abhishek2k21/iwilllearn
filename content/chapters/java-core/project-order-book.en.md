---
title: Project: Order book
slug: project-order-book
section: java-core
description: An order book sorts a list of orders by id, prints a total, and answers one id from a map.
tags: [project, orders, comparable]
template: concept
interview:
  prompt: "Orders must print sorted by id, show a total, and answer amount-by-id fast. In 90 seconds: where do Comparable, list and map each earn their place?"
  junior: "Put orders in ArrayList and sort them; compareTo can compare rupees so big orders first. Total by adding amounts in int. For lookup loop the list or use map get."
  senior: "Order implements Comparable on id, not rupees, because the book's natural order is id order; amount sorting belongs in a separate Comparator. Sort the ArrayList once, total in long so 100k orders cannot overflow int, and index a HashMap<String,Integer> for O(1) lookup instead of scanning. Guard getOrDefault: returning 0 for a missing id hides typos, so distinguish absent from a real zero-amount order."
---

## Why it matters

In an order book, orders should show in id order. The total amount is also needed. And the amount of one id should be found at once, without scanning the whole list. In this project, `Comparable`, list, and map all have work.

### First, these 3 things

- `Comparable` is the natural order inside the class. `compareTo` gives negative, `0`, or positive.
- `Collections.sort(list)` puts a list in natural order.
- In a map, the value is found from the key. `containsKey` tells whether the key is there or not.

## Definition

An order book is a list of orders that stays sorted by id. Every order has an id and an amount. Along with it is a map that gives the amount from the id at once. The total is the sum of all amounts.

## How it works

Every thing's work is different:

| Thing | Work |
| --- | --- |
| `Order implements Comparable<Order>` | Natural order by id, because the book shows in id order |
| `List<Order> book` | All orders, to sort and print |
| `Map<String, Integer> byId` | Give the id, get the amount at once |
| `long total` | Total amount, for a big count |

Things to think:

- Keep the natural order on id, not on amount. If sorting by amount is needed, that is the work of a separate `Comparator`. On mixing both rules, the book's order spoils.
- Use `long` for the total. `int` has a limit. If there are many orders, the total will go out of `int` and become wrong. `long` keeps a very big count.
- If the id is not found, do not quietly give `0`. A real order with `0` amount can also be there. A wrong id and a `0` order should look different. So first check with `containsKey`, or keep a different mark like `getOrDefault(id, -1)`.
- In a real trading order book, the best price is needed on top. There `PriorityQueue` is of use, which gives the topmost order at once. In this small project, a sorted list is enough.

:::check
Q: In an Order Book, which collection keeps the best-priced BUY or SELL order at the top?
- [ ] `HashSet`
- [x] `PriorityQueue` (with a `Comparator`)
- [ ] `Stack`
Why: `PriorityQueue` maintains heap order for `O(1)` peek of the best order and `O(log n)` insertion.
:::

## Example

Now see the full program. Orders sorted by id, the total was made, and the amount was found from the id.

```java OrderBook.java run
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Order implements Comparable<Order> {
    final String id;
    final int rupees;

    Order(String id, int rupees) {
        this.id = id;
        this.rupees = rupees;
    }

    @Override
    public int compareTo(Order other) {
        return this.id.compareTo(other.id);
    }

    @Override
    public String toString() {
        return id + ":" + rupees;
    }
}

public class OrderBook {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        List<Order> book = new ArrayList<>();
        book.add(new Order("B", 40));
        book.add(new Order("A", 30));
        book.add(new Order("C", 50));
        Collections.sort(book);
        long total = 0;
        Map<String, Integer> byId = new HashMap<>();
        for (Order order : book) {
            System.out.println(order);
            total += order.rupees;
            byId.put(order.id, order.rupees);
        }
        System.out.println("Total: " + total);
        System.out.println("B=" + byId.getOrDefault("B", -1));
        System.out.println(byId.containsKey("Z"));
    }
}
```

```output
A:30
B:40
C:50
Total: 120
B=40
false
```

Meaning of every line:

- `import java.util.ArrayList;` — the `ArrayList` class is brought in.
- `import java.util.Collections;` — the `Collections` class is brought in, for sorting.
- `import java.util.HashMap;` — the `HashMap` class is brought in.
- `import java.util.List;` — `List` is brought in.
- `import java.util.Map;` — `Map` is brought in.
- `class Order implements Comparable<Order> {` — `Order` will tell its own natural order itself.
- `final String id; final int rupees;` — every order's id and amount. They are `final`; they will not change.
- `Order(String id, int rupees) { ... }` — the constructor sets id and amount.
- `public int compareTo(Order other) { return this.id.compareTo(other.id); }` — sorting will be by id. `A` first, `B` later.
- `public String toString() { return id + ":" + rupees; }` — on print, text like `A:30` will be found.
- `List<Order> book = new ArrayList<>();` — an empty order list is made.
- `book.add(new Order("B", 40));` — the `B` order is added, amount `40`.
- `book.add(new Order("A", 30));` — the `A` order is added, amount `30`.
- `book.add(new Order("C", 50));` — the `C` order is added, amount `50`.
- `Collections.sort(book);` — the list came into id order: `A, B, C`.
- `long total = 0;` — the total starts from `0`. It is `long`, so a big amount can also come.
- `Map<String, Integer> byId = new HashMap<>();` — an empty map to find amount from id is made.
- `for (Order order : book) {` — every order will come one by one into `order`, in sorted order.
- `System.out.println(order);` — `A:30`, then `B:40`, then `C:50` is printed.
- `total += order.rupees;` — the amount is added to the total. First `30`, then `70`, then `120`.
- `byId.put(order.id, order.rupees);` — the amount is kept in front of the id in the map.
- `System.out.println("Total: " + total);` — `Total: 120` is printed.
- `System.out.println("B=" + byId.getOrDefault("B", -1));` — the amount of `B`, `40`, is found, so `B=40` is printed. If the id were not found, `-1` would come.
- `System.out.println(byId.containsKey("Z"));` — the `Z` id is not in the map, so `false` is printed.

:::check
Q: Why does the Order Book define a `Comparator` (or `Comparable`) on `Order`?
- [ ] To serialize orders to disk
- [x] To rank orders by price and timestamp priority for matching
- [ ] To duplicate orders automatically
Why: The matching engine must always pick the best price first and break ties by arrival time.
:::

## Common mistakes

- Keeping `compareTo` on amount, while the book has to show in id order. Orders with the same amount will be taken as equal and the order will spoil.
- Using `int` for the total. If there are many orders, the total will cross the limit and become wrong. Use `long`.
- Quietly giving `0` when the id is not found. The wrong id will hide. Check `containsKey` or keep a mark like `-1`.
- Scanning the whole list every time for an id's amount. It is found at once from a map.

## Summary

- The natural order of `Order` is by id. Amount order is the work of a separate `Comparator`.
- The list is sorted and printed.
- The map gives the amount from the id at once.
- `long` is safe for the total.
- Do not hide a missing id with `0`.

## Practice

1. Try yourself: use the `Order` class above. Put `Y` amount `20` and `X` amount `10` in a list. Sort and print both orders, then print the total.

:::answer
```java MyOrderBook.java run
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

class Order implements Comparable<Order> {
    final String id;
    final int rupees;

    Order(String id, int rupees) {
        this.id = id;
        this.rupees = rupees;
    }

    @Override
    public int compareTo(Order other) {
        return this.id.compareTo(other.id);
    }

    @Override
    public String toString() {
        return id + ":" + rupees;
    }
}

public class MyOrderBook {
    public static void main(String[] args) {
        // khud try wala program
        List<Order> book = new ArrayList<>();
        book.add(new Order("Y", 20));
        book.add(new Order("X", 10));
        Collections.sort(book);
        long total = 0;
        for (Order order : book) {
            System.out.println(order);
            total += order.rupees;
        }
        System.out.println("Total: " + total);
    }
}
```

```output
X:10
Y:20
Total: 30
```

Sorting happened by id, so `X` came first even though it was added later. The total is `10 + 20 = 30`.
:::

:::fix
Task: Fix `Order.compareTo` to sort by `id` instead of `rupees` so the book prints `[A:40, B:40]`.
Hint: Replace `Integer.compare(this.rupees, other.rupees)` with `this.id.compareTo(other.id)` inside `compareTo`.
Why: Comparing `rupees` treats same-priced orders `B` and `A` as equal (`0`) and leaves `B` first, whereas `id.compareTo` orders tickets alphabetically by ID.
Expected: [A:40, B:40]
Code:
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class FixOrderCompare {
  static class Order implements Comparable<Order> {
    final String id;
    final int rupees;
    Order(String id, int rupees) { this.id = id; this.rupees = rupees; }

    @Override
    public int compareTo(Order other) {
      return Integer.compare(this.rupees, other.rupees);
    }

    @Override
    public String toString() { return id + ":" + rupees; }
  }

  public static void main(String[] args) {
    List<Order> book = new ArrayList<>(List.of(new Order("B", 40), new Order("A", 40)));
    Collections.sort(book);
    System.out.println(book);
  }
}
:::

## Interview Q&A

:::qa
Why are `Comparable`, list, and map all there in this project?
---
`Comparable` fixes the book's id order. The list sorts and shows all orders. The map gives one id's amount at once, without scanning the list.
:::

:::qa
Why is the natural order not kept on amount?
---
The book has to show in id order. Sorting by amount is different work; that will happen with a `Comparator`. On mixing both rules in one place, the order spoils.
:::

:::qa
Why `long` for the total?
---
`int` has a limit. On adding the amount of many orders, the total can cross the limit and become wrong. `long` keeps a very big count.
:::

---
title: Project: Order book
slug: project-order-book
section: java-core
description: Order book orders ki list ko id se sort karta hai, total print karta hai, aur map se ek id ka amount deta hai.
tags: [project, orders, comparable]
template: concept
interview:
  prompt: "Orders must print sorted by id, show a total, and answer amount-by-id fast. In 90 seconds: where do Comparable, list and map each earn their place?"
  junior: "Put orders in ArrayList and sort them; compareTo can compare rupees so big orders first. Total by adding amounts in int. For lookup loop the list or use map get."
  senior: "Order implements Comparable on id, not rupees, because the book's natural order is id order; amount sorting belongs in a separate Comparator. Sort the ArrayList once, total in long so 100k orders cannot overflow int, and index a HashMap<String,Integer> for O(1) lookup instead of scanning. Guard getOrDefault: returning 0 for a missing id hides typos, so distinguish absent from a real zero-amount order."
---

## Why it matters

Order book me order id ke order me dikhne chahiye. Kul rakam bhi chahiye. Aur ek id ki rakam turant milni chahiye, poori list ghumaye bina. Is project me `Comparable`, list aur map teeno ka kaam hai.

### Pehle ye 3 baatein

- `Comparable` class ke andar ka natural order hai. `compareTo` negative, `0` ya positive deta hai.
- `Collections.sort(list)` list ko natural order me karta hai.
- Map me key se value milti hai. `containsKey` batata hai key hai ya nahi.

## Definition

Order book orders ki ek list hai jo id se sorted rehti hai. Har order ki ek id aur ek rakam hai. Saath me ek map hai jo id se rakam turant deta hai. Total saari rakam ka jod hai.

## How it works

Har cheez ka kaam alag hai:

| Cheez | Kaam |
| --- | --- |
| `Order implements Comparable<Order>` | Natural order id se, kyunki book id order me dikhti hai |
| `List<Order> book` | Saare order, sort karke print karne ke liye |
| `Map<String, Integer> byId` | Id do, rakam turant mile |
| `long total` | Kul rakam, badi ginti ke liye |

Sochne wali baatein:

- Natural order id par rakho, rakam par nahi. Rakam se sort karna ho toh woh alag `Comparator` ka kaam hai. Dono niyam ghulne se book ka order bigad jata hai.
- Total ke liye `long` use karo. `int` ki limit hoti hai. Bahut order hon toh total `int` se bahar nikal kar galat ho jayega. `long` bahut badi ginti rakhta hai.
- Id na mile toh chup chaap `0` mat do. `0` rakam wala asli order bhi ho sakta hai. Galat id aur `0` wala order alag dikhna chahiye. Isliye pehle `containsKey` se check karo, ya `getOrDefault(id, -1)` jaisa alag nishan rakho.
- Asli trading wali order book me sabse achha price upar chahiye hota hai. Wahan `PriorityQueue` kaam aata hai, jo sabse upar wala order turant deta hai. Is chhote project me sorted list kaafi hai.

:::check
Q: Order Book mein BUY aur SELL orders ko best price ke hisaab se turant top par rakhne ke liye kaunsa collection fit baithta hai?
- [ ] `HashSet`
- [x] `PriorityQueue` (custom `Comparator` ke saath)
- [ ] `Stack`
Why: `PriorityQueue` heap ke zariye highest-priority order ko `O(log n)` insert aur `O(1)` peek deta hai.
:::

## Example

Ab poora program dekho. Order id se sort hue, total bana, aur id se rakam mili.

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

Har line ka matlab:

- `import java.util.ArrayList;` — `ArrayList` class mangayi.
- `import java.util.Collections;` — `Collections` class mangayi, sort ke liye.
- `import java.util.HashMap;` — `HashMap` class mangayi.
- `import java.util.List;` — `List` mangaya.
- `import java.util.Map;` — `Map` mangaya.
- `class Order implements Comparable<Order> {` — `Order` apna natural order khud batayega.
- `final String id; final int rupees;` — har order ki id aur rakam. `final` hai, badlegi nahi.
- `Order(String id, int rupees) { ... }` — constructor id aur rakam set karta hai.
- `public int compareTo(Order other) { return this.id.compareTo(other.id); }` — sort id se hoga. `A` pehle, `B` baad me.
- `public String toString() { return id + ":" + rupees; }` — print par `A:30` jaisa text milega.
- `List<Order> book = new ArrayList<>();` — khali order list bani.
- `book.add(new Order("B", 40));` — `B` order juda, rakam `40`.
- `book.add(new Order("A", 30));` — `A` order juda, rakam `30`.
- `book.add(new Order("C", 50));` — `C` order juda, rakam `50`.
- `Collections.sort(book);` — list id order me ho gayi: `A, B, C`.
- `long total = 0;` — total `0` se shuru. `long` hai, taaki badi rakam bhi aa jaye.
- `Map<String, Integer> byId = new HashMap<>();` — id se rakam dhundhne wala khali map bana.
- `for (Order order : book) {` — har order ek-ek karke `order` me aayega, sorted order me.
- `System.out.println(order);` — `A:30`, phir `B:40`, phir `C:50` print hua.
- `total += order.rupees;` — rakam total me judi. Pehle `30`, phir `70`, phir `120`.
- `byId.put(order.id, order.rupees);` — map me id ke saamne rakam rakhi gayi.
- `System.out.println("Total: " + total);` — `Total: 120` print hua.
- `System.out.println("B=" + byId.getOrDefault("B", -1));` — `B` ki rakam `40` mili, isliye `B=40` print hua. Id na milti toh `-1` aata.
- `System.out.println(byId.containsKey("Z"));` — `Z` id map me nahi hai, isliye `false` print hua.

:::check
Q: Order Book mein `Order` class par `Comparable` ya `Comparator` kyun lagate hain?
- [ ] Orders ko file mein save karne ke liye
- [x] Price aur time priority ke hisaab se orders sort/match karne ke liye
- [ ] Orders ko duplicate karne ke liye
Why: Matching engine ko hamesha sabse acha price (aur tie par pehla timestamp) top par chahiye hota hai.
:::

## Common mistakes

- `compareTo` rakam par rakhna, jabki book id order me dikhni hai. Same rakam wale order barabar mane jayenge aur order bigdega.
- Total ke liye `int` use karna. Bahut order hon toh total limit paar karke galat ho jayega. `long` use karo.
- Id na milne par chup chaap `0` dena. Galat id chhup jayegi. `containsKey` check karo ya `-1` jaisa nishan rakho.
- Id ki rakam ke liye har baar poori list ghumana. Map se turant milti hai.

## Summary

- `Order` ka natural order id se hai. Rakam wala order alag `Comparator` ka kaam hai.
- List sort karke print hoti hai.
- Map id se rakam turant deta hai.
- Total ke liye `long` safe hai.
- Missing id ko `0` se mat chhupao.

## Practice

1. Khud try karo: upar wali `Order` class use karo. List me `Y` rakam `20` aur `X` rakam `10` dalo. Sort karke dono order print karo, phir total print karo.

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

Sort id se hua, isliye `X` pehle aaya chahe woh baad me juda tha. Total `10 + 20 = 30` hai.
:::

:::fix
Task: `Order.compareTo` ko `rupees` ke bajay `id` par compare karne ke liye theek karo taaki `[A:40, B:40]` print ho.
Hint: `compareTo` ke andar `Integer.compare(this.rupees, other.rupees)` ki jagah `this.id.compareTo(other.id)` return karo.
Why: `rupees` compare karne par same price ke `B` aur `A` equal (`0`) maane jaate hain aur `B` pehle reh jaata hai, jabki `id.compareTo` unhein ID order mein sort karta hai.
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
Is project me `Comparable`, list aur map kyun teeno hain?
---
`Comparable` book ka id order tay karta hai. List saare order sort karke dikhati hai. Map ek id ki rakam turant deta hai, bina list ghumaye.
:::

:::qa
Natural order rakam par kyun nahi rakha?
---
Book id order me dikhni hai. Rakam se sort alag kaam hai, woh `Comparator` se hoga. Dono niyam ek jagah ghulne se order bigadta hai.
:::

:::qa
Total ke liye `long` kyun?
---
`int` ki limit hoti hai. Bahut order ki rakam jodne par total limit paar karke galat ho sakta hai. `long` bahut badi ginti rakhta hai.
:::

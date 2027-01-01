---
title: Lists
slug: lists
section: java-core
description: ArrayList O(1) index reads ke liye dynamically grow hoti hai, jabki LinkedList end operations ke liye nodes ki chain rakhti hai.
tags: [arraylist, linkedlist, iterator]
template: concept
interview:
  prompt: "Removing items inside a for-each loop throws ConcurrentModificationException, remove(1) deleted the wrong element from a List of Integer, and random access on a LinkedList is slow. In 90 seconds: explain and fix each one."
  junior: "For-each loop is not allowing remove, so we can use normal for loop with index. Remove 1 removes value 1 from list, maybe list was sorted differently. LinkedList is faster for insert and delete, so we should use it for large data."
  senior: "The for-each iterator detects structural change behind its back, so I remove through Iterator.remove or use removeIf. On a List of Integer, remove(1) picks the index overload and deletes the second element; deleting the value needs Integer.valueOf(1). ArrayList reads by index in O(1) and grows by about 1.5 times, making appends amortized O(1), while LinkedList walks nodes in O(n) for get and pays extra pointer memory per element. So ArrayList is my default, presized when roughly 10000 elements are coming, and LinkedList only for a measured end-only queue workload."
---

## Why it matters

Array ka size fix hota hai. Pehle se pata na ho ki kitne naam aayenge, to array kaam nahi karega. List ka size apne aap badhta-ghatta hai. Naam jodo, hatao, badlo — sab easy hai.

### Pehle ye 3 baatein

- Array ek naam me kai values rakhta hai, lekin uska size fix hota hai. Index `0` se start hota hai.
- `import` dusre package ki class mangata hai, jaise `import java.util.ArrayList;`.
- `int` ka wrapper `Integer` hai. List me number rakhna ho to `Integer` use hota hai.

## Definition

List ek aisi jagah hai jisme values ek ke baad ek rehti hain aur size apne aap badal sakta hai. `ArrayList` list banane ki sabse common class hai. `ArrayList<String>` ka matlab hai: is list me sirf `String` value jayegi. `<String>` ko generics kehte hain, matlab list ke andar kis type ki value hogi, yeh pehle se bata diya.

## How it works

List banane se pehle upar `import java.util.ArrayList;` likhna padta hai. Phir `new ArrayList<>()` se khali list banti hai. Right side me type dobara likhne ki zaroorat nahi, khali `<>` kaafi hai.

| Kaam | Kya karta hai |
| --- | --- |
| `add("Rahul")` | End me value jodta hai |
| `get(0)` | Index `0` wali value deta hai |
| `set(1, "Priya")` | Index `1` wali value badal deta hai |
| `remove(2)` | Index `2` wali value hata deta hai |
| `size()` | Kul kitni value hain, woh deta hai |
| `contains("Rahul")` | Value hai ya nahi, `true` ya `false` deta hai |

Dhyan do, list me `size()` hai brackets ke saath. Array me `length` tha bina brackets ke. Aur index yahan bhi `0` se start hota hai.

Saari value print karne ke liye for-each loop easy hai: `for (String name : names)`. Iska matlab hai: `names` ki har value ek-ek karke `name` me do.

:::check
Q: `List<String> list = new ArrayList<>();` mein index se element padhne (`list.get(5)`) ki speed `ArrayList` aur `LinkedList` mein kaisi hoti hai?
- [ ] Dono mein `O(1)`
- [x] `ArrayList` mein `O(1)` aur `LinkedList` mein `O(n)`
- [ ] `LinkedList` mein `O(1)` aur `ArrayList` mein `O(n)`
Why: `ArrayList` backing array use karta hai isliye seedha index jump karta hai, jabki `LinkedList` ko node-by-node chalna padta hai.
:::

## Example

Ab poora program dekho. Teen naam jode, ek badla, ek hataya.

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

Har line ka matlab:

- `import java.util.ArrayList;` — `ArrayList` class mangayi. Yeh line class se pehle hai.
- `ArrayList<String> names = new ArrayList<>();` — khali list bani. Isme sirf `String` jayega.
- `names.add("Rahul");` — pehla naam juda. Index `0` par hai.
- `names.add("Meera");` — dusra naam juda. Index `1` par hai.
- `names.add("Aman");` — teesra naam juda. Index `2` par hai.
- `System.out.println(names.size());` — kul 3 naam hain, isliye `3` print hua.
- `System.out.println(names.get(0));` — index `0` wala naam `Rahul` print hua.
- `names.set(1, "Priya");` — index `1` par `Meera` ki jagah `Priya` aa gaya.
- `names.remove(2);` — index `2` wala `Aman` hat gaya. Ab list me 2 naam hain.
- `System.out.println(names.contains("Rahul"));` — `Rahul` list me hai, isliye `true` print hua.
- `for (String name : names) {` — har naam ek-ek karke `name` me aayega.
- `System.out.println(name);` — pehle `Rahul`, phir `Priya` print hua.

:::check
Q: `List<Integer> nums = List.of(1, 2, 3); nums.add(4);` chalane par kya hoga?
- [ ] List `[1, 2, 3, 4]` ban jayegi
- [x] `UnsupportedOperationException` throw hogi
- [ ] `4` ignore ho jayega
Why: `List.of(...)` unmodifiable list return karta hai, jismein `add`, `remove`, ya `set` karne par `UnsupportedOperationException` aati hai.
:::

## Common mistakes

- `import` bhool jana. Bina `import java.util.ArrayList;` ke Java ko `ArrayList` nahi milega.
- Number ki list me `ArrayList<int>` likhna. List me object jata hai, isliye `ArrayList<Integer>` likho.
- Array ki tarah `names[0]` ya `names.length` likhna. List me `names.get(0)` aur `names.size()` hota hai.

## Summary

- List ka size apne aap badhta-ghatta hai, array ka fix hota hai.
- `ArrayList<String>` matlab sirf `String` wali list.
- `add` jodta hai, `get` deta hai, `set` badalta hai, `remove` hatata hai.
- `size()` kul ginti deta hai, brackets ke saath.
- For-each loop se saari value ek-ek karke milti hain.

## Practice

1. Khud try karo: `ArrayList<Integer>` banao. Usme `10`, `20`, `30` add karo. For-each loop se teeno print karo.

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

Teeno number ek-ek karke print hue: `10`, `20`, `30`.
:::

:::fix
Task: `List<Integer>` se value `20` remove karne wala overload bug theek karo taaki `[10, 30]` print ho.
Hint: `nums.remove(20)` index `20` dhundhta hai; value remove karne ke liye `nums.remove(Integer.valueOf(20))` likho.
Why: `List.remove(int)` index delete karta hai, jabki `List.remove(Object)` matching element delete karta hai.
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
List aur array me kya farak hai?
---
Array ka size fixed hota hai. List ka size apne aap badhta aur ghatta hai, jaise `add` karne par.
:::

:::qa
`ArrayList<String>` ka matlab kya hai?
---
Is list me sirf `String` value jayegi. `<String>` pehle se bata deta hai ki andar kis type ki value hogi.
:::

:::qa
List ki ginti kaise milti hai?
---
`size()` se, brackets ke saath. Array me `length` bina brackets ke hota hai, list me `size()` hota hai.
:::

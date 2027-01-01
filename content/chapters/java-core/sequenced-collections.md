---
title: "Sequenced collections"
slug: sequenced-collections
section: java-core
description: "Java 21 sequenced collections ko getFirst, getLast, aur zero-copy live view reversed() deta hai."
tags: ["sequenced", "list", "java-21"]
code: java
template: concept
interview:
  prompt: "Code uses list.get(0), list.get(size-1) and manual reverse loops on lists and sets. In 90 seconds: what do Java 21 sequenced collections change, and is reversed() a copy?"
  junior: "Sequenced collections add getFirst and getLast so index math is less. reversed() returns a new reversed list copy, so changing original after that does not affect it."
  senior: "SequencedCollection standardizes getFirst, getLast, addFirst, addLast across List, Deque and LinkedHashSet, replacing get(size-1) index math that breaks on empty. reversed() is a live view, not a copy: adding to the original appears in the reversed view, which is zero-copy but surprises people expecting a snapshot. Guard empty collections, since getFirst throws NoSuchElementException, and copy explicitly when you need isolation."
---

## Why it matters

List ka pehla aur aakhiri element baar-baar chahiye hota hai. Pehle aakhiri ke liye `list.get(list.size() - 1)` likhna padta tha. List khali ho to `size() - 1` se `-1` ban jata tha aur error aa jata tha. Java 21 ne is kaam ke seedhe naam de diye.

### Pehle ye 3 baatein

- `List` me value order me rehti hain. Index `0` se shuru hota hai.
- `size()` list me kul kitni value hain, yeh deta hai.
- `get(index)` us index wali value deta hai.

## Definition

Sequenced collection Java 21 ka naya interface hai. Interface matlab method ke naam ka rule. Jis collection ka pakka order hai — pehla kaun, aakhiri kaun — woh is rule ko maanti hai. Isse `getFirst()`, `getLast()`, `addFirst()`, `addLast()` aur `reversed()` milte hain. `List`, `Deque` aur `LinkedHashSet` sab par yahi naam chalte hain.

## How it works

Pehle har collection ke apne naam the. `Deque` me `getFirst()` tha, `SortedSet` me `first()` tha, aur `LinkedHashSet` me aakhiri element ka seedha tareeka hi nahi tha. Ab sab par ek jaise naam hain. Index ka hisaab bhi gaya: `get(size() - 1)` ki jagah `getLast()`.

Sabse zaroori baat: `reversed()` copy nahi hai, live view hai. View matlab usi asli list ko ulta dekhna. Asli list me kuch jodo, to reversed view me bhi dikhega. Ulta bhi sahi hai: view me badlaav asli list me dikhega. Copy chahiye to khud banao, jaise `new ArrayList<>(steps.reversed())`.

Khali collection par `getFirst()` ya `getLast()` `NoSuchElementException` phenkta hai. Isliye pehle `isEmpty()` check karo. Aur `List.of(...)` wali list badli nahi ja sakti; uspar `addLast()` error dega. Badalna ho to `new ArrayList<>(...)` me rakho, jaise example me kiya hai.

Farak ek nazar me:

| Kaam | Purana tareeka | Java 21 ka tareeka |
|---|---|---|
| Pehla element | `list.get(0)` | `list.getFirst()` |
| Aakhiri element | `list.get(list.size() - 1)`, khali list par index `-1` ban jata tha | `list.getLast()`, index ka hisaab nahi |
| Ulta order | Haath se loop ya nayi copy banana | `list.reversed()`, par yeh live view hai, copy nahi |
| Aakhir me jodna | `list.add(value)` | `list.addLast(value)`, `addFirst(value)` se shuru me bhi judta hai |

:::check
Q: Java 21 me `getFirst()` aur `getLast()` kis interface se aate hain?
- [x] `SequencedCollection`
- [ ] `Map`
- [ ] `Iterator`
Why: `SequencedCollection` order wali collection ke liye yahi naam deta hai.
:::

## Example

Ab poora program dekho. Pehla, aakhiri, ulta order, aur live view — chaaro dikhenge.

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

Har line ka matlab:

- `import java.util.ArrayList;` aur `import java.util.List;` — list wali class mangayi.
- `List<String> steps = new ArrayList<>(List.of("placed", "packed", "shipped"));` — teen step wali badal sakne wali list bani.
- `System.out.println(steps.getFirst());` — pehla step `placed` print hua. Index ka hisaab nahi laga.
- `System.out.println(steps.getLast());` — aakhiri step `shipped` print hua.
- `System.out.println(steps.reversed());` — ulta order print hua: `[shipped, packed, placed]`.
- `steps.addLast("delivered");` — asli list ke aakhir me `delivered` juda.
- `System.out.println(steps.reversed().getFirst());` — reversed view live hai, isliye uska pehla ab `delivered` hai. Yahi print hua.

:::check
Q: `list.reversed()` view me element jodne se kya hota hai?
- [ ] Sirf view badalta hai
- [x] Asli list bhi badal jati hai, kyunki view live hai
- [ ] Compile error aata hai
Why: `reversed()` copy nahi, live view hai; badlaav dono taraf dikhta hai.
:::

## Common mistakes

- `get(size() - 1)` likhna aur khali list par error khana. `getLast()` se pehle `isEmpty()` check karo.
- `reversed()` ko copy samajhna. Asli list badli to view bhi badal jayega.
- `List.of(...)` par `addLast()` chalana. Woh list badli nahi ja sakti.
- Khali list par seedha `getFirst()` chalana. `NoSuchElementException` aayega.

## Summary

- Java 21 ka `SequencedCollection` order wali collection ko ek jaise naam deta hai.
- `getFirst()`, `getLast()`, `addFirst()`, `addLast()` index ke hisaab ki jagah hain.
- `reversed()` live view hai, copy nahi. Badlaav dono taraf dikhta hai.
- Khali collection par pehle `isEmpty()` check karo.
- Copy chahiye to `new ArrayList<>(list.reversed())` khud banao.

## Practice

1. Khud try karo: `List.of(70, 80, 90)` se list banao. `getFirst()` aur `getLast()` print karo.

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

Pehla mark `70` aur aakhiri `90` print hua. Index ka koi hisaab nahi laga.
:::

:::fix
Task: Aakhiri element wala off-by-one bug Java 21 ke method se theek karo taaki `SHIPPED` print ho.
Hint: `steps.get(steps.size())` ki jagah `steps.getLast()` likho.
Why: Index `size()` list ke bahar hai, isliye error aata hai. `getLast()` seedha aakhiri element deta hai.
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
Sequenced collection kya hai?
---
Java 21 ka interface hai jo order wali collection ko `getFirst()`, `getLast()`, `addFirst()`, `addLast()` aur `reversed()` deta hai.
:::

:::qa
`reversed()` copy hai ya view?
---
Live view hai. Asli list ka badlaav view me aur view ka badlaav asli list me dikhta hai.
:::

:::qa
Khali list par `getFirst()` chalaye to kya hoga?
---
`NoSuchElementException` aayega, kyunki khali list me pehla element hai hi nahi. Yahi baat `getLast()` par bhi laagu hai. Isliye pehle `isEmpty()` check karo: list khali ho to alag jawab do, aur khali na ho tabhi `getFirst()` ya `getLast()` chalao. Aise program runtime par girne se bachta hai.
:::

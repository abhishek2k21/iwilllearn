---
title: Collections class
slug: collections-class
section: java-core
description: Collections utility class List instances ko sort, reverse, search, aur protect karne ke liye static methods deti hai.
tags: [collections, sort, binarysearch]
template: concept
interview:
  prompt: "binarySearch on a reversed list returns a strange negative number, min on an empty list crashes, and a read-only view still changes. In 90 seconds: explain the Collections helpers involved and their preconditions."
  junior: "binarySearch returns negative when item is not found, we can pass it to get to check. Min crashes because list is empty, Java should return 0. Unmodifiable list means nobody can change it, so our code has some other bug."
  senior: "binarySearch requires the list sorted in the ordering it searches; on a reversed list the result is undefined, not an exception. A negative result encodes the insertion point as -(insertion) - 1, so -3 means insert at index 2, and passing it to get throws IndexOutOfBoundsException. min and max scan the list and throw NoSuchElementException when empty, so I check isEmpty first. unmodifiableList is a read-only view: add throws, but backing-list changes still show through. Trade-off: binary search is O(log n) versus O(n) contains, but only if I keep the list sorted."
---

## Why it matters

List ko sort karna, ulta karna, sabse bada dhundhna — ye kaam baar-baar aate hain. Har baar khud code likhna galti bhara hai. `Collections` class me ye taiyaar kaam milte hain.

### Pehle ye 3 baatein

- List me value ek ke baad ek rehti hain. `ArrayList` list banane ki common class hai.
- `List.of(70, 40, 90)` turant ek list deta hai, par use badal nahi sakte.
- `static` method class ke naam se call hota hai, object banaye bina.

## Definition

`Collections` ek utility class hai. Utility matlab taiyaar madad wale kaam. Iske saare method `static` hain, isliye `Collections.sort(list)` aise call karte hain. Dhyan do: `Collection` (bina s) ek interface hai, aur `Collections` (s ke saath) ye madad wali class hai.

## How it works

Common kaam ye hain:

| Method | Kya karta hai |
| --- | --- |
| `Collections.sort(list)` | List ko chhote se bade order me karta hai |
| `Collections.reverse(list)` | List ko ulta kar deta hai |
| `Collections.max(list)` / `min(list)` | Sabse badi / sabse chhoti value deta hai |
| `Collections.frequency(list, value)` | Value kitni baar aayi, ye ginta hai |
| `Collections.binarySearch(list, value)` | Sorted list me value ka index deta hai |
| `Collections.unmodifiableList(list)` | Sirf padhne wala view deta hai |
| `Collections.shuffle(list)` | Order ko random mila deta hai |

Teen khaas baatein yaad rakho:

- `binarySearch` sirf sorted list par sahi chalta hai. Sorted matlab chhote se bade order me. Bina sort kiye chalaya toh galat jawab milega, error nahi aayega. Value na mile toh negative number milta hai. Us number se pata chalta hai value kahan ghusegi: jawab `-3` ho toh ghusne ki jagah index `2` hai.
- Khali list par `min` ya `max` chalaya toh `NoSuchElementException` aata hai. Pehle `isEmpty()` se check karo.
- `unmodifiableList` sirf padhne wala view hai. View matlab usi list ko dekhne ka dusra rasta. View se `add` karne par error aayega, par asli list badli toh view me bhi badlaav dikhega.

:::check
Q: `Collections.binarySearch(list, key)` chalane se pehle `list` par kya hona zaroori hai?
- [ ] List ka `LinkedList` hona
- [x] List ka sorted hona
- [ ] List mein sirf strings hona
Why: Binary search sorted order par depend karta hai; unsorted list par galat index ya negative number mil sakta hai.
:::

## Example

Ab poora program dekho. Pehle sort kiya, tabhi `binarySearch` chalaya.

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

Har line ka matlab:

- `import java.util.ArrayList;` — `ArrayList` class mangayi.
- `import java.util.Collections;` — `Collections` class mangayi.
- `import java.util.List;` — `List` mangaya.
- `List<Integer> marks = new ArrayList<>(List.of(70, 40, 90, 70));` — `70, 40, 90, 70` wali list bani. `new ArrayList<>(...)` isliye hai taaki list ko badal sakein, kyunki sort aur reverse list ko badalte hain.
- `Collections.sort(marks);` — list chhote se bade order me ho gayi: `40, 70, 70, 90`.
- `System.out.println(marks);` — `[40, 70, 70, 90]` print hua.
- `System.out.println(Collections.binarySearch(marks, 90));` — sorted list me `90` index `3` par hai, isliye `3` print hua.
- `System.out.println(Collections.max(marks));` — sabse badi value `90` print hui.
- `System.out.println(Collections.frequency(marks, 70));` — `70` do baar aaya hai, isliye `2` print hua.
- `Collections.reverse(marks);` — list ulti ho gayi: `90, 70, 70, 40`.
- `System.out.println(marks);` — `[90, 70, 70, 40]` print hua.

:::check
Q: `List<String> readOnly = Collections.unmodifiableList(list);` par `readOnly.add("x")` call karne par kya hoga?
- [ ] `"x"` add ho jayega
- [x] `UnsupportedOperationException` throw hogi
- [ ] `false` return hoga
Why: `unmodifiableList` view ke zariye list ko modify karne par runtime par `UnsupportedOperationException` aati hai.
:::

## Common mistakes

- Bina sort kiye `binarySearch` chalana. Jawab galat aayega aur error bhi nahi aayega, isliye galti pakdi nahi jayegi.
- `List.of(...)` wali list ko seedha sort karna. Woh list badli nahi ja sakti, isliye pehle `new ArrayList<>(...)` me dalo.
- Khali list par `min` ya `max` chalana. Pehle `isEmpty()` check karo.
- `Collection` aur `Collections` me confuse hona. Madad wale method `Collections` me hain, s ke saath.

## Summary

- `Collections` ke method `static` hain. Class ke naam se call karo.
- `sort` chhote se bada, `reverse` ulta karta hai. Dono asli list ko badalte hain.
- `binarySearch` se pehle list sorted honi chahiye.
- Value na mile toh `binarySearch` negative number deta hai.
- Khali list par `min`/`max` error deta hai. `unmodifiableList` sirf padhne wala view hai.

## Practice

1. Khud try karo: naam ki list `Rahul, Aman, Meera` banao. Use sort karke print karo. Phir `binarySearch` se `Meera` ka index print karo.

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

Sort ke baad naam `Aman, Meera, Rahul` hue. `Meera` index `1` par hai, isliye `1` print hua.
:::

:::fix
Task: `Collections.binarySearch` se pehle missing step jodo taaki sorted list mein `"Aman"` ka index `0` print ho.
Hint: `binarySearch` sirf sorted list par sahi chalta hai; search se pehle `Collections.sort(names);` call karo.
Why: Unsorted list par `binarySearch` galat half mein chala jaata hai aur `-1` deta hai, jabki `Collections.sort(names)` ke baad `"Aman"` index `0` par milta hai.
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
`binarySearch` chalane se pehle kya zaroori hai?
---
List sorted honi chahiye, usi order me jis order me dhundh rahe ho. Bina sort ke jawab galat aata hai, error nahi.
:::

:::qa
`binarySearch` ka negative jawab kya batata hai?
---
Value list me nahi hai. Jawab `-3` ho toh value index `2` par ghusegi. Negative number ko seedha index ki tarah use mat karo.
:::

:::qa
`unmodifiableList` kya hai?
---
Sirf padhne wala view hai. Usse `add` karne par error aata hai, par asli list badle toh view me bhi badlaav dikhta hai.
:::

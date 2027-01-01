---
title: Sets
slug: sets
section: java-core
description: Set bina duplicates ke unique values store karta hai, jabki HashSet, LinkedHashSet, aur TreeSet ordering mein alag hote hain.
tags: [hashset, treeset, hashcode]
template: concept
interview:
  prompt: "You put mutable User objects into a HashSet, then update user.email and find set.contains(user) returns false. In 90 seconds: why did it vanish and how do HashSet vs TreeSet differ?"
  junior: "HashSet uses hashCode and equals, so if the email changes the object no longer matches what was stored in the set."
  senior: "HashSet hashes into a bucket at insertion time (O(1) average); mutating a field used in hashCode()/equals() strands the object in the wrong bucket so contains()/remove() return false and leak memory. Use immutable keys/IDs in HashSet, LinkedHashSet for insertion order, or TreeSet (O(log N) Red-Black tree) when you need sorted range queries."
---

## Why it matters

Shehron ki list me ek sheher do baar aa jaye to galat hai. Set me ek value sirf ek baar rehti hai. Dobara jodne par kuch nahi hota, duplicate apne aap ruk jata hai.

### Pehle ye 3 baatein

- List me value ek ke baad ek rehti hain aur duplicate bhi aa sakta hai. `add`, `size()` aur `contains` list ke kaam hain.
- `import` dusre package ki class mangata hai.
- For-each loop har value ek-ek karke deta hai, jaise `for (String name : names)`.

## Definition

Set values ka aisa group hai jisme har value sirf ek baar hoti hai. Duplicate value jodne par set use nahi leta. Set me index nahi hota, isliye `get(0)` jaisa kaam nahi hai. Value hai ya nahi, yeh `contains` se pata chalta hai.

## How it works

Set banane ki teen common class hain:

| Class | Order kaisa rahega |
| --- | --- |
| `HashSet` | Koi pakka order nahi |
| `LinkedHashSet` | Jis order me joda, wahi order |
| `TreeSet` | Sorted order, jaise A se Z |

Neeche wale program me `LinkedHashSet` use kiya hai, taaki output ka order pakka rahe. `HashSet` me print ka order har baar same hone ki guarantee nahi hai.

Kaam list jaise hi hain: `add` jodta hai, `remove` hatata hai, `contains` check karta hai, `size()` ginti deta hai. Farak sirf itna hai ki duplicate nahi aayega aur index nahi milega.

:::check
Q: `Set<String> s = new HashSet<>(); s.add("a"); s.add("b"); s.add("a"); System.out.println(s.size());` kya print karega?
- [ ] `3`
- [x] `2`
- [ ] Compile error
Why: `Set` duplicate elements store nahi karta, isliye doosra `s.add("a")` `false` return karke ignore ho jata hai.
:::

## Example

Ab poora program dekho. `Patna` do baar joda, lekin ek hi baar raha.

```java SetDemo.java run
import java.util.LinkedHashSet;

public class SetDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        LinkedHashSet<String> cities = new LinkedHashSet<>();
        cities.add("Patna");
        cities.add("Delhi");
        cities.add("Patna");
        cities.add("Mumbai");
        System.out.println(cities.size());
        System.out.println(cities.contains("Delhi"));
        cities.remove("Delhi");
        System.out.println(cities.contains("Delhi"));
        for (String city : cities) {
            System.out.println(city);
        }
    }
}
```

```output
3
true
false
Patna
Mumbai
```

Har line ka matlab:

- `import java.util.LinkedHashSet;` — `LinkedHashSet` class mangayi.
- `LinkedHashSet<String> cities = new LinkedHashSet<>();` — khali set bana. Isme sirf `String` jayega.
- `cities.add("Patna");` — `Patna` juda.
- `cities.add("Delhi");` — `Delhi` juda.
- `cities.add("Patna");` — `Patna` dobara jodne ki koshish hui. Set ne nahi liya, kyunki woh pehle se hai.
- `cities.add("Mumbai");` — `Mumbai` juda.
- `System.out.println(cities.size());` — kul 3 sheher hain, isliye `3` print hua. Chaar baar add kiya, lekin ek duplicate ruk gaya.
- `System.out.println(cities.contains("Delhi"));` — `Delhi` set me hai, isliye `true` print hua.
- `cities.remove("Delhi");` — `Delhi` hat gaya.
- `System.out.println(cities.contains("Delhi"));` — ab `Delhi` nahi hai, isliye `false` print hua.
- `for (String city : cities) {` — har sheher ek-ek karke `city` me aayega, jodne wale order me.
- `System.out.println(city);` — pehle `Patna`, phir `Mumbai` print hua.

:::check
Q: Agar aapko unique elements sorted order mein chahiye hon, toh kaunsa `Set` implementation chunna chahiye?
- [ ] `HashSet`
- [x] `TreeSet`
- [ ] `LinkedHashSet`
Why: `HashSet` order nahi rakhta aur `LinkedHashSet` insertion order rakhta hai, jabki `TreeSet` elements ko sorted order mein rakhta hai.
:::

## Common mistakes

- Set me index se value mangna, jaise `cities.get(0)`. Set me index hota hi nahi. Value chahiye to loop chalao ya `contains` se check karo.
- `HashSet` ke print order par bharosa karna. Order pakka chahiye to `LinkedHashSet` ya `TreeSet` use karo.
- `import` bhool jana. Bina import ke Java ko set wali class nahi milegi.

## Summary

- Set me har value sirf ek baar hoti hai. Duplicate ruk jata hai.
- Set me index nahi hota. `contains` se check karo ki value hai ya nahi.
- `HashSet` ka order pakka nahi, `LinkedHashSet` jodne wala order rakhta hai.
- `TreeSet` value ko sorted order me rakhta hai.
- `add`, `remove`, `contains`, `size()` — kaam list jaise hi hain.

## Practice

1. Khud try karo: `LinkedHashSet<Integer>` banao. Usme `5`, `10`, `5`, `15` add karo. `size()` print karo, phir for-each loop se saari value print karo.

:::answer
```java MySet.java run
import java.util.LinkedHashSet;

public class MySet {
    public static void main(String[] args) {
        // khud try wala program
        LinkedHashSet<Integer> numbers = new LinkedHashSet<>();
        numbers.add(5);
        numbers.add(10);
        numbers.add(5);
        numbers.add(15);
        System.out.println(numbers.size());
        for (int n : numbers) {
            System.out.println(n);
        }
    }
}
```

```output
3
5
10
15
```

`5` dobara nahi aaya, isliye size `3` hai aur value `5`, `10`, `15` print hui.
:::

:::fix
Task: Unmodifiable `Set.of(...)` par `add` karne ka bug theek karo taaki `"api"` add hokar size `3` print ho.
Hint: `Set.of("java", "sql")` ko mutable `new HashSet<>(Set.of("java", "sql"))` mein wrap karo (aur `java.util.HashSet` import karo).
Why: `Set.of(...)` immutable set deta hai jismein `add()` karne par `UnsupportedOperationException` aati hai.
Expected: 3
Code:
import java.util.HashSet;
import java.util.Set;

public class FixSetAdd {
  public static void main(String[] args) {
    Set<String> tags = Set.of("java", "sql");
    tags.add("api");
    System.out.println(tags.size());
  }
}
:::

## Interview Q&A

:::qa
Set aur list me kya farak hai?
---
Set me har value sirf ek baar rehti hai, duplicate nahi aata. List me same value kai baar aa sakti hai.
:::

:::qa
Set me index kyu nahi hota?
---
Set me value ki koi jagah pakki nahi hoti, isliye `get(0)` jaisa kaam nahi hota. Value hai ya nahi, yeh `contains` se pata chalta hai.
:::

:::qa
`HashSet`, `LinkedHashSet` aur `TreeSet` me kya farak hai?
---
`HashSet` ka order pakka nahi. `LinkedHashSet` jodne wala order rakhta hai. `TreeSet` sorted order rakhta hai.
:::

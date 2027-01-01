---
title: Maps
slug: maps
section: java-core
description: Map key-value pairs ko fast lookup (HashMap mein O(1) average) ke liye store karta hai, aur same key par dubara put purani value replace kar deta hai.
tags: [hashmap, treemap, buckets]
template: concept
interview:
  prompt: "Explain HashMap internals in 90 seconds: hashing, buckets, treeification, resize, and why mutable keys are dangerous. What changed after Java 8?"
  junior: "HashMap stores key-value pairs using hashCode and equals. When bucket has many entries it becomes tree for speed. Resize doubles size when load factor crosses. Mutable key is bad practice."
  senior: "Keys are spread by hash into buckets; collisions chain, and a bucket treeifies at 8 entries when capacity is at least 64, giving O(log n) worst case instead of O(n). Resize rehashes at load factor 0.75. A mutated key changes its hash, so the entry sits in the wrong bucket and becomes unreachable."
---

## Why it matters

Naam se marks dhundhna ho toh poori list ghumana slow hai. Map me naam key hai aur marks value hai. Key do, value turant milti hai. Ek key sirf ek baar rehti hai.

### Pehle ye 3 baatein

- Set me har value sirf ek baar hoti hai. `add`, `contains` aur `size()` set ke kaam hain.
- `import` dusre package ki class mangata hai, jaise `java.util.HashMap`.
- For-each loop har value ek-ek karke deta hai.

## Definition

Map key-value jodiyon ka group hai. Key pehchan hai, jaise naam. Value us key ka data hai, jaise marks. Har key sirf ek baar hoti hai. Same key par dobara value dalne se purani value badal jati hai, nayi jodi nahi banti.

## How it works

Map banane ki teen common class hain:

| Class | Order kaisa rahega |
| --- | --- |
| `HashMap` | Koi pakka order nahi, sabse tez aam choice |
| `LinkedHashMap` | Jis order me key jodi, wahi order |
| `TreeMap` | Key ke sorted order me |

Main kaam ye hain:

- `put(key, value)` jodi dalta hai. Key pehle se ho toh purani value badal jati hai.
- `get(key)` value deta hai. Key na ho toh `null` milta hai. `null` ka matlab hai: kuch nahi.
- `getOrDefault(key, 0)` key na mile toh `0` deta hai. Yeh `null` wali galti se bachata hai.
- `containsKey(key)` batata hai key hai ya nahi. `remove(key)` jodi hatata hai. `size()` jodiyon ki ginti deta hai.
- Saari jodiyan dekhni hon toh `entrySet()` par loop chalao. Har `entry` se `getKey()` aur `getValue()` milta hai.

Andar `HashMap` key ke `hashCode()` se bucket chunta hai. Bucket matlab ek chhota dabba jisme kuch jodiyan rehti hain. Isi liye dhundhna aam taur par bahut tez hota hai, jise O(1) average kehte hain. Ek bucket me bahut jodiyan aa jayein toh Java 8 ke baad woh chhota tree ban sakta hai, taaki dhundhna slow na ho. Jodiyan badhne par map apna size bada bhi karta hai, jise resize kehte hain.

Ek khaas baat: key banane ke baad us key ko badlo mat. Key badli toh uska `hashCode()` badal sakta hai. Phir map use galat bucket me dhundhega aur value nahi milegi. Isi liye key ke liye `String` ya id jaisi na badalne wali cheez achhi hai.

:::check
Q: `Map<String, Integer> m = new HashMap<>(); m.put("a", 1); m.put("a", 2); System.out.println(m.get("a"));` kya print karega?
- [ ] `1`
- [x] `2`
- [ ] Compile error
Why: `Map` mein har key unique hoti hai, isliye same key par dobara `put` karne se purani value overwrite ho jati hai.
:::

## Example

Ab poora program dekho. `Aman` ki value do baar dali, lekin jodi ek hi rahi. Order pakka rahe, isliye `LinkedHashMap` use kiya hai.

```java MapDemo.java run
import java.util.LinkedHashMap;
import java.util.Map;

public class MapDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        LinkedHashMap<String, Integer> scores = new LinkedHashMap<>();
        scores.put("Aman", 80);
        scores.put("Meera", 90);
        scores.put("Aman", 85);
        System.out.println(scores.get("Aman"));
        System.out.println(scores.getOrDefault("Ravi", 0));
        System.out.println(scores.containsKey("Meera"));
        System.out.println(scores.size());
        for (Map.Entry<String, Integer> entry : scores.entrySet()) {
            System.out.println(entry.getKey() + "=" + entry.getValue());
        }
    }
}
```

```output
85
0
true
2
Aman=85
Meera=90
```

Har line ka matlab:

- `import java.util.LinkedHashMap;` — `LinkedHashMap` class mangayi.
- `import java.util.Map;` — `Map` mangaya, kyunki loop me `Map.Entry` likha hai.
- `LinkedHashMap<String, Integer> scores = new LinkedHashMap<>();` — khali map bana. Key `String` hogi, value `Integer` hogi.
- `scores.put("Aman", 80);` — `Aman` key ke saath `80` juda.
- `scores.put("Meera", 90);` — `Meera` key ke saath `90` juda.
- `scores.put("Aman", 85);` — `Aman` pehle se hai, isliye `80` badal kar `85` ho gaya. Nayi jodi nahi bani.
- `System.out.println(scores.get("Aman"));` — `Aman` ki value `85` print hui.
- `System.out.println(scores.getOrDefault("Ravi", 0));` — `Ravi` map me nahi hai, isliye default `0` print hua.
- `System.out.println(scores.containsKey("Meera"));` — `Meera` key hai, isliye `true` print hua.
- `System.out.println(scores.size());` — kul 2 jodiyan hain, isliye `2` print hua. Teen baar `put` kiya, lekin ek key dobara thi.
- `for (Map.Entry<String, Integer> entry : scores.entrySet()) {` — har jodi ek-ek karke `entry` me aayegi, jodne wale order me.
- `System.out.println(entry.getKey() + "=" + entry.getValue());` — pehle `Aman=85`, phir `Meera=90` print hua.

:::check
Q: Agar `map` mein key `"x"` maujood na ho, toh `map.getOrDefault("x", 0)` kya return karega?
- [ ] `null`
- [x] `0`
- [ ] `NullPointerException`
Why: `getOrDefault` key na milne par `null` ki jagah diya gaya fallback (`0`) return karta hai.
:::

## Common mistakes

- Same key par dobara `put` karke sochna ki do jodiyan ban gayi. Purani value badal jati hai, size nahi badhta.
- Na milne wali key par `get` ka `null` seedha `int` me dalna. Program `NullPointerException` se girta hai. `getOrDefault` use karo.
- `HashMap` ke print order par bharosa karna. Order pakka chahiye toh `LinkedHashMap`, sorted chahiye toh `TreeMap` use karo.
- Map me dalne ke baad key ko badal dena. Phir value dhundhne par nahi milti.

## Summary

- Map me key-value jodiyan hoti hain. Har key sirf ek baar hoti hai.
- Same key par dobara `put` purani value badal deta hai.
- `get` na milne par `null` deta hai. `getOrDefault` safe default deta hai.
- `HashMap` tez hai par order pakka nahi. `LinkedHashMap` jodne wala order, `TreeMap` sorted order rakhta hai.
- Key ko map me dalne ke baad badlo mat.

## Practice

1. Khud try karo: `LinkedHashMap<String, Integer>` banao. Usme `Apple` par `50`, `Banana` par `30`, phir `Apple` par `55` dalo. `get("Apple")` aur `size()` print karo, phir loop se saari jodiyan print karo.

:::answer
```java MyMap.java run
import java.util.LinkedHashMap;
import java.util.Map;

public class MyMap {
    public static void main(String[] args) {
        // khud try wala program
        LinkedHashMap<String, Integer> price = new LinkedHashMap<>();
        price.put("Apple", 50);
        price.put("Banana", 30);
        price.put("Apple", 55);
        System.out.println(price.get("Apple"));
        System.out.println(price.size());
        for (Map.Entry<String, Integer> entry : price.entrySet()) {
            System.out.println(entry.getKey() + "=" + entry.getValue());
        }
    }
}
```

```output
55
2
Apple=55
Banana=30
```

`Apple` ki value `50` se badal kar `55` ho gayi. Jodiyan 2 hi rahi, isliye size `2` hai.
:::

:::fix
Task: Missing key `"Meera"` lookup par hone wala `NullPointerException` theek karo taaki `80` print ho.
Hint: `scores.get("Meera")` `null` return karta hai; default `0` ke liye `scores.getOrDefault("Meera", 0)` use karo.
Why: Missing key ke liye `get()` `null` deta hai aur primitive `int` mein unbox hote waqt `NullPointerException` aata hai, jabki `getOrDefault("Meera", 0)` safely `0` deta hai.
Expected: 80
Code:
import java.util.HashMap;
import java.util.Map;

public class FixMapLookup {
  public static void main(String[] args) {
    Map<String, Integer> scores = new HashMap<>();
    scores.put("Aman", 80);
    int bonus = scores.get("Meera");
    System.out.println(scores.get("Aman") + bonus);
  }
}
:::

## Interview Q&A

:::qa
Map me same key par dobara `put` karne se kya hota hai?
---
Purani value nayi value se badal jati hai. Map me ek key ki sirf ek hi jodi rehti hai, isliye nayi jodi nahi banti aur size nahi badhta. Example: pehle `put("a", 1)` aur phir `put("a", 2)` karne par `get("a")` ab `2` dega aur size `1` hi rahega. Agar purani value chahiye ho toh use pehle save kar lo, kyunki `put` purani value return bhi karta hai.
:::

:::qa
`get` aur `getOrDefault` me kya farak hai?
---
Key na mile toh `get` `null` deta hai, jo `int` me dalne par program gira sakta hai. `getOrDefault` diya gaya default deta hai, isliye safe hai.
:::

:::qa
`HashMap`, `LinkedHashMap` aur `TreeMap` kab use karte hain?
---
Sirf tez dhundhna ho toh `HashMap`. Jodne wala order chahiye toh `LinkedHashMap`. Key sorted chahiye toh `TreeMap`.
:::

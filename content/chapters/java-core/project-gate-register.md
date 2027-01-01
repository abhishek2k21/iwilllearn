---
title: Project: Gate register
slug: project-gate-register
section: java-core
description: Gate register swipes ki list, unique naam, aur fee map se sorted receipt aur total banata hai.
tags: [project, list, map, set]
template: concept
interview:
  prompt: "Gate swipes repeat names, a fee lookup returns null, and the receipt must be sorted with a total. In 90 seconds: which collections hold what, and where is the trap?"
  junior: "Store swipes in a list, use a set for unique names, and map for fees. Sort names and add fees with get. If name missing, get returns null and maybe total becomes zero."
  senior: "Keep the raw swipe list for audit, a HashSet or TreeSet for unique names (TreeSet gives sorted receipt directly), and a HashMap<String,Integer> for fees. Sum with getOrDefault(name, 0) because unboxing a null from get() throws NullPointerException on a missing fee. Trade-off: set loses duplicate counts, so if billing is per swipe, count occurrences in the map instead of deduplicating first and undercharging."
---

## Why it matters

Gate par ek hi aadmi do baar swipe kar sakta hai. Receipt me naam ek baar aana chahiye, sorted order me. Aur fee ek hi baar judni chahiye. Is project me list, set aur map teeno ek saath kaam karte hain.

### Pehle ye 3 baatein

- List me har value rehti hai, duplicate bhi. `size()` ginti deta hai.
- Set me har value sirf ek baar hoti hai. `TreeSet` sorted order rakhta hai.
- Map me key se value milti hai. `getOrDefault(key, 0)` key na mile toh `0` deta hai.

## Definition

Gate register ek chhota project hai. Swipe ki list asli record hai. Set usme se unique naam nikalta hai. Unique matlab har naam ek baar. Map har naam ki fee rakhta hai. Phir sorted naam ke saath fee aur total print hota hai.

## How it works

Kaam teen hisso me banta hai:

| Cheez | Kya rakhti hai | Kyun |
| --- | --- | --- |
| `List<String> swipes` | Har swipe, duplicate ke saath | Asli record, baad me check karne ke liye |
| `TreeSet<String> unique` | Har naam ek baar, sorted | Receipt sorted chahiye |
| `Map<String, Integer> fee` | Naam ke saamne fee | Naam do, fee turant mile |

Flow aisa hai:

- Saare swipe list me rakho. List duplicate nahi hatati, isliye kul swipe gine ja sakte hain.
- `new TreeSet<>(swipes)` list se set banata hai. Duplicate apne aap hat jata hai aur naam sorted ho jate hain.
- Har unique naam par loop chalao. `fee.getOrDefault(name, 0)` se fee lo aur total me jodo.
- `getOrDefault` isliye, kyunki naam fee map me na ho toh `get` `null` dega aur total jodne par program gir jayega.

Ek sochne wali baat: agar fee har swipe par lagti hai, toh set se duplicate hatana galat hoga. Tab har naam ki ginti map me rakhni chahiye, jaise `counts.put(name, counts.getOrDefault(name, 0) + 1)`. Is project me fee ek aadmi par ek baar hai, isliye unique naam sahi hai.

:::check
Q: Gate Register mein visitor ke har entry time ke saath unique ID ya count track karne ke liye kaunsa collection sabse sahi hai?
- [ ] `ArrayList`
- [x] `HashMap` (ID/name ko count ya entry record se map karne ke liye)
- [ ] `int[]` fixed array
Why: `Map` key ke zariye turant `O(1)` lookup aur update deta hai bina poori list scan kiye.
:::

## Example

Ab poora program dekho. `Rahul` do baar swipe karta hai, par receipt me ek baar aata hai aur fee ek baar judti hai.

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

Har line ka matlab:

- `import java.util.HashMap;` — `HashMap` class mangayi.
- `import java.util.List;` — `List` mangaya.
- `import java.util.Map;` — `Map` mangaya.
- `import java.util.TreeSet;` — `TreeSet` class mangayi.
- `List<String> swipes = List.of("Rahul", "Meera", "Rahul", "Aman");` — chaar swipe ki list bani. `Rahul` do baar hai.
- `Map<String, Integer> fee = new HashMap<>();` — khali fee map bana.
- `fee.put("Aman", 40);` — `Aman` ki fee `40` rakhi.
- `fee.put("Meera", 50);` — `Meera` ki fee `50` rakhi.
- `fee.put("Rahul", 40);` — `Rahul` ki fee `40` rakhi.
- `TreeSet<String> unique = new TreeSet<>(swipes);` — list se set bana. Duplicate `Rahul` hat gaya aur naam sorted ho gaye: `Aman, Meera, Rahul`.
- `System.out.println(swipes.size());` — kul swipe `4` hain, isliye `4` print hua.
- `int total = 0;` — total `0` se shuru hua.
- `for (String name : unique) {` — har unique naam ek-ek karke `name` me aayega, sorted order me.
- `int amount = fee.getOrDefault(name, 0);` — naam ki fee mili. Naam map me na ho toh `0` milega.
- `total += amount;` — fee total me jud gayi. Pehle `40`, phir `90`, phir `130`.
- `System.out.println(name + " " + amount);` — `Aman 40`, phir `Meera 50`, phir `Rahul 40` print hua.
- `System.out.println("Total: " + total);` — `Total: 130` print hua. `Rahul` ki fee ek hi baar judi.

:::check
Q: Gate Register mein agar ek visitor pehli baar aaye toh count `1`, warna `purana + 1` karne ka sabse chhota tarika kya hai?
- [ ] Har baar loop chalakar check karna
- [x] `counts.put(name, counts.getOrDefault(name, 0) + 1)`
- [ ] `counts.remove(name)`
Why: `getOrDefault(name, 0) + 1` missing key par `0` se start karke seedha increment kar deta hai.
:::

## Common mistakes

- Fee seedha swipe list par jodna. `Rahul` do baar hai, isliye fee do baar judegi aur total `170` galat aayega.
- Fee ke liye `fee.get(name)` use karna. Naam map me na ho toh `null` aayega aur program gir jayega. `getOrDefault` use karo.
- Sorted receipt ke liye `HashSet` use karna. Uska order pakka nahi hota. `TreeSet` sorted deta hai.
- Har swipe par fee lagti ho, phir bhi set se duplicate hatana. Tab ginti rakhni chahiye, naam hatana nahi.

## Summary

- Swipe ki list asli record hai. Duplicate usme rehta hai.
- `TreeSet` duplicate hatata hai aur naam sorted deta hai.
- Fee map me rehti hai. Naam do, fee milegi.
- `getOrDefault(name, 0)` missing naam par program girne se bachata hai.
- Fee har swipe par ho toh ginti rakho, duplicate mat hatao.

## Practice

1. Khud try karo: swipe list `Asha, Ravi, Asha` banao. Fee map me `Asha` ki `30` aur `Ravi` ki `20` rakho. `TreeSet` se unique naam nikalo, har naam aur fee print karo, phir total print karo.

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

`Asha` do baar swipe karti hai, par naam ek baar aaya. Total `30 + 20 = 50` hai.
:::

:::fix
Task: Duplicate gate swipe ki double billing roko taaki unique visitors ka total `130` print ho.
Hint: Fee jodne se pehle `if (seen.add(name))` check lagao taaki doosra `"Rahul"` skip ho jaye.
Why: Bina `Set` check ke raw `swipes` list `"Rahul"` ko do baar bill karke `170` deti hai, jabki `seen.add(name)` repeat swipe par `false` dekar total `130` rakhta hai.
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
Is project me list, set aur map kyun teeno chahiye?
---
List har swipe ka record rakhti hai. Set duplicate hatakar unique naam deta hai. Map naam se fee deta hai. Har ek ka kaam alag hai.
:::

:::qa
Receipt sorted kyun aati hai?
---
Unique naam `TreeSet` me hain. `TreeSet` value ko sorted order me rakhta hai, isliye loop `Aman, Meera, Rahul` order me chalta hai.
:::

:::qa
Fee ke liye `get` ki jagah `getOrDefault` kyun?
---
Naam fee map me na ho toh `get` `null` deta hai aur total jodne par program girta hai. `getOrDefault(name, 0)` safe `0` deta hai.
:::

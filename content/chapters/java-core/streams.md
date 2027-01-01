---
title: Streams
slug: streams
section: java-core
description: Stream by default source ko mutate kiye bina lazy intermediate operations (filter, map) aur ek terminal operation (reduce, collect) se collections process karta hai.
tags: [stream, filter, map, reduce]
template: concept
interview:
  prompt: "A pipeline of filter and map prints nothing, reusing the same stream throws IllegalStateException, and a search over a million rows should stop at the first match. In 90 seconds: explain what the stream is actually doing."
  junior: "Stream processes the list with filter and map, maybe terminal operation is missing so nothing runs. We can store stream in variable and reuse it for count and collect, and use parallel stream to make search faster."
  senior: "Intermediate operations like filter and map are lazy: they only record a recipe; nothing runs until a terminal operation such as collect or count pulls elements through, one at a time, without mutating the source. A stream is single-use, so after the terminal call I build a fresh pipeline instead of reusing the variable. For the search I use anyMatch or findFirst, which short-circuit at the first match, not after scanning all million rows. Lambdas stay free of side effects, and sorted, distinct and groupingBy are stateful and buffer elements, costing memory a plain filter does not."
---

## Why it matters

List par aksar teen kaam hote hain: kuch value chhanto, bachi hui ko badlo, phir result banao. Loop se yeh lamba hota hai. Stream yahi kaam chhoti line me karta hai. Asal list nahi badalti.

### Pehle ye 3 baatein

- `List.of(80, 35)` ek list banata hai. `list.stream()` us list se stream shuru karta hai.
- Lambda chhota method hai, jaise `m -> m >= 40`.
- `Predicate` check karta hai, `Function` value badalta hai.

## Definition

Stream value ko ek-ek karke aage bhejne ka tareeka hai. Har value par chhote kaam lagte hain: chhantna, badalna, ginna. Stream khud data nahi rakhta. Data asal list me hi rehta hai.

## How it works

Stream ke kaam do type ke hain:

| Type | Example | Kya hota hai |
| --- | --- | --- |
| Beech wala (intermediate) | `filter`, `map`, `sorted` | Nayi stream milti hai, kaam abhi nahi chalta |
| Aakhri (terminal) | `toList`, `count`, `reduce` | Kaam chalta hai, result milta hai |

Beech wale kaam lazy hote hain. Lazy matlab: sirf plan banta hai, kaam nahi chalta. Kaam tab chalta hai jab aakhri wala kaam bulaya jata hai. Isiliye sirf `filter` likh kar chhod dene se kuch print nahi hota.

- `filter` sirf woh value aage bhejta hai jiske liye check `true` ho.
- `map` har value ko dusri value me badalta hai.
- `sorted` value ko chhote se bade order me rakhta hai.
- `toList()` bachi value ki nayi list banata hai.
- `reduce(0, Integer::sum)` saari value jod kar ek number deta hai. `0` shuruaat ki value hai.

Ek stream sirf ek baar chalti hai. Aakhri kaam ke baad woh band ho jati hai. Dobara chahiye to list se nayi stream banao.

`anyMatch` aur `findFirst` jaldi ruk jate hain. Pehli match milte hi aage nahi dekhte. Badi list me yeh tez hai.

:::check
Q: `list.stream().filter(m -> m >= 40);` likha, par koi aakhri kaam nahi bulaya. Kya hoga?
- [ ] List print hogi
- [x] Kuch nahi hoga, kaam lazy hai
- [ ] Compile error
Why: `filter` beech wala kaam hai. Bina aakhri kaam ke plan sirf banta hai, chalta nahi.
:::

## Example

Ab poora program dekho. Pass marks me 5 number jode, phir sort kiya.

```java StreamDemo.java run
import java.util.List;

public class StreamDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        List<Integer> marks = List.of(80, 35, 90, 40);
        List<Integer> result = marks.stream()
                .filter(m -> m >= 40)
                .map(m -> m + 5)
                .sorted()
                .toList();
        System.out.println(result);
        System.out.println(marks);
        int total = marks.stream().reduce(0, Integer::sum);
        System.out.println(total);
    }
}
```

```output
[45, 85, 95]
[80, 35, 90, 40]
245
```

Har line ka matlab:

- `import java.util.List;` — `List` mangaya.
- `List<Integer> marks = List.of(80, 35, 90, 40);` — chaar marks ki list bani.
- `marks.stream()` — list se stream shuru hui.
- `.filter(m -> m >= 40)` — sirf 40 ya zyada wale aage gaye: 80, 90, 40. 35 ruk gaya.
- `.map(m -> m + 5)` — har value me 5 juda: 85, 95, 45.
- `.sorted()` — chhote se bada order hua: 45, 85, 95.
- `.toList();` — yeh aakhri kaam hai. Ab asal kaam chala aur nayi list bani.
- `System.out.println(result);` — `[45, 85, 95]` print hua.
- `System.out.println(marks);` — asal list waisi ki waisi hai: `[80, 35, 90, 40]`.
- `int total = marks.stream().reduce(0, Integer::sum);` — nayi stream bani. Saare marks jude: 80 + 35 + 90 + 40 = 245.
- `System.out.println(total);` — `245` print hua.

:::check
Q: Stream chalne ke baad asal list `marks` ka kya hota hai?
- [ ] Woh sort ho jati hai
- [x] Woh waisi ki waisi rehti hai
- [ ] Woh khali ho jati hai
Why: Stream nayi value banata hai. Asal list ko woh nahi badalta.
:::

## Common mistakes

- Aakhri kaam bhool jana. Sirf `filter` aur `map` se kuch nahi chalta.
- Ek hi stream ko do baar chalana. Dusri baar `IllegalStateException` aata hai. Nayi stream banao.
- Lambda ke andar bahar ki list badalna. Lambda me sirf check ya badlaav rakho, side ka kaam nahi.

## Summary

- Stream value ko ek-ek karke aage bhejta hai.
- `filter` chhanta hai, `map` badalta hai, `sorted` order karta hai.
- Beech wale kaam lazy hain. Aakhri kaam par asal kaam chalta hai.
- Ek stream sirf ek baar chalti hai.
- Asal list nahi badalti.

## Practice

1. Khud try karo: `List.of("Ram", "Meera", "Jo")` se stream banao. `filter` se sirf woh naam rakho jinki length 3 se zyada hai. `toList()` karke print karo.

:::answer
```java MyStream.java run
import java.util.List;

public class MyStream {
    public static void main(String[] args) {
        // khud try wala program
        List<String> names = List.of("Ram", "Meera", "Jo");
        List<String> result = names.stream()
                .filter(s -> s.length() > 3)
                .toList();
        System.out.println(result);
    }
}
```

```output
[Meera]
```

`"Ram"` ki length 3 hai, zyada nahi, isliye ruk gaya. `"Meera"` ki length 5 hai, isliye raha. `"Jo"` ki length 2 hai, ruk gaya.
:::

:::fix
Task: Consumed `Stream` ko dobara use karne se aane wala `IllegalStateException` theek karo taaki `2:Meera` print ho.
Hint: `count()` ke baad `longNames` band ho chuki hai; `findFirst()` ke liye `names.stream().filter(s -> s.length() > 3)` se nayi stream banao.
Why: Ek `Stream` sirf ek terminal operation chala sakti hai; dobara terminal method call karne par `IllegalStateException` aata hai, isliye source `List` se nayi stream kholni padti hai.
Expected: 2:Meera
Code:
import java.util.List;
import java.util.stream.Stream;

public class FixStreamReuse {
  public static void main(String[] args) {
    List<String> names = List.of("Meera", "Ram", "Rahul");
    Stream<String> longNames = names.stream().filter(s -> s.length() > 3);
    long count = longNames.count();
    String first = longNames.findFirst().orElse("");
    System.out.println(count + ":" + first);
  }
}
:::

## Interview Q&A

:::qa
Stream me lazy ka matlab kya hai?
---
`filter` aur `map` jaise beech wale kaam sirf plan banate hain. Asal kaam aakhri kaam, jaise `toList()` ya `count()`, bulane par chalta hai.
:::

:::qa
Ek stream do baar kyu nahi chalti?
---
Aakhri kaam ke baad stream band ho jati hai. Dobara use karne par `IllegalStateException` aata hai. List se nayi stream banani padti hai.
:::

:::qa
Badi list me pehli match dhoondhne ke liye kya use karoge?
---
`anyMatch` ya `findFirst`. Yeh pehli match milte hi ruk jate hain, poori list nahi dekhte.
:::

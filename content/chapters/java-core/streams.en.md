---
title: Streams
slug: streams
section: java-core
description: A Stream processes collections via lazy intermediate operations (filter, map) and one terminal operation (reduce, collect), leaving the source unmutated by default.
tags: [stream, filter, map, reduce]
template: concept
interview:
  prompt: "A pipeline of filter and map prints nothing, reusing the same stream throws IllegalStateException, and a search over a million rows should stop at the first match. In 90 seconds: explain what the stream is actually doing."
  junior: "Stream processes the list with filter and map, maybe terminal operation is missing so nothing runs. We can store stream in variable and reuse it for count and collect, and use parallel stream to make search faster."
  senior: "Intermediate operations like filter and map are lazy: they only record a recipe; nothing runs until a terminal operation such as collect or count pulls elements through, one at a time, without mutating the source. A stream is single-use, so after the terminal call I build a fresh pipeline instead of reusing the variable. For the search I use anyMatch or findFirst, which short-circuit at the first match, not after scanning all million rows. Lambdas stay free of side effects, and sorted, distinct and groupingBy are stateful and buffer elements, costing memory a plain filter does not."
---

## Why it matters

On a list, three works happen often: pick some values, change the remaining ones, then make a result. With a loop this becomes long. A stream does this same work in short lines. The real list does not change.

### First, these 3 things

- `List.of(80, 35)` makes a list. `list.stream()` starts a stream from that list.
- A lambda is a short method, like `m -> m >= 40`.
- `Predicate` checks, `Function` changes a value.

## Definition

A stream is a way to send values forward one by one. Small works are put on every value: picking, changing, counting. A stream does not keep data itself. The data stays in the real list itself.

## How it works

The works of a stream are of two types:

| Type | Example | What happens |
| --- | --- | --- |
| Middle (intermediate) | `filter`, `map`, `sorted` | A new stream is found, work does not run yet |
| Last (terminal) | `toList`, `count`, `reduce` | Work runs, result is found |

Middle works are lazy. Lazy means: only a plan is made, work does not run. Work runs when the last work is called. That is why writing only `filter` and leaving it prints nothing.

- `filter` sends forward only that value for which the check is `true`.
- `map` changes every value into another value.
- `sorted` keeps values in small-to-big order.
- `toList()` makes a new list of the remaining values.
- `reduce(0, Integer::sum)` adds all values and gives one number. `0` is the starting value.

One stream runs only once. After the last work, it closes. If needed again, make a new stream from the list.

`anyMatch` and `findFirst` stop early. On finding the first match, they do not look further. In a big list, this is fast.

:::check
Q: `list.stream().filter(m -> m >= 40);` is written, but no last work is called. What will happen?
- [ ] The list will print
- [x] Nothing will happen, the work is lazy
- [ ] Compile error
Why: `filter` is a middle work. Without a last work, the plan is only made, it does not run.
:::

## Example

Now look at the full program. 5 marks were added to pass marks, then sorted.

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

What each line means:

- `import java.util.List;` — `List` is brought.
- `List<Integer> marks = List.of(80, 35, 90, 40);` — a list of four marks is made.
- `marks.stream()` — a stream started from the list.
- `.filter(m -> m >= 40)` — only 40 or more went forward: 80, 90, 40. 35 stopped.
- `.map(m -> m + 5)` — 5 was added to every value: 85, 95, 45.
- `.sorted()` — small-to-big order happened: 45, 85, 95.
- `.toList();` — this is the last work. Now the real work ran and a new list was made.
- `System.out.println(result);` — `[45, 85, 95]` printed.
- `System.out.println(marks);` — the real list is just as it was: `[80, 35, 90, 40]`.
- `int total = marks.stream().reduce(0, Integer::sum);` — a new stream was made. All marks added: 80 + 35 + 90 + 40 = 245.
- `System.out.println(total);` — `245` printed.

:::check
Q: After a stream runs, what happens to the real list `marks`?
- [ ] It gets sorted
- [x] It stays just as it was
- [ ] It becomes empty
Why: A stream makes new values. It does not change the real list.
:::

## Common mistakes

- Forgetting the last work. With only `filter` and `map`, nothing runs.
- Running one stream twice. The second time, `IllegalStateException` comes. Make a new stream.
- Changing an outside list inside a lambda. Keep only check or change in a lambda, not side work.

## Summary

- A stream sends values forward one by one.
- `filter` picks, `map` changes, `sorted` orders.
- Middle works are lazy. On the last work, the real work runs.
- One stream runs only once.
- The real list does not change.

## Practice

1. Try it yourself: make a stream from `List.of("Ram", "Meera", "Jo")`. With `filter`, keep only those names whose length is more than 3. Do `toList()` and print.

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

The length of `"Ram"` is 3, not more, so it stopped. The length of `"Meera"` is 5, so it stayed. The length of `"Jo"` is 2, it stopped.
:::

:::fix
Task: Fix the `IllegalStateException` caused by reusing a consumed `Stream` so `2:Meera` prints.
Hint: `count()` consumes `longNames`; open a fresh stream with `names.stream().filter(s -> s.length() > 3).findFirst().orElse("")`.
Why: A `Stream` supports only one terminal operation; calling `findFirst()` after `count()` throws `IllegalStateException` unless you start a new pipeline from the source list.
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
What does lazy mean in a stream?
---
Middle works like `filter` and `map` only make a plan. The real work runs on calling a last work, like `toList()` or `count()`.
:::

:::qa
Why does one stream not run twice?
---
After the last work, the stream closes. On using it again, `IllegalStateException` comes. A new stream has to be made from the list.
:::

:::qa
What will you use to find the first match in a big list?
---
`anyMatch` or `findFirst`. These stop on finding the first match; they do not see the full list.
:::

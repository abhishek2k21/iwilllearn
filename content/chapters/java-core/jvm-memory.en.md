---
title: JVM memory and GC
slug: jvm-memory
section: java-core
description: Local variables live on the stack, objects live on the heap (unless JIT escape analysis optimizes them), final locks assignment, finally runs on exit unless the JVM halts, and finalize is deprecated.
tags: [stack, heap, final, gc]
template: concept
interview:
  prompt: "Production throws OutOfMemoryError after two days, a static list keeps growing, and a teammate suggests System.gc calls and doubling the heap. In 90 seconds: where is the memory going, and what do you do?"
  junior: "Objects are stored in heap and local variables in stack, garbage collector removes unused objects. If memory is full we increase heap size with Xmx and call System.gc to free memory, and finalize method can clean resources before object removal."
  senior: "Local references live in stack frames, but the objects live on the heap, and the collector only reclaims what is unreachable from GC roots like active stack frames and static fields. A growing static list is a root, so its contents stay live forever; that is a leak, not a sizing problem, and doubling a 512 MB heap only delays the crash while lengthening GC pauses. I take a heap dump, find the retaining path, and bound the structure with a size cap or TTL. System.gc is only a hint that can cause stop-the-world pauses, and finalize is deprecated, so resources close via try-with-resources."
---

## Why it matters

While a program runs, memory is made in two places: stack and heap. Understand which thing stays where, and many mistakes become clear. Like why a value changed inside a method is not seen outside.

### First, these 3 things

- A variable gives a name to a value, like `int score = 40;`.
- An object is made with `new`, like `new String("Meera")`.
- A method can return a value. The returned value has to be kept in a variable.

## Definition

The stack is every method call's own place. The method's local variables stay there. The heap is that big place where all objects stay. In a variable, not the object, the address of the object stays. That address is called a reference.

## How it works

When a method is called, its frame is made on the stack. Frame means the place of that method's local variables. Method finished, frame finished. Local variables also finished.

An object stays on the heap. When no variable shows that object, the object becomes useless. The garbage collector, that is GC, removes such useless objects. When GC will run, Java decides this, not us.

The thing that takes GC to an object is called a GC root. Like the local variables of a running method and `static` variables. Keep adding things in a `static` list and never remove, then they will never become useless. Memory will keep filling. This is called a memory leak. At the end, `OutOfMemoryError` comes.

By making the heap big, a leak does not get fixed. Only falling happens late. The right cure is: keep a limit on the list, remove old things.

Three similar words, all three different:

| Word | Meaning |
| --- | --- |
| `final` | Value kept once, then it will not change |
| `finally` | The block that always runs after `try` |
| `finalize` | An old method, now not to be used. It is deprecated |

`System.gc()` is only advice, not an order. If Java wants, it may not obey. Do not write it in a program.

One small thing: sometimes the JIT compiler does not keep a small object on the heap at all, if it cannot go outside the method. This is called escape analysis. For understanding, the rule is the same: object on the heap.

:::check
Q: `int score = 40; addBonus(score); System.out.println(score);` — `addBonus` returns `score + 10` inside, but the return was not kept. What will print?
- [ ] `50`
- [x] `40`
- [ ] Compile error
Why: The method gets a copy of the value. The inside change is not seen outside. The returned value has to be kept: `score = addBonus(score);`
:::

## Example

Now look at the full program. The returned value is kept in the right way.

```java MemoryDemo.java run
public class MemoryDemo {
    static int addBonus(int score) {
        score = score + 10;
        return score;
    }

    public static void main(String[] args) {
        // chhota program, output neeche hai
        int score = 40;
        String name = new String("Meera");
        final int MAX = 100;
        score = addBonus(score);
        System.out.println(score);
        System.out.println(name);
        System.out.println(name.length());
        System.out.println(MAX);
    }
}
```

```output
50
Meera
5
100
```

What each line means:

- `static int addBonus(int score)` — the method takes a number, gives a number.
- `score = score + 10;` — this `score` is a copy in the method's frame. The outside `score` is separate.
- `return score;` — the new value was sent outside.
- `int score = 40;` — in `main`'s frame, `score` was made, value 40.
- `String name = new String("Meera");` — the object was made on the heap. In `name`, its address, that is reference, stayed.
- `final int MAX = 100;` — `MAX` cannot change now.
- `score = addBonus(score);` — a copy went, 50 came back, was kept in `score`. This line itself is necessary.
- `System.out.println(score);` — `50` printed.
- `System.out.println(name);` — `Meera` printed.
- `System.out.println(name.length());` — the length is 5, `5` printed.
- `System.out.println(MAX);` — `100` printed.

:::check
Q: If things keep being added in a `static` list and never removed, what will happen?
- [ ] GC itself will remove
- [x] Memory will keep filling; a leak will happen
- [ ] Nothing will happen
Why: A `static` variable is a GC root. The list's things always stay in reach, so GC does not consider them useless.
:::

## Common mistakes

- Not keeping the returned value. The change inside a method is not seen outside.
- Considering `final`, `finally`, and `finalize` one. All three are different.
- On memory filling, only making the heap big. If there is a leak, first close the leak.
- Writing `System.gc()`. That is only advice; work is not sure.

## Summary

- A local variable stays on the stack, an object stays on the heap.
- In a variable, the address of the object, that is reference, stays.
- The method gets a copy of the value. Keep the return.
- GC removes useless objects.
- A `static` list without a limit becomes a leak.

## Practice

1. Try it yourself: keep `int price = 200;`. Make a method `discount` that returns 50 less. Keep the returned value and print.

:::answer
```java MyMemory.java run
public class MyMemory {
    static int discount(int price) {
        return price - 50;
    }

    public static void main(String[] args) {
        // khud try wala program
        int price = 200;
        price = discount(price);
        System.out.println(price);
    }
}
```

```output
150
```

The method got a copy of 200. 150 came back in return and was kept in `price`, so `150` printed.
:::

:::fix
Task: Fix the stack pass-by-value bug so the updated score from `addBonus` is saved in `main` and `50` prints.
Hint: `addBonus(score);` only mutates its own stack copy; assign the returned value with `score = addBonus(score);`.
Why: Primitive `int` values pass by value into a separate stack frame, so reassigning the parameter inside `addBonus` never changes `main`'s local `score` unless the return value is assigned.
Expected: 50
Code:
public class FixStackCopy {
  static int addBonus(int score) {
    score = score + 10;
    return score;
  }

  public static void main(String[] args) {
    int score = 40;
    addBonus(score);
    System.out.println(score);
  }
}
:::

## Interview Q&A

:::qa
What is the difference between stack and heap?
---
On the stack, every method's local variables stay. Method finished, that place finished. On the heap, objects stay. In a variable, the reference of the object stays.
:::

:::qa
How does a memory leak happen in Java, even with GC?
---
GC removes only useless objects. If an object stays in reach from a place like a `static` list, it does not become useless. The list keeps growing and memory fills up.
:::

:::qa
What is the difference between `final`, `finally`, and `finalize`?
---
`final` stops a value from changing. `finally` is that block which always runs after `try`. `finalize` is an old method, it is deprecated, not to be used.
:::

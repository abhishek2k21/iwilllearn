---
title: "Eager Singleton"
slug: singleton
section: java-core
description: "An eager singleton creates one instance at class initialization while lazy double-checked locking requires volatile; watch out for shared mutable state in tests."
tags: ["singleton", "static", "volatile", "test"]
code: java
template: concept
interview:
  prompt: "A config object must exist exactly once across threads, and tests keep leaking state between cases. In 90 seconds: eager vs lazy singleton, and where does volatile fit?"
  junior: "Make constructor private and static getInstance with double-checked locking. Volatile is for visibility, add it to be safe. Singleton is good for shared config and tests can reuse same object."
  senior: "Eager static final instance is simplest: class initialization is thread-safe by JVM guarantee, no locking. Lazy double-checked locking needs volatile, otherwise a thread can see a partially constructed object due to reordering. Trade-off is global mutable state: tests pollute each other and dependencies hide, so prefer dependency injection with one scoped instance; reserve singleton for truly stateless or immutable config."
---

## Why it matters

Sometimes the whole program needs only one object of a class, like one config. If a new object is made everywhere, a change in one place will not be seen in another place. Singleton stops this problem: only one object is made, and everyone uses that same one.

### First, these 3 things

- A `static` thing belongs to the class, not separately to each object. Only one copy stays.
- No one from outside can call a `private` constructor with `new`.
- `a == b` checks whether both variables point to the same object or not.

## Definition

Singleton is a design pattern. A pattern means a well-known way of doing something. In it, only one object of the class is made. The constructor is `private`, so `new` cannot run from outside. The object is got from a `static` method, like `getInstance()`.

## How it works

The simplest way is the eager singleton. Eager means the object is made as soon as the class loads. `private static final Config INSTANCE = new Config("prod");` makes only one object. Class initialization, meaning the work of loading the class the first time, is done by the JVM itself in a thread-safe way. A thread means a separate running part of the program. So an eager singleton needs no lock.

The second way is lazy: the object is made on the first request. In lazy, two threads can come together, so double-checked locking is used: first a check without a lock, then a check again inside a `synchronized` block. In this, `volatile` on the field is necessary. Without `volatile`, one thread can see a half-made object, because the JVM can change the order of instructions. The safest way is an `enum` singleton; it is also safe from serialization and reflection. Serialization means changing an object into bytes.

There is also one big weakness. A singleton is global state: one object everywhere. If it can change, one test's change stays in the next test and the test fails for no reason. So in a real project, dependency injection is often better: the object is still made once, but it is given from outside, it does not stay hidden. Keep a singleton only where the thing is truly one and does not change, like fixed config.

The difference at a glance:

| Way | When the object is made | What to take care of |
|---|---|---|
| Eager | As soon as the class loads | No lock is needed; the JVM does class initialization in a thread-safe way |
| Lazy | On the first request | In double-checked locking, `volatile` on the field is necessary |
| `enum` | As soon as the class loads | Safe from serialization and reflection too; considered the safest |

:::check
Q: Which is considered the safest way to make a singleton in Java?
- [ ] Doing `new` every time
- [x] An `enum` singleton
- [ ] Keeping the constructor public
Why: An `enum` singleton is safe from both serialization and reflection, and the JVM guarantees one instance.
:::

## Example

Now look at the full program. `getInstance()` was called twice, but only one object was got.

```java SingletonDemo.java run
class Config {
    private static final Config INSTANCE = new Config("prod");
    private final String env;
    private Config(String env) { this.env = env; }
    static Config getInstance() { return INSTANCE; }
    String getEnv() { return env; }
}

public class SingletonDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Config a = Config.getInstance();
        Config b = Config.getInstance();
        System.out.println(a == b);
        System.out.println(a.getEnv());
    }
}
```

```output
true
prod
```

What each line means:

- `class Config {` — the config class started.
- `private static final Config INSTANCE = new Config("prod");` — as soon as the class loaded, only one object was made. `final` means this reference will not change again.
- `private final String env;` — every object has an `env` value, which will not change.
- `private Config(String env) { this.env = env; }` — the constructor is `private`, so `new Config(...)` will not run from outside.
- `static Config getInstance() { return INSTANCE; }` — this same one object is got every time.
- `String getEnv() { return env; }` — gives the value of `env`.
- `Config a = Config.getInstance();` — `a` got that same one object.
- `Config b = Config.getInstance();` — `b` also got the same object; a new one was not made.
- `System.out.println(a == b);` — both are the same object, so `true` was printed.
- `System.out.println(a.getEnv());` — `env` holds `"prod"`, so `prod` was printed.

:::check
Q: Why is `volatile` necessary in double-checked locking?
- [ ] To make the object faster
- [x] So a half-made object is not seen by another thread
- [ ] To remove `private`
Why: Without `volatile`, instruction reordering can let a thread see a half-made object.
:::

## Common mistakes

- Keeping the constructor `public`. Then anyone can make a second object with `new`; the singleton ends.
- Returning `new` every time in `getInstance()`. The name is singleton, but the object is new every time.
- Keeping changeable data in a singleton. One test's or one request's change will be seen by everyone.
- Forgetting `volatile` in a lazy singleton. With two threads, a half-made object can be got.

## Summary

- In a singleton, only one object of the class is made.
- The constructor is `private`; the object is got from `getInstance()`.
- An eager singleton is simple and thread-safe, because the JVM handles class initialization.
- In lazy double-checked locking, `volatile` is necessary. `enum` is the safest.
- Changeable global state spoils tests. Dependency injection is often better.

## Practice

1. Try it yourself: make a `Counter` singleton with a `count`. Run `getInstance().inc()` twice, then print `getCount()`.

:::answer
```java CounterDemo.java run
class Counter {
    private static final Counter INSTANCE = new Counter();
    private int count = 0;
    private Counter() { }
    static Counter getInstance() { return INSTANCE; }
    void inc() { count++; }
    int getCount() { return count; }
}

public class CounterDemo {
    public static void main(String[] args) {
        // khud try wala program
        Counter.getInstance().inc();
        Counter.getInstance().inc();
        System.out.println(Counter.getInstance().getCount());
    }
}
```

```output
2
```

Both `inc()` calls ran on the same one object, so count `2` was printed. If a new object was made every time, the count would stay `1`.
:::

:::fix
Task: Fix the bug in `Desk.get()` so every call gives the same one object and `prod` is printed.
Hint: Write `return INSTANCE;` in place of `return new Desk();`.
Why: `new Desk()` on every call makes a new object, so `Desk.get() == Desk.get()` is false.
Expected: prod
Code:
public class FixSingleton {
  static class Desk {
    private static final Desk INSTANCE = new Desk();
    private final String env = "prod";
    private Desk() { }
    static Desk get() { return new Desk(); }
    String getEnv() { return env; }
  }
  public static void main(String[] args) {
    System.out.println(Desk.get() == Desk.get() ? Desk.get().getEnv() : "different");
  }
}
:::

## Interview Q&A

:::qa
How do you make a singleton?
---
Keep the constructor `private`, make one `private static final` instance, and give that same one from `getInstance()`.
:::

:::qa
What is the difference between eager and lazy singleton?
---
In eager, the object is made as soon as the class loads. In lazy, it is made on the first request, and for thread safety double-checked locking and `volatile` are needed.
:::

:::qa
What is the biggest weakness of a singleton?
---
Global mutable state. A change in one place is seen everywhere; tests spoil each other. So dependency injection is often better.
:::

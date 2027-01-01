---
title: Concurrency basics
slug: concurrency
section: java-core
description: Use ExecutorService pools to run tasks, consistent lock ordering to prevent deadlocks, AtomicInteger for lock-free CAS counters, ConcurrentHashMap for thread-safe maps, and ReentrantLock for explicit locking.
tags: [executor, lock, atomic, concurrenthashmap]
template: concept
interview:
  prompt: "Four threads increment a shared counter and the total is short, a plain HashMap loses entries, two locks deadlock, and the program never exits. In 90 seconds: what do you reach for in each case?"
  junior: "Making counter volatile will fix increment because all threads see latest value. HashMap is fine if we synchronize sometimes. Deadlock happens due to slow threads, and program not exiting is because main thread is waiting."
  senior: "counter++ is read-modify-write, so threads overwrite each other; volatile gives visibility only, so I use AtomicInteger.incrementAndGet with compare-and-swap retry, and 4 threads times 250,000 must reach exactly 1,000,000. Concurrent writes go in ConcurrentHashMap via atomic putIfAbsent or compute, not check-then-act. Deadlock needs circular waiting, so all threads lock in one global order, A before B. Tasks run on a bounded ExecutorService, and shutdown plus awaitTermination stops non-daemon workers keeping the JVM alive. Trade-off: finer locking raises throughput but adds ordering rules."
---

## Why it matters

Making a new thread for every work is costly. And handling shared data is also difficult. In Java, there are ready tools for this: thread pool, atomic counter, thread-safe map. Choose the right tool, mistakes will be less.

### First, these 3 things

- A thread is one work running inside a program. `start()` makes a new thread, `join()` waits.
- `count++` is three steps: read, add, write. In two threads, a change can be lost.
- In a `Map`, a value is found from a key, like a number from a name.

## Definition

Concurrency means many works moving ahead together, and saving shared data from getting spoiled. In this chapter there are four tools: `ExecutorService`, `AtomicInteger`, `ConcurrentHashMap`, and lock order.

## How it works

| Tool | Work |
| --- | --- |
| `ExecutorService` | Thread pool. Give work; the pool's threads run it |
| `Future` | A result found later. `get()` waits and gives the result |
| `AtomicInteger` | A counter that increases correctly without a lock |
| `ConcurrentHashMap` | A map in which many threads work safely together |
| `ReentrantLock` | A lock put by hand, `lock()` and `unlock()` |

`Executors.newFixedThreadPool(2)` makes a pool of two threads. `submit` gives work. If works are more, they wait in line; a new thread is not made.

Closing the pool is necessary. `shutdown()` says: no new work, finish the old. `awaitTermination` waits for everything to finish. If you do not close, the program will not finish at all, because the pool's threads stay alive.

`AtomicInteger.incrementAndGet()` increases in one step itself. Inside, compare-and-swap runs: if the old value is the same, write the new; if not, try again. That is why the counter never becomes wrong.

In `ConcurrentHashMap`, `putIfAbsent` and `compute` happen in one step. First check, then put — this two-step way can become wrong in two threads.

Deadlock means: two threads wait for each other; no one moves ahead. This happens when one thread takes lock A first, the other takes lock B first. The cure: all threads always take locks in one same order, first A then B.

:::check
Q: After `Future<Integer> f = pool.submit(() -> 21 * 2);`, how will the result be found?
- [ ] `System.out.println(f);`
- [x] `System.out.println(f.get());`
- [ ] `f` itself is a number
Why: `submit` does not give a result; it gives a `Future`. `get()` waits for the work to finish and gives the real number.
:::

## Example

Now look at the full program. Four works were given on a pool of two threads. Every work increases the counter.

```java ConcurrencyDemo.java run
import java.util.concurrent.AtomicInteger;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

public class ConcurrencyDemo {
    public static void main(String[] args) throws Exception {
        // chhota program, output neeche hai
        ExecutorService pool = Executors.newFixedThreadPool(2);
        AtomicInteger done = new AtomicInteger(0);
        for (int i = 0; i < 4; i++) {
            pool.submit(() -> done.incrementAndGet());
        }
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println(done.get());
        System.out.println(pool.isTerminated());
    }
}
```

```output
4
true
```

What each line means:

- The four `import` lines bring the pool and counter classes.
- `ExecutorService pool = Executors.newFixedThreadPool(2);` — a pool of two threads was made.
- `AtomicInteger done = new AtomicInteger(0);` — the counter started from 0.
- `for (int i = 0; i < 4; i++)` — four works will be given.
- `pool.submit(() -> done.incrementAndGet());` — every work increases the counter by one. Which work will run first is not sure. But the total increase will be four itself.
- `pool.shutdown();` — new work closed. The given four works will finish.
- `pool.awaitTermination(5, TimeUnit.SECONDS);` — waiting for all work to finish, at most 5 seconds.
- `System.out.println(done.get());` — four works, every one increased by one, so `4` printed. Every time this itself will happen.
- `System.out.println(pool.isTerminated());` — the pool is fully closed, so `true` printed.

:::check
Q: If `shutdown()` is not called on the pool, what will happen?
- [ ] Nothing
- [x] The program will not finish
- [ ] Work will run fast
Why: The pool's threads stay alive. They do not let the program close. `shutdown()` is necessary.
:::

## Common mistakes

- Not closing the pool. The program will stay stuck.
- Printing a `Future` directly. The result is found from `get()`.
- Using a normal `int` and `volatile` on a shared counter. Use `AtomicInteger`.
- Taking locks in different orders. Deadlock will happen. Keep one same order.

## Summary

- `ExecutorService` is a thread pool. Give work; the pool runs it.
- `Future.get()` waits and gives the result.
- `AtomicInteger` is a correct counter without a lock.
- `ConcurrentHashMap` is a safe map for many threads.
- Close the pool; take locks in one order.

## Practice

1. Try it yourself: make a pool of one thread. Give `() -> 21 * 2` with `submit`. Do `get()` from the `Future` and print the result. Close the pool.

:::answer
```java MyPool.java run
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class MyPool {
    public static void main(String[] args) throws Exception {
        // khud try wala program
        ExecutorService pool = Executors.newSingleThreadExecutor();
        Future<Integer> future = pool.submit(() -> 21 * 2);
        System.out.println(future.get());
        pool.shutdown();
    }
}
```

```output
42
```

The work ran on the pool's thread. `get()` waited and gave the result `42`.
:::

:::fix
Task: Unwrap the computed value from `Future<Integer>` instead of printing the `Future` handle itself so `42` prints.
Hint: `System.out.println(future)` prints the `FutureTask` description; call `future.get()` inside `println` to retrieve the result.
Why: `pool.submit(Callable)` returns a `Future` handle rather than the finished number; `future.get()` blocks until the task completes and returns `42`.
Expected: 42
Code:
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class FixFutureResult {
  public static void main(String[] args) throws Exception {
    ExecutorService pool = Executors.newSingleThreadExecutor();
    Future<Integer> future = pool.submit(() -> 21 * 2);
    pool.shutdown();
    System.out.println(future);
  }
}
:::

## Interview Q&A

:::qa
Why do we use a thread pool; why not a new thread on every work?
---
Making a thread is costly. A pool uses a made thread again. If works are more, they wait in line; load does not fall on the system.
:::

:::qa
How is `AtomicInteger` different from a normal `int`?
---
`incrementAndGet()` increases in one step, with compare-and-swap. Normal `count++` is three steps; in two threads, a change can be lost.
:::

:::qa
How do we stop deadlock?
---
All threads should take locks in one same order, like first A then B. If the order is one, a round wait is not made at all.
:::

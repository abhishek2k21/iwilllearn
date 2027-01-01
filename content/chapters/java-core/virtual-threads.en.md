---
title: "Virtual threads"
slug: virtual-threads
section: java-core
description: "Virtual threads are lightweight JVM-managed threads (Java 21+) that yield their carrier thread on most blocking I/O (such as socket I/O and Thread.sleep)."
tags: ["virtual-thread", "join", "atomic"]
code: java
template: concept
interview:
  prompt: "You migrated a blocking Spring service to Java 21 virtual threads, but throughput collapsed under load. In 90 seconds: why does pinning happen and when do virtual threads NOT help?"
  junior: "Virtual threads are lightweight so you can spawn millions of them, and they make both CPU and database tasks much faster."
  senior: "Virtual threads unmount on blocking I/O so ~8 carrier threads can serve 100K+ concurrent waits, but in Java 21 entering a synchronized block or native call pins the virtual thread to its carrier platform thread—starving throughput. Replace synchronized around I/O with ReentrantLock, use a bounded semaphore/pool for downstream limits, and keep CPU-bound loops on platform thread pools."
---

## Why it matters

On a server, thousands of requests come together. Every request waits most of the time for the answer of the database or another service. The old platform thread holds an OS thread even in waiting, so thousands of threads become heavy. A virtual thread leaves the place at waiting time, so very many can be made.

### First, these 3 things

- A thread is a separate running part of the program.
- `join()` means wait for the other thread to finish.
- A lambda `() -> ...` is a small work that runs later.

## Definition

A virtual thread is from Java 21. It is a light thread handled by the JVM. A platform thread is tied to an OS thread: one platform thread means one OS thread. A virtual thread runs on an OS thread, but at waiting time it leaves it. The OS thread on which it runs is called the carrier thread.

## How it works

`Thread.startVirtualThread(...)` makes and runs a virtual thread. When it stops on `Thread.sleep` or socket I/O, it leaves the carrier. This is called unmount. The carrier can now run another virtual thread. That is why a few carrier threads handle thousands of waits. I/O means taking or sending data from outside.

There is one problem: pinning. In Java 21, if a virtual thread stops inside a `synchronized` block, or stops in native code, it cannot leave the carrier. Native code means code outside Java. The carrier gets tied and work becomes slow. Its cure is: around I/O, use `ReentrantLock` in place of `synchronized`.

A virtual thread does not make CPU work fast. CPU means the processor, which does calculation. Calculation work will happen on the carrier only; there a platform thread pool is the right thing. And do not keep virtual threads in a pool: make a new one for every work; it is cheap. Yes, if a limit has to be put on an outside part like the database, use a semaphore, so too many requests do not go together.

Take care of shared data. If two threads increase the same `int`, the count can become wrong. `AtomicInteger`'s `incrementAndGet()` increases in one step, so the count stays right.

The difference at a glance:

| Point | Platform thread | Virtual thread |
|---|---|---|
| Tie | One platform thread means one OS thread | Handled by the JVM; runs on a carrier OS thread |
| While waiting | Keeps holding the OS thread | Leaves the carrier; the carrier can run other work |
| How many can be made | Thousands become heavy; keep them in a pool | Very many can be made; make a new one for every work |
| CPU calculation work | The pool way is the right one | Does not become fast; the calculation will happen on the carrier only |

:::check
Q: In which work does a virtual thread give the most benefit?
- [ ] In CPU calculation work
- [x] In waiting work, like database or network I/O
- [ ] In changing a file name
Why: At waiting time the virtual thread leaves the carrier, so very many waits can be handled together.
:::

## Example

Now look at the full program. Two virtual threads increase the same counter, then after waiting with `join()`, the result is printed.

```java VirtualDemo.java run
import java.util.concurrent.atomic.AtomicInteger;

public class VirtualDemo {
    public static void main(String[] args) throws InterruptedException {
        // chhota program, output neeche hai
        AtomicInteger counter = new AtomicInteger(0);
        Thread t1 = Thread.startVirtualThread(() -> counter.incrementAndGet());
        Thread t2 = Thread.startVirtualThread(() -> counter.incrementAndGet());
        t1.join();
        t2.join();
        System.out.println(counter.get());
        System.out.println(t1.isVirtual());
    }
}
```

```output
2
true
```

What each line means:

- `import java.util.concurrent.atomic.AtomicInteger;` — the safe counter class was brought in.
- `public static void main(String[] args) throws InterruptedException {` — `join()` can stop in waiting, so this is written.
- `AtomicInteger counter = new AtomicInteger(0);` — the counter started from `0`.
- `Thread t1 = Thread.startVirtualThread(() -> counter.incrementAndGet());` — the first virtual thread was made and ran. Its work is to increase the counter by one.
- `Thread t2 = Thread.startVirtualThread(() -> counter.incrementAndGet());` — the second virtual thread will also do the same work.
- `t1.join();` — waited for the first thread to finish.
- `t2.join();` — waited for the second thread also. Now both works are done.
- `System.out.println(counter.get());` — both increased by one each, so `2` was printed.
- `System.out.println(t1.isVirtual());` — `t1` is a virtual thread, so `true` was printed.

:::check
Q: In Java 21, what happens on keeping a long network call inside `synchronized`?
- [ ] Work becomes fast
- [x] Pinning happens: the virtual thread cannot leave the carrier
- [ ] A compile error comes
Why: On stopping inside `synchronized`, the virtual thread gets tied to the carrier; around I/O use `ReentrantLock`.
:::

## Common mistakes

- Making virtual threads for CPU calculation. It will not become fast; the carriers are the same in number.
- Keeping virtual threads in a pool and reusing them. Make a new one for every work.
- Forgetting `join()`. The main thread will print first; the counter will not have increased yet.
- Increasing the same ordinary `int` from two threads. The count can become wrong; use `AtomicInteger`.
- Sending thousands of requests to the database without a limit. Put a limit with a semaphore.

## Summary

- A virtual thread is the JVM's light thread, from Java 21.
- In waiting it leaves the carrier, so thousands of waits can be handled.
- Stopping inside `synchronized` is pinning. Near I/O, use `ReentrantLock`.
- CPU work does not become fast. Do not pool virtual threads; make a new one for every work.
- For a shared counter, `AtomicInteger` and `join()` before the result are necessary.

## Practice

1. Try it yourself: make one virtual thread that increases an `AtomicInteger` counter by one. After `join()`, print the counter.

:::answer
```java VirtualOne.java run
import java.util.concurrent.atomic.AtomicInteger;

public class VirtualOne {
    public static void main(String[] args) throws InterruptedException {
        // khud try wala program
        AtomicInteger counter = new AtomicInteger(0);
        Thread t = Thread.startVirtualThread(() -> counter.incrementAndGet());
        t.join();
        System.out.println(counter.get());
    }
}
```

```output
1
```

`join()` waited, so at print time the counter had increased and `1` was printed.
:::

:::fix
Task: Fix the race so the counter is printed after the virtual thread finishes and `1` comes.
Hint: Write `t.join();` before the print.
Why: Without `join()`, the main thread prints first; the counter is still `0`.
Expected: 1
Code:
import java.util.concurrent.atomic.AtomicInteger;

public class FixVirtual {
  public static void main(String[] args) throws InterruptedException {
    AtomicInteger counter = new AtomicInteger(0);
    Thread t = Thread.startVirtualThread(() -> {
      try { Thread.sleep(50); } catch (InterruptedException e) { }
      counter.incrementAndGet();
    });
    System.out.println(counter.get());
  }
}
:::

## Interview Q&A

:::qa
What is a virtual thread?
---
It is the JVM's light thread. At waiting time it leaves the carrier OS thread, so very many can be made.
:::

:::qa
What is pinning?
---
In Java 21, on stopping inside `synchronized` or native code, the virtual thread cannot leave the carrier. Around I/O, `ReentrantLock` is used.
:::

:::qa
When does a virtual thread not give benefit?
---
In CPU calculation work. There the carrier only does the work, so a platform thread pool stays right.
:::

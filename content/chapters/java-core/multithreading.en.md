---
title: Multithreading
slug: multithreading
section: java-core
description: start runs work on a new thread while run stays on the caller; synchronized protects compound updates and volatile guarantees visibility.
tags: [thread, runnable, synchronized, volatile]
template: concept
interview:
  prompt: "Two threads increment a shared counter 10,000 times using volatile int count, yet the final sum is ~14,200. In 90 seconds: why did volatile fail and how do you fix it?"
  junior: "volatile makes the variable thread-safe by reading from main memory, so maybe the threads still had timing issues and we should use synchronized."
  senior: "volatile guarantees visibility and happens-before ordering, NOT atomicity—count++ is a 3-step read-modify-write race. Use AtomicInteger (lock-free CAS) for single-variable counters, LongAdder under high contention (striped cells), or synchronized/ReentrantLock when updating multiple invariants together."
---

## Why it matters

In one program, many works can run together. Like on one side a file downloads, on the other side the screen runs. Every work is called a thread. Work becomes fast, but shared data can get spoiled. That is why rules are needed.

### First, these 3 things

- The `main` method is the first work of the program. It also runs on one thread.
- A lambda is a short method, like `() -> System.out.println("hi")`.
- A `static` variable is only one for the whole class. All methods see it.

## Definition

A thread is one work running inside a program. In one program, many threads can run together. Memory is shared by all. That means a change by one thread can be seen by another thread.

## How it works

The way to make a thread: give the work in a lambda, make a `Thread`, call `start()`.

- `start()` starts a new thread. The work runs on that new thread.
- On calling `run()` directly, a new thread is not made. The work runs on the same thread that called it. This is a common mistake.
- `join()` waits. `worker.join()` means: worker finishes, then move ahead.

The biggest trouble is shared data. `count++` looks like one work, but inside there are three steps: read the value, add one, write back. If two threads do it together, one's change can be lost. This is called a race condition.

`synchronized` is its cure. Inside `synchronized (LOCK) { ... }`, at one time only one thread goes. The other waits.

`volatile` is another thing. It only makes visibility sure: one thread wrote, the other will read the new one itself. But it does not make the three steps of `count++` one. That is why `volatile` alone does not keep a counter right.

The difference of both in one table:

| Point | `synchronized` | `volatile` |
| --- | --- | --- |
| Work | Only one thread inside at one time | New value's visibility sure for all |
| Is `count++` safe? | Yes, the three steps happen without stopping | No, a change can be lost |
| When to use | Shared data has to be changed | Only one value has to be read and written, like a `ready` flag |

:::check
Q: In `Thread t = new Thread(() -> System.out.println("hi")); t.run();`, on which thread will `hi` print?
- [ ] On a new thread
- [x] On the same thread that called `run()`
- [ ] It will not print at all
Why: A new thread is made only from `start()`. Calling `run()` directly is like calling a normal method.
:::

## Example

Now look at the full program. Two threads increase one same counter. With `synchronized` and `join`, the answer is sure every time.

```java ThreadDemo.java run
public class ThreadDemo {
    static int count = 0;
    static final Object LOCK = new Object();

    public static void main(String[] args) throws Exception {
        // chhota program, output neeche hai
        Runnable task = () -> {
            for (int i = 0; i < 1000; i++) {
                synchronized (LOCK) {
                    count++;
                }
            }
        };
        Thread t1 = new Thread(task);
        Thread t2 = new Thread(task);
        t1.start();
        t2.start();
        t1.join();
        t2.join();
        System.out.println(count);
        System.out.println("done");
    }
}
```

```output
2000
done
```

What each line means:

- `static int count = 0;` — the shared counter. Both threads will increase this itself.
- `static final Object LOCK = new Object();` — the lock. `synchronized` will be put on this itself.
- `Runnable task = () -> { ... };` — the work is kept in a lambda. `Runnable` means: work that can be run.
- `for (int i = 0; i < 1000; i++)` — the work will run 1000 times.
- `synchronized (LOCK) { count++; }` — at one time, only one thread will increase the counter. No change will be lost.
- `Thread t1 = new Thread(task);` and `Thread t2 = new Thread(task);` — two threads were made; the work of both is one.
- `t1.start(); t2.start();` — both threads started. Who will run first, this is not sure. That is why there is no thread name in the output.
- `t1.join(); t2.join();` — the main thread waits. Both finish, then ahead.
- `System.out.println(count);` — 1000 + 1000 = 2000. Every time `2000` will print.
- `System.out.println("done");` — it prints after both threads, so it is always at the end.

:::check
Q: If `synchronized` is removed from the above program, what will `count` be?
- [ ] Always 2000
- [x] It can be less than 2000
- [ ] Always 1000
Why: Without a lock, two threads will do `count++` together. Some changes will be lost, so the answer can come less than 2000.
:::

## Common mistakes

- Calling `run()` in place of `start()`. A new thread is not made.
- Not calling `join()` and printing the result at once. The work is still running; the old value prints.
- Thinking `volatile` is the cure for a counter. It only makes visibility sure; it does not make `count++` one step.

## Summary

- A thread is one work running inside a program.
- `start()` makes a new thread, `run()` does not.
- `join()` waits for a thread to finish.
- `count++` is three steps. In two threads, a change can be lost.
- `synchronized` lets one thread go inside at one time.

## Practice

1. Try it yourself: make one thread that makes a `static volatile int` named `ready` into 1. After `start()`, call `join()`, then print `ready`.

:::answer
```java MyThread.java run
public class MyThread {
    static volatile int ready = 0;

    public static void main(String[] args) throws Exception {
        // khud try wala program
        Thread worker = new Thread(() -> ready = 1);
        worker.start();
        worker.join();
        System.out.println(ready);
    }
}
```

```output
1
```

`join()` waited for the worker to finish. So the new value of `ready`, `1`, printed, every time.
:::

:::fix
Task: Make the `main` thread wait for `worker` to finish before printing so `ready` prints `1`.
Hint: Add `worker.join();` between `worker.start();` and `System.out.println(ready);`.
Why: Without `join()`, `main` races ahead and prints `0` while `worker` is still sleeping, whereas `worker.join()` blocks until `worker` finishes setting `ready` to `1`.
Expected: 1
Code:
public class FixMissingJoin {
  static volatile int ready = 0;

  public static void main(String[] args) throws Exception {
    Thread worker = new Thread(() -> {
      try { Thread.sleep(60); } catch (InterruptedException ignored) {}
      ready = 1;
    });
    worker.start();
    System.out.println(ready);
  }
}
:::

## Interview Q&A

:::qa
What is the difference between `start()` and `run()`?
---
`start()` starts a new thread and the work runs on it. On calling `run()` directly, the work runs on the same thread that called it.
:::

:::qa
Why does `volatile` not keep a counter right?
---
`count++` is three steps: read, add, write. `volatile` only makes the new value's visibility sure. The three steps do not become one, so a change can be lost. `synchronized` or `AtomicInteger` is needed.
:::

:::qa
What does `join()` do?
---
The calling thread waits. The other thread finishes, then it moves ahead. From this, the result is found for sure.
:::

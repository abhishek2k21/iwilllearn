---
title: "Virtual threads and CompletableFuture"
slug: virtual-threads-and-futures
section: java-concurrency
description: "A virtual thread is a cheap worker for blocking work. CompletableFuture connects a result to the next calculation, and join waits before the print."
tags: ["virtual-thread", "completable-future", "carrier"]
code: java
template: concept
interview:
  prompt: "Ten thousand requests block on database calls, a CPU loop got no faster on virtual threads, and a long call inside synchronized stalls everything on Java 21. In 90 seconds: where do virtual threads help, where do they not, and how does CompletableFuture fit?"
  junior: "Virtual threads are lightweight so they speed up every workload including CPU loops. We can create unlimited virtual threads for database calls, and synchronized block works same as before without any problem."
  senior: "A virtual thread mounts on a carrier only while running; on blocking IO it unmounts, so few carriers serve thousands of waiting requests. A CPU loop never blocks, so nothing unmounts and there is no speedup. In Java 21 a long call inside synchronized pins the carrier, so I move it outside or use ReentrantLock. Cheap threads do not make the database infinite: I bound downstream work, say 50 permits for 50 connections. CompletableFuture chains stages: exceptionally supplies a fallback, handle runs either way, whenComplete observes, join throws CompletionException, get ExecutionException."
---

## Why it matters

Think of a help desk where most visitors are simply waiting for a reply from another office. Keeping one staff member tied to each waiting visitor wastes staff, so the desk parks the waiting case and serves someone else meanwhile. Virtual threads can park waiting work similarly, while `CompletableFuture` tracks a result arriving later.

A platform thread wraps an operating-system thread, so dedicating one to every blocked request gets expensive quickly. A virtual thread is still a `java.lang.Thread`, but the JVM mounts it onto a carrier thread only while it is actively running. `CompletableFuture` solves a complementary problem: when a value arrives asynchronously, a function transforms it and `join()` waits for the final result. Interviewers ask about carrier pinning in Java 21 and what happens if you forget `join()`. Where you'll see this in a real job: thousands of requests block waiting on database responses, and virtual threads let a small set of carrier threads handle other work during those waits.

## Definition

Picture a desk where many files wait for replies. A file sits on the desk only while someone is actively working on it; while it waits for a reply, it goes back on the shelf and another file takes the desk.

A **virtual thread** is a lightweight `Thread` that the JVM runs on a platform thread—called a **carrier**—only when it has CPU work to do. When the virtual thread hits blocking I/O, it **unmounts** so the carrier can run another virtual thread, and **mounts** again when the I/O finishes. In Java 21, a virtual thread **pins** to its carrier inside a `synchronized` block, native method, or foreign function, holding that carrier until the block exits without making the program incorrect. For example, on a virtual-thread executor, `isVirtual()` returns `true` and `future.get()` of `40 + 60` returns `100`.

## How it works

### Carrier, unmount, and pinning

Calling `new Thread(...)` creates a platform thread backed by an operating-system thread, which typically reserves around a megabyte of stack memory up front even for shallow calls. A virtual thread starts with a tiny stack that grows on demand, which is why a single JVM can hold huge numbers of blocked virtual threads. On a tight CPU-bound loop, however, virtual threads offer no advantage because there is no blocking wait where the thread can unmount—a platform thread or a small fixed pool fits CPU work better.

`Executors.newVirtualThreadPerTaskExecutor()` starts a fresh virtual thread for every submitted task. In `VirtualScore`, `Thread.currentThread().isVirtual()` prints `true` inside the task (whereas on `main` it would print `false`), and `future.get()` waits for `100` so `100` always prints after `true`. When the `try`-with-resources block closes, the executor shuts down and waits for its tasks to finish.

In Java 21, a virtual thread pins to its carrier while inside a `synchronized` block or method, a native method, or a foreign function, preventing the carrier from unmounting until that block exits. A brief `synchronized` block is fine, but a long blocking I/O call inside `synchronized` hogs the carrier and blocks other virtual threads from using it; moving the blocking call outside `synchronized` or switching to `ReentrantLock` avoids pinning in Java 21. Pinning never changes happens-before rules: `join()`, locks, and `volatile` work the exact same way as before.

### A CompletableFuture is a chain

Calling `CompletableFuture.supplyAsync(...)` without an explicit executor runs on `ForkJoinPool.commonPool()`, whose threads are daemon threads. If `main` returns before those daemon tasks finish, the JVM can exit immediately and drop the output. In `NextScore`, `supplyAsync(() -> 40)` produces `40`, `.thenApply(n -> n + 60)` transforms it to `100`, and `.join()` pauses `main` until `100` is ready. On failure, `join()` throws an unchecked `CompletionException` (whereas `Future.get()` throws a checked `ExecutionException`), so `main` does not need a `throws` clause.

You can pass a virtual-thread executor to `supplyAsync`, though `NextScore` keeps the default pool so the two concepts stay isolated. Virtual threads do not replace `join()`, and `CompletableFuture` does not replace `synchronized`—one gives you cheap threads that yield their carriers while blocking, and the other chains asynchronous stages together.

| | Platform thread | Virtual thread |
| --- | --- | --- |
| What it is | A wrapper around an operating-system thread | A `Thread` that mounts on a carrier |
| Syntax | `new Thread` | `newVirtualThreadPerTaskExecutor` |
| When to use | A long calculation on the CPU | Many blocking calls |
| Speed or memory | A large stack, often reserved up front | A small stack that grows |
| Common pitfall | One thread for every blocked request | A long block inside `synchronized` in Java 21 |

Which one should you pick? Use a virtual thread when you have a large number of blocking calls. Use a platform thread or a small pool for a CPU loop. When the result should feed the next calculation, use a `CompletableFuture`, and `join` before the print.

### When a stage fails: exceptionally, handle, whenComplete

A failed stage skips the normal `thenApply` steps and carries its exception to the end, where `join()` rethrows it wrapped in `CompletionException`. Three methods deal with that. `exceptionally(fn)` runs only on failure and supplies a fallback value, so the chain continues normally after it. `handle(fn)` runs either way and receives both the value and the exception, one of which is `null`, so it can turn failure into a value or success into something else. `whenComplete(fn)` also runs either way but only observes, for logging or cleanup; it passes the original value or exception through unchanged, unless the observer itself throws on a successful stage.

Two pool pitfalls follow. First, `supplyAsync` without an executor uses the common pool, whose parallelism is about one less than the core count and which is shared with parallel streams; a long blocking call there starves unrelated work, so pass your own executor, often a virtual-thread one, for blocking stages. Second, `thenApply` may run on the thread that completed the previous stage, while `thenApplyAsync` always submits to a pool, so never assume which thread a plain `thenApply` runs on. And `exceptionally` that silently returns a default hides outages; log inside it before falling back.

| | exceptionally | handle | whenComplete |
| --- | --- | --- | --- |
| What it is | Fallback on failure only | One function for both outcomes | Observer for both outcomes |
| Syntax | `.exceptionally(ex -> 25)` | `.handle((v, ex) -> ...)` | `.whenComplete((v, ex) -> ...)` |
| When to use | A default value is correct | Success and failure both transform | Logging or cleanup only |
| Speed or memory | Runs only when needed | Runs always | Runs always, result unchanged |
| Common pitfall | Swallowing the error silently | Forgetting one argument is null | Trying to change the result |

Which one should you pick? `exceptionally` for a fallback, `handle` when both paths produce the next value, `whenComplete` only to watch. None of them replaces `join()` at the end.

Structured concurrency, where a scope owns its child tasks and cancels them together, was a **preview** feature in Java 21 under JEP 453: it needed `--enable-preview` and its API could still change, so do not teach or depend on it as a final Java 21 API. The thread-per-request style above, one virtual thread per blocking request with ordinary blocking code, is the final, supported part.

## Example

The task prints `isVirtual` on a virtual thread and returns `100`. `get` makes the second line. Guess both lines.

```java VirtualScore.java run
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
public class VirtualScore {
    public static void main(String[] args) throws Exception {
        // the worker is a virtual thread, and get waits before the second print
        try (ExecutorService exec = Executors.newVirtualThreadPerTaskExecutor()) {
            Future<Integer> future = exec.submit(() -> {
                System.out.println(Thread.currentThread().isVirtual());
                return 40 + 60;
            });
            System.out.println(future.get());
        }
    }
}
```

**Expected output**

```output
true
100
```

`isVirtual` is `true` on the thread the executor started. The task returns `100`. `get` prints after that, so `100` does not arrive before `true`. Close waits for the executor. No id is printed.

`supplyAsync` returns `40`. `thenApply` adds `60`. Guess the line after `join`.

```java NextScore.java run
import java.util.concurrent.CompletableFuture;
public class NextScore {
    public static void main(String[] args) {
        // join waits until 60 has been added, then main prints
        int score = CompletableFuture.supplyAsync(() -> 40)
            .thenApply(n -> n + 60)
            .join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
100
```

The common pool runs the supplier and the function. `join` holds `main`. The print is `100`, not `40`. `40` is the input of the next step, not a line. Remove `join` and the daemon pool does not hold the process once `main` finishes.

The supplier throws, so the fallback runs. Guess the line.

```java FutureFallback.java run
import java.util.concurrent.CompletableFuture;
public class FutureFallback {
    public static void main(String[] args) {
        // the failure becomes 25, then 15 is added
        int score = CompletableFuture.<Integer>supplyAsync(() -> {
                throw new IllegalStateException("down");
            })
            .exceptionally(ex -> 25)
            .thenApply(n -> n + 15)
            .join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
40
```

The `IllegalStateException` skips straight to `exceptionally`, which returns `25`. The chain is healthy again, so `thenApply` adds `15` and `join` returns `40`. Without `exceptionally`, `join` would throw `CompletionException` and nothing would print.

Try it yourself. Remove `join` from `NextScore` and leave the print off the chain. What happens to the line?

:::answer
`main` does not wait for the stage to finish. Common-pool threads are daemons, so the process can exit before the print. `join` is the wait that makes `100` certain before the print. The sample keeps it.
:::

## Common mistakes

- Using virtual threads to speed up a CPU loop. They help when the work blocks.
- Leaving a long blocking call inside `synchronized` in Java 21. The carrier stays pinned.
- Reading pinning as a wrong answer. The program can still be correct. The limit is scalability.
- Removing `join` or `get`. The caller races the stage, and a daemon pool can exit first.

- Blocking for a long time inside `supplyAsync` with no executor. That parks a common-pool thread shared with everything else.

- Treating structured concurrency as final in Java 21. It was preview under JEP 453 and needed `--enable-preview`.

## Summary

- **Carrier.** A virtual thread mounts on a platform thread and can unmount when it blocks.
- **Pinning.** In Java 21, `synchronized` and native code stick the carrier in place. Do not leave a long call there.
- **VirtualScore.** It prints `true` and then `100`. `get` waits before the second line.
- **Chain.** `supplyAsync`, `thenApply`, and `join` produce `100`. `join` is the wait.
- **Daemon pool.** Without `join`, `main` can finish and the line can disappear.

The next course is NoSQL, Redis and Kafka. There the data leaves this JVM's heap and lives in a store and a log.

## Practice

1. A chain runs `supplyAsync(() -> 18).thenApply(n -> n * 2).exceptionally(ex -> 5).join()`. What prints, and does `exceptionally` run?

:::answer
`36` prints, because 18 times 2 is 36 and nothing failed. `exceptionally` does not run at all; it only runs when an earlier stage completes with an exception.
:::

2. A virtual thread holds a `synchronized` block while calling a database that takes 2 seconds, on Java 21. The answer is correct, so what exactly is lost, and name two fixes.

:::answer
Scalability is lost: the virtual thread pins its carrier for those 2 seconds, so that carrier cannot run other virtual threads meanwhile. Move the database call outside the `synchronized` block, or guard the block with a `ReentrantLock`, which does not pin in Java 21.
:::

## Interview Q&A

:::qa
How is a virtual thread different from a platform thread?
---
A platform thread wraps one operating-system thread, and its stack is often large from the start. A virtual thread is still a `Thread`, but the JVM mounts it on a carrier. On blocking IO it can unmount, so the carrier can run another virtual thread. On a CPU loop there is nothing to unmount from.
:::

:::qa
What is pinning in Java 21?
---
A virtual thread sticks to its carrier inside `synchronized`, inside a native method, or inside a foreign function. The carrier cannot unmount until that code ends. The program is not wrong. A long blocking call can limit scalability. Keep that call outside the block, or use a `ReentrantLock` in Java 21.
:::

:::qa
How is join different from get on a CompletableFuture?
---
Both wait for the stage. `join` throws the unchecked `CompletionException` on failure. `get` throws the checked `ExecutionException`. `NextScore` calls `join`, then prints `100`. Remove `join` and the process can exit before the print, because the common pool is made of daemon threads.
:::

:::qa
Why does a virtual thread not replace a lock or a join?
---
It is a cheap worker, not a new memory-order rule. The happens-before of `start` and `join` is the same. `synchronized` and `volatile` are the same. A `CompletableFuture` connects a result to the next calculation. The two tools do not cancel each other. Put the print after the wait that builds the value.
:::

:::qa
What is the difference between exceptionally, handle, and whenComplete?
---
`exceptionally` runs only on failure and supplies a fallback value. `handle` runs either way with the value and the exception, one of them null, and produces the next value. `whenComplete` only observes for logging or cleanup and passes the original result through. In `FutureFallback` the fallback `25` lets the chain finish at `40`.
:::

Say it in the interview: "Virtual threads make blocking thread-per-request code cheap again, but they do not speed up CPU work, and in Java 21 a long block inside `synchronized` pins the carrier. `CompletableFuture` chains stages, `exceptionally` supplies a fallback, and `join` waits, throwing `CompletionException` where `get` throws checked `ExecutionException`."

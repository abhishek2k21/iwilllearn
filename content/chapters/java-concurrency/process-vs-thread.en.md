---
title: "Process and thread"
slug: process-vs-thread
section: java-concurrency
description: "A process has its own memory. Threads in that JVM share the heap and each keep a stack."
tags: ["process", "thread", "heap", "stack"]
code: java
template: concept
interview:
  prompt: "A static counter is shared by request threads but a second JVM shows a different value, a local variable is invisible to a worker, and someone wants 10000 raw threads. In 90 seconds: explain the memory boundaries and the limit."
  junior: "Each thread is like small process with its own memory, so static field is separate per thread. Starting many threads is cheap because they share everything, and local variable can be read by worker thread if it is final."
  senior: "A process has its own address space, so each JVM has its own static field; threads share the heap, where statics and objects live, but each has its own stack, so locals are private. A lambda captures a copy of an effectively final local, though a captured reference points at the same heap object both threads can mutate. Join makes worker writes visible to the caller; reading before join can see the old value. Threads trade isolation for cheap sharing and race risk, and 10000 raw threads each reserve stack memory, so I bound them with a pool."
---

## Why it matters

Think of two separate shops, each with its own stock register that the other shop cannot directly read or change. Now think of two counters inside one shop: both cashiers share that register, but each keeps a private notepad. A process is like the separate shop, and a thread is like one counter.

Two separate programs cannot read each other's variables, but two threads inside one program can. If you mix up these two boundaries, you will look for a shared counter in the wrong place and get a stale or missing value. Interviewers ask where a static field lives versus where a local variable lives, and what `join()` guarantees about visibility. Where you'll see this in a real job: every request thread on a server reads the same configuration object on the heap, while each method's local variables stay private to that call.

## Definition

Think of a process as a separate house: it has its own rooms, and the house next door cannot walk in. Threads are people living in the same house: they share the kitchen, but each person keeps a private desk. In Java words, a **process** is a running program with its own **address space** that the operating system keeps separate from other processes. A **thread** is one execution path inside that process. All threads of one JVM share the **heap**, where objects and static fields live, and each thread keeps its own **stack**, where its method calls and local variables live. Tiny example: a static `score` is one slot both threads see, while a local `mine` in two threads is two different slots.

## How it works

### A process keeps separate memory

When you run `java SharedScore`, the operating system creates one process with the JVM inside it. Its address space is separate, so an address in this process does not point into another process's memory. A crash or a corrupted object stays inside that process unless you share data on purpose through a file, a pipe, a socket, or shared memory. `Thread.start()` does not cross this wall. It asks for another execution path inside the same process. A separate program with its own memory comes from `ProcessBuilder`, which this chapter does not run because the lesson is sharing inside one JVM.

A static field is never shared across processes. A second JVM process loads its own copy of the class, so its `score` starts at `0` and never sees the `40` written by the first JVM. If two processes must agree on a number, they need an outside channel, not a field.

### One heap, a stack per thread

The heap is shared. When the class loads, `score` is created once with the class, and both threads read and write that same slot. Assigning `score = 40` updates the `int` in place. It does not make a copy per thread.

The stack is private because each thread tracks its own method calls. Each call pushes a frame holding that call's local variables, and the frame disappears when the method returns. The worker's `mine` sits on the worker's stack and `main`'s `mine` sits on the main thread's stack. They share a name, not a slot, so writing `2` to one never changes the other. Deep recursion grows only that thread's stack, so a `StackOverflowError` on one thread does not fill another thread's stack. Each thread also has its own program counter, so two threads can pause on different lines of the same method.

An object lives on the heap even when the reference to it is local. In `Object box = new Object()`, `box` is a reference on the stack and the object sits on the heap. Another thread sees that object only if you hand the reference over, for example through a static field. A purely local reference never crosses to another stack by itself.

A lambda captures a copy of an effectively final local's value. It does not share your stack slot, which is why the compiler rejects capturing a local that you reassign later. If the captured value is a reference, the copy still points to the same heap object, so both threads can change that object's fields. A shared counter therefore needs a field, not a local.

### Happens-before: the visibility edges

Sharing a heap does not by itself promise that one thread sees another thread's latest write. The Java Memory Model promises visibility only across **happens-before** edges. The edges you need in this course are exact:

- Program order: an earlier action in one thread happens-before a later action in that same thread.
- Thread start: everything the caller did before `start()` happens-before the new thread's first action.
- Thread join: everything in the worker happens-before `join()` returns successfully in the caller.
- Monitor: an unlock of a monitor happens-before every later lock of that same monitor. You will use this in the race chapter.
- Volatile: a write to a `volatile` field happens-before a later read of that same field. You will learn `volatile` in the Atomics chapter.

So in `SharedScore`, the first thread writes `40`, `main` joins it, and only then starts the second thread, which reads `40` and writes `100`. The joins make the order and the visibility certain, so the print is `100` on every run. Reading `score` before the join could still show the old value, because no edge yet connects the write to that read. Note that `main` is a thread too, with its own stack and the same shared heap. Starting a worker adds one more stack. It does not add a heap.

### What a thread costs

A process pays for a whole address space. A thread pays mainly for its stack. The default stack size depends on the JVM and platform, commonly around 512 KB to 1 MB, and `-Xss` can change it. The arithmetic matters at scale: 2,000 platform threads at 1 MB each reserve about 2,000 MB, roughly 2 GB, of stack space, even before any heap objects. That is reservation, not all of it committed at once, but it is why "one thread per request, without limit" runs out of memory. A thread pool, which you will learn later in this section, caps that count.

| | Process | Thread |
| --- | --- | --- |
| What it is | A running program with its own address space | An execution path inside that process |
| Syntax | `ProcessBuilder` | `new Thread(...).start()` |
| When to use | You need separate memory and a separate crash | The work should share this JVM's objects |
| Speed or memory | A new address space, heavier to start | A new stack, the same heap |
| Common pitfall | Looking for a static field in a second JVM | Expecting a local to appear on another thread |

Which one should you pick? Use a thread when the work should share this JVM's objects. Start a process when the work needs its own memory or must survive the other program's crash.

### Production trade-offs

Threads are cheap to share through, and that is also their risk: one thread can corrupt a shared object for every other thread, and one JVM crash ends all of them. Processes isolate faults and memory, but every shared value then needs serialization and an outside channel, which is slower and more code. Most Java services run many threads in one process and use separate processes only for isolation, for example a worker that runs untrusted code.

### Failure modes and mitigations

| Failure | What happens | Mitigation |
| --- | --- | --- |
| Reading a shared field before `join()` | The read may see the old value; no happens-before edge exists yet | Print or read only after `join()`, or guard the field with a lock |
| Expecting a static field to cross JVMs | Each process has its own copy, so the value never arrives | Share through a file, socket, or database instead |
| Starting threads without a limit | Stacks add up, about 1 MB each by default, and memory runs out | Cap the count with a pool; size stacks with `-Xss` only when needed |
| One thread corrupts shared state | Every thread in the process sees the damage | Keep shared mutable state small and guarded, as the next chapters show |

## Example

The first program shows one static `score` to both threads. The first thread writes `40`. The second adds `60`. Guess the line after the joins.

```java SharedScore.java run
public class SharedScore {
    static int score = 0;
    public static void main(String[] args) throws Exception {
        // one static field is visible to both threads after each join
        Thread first = new Thread(() -> score = 40);
        first.start();
        first.join();
        Thread second = new Thread(() -> score = score + 60);
        second.start();
        second.join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
100
```

`score` is one slot on the heap. The first thread writes `40`. The first `join()` makes that write visible before the second `start()`. The second thread writes `40 + 60 = 100`. The second `join()` is before the print, so the line is `100` on every run.

The second program keeps one shared `1`. The worker adds its local `2`. `main` adds its local `3`. Guess both lines.

```java TwoStacks.java run
public class TwoStacks {
    static int shared = 1;
    static int workerLine = 0;
    public static void main(String[] args) throws Exception {
        // the worker local is a different slot from the local in main
        Thread worker = new Thread(() -> {
            int mine = 2;
            workerLine = shared + mine;
        });
        worker.start();
        worker.join();
        int mine = 3;
        System.out.println(workerLine);
        System.out.println(shared + mine);
    }
}
```

**Expected output**

```output
3
4
```

`shared` is `1` for both threads. The worker's `mine` is `2` on its stack, so `workerLine` becomes `1 + 2 = 3`. The `mine` in `main` is a second slot with value `3`, so the second line is `1 + 3 = 4`. Both prints come after `join()`, so `workerLine` is already written and visible.

### Dry run

Trace `TwoStacks` line by line. Class loading sets `shared` to `1` and `workerLine` to `0` on the heap. `start()` creates the worker stack; everything written before `start()` is visible to the worker, so it reads `shared` as `1`. Its frame holds `mine = 2`, it writes `workerLine = 3`, and its stack is discarded when it ends. `join()` returns only after that, and the join edge makes `workerLine = 3` visible to `main`. Then `main` creates its own `mine = 3` on its own stack and prints `3` and `4`, in that order, every run.

Try it yourself. Remove the first `join()` in `SharedScore`, and let the second thread compute `score + 60` before the first write is visible. Is `100` certain on every run?

:::answer
No. Without the first `join()`, the second thread can read the old `0` and write `60`, and the first thread's `40` can land after it. `start()` only promises that writes from before `start()` are visible to the new thread. The join is the edge that orders the first write before the second read. Both joins stay in the program so the print is `100`.
:::

## Common mistakes

- Treating `new Thread(...)` as a new process. It is a second stack in the same JVM, sharing the heap.
- Expecting a local variable to be visible to another thread. It lives in the caller's stack frame.
- Printing a shared field before `join()`. The write may not have happened, or may not be visible yet.
- Treating a lambda capture as a shared stack slot. It copies the value of an effectively final local.
- Looking for one static field across two JVM processes. Each process loads its own copy of the class.
- Starting threads without a limit and forgetting each stack reserves memory.

## Summary

- **Address space.** A process keeps its memory apart from other processes, and `Thread.start()` does not ask for a new process.
- **Shared heap.** A static field is created once, so every thread in the JVM reads the same `SharedScore.score` slot.
- **Private stack.** Each thread's locals live in their own frames, even when two locals share the name `mine`.
- **Happens-before.** Writes before `start()` are visible to the new thread, and a successful `join()` makes the worker's writes visible after it.
- **Cost.** A thread mainly costs its stack, commonly 512 KB to 1 MB, so thread count needs a cap at scale.

The next chapter is Thread and Runnable. There `start`, `run`, and `join` are three different calls, and the thread states get their exact names.

## Practice

1. A program has `static int visits = 7`. A worker thread does `visits += 5`, `main` joins it, then `main` does `visits += 3` and prints. What prints, and which edge makes it certain?

:::answer
It prints `15`, because `7 + 5 + 3 = 15`. The worker's write happens-before `join()` returns, so `main` reads `12`, not the old `7`, before adding `3`. Without the join, `main` could read `7` and the final value could be `10` or `12` depending on who writes last.
:::

2. The same program is launched twice at the same time, as two JVM processes. One process sets its `visits` to `50`. What does the other process print for `visits`, and why?

:::answer
It prints its own value, starting from `7` in this example, never `50`. Each process has its own address space and its own copy of the class, so the static field is a different slot in each JVM. Sharing the number would need a file, a socket, or a database.
:::

## Interview Q&A

:::qa
What does Thread.start() create, a process or a thread?
---
It creates a thread inside the JVM process that is already running, with its own stack and the shared heap. No new address space is created. A new process comes from `ProcessBuilder`, not from `Thread.start()`.
:::

:::qa
Where does a static field live, and where does a local variable live?
---
A static field lives with the class on the heap, so every thread in the process sees the same slot. A local lives in the stack frame of the thread running the method, so two locals with the same name are two variables. Another thread sees a local's value only after it is stored somewhere shared.
:::

:::qa
What does a successful join() guarantee about memory?
---
Everything the worker did happens-before `join()` returns in the caller. So after `join()`, `main` is guaranteed to see the worker's writes. The same read before `join()` can still see the old value, so dependent prints go after the join.
:::

:::qa
How does a lambda capture a local variable?
---
It captures a copy of the value of an effectively final local, not the stack slot itself. The worker therefore cannot write back into the caller's frame. If the copy is a reference, both threads still point at the same heap object and can change its fields.
:::

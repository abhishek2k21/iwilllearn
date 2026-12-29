---
title: "Thread and Runnable"
slug: thread-and-runnable
section: java-concurrency
description: "Runnable is the task. start schedules it. run stays on the caller. join waits for the worker."
tags: ["thread", "runnable", "start", "join"]
code: java
template: concept
interview:
  prompt: "Your worker code runs on the main thread, a second start throws, the result is read before the worker writes it, and an empty catch swallows interrupts. In 90 seconds: explain Runnable, start, join, and interrupt handling."
  junior: "Runnable and Thread are same, calling run starts new thread with that code. If start throws we can call start again after some time, and catching InterruptedException with empty block is fine because thread continues work."
  senior: "Runnable is the task; Thread is the worker, and separating them lets the task move to a pool later. Calling run is an ordinary call on the caller, state stays NEW; only start schedules a thread, and a second start throws IllegalThreadStateException. Of the 6 states, only NEW and TERMINATED after join are safe to assert. Join waits and makes worker writes visible, so dependent reads go after it. Interrupt sets a flag; blocked sleep or join throws and clears it, so I restore the flag and stop, and setDaemon goes before start."
---

## Why it matters

Think of a job card that only lists the work to be done, and a worker who can pick that card up. Writing the card does no work, and reading it yourself is not the same as handing it over. `Runnable` is the job card, and `Thread` is the worker who runs it separately.

Most beginner thread bugs come from mixing up three calls: `run()`, `start()`, and `join()`. Calling the wrong one either runs the work on your own thread, throws an exception, or reads a result before the worker has written it. Interviewers ask for the exact thread state names and what an interrupt does. Where you'll see this in a real job: a request's work lives in a task object, so you can later hand the same task to a thread pool without rewriting it.

## Definition

Think of a `Runnable` as an order slip that says what work to do, and a `Thread` as the worker who does it. In Java words, **`Runnable`** is the task: it has one method, `run()`, and returns no value. **`Thread`** is the worker that can execute a task on a new stack. `new Thread(task)` only creates the worker object; nothing runs yet. `worker.run()` does the work yourself, on the caller's thread. `worker.start()` hands the slip to the worker, who runs it on a new thread. `worker.join()` makes the caller wait until the worker finishes. Tiny example: after `worker.run()`, the task has run on `main`; after `worker.start()` and `join()`, it has run on the worker.

## How it works

### The object comes first, the schedule comes after

The constructor stores the task and leaves the thread in state `NEW`. `start()` moves it out of `NEW` and asks the runtime to schedule a new thread that will call the task's `run()`. A second `start()` on the same object throws `IllegalThreadStateException`, because a `Thread` object can be started at most once. When the task returns, the thread is `TERMINATED` and can never restart; running the work again needs a new `Thread` object, though the same `Runnable` can be reused.

`Thread` itself implements `Runnable`, and its `run()` delegates to the stored task. Calling `worker.run()` directly is therefore an ordinary method call on the caller's stack: no new thread, no new stack, and the state stays `NEW`, so a later `start()` is still legal. The first example compares thread references instead of printing thread names, so the output is the same on every run.

Everything the caller wrote before `start()` happens-before the new thread's first action, so the task safely reads fields set up before `start()`. But `start()` does not promise when the worker will actually run. On the next line, the worker may not have written anything yet.

### The six thread states, exact names

`Thread.getState()` returns one of six values. Learn the names exactly, because interviews use them:

- `NEW`: created, `start()` not yet called.
- `RUNNABLE`: started and either running on a CPU or ready and waiting for one. Java does not separate "running" from "ready"; both are `RUNNABLE`.
- `BLOCKED`: waiting to enter a `synchronized` block or method whose monitor another thread holds.
- `WAITING`: waiting without a time limit, for example in `join()`, `wait()`, or `LockSupport.park()`.
- `TIMED_WAITING`: waiting with a time limit, for example in `Thread.sleep(...)`, `join(millis)`, or `wait(millis)`.
- `TERMINATED`: `run()` has finished, normally or by throwing.

Only two states are safe to print in a deterministic program: `NEW` before `start()` and `TERMINATED` after `join()`. The middle states depend on timing, so this chapter never prints them. The first example prints exactly those two.

### join is the wait that keeps the print stable

`join()` returns after the worker's `run()` finishes, whether it returns normally or throws, and everything the worker did happens-before `join()` returns. `JoinSequence` relies on this: the worker appends `"saved"`, and `main` appends `" sent"` only after `join()`. `StringBuilder` is not safe for concurrent calls, so moving the second append above `join()` could print `" sent"` first or corrupt the builder mid-write. A bare `join()` waits without a time limit; `join(millis)` gives up after that many milliseconds, and then the happens-before guarantee holds only if the worker actually finished. This chapter avoids timed joins so output never depends on a clock.

An uncaught exception in the worker does not travel to `main`. The worker thread ends, `join()` still returns, and the caller never receives the exception object. Getting a result and its exception back together is what `Future` does in a thread pool, later in this section. `join()` itself can throw `InterruptedException`, which is why `main` declares `throws Exception` in the examples.

### Daemon threads do not keep the process alive

`setDaemon(true)`, called before `start()`, marks a thread as a **daemon**: background help that does not keep the JVM alive. When only daemon threads remain, the JVM exits even if a daemon is halfway through `run()`. Non-daemon threads keep the JVM running until they finish, which is why a forgotten non-daemon worker can hang a program that looks done. Calling `setDaemon(true)` after `start()` throws `IllegalThreadStateException`. Use daemons for work you can lose, like a background logger. Never use one for work whose result you need, because exit can cut it off mid-write.

Prefer passing a `Runnable` over subclassing `Thread`. The task then stays separate from the worker, so the same task can move to a pool later. Because `Runnable` has one abstract method, a lambda works as a `Runnable` directly.

### Interrupts: ask, do not force

Java has no safe way to kill a thread. `worker.interrupt()` only sets the worker's **interrupt status** flag, a polite request to stop. If the worker is blocked in `sleep()`, `join()`, or `wait()`, that call throws `InterruptedException` and clears the flag. If the worker is running normally, nothing throws; the worker must check `Thread.currentThread().isInterrupted()` itself and decide to stop.

The rule is: never swallow `InterruptedException`. An empty `catch` block erases the stop request, and the thread keeps running when it was asked to end. Either let the exception propagate, or restore the flag with `Thread.currentThread().interrupt()` so the caller above you can see the request, then stop your work. The third example shows the flag being set, cleared by the exception, and restored, all on one thread so the output is certain.

| | `run()` | `start()` | `join()` |
| --- | --- | --- | --- |
| What it is | The task on the caller's thread | The task scheduled on a new thread | A wait until the worker finishes |
| Syntax | `worker.run()` | `worker.start()` | `worker.join()` |
| When to use | The work should stay on the caller | The work needs its own stack | You will read what the worker wrote |
| Speed or memory | No new stack | A new stack, commonly 512 KB to 1 MB | The caller is parked in `WAITING` |
| Common pitfall | Believing a thread was created | A second call throws | Reading the result before `join()` |

Which one should you pick? For work on another stack, call `start()`, then `join()`, then read the result. Call `run()` only when the task should stay on this thread, for example in a unit test.

### Production trade-offs

A raw `Thread` per task is simple and fine for one or two workers. It does not scale: each thread reserves a stack, creation is not free, and nothing caps the count or reuses workers. A pool fixes that by reusing a fixed set of threads, at the cost of queueing when all workers are busy. You will learn pools in the ExecutorService chapter; the task-versus-worker split here is what makes pools possible.

### Failure modes and mitigations

| Failure | What happens | Mitigation |
| --- | --- | --- |
| Calling `run()` instead of `start()` | Work runs on the caller; no parallelism, and the caller blocks | Call `start()` for a new thread; reserve `run()` for tests |
| Calling `start()` twice | `IllegalThreadStateException` | Create a new `Thread` object for each run of the task |
| Reading the result without `join()` | The worker may not have written yet; stale or empty result | `join()` before reading, or use a `Future` from a pool |
| Swallowing `InterruptedException` | The stop request is erased and the thread runs on | Restore the flag with `interrupt()` or propagate the exception |
| A non-daemon worker never ends | The JVM stays alive after `main` returns | Join workers, or mark truly background work as daemon before `start()` |

## Example

The worker object is created, `run()` is called on the caller, then `start()` and `join()` run the same task on the worker. Guess all four lines. `true` means the task ran on the caller.

```java StartVersusRun.java run
public class StartVersusRun {
    public static void main(String[] args) throws Exception {
        // run stays on the caller; start moves the task off the caller
        Thread caller = Thread.currentThread();
        boolean[] onCaller = new boolean[1];
        Thread worker = new Thread(() -> onCaller[0] = Thread.currentThread() == caller);
        System.out.println(worker.getState());
        worker.run();
        System.out.println(onCaller[0]);
        worker.start();
        worker.join();
        System.out.println(onCaller[0]);
        System.out.println(worker.getState());
    }
}
```

**Expected output**

```output
NEW
true
false
TERMINATED
```

Before `start()`, the state is `NEW`. `worker.run()` runs the lambda on `main`, so the comparison is `true` and the state stays `NEW`. Then `start()` runs the same lambda on the worker, the comparison becomes `false`, and `join()` makes that write visible before the print. After `join()`, the state is `TERMINATED`. No line depends on timing.

The worker writes `saved`. `main` adds ` sent` after `join()` returns. Guess the whole line.

```java JoinSequence.java run
public class JoinSequence {
    public static void main(String[] args) throws Exception {
        // the second append happens after join, so the text is stable
        StringBuilder box = new StringBuilder();
        Thread worker = new Thread(() -> box.append("saved"));
        worker.start();
        worker.join();
        box.append(" sent");
        System.out.println(box);
    }
}
```

**Expected output**

```output
saved sent
```

The worker appends `saved` on its own stack. `join()` returns only after that append is done and visible. Only then does `main` append ` sent`. The two appends never overlap, so the `StringBuilder` is safe here and the line is `saved sent` on every run.

The third program interrupts itself, then tries to sleep. Guess both lines.

```java InterruptFlag.java run
public class InterruptFlag {
    public static void main(String[] args) {
        // sleep throws at once because the flag is already set, and clears it
        Thread.currentThread().interrupt();
        try {
            Thread.sleep(10_000);
            System.out.println("slept");
        } catch (InterruptedException ex) {
            System.out.println("interrupted, flag now " + Thread.currentThread().isInterrupted());
            Thread.currentThread().interrupt();
        }
        System.out.println("restored, flag now " + Thread.currentThread().isInterrupted());
    }
}
```

**Expected output**

```output
interrupted, flag now false
restored, flag now true
```

The flag is set before `sleep(10_000)`, so `sleep` throws `InterruptedException` immediately instead of waiting ten seconds, and throwing clears the flag, which is why the first line ends with `false`. The `catch` block then restores the flag with `interrupt()`, so the second line ends with `true`. That restore is the part beginners skip, and skipping it swallows the stop request.

### Dry run

Trace `StartVersusRun`. The constructor stores the lambda and the state is `NEW`, so the first line is `NEW`. `worker.run()` is a plain method call: the lambda runs on `main`, `Thread.currentThread() == caller` is `true`, and the state is still `NEW`. `start()` schedules the worker, which runs the lambda on its own stack and stores `false`. `join()` waits for the worker to finish and makes the `false` visible, so the third line is `false`. A finished thread reports `TERMINATED`, the fourth line. Every line is fixed by the calls, not by the scheduler.

Try it yourself. In `StartVersusRun`, delete the `start()` and `join()` lines and keep only `run()`. What prints, and on which thread did the task run?

:::answer
Only `NEW` and `true` print if you also remove the last two prints, because the second assignment lives in the run that `start()` performs. With only `run()`, the task runs on `main`, the caller. A constructed `Thread` object is not a schedule. `start()` is the schedule.
:::

## Common mistakes

- Calling `run()` and treating it as a started worker. The work stays on the caller and the state stays `NEW`.
- Calling `start()` twice on one `Thread` object. The second call throws `IllegalThreadStateException`.
- Reading a shared result before `join()`. The worker may not have written it yet.
- Calling `setDaemon(true)` after `start()`. That throws `IllegalThreadStateException`.
- Catching `InterruptedException` with an empty block. The stop request is erased; restore the flag instead.
- Printing a middle state like `RUNNABLE` and expecting it every run. Only `NEW` and `TERMINATED` are timing-proof here.

## Summary

- **Task and worker.** A `Runnable` is the work and a `Thread` is the worker; the constructor alone runs nothing.
- **`run` versus `start`.** `run()` stays on the caller, while `start()` schedules the task on a new thread, once per `Thread` object.
- **States.** The six states are `NEW`, `RUNNABLE`, `BLOCKED`, `WAITING`, `TIMED_WAITING`, and `TERMINATED`.
- **`join`.** A successful `join()` comes after everything the worker did, so reading its result after `join()` is safe.
- **Daemon and interrupt.** A daemon does not keep the JVM alive, and an interrupt is a request you must not swallow.

The next chapter is Race and synchronized. There two threads read the same old number and one update disappears.

## Practice

1. A worker appends `"packed"` to a `StringBuilder`. `main` calls `start()`, then `join()`, then appends `" shipped"` and prints. What prints? What could print if the `join()` line were deleted?

:::answer
It prints `packed shipped`, because `join()` returns only after the worker's append is done and visible. Without `join()`, `main` can append first and print ` shippedpacked`, or both appends can overlap inside the builder, which is not safe for concurrent calls. The exact wrong output is timing-dependent, which is the bug.
:::

2. A worker loop catches `InterruptedException` and does nothing, then loops again to call `sleep(1000)`. Another thread calls `worker.interrupt()` once. Does the worker stop? What is the fix?

:::answer
No. The first `sleep` throws and clears the interrupt flag, the empty catch erases the request, and the next `sleep(1000)` waits normally because the flag is now clear. The fix is to restore the flag with `Thread.currentThread().interrupt()` in the catch block and break out of the loop, or let the exception propagate.
:::

## Interview Q&A

:::qa
What is the difference between Runnable and Thread?
---
`Runnable` is the task, one `run()` method with no return value. `Thread` is the worker that can run a task on a new stack. Keeping them separate lets the same task move to a thread pool later without changing the task code.
:::

:::qa
Why does calling run() not create a new thread?
---
`run()` is an ordinary method, so the call stays on the thread that made it. The `Thread` object exists, but its state stays `NEW` until `start()` is called. Only `start()` asks the runtime to schedule a new thread.
:::

:::qa
Name the thread states and say which are safe to assert in a test.
---
The states are `NEW`, `RUNNABLE`, `BLOCKED`, `WAITING`, `TIMED_WAITING`, and `TERMINATED`. Only `NEW` before `start()` and `TERMINATED` after `join()` are certain. The middle four depend on scheduling and timing, so a test should not assert them.
:::

:::qa
What does interrupt() do, and how should you handle InterruptedException?
---
`interrupt()` sets a flag; it does not kill the thread. A blocked `sleep`, `join`, or `wait` then throws `InterruptedException` and clears the flag. Never swallow it: restore the flag with `Thread.currentThread().interrupt()` and stop, or propagate the exception.
:::

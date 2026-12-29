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

Most beginner bugs mix up three calls: `run()`, `start()`, `join()`. The wrong one runs work on your own thread, throws, or reads a result before the worker writes it. Interviewers ask for the exact state names and what an interrupt does. Where you'll see this in a real job: work lives in a task object, so the same task can later go to a thread pool unchanged.

## Definition

Think of a `Runnable` as an order slip that says what work to do, and a `Thread` as the worker who does it. In Java words, **`Runnable`** is the task: it has one method, `run()`, and returns no value. **`Thread`** is the worker that can execute a task on a new stack. `new Thread(task)` only creates the worker object; nothing runs yet. `worker.run()` does the work yourself, on the caller's thread. `worker.start()` hands the slip to the worker, who runs it on a new thread. `worker.join()` makes the caller wait until the worker finishes. Tiny example: after `worker.run()`, the task has run on `main`; after `worker.start()` and `join()`, it has run on the worker.

## How it works

### The object comes first, the schedule comes after

The constructor stores the task, leaving the thread `NEW`. `start()` asks the runtime to schedule a new thread that calls the task's `run()`. A second `start()` throws `IllegalThreadStateException`: a `Thread` object starts at most once. When the task returns, the thread is `TERMINATED`, never restartable; rerunning needs a new `Thread`, though the same `Runnable` can be reused.

`Thread` itself implements `Runnable`; its `run()` delegates to the stored task. So `worker.run()` is an ordinary call on the caller's stack: no new thread, state stays `NEW`, a later `start()` is still legal. The first example compares thread references, not names, so output is identical every run.

What the caller wrote before `start()` happens-before the new thread's first action, so the task reads those fields safely. But `start()` does not promise when the worker runs; on the next line it may have written nothing.

### The six thread states, exact names

`Thread.getState()` returns one of six values. Learn the names exactly, because interviews use them:

- `NEW`: created, `start()` not yet called.
- `RUNNABLE`: started and either running on a CPU or ready and waiting for one. Java does not separate "running" from "ready"; both are `RUNNABLE`.
- `BLOCKED`: waiting to enter a `synchronized` block or method whose monitor another thread holds.
- `WAITING`: waiting without a time limit, for example in `join()`, `wait()`, or `LockSupport.park()`.
- `TIMED_WAITING`: waiting with a time limit, for example in `Thread.sleep(...)`, `join(millis)`, or `wait(millis)`.
- `TERMINATED`: `run()` has finished, normally or by throwing.

Only two states are safe to print: `NEW` before `start()`, `TERMINATED` after `join()`. The middle ones depend on timing, so the chapter never prints them.

### join is the wait that keeps the print stable

`join()` returns after the worker's `run()` finishes, normally or by throwing, and everything the worker did happens-before it returns. `JoinSequence` relies on this: worker appends `"saved"`, `main` appends `" sent"` only after `join()`. `StringBuilder` is unsafe for concurrent calls, so moving that append up could print `" sent"` first or corrupt the builder. `join(millis)` gives up after a timeout, and then the guarantee holds only if the worker actually finished; the chapter avoids timed joins so output never depends on a clock.

An uncaught worker exception does not reach `main`: the worker ends, `join()` still returns, no exception object arrives. Getting result and exception together is `Future`'s job, later with pools. `join()` itself can throw `InterruptedException`, hence `throws Exception` on `main`.

### Daemon threads do not keep the process alive

`setDaemon(true)`, before `start()`, marks a **daemon**: background help that does not keep the JVM alive. When only daemons remain, the JVM exits, even mid-`run()`. Non-daemons keep it running until they finish, so a forgotten worker can hang a finished-looking program. `setDaemon(true)` after `start()` throws `IllegalThreadStateException`. Use daemons only for losable work, like a background logger, never for results you need.

Prefer passing a `Runnable` over subclassing `Thread`. The task then stays separate from the worker, so the same task can move to a pool later. Because `Runnable` has one abstract method, a lambda works as a `Runnable` directly.

### Interrupts: ask, do not force

There is no safe way to kill a thread. `worker.interrupt()` only sets the **interrupt status** flag, a polite stop request. Blocked in `sleep()`/`join()`/`wait()`, that call throws `InterruptedException` and clears the flag. Running normally, nothing throws; the worker must check `isInterrupted()` itself and stop.

Never swallow `InterruptedException`: an empty `catch` erases the stop request. Propagate it, or restore the flag with `Thread.currentThread().interrupt()` and stop, so the caller above sees the request. The third example shows set, clear, and restore on one thread, so output is certain.

| | `run()` | `start()` | `join()` |
| --- | --- | --- | --- |
| What it is | The task on the caller's thread | The task scheduled on a new thread | A wait until the worker finishes |
| Syntax | `worker.run()` | `worker.start()` | `worker.join()` |
| When to use | The work should stay on the caller | The work needs its own stack | You will read what the worker wrote |
| Speed or memory | No new stack | A new stack, commonly 512 KB to 1 MB | The caller is parked in `WAITING` |
| Common pitfall | Believing a thread was created | A second call throws | Reading the result before `join()` |

Which one should you pick? For work on another stack, call `start()`, then `join()`, then read the result. Call `run()` only when the task should stay on this thread, for example in a unit test.

### Production trade-offs

A raw `Thread` per task suits one or two workers but does not scale: each reserves a stack, with no cap or reuse. A pool reuses fixed threads, at the cost of queueing when all are busy. Pools come in the ExecutorService chapter; this task-worker split makes them possible.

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

Before `start()`: `NEW`. `worker.run()` runs the lambda on `main`, comparison `true`, state still `NEW`. `start()` runs it on the worker, comparison `false`, and `join()` makes the write visible before the print. After `join()`: `TERMINATED`. No line depends on timing.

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

The worker appends `saved`; `join()` returns only once that is done and visible, then `main` appends ` sent`. The appends never overlap, so the line is `saved sent` every run.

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

The flag is preset, so `sleep(10_000)` throws at once and clears it: first line `false`. The `catch` restores it with `interrupt()`: second line `true`. Skipping that restore is swallowing the request.

### Dry run

Trace: constructor stores the lambda, state `NEW`, first line `NEW`. `worker.run()` is a plain call on `main`, comparison `true`, state still `NEW`. `start()` schedules the worker, which stores `false`; `join()` makes it visible, third line `false`. Finished: `TERMINATED`, fourth line. Every line is fixed by the calls, not the scheduler.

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

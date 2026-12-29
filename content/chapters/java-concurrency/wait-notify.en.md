---
title: "wait and notify"
slug: wait-notify
section: java-concurrency
description: "wait releases the lock and sleeps. notifyAll wakes the waiter. The condition is checked with a flag and a while loop."
tags: ["wait", "notify", "monitor"]
code: java
template: concept
interview:
  prompt: "A worker polls a ready flag inside synchronized and burns CPU while blocking the writer, another uses if instead of while, and notify wakes the wrong waiter. In 90 seconds: design the wait correctly."
  junior: "Polling flag in loop is simple and works if we check frequently. If condition is checked once with if, notify will wake thread when ready, and notify is better than notifyAll because only one thread wakes."
  senior: "Wait and notify need that object monitor held, else IllegalMonitorStateException; holding it makes checking the flag and waiting atomic, and wait releases the lock so the writer can enter. I recheck in a while loop because spurious wakeups and notifyAll can wake a thread whose condition is false. The flag remembers a signal sent before anyone waited, preventing a missed signal. Notify wakes one arbitrary waiter, so with 2 conditions on one object it can lose the wakeup; notifyAll is safe but costs extra wakeups. Spinning inside synchronized blocks the writer from ever setting the flag."
---

## Why it matters

Think of waiting for a parcel at a counter without blocking the counter for everyone else. You step aside, the clerk serves others, and you are called back when your parcel arrives, then you check it is really yours. `wait()` and `notify()` give a thread that same step-aside-and-be-called-back behaviour.

Sometimes a thread must pause until another thread makes a condition true, without holding the lock the whole time. Polling a flag in a loop burns a CPU core, and holding the lock while polling blocks the very thread that would set the flag. Interviewers ask why the check uses `while` instead of `if`, what a missed signal is, and when `notify()` loses a wakeup. Where you'll see this in a real job: one worker pauses until another marks a result ready, leaving the lock free for that other worker in between.

## Definition

Picture a waiting room with one counter key. You need a result that is not ready, so you hand the key back and sit down. When the result is ready, your name is called, you take the key again, and you check the board before you proceed. In Java words, this is a **condition wait**: `wait()` releases an object's monitor and parks the caller, and `notify()` or `notifyAll()` wakes threads parked on that object. All three calls are legal only while the caller holds that object's monitor. The condition itself is a flag, checked in a `while` loop under the same lock. Tiny example: if `ready` is already `true`, the loop body never runs, `wait()` is never called, and the score is read at once.

## How it works

### wait releases the lock, notify does not hand it over

`box.wait()` is legal only inside `synchronized (box)`. The same rule holds for `notify()` and `notifyAll()`. Calling any of them without holding that object's monitor throws `IllegalMonitorStateException`. These methods live on `Object`, not on `Thread`, because the wait set belongs to the monitor, not to the thread.

`wait()` releases the monitor completely, including reentrant holds: if the thread entered `synchronized (box)` twice, `wait()` still gives the monitor up, and when the thread later re-acquires it, the hold count is restored to what it was. While parked, the thread is in state `WAITING`, or `TIMED_WAITING` for `wait(millis)`. The writer can now enter `box`, set `score = 100`, set `ready = true`, and call `notifyAll()`. That call does not hand the monitor to the waiter. The writer must first exit its `synchronized` block. Only then can the waiter re-acquire the monitor and return from `wait()`. So the waiter always re-reads the flag while holding the same lock the writer used, and the writer's unlock happens-before the waiter's re-lock, which makes `score` and `ready` visible.

### while, the flag, and a missed signal

Java allows `wait()` to return without any notify. That is a **spurious wakeup**, and the specification permits it, so correct code must survive it. With `if (!ready) box.wait()`, a spurious wakeup is treated as proof and the thread proceeds while `ready` is still `false`. With `while (!ready) box.wait()`, the flag is re-checked after every wakeup, and the thread waits again if the condition is still false. The loop guards the condition; the wakeup alone proves nothing.

A **missed signal** is the opposite failure. The writer sets `ready = true` and calls `notifyAll()` before the waiter ever reaches `wait()`. The signal wakes nobody, because nobody is waiting yet, and signals are not remembered. Without a flag, the waiter would then call `wait()` and sleep with no signal left to wake it. The flag fixes this: the waiter checks `ready` first, sees `true`, and never waits. That is what `FlagBeforeWait` shows on one thread, and what `WaitForScore` guarantees across two threads whichever runs first.

Both the flag and the data it guards must be read and written under the same monitor. Reading `ready` outside the lock is itself a race, with no happens-before edge to the writer. In the sample, the writer updates `score`, then `ready`, then notifies, all inside one block, and `main` reads `score` only after both joins.

### notify versus notifyAll and the lost wakeup

`notify()` wakes one waiting thread, chosen by the JVM, not by you. `notifyAll()` wakes every thread waiting on that object, and each re-checks its condition in its `while` loop. With one condition and any number of waiters who all want the same thing, `notify()` can be enough. The trap is two different conditions sharing one object: say some threads wait for "queue not empty" and others wait for "queue not full", all on the same monitor. A producer adds an item and calls `notify()`. If the JVM wakes a producer waiting for "not full" instead of a consumer, that producer re-checks, sees the queue still full for its purpose, and waits again. The consumer never woke, even though an item is available. That is a **lost wakeup**: the signal was consumed by the wrong waiter. `notifyAll()` avoids it by waking everyone and letting each `while` loop sort out who can proceed. It costs more wakeups, which is the trade-off below. When in doubt, use `notifyAll()`.

If a waiting thread is interrupted, `wait()` throws `InterruptedException`, clears the interrupt flag, and the thread must re-acquire the monitor before the exception propagates. The sample restores the flag in the catch block instead of swallowing it. Nothing interrupts in these programs, so the waiter exits only when `ready` becomes `true`.

### How this differs from a spin

Checking a flag in an empty `while (!ready) { }` loop is a **spin**. It can work for a very short wait, but until the flag flips, a CPU core stays busy doing nothing. Worse, a spin inside `synchronized` never releases the monitor, so the writer can never enter to set `ready = true`. That is a self-deadlock. `wait()` avoids both problems by parking the thread and releasing the monitor. `Thread.sleep()` is also the wrong tool here: it waits for time to pass, not for a condition, and it does not release any monitor. This chapter avoids `sleep` so output never depends on a clock.

An explicit `Lock` offers the same pattern through a `Condition` object, with `await()` and `signal()`, which you will see in the next chapter. The flag and the `while` loop are still required there.

| | Spin on the flag | `wait` and `notifyAll` |
| --- | --- | --- |
| What it is | Reading `ready` again and again | Releasing the monitor to park, then waking on a signal |
| Syntax | `while (!ready) { }` | `while (!ready) box.wait();` and `box.notifyAll();` |
| When to use | The wait is tiny and the lock is not held | Move on when another thread makes the condition true |
| Speed or memory | A core stays busy the whole wait | The thread parks in `WAITING`; the monitor is free |
| Common pitfall | Spinning inside the lock, so the writer never enters | No flag, so an early signal is missed forever |

Which one should you pick? When you need another thread's result, use a flag, a `while` loop, and `wait()`. Leave spinning for waits so short that parking costs more, and never spin while holding the lock the writer needs.

### Production trade-offs

`notifyAll()` is safer and simpler, but every waiter wakes, re-checks, and most go back to sleep. With many waiters that thundering herd wastes CPU and lock contention. `notify()` wakes one thread and is cheaper, but it is correct only when every waiter waits for the same condition and any one of them can proceed. Separate `Condition` objects from one `ReentrantLock`, next chapter, remove the mixed-condition trap while keeping single wakeups. In production code, prefer higher-level tools like blocking queues when they fit, and drop to `wait`/`notify` only when you are building such a tool.

### Failure modes and mitigations

| Failure | What happens | Mitigation |
| --- | --- | --- |
| `wait` or `notify` without the monitor | `IllegalMonitorStateException` at runtime | Call all three only inside `synchronized` on that same object |
| `if` instead of `while` | A spurious wakeup lets the thread proceed with the condition false | Always re-check the flag in a `while` loop after waking |
| Notify before wait, no flag | The signal is lost and the waiter sleeps forever | Guard with a flag checked before waiting, under the same lock |
| `notify()` with mixed conditions | The wrong waiter wakes, re-waits, and the right one never runs | Use `notifyAll()`, or separate `Condition` objects per condition |
| Spin inside `synchronized` | The writer can never enter; self-deadlock | Use `wait()`, which releases the monitor while parked |
| Swallowing `InterruptedException` | The stop request disappears and the waiter may hang | Restore the interrupt flag and exit, as the sample does |

## Example

The waiter calls `wait()` while `ready` is false. The writer stores `100`, sets the flag, and calls `notifyAll()`. Guess the line after the joins.

```java WaitForScore.java run
public class WaitForScore {
    static final Object box = new Object();
    static int score = 0;
    static boolean ready = false;
    public static void main(String[] args) throws Exception {
        // the waiter leaves only after ready is true, and main prints after both joins
        Thread waiter = new Thread(() -> {
            synchronized (box) {
                try {
                    while (!ready) {
                        box.wait();
                    }
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                }
            }
        });
        Thread writer = new Thread(() -> {
            synchronized (box) {
                score = 100;
                ready = true;
                box.notifyAll();
            }
        });
        waiter.start();
        writer.start();
        waiter.join();
        writer.join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
100
```

If the writer runs first, `ready` is already `true` and the waiter never enters the loop body. If the waiter runs first, it parks in `wait()` and releases the monitor, the writer enters, sets `score = 100` and `ready = true`, notifies, and exits the block. The waiter then re-acquires the monitor, re-checks `ready`, sees `true`, and leaves. On both paths `score` is `100` before `ready` is set, and both joins happen before the print.

`ready` starts true. Guess whether the loop calls `wait()`.

```java FlagBeforeWait.java run
public class FlagBeforeWait {
    public static void main(String[] args) throws Exception {
        // a true flag skips wait, so an early signal is not required
        final Object box = new Object();
        boolean ready = true;
        int score = 100;
        synchronized (box) {
            while (!ready) {
                box.wait();
            }
            System.out.println("already " + score);
        }
    }
}
```

**Expected output**

```output
already 100
```

The condition is true on the first check, so `while (!ready)` is false and the body never runs. No signal is needed, because the flag already carries the news. If `ready` were false and a `notifyAll()` had already happened with no flag to record it, `wait()` would sleep with no signal left. That hanging version is deliberately not run here.

### Dry run

Trace `WaitForScore` with the waiter first. The waiter locks `box`, sees `ready` is `false`, and calls `box.wait()`, which releases the monitor and parks it in `WAITING`. The writer now locks `box`, writes `score = 100`, writes `ready = true`, calls `notifyAll()`, and unlocks on block exit. The waiter wakes, re-acquires `box`, and loops back to the condition: `ready` is `true`, so it exits the loop and the block. Both joins return, and `main` prints `100`. Run the writer first and the waiter simply skips the loop; the printed line is identical.

Try it yourself. Replace the `while` in `WaitForScore` with `if (!ready) box.wait();` and imagine a spurious wakeup while `ready` is still `false`. What does the waiter wrongly assume?

:::answer
It assumes the condition became true just because `wait()` returned. With `if`, there is no second check, so the waiter proceeds while `score` may still be `0`. The `while` loop re-reads `ready` after every wakeup and waits again when it is still `false`. A wakeup is a hint to re-check, never proof.
:::

## Common mistakes

- Calling `wait()`, `notify()`, or `notifyAll()` without holding that object's monitor. The result is `IllegalMonitorStateException`.
- Checking the condition with `if`. A spurious wakeup then lets the program proceed too early.
- Notifying before anyone waits and keeping no flag. The missed signal can leave the waiter stuck forever.
- Believing `notifyAll()` hands the monitor straight to a waiter. The notifier must exit the block first.
- Using `notify()` when different conditions share one object. The wrong waiter can consume the signal.
- Spinning on the flag inside `synchronized`. The writer can never enter to change the flag.

## Summary

- **Park and release.** `wait()` releases the monitor, including reentrant holds, and parks the caller until notified, interrupted, or spuriously woken.
- **Monitor required.** `wait()`, `notify()`, and `notifyAll()` are legal only while holding that object's monitor.
- **`while`, not `if`.** The flag is re-checked after every wakeup, because a wakeup alone does not prove the condition.
- **Flag stops missed signals.** If `ready` is already `true`, the waiter never waits, so an early notify is not lost.
- **`notifyAll` is the safe default.** `notify()` can wake the wrong waiter when conditions are mixed; `notifyAll()` wakes everyone to re-check.

The next chapter is Locks. There you write `unlock()` yourself, and the same thread can lock twice.

## Practice

1. In `WaitForScore`, the writer stores `75` instead of `100` and sets `ready = true`, and `main` still joins both threads before printing. What prints, and does the answer change if the waiter starts after the writer has finished?

:::answer
It prints `75` in both cases. If the waiter runs first, it parks, the writer sets `score = 75` and `ready = true` and notifies, and the waiter re-checks the flag and leaves. If the writer finishes first, `ready` is already `true`, so the waiter skips `wait()` entirely. The flag, not the signal timing, decides.
:::

2. Two consumers wait for "queue not empty" and one producer waits for "queue not full", all on the same monitor. A second producer adds an item and calls `notify()`. Explain how the program can stall even though an item is available, and give two fixes.

:::answer
`notify()` wakes one waiter chosen by the JVM. If it wakes the producer waiting for "not full", that producer re-checks its condition, finds it still false, and waits again. The consumers never woke, so the item sits unused and the signal is lost. Fix one: call `notifyAll()` so every waiter re-checks. Fix two: use separate `Condition` objects for "not empty" and "not full", so each signal reaches only its own waiters.
:::

## Interview Q&A

:::qa
Why must wait() and notify() be called while holding the monitor?
---
The wait set belongs to the object's monitor, so the caller must own that monitor; otherwise Java throws `IllegalMonitorStateException`. Holding the lock also makes checking the flag and starting to wait one atomic step. Without it, a notify could slip between the check and the wait and be missed.
:::

:::qa
Why is the condition checked in a while loop, not an if?
---
`wait()` may return without any notify, a spurious wakeup, and `notifyAll()` also wakes threads whose condition is still false. An `if` proceeds after the first wakeup regardless. A `while` loop re-reads the flag under the lock and waits again while it is false.
:::

:::qa
What is a missed signal, and how does the flag prevent it?
---
If `notifyAll()` runs before anyone is waiting, the signal wakes nobody and is not remembered. A later `wait()` with no flag would sleep forever. Checking a flag first fixes it: if the condition already became true, the `while` body never runs and the thread never waits.
:::

:::qa
When is notify() unsafe, and what does notifyAll() cost?
---
`notify()` wakes one arbitrary waiter, so with different conditions on one object it can wake the wrong thread, which re-waits while the right thread stays asleep: a lost wakeup. `notifyAll()` wakes everyone to re-check, which is safe but costs extra wakeups and contention when there are many waiters.
:::

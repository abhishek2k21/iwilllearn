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

Sometimes a thread must pause until another makes a condition true, without holding the lock throughout. Polling a flag burns a CPU core, and holding the lock while polling blocks the thread that would set it. Interviewers ask why the check uses `while`, what a missed signal is, and when `notify()` loses a wakeup. Where you'll see this in a real job: a worker pauses until another marks a result ready, lock free in between.

## Definition

Picture a waiting room with one counter key. You need a result that is not ready, so you hand the key back and sit down. When the result is ready, your name is called, you take the key again, and you check the board before you proceed. In Java words, this is a **condition wait**: `wait()` releases an object's monitor and parks the caller, and `notify()` or `notifyAll()` wakes threads parked on that object. All three calls are legal only while the caller holds that object's monitor. The condition itself is a flag, checked in a `while` loop under the same lock. Tiny example: if `ready` is already `true`, the loop body never runs, `wait()` is never called, and the score is read at once.

## How it works

### wait releases the lock, notify does not hand it over

`box.wait()` is legal only inside `synchronized (box)`; same for `notify()`/`notifyAll()`. Without that monitor, any of them throws `IllegalMonitorStateException`. They live on `Object`, not `Thread`, because the wait set belongs to the monitor.

`wait()` releases the monitor completely, reentrant holds included; on re-acquiring, the hold count is restored. Parked, the thread is `WAITING`, or `TIMED_WAITING` for `wait(millis)`. The writer can now enter, set `score = 100`, `ready = true`, and call `notifyAll()`. That does not hand over the monitor; the writer must exit its block first. Only then does the waiter re-acquire and re-read the flag under the same lock, and the writer's unlock happens-before that re-lock, making `score`/`ready` visible.

### while, the flag, and a missed signal

`wait()` may return without any notify: a **spurious wakeup**, permitted by the specification. With `if (!ready) box.wait()`, that wakeup is treated as proof and the thread proceeds while `ready` is `false`. With `while (!ready) box.wait()`, the flag is re-checked after every wakeup. The wakeup alone proves nothing.

A **missed signal** is the opposite: the writer sets `ready = true` and notifies before the waiter reaches `wait()`. Nobody wakes, and signals are not remembered. Without a flag, the waiter then sleeps with nothing left to wake it. The flag fixes this: it sees `true` and never waits. That is what `FlagBeforeWait` shows and `WaitForScore` guarantees, whichever runs first.

Flag and data must both be accessed under the same monitor; reading `ready` outside is itself a race. In the sample the writer updates `score`, `ready`, then notifies in one block; `main` reads `score` after both joins.

### notify versus notifyAll and the lost wakeup

`notify()` wakes one waiter, chosen by the JVM; `notifyAll()` wakes all, each re-checking its condition. With one shared condition, `notify()` can suffice. The trap is two conditions on one object: "queue not empty" and "queue not full". A producer adds an item and calls `notify()`; if the JVM wakes a producer instead of a consumer, it re-checks, waits again, and the consumer never wakes despite the item. That is a **lost wakeup**. When in doubt, use `notifyAll()`.

On interrupt, `wait()` throws `InterruptedException`, clears the flag, and must re-acquire the monitor before propagating. The sample restores the flag rather than swallowing it. Nothing interrupts here.

### How this differs from a spin

An empty `while (!ready) { }` loop is a **spin**: workable for a tiny wait, but a core stays busy doing nothing. Inside `synchronized` it never releases the monitor, so the writer can never enter: self-deadlock. `wait()` avoids both by parking and releasing. `Thread.sleep()` is also wrong: it waits for time, not a condition, and releases no monitor.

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

`notifyAll()` is safer, but every waiter wakes and re-checks; with many, that herd wastes CPU and contention. `notify()` is cheaper, correct only when all waiters share one condition. Separate `Condition` objects, next chapter, remove the trap while keeping single wakeups. In production, prefer blocking queues when they fit.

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

Writer first: `ready` is already `true`, the waiter never enters the loop. Waiter first: it parks and releases the monitor; the writer sets `score = 100`, `ready = true`, notifies, exits; the waiter re-acquires, re-checks, and leaves. Both joins precede the print.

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

The condition is true at once, so the body never runs; the flag already carries the news. Were `ready` false after an unrecorded notify, `wait()` would sleep with no signal left. That version is deliberately not run.

### Dry run

Waiter-first trace: it locks `box`, sees `ready` `false`, and `wait()` releases the monitor, parking it in `WAITING`. The writer writes `score = 100`, `ready = true`, calls `notifyAll()`, and unlocks. The waiter re-acquires, re-checks: `true`, exits. Joins return; `main` prints `100`. Writer first, the waiter skips the loop; same line.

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

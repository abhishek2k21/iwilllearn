---
title: "Locks"
slug: locks
section: java-concurrency
description: "ReentrantLock asks for lock and unlock. finally keeps the unlock from being skipped. The same thread unlocks once per lock."
tags: ["reentrant-lock", "unlock", "hold-count"]
code: java
template: concept
interview:
  prompt: "A method locks a ReentrantLock, throws, and every later request hangs; a nested call locks twice and unlocks once. In 90 seconds: how do you use this lock safely and when is it better than synchronized?"
  junior: "ReentrantLock is advanced synchronized, we call lock at start and unlock at end of method. Fair lock means first thread always gets it, and tryLock also follows fair queue, so starvation cannot happen."
  senior: "Synchronized releases automatically, even on exception; ReentrantLock releases only on unlock, so lock goes before the try and unlock in finally, or one exception leaks it and all waiters hang. Reentrancy is counted: locking twice needs 2 unlocks, freeing only at hold count 0, and unlocking without holding throws IllegalMonitorStateException. In return: tryLock, timed and interruptible waiting, fairness, multiple conditions. A fair lock serves the longest waiter at throughput cost; plain tryLock barges even then, timed tryLock respects the queue, and two locks still need one global order."
---

## Why it matters

Think of a storeroom key that only one person can hold at a time, while everyone else waits outside. A self-closing door returns the key for you, but a manual key works only if you remember to hand it back. `ReentrantLock` is that manual key, with extra options for how you ask for it.

A `synchronized` block releases its monitor automatically when the block ends, even on an exception. `ReentrantLock` gives you extra powers, like trying a lock without waiting, but it also hands you the responsibility: forget one `unlock()` and every other thread waits forever. Interviewers ask why `unlock()` belongs in `finally`, how the hold count works, and what the fair flag really promises. Where you'll see this in a real job: one method calls another that takes the same lock, and a single forgotten `unlock()` stalls the whole request queue behind it.

## Definition

Think of `synchronized` as a door that locks and unlocks itself as you pass through. A `ReentrantLock` is a key you take and must hand back yourself. In Java words, it is an **explicit lock**: you acquire it with `lock()` and release it with `unlock()`. The same thread may take the key more than once; each `lock()` raises the **hold count** and each `unlock()` lowers it, and the lock is free for another thread only when the count reaches zero. Tiny example: two `lock()` calls and one `unlock()` leave the count at `1`, so the lock is still held.

## How it works

### lock, try, finally, unlock

The standard shape is `lock.lock()`, then the shared update inside `try`, then `lock.unlock()` inside `finally`. The `finally` is not decoration. If the body throws and `unlock()` sits after it in normal flow, the unlock is skipped, the hold count stays above zero, and the next thread to call `lock()` waits forever. With `finally`, the unlock runs on every path. Note the order: acquire first, then enter `try`. If `lock()` itself were inside the `try` and threw, the `finally` would call `unlock()` for a lock you never held.

Only the holding thread may call `unlock()`. Another thread calling it throws `IllegalMonitorStateException`. And the counts must balance: one `unlock()` for every `lock()`, on every path. `LockAdds` puts `finally` in both threads, joins both, and prints `100` followed by `false` from `isLocked()`, proving no thread still holds the lock.

The memory rule matches monitors: an `unlock()` happens-before the next successful `lock()` of that same `ReentrantLock`. Writes made by the first thread inside its hold are visible to the second thread once its `lock()` returns. Keep the whole read-modify-write inside one hold, exactly as with `synchronized`.

### Hold count and reentrancy

`getHoldCount()` returns how many times the current thread holds this lock. It says nothing about other threads. `isLocked()` reports whether any thread holds it, and `isHeldByCurrentThread()` reports only the caller. Reentrancy is what lets a method that holds the lock call another method that locks the same `ReentrantLock`: the inner `lock()` raises the count instead of deadlocking the thread on itself, and each method pairs its own `lock()` with its own `unlock()` in its own `finally`. `synchronized` is reentrant in the same way; `ReentrantLock` simply exposes the count.

### tryLock, fairness, and interruptible waiting

`lock()` waits as long as it takes and ignores interrupts while waiting; the interrupt flag is set, but the wait continues. Three variants change that:

- `tryLock()` never waits. It returns `true` if it acquired the lock at once, including reentering a lock the current thread already holds, and `false` if another thread holds it. `tryLock(timeout, unit)` waits up to that long. A `false` result depends on timing, so this chapter prints `tryLock()` only where the same thread already holds the lock and `true` is certain.
- `lockInterruptibly()` waits like `lock()`, but throws `InterruptedException` if the thread is interrupted while waiting. Use it when a waiting thread must be able to give up on request. Handle that exception by restoring the flag or propagating it, never by swallowing it.
- Fairness: `new ReentrantLock()` is unfair by default, so a newly arriving thread may barge ahead of queued waiters when the lock frees. `new ReentrantLock(true)` is fair: the lock goes to the longest-waiting thread first. Fairness costs throughput, because every handoff goes through the queue. One precise trap: plain `tryLock()` barges even on a fair lock, ignoring the queue; the timed `tryLock(0, TimeUnit.SECONDS)` respects fairness instead.

`newCondition()` creates a `Condition` whose `await()` and `signal()` play the roles of `wait()` and `notify()` for this lock, with the same flag-and-`while` discipline from the previous chapter. The gain is several conditions on one lock, so "not empty" and "not full" waiters no longer share one wait set and a signal cannot be consumed by the wrong group.

### Lock ordering still applies

Explicit locks do not remove deadlock. If thread A holds lock 1 and calls `lock()` on lock 2, while thread B holds lock 2 and calls `lock()` on lock 1, both wait forever. Prevention is the same global order as with monitors: every thread acquires multiple locks in one fixed sequence. `tryLock()` offers a second escape: if the second lock is unavailable, release the first and retry, so no thread ever waits while holding. That retry loop must back off or randomize its pause, or the threads can livelock, repeatedly colliding without progress. The Deadlock and livelock chapter covers both fully.

| | `synchronized` | `ReentrantLock` |
| --- | --- | --- |
| What it is | A monitor tied to a block, released at block exit | An explicit lock object you acquire and release |
| Syntax | `synchronized (obj) { ... }` | `lock.lock(); try { ... } finally { lock.unlock(); }` |
| When to use | The critical section is one block | You need `tryLock`, fairness, interruptible waiting, or several conditions |
| Speed or memory | JVM-managed monitor, no extra object | One lock object plus queue state; fairness costs throughput |
| Common pitfall | Synchronizing on two different objects | Forgetting `finally`, so the count never reaches zero |

Which one should you pick? Default to `synchronized` when the block shape fits, because release is automatic and cannot be forgotten. Reach for `ReentrantLock` only when you need a feature `synchronized` lacks, and then pair every `lock()` with an `unlock()` in `finally`.

### Production trade-offs

`ReentrantLock` buys control: timed and non-blocking attempts, fairness, interruptible waits, and multiple conditions. The price is manual bookkeeping and more ways to fail, above all the leaked hold. In production, a leaked lock does not throw; it silently freezes every thread that needs it, which is harder to diagnose than an exception. Keep lock scopes tiny, never call unknown code while holding a lock, and prefer `synchronized` unless a named feature forces the explicit lock.

### Failure modes and mitigations

| Failure | What happens | Mitigation |
| --- | --- | --- |
| `unlock()` outside `finally` | An exception skips the unlock; the lock leaks and waiters hang | Always `unlock()` in `finally`, acquired before the `try` |
| Unbalanced counts | Two `lock()` calls, one `unlock()`; count stays `1` and others block | Pair every acquire with a release on every path |
| `unlock()` from another thread | `IllegalMonitorStateException` | Release only from the holding thread; do not hand locks between threads |
| Opposite lock order | Two threads each hold one lock and wait for the other forever | One global acquisition order, or `tryLock` with release-and-retry |
| Fair lock plus plain `tryLock()` | `tryLock()` barges past the queue, breaking the fairness you paid for | Use timed `tryLock(0, ...)` when fairness must hold |
| Swallowed interrupt in `lockInterruptibly()` | The stop request vanishes and the thread waits on | Restore the interrupt flag or propagate the exception |

## Example

Two threads add `50` under one `ReentrantLock`, with `unlock()` in `finally`. Guess both lines.

```java LockAdds.java run
import java.util.concurrent.locks.ReentrantLock;
public class LockAdds {
    static final ReentrantLock lock = new ReentrantLock();
    static int score = 0;
    public static void main(String[] args) throws Exception {
        // both adds unlock in finally, and the print is after both joins
        Thread a = new Thread(() -> add(50));
        Thread b = new Thread(() -> add(50));
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(score);
        System.out.println(lock.isLocked());
    }
    static void add(int n) {
        lock.lock();
        try {
            score += n;
        } finally {
            lock.unlock();
        }
    }
}
```

**Expected output**

```output
100
false
```

Whichever thread's `lock()` returns first adds `50` and releases in `finally`. The other thread then acquires the lock, sees `50` because the unlock happens-before its lock, and writes `100`. Both joins finish before the prints, and `isLocked()` is `false` because every hold has been released and the count is zero. The total is `50 + 50 = 100` in either order.

One thread locks, reenters with `tryLock()`, and unlocks step by step. Guess all four lines.

```java HoldCount.java run
import java.util.concurrent.locks.ReentrantLock;
public class HoldCount {
    public static void main(String[] args) {
        // tryLock reenters for the holding thread, so true is certain here
        ReentrantLock lock = new ReentrantLock();
        lock.lock();
        System.out.println(lock.tryLock());
        System.out.println(lock.getHoldCount());
        lock.unlock();
        System.out.println(lock.getHoldCount());
        lock.unlock();
        System.out.println(lock.getHoldCount());
    }
}
```

**Expected output**

```output
true
2
1
0
```

The first `lock()` makes the count `1`. `tryLock()` from the same thread reenters instead of failing, returns `true`, and raises the count to `2`. The first `unlock()` lowers it to `1`, so this thread still holds the lock and another thread would still wait. The second `unlock()` reaches `0` and the lock is free. One `unlock()` never clears two holds.

### Dry run

Trace `HoldCount` as a counter that only `main` touches. Start: count `0`, lock free. `lock()` acquires and sets the count to `1`. `tryLock()` sees the current thread already holds the lock, so it succeeds at once, prints `true`, and sets the count to `2`. `getHoldCount()` prints `2`. The first `unlock()` prints nothing and drops the count to `1`; the lock is still held, which the next print confirms. The second `unlock()` drops the count to `0`, and the last print is `0`. No other thread is involved, so no line depends on timing.

Try it yourself. Delete the second `unlock()` in `HoldCount`. What is the last printed count, and can another thread now acquire the lock?

:::answer
The last count printed is `1`, and no, another thread cannot acquire it. Two acquires need two releases; with one release missing, the count stays at `1` and the lock remains held by `main`. The next `lock()` from another thread would wait. The sample keeps both unlocks so the count ends at `0`.
:::

## Common mistakes

- Leaving `unlock()` outside `finally`. One exception then leaks the lock and every waiter hangs.
- Calling `lock()` twice and `unlock()` once. The count stays at `1` and the lock is never free.
- Calling `unlock()` from a thread that does not hold the lock. That throws `IllegalMonitorStateException`.
- Putting `lock()` inside the `try`. If acquiring throws, `finally` unlocks a lock you never held.
- Expecting plain `tryLock()` to respect a fair lock's queue. It barges; timed `tryLock` respects fairness.
- Treating `getHoldCount()` as another thread's count. It reports only the current thread's holds.

## Summary

- **Explicit release.** `ReentrantLock` does not release at block exit; every `lock()` needs an `unlock()` in `finally`.
- **Hold count.** The holding thread may reenter, each acquire raises the count, and the lock frees only at zero.
- **Happens-before.** An `unlock()` happens-before the next successful `lock()` of the same lock, so writes inside the hold are visible.
- **Extra powers.** `tryLock()`, fairness, `lockInterruptibly()`, and multiple `Condition` objects are what `synchronized` cannot do.
- **Default choice.** Prefer `synchronized` when the block fits; use the explicit lock only for a feature you actually need.

The next chapter is Atomics. There one add becomes one step, and `volatile` shows its limits.

## Practice

1. A thread calls `lock()` three times on one `ReentrantLock`, then calls `unlock()` twice, and prints `getHoldCount()` and `isLocked()`. What prints, and can another thread acquire the lock now?

:::answer
It prints `1` and `true`. Three acquires minus two releases leaves a hold count of `1`, so the lock is still held by this thread. Another thread calling `lock()` would wait until the third `unlock()` brings the count to `0`. Counts must balance exactly.
:::

2. Thread A holds lock 1 and calls `tryLock()` on lock 2, which thread B holds. Thread B then calls `tryLock()` on lock 1. Neither blocks. What should each thread do next to avoid both stalling, and what is this pattern preventing?

:::answer
Each `tryLock()` returns `false` at once, so neither thread waits while holding a lock. The thread that failed should release the lock it holds, pause briefly, and retry acquiring both in the same global order. This prevents deadlock, the circle where each thread holds one lock and waits forever for the other. The pause matters: retrying in lockstep can livelock instead.
:::

## Interview Q&A

:::qa
How is ReentrantLock different from synchronized?
---
`synchronized` releases its monitor automatically at block exit, including on exceptions. `ReentrantLock` releases only when you call `unlock()`, so it must sit in `finally`. In return it offers `tryLock`, fairness, interruptible waiting, and multiple conditions, which `synchronized` cannot do.
:::

:::qa
What does the hold count tell you?
---
`getHoldCount()` counts the current thread's unmatched `lock()` calls on that lock. The lock becomes free for other threads only when the count reaches zero. It reports nothing about other threads; `isLocked()` answers whether anyone holds it.
:::

:::qa
What do fairness and tryLock promise, exactly?
---
A fair lock, `new ReentrantLock(true)`, hands the lock to the longest-waiting thread, at some throughput cost; the default unfair lock lets newcomers barge. `tryLock()` never waits and returns `false` if another thread holds the lock. Plain `tryLock()` barges even on a fair lock, while timed `tryLock` respects the queue.
:::

:::qa
How do you prevent deadlock with two explicit locks?
---
Acquire the locks in one global order in every thread, so the wait circle cannot form. Alternatively, use `tryLock()` for the second lock and release the first and retry on failure, so no thread waits while holding. That retry needs a pause, or the threads can livelock.
:::

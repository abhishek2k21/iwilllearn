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

A `synchronized` block releases its monitor automatically, even on an exception. `ReentrantLock` adds powers like trying a lock without waiting, but also the responsibility: forget one `unlock()` and every other thread waits forever. Interviewers ask why `unlock()` belongs in `finally`, and what the hold count and fair flag promise. Where you'll see this in a real job: one forgotten `unlock()` stalls the whole request queue behind it.

## Definition

Think of `synchronized` as a door that locks and unlocks itself as you pass through. A `ReentrantLock` is a key you take and must hand back yourself. In Java words, it is an **explicit lock**: you acquire it with `lock()` and release it with `unlock()`. The same thread may take the key more than once; each `lock()` raises the **hold count** and each `unlock()` lowers it, and the lock is free for another thread only when the count reaches zero. Tiny example: two `lock()` calls and one `unlock()` leave the count at `1`, so the lock is still held.

## How it works

### lock, try, finally, unlock

The standard shape: `lock.lock()`, the shared update in `try`, `lock.unlock()` in `finally`. The `finally` is not decoration: if the body throws and `unlock()` sits in normal flow, it is skipped, the count stays above zero, and the next thread waits forever. Order matters too: acquire first, then enter `try`, or a throwing `lock()` makes `finally` unlock a lock you never held.

Only the holding thread may call `unlock()`; another thread throws `IllegalMonitorStateException`. Counts must balance: one `unlock()` per `lock()`, on every path. `LockAdds` prints `100`, then `false` from `isLocked()`, proving no thread still holds the lock.

The memory rule matches monitors: an `unlock()` happens-before the next successful `lock()` of that same `ReentrantLock`. Writes made by the first thread inside its hold are visible to the second thread once its `lock()` returns. Keep the whole read-modify-write inside one hold, exactly as with `synchronized`.

### Hold count and reentrancy

`getHoldCount()` counts only the current thread's holds. `isLocked()` reports whether any thread holds it; `isHeldByCurrentThread()` only the caller. Reentrancy lets a method holding the lock call another that locks it again: the inner `lock()` raises the count instead of self-deadlocking, and each method pairs its `unlock()` in its own `finally`. `synchronized` is reentrant too; this merely exposes the count.

### tryLock, fairness, and interruptible waiting

`lock()` waits as long as it takes and ignores interrupts while waiting; the interrupt flag is set, but the wait continues. Three variants change that:

- `tryLock()` never waits: `true` if acquired at once (including reentering), `false` if another thread holds it. `tryLock(timeout, unit)` waits up to that long. A `false` depends on timing, so the chapter prints `tryLock()` only where `true` is certain.
- `lockInterruptibly()` waits like `lock()`, but throws `InterruptedException` if the thread is interrupted while waiting. Use it when a waiting thread must be able to give up on request. Handle that exception by restoring the flag or propagating it, never by swallowing it.
- Fairness: `new ReentrantLock()` is unfair by default; newcomers may barge ahead of waiters. `new ReentrantLock(true)` is fair: longest waiter first, at a throughput cost. Trap: plain `tryLock()` barges even on a fair lock; timed `tryLock(0, TimeUnit.SECONDS)` respects fairness.

`newCondition()` gives a `Condition` with `await()`/`signal()`, under the same flag-and-`while` discipline. The gain: several conditions on one lock, so "not empty" and "not full" waiters share no wait set and a signal cannot reach the wrong group.

### Lock ordering still applies

Explicit locks do not remove deadlock: A holds lock 1, B holds lock 2, each wants the other, both wait forever. Prevention is the same global order: every thread acquires locks in one fixed sequence. `tryLock()` is a second escape: second lock unavailable, release the first and retry. That retry must back off or randomize its pause, or the threads can livelock.

| | `synchronized` | `ReentrantLock` |
| --- | --- | --- |
| What it is | A monitor tied to a block, released at block exit | An explicit lock object you acquire and release |
| Syntax | `synchronized (obj) { ... }` | `lock.lock(); try { ... } finally { lock.unlock(); }` |
| When to use | The critical section is one block | You need `tryLock`, fairness, interruptible waiting, or several conditions |
| Speed or memory | JVM-managed monitor, no extra object | One lock object plus queue state; fairness costs throughput |
| Common pitfall | Synchronizing on two different objects | Forgetting `finally`, so the count never reaches zero |

Which one should you pick? Default to `synchronized` when the block shape fits, because release is automatic and cannot be forgotten. Reach for `ReentrantLock` only when you need a feature `synchronized` lacks, and then pair every `lock()` with an `unlock()` in `finally`.

### Production trade-offs

Control costs manual bookkeeping, above all the leaked hold. In production a leaked lock does not throw; it silently freezes every thread that needs it, harder to diagnose than an exception. Keep scopes tiny, never call unknown code while holding a lock, and prefer `synchronized` unless a named feature forces the explicit lock.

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

The first thread adds `50` and releases in `finally`. The other acquires, sees `50` (unlock happens-before its lock), and writes `100`. Joins precede the prints; `isLocked()` is `false` because the count is zero. The total is `100` in either order.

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

The first `lock()` makes the count `1`. Same-thread `tryLock()` reenters, returns `true`, count `2`. The first `unlock()` lowers it to `1`, lock still held; the second reaches `0` and frees it. One `unlock()` never clears two holds.

### Dry run

Trace `HoldCount` as `main`'s counter: `0`, then `lock()` makes `1`, `tryLock()` prints `true` and makes `2`, `getHoldCount()` prints `2`. The first `unlock()` drops it to `1` (still held), the second to `0`. No other thread is involved, so no line depends on timing.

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

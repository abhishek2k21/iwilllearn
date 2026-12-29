---
title: "Race and synchronized"
slug: race-and-synchronized
section: java-concurrency
description: "Two reads can keep the same old number. One monitor carries both updates to 100."
tags: ["race", "synchronized", "happens-before"]
code: java
template: concept
interview:
  prompt: "Two requests read the same balance and both write back, one payment disappears, marking the counter volatile did not help, and synchronizing on two different objects changed nothing. In 90 seconds: diagnose and fix the lost update."
  junior: "Balance update is single write so it is atomic, and volatile makes sure both threads see latest balance. Synchronized on any object in method should stop other threads, because synchronized keyword itself is the lock."
  senior: "A single int write never tears, but read-modify-write is load, add, store: two threads read the same balance and one store overwrites the other. Volatile gives visibility, not atomicity. Synchronized locks one object monitor by identity; two different lock objects give no exclusion, and this does not exclude the Class object. I put the whole read and write in one block on a private final lock, or use an atomic for a single counter, accepting contention as the price. One run printing 100 proves nothing; I stress it many times."
---

## Why it matters

Think of two people editing the same notebook page at once, each starting from the same old total. Both add their amount separately, and whoever writes last can erase the other's addition without warning. `synchronized` makes them take turns on that page, so the second starts from the first's updated total.

Shared counters lose updates silently. No exception is thrown, and a lucky run can even print the right answer while the bug is still in the code. Interviewers ask what a lost update is, which object acts as the monitor, and whether `volatile` fixes `count++`. Where you'll see this in a real job: two requests read the same account balance and both write back a new balance based on that stale read, so one payment disappears.

## Definition

Picture two clerks updating one ledger. Both read the balance as `0`, both add `50` on paper, and both write `50` back. The ledger shows `50`, not `100`, and one deposit is gone. In Java words, that is a **race condition**: two threads touch shared data with no happens-before order between them. This exact form is a **lost update**, because `score += 50` is a **read-modify-write**: read the old value, compute the new one, write it back. `synchronized` makes one thread at a time complete all three steps on the same object, so the second clerk reads `50` and writes `100`.

## How it works

### Three steps, one slot

`+=` is not one machine step. It loads the value, adds, and stores the result. One thread can load `0`, the second can also load `0`, and both then store `50`. The final value is `50`, and one `50` is lost. `LostUpdateSim` writes that exact interleaving on one thread, so the output is `50` on every run. With two real threads, a lucky schedule can print `100` if the first store lands before the second load. A lucky `100` is not proof of correctness. Proof means the code makes the bad interleaving impossible.

A single `int` write does not tear: you never see half a number, because reads and writes of `int` are atomic in Java. What is not atomic is the compound step of reading and then writing based on what you read. Updating two fields is not atomic together either. One field can show the new value while the other still shows the old one.

### The monitor is an object

Every object has a **monitor**, its built-in lock. Entering `synchronized (lock)` acquires that object's monitor. Another thread that tries to enter `synchronized` on the same object waits in state `BLOCKED`. Leaving the block, normally or by exception, releases the monitor. The memory rule is exact: an unlock of a monitor happens-before every later lock of that same monitor. So whatever the first thread wrote inside the block is visible to the next thread that enters it. In `LockedAdds`, whichever thread enters first writes `50`, the second reads `50` and writes `100`, and both joins finish before the print.

The lock is the object's identity, not the variable's name or type. Two `new Object()` calls make two monitors, so threads synchronizing on different objects do not block each other at all. That is why the sample uses one `static final` object. An instance `synchronized` method locks `this`. A `static synchronized` method locks the `Class` object. Those are different objects, so a thread in an instance method and a thread in a static method do not exclude each other.

`synchronized` is **reentrant**: a thread that already holds a monitor can enter another `synchronized` block on the same object without waiting on itself. Other threads stay blocked until the outermost block exits. You will see the hold count as a number in the Locks chapter.

### Locking only the write is not enough

The whole read-modify-write must sit inside one `synchronized` block. If the read is outside and only the store is inside, both threads can still read `0` before either enters, and the lock merely serializes two stores of `50`. Two separate blocks on the same lock have the same hole: another thread can slip in between the read block and the write block.

The print in `LockedAdds` sits outside the lock and is still safe, because both `join()` calls finish before it and join creates the happens-before edge to `main`. Without the joins, that print could read `0` even though the locking between the workers was correct. `synchronized` and `join()` do different jobs: the lock excludes, the join waits for completion. This program needs both.

### volatile gives visibility, not atomicity

A common wrong fix is marking the counter `volatile`. A `volatile` write happens-before a later read of the same field, so readers see the latest value instead of a stale one. That is visibility only. `count++` on a `volatile` field is still load, add, store, so two threads can still both read `0` and both write `1`. `volatile` suits a flag that one thread writes and others read. It does not make a compound update atomic. You will learn `volatile` properly in the Atomics chapter.

### Two locks need one order

With two monitors, a new failure appears: thread A holds lock 1 and wants lock 2, while thread B holds lock 2 and wants lock 1. Both wait forever. That circle is a **deadlock**, and the standard prevention is a global lock order: every thread acquires the locks in the same sequence, for example always lock 1 before lock 2. Then the circle cannot form. The Deadlock and livelock chapter covers this fully; here, remember that one lock has no ordering problem and two locks always do.

| | Unsynchronized `+=` | `synchronized` block |
| --- | --- | --- |
| What it is | Load, add, store with no exclusion | One thread at a time on one monitor, whole compound step inside |
| Syntax | `score += 50` on two threads | `synchronized (lock) { score += 50; }` |
| When to use | Only when one thread ever touches the field | A shared counter that must keep every update |
| Speed or memory | No lock object, and the result can be wrong | Contending threads wait in `BLOCKED`; uncontended entry is cheap |
| Common pitfall | Treating one lucky `100` as proof | Synchronizing on two different objects |

Which one should you pick? For a shared `+=`, use `synchronized` on one shared object, with the read and the write inside the same block. Skip the lock only when the field is confined to one thread.

### Production trade-offs

A lock buys correctness and costs waiting: while one thread holds the monitor, others park in `BLOCKED`, so a long critical section serializes your program. Keep the block small: update the shared fields inside, do slow work like network calls outside. Finer locks, one per counter instead of one global lock, reduce waiting but add lock-ordering risk. Start with one lock per piece of shared state and split only when contention is measured, not guessed.

### Failure modes and mitigations

| Failure | What happens | Mitigation |
| --- | --- | --- |
| Lost update | Both threads read the old value; one write erases the other | Put the whole read-modify-write in one `synchronized` block on one object |
| Two lock objects | Threads never block each other; the race remains | Share one `static final` lock object for one piece of state |
| Read outside the block | Both reads see the old value before either store | Move the read inside the same block as the write |
| `volatile` counter with `++` | Latest value is visible, but increments still collide | Use a lock here; atomic classes come in the Atomics chapter |
| Opposite lock order | Two threads wait on each other forever | Acquire multiple locks in one global order everywhere |

## Example

Both reads keep `0`. The second store writes `50` from that same `0`. Guess the last line. This trace runs on one thread, so the number is the same on every run.

```java LostUpdateSim.java run
public class LostUpdateSim {
    public static void main(String[] args) {
        // both reads keep 0, so the second write leaves 50
        int score = 0;
        int readA = score;
        int readB = score;
        score = readA + 50;
        score = readB + 50;
        System.out.println(score);
    }
}
```

**Expected output**

```output
50
```

`readA` and `readB` are both `0`. The first store writes `0 + 50 = 50`. The second store writes `0 + 50 = 50` again and erases the first update. The expected `100` is never built. A real race runs these steps on two threads and luck can still leave `100`; this file removes the luck so you see the steps.

Both threads add `50` inside one monitor. `main` joins both, then prints. Guess the line.

```java LockedAdds.java run
public class LockedAdds {
    static int score = 0;
    static final Object lock = new Object();
    public static void main(String[] args) throws Exception {
        // both adds take the same monitor, then both joins happen before the print
        Thread a = new Thread(() -> { synchronized (lock) { score += 50; } });
        Thread b = new Thread(() -> { synchronized (lock) { score += 50; } });
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(score);
    }
}
```

**Expected output**

```output
100
```

The thread that takes the monitor first reads `0`, writes `50`, and releases the lock. The other thread then takes the same monitor, reads `50` because the unlock happens-before its lock, and writes `100`. Both joins happen before the print, so `100` is visible to `main`. Which thread entered first does not change the total: `50 + 50 = 100` either way.

### Dry run

Trace `LockedAdds` in the order where thread `b` wins the monitor first. `b` locks `lock`, loads `score` as `0`, stores `50`, and unlocks. Thread `a`, which was `BLOCKED` on the same monitor, now locks it; the unlock-to-lock edge makes `b`'s `50` visible, so `a` loads `50` and stores `100`. Both threads end, both joins return, and only then does `main` print. Swap `a` and `b` and every value is identical, because the monitor forces the two compound steps to run one after the other, never interleaved.

Try it yourself. In `LockedAdds`, give thread `b` a fresh `new Object()` instead of `lock`. Is `100` still certain?

:::answer
No. Two objects are two monitors, so neither thread blocks the other. Both can load `0` and both can store `50`, leaving `50`. Exclusion exists only on the one object both blocks share, which is why the sample keeps a single `static final` lock.
:::

## Common mistakes

- Treating one run that prints `100` as proof the race is gone. Luck is not a happens-before edge.
- Synchronizing on two different objects and expecting one door. Identity is the lock.
- Leaving the read outside the block and locking only the store. Both reads can still see the old value.
- Marking the counter `volatile` and expecting `count++` to be safe. Visibility is not atomicity.
- Treating `synchronized` as `join()`. The lock excludes other threads; `join()` waits for one thread to finish.
- Treating the instance lock and the class lock as one lock. `this` and the `Class` object are different monitors.

## Summary

- **Three steps.** `score += 50` is load, add, store, so two threads can both read the old value and one update is lost.
- **Fixed trace.** When both reads keep `0`, the result is `50`, not `100`; a lucky race printing `100` proves nothing.
- **One monitor.** `synchronized` locks one object's monitor, and a second object is a second, unrelated lock.
- **Happens-before.** An unlock happens-before the next lock of the same monitor, so the next thread sees the previous writes.
- **Whole step inside.** The read and the write belong in the same block, and `volatile` alone does not fix a compound update.

The next chapter is wait and notify. There a thread releases the lock and sleeps until a condition becomes true.

## Practice

1. A balance starts at `200`. Two threads each run `balance -= 30` with no lock, and both read `200` before either writes. What is the final balance, and what should it be?

:::answer
The final balance is `170`, because both threads compute `200 - 30 = 170` and the second store overwrites the first. It should be `140`, which is `200 - 30 - 30`. One withdrawal of `30` is lost. This is the same lost update as `LostUpdateSim`, with subtraction instead of addition.
:::

2. The balance is `200`. Thread A adds `30` and thread B adds `40`, each inside `synchronized (lock)` on the same object, and `main` joins both before printing. What prints, whichever thread goes first?

:::answer
It prints `270`, because `200 + 30 + 40 = 270`. The monitor serializes the two compound steps: the first thread writes `230` or `240`, the unlock makes that visible to the second thread's lock, and the second thread adds the remaining amount. The joins make the final value visible to `main`.
:::

## Interview Q&A

:::qa
What is a lost update?
---
Two threads read the same old value, compute from it, and one store overwrites the other, so one update disappears. A single `int` write is atomic and never tears. The compound read-modify-write is what splits.
:::

:::qa
What does synchronized actually lock?
---
It locks the monitor of one specific object, chosen by identity, not by variable name or type. An instance method locks `this` and a static method locks the `Class` object, so those two do not exclude each other. Two different lock objects give no exclusion at all.
:::

:::qa
Does volatile make count++ thread-safe?
---
No. `volatile` gives visibility: a write happens-before a later read, so readers see the latest value. But `count++` is still load, add, store, so two threads can read the same value and one increment is lost. A compound update needs a lock or an atomic class.
:::

:::qa
What is reentrancy, and what memory guarantee does a monitor give?
---
A thread holding a monitor can re-enter `synchronized` on the same object without blocking on itself; other threads wait until the outermost block exits. For memory, an unlock happens-before every later lock of that same monitor, so writes inside the block are visible to the next thread that enters.
:::

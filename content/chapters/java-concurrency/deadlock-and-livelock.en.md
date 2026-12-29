---
title: "Deadlock and livelock"
slug: deadlock-and-livelock
section: java-concurrency
description: "Deadlock is a circle of waits. One lock order breaks it. In livelock the threads keep moving and the work does not move forward."
tags: ["deadlock", "livelock", "lock-order"]
code: java
template: concept
interview:
  prompt: "Two transfer threads lock account A then B and B then A, and the service hangs forever; a tryLock retry version keeps both threads busy but no transfer completes. In 90 seconds: name both failures and fix them."
  junior: "This is deadlock because threads are stuck, and adding tryLock with immediate retry will solve it. If threads keep retrying they will eventually get both locks, and JDK will detect cycle and release one lock automatically."
  senior: "The hang is deadlock, a circle of waits needing mutual exclusion, hold-and-wait, no preemption, and circular wait; the JDK does not order locks for you. I impose one global order by account id, so every thread takes first then second, and never call a listener I do not control while holding a lock. tryLock breaks hold-and-wait by releasing the first lock, but immediate retry in step creates livelock, running without progress, so retries need timeout, random backoff, and a bound. I find a live one via jstack or ThreadMXBean.findDeadlockedThreads, checking the 2 lock owners."
---

## Why it matters

Think of two people in a narrow corridor, each holding a door the other person must pass through. Neither can move forward, and simply stepping aside again and again can also fail if both keep mirroring each other. The first stuck pattern is deadlock; the second, busy but progress-free, is livelock.

When two threads acquire two locks in opposite orders, they can end up waiting on each other forever so `join()` never returns. A build would hang on that code, which is why the reversed order is explained here rather than executed. Interviewers ask you to name the cycle, explain lock ordering, and contrast deadlock with livelock. Where you'll see this in a real job: two services lock pairs of accounts during transfers, so every request must acquire account locks in one consistent order to keep the queue from freezing permanently.

## Definition

Picture two trucks on a one-lane bridge, each already halfway across. Neither can go forward and neither will reverse. Locks deadlock the same way when each thread holds what the other needs.

A **deadlock** is a cycle of waits where each thread holds a lock the next thread needs, and no `unlock` can run because each thread is blocked waiting for the next lock—in English, a **circular wait**. Enforcing one fixed acquisition order—always locking `first` before `second`—breaks that cycle because no thread ever waits on an earlier lock while holding a later one. For example, when both threads follow that order and each adds `50`, `main` prints `100` after both `join()` calls.

## How it works

### The circle appears when the order is reversed

Suppose Thread A holds `first` and waits for `second`, while Thread B holds `second` and waits for `first`. Because both are stuck inside their outer `synchronized` blocks, neither thread can finish and release its first lock, and `join()` waits forever. The JDK does not automatically impose an order on two objects you created with `new`—you must define that order and follow it everywhere. In `SameLockOrder`, both threads lock `first` and then `second`: if one thread already holds `first`, the other waits on `first` until the first thread acquires `second`, adds `50`, exits both blocks, and releases both locks.

The reversed nesting (`second` outside `first`) is intentionally omitted from the runnable code because it would deadlock and hang the build.

### Four conditions, one practical break

Four conditions must all hold for a deadlock to occur: **mutual exclusion** (one thread holds a lock at a time), **hold and wait** (a thread holds one lock while waiting for another), **no preemption** (no outside thread can forcibly take the lock away), and **circular wait** (each thread waits for a lock held by the next). Taking locks in a single global order breaks circular wait because no thread ever holds a later lock while waiting for an earlier one. Using `tryLock()` can break hold-and-wait by releasing the first lock if the second is unavailable—though if two threads keep backing off and retrying in sync, that turns into a livelock (not run here because its termination depends on timing).

Nested `synchronized` blocks always release in reverse order when exiting: `second` is released first, then `first`, and both threads follow that same exit order. Reentrancy does not create a deadlock here because the same thread can re-acquire `first`; a deadlock cycle requires at least two threads.

### Livelock keeps moving and does not move forward

In a **livelock**, threads are not parked or blocked—they keep running and stepping aside in response to each other, keeping the CPU core busy while the shared work never progresses. `PoliteOnce` models this on a single thread: both yield flags start `true`, one step aside is counted, `aYields` is flipped to `false`, and execution reaches `done`. If `aYields` stayed `true` inside a loop, the aside count would climb forever and `done` would never print.

**Starvation** is a third failure mode, where a thread stays runnable or waiting while other threads repeatedly grab the lock ahead of it; a fair `ReentrantLock` helps reduce starvation. Put simply: deadlock is waiting forever, livelock is motion without progress, and starvation is one thread being left behind while others move forward.

| | Deadlock | Livelock | Starvation |
| --- | --- | --- | --- |
| What it is | A circle of waits, no unlock runs | Threads keep stepping aside | One thread keeps losing the lock |
| Syntax | A reversed `synchronized` nest | Both flags yield forever | Unfair lock, busy contenders |
| When to use | Never; keep one lock order | Step aside once, with backoff | A fair lock can reduce it |
| Speed or memory | Threads parked, `join` never returns | Core stays busy, no progress | Others progress, one waits |
| Common pitfall | Leaving lock order to chance | A polite retry with no stop | Assuming waiting means fairness |

Which one should you pick? When there are two locks, every thread takes `first`, then `second`. When you step aside, do it once and set the flag false, so `done` can arrive.

### Finding one, and breaking one in real code

A hung process is diagnosed, not guessed at. A thread dump from `jstack` shows each thread, the lock it holds, and the lock it waits for, so the circle is visible by name. In code, `ThreadMXBean.findDeadlockedThreads()` reports the ids of threads in a monitor or ownable-synchronizer cycle, which a health check can log. Neither tool fixes anything; they tell you which two orders collided.

Prevention has more than one lever. Order locks by a stable key, such as account id, so opposite-direction transfers still lock in the same sequence. If ids can be equal, that tie needs its own rule, because identity hash codes are not guaranteed unique. Or use `tryLock` with a timeout: if the second lock does not arrive, release the first, wait a short random time, and retry. The random part matters, because two threads retrying in lockstep is exactly the livelock above. Shorter lock scope helps too: never call code you do not control, such as a listener, while holding a lock, because that code may try to take locks of its own.

## Example

Both threads lock `first` and then `second`, add `50`, and `main` prints. Guess the line. The reversed order does not run.

```java SameLockOrder.java run
public class SameLockOrder {
    static final Object first = new Object();
    static final Object second = new Object();
    static int score = 0;
    public static void main(String[] args) throws Exception {
        // both threads lock first, then second, so the adds can finish
        Thread a = new Thread(() -> add(50));
        Thread b = new Thread(() -> add(50));
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(score);
    }
    static void add(int n) {
        synchronized (first) {
            synchronized (second) {
                score += n;
            }
        }
    }
}
```

**Expected output**

```output
100
```

The thread that takes `first` first also takes `second`, adds `50`, and leaves both blocks. The other thread then takes `first`. No thread waits for `first` while holding `second`. After both joins, `100` is visible. The reversed nest is not written in this method.

The picture counts one aside, stops the yield, and prints `done`. Guess both lines.

```java PoliteOnce.java run
public class PoliteOnce {
    public static void main(String[] args) {
        // one step aside, then stop yielding so the work can finish
        boolean aYields = true;
        boolean bYields = true;
        int asides = 0;
        if (aYields && bYields) {
            asides += 1;
            aYields = false;
        }
        System.out.println("aside " + asides);
        System.out.println("done");
    }
}
```

**Expected output**

```output
aside 1
done
```

`asides` becomes `1` and `aYields` becomes false. The next line is `done`. These are not two threads. This is the story with the repeating yield removed. Leaving the flags true and adding a loop would be a livelock. The file does not run that.

Two transfers run in opposite directions, 30 one way and 10 back. Guess both lines.

```java OrderedTransfer.java run
public class OrderedTransfer {
    static class Account {
        final int id;
        int balance;
        Account(int id, int balance) { this.id = id; this.balance = balance; }
    }
    static void transfer(Account from, Account to, int amount) {
        Account first = from.id < to.id ? from : to;
        Account second = first == from ? to : from;
        synchronized (first) {
            synchronized (second) {
                from.balance -= amount;
                to.balance += amount;
            }
        }
    }
    public static void main(String[] args) throws Exception {
        // both directions lock the lower id first
        Account a = new Account(1, 100);
        Account b = new Account(2, 100);
        Thread t1 = new Thread(() -> transfer(a, b, 30));
        Thread t2 = new Thread(() -> transfer(b, a, 10));
        t1.start();
        t2.start();
        t1.join();
        t2.join();
        System.out.println(a.balance);
        System.out.println(b.balance);
    }
}
```

**Expected output**

```output
80
120
```

Both calls lock account `1` before account `2`, even though the money moves opposite ways, so no circle can form. The balances are 100 - 30 + 10 = 80 and 100 + 30 - 10 = 120, whichever transfer runs first.

Try it yourself. One copy of `add` locks `first` inside `second`, and the other copy keeps the original order. What happens to `join`?

:::answer
That can deadlock. One thread holds `second` and waits for `first`, and the other holds `first` and waits for `second`. Neither `join` returns. That is why the sample keeps one order for both threads and does not run the reversed nest.
:::

## Common mistakes

- Running the reversed lock order in a test. `join` does not return and the run sticks.
- Assuming the JDK will order the two objects you created. You write the order.
- Calling livelock a deadlock. Deadlock parks. Livelock keeps running and does not finish.
- A polite retry with no bound. If the flag stays true, the aside does not stop.

- Calling a listener or other code you do not control while holding a lock. It may reach for a lock you cannot see.

- Retrying `tryLock` immediately and in step with the other thread. Add a timeout and a random backoff, or deadlock becomes livelock.

## Summary

- **Circle.** In a deadlock each thread holds the lock the next one wants, and unlock does not run.
- **One order.** `SameLockOrder` locks `first` and then `second`, so it prints `100`.
- **Do not run it.** The reversed nest is not executed in this chapter, because `join` would not come back.
- **Livelock.** The threads keep stepping aside and the shared step never happens. `PoliteOnce` prints `done` after one aside.
- **Starvation.** One thread stays behind while others keep taking the lock. That schedule does not run here.

The next chapter is Virtual threads and CompletableFuture. There a cheap worker is for blocking work, and a future connects to the next calculation.

## Practice

1. Account `1` holds `200` and account `2` holds `50`. One thread transfers 70 from `1` to `2`; another transfers 20 from `2` to `1`. Both lock the lower id first. What are the final balances, and why can they not deadlock?

:::answer
Account `1` ends at 200 - 70 + 20 = 150 and account `2` at 50 + 70 - 20 = 100. Both threads take lock `1` before lock `2`, so the loser waits holding nothing and no circle forms.
:::

2. Two threads use `tryLock`: each grabs one lock, fails on the second, releases, and retries after exactly the same fixed delay. Work never finishes, but both threads are running. Name the failure and give the fix.

:::answer
That is livelock: motion without progress, because the retries stay in step. The fix is a random backoff, or better, one global lock order so the retry is not needed at all.
:::

## Interview Q&A

:::qa
What is a deadlock?
---
It is a circle of waits. Each thread holds the lock the next thread wants, and unlock is stuck inside the call that asks for the next lock. `join` does not return. The JDK does not order the two objects you created. You choose one order and every thread follows it.
:::

:::qa
How does lock order break the circle?
---
Every thread locks `first`, then `second`. No thread waits for an earlier lock while holding a later one. `SameLockOrder` does this, both adds reach `100`, and both joins happen before the print. The reversed nest does not run in this file.
:::

:::qa
How is livelock different from deadlock?
---
In a deadlock the threads are parked and waiting. In a livelock the threads keep running, each one steps aside because of the other, and the shared step never happens. `PoliteOnce` counts one aside, sets the flag false, and prints `done`. A loop that yields forever does not run here.
:::

:::qa
Why can tryLock remove a deadlock and still create a livelock?
---
`tryLock` can release the first lock when the second is not available, so hold-and-wait breaks. If both threads keep releasing and trying again, the work does not move forward. That is a livelock. The sample in this chapter keeps a fixed order and does not run that retry loop.
:::

:::qa
How do you find a deadlock in a running process?
---
Take a thread dump with `jstack` and read which lock each thread holds and which it waits for; the cycle shows up by name. In code, `ThreadMXBean.findDeadlockedThreads()` returns the thread ids in the cycle for a health check to log. Then fix the cause, usually by imposing one lock order everywhere.
:::

Say it in the interview: "Deadlock needs mutual exclusion, hold-and-wait, no preemption, and a circular wait; one global lock order breaks the circle. Livelock keeps moving without progress, so retries need random backoff. I find a live one from a thread dump, not by guessing."

---
title: "Profiling"
slug: profiling
section: java-core
description: "Use jps, jcmd, JFR, and async-profiler (asprof) to capture CPU flame graphs and heap dumps from live JVM processes."
tags: ["profiler", "jfr", "jcmd"]
code: none
template: concept
interview:
  prompt: "Production CPU is pegged and heap keeps growing. In 90 seconds: which tools do you reach for first, and how do you tell a CPU hotspot from a memory leak?"
  junior: "Restart with more heap and add logs to find slow method. Use jps to see process and maybe take heap dump. Flame graph shows memory and heap dump shows CPU, so check both."
  senior: "First jps/jcmd to get the real pid and Thread.print to see what threads are doing, then JFR or async-profiler for a CPU flame graph: wide frames are where samples burn, e.g. one method taking 60% width. For growth, a heap dump shows retained objects and dominators, not CPU. Trade-off: heap dumps pause and are huge, so capture one deliberately, and never guess or just raise heap, which only delays an OutOfMemoryError."
---

## Why it matters

If a program is slow, guessing is wrong. We start making one loop fast, and the real time is going in some other method. Profiling measures and tells where time and memory are really being spent. First measure, then fix.

### First, these 3 things

- A method is a named part of code that does one work.
- A loop runs one work again and again.
- The heap is the memory where objects stay.

## Definition

Profiling means measuring a running program. A profiler is the tool that measures. It tells which method takes how much CPU time and what is filled in memory. CPU means the processor, which does calculation. A hotspot is the method where the most time is going.

## How it works

First step: find the right process. Process means a running program. `jps` gives the list of running Java programs and their pid. Pid is the process's number. Then `jcmd <pid> Thread.print` tells what every thread is doing right now. A thread is a separate running part of the program. If very many threads are seen stuck at the same place, that is the problem.

For CPU, a flame graph is made. A flame graph is a picture in which every method is a strip; the wider the strip, the more the time. The strip that is widest, that is the hotspot. This graph is made from JFR or async-profiler. JFR means Java Flight Recorder, the measuring tool inside the JVM. The command is something like: `jcmd <pid> JFR.start`, then `jcmd <pid> JFR.dump`. async-profiler's command is `asprof`.

For memory, a heap dump is taken: `jcmd <pid> GC.heap_dump heap.hprof`. A heap dump is a picture of memory: which objects are holding how much place. The object that holds the most place is called a dominator. Note: while taking a heap dump, the program stops for some time and the file is very big. So take it thoughtfully, not again and again.

A CPU hotspot and a memory leak are different. Leak means memory keeps filling and does not become empty. If CPU is high, see the flame graph. If the heap keeps growing, see the heap dump. Only making the heap bigger is not a cure; it only brings `OutOfMemoryError` late.

If the speed of a small method has to be measured, a `System.nanoTime()` loop gives a wrong answer, because the JVM warms code and makes it fast. For this work there is JMH, which measures in the right way. The program below shows one thinking of a profiler: counting samples. A sample means a picture of one moment, where the program was at that time. The method whose samples are the most, time is going there only.

The difference at a glance:

| Problem | What to see | What is known from it |
|---|---|---|
| CPU is high | The flame graph from JFR or async-profiler | The method with the widest strip is the hotspot; time is going there |
| The heap keeps growing | A heap dump | Which objects are holding the most place, meaning who the dominator is |
| Threads look stuck | `Thread.print` from `jcmd` | What every thread is doing right now and where it is stuck |
| The speed of a small method has to be measured | JMH | The right measure is got; a `System.nanoTime()` loop can give a wrong answer because of the warmed JVM |

:::check
Q: Why should a profiler be run before optimizing code?
- [x] By guessing, the wrong place can be fixed; a profiler shows the real hotspot
- [ ] A profiler itself makes code fast
- [ ] Without a profiler, Java does not run
Why: By measuring, it is known where time is really going; a guess is often wrong.
:::

## Example

Now look at the small program. It is counting in five samples how many times `Fee.add` came. A profiler also finds the hotspot by counting like this.

```java SampleCountDemo.java run
public class SampleCountDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        String[] samples = {"Fee.add", "Db.query", "Fee.add", "Fee.add", "Json.write"};
        int count = 0;
        for (String sample : samples) {
            if (sample.equals("Fee.add")) {
                count++;
            }
        }
        System.out.println("Fee.add samples=" + count);
        System.out.println("total=" + samples.length);
    }
}
```

```output
Fee.add samples=3
total=5
```

What each line means:

- `String[] samples = {"Fee.add", "Db.query", "Fee.add", "Fee.add", "Json.write"};` — there are five samples. Every sample tells in which method the program was at that moment.
- `int count = 0;` — the count started from `0`.
- `for (String sample : samples) {` — every sample came one by one.
- `if (sample.equals("Fee.add")) { count++; }` — if the sample is `Fee.add`, the count increased by one.
- `System.out.println("Fee.add samples=" + count);` — `Fee.add` came three times, so `Fee.add samples=3` was printed.
- `System.out.println("total=" + samples.length);` — total samples are five, so `total=5` was printed.

:::check
Q: For measuring the speed of a small method, why is JMH used in place of a `System.nanoTime()` loop?
- [ ] JMH is colourful
- [x] From JVM warmup and code removal, an ordinary loop gives a wrong answer; JMH measures correctly
- [ ] `nanoTime` is not in Java at all
Why: JMH handles effects like warmup and dead code and gives a correct measurement.
:::

## Common mistakes

- Optimizing by guessing. First run a profiler, then fix the hotspot.
- Thinking a flame graph is memory and a heap dump is CPU. It is reversed: flame graph CPU, heap dump memory.
- Hiding a leak by making the heap bigger. `OutOfMemoryError` will only come late.
- Taking heap dumps again and again in production. The program stops and the file is big.
- Running a command on the wrong pid. First catch the right pid from `jps`.

## Summary

- Profiling measures and tells where time and memory are going.
- See the pid from `jps`, and the state of threads from `jcmd <pid> Thread.print`.
- For CPU, the flame graph of JFR or async-profiler; a wide strip means a hotspot.
- For memory, a heap dump; it stops the program, take it thoughtfully.
- For measuring a small method, use JMH, not an ordinary loop.

## Practice

1. Try it yourself: in samples `{"Db.query", "Fee.add", "Db.query"}`, count the samples of `Db.query` and print `Db.query samples=2`.

:::answer
```java CountSamples.java run
public class CountSamples {
    public static void main(String[] args) {
        // khud try wala program
        String[] samples = {"Db.query", "Fee.add", "Db.query"};
        int count = 0;
        for (String sample : samples) {
            if (sample.equals("Db.query")) {
                count++;
            }
        }
        System.out.println("Db.query samples=" + count);
    }
}
```

```output
Db.query samples=2
```

`Db.query` came twice, so the count became `2` and `Db.query samples=2` was printed.
:::

:::fix
Task: Fix the reset bug of the sample counter so all samples of `Fee.add` are counted and `Fee.add samples=3` is printed.
Hint: Remove the `count = 0;` line inside the loop. Start the count once before the loop.
Why: In every round, `count = 0` erases the count, so at the end only the effect of the last sample stays.
Expected: Fee.add samples=3
Code:
public class FixProfiling {
  public static void main(String[] args) {
    String[] samples = {"Fee.add", "Db.query", "Fee.add", "Fee.add", "Json.write"};
    int count = 0;
    for (String sample : samples) {
      count = 0;
      if (sample.equals("Fee.add")) {
        count++;
      }
    }
    System.out.println("Fee.add samples=" + count);
  }
}
:::

## Interview Q&A

:::qa
If CPU is high, what will you do first?
---
I will take the pid from `jps`, see `Thread.print`, then make a flame graph from JFR or async-profiler and find the hotspot with the wide strip.
:::

:::qa
What is the difference between a flame graph and a heap dump?
---
A flame graph shows CPU time. A heap dump shows memory: which objects are holding how much place.
:::

:::qa
If the heap keeps growing, should we make the heap bigger?
---
No. That will only bring the error late. Take a heap dump and see which object is holding memory, then fix the leak.
:::

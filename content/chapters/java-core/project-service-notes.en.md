---
title: "Project: Service notes"
slug: project-service-notes
section: java-core
description: A record is written to a file and read back. Two threads add to one locked counter. The print waits until both have finished.
tags: [project, records, files, threads]
template: concept
interview:
  prompt: "A record is saved to file and read back, two threads add to one counter, and print must wait for both. In 90 seconds: what makes the total correct every run?"
  junior: "Write record to file and read it. Start two threads incrementing counter; synchronized maybe needed. Print after start calls, threads are fast so total should be complete."
  senior: "Persist the record with try-with-resources and read it back to prove round-trip, using a relative path consciously. The counter increment is read-modify-write, so guard it with synchronized or AtomicInteger; unsynchronized, 2 threads x 10000 can lose updates and print under 20000. join() both threads before printing, otherwise main races ahead. Trade-off: a lock is simple and fine here; atomics scale better under contention."
---

## Why it matters

In real work, one feature does not run alone. Keep data in a record, save it in a file, read it back, and if two threads increase one counter, the count should not go wrong. This project joins all three together.

### First, these 3 things

- A record only holds data. The value does not change.
- `Files.writeString` writes text in a file. `Files.readString` reads text from a file.
- Thread means a separate path of work. Two threads can run together.

## Definition

This project does three works. First, writing the `Note` record in a file and reading it back. Second, adding `10000 + 10000` in one counter from two threads. Third, printing the total only after both threads finish.

## How it works

A record does not go directly into a file. First make it one line of text, like `Meera,40`. Then write with `Files.writeString` and read back with `Files.readString`. If what was written comes back, understand that both save and read are right. This is called a round-trip.

Do not write the fixed path of your own laptop for the file. It will not work on another machine. Here a temporary file is made with `Files.createTempFile`. Temporary means for some time. After the work, it is removed with `Files.deleteIfExists`.

In the counter, `total++` is not one work, it is three works: read the value, add one, keep it back. If two threads do this together, one can erase the addition of the other. The total can come less than `20000`. This mess is called a race condition.

`synchronized` stops this mess. At one time, only one thread will go inside `add()`. The other will wait outside. The count will come right every time.

`start()` runs the thread, but `main` does not stop; it moves ahead. Before printing, put `join()`. `join()` means: wait until this thread finishes. Only after putting `join()` on both is the total fixed.

Returning `Optional<Note>` on searching a note is also part of this project. `Optional` means value may be found or may not be found; both states are clearly seen. The caller has to handle both states; a crash on `null` does not happen.

:::check
Q: In the Service Notes project, why model `Note` as a `record` and `NoteFilter` as a `sealed interface`?
- [ ] It eliminates disk usage
- [x] `Note` stays immutable and `switch` over filters is compiler-checked for exhaustiveness
- [ ] It speeds up network calls
Why: Records give concise immutable data, and sealed hierarchies let the compiler verify every filter branch is handled.
:::

| Work | How it happens | Why |
| --- | --- | --- |
| Saving a note | One line is written with `Files.writeString` | Text goes into the file |
| Reading the note back | It is read with `Files.readString` | The round-trip is checked |
| Counting | `synchronized add()` | One thread at a time, no count is lost |
| Waiting for threads | `join()` on both | Both threads finish before printing |

## Example

Now look at the full program. First `Meera,40` came back from the file, then the total `20000` printed. Every time this same output will come.

```java ServiceNotes.java run
import java.nio.file.Files;
import java.nio.file.Path;

public class ServiceNotes {
    record Note(String name, int fee) {
    }

    static class Counter {
        private int total;

        synchronized void add() {
            total++;
        }

        int total() {
            return total;
        }
    }

    public static void main(String[] args) throws Exception {
        // pehle file round-trip, phir synchronized ginti
        Note note = new Note("Meera", 40);
        Path file = Files.createTempFile("notes-", ".txt");
        Files.writeString(file, note.name() + "," + note.fee());
        System.out.println(Files.readString(file));
        Files.deleteIfExists(file);

        Counter counter = new Counter();
        Thread first = new Thread(() -> {
            for (int i = 0; i < 10000; i++) {
                counter.add();
            }
        });
        Thread second = new Thread(() -> {
            for (int i = 0; i < 10000; i++) {
                counter.add();
            }
        });
        first.start();
        second.start();
        first.join();
        second.join();
        System.out.println(counter.total());
    }
}
```

```output
Meera,40
20000
```

What each line means:

- `import java.nio.file.Files;` and `import java.nio.file.Path;` — the file classes are brought.
- `record Note(String name, int fee) {` — the note's data. Name and fee; the value will not change.
- `static class Counter {` — the class that keeps the count.
- `private int total;` — the total will not change directly from outside.
- `synchronized void add() { total++; }` — at one time, only one thread will go inside. The count will not go wrong.
- `Note note = new Note("Meera", 40);` — the note is made.
- `Path file = Files.createTempFile("notes-", ".txt");` — a temporary file is made.
- `Files.writeString(file, note.name() + "," + note.fee());` — `Meera,40` was written in the file.
- `System.out.println(Files.readString(file));` — reading the file, `Meera,40` printed.
- `Files.deleteIfExists(file);` — the temporary file was removed.
- `Thread first = new Thread(() -> { ... });` — the first thread is made. It will do `counter.add()` `10000` times.
- `Thread second = new Thread(() -> { ... });` — the second thread will also add `10000` times.
- `first.start(); second.start();` — both threads ran. `main` moved ahead.
- `first.join(); second.join();` — `main` waited, until both finish.
- `System.out.println(counter.total());` — the total `20000` printed. `10000 + 10000`; not even one count was lost.

:::check
Q: Why return `Optional<Note>` from a note lookup method in Service Notes?
- [ ] So lookup always throws an exception
- [x] To make "not found" explicit in the return type and avoid `null` checks being forgotten
- [ ] To return multiple notes
Why: `Optional` forces callers to handle absence cleanly instead of risking a `NullPointerException`.
:::

## Common mistakes

- Not putting `join()`. `main` will move ahead and print half the total.
- Not putting `synchronized`. Two threads will erase each other's count; the total will come less.
- Writing the fixed file path of your laptop. On another machine, the file will not be found.
- Running a thread with `run()`. `run()` is a normal method; a new thread is not made. Use `start()`.

## Summary

- Make the record into text, write it in a file, read it back and check.
- Do not keep the file path dependent on the machine.
- `total++` is three works. From two threads, a race condition happens.
- `synchronized` gives one thread inside at one time.
- Before printing, put `join()` on both threads.

## Practice

1. Try it yourself: keep your name and fee in the `Note` record. Write it in a file, read it back and print, remove the file.

:::answer
```java MyServiceNotes.java run
import java.nio.file.Files;
import java.nio.file.Path;

public class MyServiceNotes {
    record Note(String name, int fee) {
    }

    public static void main(String[] args) throws Exception {
        // khud try: note file me likh kar wapas padho
        Note note = new Note("Ravi", 50);
        Path file = Files.createTempFile("notes-", ".txt");
        Files.writeString(file, note.name() + "," + note.fee());
        System.out.println(Files.readString(file));
        Files.deleteIfExists(file);
    }
}
```

```output
Ravi,50
```

What was written came back: `Ravi,50`. Both save and read are right.
:::

:::fix
Task: Fix the race where `main` reads the note file before the `saver` thread finishes writing so `Meera,40` prints.
Hint: Call `saver.join();` right after `saver.start();` so `main` waits until the write completes.
Why: `start()` only schedules the worker thread; without `join()`, `main` reads the empty temp file before `writeString` runs.
Expected: Meera,40
Code:
import java.nio.file.Files;
import java.nio.file.Path;

public class FixServiceNotes {
  record Note(String name, int fee) {}

  public static void main(String[] args) throws Exception {
    Path file = Files.createTempFile("notes-", ".txt");
    Note note = new Note("Meera", 40);
    Thread saver = new Thread(() -> {
      try {
        Thread.sleep(40);
        Files.writeString(file, note.name() + "," + note.fee());
      } catch (Exception ignored) {
      }
    });
    saver.start();
    System.out.println(Files.readString(file).strip());
    Files.deleteIfExists(file);
  }
}
:::

## Interview Q&A

:::qa
Why does the total come `20000` every time?
---
`synchronized` gives one thread in `add()` at one time, so no count is lost. And printing happens only after `join()`.
:::

:::qa
If `join()` is not put, what will happen?
---
`main` will move ahead and half the total can print, because the threads will still be running.
:::

:::qa
Why was it written in a file and read back?
---
To check that what was saved comes back. This is called a round-trip. If the same line comes back, both writing and reading are working right.
:::

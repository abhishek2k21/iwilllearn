---
title: File I/O
slug: file-io
section: java-core
description: Path references a file location, Files reads and writes small text files, and BufferedReader streams large files line by line.
tags: [path, files, bufferedreader]
template: concept
interview:
  prompt: "Reading a 500 MB log with Files.readString fills the heap, file handles leak when an exception is thrown, and Path.of on a missing file does not error. In 90 seconds: explain the right tool for each job."
  junior: "readString is simplest API so use it for all files, heap can be increased. Path.of should check file exists, maybe we need to call it two times. Closing file manually in finally is enough, leak is operating system problem."
  senior: "Path.of only builds a location and never touches disk, so a missing file errors when Files actually reads it. Files.readString loads the whole file, fine for a small config, but a 500 MB log needs BufferedReader streaming line by line so memory tracks one line, not the file. try-with-resources closes the handle on exception or early return, and I pass UTF-8 explicitly instead of the platform charset. Trade-off: streaming is more code than one readString call, but it is O(line) instead of O(file) memory. New code uses Path and Files, not legacy File and its silent boolean failures."
---

## Why it matters

Data kept in a variable is erased as soon as the program closes. Data written in a file stays saved. That is why notes, logs, and reports are written in files. File I/O means writing in a file and reading from a file.

### First, these 3 things

- `List` keeps values one after another. `size()` gives the count, `get(0)` the first value.
- Exception means a mistake that came in the middle of the program, like a file not being found. By writing `throws Exception`, the method says: if a mistake comes, I will send it up.
- `import` brings a class of another package.

## Definition

`Path` is the address of a file, like a home address. `Files` is the class that actually writes and reads a file. Making an address and making a file are different things. `Path.of("note.txt")` only makes an address, it does not make a file.

## How it works

For a small file, `Files` has direct methods:

| Method | Work |
| --- | --- |
| `Files.writeString(path, text)` | Write the full text in the file |
| `Files.readString(path)` | Read the full file in one string |
| `Files.readAllLines(path)` | Every line is one value of a list |
| `Files.exists(path)` | Whether the file is there or not |
| `Files.deleteIfExists(path)` | If the file is there, remove it |

`writeString` erases the old text and writes new. If the file is not there, it makes it.

For a big file, do not bring the full file into memory. If you read a 500 MB log file with `readString`, memory will fill up. Read a big file line by line with `BufferedReader`. At one time, only one line stays in memory.

If you open a file, also close it. `try-with-resources` closes the file itself, even if a mistake comes:

```java
try (BufferedReader reader = Files.newBufferedReader(path)) {
    String line = reader.readLine();
}
```

For text, always keep `UTF-8`. `writeString` and `readString` themselves use UTF-8. On every computer, the same result will be found.

:::check
Q: On writing `Path p = Path.of("missing.txt");`, what will happen, when the file is not there at all?
- [ ] An error will come at once
- [x] Nothing, only an address is made
- [ ] An empty file will be made
Why: `Path.of` only makes an address, it does not touch the disk. An error comes when `Files` actually reads the file.
:::

## Example

Now look at the full program. A temp file was made, written, read, then removed. Temp file means a file made for some time.

```java FileDemo.java run
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public class FileDemo {
    public static void main(String[] args) throws Exception {
        // chhota program, output neeche hai
        Path note = Files.createTempFile("note", ".txt");
        Files.writeString(note, "Java\nSQL\n");
        List<String> lines = Files.readAllLines(note);
        System.out.println(lines.size());
        System.out.println(lines.get(0));
        Files.deleteIfExists(note);
        System.out.println(Files.exists(note));
    }
}
```

```output
2
Java
false
```

What each line means:

- The three `import` lines bring `Files`, `Path`, and `List`.
- `main(...) throws Exception` — a mistake can come in file work, so `throws Exception` is written.
- `Path note = Files.createTempFile("note", ".txt");` — a temp file was made and its address stayed in `note`.
- `Files.writeString(note, "Java\nSQL\n");` — two lines were written in the file: `Java` and `SQL`. `\n` means new line.
- `List<String> lines = Files.readAllLines(note);` — the file was read. Every line became one value of the list.
- `System.out.println(lines.size());` — there are two lines, so `2` printed.
- `System.out.println(lines.get(0));` — the first line is `Java`, that printed.
- `Files.deleteIfExists(note);` — the temp file was removed.
- `System.out.println(Files.exists(note));` — the file is not there now, so `false` printed.

:::check
Q: What is the right way to read a 500 MB log file?
- [ ] `Files.readString`
- [x] Line by line with `BufferedReader`
- [ ] `Files.readAllLines`
Why: `readString` and `readAllLines` bring the full file into memory. `BufferedReader` keeps one line at a time.
:::

## Common mistakes

- Thinking that `Path.of` makes a file. That is only an address. `Files` makes the file.
- Opening a file and not closing it. Use `try-with-resources`; closing will happen itself.
- Reading a big file with `readString`. Memory will fill up. Read line by line.
- Thinking old text will stay with `writeString`. It erases the old and writes new.

## Summary

- `Path` is the address of a file, `Files` does the real work.
- Small file: `writeString`, `readString`, `readAllLines`.
- Big file: line by line with `BufferedReader`.
- `try-with-resources` closes the file itself.
- For text, keep UTF-8.

## Practice

1. Try it yourself: make a temp file, write `"hello"` in it, read with `Files.readString` and print, then remove the file.

:::answer
```java MyFile.java run
import java.nio.file.Files;
import java.nio.file.Path;

public class MyFile {
    public static void main(String[] args) throws Exception {
        // khud try wala program
        Path note = Files.createTempFile("note", ".txt");
        Files.writeString(note, "hello");
        System.out.println(Files.readString(note));
        Files.deleteIfExists(note);
    }
}
```

```output
hello
```

`hello` was written in the file, the same was read and printed. At the end, the temp file was removed.
:::

:::fix
Task: Fix the unclosed `BufferedWriter` bug so the buffered text flushes to disk and `hello` prints.
Hint: Wrap `BufferedWriter` in try-with-resources or call `writer.close();` before `Files.readString(note)`.
Why: `BufferedWriter` holds small writes in an in-memory buffer until flushed or closed, so reading the file early sees zero bytes on disk.
Expected: hello
Code:
import java.io.BufferedWriter;
import java.nio.file.Files;
import java.nio.file.Path;

public class FixUnclosedWriter {
  public static void main(String[] args) throws Exception {
    Path note = Files.createTempFile("note", ".txt");
    BufferedWriter writer = Files.newBufferedWriter(note);
    writer.write("hello");
    String text = Files.readString(note);
    Files.deleteIfExists(note);
    System.out.println(text);
  }
}
:::

## Interview Q&A

:::qa
What is the difference between `Path` and `Files`?
---
`Path` is only the address of a file. It does not touch the disk. `Files` actually writes, reads, and removes a file.
:::

:::qa
Why do we not read a big file with `readString`?
---
`readString` brings the full file into memory. With a big file, memory fills up. `BufferedReader` reads line by line; less memory is used.
:::

:::qa
What does `try-with-resources` do?
---
It closes the file itself. Whether work finishes or a mistake comes in between, in both the file closes.
:::

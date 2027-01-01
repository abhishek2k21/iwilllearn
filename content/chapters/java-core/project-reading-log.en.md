---
title: "Project: Reading log"
slug: project-reading-log
section: java-core
description: Titles are written one per line and read back into a list. The search says yes when the title is there and no when it is not.
tags: [project, files, list]
template: concept
interview:
  prompt: "Titles are written one per line to a file, read back, and searched for yes or no without leaking handles. In 90 seconds: describe the write, read and search flow."
  junior: "Use FileWriter to write titles and BufferedReader to read lines into list. Search with contains. Close files at end of main; if exception comes, program will show error anyway."
  senior: "Write with try-with-resources BufferedWriter, one title per line, then read back the same way into a List<String> so handles close even on IOException. Search with equals-based contains, deciding case sensitivity up front. Trade-off: line-per-title is simple but breaks if a title contains a newline, so real formats need escaping or CSV. Guard relative paths: they resolve against the working directory, not the source folder."
---

## Why it matters

This is a small project. We will write the names of books read in a file. Then read the file and make a list. Then search for one name: if found, `yes`; if not found, `no`. The work of file and list will happen together.

### First, these 3 things

- `Path` is the address of a file. `Files.writeString` writes in a file, `Files.readAllLines` gives every line in a list.
- In a `List`, `size()` gives the count. The for-each loop gives every value one by one.
- To match the letters of a string, `equals` is used, not `==`.

## Definition

Reading log means a list of books read, kept in a file. In every line there is the name of one book. The program does three works: writing, reading, searching.

## How it works

The project has three steps:

| Step | Work | Method |
| --- | --- | --- |
| 1. Write | Every name in one line in the file | `Files.writeString` |
| 2. Read | Every line is one value of a list | `Files.readAllLines` |
| 3. Search | Match every name with `equals` | For-each loop |

Keeping one name in every line is the simplest way. There is one weakness: if there is a new line inside a name, the format will break. For a small project, this is fine.

In searching, `equals` is necessary. A line read from a file is a new `String` object. `==` matches objects, not letters. That is why with `==`, a name will never be found.

If the file is big, read line by line with `BufferedReader` and keep it in `try-with-resources`, so the file closes itself. In this project the file is small, so `readAllLines` is enough.

One more thing: an address with only a name, like `Path.of("books.txt")`, is made from the place where the program runs. Not from the source folder. That is why in this program a temp file is used, which will run everywhere.

:::check
Q: On matching a line read from a file with `line == "Mess"`, what will happen?
- [ ] The name will be found
- [x] The name will not be found, `==` matches objects
- [ ] Compile error
Why: A line read from a file is a new object. To match letters, write `line.equals("Mess")`.
:::

## Example

Now look at the full program. Three names were written, read, then two names were searched.

```java ReadingLog.java run
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public class ReadingLog {
    static String search(List<String> titles, String wanted) {
        for (String title : titles) {
            if (title.equals(wanted)) {
                return "yes";
            }
        }
        return "no";
    }

    public static void main(String[] args) throws Exception {
        // chhota program, output neeche hai
        Path log = Files.createTempFile("books", ".txt");
        Files.writeString(log, "Java\nClean Code\nSQL\n");
        List<String> titles = Files.readAllLines(log);
        System.out.println(titles.size());
        System.out.println(search(titles, "Clean Code"));
        System.out.println(search(titles, "Python"));
        Files.deleteIfExists(log);
    }
}
```

```output
3
yes
no
```

What each line means:

- The three `import` lines bring `Files`, `Path`, and `List`.
- `static String search(List<String> titles, String wanted)` — the searching method. It takes a list and the searched name, gives `yes` or `no`.
- `for (String title : titles)` — every name comes one by one into `title`.
- `if (title.equals(wanted))` — if the letters match, go inside.
- `return "yes";` — the name was found; give `yes` at once and stop.
- `return "no";` — the full list was seen, the name was not found, give `no`.
- `Path log = Files.createTempFile("books", ".txt");` — a temp file was made, the address stayed in `log`.
- `Files.writeString(log, "Java\nClean Code\nSQL\n");` — three names were written, every name in one line.
- `List<String> titles = Files.readAllLines(log);` — the file was read. Three lines, three values.
- `System.out.println(titles.size());` — there are three names, so `3` printed.
- `System.out.println(search(titles, "Clean Code"));` — the name is in the list, so `yes` printed.
- `System.out.println(search(titles, "Python"));` — the name is not in the list, so `no` printed.
- `Files.deleteIfExists(log);` — the temp file was removed.

:::check
Q: In the `search` method, why is there `return "yes"` as soon as the name is found; why not finish the loop?
- [ ] Stopping the loop is wrong
- [x] The name was found; there is no benefit in looking further
- [ ] Without `return`, the program does not run
Why: As soon as the name is found, the answer is sure. Seeing the remaining names is useless work.
:::

## Common mistakes

- Using `==` in matching a name. Always use `equals`.
- Forgetting big-small letters. `"java"` and `"Java"` are different in `equals`. Decide first whether case will match or not.
- Not closing the file. If you use `BufferedReader`, keep it in `try-with-resources`.

## Summary

- One name in every line: writing and reading become simple.
- `writeString` writes, `readAllLines` gives a list.
- Match a name with `equals`, not with `==`.
- On finding the name, `yes`; after the full list, `no`.
- Read a big file line by line; close the file itself.

## Practice

1. Try it yourself: write `"Java\nSQL\n"` in a temp file. Read the list. Print `titles.contains("SQL")`. `contains` itself matches with `equals`.

:::answer
```java MyLog.java run
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public class MyLog {
    public static void main(String[] args) throws Exception {
        // khud try wala program
        Path log = Files.createTempFile("books", ".txt");
        Files.writeString(log, "Java\nSQL\n");
        List<String> titles = Files.readAllLines(log);
        System.out.println(titles.contains("SQL"));
        Files.deleteIfExists(log);
    }
}
```

```output
true
```

`"SQL"` is in the list, so `contains` gave `true`.
:::

:::fix
Task: Fix the `String` comparison bug in the reading log search so finding `"Mess"` prints `yes`.
Hint: `readLine()` allocates a new `String` object; replace `line == "Mess"` with `line.equals("Mess")`.
Why: The `==` operator compares object references rather than characters, so a freshly read line from `BufferedReader` never matches the literal `"Mess"` with `==`.
Expected: yes
Code:
import java.io.BufferedReader;
import java.nio.file.Files;
import java.nio.file.Path;

public class FixTitleSearch {
  public static void main(String[] args) throws Exception {
    Path log = Files.createTempFile("books", ".txt");
    Files.writeString(log, "Java\nMess\n");
    String found = "no";
    try (BufferedReader reader = Files.newBufferedReader(log)) {
      String line;
      while ((line = reader.readLine()) != null) {
        if (line == "Mess") {
          found = "yes";
        }
      }
    }
    Files.deleteIfExists(log);
    System.out.println(found);
  }
}
:::

## Interview Q&A

:::qa
Tell the flow of this project.
---
First, every name was written in one line in the file. Then a list was made with `readAllLines`. Then every name was matched with `equals`: if found, `yes`; if not, `no`.
:::

:::qa
What is the weakness of keeping one name in every line?
---
If there is a new line inside a name, the format will break. In a real program, for this a special format, like CSV, is needed.
:::

:::qa
Why is a name read from a file not found with `==`?
---
A line read from a file is a new `String` object. `==` matches objects, not letters. `equals` matches letters.
:::

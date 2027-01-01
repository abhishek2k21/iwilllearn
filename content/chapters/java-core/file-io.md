---
title: File I/O
slug: file-io
section: java-core
description: Path file location reference karta hai, Files chhoti text files read/write karta hai, aur BufferedReader badi files line-by-line stream karta hai.
tags: [path, files, bufferedreader]
template: concept
interview:
  prompt: "Reading a 500 MB log with Files.readString fills the heap, file handles leak when an exception is thrown, and Path.of on a missing file does not error. In 90 seconds: explain the right tool for each job."
  junior: "readString is simplest API so use it for all files, heap can be increased. Path.of should check file exists, maybe we need to call it two times. Closing file manually in finally is enough, leak is operating system problem."
  senior: "Path.of only builds a location and never touches disk, so a missing file errors when Files actually reads it. Files.readString loads the whole file, fine for a small config, but a 500 MB log needs BufferedReader streaming line by line so memory tracks one line, not the file. try-with-resources closes the handle on exception or early return, and I pass UTF-8 explicitly instead of the platform charset. Trade-off: streaming is more code than one readString call, but it is O(line) instead of O(file) memory. New code uses Path and Files, not legacy File and its silent boolean failures."
---

## Why it matters

Variable me rakha data program band hote hi mit jata hai. File me likha data bacha rehta hai. Isiliye note, log aur report file me likhe jate hain. File I/O matlab file me likhna aur file se padhna.

### Pehle ye 3 baatein

- `List` value ko ek ke baad ek rakhta hai. `size()` ginti deta hai, `get(0)` pehli value.
- Exception matlab program ke beech aayi galti, jaise file na milna. `throws Exception` likhne se method kehta hai: galti aayi to upar bhej dunga.
- `import` dusre package ki class mangata hai.

## Definition

`Path` file ka pata hai, jaise ghar ka address. `Files` woh class hai jo asal me file likhti aur padhti hai. Pata banana aur file banana alag baat hai. `Path.of("note.txt")` sirf pata banata hai, file nahi banata.

## How it works

Chhoti file ke liye `Files` ke seedhe method hain:

| Method | Kaam |
| --- | --- |
| `Files.writeString(path, text)` | Poora text file me likho |
| `Files.readString(path)` | Poori file ek string me padho |
| `Files.readAllLines(path)` | Har line list ki ek value |
| `Files.exists(path)` | File hai ya nahi |
| `Files.deleteIfExists(path)` | File hai to hata do |

`writeString` purana text mita kar naya likhta hai. File na ho to bana deta hai.

Badi file ke liye poori file memory me mat lao. 500 MB ki log file `readString` se padhoge to memory bhar jayegi. Badi file `BufferedReader` se ek-ek line padho. Ek samay me sirf ek line memory me rehti hai.

File kholo to band bhi karo. `try-with-resources` file ko khud band kar deta hai, galti aaye tab bhi:

```java
try (BufferedReader reader = Files.newBufferedReader(path)) {
    String line = reader.readLine();
}
```

Text ke liye hamesha `UTF-8` rakho. `writeString` aur `readString` khud UTF-8 use karte hain. Har computer par ek jaisa result milega.

:::check
Q: `Path p = Path.of("missing.txt");` likhne se kya hoga, jab file hai hi nahi?
- [ ] Turant error aayega
- [x] Kuch nahi, sirf pata bana hai
- [ ] Khali file ban jayegi
Why: `Path.of` sirf pata banata hai, disk ko nahi chhuta. Error tab aata hai jab `Files` asal me file padhta hai.
:::

## Example

Ab poora program dekho. Ek temp file banayi, likha, padha, phir hataya. Temp file matlab kuch samay ke liye bani file.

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

Har line ka matlab:

- Teen `import` line `Files`, `Path` aur `List` mangati hain.
- `main(...) throws Exception` — file ke kaam me galti aa sakti hai, isliye `throws Exception` likha.
- `Path note = Files.createTempFile("note", ".txt");` — ek temp file bani aur uska pata `note` me raha.
- `Files.writeString(note, "Java\nSQL\n");` — file me do line likhi: `Java` aur `SQL`. `\n` matlab nayi line.
- `List<String> lines = Files.readAllLines(note);` — file padhi. Har line list ki ek value bani.
- `System.out.println(lines.size());` — do line hain, isliye `2` print hua.
- `System.out.println(lines.get(0));` — pehli line `Java` hai, woh print hui.
- `Files.deleteIfExists(note);` — temp file hat gayi.
- `System.out.println(Files.exists(note));` — file ab nahi hai, isliye `false` print hua.

:::check
Q: 500 MB ki log file padhne ka sahi tareeka kaun sa hai?
- [ ] `Files.readString`
- [x] `BufferedReader` se ek-ek line
- [ ] `Files.readAllLines`
Why: `readString` aur `readAllLines` poori file memory me late hain. `BufferedReader` ek samay me ek line rakhta hai.
:::

## Common mistakes

- Samajhna ki `Path.of` file bana deta hai. Woh sirf pata hai. File `Files` banata hai.
- File khol kar band na karna. `try-with-resources` use karo, band khud hoga.
- Badi file ko `readString` se padhna. Memory bhar jayegi. Line-by-line padho.
- `writeString` se purana text bachega samajhna. Woh purana mita kar naya likhta hai.

## Summary

- `Path` file ka pata hai, `Files` asal kaam karta hai.
- Chhoti file: `writeString`, `readString`, `readAllLines`.
- Badi file: `BufferedReader` se ek-ek line.
- `try-with-resources` file khud band karta hai.
- Text ke liye UTF-8 rakho.

## Practice

1. Khud try karo: temp file banao, usme `"hello"` likho, `Files.readString` se padh kar print karo, phir file hata do.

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

File me `hello` likha, wahi padh kar print hua. Aakhir me temp file hat gayi.
:::

:::fix
Task: File padhne se pehle `BufferedWriter` close na hone ki wajah se khali output aane ka bug theek karo taaki `hello` print ho.
Hint: `BufferedWriter` ko try-with-resources mein kholo ya `readString` se pehle `writer.close();` call karo taaki buffer disk par flush ho jaye.
Why: `BufferedWriter` chhote text ko memory buffer mein rakhta hai; close ya flush kiye bina file padhne par disk par khali content milta hai.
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
`Path` aur `Files` me kya farak hai?
---
`Path` sirf file ka pata hai. Woh disk ko nahi chhuta. `Files` asal me file likhta, padhta aur hatata hai.
:::

:::qa
Badi file `readString` se kyu nahi padhte?
---
`readString` poori file memory me lata hai. Badi file se memory bhar jati hai. `BufferedReader` ek-ek line padhta hai, memory kam lagti hai.
:::

:::qa
`try-with-resources` kya karta hai?
---
File ko khud band kar deta hai. Kaam khatam ho ya beech me galti aaye, dono me file band hoti hai.
:::

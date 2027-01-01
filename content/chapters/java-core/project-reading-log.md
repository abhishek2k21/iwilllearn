---
title: "Project: Reading log"
slug: project-reading-log
section: java-core
description: Titles file mein ek line pe likhe jaate hain aur list mein wapas padhe jaate hain. Title mile to yes, na mile to no.
tags: [project, files, list]
template: concept
interview:
  prompt: "Titles are written one per line to a file, read back, and searched for yes or no without leaking handles. In 90 seconds: describe the write, read and search flow."
  junior: "Use FileWriter to write titles and BufferedReader to read lines into list. Search with contains. Close files at end of main; if exception comes, program will show error anyway."
  senior: "Write with try-with-resources BufferedWriter, one title per line, then read back the same way into a List<String> so handles close even on IOException. Search with equals-based contains, deciding case sensitivity up front. Trade-off: line-per-title is simple but breaks if a title contains a newline, so real formats need escaping or CSV. Guard relative paths: they resolve against the working directory, not the source folder."
---

## Why it matters

Yeh chhota project hai. Padhi hui kitaabon ke naam file me likhenge. Phir file padh kar list banayenge. Phir ek naam dhoondhenge: mila to `yes`, nahi mila to `no`. File aur list, dono ka kaam ek saath hoga.

### Pehle ye 3 baatein

- `Path` file ka pata hai. `Files.writeString` file me likhta hai, `Files.readAllLines` har line list me deta hai.
- `List` me `size()` ginti deta hai. For-each loop har value ek-ek karke deta hai.
- String ke akshar milane ke liye `equals` use hota hai, `==` nahi.

## Definition

Reading log matlab padhi hui kitaabon ki list, file me rakhi hui. Har line me ek kitaab ka naam hai. Program teen kaam karta hai: likhna, padhna, dhoondhna.

## How it works

Project ke teen step hain:

| Step | Kaam | Method |
| --- | --- | --- |
| 1. Likho | Har naam ek line me file me | `Files.writeString` |
| 2. Padho | Har line list ki ek value | `Files.readAllLines` |
| 3. Dhoondho | Har naam ko `equals` se milao | For-each loop |

Har line me ek naam rakhna sabse simple tareeka hai. Ek kamzori hai: naam ke andar nayi line ho to format toot jayega. Chhote project ke liye yeh theek hai.

Dhoondhne me `equals` zaroori hai. File se padhi line naya `String` object hoti hai. `==` object milata hai, akshar nahi. Isiliye `==` se naam kabhi nahi milega.

Badi file ho to `BufferedReader` se ek-ek line padho aur `try-with-resources` me rakho, taaki file khud band ho. Is project me file chhoti hai, isliye `readAllLines` kaafi hai.

Ek aur baat: sirf naam wala pata, jaise `Path.of("books.txt")`, program ke chalne wali jagah se banta hai. Source folder se nahi. Isiliye is program me temp file use ki hai, jo har jagah chalegi.

:::check
Q: File se padhi line ko `line == "Mess"` se milane par kya hoga?
- [ ] Naam mil jayega
- [x] Naam nahi milega, `==` object milata hai
- [ ] Compile error
Why: File se padhi line naya object hai. Akshar milane ke liye `line.equals("Mess")` likho.
:::

## Example

Ab poora program dekho. Teen naam likhe, padhe, phir do naam dhoondhe.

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

Har line ka matlab:

- Teen `import` line `Files`, `Path` aur `List` mangati hain.
- `static String search(List<String> titles, String wanted)` — dhoondhne wala method. List aur dhoondha naam leta hai, `yes` ya `no` deta hai.
- `for (String title : titles)` — har naam ek-ek karke `title` me aata hai.
- `if (title.equals(wanted))` — akshar mile to andar jao.
- `return "yes";` — naam mil gaya, turant `yes` de kar ruk jao.
- `return "no";` — poori list dekh li, naam nahi mila, `no` do.
- `Path log = Files.createTempFile("books", ".txt");` — temp file bani, pata `log` me raha.
- `Files.writeString(log, "Java\nClean Code\nSQL\n");` — teen naam likhe, har naam ek line me.
- `List<String> titles = Files.readAllLines(log);` — file padhi. Teen line, teen value.
- `System.out.println(titles.size());` — teen naam hain, isliye `3` print hua.
- `System.out.println(search(titles, "Clean Code"));` — naam list me hai, isliye `yes` print hua.
- `System.out.println(search(titles, "Python"));` — naam list me nahi hai, isliye `no` print hua.
- `Files.deleteIfExists(log);` — temp file hat gayi.

:::check
Q: `search` method me naam milte hi `return "yes"` kyu hai, loop khatam kyu nahi karte?
- [ ] Loop rukna galat hai
- [x] Naam mil gaya, aage dekhne ka fayda nahi
- [ ] `return` bina program nahi chalta
Why: Naam milte hi jawab pakka hai. Baaki naam dekhna bekaar ka kaam hai.
:::

## Common mistakes

- Naam milane me `==` use karna. Hamesha `equals` use karo.
- Bade-chhote akshar bhoolna. `"java"` aur `"Java"` `equals` me alag hain. Pehle tay karo ki case milega ya nahi.
- File band na karna. `BufferedReader` use karo to `try-with-resources` me rakho.

## Summary

- Har line me ek naam: likhna aur padhna simple ho jata hai.
- `writeString` likhta hai, `readAllLines` list deta hai.
- Naam `equals` se milao, `==` se nahi.
- Naam milte hi `yes`, poori list ke baad `no`.
- Badi file line-by-line padho, file khud band karo.

## Practice

1. Khud try karo: temp file me `"Java\nSQL\n"` likho. List padho. `titles.contains("SQL")` print karo. `contains` khud `equals` se milata hai.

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

`"SQL"` list me hai, isliye `contains` ne `true` diya.
:::

:::fix
Task: Reading log mein title match karne ka `String` comparison bug theek karo taaki `"Mess"` milne par `yes` print ho.
Hint: `readLine()` naya `String` object banata hai; `line == "Mess"` ki jagah `line.equals("Mess")` use karo.
Why: `==` object references compare karta hai jo file se padhi gayi nayi `String` aur literal `"Mess"` ke liye `false` hota hai, jabki `equals()` characters compare karta hai.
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
Is project ka flow batao.
---
Pehle har naam ek line me file me likha. Phir `readAllLines` se list bani. Phir har naam ko `equals` se milaya: mila to `yes`, nahi to `no`.
:::

:::qa
Har line me ek naam rakhne ki kamzori kya hai?
---
Naam ke andar nayi line ho to format toot jayega. Asal program me iske liye khaas format, jaise CSV, chahiye.
:::

:::qa
File se padha naam `==` se kyu nahi milta?
---
File se padhi line naya `String` object hai. `==` object milata hai, akshar nahi. `equals` akshar milata hai.
:::

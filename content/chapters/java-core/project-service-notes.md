---
title: "Project: Service notes"
slug: project-service-notes
section: java-core
description: Record file mein likha jata hai aur wapas padha jata hai. Do threads ek locked counter mein jodti hain. Print tab hota hai jab dono khatam ho jaayein.
tags: [project, records, files, threads]
template: concept
interview:
  prompt: "A record is saved to file and read back, two threads add to one counter, and print must wait for both. In 90 seconds: what makes the total correct every run?"
  junior: "Write record to file and read it. Start two threads incrementing counter; synchronized maybe needed. Print after start calls, threads are fast so total should be complete."
  senior: "Persist the record with try-with-resources and read it back to prove round-trip, using a relative path consciously. The counter increment is read-modify-write, so guard it with synchronized or AtomicInteger; unsynchronized, 2 threads x 10000 can lose updates and print under 20000. join() both threads before printing, otherwise main races ahead. Trade-off: a lock is simple and fine here; atomics scale better under contention."
---

## Why it matters

Asli kaam me ek feature akela nahi chalta. Data record me rakho, file me save karo, wapas padho, aur do thread ek hi counter badhayein to ginti galat na ho. Yeh project teeno ko ek saath jodta hai.

### Pehle ye 3 baatein

- Record sirf data rakhta hai. Value badalti nahi.
- `Files.writeString` file me text likhta hai. `Files.readString` file se text padhta hai.
- Thread matlab kaam ka alag raasta. Do thread ek saath chal sakte hain.

## Definition

Yeh project teen kaam karta hai. Pehla, `Note` record ko file me likh kar wapas padhna. Dusra, do thread se ek counter me `10000 + 10000` jodna. Teesra, dono thread khatam hone ke baad hi total print karna.

## How it works

Record file me seedha nahi jata. Pehle use ek line ka text banao, jaise `Meera,40`. Phir `Files.writeString` se likho aur `Files.readString` se wapas padho. Jo likha wahi wapas aaye to samjho save aur read dono sahi hain. Ise round-trip kehte hain.

File ka raasta apne laptop wala pakka raasta mat likho. Woh dusri machine par nahi chalega. Yahan `Files.createTempFile` se asthayi file bani hai. Asthayi matlab kuch der ke liye. Kaam ke baad `Files.deleteIfExists` se hata di.

Counter me `total++` ek kaam nahi, teen kaam hain: value padho, ek jodo, wapas rakho. Do thread ek saath yeh karein to ek ka joda hua dusra mita sakta hai. Total `20000` se kam aa sakta hai. Isi gadbad ko race condition kehte hain.

`synchronized` is gadbad ko rokta hai. Ek time par sirf ek thread `add()` ke andar jayega. Dusra bahar rukega. Ginti har baar sahi aayegi.

`start()` thread ko chalata hai, lekin `main` rukta nahi, aage badh jata hai. Print se pehle `join()` lagao. `join()` ka matlab hai: is thread ke khatam hone tak ruko. Dono par `join()` lagane ke baad hi total pakka hai.

Note dhundhne par `Optional<Note>` return karna bhi isi project ka hissa hai. `Optional` matlab value mile ya na mile, dono haal saaf dikhte hain. Caller ko dono haal sambhalne padte hain, `null` par crash nahi hota.

:::check
Q: Service Notes project mein `Note` ko `record` aur `NoteFilter` ko `sealed interface` banane ka kya fayda hai?
- [ ] Disk size zero ho jata hai
- [x] Note immutable rehta hai aur `switch` mein har filter case compile time par check ho jata hai
- [ ] Network calls tez ho jati hain
Why: `record` immutable data deta hai aur `sealed` hierarchy `switch` exhaustiveness ki guarantee deti hai.
:::

| Kaam | Kaise hota hai | Kyu |
| --- | --- | --- |
| Note save karna | `Files.writeString` se ek line likhte hain | File me text jata hai |
| Note wapas padhna | `Files.readString` se padhte hain | Round-trip check hota hai |
| Ginti | `synchronized add()` | Ek time par ek thread, ginti nahi khoti |
| Thread ka wait | Dono par `join()` | Print se pehle dono thread khatam hote hain |

## Example

Ab poora program dekho. Pehle file se `Meera,40` wapas aaya, phir total `20000` print hua. Har baar yahi output aayega.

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

Har line ka matlab:

- `import java.nio.file.Files;` aur `import java.nio.file.Path;` — file wali class mangayi.
- `record Note(String name, int fee) {` — note ka data. Naam aur fee, value badlegi nahi.
- `static class Counter {` — ginti rakhne wali class.
- `private int total;` — total bahar se seedha nahi badlega.
- `synchronized void add() { total++; }` — ek time par ek hi thread andar jayega. Ginti galat nahi hogi.
- `Note note = new Note("Meera", 40);` — note bana.
- `Path file = Files.createTempFile("notes-", ".txt");` — asthayi file bani.
- `Files.writeString(file, note.name() + "," + note.fee());` — file me `Meera,40` likha gaya.
- `System.out.println(Files.readString(file));` — file padh kar `Meera,40` print hua.
- `Files.deleteIfExists(file);` — asthayi file hat gayi.
- `Thread first = new Thread(() -> { ... });` — pehla thread bana. Woh `10000` baar `counter.add()` karega.
- `Thread second = new Thread(() -> { ... });` — dusra thread bhi `10000` baar jodega.
- `first.start(); second.start();` — dono thread chale. `main` aage badh gaya.
- `first.join(); second.join();` — `main` ruka, jab tak dono khatam na ho jayein.
- `System.out.println(counter.total());` — total `20000` print hua. `10000 + 10000`, ek bhi ginti nahi khoyi.

:::check
Q: Service Notes mein notes search karte waqt `Optional<Note>` return karne ka kya matlab hai?
- [ ] Search hamesha exception throw karega
- [x] Caller ko explicit roop se "note mila ya nahi mila" handle karna padta hai, `null` crash se bachkar
- [ ] Ek se zyada notes return hote hain
Why: `Optional` missing result ko type system mein dikhata hai taaki caller `NullPointerException` se bache.
:::

## Common mistakes

- `join()` na lagana. `main` aage badh kar aadha total print kar dega.
- `synchronized` na lagana. Do thread ek dusre ki ginti mita denge, total kam aayega.
- Apne laptop ka pakka file raasta likhna. Dusri machine par file nahi milegi.
- Thread ko `run()` se chalana. `run()` normal method hai, naya thread nahi banta. `start()` use karo.

## Summary

- Record ko text bana kar file me likho, wapas padh kar check karo.
- File ka raasta machine par nirbhar na rakho.
- `total++` teen kaam hain. Do thread se race condition hoti hai.
- `synchronized` ek time par ek thread ko andar deta hai.
- Print se pehle dono thread par `join()` lagao.

## Practice

1. Khud try karo: `Note` record me apna naam aur fee rakho. File me likho, wapas padh kar print karo, file hata do.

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

Jo likha wahi wapas aaya: `Ravi,50`. Save aur read dono sahi hain.
:::

:::fix
Task: Background `saver` thread ke file likhne se pehle `main` ke padh lene wali race theek karo taaki `Meera,40` print ho.
Hint: `saver.start();` ke turant baad `saver.join();` lagao taaki file read tabhi chale jab write poora ho jaaye.
Why: `start()` sirf thread schedule karta hai; bina `join()` ke `main` aage badh kar khaali file padh leta hai.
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
Total har baar `20000` hi kyu aata hai?
---
`synchronized` ek time par ek thread ko `add()` me deta hai, isliye koi ginti nahi khoti. Aur `join()` ke baad hi print hota hai.
:::

:::qa
`join()` na lagayein to kya hoga?
---
`main` aage badh jayega aur aadha total print ho sakta hai, kyunki thread abhi chal rahe honge.
:::

:::qa
File me likh kar wapas kyu padha?
---
Check karne ke liye ki jo save hua wahi wapas aata hai. Ise round-trip kehte hain.
:::

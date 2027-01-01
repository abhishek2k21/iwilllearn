---
title: Date aur time
slug: date-time
section: java-core
description: java.time LocalDate, LocalTime, aur Period jaise immutable value types deta hai. Deterministic values ke liye of(...) use karo aur tests mein now() mat chalao.
tags: [localdate, localtime, period]
template: concept
interview:
  prompt: "A test using LocalDate.now() fails at month end, January passed as 0 throws, Period.getMonths() is not the total months, and a New Year date prints the wrong year. In 90 seconds: untangle these java.time traps."
  junior: "now() gives current date so test should pass always, maybe machine date is wrong. Month starts from 0 in Java like array index. Period months gives total months, and YYYY and yyyy both print year same."
  senior: "java.time types are immutable and months run 1 to 12, so 0 throws DateTimeException, unlike old Calendar. now() reads system clock and zone, making tests flaky, so I use LocalDate.of or inject a fixed Clock. Period stores years, months and days separately, so getMonths is only the months component; total months needs ChronoUnit.MONTHS.between. yyyy is calendar year, YYYY week-based year, flipping around 29 December. I pick LocalDate for a birthday, Instant for a timestamp, and assign the new value plusDays returns."
---

## Why it matters

Program me tareekh aur samay aksar chahiye: exam kab hai, kitne din bache, meeting kitne baje hai. Java ki `java.time` class yeh kaam sahi tareeke se karti hain. Mahina 1 se 12 hota hai, jaise calendar me hota hai.

### Pehle ye 3 baatein

- `import` dusre package ki class mangata hai.
- Kuch class immutable hoti hain. Immutable matlab object banne ke baad badalta nahi. Badlaav par naya object banta hai.
- Method jo value return karta hai, use variable me rakhna padta hai, warna woh kho jati hai.

## Definition

`LocalDate` sirf tareekh rakhta hai, jaise 2026-03-10. `LocalTime` sirf samay rakhta hai, jaise 09:30. `Period` do tareekhon ke beech ka antar rakhta hai, saal, mahina aur din me. Ye sab immutable hain.

## How it works

Tareekh banane ka pakka tareeka `LocalDate.of(2026, 3, 10)` hai. Pehla number saal, dusra mahina, teesra din. Mahina 1 se 12 hai. 0 doge to error aayega. Purani `Calendar` class me mahina 0 se shuru hota tha, isiliye galti hoti thi.

`plusDays(5)` nayi tareekh return karta hai. Purani tareekh nahi badalti. Nayi tareekh ko wapas usi variable me rakho: `due = due.plusDays(5);`

`Period.between(start, end)` antar deta hai. `getMonths()` sirf mahine wala hissa deta hai, kul mahine nahi. Kul mahine chahiye to `ChronoUnit.MONTHS.between(start, end)` use karo.

`LocalDate.now()` aaj ki tareekh deta hai. Test me `now()` mat use karo. Aaj ki tareekh badalti rehti hai, test kabhi pass kabhi fail hoga. Test me pakki tareekh `of(...)` se banao.

Kaun si class kab:

| Class | Kya rakhta hai | Example |
| --- | --- | --- |
| `LocalDate` | Sirf tareekh | Janamdin, exam ki tareekh |
| `LocalTime` | Sirf samay | Meeting ka samay |
| `Instant` | Ek pakka pal, duniya bhar ke liye | Server par event ka samay |

Format me ek trap hai: `yyyy` calendar wala saal hai. `YYYY` week wala saal hai. Saal ke aakhir me `YYYY` galat saal de sakta hai. Hamesha `yyyy` likho.

:::check
Q: `LocalDate d = LocalDate.of(2026, 3, 10); d.plusDays(5); System.out.println(d);` kya print karega?
- [ ] `2026-03-15`
- [x] `2026-03-10`
- [ ] Compile error
Why: `LocalDate` immutable hai. `plusDays(5)` nayi tareekh return karta hai, par woh rakhi nahi gayi. Isliye purani tareekh print hui.
:::

## Example

Ab poora program dekho. Exam ki tareekh aage badhayi aur samay bhi badhaya.

```java DateTimeDemo.java run
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.Period;

public class DateTimeDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        LocalDate exam = LocalDate.of(2026, 3, 10);
        exam = exam.plusDays(5);
        System.out.println(exam);
        System.out.println(exam.getDayOfWeek());
        Period gap = Period.between(LocalDate.of(2026, 3, 10), LocalDate.of(2026, 5, 20));
        System.out.println(gap);
        System.out.println(gap.getMonths());
        LocalTime start = LocalTime.of(9, 30);
        System.out.println(start.plusMinutes(45));
    }
}
```

```output
2026-03-15
SUNDAY
P2M10D
2
10:15
```

Har line ka matlab:

- Teen `import` line `LocalDate`, `LocalTime` aur `Period` mangati hain.
- `LocalDate exam = LocalDate.of(2026, 3, 10);` — tareekh bani: 10 March 2026.
- `exam = exam.plusDays(5);` — 5 din aage ki nayi tareekh bani aur wapas `exam` me rakhi. Yahi line sabse zaroori hai.
- `System.out.println(exam);` — `2026-03-15` print hua.
- `System.out.println(exam.getDayOfWeek());` — 15 March 2026 ko Sunday hai, isliye `SUNDAY` print hua.
- `Period gap = Period.between(...)` — 10 March se 20 May tak ka antar nikla.
- `System.out.println(gap);` — `P2M10D` print hua. Matlab 2 mahine aur 10 din.
- `System.out.println(gap.getMonths());` — mahine wala hissa 2 hai, isliye `2` print hua.
- `LocalTime start = LocalTime.of(9, 30);` — samay bana: 9:30.
- `System.out.println(start.plusMinutes(45));` — 45 minute aage 10:15 hota hai, woh print hua.

:::check
Q: January ke liye `LocalDate.of(2026, 0, 15)` likhne se kya hoga?
- [ ] 15 January banegi
- [x] Error aayega, mahina 1 se 12 hota hai
- [ ] December banegi
Why: `java.time` me mahina 1 se 12 hai. 0 galat hai, isliye error aata hai.
:::

## Common mistakes

- `plusDays` ka result na rakhna. Nayi tareekh return hoti hai, use assign karo.
- Mahina 0 se ginna. January 1 hai, 0 nahi.
- Test me `now()` use karna. Tareekh badlegi, test fail hoga. Pakki tareekh banao.
- Format me `YYYY` likhna. Saal ke liye `yyyy` likho.

## Summary

- `LocalDate` tareekh, `LocalTime` samay, `Period` antar rakhta hai.
- Ye sab immutable hain. Badlaav par naya object banta hai.
- Mahina 1 se 12 hota hai.
- `plusDays` ka result assign karo, warna kho jayega.
- Test me `now()` nahi, pakki tareekh use karo.

## Practice

1. Khud try karo: `LocalDate join = LocalDate.of(2026, 1, 31);` banao. Usme 1 mahina jod kar print karo. Dhyaan do, February me 31 din nahi hote.

:::answer
```java MyDate.java run
import java.time.LocalDate;

public class MyDate {
    public static void main(String[] args) {
        // khud try wala program
        LocalDate join = LocalDate.of(2026, 1, 31);
        join = join.plusMonths(1);
        System.out.println(join);
    }
}
```

```output
2026-02-28
```

February 2026 me 28 din hain. Java khud aakhri sahi din, 28, de deta hai. Error nahi aata.
:::

:::fix
Task: `LocalDate` mein 5 din jodne ke baad bhi purani date print hone ka bug theek karo taaki `2026-03-15` print ho.
Hint: `LocalDate` immutable hota hai; nayi date rakhne ke liye `due = due.plusDays(5);` assign karo.
Why: `plusDays(5)` existing `LocalDate` object ko mutate nahi karta balki naya instance return karta hai, jise assign na karne par result kho jaata hai.
Expected: 2026-03-15
Code:
import java.time.LocalDate;

public class FixImmutableDate {
  public static void main(String[] args) {
    LocalDate due = LocalDate.of(2026, 3, 10);
    due.plusDays(5);
    System.out.println(due);
  }
}
:::

## Interview Q&A

:::qa
`LocalDate` immutable kyu hai aur iska kya matlab hai?
---
Ek baar bani tareekh badalti nahi. `plusDays` nayi tareekh return karta hai. Use assign na karo to badlaav kho jata hai.
:::

:::qa
Test me `LocalDate.now()` kyu nahi use karna chahiye?
---
`now()` aaj ki tareekh deta hai, jo roz badalti hai. Test kabhi pass, kabhi fail hoga. Pakki tareekh `of(...)` se banao.
:::

:::qa
`Period.getMonths()` kul mahine kyu nahi deta?
---
`Period` saal, mahina aur din alag-alag rakhta hai. `getMonths()` sirf mahine wala hissa hai. Kul mahine ke liye `ChronoUnit.MONTHS.between` use karo.
:::

---
title: Date and Time
slug: date-time
section: java-core
description: java.time provides immutable value types such as LocalDate, LocalTime, and Period. Use of(...) for deterministic values and never rely on now() in tests.
tags: [localdate, localtime, period]
template: concept
interview:
  prompt: "A test using LocalDate.now() fails at month end, January passed as 0 throws, Period.getMonths() is not the total months, and a New Year date prints the wrong year. In 90 seconds: untangle these java.time traps."
  junior: "now() gives current date so test should pass always, maybe machine date is wrong. Month starts from 0 in Java like array index. Period months gives total months, and YYYY and yyyy both print year same."
  senior: "java.time types are immutable and months run 1 to 12, so 0 throws DateTimeException, unlike old Calendar. now() reads system clock and zone, making tests flaky, so I use LocalDate.of or inject a fixed Clock. Period stores years, months and days separately, so getMonths is only the months component; total months needs ChronoUnit.MONTHS.between. yyyy is calendar year, YYYY week-based year, flipping around 29 December. I pick LocalDate for a birthday, Instant for a timestamp, and assign the new value plusDays returns."
---

## Why it matters

In a program, date and time are often needed: when is the exam, how many days are left, at what time is the meeting. Java's `java.time` classes do this work in the right way. The month is from 1 to 12, just like in a calendar.

### First, these 3 things

- `import` brings a class of another package.
- Some classes are immutable. Immutable means the object does not change after being made. On a change, a new object is made.
- A method that returns a value, it has to be kept in a variable, otherwise it is lost.

## Definition

`LocalDate` keeps only the date, like 2026-03-10. `LocalTime` keeps only the time, like 09:30. `Period` keeps the gap between two dates, in years, months, and days. All these are immutable.

## How it works

The fixed way to make a date is `LocalDate.of(2026, 3, 10)`. The first number is the year, the second is the month, the third is the day. The month is from 1 to 12. If you give 0, an error will come. In the old `Calendar` class, the month started from 0, that is why mistakes happened.

`plusDays(5)` returns a new date. The old date does not change. Keep the new date back in the same variable: `due = due.plusDays(5);`

`Period.between(start, end)` gives the gap. `getMonths()` gives only the months part, not total months. If total months are needed, use `ChronoUnit.MONTHS.between(start, end)`.

`LocalDate.now()` gives today's date. Do not use `now()` in a test. Today's date keeps changing; the test will sometimes pass, sometimes fail. In a test, make a fixed date with `of(...)`.

Which class when:

| Class | What it keeps | Example |
| --- | --- | --- |
| `LocalDate` | Only date | Birthday, exam date |
| `LocalTime` | Only time | Meeting time |
| `Instant` | One fixed moment, for the whole world | Event time on a server |

There is one trap in format: `yyyy` is the calendar year. `YYYY` is the week year. At the end of the year, `YYYY` can give the wrong year. Always write `yyyy`.

:::check
Q: What does `LocalDate d = LocalDate.of(2026, 3, 10); d.plusDays(5); System.out.println(d);` print?
- [ ] `2026-03-15`
- [x] `2026-03-10`
- [ ] Compile error
Why: `LocalDate` is immutable. `plusDays(5)` returns a new date, but it was not kept. So the old date printed.
:::

## Example

Now look at the full program. The exam date was moved forward and the time was also increased.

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

What each line means:

- The three `import` lines bring `LocalDate`, `LocalTime`, and `Period`.
- `LocalDate exam = LocalDate.of(2026, 3, 10);` — the date was made: 10 March 2026.
- `exam = exam.plusDays(5);` — a new date 5 days ahead was made and kept back in `exam`. This line is the most important.
- `System.out.println(exam);` — `2026-03-15` printed.
- `System.out.println(exam.getDayOfWeek());` — on 15 March 2026 it is Sunday, so `SUNDAY` printed.
- `Period gap = Period.between(...)` — the gap from 10 March to 20 May came out.
- `System.out.println(gap);` — `P2M10D` printed. It means 2 months and 10 days.
- `System.out.println(gap.getMonths());` — the months part is 2, so `2` printed.
- `LocalTime start = LocalTime.of(9, 30);` — the time was made: 9:30.
- `System.out.println(start.plusMinutes(45));` — 45 minutes ahead is 10:15, that printed.

:::check
Q: On writing `LocalDate.of(2026, 0, 15)` for January, what will happen?
- [ ] 15 January will be made
- [x] An error will come, the month is from 1 to 12
- [ ] December will be made
Why: In `java.time`, the month is from 1 to 12. 0 is wrong, so an error comes.
:::

## Common mistakes

- Not keeping the result of `plusDays`. A new date is returned; assign it.
- Counting the month from 0. January is 1, not 0.
- Using `now()` in a test. The date will change, the test will fail. Make a fixed date.
- Writing `YYYY` in format. For the year, write `yyyy`.

## Summary

- `LocalDate` keeps date, `LocalTime` keeps time, `Period` keeps gap.
- All these are immutable. On a change, a new object is made.
- The month is from 1 to 12.
- Assign the result of `plusDays`, otherwise it will be lost.
- In a test, not `now()`, use a fixed date.

## Practice

1. Try it yourself: make `LocalDate join = LocalDate.of(2026, 1, 31);`. Add 1 month to it and print. Note, February does not have 31 days.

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

In February 2026 there are 28 days. Java itself gives the last right day, 28. No error comes.
:::

:::fix
Task: Fix the ignored return value on immutable `LocalDate` so adding 5 days prints `2026-03-15`.
Hint: `LocalDate` is immutable; assign the returned value back with `due = due.plusDays(5);`.
Why: `plusDays(5)` returns a new `LocalDate` instance instead of mutating `due` in place, so discarding the return value leaves `due` at `2026-03-10`.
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
Why is `LocalDate` immutable and what does it mean?
---
A date once made does not change. `plusDays` returns a new date. If you do not assign it, the change is lost.
:::

:::qa
Why should `LocalDate.now()` not be used in a test?
---
`now()` gives today's date, which changes every day. The test will sometimes pass, sometimes fail. Make a fixed date with `of(...)`.
:::

:::qa
Why does `Period.getMonths()` not give total months?
---
`Period` keeps year, month, and day separately. `getMonths()` is only the months part. For total months, use `ChronoUnit.MONTHS.between`.
:::

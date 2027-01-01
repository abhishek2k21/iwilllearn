---
title: Project Marks Report
slug: marks-report
section: java-core
description: Paanch marks padho, phir total, average, highest, lowest, grade, aur har subject ka pass ya fail print karo.
tags: [project, arrays, loops, input]
template: concept
interview:
  prompt: "A marks report for 5 subjects shows lowest as 0, average loses its fraction, and 95 marks gets grade D. In 90 seconds: walk through how you structure this small program and fix each bug."
  junior: "Lowest starting from 0 is correct because marks cannot be negative. Average of integers is integer, fraction is not important. Grade D for 95 because first condition matched, we can add more conditions to fix."
  senior: "I split read, compute and print so logic is testable without typing input. Highest and lowest start from marks[0], not 0, because lowest initialized to 0 sticks there when all marks are positive. Average casts before dividing, (double) total / marks.length, so 437 over 5 gives 87.4, not 87; casting after integer division is too late. Grade checks run narrow to broad, >= 90 before >= 40, so 95 cannot land in D. I validate marks are 0 to 100 and print pass or fail per subject. Trade-off: an array fits exactly 5 subjects; a List handles a changing count."
---

## Why it matters

Ek student ke 4 subject ke marks hain. Total, average aur grade nikalna hai. Yeh kaam array, loop aur `if` ko jod kar hota hai. Yeh chapter teeno ko ek chhote program me jodta hai.

### Pehle ye 3 baatein

- Array ek naam me kai values rakhta hai, jaise `int[] marks = {80, 90, 70};`. Pehli value `marks[0]` hai.
- `for` loop code ko baar-baar chalata hai. `for (int i = 0; i < 3; i++)` me `i` pehle `0`, phir `1`, phir `2` hota hai.
- `if` condition (shart) check karta hai. Condition `true` ho to `if` wala code chalta hai, warna `else` wala.

## Definition

Marks report koi nayi Java cheez nahi hai. Yeh ek chhota program hai jisme purani teen cheezein ek saath kaam karti hain: marks array me rakho, loop se total nikalo, phir `if` se grade decide karo. Average ke liye total ko subjects ki ginti se divide karte hain.

## How it works

Pehle total nikalne ka tareeka samjho. Ek variable `total` ko `0` se start karo. Loop har mark ko ek-ek karke `total` me jodta hai. Pehle round me `total` `80` hota hai. Dusre round me `80 + 90 = 170`. Teesre me `240`, chauthe me `300`.

Average decimal me chahiye, isliye `(double) total` likhte hain. Iska matlab hai: divide karne se pehle `total` ko decimal number samjho. Agar dono number `int` hon to Java decimal wala hissa kaat deta hai. `300 / 4` ka average `75.0` aayega.

Grade ke liye conditions upar se neeche check hoti hain. Pehle `average >= 75` check hota hai. Yeh `true` ho jaye to baaki conditions check hi nahi hoti. Isliye badi condition hamesha pehle likho.

:::check
Q: Marks Report mein sabhi 5 marks ka average nikalne ke liye sum ko kis type mein divide karna chahiye?
- [ ] `sum / marks.length` (`int` division)
- [x] `(double) sum / marks.length`
- [ ] `marks.length / sum`
Why: `(double) sum` karne se decimal part bacha rehta hai, warna `int` division decimal kaat deta hai.
:::

| Cheez | Kaise banti hai | Example |
| --- | --- | --- |
| Total | Loop me har mark jodo | `total = total + marks[i];` |
| Average | Total ko subjects ki ginti se baanto | `(double) total / marks.length` |
| Grade | Average par `if` condition lagao | `if (average >= 75)` |

## Example

Ab poora program dekho.

```java MarksReport.java run
public class MarksReport {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        int[] marks = {80, 90, 70, 60};
        int total = 0;
        for (int i = 0; i < marks.length; i++) {
            total = total + marks[i];
        }
        double average = (double) total / marks.length;
        System.out.println("Total: " + total);
        System.out.println("Average: " + average);
        if (average >= 75) {
            System.out.println("Grade: A");
        } else if (average >= 60) {
            System.out.println("Grade: B");
        } else {
            System.out.println("Grade: C");
        }
    }
}
```

```output
Total: 300
Average: 75.0
Grade: A
```

Har line ka matlab:

- `int[] marks = {80, 90, 70, 60};` — 4 marks ek array me rakhe. `marks.length` ki value `4` hai.
- `int total = 0;` — total `0` se start hua. Loop isme marks jodega.
- `for (int i = 0; i < marks.length; i++) {` — `i` `0` se `3` tak jayega, kul 4 round.
- `total = total + marks[i];` — har round me ek mark total me juda. Aakhir me total `300` hua.
- `double average = (double) total / marks.length;` — `300` ko `4` se divide kiya. `(double)` ki wajah se jawab `75.0` aaya.
- `System.out.println("Total: " + total);` — text aur number `+` se jude aur `Total: 300` print hua.
- `if (average >= 75) {` — average `75.0` hai, condition `true` hai, isliye `Grade: A` print hua. Baaki `else if` aur `else` nahi chale.

:::check
Q: Array ke sabhi elements mein se sabse bada number dhundhne ke liye `max` ko shuru mein kis value par set karte hain?
- [ ] `0` (hamesha zero)
- [x] `marks[0]` (pehle element par)
- [ ] `marks.length`
Why: `marks[0]` se start karne par negative numbers wale arrays mein bhi sahi maximum milta hai.
:::

## Common mistakes

- `total` ko `0` se start na karna. Bina starting value ke Java error deta hai, kyunki `total` me pehle se kuch hai hi nahi.
- Average me `(double)` bhool jana. `int` ko `int` se divide karne par decimal hissa kat jata hai, jaise `301 / 4` ka jawab `75` aayega, `75.25` nahi.
- Grade ki chhoti condition pehle likhna, jaise pehle `average >= 60`. Phir `90` average par bhi `B` print hoga, kyunki pehli condition hi `true` ho jayegi.

## Summary

- Marks array me rakho, taaki loop sabko ek-ek karke padh sake.
- `total` ko `0` se start karke loop me har mark jodo.
- Average ke liye `(double) total / marks.length` likho, taaki decimal hissa na kate.
- Grade ki conditions badi se chhoti ke order me likho.
- End me total, average aur grade print karo.

## Practice

1. Khud try karo: `int[] marks = {50, 60, 70};` lo. Loop se total nikalo, average nikalo, dono print karo.

:::answer
```java MyReport.java run
public class MyReport {
    public static void main(String[] args) {
        // khud try wala program
        int[] marks = {50, 60, 70};
        int total = 0;
        for (int i = 0; i < marks.length; i++) {
            total = total + marks[i];
        }
        double average = (double) total / marks.length;
        System.out.println("Total: " + total);
        System.out.println("Average: " + average);
    }
}
```

```output
Total: 180
Average: 60.0
```

Total `180` hai aur average `60.0` hai, kyunki `180` ko `3` se divide kiya.
:::

:::fix
Task: Marks average mein integer division bug theek karo taaki exact average `82.5` print ho.
Hint: Divide karne se pehle `sum` ko `(double)` mein cast karo.
Why: `sum` aur `marks.length` dono `int` hain, isliye bina `(double)` cast ke `.5` kat jata hai aur `82.0` aata hai.
Expected: 82.5
Code:
public class FixMarksAvg {
  public static void main(String[] args) {
    int[] marks = {80, 75, 90, 85};
    int sum = 0;
    for (int m : marks) {
      sum += m;
    }
    double avg = sum / marks.length;
    System.out.println(avg);
  }
}
:::

## Interview Q&A

:::qa
Marks report me array kyu use karte hain?
---
Saare marks ek jagah rehte hain. Loop unhe ek-ek karke padh sakta hai, isliye total nikalna easy hota hai.
:::

:::qa
Average me `(double)` kyu likhte hain?
---
`total` aur `marks.length` dono `int` hain. Bina `(double)` ke decimal hissa kat jayega. `(double)` likhne se average decimal me aata hai.
:::

:::qa
Grade ki condition badi se chhoti kyu likhte hain?
---
Condition upar se neeche check hoti hai. Chhoti condition pehle aayi to bade average par bhi wahi sahi ho jayegi aur galat grade milega.
:::

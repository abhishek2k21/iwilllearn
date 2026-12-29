---
title: Conditionals
slug: conditionals
section: java-core
description: Conditionals code ka path choose karte hain—if/else boolean expressions check karta hai, aur switch exact case labels par jump karta hai.
tags: [if, else, switch]
template: concept
interview:
  prompt: "A student with 95 marks gets grade D, a classic switch runs two cases, and if (flag = true) always executes. In 90 seconds: explain all three and how you write conditionals defensively."
  junior: "Grade D comes because conditions are checked in order and 95 is greater than 40, so maybe we should use separate if statements. Switch runs all matching cases. flag = true sets value, that is normal assignment in condition."
  senior: "An else-if chain takes the first true branch, so the narrow check marks >= 75 must come before the broad marks >= 40, otherwise 95 stops at D and the merit branch is dead code. Java requires a boolean inside if, which saves us from if (age = 18), but if (flag = true) compiles because assignment yields a boolean; writing if (flag) removes the trap. Classic switch falls through without break, so I prefer arrow cases, case 1 -> ..., which never fall through. For validation I use early-return guard clauses, which keep the happy path flat instead of nesting five levels deep."
---

## Why it matters

Program ko decide karna padta hai. Marks zyada hain to `Pass`, kam hain to `Fail`. Dono ek saath nahi chal sakte. Yeh decision `if` aur `else` se hota hai.

### Pehle ye 3 baatein

- Variable naam hai jisme value store hoti hai; `int` matlab poora number, jaise `int age = 17;`.
- Comparison matlab do values compare karna; jawab sirf `true` ya `false` hota hai.
- Program `main` se start hota hai (class/`main` lines aise hi likho); `System.out.println(...)` print karta hai.

## Definition

Condition ek sawal hai jiska jawab `true` ya `false` hota hai, jaise `marks >= 50`. Yeh `if` ke baad brackets me likhte hain. Jawab `true` hai to `if` ke `{ }` wala code chalta hai. Jawab `false` hai to woh skip hota hai aur `else` wala code chalta hai. `else if` se aur conditions check kar sakte hain. Sirf pehla `true` wala block chalta hai.

## How it works

Age 18 ya zyada hai to vote de sakte ho, warna nahi.

```java Vote.java run
public class Vote {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        int age = 20;
        if (age >= 18) {
            System.out.println("Vote de sakte ho");
        } else {
            System.out.println("Vote nahi de sakte");
        }
    }
}
```

```output
Vote de sakte ho
```

Har line ka matlab:

- `int age = 20;` — `age` me `20` store hua.
- `if (age >= 18) {` — condition check hui: kya `20` , `18` ke barabar ya usse bada hai? Jawab `true` hai.
- `System.out.println("Vote de sakte ho");` — condition `true` thi, isliye yeh line chali.
- `} else {` — condition `false` hoti to yahan wala code chalta. `age` me `16` hota to `Vote nahi de sakte` print hota.

Comparison signs yaad karo:

| Sign | Matlab | Example | Jawab |
| --- | --- | --- | --- |
| `>` | Bada hai | `20 > 18` | `true` |
| `<` | Chhota hai | `20 < 18` | `false` |
| `>=` | Bada ya barabar | `18 >= 18` | `true` |
| `<=` | Chhota ya barabar | `17 <= 18` | `true` |
| `==` | Barabar hai kya | `age == 20` | `true` |
| `!=` | Barabar nahi hai | `age != 20` | `false` |

Ek `=` value daalta hai (`age = 20;`). Do `==` compare karta hai (`age == 20`). Condition me `==` likhte hain.

Do conditions ek saath bhi check kar sakte hain. `&&` matlab dono `true` hon tabhi jawab `true`. `||` matlab ek bhi `true` ho to jawab `true`.

```java
if (age >= 18 && age <= 60) {
    System.out.println("Kaam kar sakte ho");
}
```

Yahan dono baatein sahi honi chahiye. `age < 5 || age > 60` me ek baat sahi hona kaafi hai.

:::check
Q: `int x = 15; if (x > 20) System.out.println("A"); else if (x > 10) System.out.println("B"); else System.out.println("C");` kya print karega?
- [ ] `A`
- [x] `B`
- [ ] `C`
Why: Pehli condition (`15 > 20`) false hai, par doosri (`15 > 10`) true hai, isliye `B` print hota hai aur `else` skip ho jata hai.
:::

## Example

Ab `else if` se marks ke hisaab se grade print karo.

```java Grade.java run
public class Grade {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        int marks = 72;
        if (marks >= 90) {
            System.out.println("Grade A");
        } else if (marks >= 75) {
            System.out.println("Grade B");
        } else if (marks >= 50) {
            System.out.println("Grade C");
        } else {
            System.out.println("Fail");
        }
        if (marks >= 50 && marks < 90) {
            System.out.println("Pass ho, aur mehnat karo");
        }
    }
}
```

```output
Grade C
Pass ho, aur mehnat karo
```

Har line ka matlab:

- `int marks = 72;` — `marks` me `72` gaya.
- `if (marks >= 90)` — `72 >= 90` galat hai. `Grade A` skip hua.
- `else if (marks >= 75)` — `72 >= 75` bhi galat hai. `Grade B` skip hua.
- `else if (marks >= 50)` — `72 >= 50` sahi hai. `Grade C` print hua, `else` wala `Fail` skip ho gaya.
- `if (marks >= 50 && marks < 90)` — dono baatein sahi hain, isliye dusri line bhi print hui.

Badi condition pehle likho. `marks >= 50` pehle hota to `95` marks par bhi `Grade C` print ho jata.

:::check
Q: `switch` case mein `break;` bhool jaane par kya hota hai?
- [ ] Compile error aata hai
- [x] Agle matching/non-matching cases bhi neeche tak execute ho jaate hain (fall-through)
- [ ] Program crash ho jata hai
Why: Bina `break;` ke execution agle `case` mein seedha girta rehta hai jab tak `break` ya `switch` ka end na aa jaye.
:::

## Common mistakes

- Condition me ek `=` likhna. Compare ke liye `==` likho: `if (age == 18)`.
- `if` wali line ke end me semicolon lagana, jaise `if (age >= 18);`. Semicolon mat lagao.
- `else if` ka order galat rakhna. Badi condition hamesha pehle likho.

## Summary

- Condition ka jawab sirf `true` ya `false` hota hai.
- `if` ka code tab chalta hai jab condition `true` ho, warna `else` ka code chalta hai.
- `else if` se kai conditions ek-ek karke check hoti hain; sirf pehla `true` wala block chalta hai.
- Compare karne ke liye `==` hai, value daalne ke liye `=` hai.
- `&&` me dono conditions `true` honi chahiye, `||` me ek `true` kaafi hai.

## Practice

1. Khud try karo: `int number = -5;` rakho. `0` se bada hai to `Positive`, barabar hai to `Zero`, warna `Negative` print karo.

:::answer
```java NumberCheck.java run
public class NumberCheck {
    public static void main(String[] args) {
        // khud try wala program
        int number = -5;
        if (number > 0) {
            System.out.println("Positive");
        } else if (number == 0) {
            System.out.println("Zero");
        } else {
            System.out.println("Negative");
        }
    }
}
```

```output
Negative
```

Dono conditions galat hain, isliye `else` wala `Negative` print hua.
:::

:::fix
Task: `if` ke baad laga extra semicolon hatao taaki `score = 30` par sirf `Done` print ho, `Pass` nahi.
Hint: `if (score >= 40);` ke end mein laga `;` hata do.
Why: `if (...)` ke turant baad `;` lagane se `if` wahin khatam ho jata hai aur `{ ... }` block hamesha chal padta hai.
Expected: Done
Code:
public class FixIf {
  public static void main(String[] args) {
    int score = 30;
    if (score >= 40); {
      System.out.println("Pass");
    }
    System.out.println("Done");
  }
}
:::

## Interview Q&A

:::qa
`=` aur `==` me kya farak hai?
---
Ek `=` variable me value daalta hai, jaise `age = 20;`. Do `==` do values ko compare karta hai aur `true` ya `false` deta hai, jaise `age == 20`.
:::

:::qa
`else if` chain me order kyun important hai?
---
Pehli `true` condition wala block chal kar ruk jata hai. Isliye `marks >= 90` ko `marks >= 50` se pehle likhte hain.
:::

:::qa
`&&` aur `||` me kya farak hai?
---
`&&` me dono conditions `true` hon tabhi jawab `true` hota hai. `||` me ek bhi condition `true` ho to jawab `true` hota hai.
:::

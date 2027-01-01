---
title: "Java 11 strings"
slug: java-11
section: java-core
description: "Java 11 ne whitespace-only input, Unicode trimming, aur line streams ko saaf handle karne ke liye isBlank, strip, aur lines jode."
tags: ["java-11", "isBlank", "strip"]
code: java
template: concept
interview:
  prompt: "Validation with !s.isEmpty() lets a string of spaces through, trim() leaves a Unicode space behind, and lines() counting surprises the team. In 90 seconds: what did Java 11 add here and which method belongs where?"
  junior: "isEmpty and isBlank are same, both check string has nothing. trim removes all spaces from both ends, Unicode space is also space so it will remove. lines() splits and count includes last empty line always."
  senior: "isEmpty checks length zero, so two spaces pass it; isBlank checks that every character is whitespace, which is what form validation actually wants, though a null check is still needed first. trim only removes characters up to U+0020, so a Unicode space like U+2003 survives; strip is Unicode-aware and removes it. lines() returns a stream split on line terminators, handling CRLF as one break and not inventing a trailing empty line. Trade-off: these are small methods, but choosing the Unicode-correct one matters the moment input comes from real users pasting text instead of ASCII test data."
---

## Why it matters

Form me user sirf space dabaa kar bhej de, to naam khali hai, par Java ko woh khali nahi lagta. Kinare par chipki khali jagah bhi data kharab karti hai. Java 11 ne `String` me kuch naye method diye jo ye kaam saaf tareeke se karte hain.

### Pehle ye 3 baatein

- `String` letters ka group hai. `"Java"` ek string hai.
- `isEmpty()` batata hai ki string ki length `0` hai ya nahi.
- Method ko dot se bulate hain, jaise `name.isEmpty()`.

## Definition

Java 11 Java ka ek version hai jo 2018 me aaya. Isme `String` class me naye method jude: `isBlank()`, `strip()`, `stripLeading()`, `stripTrailing()` aur `lines()`. Blank matlab khali ya sirf khali jagah wala. Strip matlab kinare ki khali jagah hatana.

## How it works

`isEmpty()` sirf length dekhta hai. `"   "` ki length `3` hai, isliye `isEmpty()` `false` deta hai, halanki andar kuch nahi hai. `isBlank()` har character check karta hai: sab khali jagah hain to `true`. Form validation ke liye yahi sahi hai. Validation matlab input sahi hai ya nahi, yeh check karna. Ek baat yaad rakho: string `null` ho to `isBlank()` bhi error dega. Pehle `null` check alag se karo.

`trim()` purana method hai. Woh sirf woh character hatata hai jinka code `U+0020` ya usse chhota hai. Unicode space, jaise `U+2003`, woh chhod deta hai. Unicode duniya ke sab character ko number dene wala system hai. `strip()` Unicode ko samajhta hai, isliye woh space bhi hata deta hai. Naye code me `strip()` use karo.

`lines()` string ko line-line tod kar ek stream deta hai. Stream matlab values ki ek dhara, jispar `count()` jaisa kaam chal sakta hai. `lines()` `\r\n` ko ek hi line-break maanta hai, aur aakhir me khali line nahi banata. Isliye `"a\nb\n"` ki lines `2` hain, `3` nahi.

Java 11 me aur bhi aaya: `var` se local variable ka type Java khud samajhta hai, ek file wala program `java Main.java` se seedha chalta hai, aur `java.net.http.HttpClient` se bina bahari library ke HTTP request jaati hai.

Farak ek nazar me:

| Method | Kya dekhta ya hatata hai | Example ka result |
|---|---|---|
| `isEmpty()` | Sirf length `0` hai ya nahi | `"   "` par `false`, kyunki length `3` hai |
| `isBlank()` | Sab character khali jagah hain ya nahi | `"   "` par `true`, form validation ke liye sahi |
| `trim()` | Kinare ke woh character jinka code `U+0020` ya chhota hai | Unicode space `U+2003` reh jata hai |
| `strip()` | Kinare ki Unicode khali jagah bhi | `U+2003` bhi hat jata hai, naye code me yahi use karo |

:::check
Q: `"   ".isBlank()` aur `"   ".isEmpty()` kya dete hain?
- [ ] Dono `true`
- [x] `isBlank()` `true`, `isEmpty()` `false`
- [ ] Dono `false`
Why: Length `3` hai isliye `isEmpty()` `false` hai, par sab character khali jagah hain isliye `isBlank()` `true` hai.
:::

## Example

Ab poora program dekho. Space wali string aur Unicode space, dono ka farak saaf dikhega.

```java Java11Demo.java run
public class Java11Demo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        String name = "   ";
        System.out.println(name.isBlank());
        System.out.println(name.isEmpty());
        String city = "\u2003Java\u2003";
        System.out.println("[" + city.strip() + "]");
        System.out.println("[" + city.trim() + "]");
        String text = "a\nb\n";
        System.out.println(text.lines().count());
    }
}
```

```output
true
false
[Java]
[ Java ]
2
```

Har line ka matlab:

- `String name = "   ";` — naam me sirf teen space hain.
- `System.out.println(name.isBlank());` — sab khali jagah hai, isliye `true` print hua.
- `System.out.println(name.isEmpty());` — length `3` hai, `0` nahi, isliye `false` print hua.
- `String city = "\u2003Java\u2003";` — `Java` ke dono kinare Unicode space `U+2003` hai.
- `System.out.println("[" + city.strip() + "]");` — `strip()` ne Unicode space bhi hata diya. `[Java]` print hua.
- `System.out.println("[" + city.trim() + "]");` — `trim()` ne woh space chhod diya, isliye kinare par khali jagah dikhi.
- `String text = "a\nb\n";` — do line hain, aakhir me bhi line-break hai.
- `System.out.println(text.lines().count());` — lines `2` hain. Aakhiri line-break se khali line nahi bani.

:::check
Q: Java 11 me bina bahari library ke HTTP request bhejne ke liye kya aaya?
- [x] `java.net.http.HttpClient`
- [ ] `String.lines()`
- [ ] `var`
Why: Java 11 me standard library ke andar `HttpClient` aaya, isliye alag library zaroori nahi rahi.
:::

## Common mistakes

- Form check me `isEmpty()` use karna. Space wala naam pass ho jayega. `isBlank()` use karo.
- `null` check bhool jana. `null` par `isBlank()` bhi `NullPointerException` dega.
- Naye code me `trim()` likhna. Unicode space reh jayega. `strip()` use karo.
- `lines()` ki ginti me aakhiri khali line jodna. Woh banti hi nahi.

## Summary

- `isBlank()` sirf-space wali string ko bhi khali maanta hai. `isEmpty()` sirf length dekhta hai.
- `strip()` Unicode space bhi hatata hai. `trim()` purana hai aur woh space chhod deta hai.
- `lines()` line-line todta hai aur aakhiri khali line nahi banata.
- Java 11 me `var`, `java Main.java` seedha chalana, aur `HttpClient` bhi aaya.
- `null` check hamesha alag se karo.

## Practice

1. Khud try karo: `String input = "  Delhi  ";` lo. `input.isBlank()` print karo, phir `"[" + input.strip() + "]"` print karo.

:::answer
```java StripDemo.java run
public class StripDemo {
    public static void main(String[] args) {
        // khud try wala program
        String input = "  Delhi  ";
        System.out.println(input.isBlank());
        System.out.println("[" + input.strip() + "]");
    }
}
```

```output
false
[Delhi]
```

Andar `Delhi` hai, isliye `isBlank()` `false` aaya. `strip()` ne kinare ke space hataye, isliye `[Delhi]` print hua.
:::

:::fix
Task: Sirf-space wale `"   "` input ko pakdo taaki `REJECTED` print ho.
Hint: `name.isEmpty()` ki jagah `name.isBlank()` likho.
Why: `isEmpty()` length `3` dekh kar `false` deta hai, isliye galat input accept ho jata hai.
Expected: REJECTED
Code:
public class FixJava11 {
  public static void main(String[] args) {
    String name = "   ";
    if (name.isEmpty()) {
      System.out.println("REJECTED");
    } else {
      System.out.println("ACCEPTED");
    }
  }
}
:::

## Interview Q&A

:::qa
`isBlank()` aur `isEmpty()` me kya farak hai?
---
`isEmpty()` sirf length `0` check karta hai. `isBlank()` check karta hai ki sab character khali jagah hain ya string khali hai.
:::

:::qa
`strip()` aur `trim()` me kya farak hai?
---
`trim()` sirf `U+0020` tak ke character hatata hai. `strip()` Unicode space bhi hatata hai, isliye naye code me wahi sahi hai.
:::

:::qa
`lines()` kya karta hai?
---
String ko line-line tod kar stream deta hai. `\r\n` ek line-break hai aur aakhir me khali line nahi banti.
:::

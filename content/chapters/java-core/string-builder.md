---
title: StringBuilder
slug: string-builder
section: java-core
description: StringBuilder ek mutable character buffer deta hai taaki loops har pass par naya String banaye bina text jod sakein.
tags: [stringbuilder, stringbuffer, append]
template: concept
interview:
  prompt: "Building a report with += in a loop over 100k rows is slow, and someone suggests StringBuffer everywhere. In 90 seconds: explain the buffer, capacity and thread-safety trade-off."
  junior: "String is immutable so plus in loop makes many objects; StringBuilder appends in same buffer. StringBuffer is synchronized version, use it to be safe in all code."
  senior: "Each += creates a new String copying prior text, so 100k rows trend quadratic; StringBuilder appends into one mutable char buffer, growing capacity roughly by doubling, making length versus capacity distinct. Presize when size is known to avoid copies. StringBuffer adds synchronized methods most code does not need since builders are usually thread-confined; guard by never sharing one builder across threads without locking."
---

## Why it matters

Kabhi text tukdon me banta hai: pehle naam, phir nishaan, phir number. Loop me baar-baar text jodna ho to `String` har baar naya text banata hai. `StringBuilder` ek hi jagah text badalta rehta hai, isliye tez aur saaf hai.

### Pehle ye 3 baatein

- `String` immutable hai: purana text nahi badalta, `trim()` jaisa kaam naya text deta hai.
- Method ek ready-made kaam hai jo naam aur brackets se chalta hai, jaise `name.length()`.
- `+` se text aur number judte hain, jaise `"Total: " + total`.

## Definition

`StringBuilder` text banane ke liye ek badalne wali jagah hai. `append(...)` end me text jodta hai. `insert(...)` beech me text ghusata hai. `delete(...)` ek hissa hatata hai. Kaam ho jaye to `toString()` se final `String` milta hai. `String` se ulta, yahan purana text hi badalta hai, naya nahi banta.

## How it works

`StringBuilder` banane ke liye `new StringBuilder()` likhte hain. `new` ka matlab hai: ek nayi cheez banao. Khali brackets matlab shuruaat me text khali hai. Agar shuruaat ka text dena ho to `new StringBuilder("Java")` likho.

| Kaam | Kya karta hai |
| --- | --- |
| `append("Rahul")` | End me `Rahul` jodta hai |
| `append(90)` | End me number `90` jodta hai |
| `insert(0, "Name: ")` | Index `0` par, yani sabse pehle, text ghusata hai |
| `delete(0, 6)` | Index `0` se `5` tak ke akshar hatata hai |
| `reverse()` | Saare akshar ulta kar deta hai |
| `length()` | Abhi kitne akshar hain, woh deta hai |
| `toString()` | Final text `String` ke roop me deta hai |

`delete(0, 6)` me bhi end wala index shamil nahi hota, bilkul `substring` ki tarah. Index `0` se `5` tak kul 6 akshar hate.

:::check
Q: Loop ke andar 10,000 baar text jodne ke liye `String +` ki jagah `StringBuilder` kyun use karte hain?
- [ ] `StringBuilder` automatically thread-safe hota hai
- [x] `StringBuilder` usi buffer ko badalta hai aur har step par naya `String` object nahi banata
- [ ] `String +` loop ke andar compile nahi hota
Why: `String +` har iteration mein naya object banata hai (`O(n^2)`), jabki `StringBuilder.append()` `O(n)` mein kaam karta hai.
:::

## Example

Ab poora program dekho. Pehle naam aur marks jode, phir aage `Name: ` lagaya, phir wohi hissa hataya.

```java BuildText.java run
public class BuildText {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        StringBuilder sb = new StringBuilder();
        sb.append("Rahul");
        sb.append(" - ");
        sb.append(90);
        System.out.println(sb.toString());
        sb.insert(0, "Name: ");
        System.out.println(sb.toString());
        sb.delete(0, 6);
        System.out.println(sb.length());
        StringBuilder word = new StringBuilder("Java");
        word.reverse();
        System.out.println(word.toString());
    }
}
```

```output
Rahul - 90
Name: Rahul - 90
10
avaJ
```

Har line ka matlab:

- `StringBuilder sb = new StringBuilder();` — khali text banane wali jagah bani, naam `sb`.
- `sb.append("Rahul");` — text ab `Rahul` hai.
- `sb.append(" - ");` — text ab `Rahul - ` hai.
- `sb.append(90);` — number bhi jud gaya. Text ab `Rahul - 90` hai.
- `System.out.println(sb.toString());` — `Rahul - 90` print hua.
- `sb.insert(0, "Name: ");` — sabse pehle `Name: ` ghus gaya. Text ab `Name: Rahul - 90` hai.
- `System.out.println(sb.toString());` — `Name: Rahul - 90` print hua.
- `sb.delete(0, 6);` — pehle 6 akshar, yani `Name: `, hat gaye. Text wapas `Rahul - 90` ho gaya.
- `System.out.println(sb.length());` — `Rahul - 90` me 10 akshar hain, isliye `10` print hua.
- `StringBuilder word = new StringBuilder("Java");` — dusra builder `Java` text ke saath bana.
- `word.reverse();` — akshar ulta ho gaye: `avaJ`.
- `System.out.println(word.toString());` — `avaJ` print hua.

:::check
Q: `StringBuilder sb = new StringBuilder("ab"); sb.append("cd").reverse(); System.out.println(sb);` kya print karega?
- [ ] `abcd`
- [x] `dcba`
- [ ] `ba`
Why: `append("cd")` se `"abcd"` banta hai aur `reverse()` usi `StringBuilder` ko ulta karke `"dcba"` kar deta hai.
:::

### String, StringBuilder aur StringBuffer — kaun kab

Teeno text rakhte hain, farak badalne par hai:

| | String | StringBuilder | StringBuffer |
|---|---|---|---|
| Badal sakta hai? | Nahi, har `+` naya object | Haan, wahi buffer badalta hai | Haan, wahi buffer badalta hai |
| Thread-safe? | Haan (badalta hi nahi) | Nahi | Haan, har method `synchronized` |
| Speed | Loop me slow | Sabse tez | StringBuilder se slow |
| Kab use karein | Aam text, naam, message | Loop me text jodna | Lagbhag kabhi nahi |

`StringBuffer` purani class hai. Uske method ek-ek karke chalte hain (`synchronized`), isliye do thread ek saath use karein to text bigadta nahi. Par asal code me ek builder ek hi thread use karta hai, to ye suraksha bekaar ki keemat leti hai — isliye aaj `StringBuilder` hi chalta hai.

```java BufferDemo.java run
// StringBuffer aur StringBuilder: output ek, speed alag
public class BufferDemo {
    public static void main(String[] args) {
        StringBuffer buf = new StringBuffer("Namaste");
        buf.append(" Rahul");
        System.out.println(buf.toString());
        StringBuilder sb = new StringBuilder("Namaste");
        sb.append(" Rahul");
        System.out.println(sb.toString());
    }
}
```

Output:

```text
Namaste Rahul
Namaste Rahul
```

Dono ka output ek hai. Interview me poochha jaye to bolo: "StringBuffer thread-safe hai par slow hai, StringBuilder tez hai aur aam taur par wahi use hota hai."

## Common mistakes

- `sb.append("Rahul")` ka result kisi variable me save karne ki koshish karna. Zaroorat nahi hai, `sb` khud badal jata hai.
- Final text chahiye ho tab `toString()` bhool jana, jaise `String s = sb;`. Sahi hai `String s = sb.toString();`.
- Ek-do text jodne ke liye bhi `StringBuilder` banana. Chhote kaam ke liye `"Naam: " + name` hi kaafi hai. `StringBuilder` tab use karo jab loop me ya kai tukdon me text bane.

## Summary

- `StringBuilder` badalne wala text hai; `append` se wahi text badalta hai.
- `new StringBuilder()` se khali builder banta hai.
- `insert` beech me jodta hai, `delete` hissa hatata hai, `reverse` ulta karta hai.
- Final `String` ke liye `toString()` lagao.
- Loop me text jodne ke liye `StringBuilder` use karo, `String` par `+` nahi.

## Practice

1. Khud try karo: `StringBuilder` banao. Usme `"Patna"`, phir `" - "`, phir `800001` append karo. `toString()` print karo.

:::answer
```java MyBuilder.java run
public class MyBuilder {
    public static void main(String[] args) {
        // khud try wala program
        StringBuilder sb = new StringBuilder();
        sb.append("Patna");
        sb.append(" - ");
        sb.append(800001);
        System.out.println(sb.toString());
    }
}
```

```output
Patna - 800001
```

Teen tukde ek ke baad ek jude, isliye `Patna - 800001` print hua.
:::

:::fix
Task: `StringBuilder` constructor ka bug theek karo taaki `50 marks` print ho.
Hint: `new StringBuilder(50)` `50` capacity wala khaali buffer banata hai; text ke liye `"50"` quotes mein do.
Why: `int` argument wala constructor initial text nahi balki buffer capacity set karta hai.
Expected: 50 marks
Code:
public class FixBuilderInit {
  public static void main(String[] args) {
    StringBuilder sb = new StringBuilder(50);
    sb.append(" marks");
    System.out.println(sb);
  }
}
:::

## Interview Q&A

:::qa
`String` aur `StringBuilder` me kya farak hai?
---
`String` ka text badalta nahi, har kaam naya text deta hai. `StringBuilder` me wahi text badalta hai, jaise `append` se end me text jud jata hai.
:::

:::qa
Loop me text jodne ke liye `StringBuilder` kyu use karte hain?
---
`String` par `+` lagane se har baar naya text banta hai. `StringBuilder` me wahi text badhta hai, isliye loop me yahi sahi hai.
:::

:::qa
Final `String` kaise milti hai?
---
Kaam khatam hone par `toString()` chalao. Woh `StringBuilder` ka text `String` bana kar deta hai.
:::

---
title: Strings
slug: strings
section: java-core
description: String text ke liye ek immutable object hai—literals aur interned strings String pool mein rehte hain aur text equals() se compare hota hai, == se nahi.
tags: [string, equals, immutability]
template: concept
interview:
  prompt: "Two equal-looking strings fail ==, a password check uses ==, and text keeps changing in a loop. In 90 seconds: explain immutability, the pool and correct comparison."
  junior: "String is immutable and literals go to pool, so == works for literals. For user input use equals. Changing string in loop creates new strings, but compiler optimizes it fully."
  senior: "Strings are immutable, so every modification creates a new object; that enables safe sharing and pool reuse of literals, which is why == sometimes appears to work. == compares references, equals compares content, so input, database or new String values must use equals, e.g. a login token. Trade-off: immutability costs copies in loops, so use StringBuilder there; guard intern() abuse, which can bloat the pool."
---

## Why it matters

Naam, sheher, email — yeh sab text hai. Text ko saaf karna, bada akshar karna, aur dusre text se milana roz ka kaam hai. Yeh chapter `String` ke sabse zyada use hone wale kaam sikhata hai.

### Pehle ye 3 baatein

- `String` text rakhta hai, double quotes me, jaise `String name = "Rahul";`. `String` me `S` capital hai.
- Variable ki value `=` se badalti hai, jaise `age = 18;`. Type dobara nahi likhte.
- `System.out.println(...)` brackets ke andar wali cheez print karta hai.

## Definition

`String` text ke liye hota hai. Ek baar `String` ban gaya to uske akshar badle nahi ja sakte. Is baat ko immutable kehte hain, matlab "badla na ja sake". `trim()` ya `toUpperCase()` purane text ko nahi badalte. Yeh naya text bana kar dete hain. Naya text kisi variable me save karna padta hai.

## How it works

Kuch kaam yaad karo. Har kaam ke baad brackets `()` aate hain, kyunki yeh method hain. Method matlab ek ready-made kaam jo naam likh kar chalaya jata hai.

| Kaam | Kya karta hai | Example |
| --- | --- | --- |
| `length()` | Aksharon ki ginti deta hai | `"Rahul".length()` hai `5` |
| `trim()` | Aage-peeche ke spaces hatata hai | `"  Rahul  ".trim()` hai `"Rahul"` |
| `toUpperCase()` | Saare akshar bade karta hai | `"Rahul"` se `"RAHUL"` |
| `equals(...)` | Dusra text bilkul same hai ya nahi | `clean.equals("Rahul")` |
| `equalsIgnoreCase(...)` | Bade-chhote akshar ignore karke milata hai | `"Rahul"` aur `"rahul"` same |
| `substring(0, 3)` | Ek hissa kaat kar deta hai | `"Rahul"` se `"Rah"` |

`substring(0, 3)` me pehla number start hai aur dusra number end hai. End wala akshar shamil nahi hota. Isliye index `0`, `1`, `2` ke akshar aaye: `R`, `a`, `h`.

Text milane ke liye hamesha `equals()` use karo. `==` text nahi milata, woh kuch aur check karta hai, isliye uska jawab kabhi sahi kabhi galat aa sakta hai.

:::check
Q: `String s = "java"; s.toUpperCase(); System.out.println(s);` kya print karega?
- [ ] `JAVA`
- [x] `java`
- [ ] Compile error
Why: `String` immutable hota hai, isliye `s.toUpperCase()` naya `String` banata hai aur `s` ko nahi badalta.
:::

## Example

Ab poora program dekho. Naam ke aage-peeche spaces hain, unhe saaf karke print kiya hai.

```java NameText.java run
public class NameText {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        String raw = "  Rahul  ";
        String clean = raw.trim();
        String upper = clean.toUpperCase();
        System.out.println(raw.length());
        System.out.println(clean);
        System.out.println(upper);
        System.out.println(clean.equals("Rahul"));
        System.out.println(clean.equalsIgnoreCase("rahul"));
        System.out.println(clean.substring(0, 3));
    }
}
```

```output
9
Rahul
RAHUL
true
true
Rah
```

Har line ka matlab:

- `String raw = "  Rahul  ";` — text me aage 2 aur peeche 2 spaces hain.
- `String clean = raw.trim();` — `trim()` ne spaces hata kar naya text `"Rahul"` diya, jo `clean` me save hua. `raw` ab bhi purana wala hai.
- `String upper = clean.toUpperCase();` — naya text `"RAHUL"` bana aur `upper` me save hua.
- `System.out.println(raw.length());` — `raw` me 2 spaces + 5 akshar + 2 spaces = `9`, isliye `9` print hua. Dhyan do, `length()` ke baad brackets hain.
- `System.out.println(clean);` — saaf wala naam `Rahul` print hua.
- `System.out.println(upper);` — `RAHUL` print hua.
- `System.out.println(clean.equals("Rahul"));` — dono text bilkul same hain, isliye `true` print hua.
- `System.out.println(clean.equalsIgnoreCase("rahul"));` — bade-chhote akshar ignore hue, isliye `true` print hua.
- `System.out.println(clean.substring(0, 3));` — index `0` se `2` tak ke akshar, yani `Rah` print hua.

:::check
Q: Do `String` objects ka text content compare karne ke liye kya use karna chahiye?
- [ ] `a == b`
- [x] `a.equals(b)`
- [ ] `a = b`
Why: `==` memory references compare karta hai, jabki `.equals()` characters ka actual content check karta hai.
:::

## Common mistakes

- Sirf `raw.trim();` likhna aur naya text save na karna. `raw` purana hi rahega. Sahi hai `raw = raw.trim();` ya naya variable banana.
- Text milane ke liye `==` likhna, jaise `clean == "Rahul"`. Sahi tareeka hai `clean.equals("Rahul")`.
- `length` bina brackets ke likhna. Array me `marks.length` hota hai, lekin `String` me `name.length()` hota hai, brackets ke saath.

## Summary

- `String` immutable hai: purana text nahi badalta, har kaam naya text deta hai.
- Naya text hamesha variable me save karo, jaise `String clean = raw.trim();`.
- `length()` akshar ginata hai, `trim()` spaces hatata hai, `toUpperCase()` akshar bade karta hai.
- Text milane ke liye `equals()` use karo, `==` nahi.
- `substring(0, 3)` me end wala index shamil nahi hota.

## Practice

1. Khud try karo: `String city = "  patna  ";` lo. `trim()` karke saaf karo, phir `toUpperCase()` karke print karo. Saaf wale text ki `length()` bhi print karo.

:::answer
```java MyCityText.java run
public class MyCityText {
    public static void main(String[] args) {
        // khud try wala program
        String city = "  patna  ";
        String clean = city.trim();
        System.out.println(clean.toUpperCase());
        System.out.println(clean.length());
    }
}
```

```output
PATNA
5
```

Saaf text `patna` hai, bade aksharon me `PATNA`, aur uski length `5` hai.
:::

:::fix
Task: `String` immutability bug theek karo taaki `JAVA` uppercase mein print ho.
Hint: `s.toUpperCase()` ki returned value ko wapas `s = s.toUpperCase();` mein save karo.
Why: `String` immutable hota hai; `toUpperCase()` naya `String` lautaata hai aur purane `s` ko nahi badalta.
Expected: JAVA
Code:
public class FixStringUpper {
  public static void main(String[] args) {
    String s = "java";
    s.toUpperCase();
    System.out.println(s);
  }
}
:::

## Interview Q&A

:::qa
`String` immutable ka matlab kya hai?
---
Ek baar bana text badalta nahi. `trim()` ya `toUpperCase()` purana text nahi badalte, woh naya text bana kar dete hain.
:::

:::qa
Text milane ke liye `==` kyu nahi use karte?
---
`==` text ke akshar nahi milata. Text milane ke liye `equals()` use karo, jaise `clean.equals("Rahul")`.
:::

:::qa
`substring(0, 3)` me kaun se akshar aate hain?
---
Index `0`, `1` aur `2` ke akshar aate hain. End wala index `3` shamil nahi hota.
:::

---
title: Program ka Structure
slug: program-anatomy
section: java-core
description: Har runnable Java program ek class ke andar main se shuru hota hai, aur System.out terminal pe lines likhta hai.
tags: [class, main, println]
template: concept
interview:
  prompt: "A beginner asks why everything sits inside a class and what each word of public static void main(String[] args) means. In 90 seconds: walk through it and print vs println."
  junior: "Main is entry point and public static void is standard syntax we must write. String[] args takes input. Println prints with new line and print does not. Class is needed because Java is object oriented."
  senior: "The JVM launcher needs a public entry it can call without constructing an object, hence public static; void because it returns nothing to the OS except exit code, and String[] args carries command-line tokens. Everything lives in a class because Java organizes code as types. println adds a newline, print does not, printf formats. Guard: main with wrong signature compiles fine as an overload but the launcher reports main method not found."
---

## Why it matters

Har Java program ek fixed jagah se start hota hai. Woh jagah galat likho to program start hi nahi hoga, chahe baaki code sahi ho. Is chapter me sirf wohi fixed structure hai, line by line. Yeh samajh liya to har aage wala program padhna easy ho jayega.

### Pehle ye 3 baatein

- **JDK 21 installed hona chahiye; nahi hai to pehle setup chapter padho, kyunki bina iske program nahi chalega.**
- **Terminal, compile, run** — terminal woh window hai jahan command type karte hain; `javac Hello.java` code check karta hai (compile) aur `java Hello` program chalata hai (run).
- **File aur class ka naam** — `public class Hello` hai to file ka naam bilkul `Hello.java` hoga.

## Definition

Java program ek `class` ke andar likha jata hai. Class code ko ek naam ke andar group karti hai. Class ke andar `main` naam ka ek method hota hai; method lines ka ek group hai jiska ek naam hota hai. Program run karne par Java sabse pehle `main` ke andar wali lines chalata hai, upar se neeche, ek-ek karke. `System.out.println(...)` screen par text print karta hai aur phir nayi line par chala jata hai. Har line ke end me semicolon `;` lagta hai. Curly braces `{ }` batate hain ki class aur method kahan start aur kahan end hote hain.

## How it works

Sabse chhota Java program yeh hai. Ise `Hello.java` file mein likho, phir terminal mein `javac Hello.java` aur `java Hello` chalao. Pehle code dekho, phir har line ka matlab padho.

```java Hello.java run
public class Hello {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        System.out.println("Hello");
        System.out.println("Java");
    }
}
```

```output
Hello
Java
```

Ab har line, ek-ek karke:

- `public class Hello {` — ek class banayi jiska naam `Hello` hai. File ka naam bhi `Hello.java` hona chahiye, kyunki class `public` hai.
- `public static void main(String[] args) {` — yeh `main` method ki pehli line hai. Program yahin se start hota hai. `String[] args` bahar se aane wale words ki jagah hai; abhi hum use nahi kar rahe. Is poori line ko waise ka waisa likho.
- `System.out.println("Hello");` — screen par `Hello` print hota hai. Double quotes ke andar wala text waise ka waisa print hota hai.
- `System.out.println("Java");` — dusri line par `Java` print hota hai, kyunki pehla `println` nayi line par le gaya tha.
- Pehla `}` — `main` method khatam.
- Dusra `}` — class khatam.

Teen cheezein dhyan se dekho. Ek, `main` me `m` chhota hai. Java me capital aur small letter alag hain, isliye `Main` likha to program start nahi hoga. Do, har print wali line ke end me `;` hai. Semicolon ka matlab hai: yeh line yahan khatam. Teen, jitne `{` khule hain, utne hi `}` band hue hain. Ek brace miss hua to error aayega.

`print` aur `println` me sirf ek farak hai:

| Code | Kya hota hai |
| --- | --- |
| `System.out.print("Hello");` | `Hello` print hota hai, agli cheez usi line par print hogi |
| `System.out.println("Hello");` | `Hello` print hota hai, agli cheez nayi line par print hogi |

:::check
Q: Java program execution kahan se shuru hota hai?
- [ ] Class ki pehli line se
- [x] `public static void main(String[] args)` method se
- [ ] `import` line se
Why: JVM program chalate waqt sabse pehle `main` method dhundh kar wahin se execution shuru karta hai.
:::

## Example

Ab ek aur poora program. Ise `MyInfo.java` file mein likho, phir `javac MyInfo.java` aur `java MyInfo` chalao. Isme teen lines print hongi.

```java MyInfo.java run
public class MyInfo {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        System.out.println("Name: Rahul");
        System.out.println("City: Patna");
        System.out.println("Course: Java");
    }
}
```

```output
Name: Rahul
City: Patna
Course: Java
```

- `public class MyInfo {` — class ka naam `MyInfo` hai, isliye file ka naam `MyInfo.java` hai.
- `public static void main(String[] args) {` — program yahan se start hota hai.
- Teeno `println` lines ek ke baad ek chalti hain, isliye output bhi usi order me aata hai.
- Quotes ke andar `Name: Rahul` likha hai, isliye screen par exactly wahi dikhta hai, colon aur space ke saath.
- Aakhri do `}` pehle `main` ko, phir class ko band karte hain.

Bas itna hi hai. Class, uske andar `main`, aur `main` ke andar print wali lines. Har Java program isi shape me hoga.

:::check
Q: `System.out.print("A"); System.out.println("B"); System.out.print("C");` kya print karega?
- [ ] `A` phir nayi line par `B` phir `C`
- [x] Ek line par `AB`, phir nayi line par `C`
- [ ] Teeno alag-alag lines par
Why: `print` nayi line nahi deta isliye `A` aur `B` saath aate hain, jabki `println` ke baad cursor agli line par chala jata hai.
:::

## Common mistakes

- `Main` capital `M` se likhna. Sahi hai `main`, chhote `m` ke saath.
- Line ke end me `;` bhool jana. Har print wali line ke end me semicolon lagao.
- Class ka naam aur file ka naam alag rakhna. `public class Hello` hai to file `Hello.java` hi hogi.

## Summary

- Java program ek `class` ke andar likha jata hai.
- Program `main` method se start hota hai.
- `main` ke andar wali lines upar se neeche chalti hain.
- `System.out.println(...)` text print karke nayi line par jata hai.
- Har line ke end me `;` lagta hai aur har `{` ka ek `}` hota hai.

## Practice

1. Khud try karo: ek program likho jo pehli line me tumhara naam aur dusri line me tumhara sheher print kare. Class ka naam `AboutMe` rakho.

:::answer
File ka naam `AboutMe.java` rakho aur yeh likho. Naam aur sheher apna daal do. Phir `javac AboutMe.java` aur `java AboutMe` chalao.

```java
public class AboutMe {
    public static void main(String[] args) {
        System.out.println("Rahul");
        System.out.println("Patna");
    }
}
```

Output do lines me aayega: pehle naam, phir sheher.
:::

:::fix
Task: Is class ka missing closing brace theek karo taaki `Anatomy fixed` print ho.
Hint: Har opening `{` ke liye ek matching closing `}` hona chahiye.
Why: Class block ka closing `}` miss hone par compiler reached end of file while parsing error deta hai.
Expected: Anatomy fixed
Code:
public class FixBrace {
  public static void main(String[] args) {
    System.out.println("Anatomy fixed");
  }
:::

## Interview Q&A

:::qa
Java program kahan se start hota hai?
---
`main` method se. Java sabse pehle `main` ke andar wali lines chalata hai. Isliye har program me main method likhna zaroori hai, bina iske program start nahi hoga.
:::

:::qa
`print` aur `println` me kya farak hai?
---
`println` print ke baad nayi line par jata hai. `print` usi line par rehta hai. Isliye jab agli cheez nayi line se chahiye ho to println use karo.
:::

:::qa
`public class Hello` ki file ka naam kya hoga?
---
`Hello.java`. Public class ka naam aur file ka naam same hona chahiye. Naam alag rakha to compile error aayega aur program nahi chalega.
:::

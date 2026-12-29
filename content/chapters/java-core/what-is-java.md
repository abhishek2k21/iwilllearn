---
title: Java kya hai
slug: what-is-java
section: java-core
description: Java ek strict, bytecode-compiled programming language hai jo reliable backend services banane ke liye use hoti hai.
tags: [java, history, programming, gosling]
template: concept
code: none
interview:
  prompt: "A teammate says Java launched in 1991 and write-once-run-anywhere means zero setup on any server. In 90 seconds: correct both and place Java against C++ and Python."
  junior: "Java came in 1991 from Oak and runs anywhere because bytecode. It is slower than C++ and faster than Python generally. Any server can run jar directly without installing anything."
  senior: "Oak began in 1991, Java released in 1995, Oracle acquired Sun in 2010; teams standardize on LTS releases like 21. Source compiles to bytecode and a JVM per platform runs it, so portability needs a compatible JRE installed, not zero setup. Trade-off: managed memory and strong typing suit long-running backend services, versus C++ manual control and Python faster scripting; guard version mismatch, since Java 21 bytecode will not run on a Java 17 JVM."
---
## Why it matters

Java backend mein bahut use hoti hai. Backend matlab website ya app ka peeche wala hissa, jo data sambhalta hai. Bank, payment aur e-commerce companies apne server programs Java mein likhti hain. Is chapter mein sirf teen baatein hain: Java kya hai, Java kahan use hoti hai, aur hum kaun sa version use karenge. Asli code agle chapter se shuru hoga.

### Pehle ye 3 baatein

- **Program** — computer ko diye gaye steps ka set hai, jaise "yeh naam print karo".
- **Code** — woh steps likhne ka text hai, jo hum ek file mein likhte hain.
- **Computer / server** — server ek computer hai jo dusre computers ke kehne par kaam karta hai, jaise bank ka data dena.

## Definition

**Java ek programming language hai.** Programming language woh fixed rules hain jinse hum computer ko kaam batate hain. Java mein hum code `.java` file (code rakhne wali file) mein likhte hain. Phir Java ka ek tool us code ko check karke dusri file banata hai, aur woh file computer par chalti hai. Java mein har cheez ka type, matlab uski kism (jaise number ya text), pehle se fixed hota hai. Galat type likhne par program chalne se pehle hi error mil jata hai.

## How it works

Java zyada tar in jagahon par use hoti hai:

- **Backend server programs** — bank, payment aur shopping website ka peeche wala hissa jo data sambhalta hai.
- **Badi companies ke systems** — purane aur naye dono tarah ke bade programs Java mein bane hain.
- **Android apps** — bahut saara Android code Java mein likha hai.

Java ka naya version har 6 mahine mein aata hai. Companies har naya version nahi leti. Woh **LTS version** leti hain. LTS ka matlab hai lambe samay tak support milne wala version. Is course mein hum **JDK 21** use karenge. JDK woh packet hai jisme Java code likhne aur chalane ke tools hote hain. Agle chapter mein hum JDK 21 install karenge, matlab computer par lagayenge.

Java ka kaam 1991 mein Sun Microsystems mein shuru hua tha, pehle iska naam Oak tha. Java 1995 mein sabke saamne aayi, aur aaj Oracle ise sambhalta hai.

| Sawal | Jawab |
| --- | --- |
| Code kis file mein likhte hain? | `.java` file mein |
| Hum kaun sa version use karenge? | JDK 21 |
| Java sabse zyada kahan use hoti hai? | Backend server programs mein |
| Wahi program Windows aur Linux par chalega? | Haan, dono par Java install ho to |

:::check
Q: Java source code ko `javac` compile karke kis format mein badalta hai?
- [ ] Seedha Windows `.exe` file
- [x] Platform-independent bytecode (`.class`)
- [ ] HTML webpage
Why: `javac` `.java` file ko `.class` bytecode mein badalta hai jo har OS par JVM ke andar chal sakta hai.
:::

## Example

Yeh sabse chhota Java program hai, `Hello.java` file ka poora code. Chalane ke liye JDK 21 install hona chahiye; abhi sirf dekho, agle chapter mein tum yahi khud likhoge.

```java Hello.java run
public class Hello {
    public static void main(String[] args) {
        // Yeh line screen par text dikhati hai
        System.out.println("Hello");
    }
}
```

Output:

```output
Hello
```

Har line ka matlab:

- `public class Hello {` — `class` code ko ek naam ke andar rakhti hai; yahan naam `Hello` hai.
- `public static void main(String[] args) {` — program yahan se shuru hota hai. `String[] args` bahar se aane wale words ki jagah hai; abhi hum use nahi kar rahe.
- `System.out.println("Hello");` — screen par `Hello` print hota hai.
- Dono `}` upar khule hue hisso ko band karte hain.

### Khud try karo

`"Hello"` ki jagah apna naam likh do. Output mein kya aayega?

:::answer
Sirf tumhara naam print hoga. Baaki saari lines waisi hi rahengi, kyunki print hone wala text sirf `println` wali line mein hai.
:::

:::check
Q: Agar ek laptop par `.class` file ban gayi, toh doosre OS par chalane ke liye kya chahiye?
- [ ] Dobara `.java` code likhna hoga
- [x] Sirf us OS ka JVM chahiye
- [ ] Internet connection zaroori hai
Why: Bytecode same rehta hai, bas target OS par installed JVM use machine instructions mein chalata hai.
:::

## Common mistakes

- Java aur JavaScript ko ek samajhna. Dono alag language hain, sirf naam milta-julta hai.
- Sochna ki Java program bina kuch install kiye har computer par chal jayega. Har computer par Java install hona chahiye.
- Purana version install karna. Is course ke liye JDK 21 install karo, Java 8 nahi.

## Summary

- Java ek programming language hai jisme code `.java` file mein likhte hain.
- Java zyada tar backend server programs mein use hoti hai, jaise bank aur payment systems.
- Java mein type pehle se fixed hota hai, isliye galti program chalne se pehle pakdi jati hai.
- Is course mein hum JDK 21 use karenge, jo ek LTS version hai.
- Wahi Java program Windows aur Linux dono par chal sakta hai, bas dono par Java install ho.

## Practice

1. Ek dost kehta hai: "Java aur JavaScript ek hi hai, aur Java file bina kuch install kiye har computer par chal jayegi." Usne do galtiyan ki hain. Woh do galtiyan batao.

:::answer
Pehli galti: Java aur JavaScript do alag language hain. Dusri galti: Java program chalane ke liye computer par Java install hona chahiye, bina install kiye program nahi chalega.
:::

:::fix
Task: Is code mein syntax error theek karo taaki `Java is running` print ho.
Hint: Har Java statement ke end mein semicolon `;` lagta hai.
Why: Statement ke end mein `;` miss hone par `javac` compile error deta hai.
Expected: Java is running
Code:
public class FixSemicolon {
  public static void main(String[] args) {
    System.out.println("Java is running")
  }
}
:::

## Interview Q&A

:::qa
Java kahan use hoti hai?
---
Java zyada tar backend server programs mein use hoti hai, jaise bank, payment aur e-commerce systems. Badi companies ke bade systems aur bahut saara Android code bhi Java mein hai.
:::

:::qa
Hum JDK 21 kyun use karte hain?
---
JDK 21 ek LTS version hai, matlab ise lambe samay tak support milta hai. Companies bhi LTS version hi use karti hain, isliye seekhne ke liye bhi wahi sahi hai.
:::

:::qa
Java kab aayi?
---
Java ka kaam 1991 mein Sun Microsystems mein Oak naam se shuru hua tha. Java 1995 mein release hui, aur aaj Oracle ise sambhalta hai.
:::

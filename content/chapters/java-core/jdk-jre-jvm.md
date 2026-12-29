---
title: JDK, JRE, aur JVM
slug: jdk-jre-jvm
section: java-core
description: javac .java source ko portable bytecode mein compile karta hai, aur JVM us bytecode ko ek Java runtime (JDK ya runtime image) ke andar chalati hai.
tags: [jdk, jre, jvm, bytecode]
template: concept
interview:
  prompt: "A server gets .java files but no build, a jar compiled on Java 21 fails on a Java 17 runtime, and the same jar runs on Windows and Linux. In 90 seconds: separate javac, bytecode, JVM, JDK and JRE."
  junior: "javac is JVM which runs Java program. Jar fails because Java version is different, we should install same JDK everywhere. Java runs on all OS because bytecode is like exe file for all systems."
  senior: "javac, in the JDK, compiles .java to portable .class bytecode; the JVM in a runtime loads, verifies and executes it, interpreting first and JIT-compiling hot methods to native code, so Java is both compiled and interpreted. JDK means compiler, tools and runtime; JRE is the older name for runtime only. One jar runs on Windows and Linux because each OS has its own JVM for the same bytecode. But class files from Java 21 throw UnsupportedClassVersionError on 17, so I set the release target to production. A runtime-only server needs the built jar."
---
## Why it matters

JDK, JRE aur JVM — yeh teen naam baar baar aayenge. Confusion yahi hota hai ki kaun kya karta hai. Is chapter mein teeno ka kaam alag alag samjhoge.

### Pehle ye 3 baatein

- **JDK 21 installed hona chahiye; nahi hai to pehle setup chapter padho, kyunki bina iske commands nahi chalengi.**
- **`javac` aur `java`** — `javac` code check karke `.class` file banata hai, aur `java` us file ko chalata hai.
- **`.java` file aur class** — code `.java` file mein hota hai, aur `public class RunNote` hai to file ka naam `RunNote.java` hota hai.

## Definition

Teeno ka matlab ek ek line mein:

- **JVM (Java Virtual Machine)** woh program hai jo tumhara Java code asal mein chalata hai.
- **JRE (Java Runtime Environment)** mein JVM aur ready-made code ki library hoti hai. Yeh sirf program chalane ke liye hai.
- **JDK (Java Development Kit)** mein JRE ke saath code likhne ke tools bhi hote hain, jaise `javac`.

## How it works

Tumhara code chaar steps mein chalta hai:

1. Tum `Hello.java` file mein code likhte ho.
2. Tum terminal (command type karne wali window) mein `javac Hello.java` chalate ho. `javac` code mein galti check karta hai; is check ko compile karna kehte hain.
3. Galti na ho to `Hello.class` file banti hai. Is file ke andar **bytecode** hota hai.
4. Tum `java Hello` chalate ho. JVM `Hello.class` padhta hai aur program chalata hai.

Bytecode computer ki apni language nahi hai. JVM use padh kar computer ko samjhata hai. Isi liye wahi `.class` file Windows aur Linux dono par chalti hai, bas dono par JVM hona chahiye.

Java 21 se bani `.class` file purane Java 17 par nahi chalegi. Chalane wale computer ka Java utna hi ya naya hona chahiye.

Aaj kal alag se JRE install nahi karte. JDK 21 install karne se sab mil jata hai: `javac` bhi aur JVM bhi.

| Naam | Kaam | Kiske liye |
| --- | --- | --- |
| JDK | Code likhne aur chalane ke saare tools | Program banane wale ke liye |
| JRE | JVM aur ready-made library | Sirf program chalane ke liye |
| JVM | Bytecode ko asal mein chalata hai | Har chalte hue Java program ke andar |

:::check
Q: Agar aapko sirf bana hua Java program chalana hai (code compile nahi karna), toh kya kaafi hai?
- [x] JRE (ya sirf JVM + libraries)
- [ ] Sirf `javac`
- [ ] Sirf text editor
Why: Program run karne ke liye JRE kaafi hai; JDK tab chahiye jab aap code compile aur develop karte ho.
:::

## Example

`RunNote.java` naam ki file mein yeh poora program likho:

```java RunNote.java run
public class RunNote {
    public static void main(String[] args) {
        // Dono lines JVM print karta hai
        System.out.println("Code compile ho gaya");
        System.out.println("JVM program chala raha hai");
    }
}
```

Output:

```output
Code compile ho gaya
JVM program chala raha hai
```


Har line ka matlab:

- `public class RunNote {` — `class` code ko ek naam ke andar rakhti hai; yahan naam `RunNote` hai, isliye file ka naam `RunNote.java` hoga.
- `public static void main(String[] args) {` — program yahan se shuru hota hai. `String[] args` bahar se aane wale words ki jagah hai; abhi hum use nahi kar rahe.
- Pehli `println` line `Code compile ho gaya` print karti hai.
- Dusri `println` line `JVM program chala raha hai` print karti hai.

Chalane ke commands:

```bash
javac RunNote.java
java RunNote
```


Ab ek aur poora program, `ClassFile.java` file mein. Yeh sirf ek line print karta hai:

```java ClassFile.java run
public class ClassFile {
    public static void main(String[] args) {
        // Yeh line .class file se chalti hai
        System.out.println("Class file chal rahi hai");
    }
}
```

Output:

```output
Class file chal rahi hai
```


Commands wahi hain: pehle `javac ClassFile.java`, phir `java ClassFile`.


`javac` ke baad folder mein `ClassFile.java` aur `ClassFile.class` dono hongi. `java` command `.class` file chalata hai, `.java` nahi padhta.

### Khud try karo

`javac ClassFile.java` chalane ke baad `ClassFile.class` file delete kar do. Phir `java ClassFile` chalao. Kya hoga?

:::answer
Error aayega aur program nahi chalega. JVM `.class` file chalata hai, aur woh file ab hai hi nahi. `javac ClassFile.java` dobara chalao, `.class` file phir ban jayegi.
:::

:::check
Q: JDK, JRE aur JVM ko bahar se andar ke order mein kaise rakhte hain?
- [ ] JVM > JRE > JDK
- [x] JDK > JRE > JVM
- [ ] JRE > JDK > JVM
Why: JDK ke andar JRE (tools + compiler ke saath) hota hai, aur JRE ke andar JVM aur core libraries hoti hain.
:::

## Common mistakes

- `javac` ko JVM samajhna. `javac` sirf `.class` file banata hai, program JVM chalata hai.
- `java RunNote.class` likhna. `java` ke saath sirf class ka naam likhte hain: `java RunNote`.
- Sirf `.java` file dusre computer par bhej kar chalane ki koshish karna. Wahan chalane ke liye `.class` file chahiye.

## Summary

- JVM woh program hai jo Java bytecode ko asal mein chalata hai.
- JRE mein JVM aur ready-made library hoti hai, sirf program chalane ke liye.
- JDK mein JRE ke saath `javac` jaise code likhne ke tools bhi hote hain.
- `javac` `.java` file se `.class` file banata hai, aur `java` command JVM se use chalata hai.
- Wahi `.class` file Windows aur Linux dono par chalti hai, bas dono par JVM hona chahiye.

## Practice

1. Ek dusre computer (server) par `javac` install nahi hai, phir bhi `java RunNote` chalane par dono lines print ho jati hain. Folder mein kaun si file zaroor hogi?

:::answer
Folder mein `RunNote.class` file zaroor hogi. JVM `.class` file ke andar ka bytecode chalata hai. Program chalane ke liye `.java` file ki zaroorat nahi hoti.
:::

:::fix
Task: `main` method ki signature theek karo taaki JVM ise chalakar `JVM ready` print kare.
Hint: Classic `main` method ko parameter `String[] args` chahiye hota hai.
Why: JVM program launch karte waqt `public static void main(String[] args)` signature dhundhta hai.
Expected: JVM ready
Code:
public class FixMain {
  public static void main() {
    System.out.println("JVM ready");
  }
}
:::

## Interview Q&A

:::qa
JDK, JRE aur JVM mein kya farak hai?
---
JVM bytecode chalata hai. JRE mein JVM aur ready-made library hoti hai, sirf program chalane ke liye. JDK mein JRE ke saath `javac` jaise tools bhi hote hain, code banane ke liye.
:::

:::qa
Bytecode kya hai?
---
Bytecode woh code hai jo `javac` `.class` file ke andar likhta hai. Yeh computer ki apni language nahi hai. JVM ise padh kar program chalata hai.
:::

:::qa
Ek hi `.class` file Windows aur Linux dono par kaise chalti hai?
---
`.class` file dono par ek hi rehti hai. Har system par usi system ka JVM hota hai. JVM bytecode ko padh kar apne computer ko samjhata hai, isliye file badalni nahi padti.
:::

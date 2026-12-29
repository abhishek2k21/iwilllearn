---
title: Setup aur Hello World
slug: setup-hello-world
section: java-core
description: JDK 21 install karo, PATH set karo, aur terminal se apna pehla Java program compile aur run karo.
tags: [jdk, hello-world, setup]
template: concept
interview:
  prompt: "javac is not recognized, the file is hello.java but class is Hello, and a teammate confuses javac with java. In 90 seconds: fix the setup and the two-step run."
  junior: "Install JDK and restart terminal; PATH maybe. Rename file or class so they match. javac runs program and java compiles it, order is not very important if both work."
  senior: "Install JDK 21 and put its bin on PATH, then verify java -version and javac -version in a fresh terminal; JRE alone has no compiler. A public class Hello must live in Hello.java exactly, case included. javac compiles source to Hello.class bytecode, java launches the JVM on that class. Guard: running java Hello.java single-file mode hides the compile step, so know both when build errors appear."
---
## Why it matters

Java code chalane se pehle computer par Java lagana padta hai. Bina iske koi program nahi chalega. Is chapter mein hum JDK 21 install karenge, check karenge ki woh sahi laga hai, aur apna pehla program chalayenge. Yeh program chal gaya to samjho setup sahi hai.

### Pehle ye 3 baatein

- **Java aur `.java` file** — Java woh language hai jisme hum code likhte hain, aur code `.java` naam wali file mein hota hai.
- **JDK 21** — Java ka woh version hai jo is course mein use hoga, jisme code chalane ke tools hain.
- **Terminal aur command** — terminal woh window hai jahan hum type karke computer ko order dete hain; us order ko command kehte hain.

## Definition

**JDK ka matlab hai Java Development Kit.** Yeh woh packet hai jisme Java code likhne aur chalane ke tools hote hain. Isme do main tools hain: `javac` tumhara code check karke `.class` file banata hai — is check ko compile karna kehte hain, aur `java` us file ko chalata hai. **Hello World** sabse chhota Java program hai jo sirf ek line print karta hai. Yeh chal jaye to matlab JDK sahi kaam kar raha hai.

## How it works

Setup ke steps ek ek karke karo:

1. **Eclipse Temurin 21** ya **Oracle JDK 21** download karo. Version 21 hi lena hai.
2. Use install karo, matlab computer par laga do taaki woh use ho sake.
3. Ek **naya terminal** kholo. Agar terminal pehle se khula hai to use band karke dobara kholo, kyunki purana terminal purani setting rakhta hai.
4. Yeh command chalao:

```bash
java -version
```

Sample output aisa aayega. Tumhara chhota number thoda alag ho sakta hai, lekin 21 zaroor hona chahiye:

```text
openjdk version "21.0.5" 2024-10-15 LTS
```

5. Ab yeh command chalao:

```bash
javac -version
```

Output `javac 21.0.5` jaisa aayega.

Agar `javac` par "command not found" aaye, to ya JDK sahi se install nahi hua hai, ya sirf runtime install hai. Runtime matlab sirf program chalane wala hissa, jisme code check karne wala `javac` nahi hota. JDK 21 dobara install karo aur naya terminal khol kar phir check karo.

| Command | Kaam |
| --- | --- |
| `javac Hello.java` | Code check karke `Hello.class` file banata hai |
| `java Hello` | `Hello.class` file ko chalata hai |
| `java -version` | Install hua Java version dikhata hai |

:::check
Q: Agar file ka naam `Hello.java` hai, toh `public class` ka naam kya hona chahiye?
- [ ] `Main`
- [x] `Hello`
- [ ] Koi bhi naam chalega
Why: Java mein `public class` ka naam aur `.java` file ka naam bilkul same hona chahiye.
:::

## Example

Code likhne wale app (text editor) mein ek file banao jiska naam `Hello.java` ho. Usme yeh poora code likho:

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

- `public class Hello {` — `class` code ko ek naam ke andar rakhti hai; yahan naam `Hello` hai, isliye file ka naam bhi bilkul `Hello.java` hoga.
- `public static void main(String[] args) {` — program yahan se shuru hota hai. `String[] args` bahar se aane wale words ki jagah hai; abhi hum use nahi kar rahe.
- `System.out.println("Hello");` — screen par `Hello` print hota hai.
- Dono `}` upar khule hue hisso ko band karte hain.

Ab terminal mein woh folder (file rakhne wali jagah) kholo jahan file hai, aur yeh do commands chalao:

```bash
javac Hello.java
java Hello
```

Pehli command `Hello.class` file banati hai. Dusri command program chalati hai. Dhyaan do: `java` ke saath sirf `Hello` likhte hain, `Hello.class` nahi.


Ab ek aur program dekho. Isme do `println` lines hain:

```java SetupCheck.java run
public class SetupCheck {
    public static void main(String[] args) {
        // Dono lines print hui to setup sahi hai
        System.out.println("Java chal gaya");
        System.out.println("Setup sahi hai");
    }
}
```

Output:

```output
Java chal gaya
Setup sahi hai
```


Ise bhi waisi hi chalao: pehle `javac SetupCheck.java`, phir `java SetupCheck`.


Har `println` apni line print karke nayi line par chala jata hai. Isliye dono lines alag alag dikhti hain.

### Khud try karo

`Hello.java` mein `"Hello"` badal kar `"Namaste"` kar do aur file save karo. Phir bina `javac` chalaye seedha `java Hello` chalao. Kya print hoga?

:::answer
Ab bhi `Hello` print hoga. `java` purani `Hello.class` file chalata hai, tumhari nayi file nahi padhta. Pehle `javac Hello.java` chalao, phir `java Hello` chalao, tab `Namaste` print hoga.
:::

:::check
Q: `javac Hello.java` chalane ke baad program run karne ki sahi command kya hai?
- [ ] `java Hello.class`
- [x] `java Hello`
- [ ] `javac Hello`
Why: `java` command ko sirf class ka naam (`Hello`) chahiye hota hai, `.class` extension nahi.
:::

## Common mistakes

- File ka naam galat rakhna. `public class Hello` hai to file `Hello.java` hi hogi, `hello.java` nahi chalegi.
- `java Hello.class` likhna. `java` ke saath sirf class ka naam likhte hain: `java Hello`.
- Code badal kar `javac` na chalana. Phir purani `.class` file chalti hai aur purana output aata hai.

## Summary

- JDK 21 install karne se Java code likhne aur chalane ke tools mil jate hain.
- Setup check karne ke liye naye terminal mein `java -version` aur `javac -version` chalao, dono mein 21 aana chahiye.
- `public class Hello` hai to file ka naam bilkul `Hello.java` hona chahiye.
- Program chalane ke do steps hain: pehle `javac Hello.java`, phir `java Hello`.
- Code badalne ke baad `javac` dobara chalao, warna purana output aayega.

## Practice

1. `java -version` mein 21 dikh raha hai, lekin `javac -version` par "command not found" aa raha hai. Kya galat hai aur kya karna chahiye?

:::answer
JDK sahi se install nahi hai, ya sirf runtime install hai jisme `javac` nahi hota. JDK 21 install karo, naya terminal kholo, aur `javac -version` dobara check karo.
:::

:::fix
Task: Is code mein method name ka typo theek karo taaki `Hello World!` print ho.
Hint: `System.out` par sahi method `println` hai, `printline` nahi.
Why: Java mein method ka exact naam `println` hai; galat spelling par symbol not found compile error aata hai.
Expected: Hello World!
Code:
public class FixPrint {
  public static void main(String[] args) {
    System.out.printline("Hello World!");
  }
}
:::

## Interview Q&A

:::qa
`javac` aur `java` mein kya farak hai?
---
`javac` compiler hai. Yeh `.java` file ko check karke `.class` file banata hai. `java` us `.class` file ko chalata hai. Pehle `javac` chalta hai, phir `java`.
:::

:::qa
File ka naam class ke naam jaisa kyun hona chahiye?
---
Java ka rule hai: `public class Hello` hai to file ka naam `Hello.java` hi hoga, bade chhote akshar bhi bilkul ek jaise. Naam alag hua to `javac` error de dega aur program nahi chalega.
:::

:::qa
Code badla, phir bhi purana output kyun aaya?
---
Kyunki `javac` dobara nahi chalaya gaya. `java` purani `.class` file chalata hai. Code badalne ke baad pehle `javac` chalao, phir `java` chalao.
:::

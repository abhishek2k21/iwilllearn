---
title: Input Read Karna
slug: reading-input
section: java-core
description: Scanner standard input se lines aur numbers padhta hai, aur nextInt() ke baad bache newline ko handle karna zaroori hai.
tags: [scanner, input]
template: concept
interview:
  prompt: "After nextInt, the next nextLine returns empty and the name is skipped. In 90 seconds: explain the newline trap and how many Scanners you keep."
  junior: "Scanner reads input; nextInt reads number and nextLine reads name. Empty name is a Scanner bug, create new Scanner for name. Close scanner after each read to be clean."
  senior: "nextInt consumes digits but leaves the Enter newline buffered, so the following nextLine returns that empty remainder; consume it with one extra nextLine or read lines and parse. Keep exactly one Scanner on System.in for the program and do not close it, since closing closes System.in for everyone. Guard bad input: nextInt on text throws InputMismatchException and leaves the token, so handle or validate with hasNextInt."
---

## Why it matters

Ab tak har value code me likhi thi. Real program user se value leta hai: naam type karo, age type karo, program use use kare. Java me keyboard se input lene ka sabse simple tareeka `Scanner` hai.

### Pehle ye 3 baatein

- Variable naam hai jisme value store hoti hai; type batata hai kaisi: `String` text, `int` poora number, `double` decimal.
- Program `main` se start hota hai (class/main lines aise hi likho); `System.out.println(...)` screen par print karta hai.
- Upar wali `import` line Java ko batati hai ki bahar ka kaun sa ready-made tool use hoga.

## Definition

`Scanner` Java ka ek ready-made tool hai jo keyboard se input padhta hai. Input matlab woh value jo user keyboard se type karta hai. Program ke start me ek `Scanner` banate hain. Phir `nextLine()` se poori line ka text milta hai, `nextInt()` se poora number milta hai, aur `nextDouble()` se decimal number milta hai. Jo value mili, use ek variable me store kar lete hain. Phir woh variable baaki program me normal tareeke se use hota hai.

## How it works

Pehle sabse simple program: naam padho, naam print karo. User `Meera` type karke Enter dabayega.

```java Greet.java run stdin:Meera
import java.util.Scanner;

public class Greet {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String name = sc.nextLine();
        System.out.println("Hello " + name);
    }
}
```

```output
Hello Meera
```

Har nayi line ka matlab:

- `import java.util.Scanner;` — yeh line file ke sabse upar hoti hai, class se bhi pehle. Iska matlab hai: mujhe Java ka `Scanner` tool use karna hai. Yeh line bhool gaye to `Scanner` par error aayega.
- `Scanner sc = new Scanner(System.in);` — ek `Scanner` bana aur uska naam `sc` rakha. `System.in` ka matlab hai keyboard. Yani yeh scanner keyboard se padhega.
- `String name = sc.nextLine();` — program yahan ruk jata hai. User jo type karke Enter dabata hai, woh poori line `name` me store ho jati hai. User ne `Meera` type kiya, to `name` me `Meera` gaya.
- `System.out.println("Hello " + name);` — `Hello ` text aur `name` ki value jud kar print hui: `Hello Meera`. Dhyan do, `Hello` ke baad ek space hai, isliye output me bhi space aaya.

Teen padhne wale method yaad karo. Method matlab ek ready-made kaam, jo uska naam likh kar bulate hain, jaise `sc.nextLine()`:

| Method | Kya padhta hai | Kis variable me rakho |
| --- | --- | --- |
| `sc.nextLine()` | Poori line ka text | `String` |
| `sc.nextInt()` | Poora number | `int` |
| `sc.nextDouble()` | Decimal number | `double` |

Ab woh galti jo sabko phasati hai. Maan lo pehle age padhni hai, phir naam. Yeh code galat hai:

```java
int age = sc.nextInt();
String name = sc.nextLine();
```

User `17` type karke Enter dabata hai. `nextInt()` sirf `17` uthata hai. Enter wala hissa wahi reh jata hai. Phir `nextLine()` usi bache hue Enter ko padh leta hai aur khaali text de deta hai. Naam padhne ka mauka hi nahi milta. Naam khaali reh jata hai.

Fix ek line ka hai. `nextInt()` ke turant baad ek extra `sc.nextLine();` likh do. Yeh line bache hue Enter ko kha jati hai. Uske baad wala `nextLine()` asli naam padhta hai.

:::check
Q: `sc.nextInt();` ke baad extra `sc.nextLine();` kyun likhte hain?
- [ ] `Scanner` ko close karne ke liye
- [x] `nextInt()` ke baad buffer mein bacha hua Enter (`\n`) clear karne ke liye
- [ ] Agla number double format mein padhne ke liye
Why: `nextInt()` sirf number padhta hai aur Enter (`\n`) chhod deta hai, jise agla `nextLine()` khaali string samajh kar padh leta hai.
:::

## Example

Ab sahi program. Pehle age, phir naam, phir marks. User `17`, `Rahul`, `87.5` type karega, har baar Enter dabakar.

```java StudentInput.java run stdin:17|Rahul|87.5
import java.util.Scanner;

public class StudentInput {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        int age = sc.nextInt();
        sc.nextLine();
        String name = sc.nextLine();
        double marks = sc.nextDouble();

        System.out.println("Age: " + age);
        System.out.println("Name: " + name);
        System.out.println("Marks: " + marks);
    }
}
```

```output
Age: 17
Name: Rahul
Marks: 87.5
```

Har line ka matlab:

- `import java.util.Scanner;` — `Scanner` tool manga liya. Yeh line sabse upar hai.
- `Scanner sc = new Scanner(System.in);` — keyboard se padhne wala scanner bana, naam `sc`.
- `int age = sc.nextInt();` — program ruka. User ne `17` type karke Enter dabaya. `age` me `17` gaya. Enter wala hissa abhi bacha hai.
- `sc.nextLine();` — yeh extra line bache hue Enter ko kha gayi. Iska jawab kisi variable me nahi rakha, kyunki woh khaali hai. Yahi woh fix hai.
- `String name = sc.nextLine();` — program phir ruka. User ne `Rahul` type karke Enter dabaya. `name` me `Rahul` gaya.
- `double marks = sc.nextDouble();` — user ne `87.5` type kiya. `marks` me `87.5` gaya.
- Teeno `println` lines teeno values print karti hain, label ke saath.

Rule yaad rakho: `nextInt()` ya `nextDouble()` ke baad `nextLine()` padhna hai to beech me ek extra `sc.nextLine();` zaroor likho. Sirf `nextLine()` hi padh rahe ho to extra line ki zaroorat nahi hai.

:::check
Q: Agar user input mein `"Meera Sharma"` type kare aur aap `sc.next()` chalayein, toh kya milega?
- [ ] `"Meera Sharma"`
- [x] `"Meera"`
- [ ] Compile error
Why: `next()` pehle whitespace (space) par ruk jata hai; poori line padhne ke liye `nextLine()` use karte hain.
:::

## Common mistakes

- `import java.util.Scanner;` bhool jana. Yeh line file ke sabse upar, class se pehle likho.
- `nextInt()` ke baad extra `sc.nextLine();` na likhna. Naam khaali aa jayega aur program naam poochhe bina aage badh jayega.
- `nextInt()` par text type karna, jaise age ki jagah `Rahul`. Program error dekar ruk jayega. Number wali jagah number hi type karo.

## Summary

- `Scanner` keyboard se input padhta hai.
- File ke upar `import java.util.Scanner;` likhna zaroori hai.
- `nextLine()` text, `nextInt()` poora number aur `nextDouble()` decimal number padhta hai.
- Mili hui value ek variable me store karte hain.
- `nextInt()` ke baad `nextLine()` se pehle ek extra `sc.nextLine();` likhte hain.

## Practice

1. Khud try karo: user se pehle roll number (`int`) lo, phir naam (`String`) lo. Dono print karo. Extra wali line mat bhoolna.

:::answer
```java
import java.util.Scanner;

public class RollName {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int roll = sc.nextInt();
        sc.nextLine();
        String name = sc.nextLine();
        System.out.println("Roll: " + roll);
        System.out.println("Name: " + name);
    }
}
```

User `5` type karke Enter dabaye, phir `Meera` type karke Enter dabaye, to output hoga: pehli line `Roll: 5`, dusri line `Name: Meera`.
:::

:::fix
Task: `Scanner` buffer bug theek karo taaki input `17` aur `Rahul` ke saath `Hello Rahul` print ho.
Hint: `sc.nextInt();` ke turant baad leftover newline hatane ke liye ek extra `sc.nextLine();` likho.
Why: `nextInt()` number ke baad `\n` buffer mein chhod deta hai, jise agla `nextLine()` khaali string maan kar padh leta hai.
Expected: Hello Rahul
Stdin: 17|Rahul
Code:
import java.util.Scanner;

public class FixInput {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int age = sc.nextInt();
    String name = sc.nextLine();
    System.out.println("Hello " + name);
  }
}
:::

## Interview Q&A

:::qa
`nextInt()` ke baad `nextLine()` khaali kyun deta hai?
---
`nextInt()` number uthata hai lekin Enter wala hissa chhod deta hai. Agla `nextLine()` wahi bacha hua Enter padh kar khaali text de deta hai. Beech me ek extra `sc.nextLine();` likhne se yeh theek ho jata hai.
:::

:::qa
`import java.util.Scanner;` kyun likhte hain?
---
`Scanner` Java ke `java.util` hisse me hai. Import line Java ko batati hai ki yeh tool use hoga. Bina import ke `Scanner` par error aata hai.
:::

:::qa
`nextLine()`, `nextInt()` aur `nextDouble()` me kya farak hai?
---
`nextLine()` poori line ka text deta hai. `nextInt()` poora number deta hai. `nextDouble()` decimal number deta hai.
:::

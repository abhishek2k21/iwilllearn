---
title: Text blocks
slug: text-blocks
section: java-core
description: Text blocks (""") source code mein multi-line strings saaf rakhte hain aur shared incidental indentation apne aap hata dete hain.
tags: [text-block, string, sql]
template: concept
interview:
  prompt: "A SQL query is unreadable with escapes and plus signs, and indentation changes the string content. In 90 seconds: how do text blocks handle incidental indentation?"
  junior: "Text block with triple quotes keeps multiline text clean for SQL or JSON. All indentation in code becomes part of string, so keep it at left margin to avoid spaces."
  senior: "Text blocks keep SQL or JSON readable; the compiler strips incidental indentation based on the least-indented line or closing delimiter, so code indentation does not pollute content, while extra indentation beyond that is preserved. Trade-off versus files: embedded text is fine for small fixed queries, external files suit large templates. Guard trailing spaces, which are stripped, and use formatted placeholders carefully to avoid injection-style string building for SQL."
---

## Why it matters

Kai line ka text purane tareeke se likho to har line par quote, `\n` aur `+` lagana padta hai. Ek bhi choota to text bigad jata hai. Text block me text waisa hi likho jaisa woh hai.

### Pehle ye 3 baatein

- `String` text rakhti hai, jaise `"Meera"`.
- `\n` ka matlab hai nayi line. Purane tareeke me har line ke aakhir me yeh likhna padta tha.
- `System.out.print` nayi line nahi deta. `println` print ke baad nayi line deta hai.

## Definition

Text block kai line ki `String` likhne ka tareeka hai. Yeh `"""` se shuru hota hai aur `"""` par khatam hota hai. Shuru wale `"""` ke baad nayi line dena zaroori hai. Usi line par text shuru nahi kar sakte.

## How it works

Code me text block andar ki taraf likha hota hai, taaki code saaf dikhe. Woh left wale space text ka hissa nahi bante. Compiler sab line me common left space hata deta hai. Ise incidental indentation kehte hain. Incidental matlab woh space jo sirf code saaf dikhane ke liye hai, text ke liye nahi.

Band hone wale `"""` ki jagah tay karti hai ki kitna space katega. Band wala `"""` text ke barabar rakho to left space kat jayega. Use aur left le jao to text me space reh jayega. Kisi line me extra space chahiye to woh line aur andar likho, woh space bachega.

Text block ke aakhir me ek nayi line apne aap aa jati hai, kyunki aakhri line ke baad band wala `"""` nayi line par hai. Line ke aakhir wale space compiler hata deta hai. Pakka space chahiye to `\s` likho.

Text block SQL, JSON aur HTML ke liye kaam ka hai. Value bharni ho to `.formatted(...)` use karo. Lekin SQL me user ki value seedha jodna surakshit nahi hai. Wahan prepared statement use karo.

:::check
Q: Text block `"""` likhne ke baad pehli line par kya hona zaroori hai?
- [ ] Turant text start ho sakta hai same line par
- [x] Opening `"""` ke baad newline aani chahiye
- [ ] Semicolon `;` lagana zaroori hai
Why: Java text block syntax mein opening `"""` ke baad line break mandatory hai, warna compile error aata hai.
:::

|  | Text block | Normal `String` |
| --- | --- | --- |
| Kai line | Seedha likh sakte hain | `\n` jodna padta hai |
| Ek quote `"` | Seedha chalega | `\"` likhna padta hai |
| Left space | Common space compiler hata deta hai | Jo likha, wahi rehta hai |
| Kaam | SQL, JSON aur HTML jaisa lamba text | Chhota, ek line ka text |

## Example

Ab poora program dekho. Text do line ka hai aur aakhir me line ki ginti print hui.

```java TextBlockDemo.java run
public class TextBlockDemo {
    public static void main(String[] args) {
        // text block me do line ka message hai
        String message = """
                Name: Meera
                Score: 86
                """;
        System.out.print(message);
        System.out.println(message.lines().count());
    }
}
```

```output
Name: Meera
Score: 86
2
```

Har line ka matlab:

- `String message = """` — text block shuru hua. Iske baad nayi line zaroori hai.
- `Name: Meera` — pehli line. Left ke space code ke liye hain, text me nahi jayenge.
- `Score: 86` — dusri line.
- `""";` — text block band hua. Iski jagah se tay hua ki left space katega.
- `System.out.print(message);` — dono line print hui. Text ke aakhir me nayi line pehle se hai.
- `System.out.println(message.lines().count());` — `lines()` text ko line me todta hai, `count()` ginti deta hai. Ginti `2` print hui.

:::check
Q: Text block mein common leading indentation (left spaces) ka kya hota hai?
- [ ] Saare spaces string mein save ho jaate hain
- [x] Compiler closing `"""` ke hisaab se incidental indentation khud strip kar deta hai
- [ ] Runtime par trim hota hai
Why: Closing `"""` ki position batati hai ki kitni common left padding compiler ko hatani hai.
:::

## Common mistakes

- Shuru wale `"""` ki line par hi text likhna. Uske baad nayi line zaroori hai.
- Band wale `"""` ko bahut left rakhna. Text me faltu space aa jayega.
- Line ke aakhir wale space par bharosa karna. Woh kat jate hain. Pakka space chahiye to `\s` likho.
- SQL me user ki value text block me seedha jodna. Prepared statement use karo.

## Summary

- Text block `"""` se shuru aur `"""` par khatam hota hai.
- Shuru wale `"""` ke baad nayi line zaroori hai.
- Common left space compiler hata deta hai. Band wale `"""` ki jagah yeh tay karti hai.
- Aakhir me ek nayi line apne aap aati hai.
- SQL, JSON, HTML jaise kai line ke text ke liye kaam ka hai.

## Practice

1. Khud try karo: text block me do line ka address likho, pehli line sheher, dusri line state. Print karo.

:::answer
```java MyTextBlock.java run
public class MyTextBlock {
    public static void main(String[] args) {
        // khud try: address text block me hai
        String address = """
                Patna
                Bihar
                """;
        System.out.print(address);
    }
}
```

```output
Patna
Bihar
```

Dono line bina left space ke print hui, kyunki common space kat gaya.
:::

:::fix
Task: Text block ke opening `"""` syntax error ko theek karo taaki `{"name":"Meera"}` print ho.
Hint: Opening `"""` ke turant baad newline dena mandatory hai; `{"name":"Meera"}` ko agli line par le jao.
Why: Java text block mein opening `"""` wali line par content likhna compile error deta hai kyunki delimiter ke baad line break zaroori hota hai.
Expected: {"name":"Meera"}
Code:
public class FixTextBlock {
  public static void main(String[] args) {
    String json = """{"name":"Meera"}""";
    System.out.println(json.strip());
  }
}
:::

## Interview Q&A

:::qa
Text block kya hai?
---
Kai line ki `String` likhne ka tareeka. `"""` se shuru hota hai aur uske baad nayi line zaroori hai.
:::

:::qa
Left space ka kya hota hai?
---
Compiler common left space hata deta hai. Band wale `"""` ki jagah tay karti hai ki kitna space katega.
:::

:::qa
Text block kahan kaam aata hai?
---
SQL, JSON aur HTML jaise kai line ke text me. Value bharne ke liye `.formatted(...)` use hota hai.
:::

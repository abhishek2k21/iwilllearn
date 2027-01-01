---
title: Switch expressions
slug: switch-expressions
section: java-core
description: Switch expressions bina classic fall-through bugs ke ek single value return karne ke liye arrow syntax (->) aur yield use karte hain.
tags: [switch, yield, enum]
template: concept
interview:
  prompt: "A classic switch falls through and sets the wrong status, and a value must be returned from each branch. In 90 seconds: arrow switch, yield and exhaustiveness."
  junior: "Use arrow switch so no break needed and no fall-through. Yield returns value from block. Add default always, compiler cannot check enum cases by itself."
  senior: "Arrow arms do not fall through, so each case is isolated and break bugs vanish; switch as an expression must produce a value on every path, with yield for block arms. Over an enum or sealed type the compiler checks exhaustiveness, so a new enum constant breaks compilation until handled, better than a silent default. Guard mixing colon and arrow styles in one switch, which does not compile."
---

## Why it matters

Purane `switch` me `break` bhool jao to code agle case me gir jata hai. Koi error bhi nahi aata, value chupchaap galat ho jati hai. Naya switch expression ek value deta hai aur agle case me girta hi nahi.

### Pehle ye 3 baatein

- `switch` ek value ko kai case se milata hai. Jo case mile, wahi chalta hai.
- `if-else` me condition check karke ek raasta chalta hai.
- Enum matlab pakki list of values, jaise `MONDAY`, `TUESDAY`.

## Definition

Switch expression woh `switch` hai jo ek value return karta hai. Return matlab value wapas dena. Isme har case ke baad `->` lagta hai. Jo case mile, sirf wahi chalta hai. Agle case me girna, jise fall-through kehte hain, isme hota hi nahi.

## How it works

`case 10, 9 -> "A";` ka matlab hai: value `10` ya `9` ho to jawab `"A"` hai. Ek case me kai value ek saath likh sakte hain.

Kabhi case me ek se zyada line chalani ho to `{ }` block banao. Block ke andar jawab `yield` se dete hain. `yield "B";` ka matlab hai: is switch ka jawab `"B"` hai. Dhyan do, `yield` sirf switch block ke andar chalta hai. Method se bahar nikalne ke liye `return` hi hai.

Switch expression ko har haal me ek value deni hai. Isliye saare case cover hone chahiye. Ise exhaustiveness kehte hain. `int` par `default` lagana padta hai, kyunki number bahut saare hain. Enum par saare enum value likh do to `default` ki zaroorat nahi. Kal naya enum value judega to compiler error dega aur tumhe naya case likhna padega. Yeh achhi baat hai, bug chhupta nahi.

Ek hi switch me purana `:` wala style aur naya `->` wala style mix nahi kar sakte. Ek style chuno.

:::check
Q: Arrow `switch` expression (`case 1 -> "One";`) mein `break;` likhne ki zaroorat kyun nahi hoti?
- [ ] `->` automatically `return` kar deta hai
- [x] Arrow case sirf apna ek branch chalata hai aur agle case mein fall-through nahi karta
- [ ] `break` arrow switch mein syntax error deta hai
Why: `case ... ->` syntax mein fall-through by design band hota hai, isliye accidental fall-through bugs khatam ho jaate hain.
:::

|  | Purana switch | Switch expression |
| --- | --- | --- |
| Value deta hai | Nahi, sirf code chalata hai | Haan, jawab variable me jata hai |
| `break` | Har case me likhna padta hai | `->` wale case me nahi chahiye |
| Fall-through | `break` bhoolne par hota hai | `->` wale case me nahi hota |
| Saare case | Compiler check nahi karta | Har value ka jawab zaroori hai |

## Example

Ab poora program dekho. `marks / 10` se `8` bana, isliye `case 8` chala aur `yield` ne `"B"` diya.

```java SwitchDemo.java run
public class SwitchDemo {
    public static void main(String[] args) {
        // switch expression grade ki value deta hai
        int marks = 86;
        String grade = switch (marks / 10) {
            case 10, 9 -> "A";
            case 8 -> {
                System.out.println("grade ban raha hai");
                yield "B";
            }
            default -> "C";
        };
        System.out.println(grade);
    }
}
```

```output
grade ban raha hai
B
```

Har line ka matlab:

- `int marks = 86;` — marks rakhe.
- `String grade = switch (marks / 10) {` — `86 / 10` se `8` bana. Switch isi `8` ko case se milayega. Jawab `grade` me jayega.
- `case 10, 9 -> "A";` — value `10` ya `9` hoti to jawab `"A"` hota. Yahan value `8` hai, isliye yeh case nahi chala.
- `case 8 -> {` — value `8` mili, yeh block chala.
- `System.out.println("grade ban raha hai");` — pehle yeh line print hui.
- `yield "B";` — switch ka jawab `"B"` tay hua. `grade` me `"B"` gaya.
- `default -> "C";` — koi case na mile to jawab `"C"` hota. Yahan iski zaroorat nahi padi.
- `};` — switch band hua. Dhyan do, aakhir me `;` hai, kyunki yeh ek expression hai.
- `System.out.println(grade);` — `B` print hua.

:::check
Q: Jab `switch` ko value return karne wale expression ke roop mein use karte hain, toh agar koi case match na ho toh kya zaroori hai?
- [ ] Kuch nahi, `null` return ho jata hai
- [x] Sabhi possible values cover honi chahiye (exhaustiveness, aksar `default` ke saath)
- [ ] Runtime par `0` milta hai
Why: Expression ko har haal mein ek value deni hoti hai, isliye compiler exhaustiveness check karta hai.
:::

## Common mistakes

- Switch expression ke aakhir me `;` bhool jana. `}` ke baad `;` zaroor lagao.
- Block wale case me `yield` ki jagah `return` likhna. Block ka jawab `yield` se milta hai.
- `int` wale switch me `default` na lagana. Har value cover honi chahiye, warna compile error.
- Purana `:` aur naya `->` ek hi switch me mix karna.

## Summary

- Switch expression ek value return karta hai.
- `->` wale case me fall-through nahi hota. `break` ki zaroorat nahi.
- Ek case me kai value likh sakte hain: `case 10, 9 ->`.
- Block wale case me jawab `yield` se do.
- Saare case cover karo. `int` par `default` lagao.

## Practice

1. Khud try karo: `day = 6` rakho. Switch se `6` ya `7` par `"weekend"`, warna `"weekday"` do. Jawab print karo.

:::answer
```java MySwitch.java run
public class MySwitch {
    public static void main(String[] args) {
        // khud try: day 6 hai, isliye weekend aayega
        int day = 6;
        String type = switch (day) {
            case 6, 7 -> "weekend";
            default -> "weekday";
        };
        System.out.println(type);
    }
}
```

```output
weekend
```

`day` ki value `6` hai, isliye `case 6, 7` chala aur `weekend` print hua.
:::

:::fix
Task: Non-exhaustive `switch` expression ko theek karo taaki baaki scores ke liye `C` return ho aur `C` print ho.
Hint: `case 8 -> "B";` ke neeche `default -> "C";` branch jodo taaki har `int` input cover ho jaaye.
Why: `int` par switch expression ko har possible value ke liye result dena zaroori hai, isliye `default` branch ke bina compiler error deta hai.
Expected: C
Code:
public class FixSwitchExhaustive {
  public static void main(String[] args) {
    int marks = 72;
    String grade = switch (marks / 10) {
      case 10, 9 -> "A";
      case 8 -> "B";
    };
    System.out.println(grade);
  }
}
:::

## Interview Q&A

:::qa
Switch expression purane switch se kaise alag hai?
---
Yeh ek value return karta hai aur `->` wale case me fall-through nahi hota, isliye `break` bhoolne wala bug nahi aata.
:::

:::qa
`yield` kab use hota hai?
---
Jab case me `{ }` block ho. Block ke andar switch ka jawab `yield` se dete hain.
:::

:::qa
Exhaustiveness kya hai?
---
Har possible value ke liye jawab hona chahiye. `int` par `default` lagta hai. Enum ke saare value likh do to `default` nahi chahiye.
:::

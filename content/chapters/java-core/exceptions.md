---
title: Exceptions
slug: exceptions
section: java-core
description: Exceptions throw, try/catch, finally, aur try-with-resources se failures cleanly signal karti hain. Checked exceptions declare karni padti hain; unchecked nahi.
tags: [exceptions, try, checked]
template: concept
interview:
  prompt: "A file-reading method catches Exception with an empty block, sometimes leaves the file open, and a return inside finally hides the real error. In 90 seconds: how do you rewrite its failure handling?"
  junior: "We catch Exception so program does not crash, and close file in finally block. Return in finally is okay because finally always executes, and checked exception we can declare throws Exception on method to handle all cases."
  senior: "An empty catch swallows the failure and lets corrupted state keep running, so I catch the specific exception I can handle, log or wrap it with its cause preserved, and let programming bugs surface as unchecked exceptions. Resources go in try-with-resources, which closes all 2 files in reverse order even when the read throws, so no manual close can be skipped. Nothing returns from finally, because that silently overrides the try result and any exception in flight. Checked exceptions are for recoverable conditions the caller must decide on, declared narrowly, never a blanket throws Exception."
---

## Why it matters

Program chalte time galti ho sakti hai: zero se divide, galat umar, galat number. Bina taiyaari ke program wahi ruk jata hai. Exception handling galti ko pakad kar program ko aage badhne deta hai.

### Pehle ye 3 baatein

- `if` condition check karta hai. Condition `true` ho to andar wala code chalta hai.
- Method jawab de sakta hai ya `void` ho sakta hai. Method naam aur value se chalta hai.
- `int` poora number hai. Zero se divide karna galat hai.

## Definition

Exception program chalte time aane wali galti hai. `try` block me woh code rakho jisme galti ho sakti hai. Galti aaye to `catch` block chalta hai aur galti ko sambhalta hai. `finally` block hamesha chalta hai, galti aaye ya na aaye. Galti khud bhejni ho to `throw` likhte hain.

## How it works

Flow samjho. `try` ka code chalta hai. Jahan galti aati hai, wahi se code ruk kar seedha `catch` me jata hai. `try` ki baaki line nahi chalti. `catch` ke baad program aage badh jata hai.

Har galti ka ek naam hota hai. Zero se divide par `ArithmeticException` aata hai. `catch (ArithmeticException e)` ka matlab hai: yeh galti aaye to yeh block chalao. `e` us galti ki jaankari rakhta hai. `e.getMessage()` galti ka message deta hai.

Apni galti bhejne ke liye `throw new IllegalArgumentException("message");` likhte hain. `new` se galti ka object banta hai aur `throw` use bhej deta hai. Jahan se method chala tha, wahan `catch` use pakad lega.

Ek baat aur: kuch galtiyaan Java pehle se batata hai aur unhe pakadna ya aage bhejna zaroori hota hai. Unhe checked exception kehte hain. Upar wali galtiyaan aisi nahi hain, unhe unchecked kehte hain.

:::check
Q: Checked exception (jaise `IOException`) aur unchecked exception (jaise `NullPointerException`) mein compiler ka kya rule alag hai?
- [ ] Dono ko `try-catch` karna zaroori hai
- [x] Checked exception ko compile time par `try-catch` ya `throws` se handle karna zaroori hai, unchecked ko nahi
- [ ] Unchecked exception `try-catch` mein nahi aa sakti
Why: Compiler checked exceptions ke liye handling ya `throws` enforce karta hai, jabki `RuntimeException` subclasses par aisa check nahi lagta.
:::

| Shabd | Kaam |
| --- | --- |
| `try` | Woh code jisme galti aa sakti hai |
| `catch` | Galti aane par ilaaj wala code |
| `finally` | Hamesha chalta hai, galti aaye ya na aaye |
| `throw` | Apni galti khud bhejna |

## Example

Ab poora program dekho. Pehle zero se divide ki galti pakdi, phir umar wali galti.

```java ExceptionDemo.java run
public class ExceptionDemo {
    // chhota program, output neeche hai
    static void checkAge(int age) {
        if (age < 18) {
            throw new IllegalArgumentException("Age is less than 18");
        }
        System.out.println("Age OK: " + age);
    }

    public static void main(String[] args) {
        try {
            int result = 10 / 0;
            System.out.println(result);
        } catch (ArithmeticException e) {
            System.out.println("Cannot divide by zero");
        } finally {
            System.out.println("First block done");
        }

        try {
            checkAge(15);
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }

        checkAge(20);
        System.out.println("Program finished");
    }
}
```

```output
Cannot divide by zero
First block done
Age is less than 18
Age OK: 20
Program finished
```

Har line ka matlab:

- `static void checkAge(int age) {` — umar check karne wala method.
- `if (age < 18) {` — check: umar 18 se kam hai ya nahi.
- `throw new IllegalArgumentException("Age is less than 18");` — umar kam ho to galti bhej di, message ke saath.
- `System.out.println("Age OK: " + age);` — umar sahi ho to yeh print hota hai.
- `try {` — galti ho sakne wala code shuru hua.
- `int result = 10 / 0;` — zero se divide. Yahi galti aayi.
- `System.out.println(result);` — yeh line nahi chali, kyunki galti pehle aa gayi.
- `catch (ArithmeticException e) {` — zero wali galti yahan pakdi gayi.
- `System.out.println("Cannot divide by zero");` — galti ka message print hua.
- `finally {` — yeh block hamesha chalta hai.
- `System.out.println("First block done");` — `First block done` print hua.
- `checkAge(15);` — umar 15 bheji. Method ne galti bheji.
- `catch (IllegalArgumentException e) {` — umar wali galti yahan pakdi gayi.
- `System.out.println(e.getMessage());` — galti ka message print hua: `Age is less than 18`.
- `checkAge(20);` — umar sahi hai. `Age OK: 20` print hua.
- `System.out.println("Program finished");` — program aakhir tak chala. Galtiyon ke baad bhi nahi ruka.

:::check
Q: `try { return 1; } finally { System.out.print("F"); }` chalane par kya `"F"` print hoga?
- [ ] Nahi, `return` se pehle hi method khatam ho jayega
- [x] Haan, `finally` block `return` complete hone se pehle zaroor chalta hai
- [ ] Compile error aayega
Why: Chahe `try` mein `return` ho ya exception throw ho, `finally` block cleanup ke liye hamesha execute hota hai.
:::

## Common mistakes

- Galti pakad kar chup ho jana, khali `catch` block chhod dena. Phir pata hi nahi chalega ki galti hui thi. Kam se kam message print karo.
- Har galti ke liye ek hi bada `catch (Exception e)` lagana. Sahi galti ka naam likho, taaki har galti ka alag ilaaj ho.
- Sochna ki `finally` sirf galti par chalta hai. `finally` hamesha chalta hai, galti aaye ya na aaye.

## Summary

- Exception program chalte time aane wali galti hai.
- `try` me galti wala code, `catch` me ilaaj, `finally` hamesha chalta hai.
- Galti aate hi `try` ki baaki line nahi chalti.
- Apni galti `throw` se bhejo, message ke saath.
- `e.getMessage()` galti ka message deta hai.

## Practice

1. Khud try karo: `try` me `int x = Integer.parseInt("abc");` likho. `catch (NumberFormatException e)` me `Not a number` print karo. `finally` me `Done` print karo.

:::answer
```java MyTry.java run
public class MyTry {
    public static void main(String[] args) {
        // khud try wala program
        try {
            int x = Integer.parseInt("abc");
            System.out.println(x);
        } catch (NumberFormatException e) {
            System.out.println("Not a number");
        } finally {
            System.out.println("Done");
        }
    }
}
```

```output
Not a number
Done
```

`"abc"` number nahi hai, isliye galti pakdi gayi aur `Not a number` print hua. `finally` hamesha chalta hai, isliye `Done` bhi print hua.
:::

:::fix
Task: `catch` blocks ka order theek karo taaki unreachable catch compile error hate aur `divide by zero` print ho.
Hint: Specific `catch (ArithmeticException e)` ko parent `catch (Exception e)` se pehle rakho.
Why: Parent `Exception` pehle likhne par saari exceptions wahin pakdi jati hain aur neeche wala subclass `catch` unreachable ban jata hai.
Expected: divide by zero
Code:
public class FixCatchOrder {
  public static void main(String[] args) {
    try {
      int x = 10 / 0;
      System.out.println(x);
    } catch (Exception e) {
      System.out.println("general error");
    } catch (ArithmeticException e) {
      System.out.println("divide by zero");
    }
  }
}
:::

## Interview Q&A

:::qa
Exception kya hota hai?
---
Exception program chalte time aane wali galti hai. Galti aate hi `try` ki baaki line nahi chalti aur `catch` chalta hai.
:::

:::qa
`finally` kab chalta hai?
---
`finally` hamesha chalta hai, galti aaye ya na aaye. Isliye band karne wala kaam wahan rakhte hain.
:::

:::qa
`throw` aur `e.getMessage()` kya karte hain?
---
`throw` se apni galti message ke saath bhejte hain. `e.getMessage()` woh message deta hai.
:::

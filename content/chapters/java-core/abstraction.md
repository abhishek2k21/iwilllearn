---
title: Abstraction
slug: abstraction
section: java-core
description: Abstraction caller ko action dikhata hai aur andar ka tareeka chhupata hai. Encapsulation data bachata hai; abstraction implementation steps chhupata hai.
tags: [abstraction, encapsulation, oop]
template: concept
interview:
  prompt: "Callers of an ATM class must validate the PIN, check balance, debit and dispense in the right order, and an instanceof check breaks when a new machine type arrives. In 90 seconds: how do you fix the design, and how is this different from encapsulation?"
  junior: "We make methods private and give getter and setter, that is abstraction. Caller can check instanceof to know which machine it is and call correct steps. Encapsulation and abstraction are same thing, both hide data from outside class."
  senior: "I expose one action, withdraw(amount), and hide the validate, debit, dispense and log steps behind it, so callers depend on a general Machine type and never on instanceof branches that break with each new subtype. That is abstraction: hiding how it works. Encapsulation is different: private balance plus validation protects the data itself. I also avoid leaking internals through getNotes or setNotes, which would force every caller to redo the ATM math. Trade-off: too coarse an action limits flexibility, so I expose a few meaningful actions, not one giant method."
---

## Why it matters

Paise dene ke tareeke kai hain: UPI, card, cash. Paise lene wale code ko sirf itna chahiye ki `pay(amount)` chal jaye. Andar kaise hua, yeh use nahi janna. Sirf kaam dikhana aur andar ki detail chhupana hi abstraction hai.

### Pehle ye 3 baatein

- Child class parent ke method ko override karke apna tareeka rakh sakta hai.
- `Animal a = new Dog();` chal sakta hai. Method object ki asal class se chalta hai.
- Encapsulation me field `private` hota hai aur bahar ke liye method hote hain.

## Definition

Abstraction ka matlab hai: sirf yeh batao ki kya kaam hoga, yeh mat batao ki kaise hoga. `interface Payment` sirf itna kehta hai ki `pay(int amount)` naam ka method hoga. Interface matlab sirf kaam ki list, bina code ke. Jo class is list ko pura karti hai, woh `implements` likhti hai aur method ka asal code khud likhti hai.

## How it works

Interface me method ki sirf line hoti hai, code nahi. `void pay(int amount);` ke end me semicolon hai, `{ }` nahi hai. Code likhne ka kaam class ka hai.

`class UpiPayment implements Payment` ka matlab hai: yeh class Payment wali list ko pura karegi. Use `pay` method likhna hi padega. Na likho to error aayega. Method ke aage `public` likhna zaroori hai.

Variable ka type `Payment` rakho to UPI bhi aa sakta hai aur Card bhi. `p1.pay(500)` chalane par UPI wala code chalega. Kal ko cash payment jodna ho to nayi class banao, purana code waisa ka waisa rahega.

Interface aur abstract class ki poori detail aage wale chapters me hai. Abhi bas itna pakka karo: abstraction matlab kaam dikhao, detail chhupao.

:::check
Q: Abstraction ka main fayda kya hai?
- [ ] Sabhi fields ko `public` banana
- [x] Caller ko sirf "kya karna hai" (contract) dikhana aur andar ki details chhupana
- [ ] Program ko bina `main` method ke chalana
Why: Abstraction caller ko implementation details se decouple karta hai taaki andar ka code badalne par caller na toote.
:::

|  | Interface | Use karne wali class |
| --- | --- | --- |
| Kya hota hai | Sirf kaam ki list | List ka asal code |
| Example | `interface Payment` | `UpiPayment` |
| Shabd | `interface` | `implements` |

## Example

Ab poora program dekho. Dono variable ka type `Payment` hai, lekin kaam alag-alag hua.

```java PaymentDemo.java run
interface Payment {
    void pay(int amount);
}

class UpiPayment implements Payment {
    public void pay(int amount) {
        System.out.println("Paid " + amount + " by UPI");
    }
}

class CardPayment implements Payment {
    public void pay(int amount) {
        System.out.println("Paid " + amount + " by Card");
    }
}

public class PaymentDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Payment p1 = new UpiPayment();
        Payment p2 = new CardPayment();
        p1.pay(500);
        p2.pay(1000);
    }
}
```

```output
Paid 500 by UPI
Paid 1000 by Card
```

Har line ka matlab:

- `interface Payment {` — interface shuru hua. Yeh sirf kaam ki list hai.
- `void pay(int amount);` — list me ek kaam hai: `pay`. Code nahi hai, end me semicolon hai.
- `class UpiPayment implements Payment {` — UPI wali class ne list pura karne ka vaada kiya.
- `public void pay(int amount) {` — `pay` ka asal code yahan likha. `public` zaroori hai.
- `System.out.println("Paid " + amount + " by UPI");` — UPI se payment print hua.
- `class CardPayment implements Payment {` — Card wali class ne bhi wahi list li.
- `public void pay(int amount) {` — Card ka apna `pay` code.
- `System.out.println("Paid " + amount + " by Card");` — Card se payment print hua.
- `Payment p1 = new UpiPayment();` — variable ka type `Payment`, object UPI wala.
- `Payment p2 = new CardPayment();` — variable ka type `Payment`, object Card wala.
- `p1.pay(500);` — UPI wala code chala. `Paid 500 by UPI` print hua.
- `p2.pay(1000);` — Card wala code chala. `Paid 1000 by Card` print hua.

:::check
Q: Agar `PaymentGateway` interface ya abstract contract ho aur aap `RazorpayGateway` se `StripeGateway` par switch karein, toh caller code mein kya badalna padega?
- [ ] Har call site rewrite karni hogi
- [x] Sirf object create karne wali jagah; baaki `pay()` calls unchanged rahengi
- [ ] Compiler error aayega
Why: Caller abstraction (`PaymentGateway`) par depend karta hai, kisi ek concrete implementation par nahi.
:::

## Common mistakes

- Interface ke method me code likhna, jaise `void pay(int amount) { ... }` bina `default` ke. Interface me sirf line hoti hai, code class likhti hai.
- `implements` wali class me method na likhna. List ka har kaam pura karna padega, warna error aayega.
- Method ke aage `public` bhool jana. Interface ka method class me `public` hona chahiye.

## Summary

- Abstraction matlab kaam dikhao, andar ki detail chhupao.
- Interface sirf kaam ki list hai, bina code ke.
- `implements` wali class list ka har method khud likhti hai.
- Variable ka type interface rakho to alag-alag class ke object aa sakte hain.
- Naya tareeka jodne ke liye nayi class banao, purana code na badlo.

## Practice

1. Khud try karo: `Notification` interface banao jisme `void send(String msg);` ho. `EmailNotification` class banao jo `Email: ` ke saath message print kare. `Notification n = new EmailNotification();` bana kar `n.send("Hello")` chalao.

:::answer
```java MyNotify.java run
interface Notification {
    void send(String msg);
}

class EmailNotification implements Notification {
    public void send(String msg) {
        System.out.println("Email: " + msg);
    }
}

public class MyNotify {
    public static void main(String[] args) {
        // khud try wala program
        Notification n = new EmailNotification();
        n.send("Hello");
    }
}
```

```output
Email: Hello
```

Email wali class ka `send` chala, isliye `Email: Hello` print hua.
:::

:::fix
Task: Caller ko `Atm` ki hidden `notes` field ki jagah public contract `withdraw(200)` call karne do taaki `cash 200` print ho.
Hint: `atm.notes` wali line ko `System.out.println(atm.withdraw(200));` se replace karo.
Why: Abstraction mein caller internal `private` storage nahi chhedta, sirf public method contract use karta hai.
Expected: cash 200
Code:
public class FixAtmCall {
  public static void main(String[] args) {
    Atm atm = new Atm(5);
    System.out.println(atm.notes);
  }
}

class Atm {
  private int notes;

  Atm(int notes) {
    this.notes = notes;
  }

  public String withdraw(int rupees) {
    notes -= rupees / 100;
    return "cash " + rupees;
  }
}
:::

## Interview Q&A

:::qa
Abstraction kya hota hai?
---
Sirf batao kya kaam hoga, yeh mat batao kaise hoga. Andar ki detail chhupi rehti hai.
:::

:::qa
Interface me code kyu nahi hota?
---
Interface sirf kaam ki list hai. `implements` wali class list ke har method ka code khud likhti hai.
:::

:::qa
Variable ka type interface rakhne se kya fayda hai?
---
Us variable me alag-alag class ke object aa sakte hain. Naya tareeka jodne ke liye nayi class banao, purana code na badlo.
:::

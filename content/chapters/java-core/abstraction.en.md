---
title: Abstraction
slug: abstraction
section: java-core
description: Abstraction exposes what an object can do while hiding how it does it internally. Encapsulation protects data; abstraction hides implementation steps.
tags: [abstraction, encapsulation, oop]
template: concept
interview:
  prompt: "Callers of an ATM class must validate the PIN, check balance, debit and dispense in the right order, and an instanceof check breaks when a new machine type arrives. In 90 seconds: how do you fix the design, and how is this different from encapsulation?"
  junior: "We make methods private and give getter and setter, that is abstraction. Caller can check instanceof to know which machine it is and call correct steps. Encapsulation and abstraction are same thing, both hide data from outside class."
  senior: "I expose one action, withdraw(amount), and hide the validate, debit, dispense and log steps behind it, so callers depend on a general Machine type and never on instanceof branches that break with each new subtype. That is abstraction: hiding how it works. Encapsulation is different: private balance plus validation protects the data itself. I also avoid leaking internals through getNotes or setNotes, which would force every caller to redo the ATM math. Trade-off: too coarse an action limits flexibility, so I expose a few meaningful actions, not one giant method."
---

## Why it matters

There are many ways to give money: UPI, card, cash. The code that takes money only needs `pay(amount)` to run. How it happened inside, it does not need to know. Showing only the work and hiding the inside detail is abstraction.

### First, these 3 things

- The child class can override the parent method and keep its own way.
- `Animal a = new Dog();` can work. The method runs from the real class of the object.
- In encapsulation, the field is `private` and there are methods for outside.

## Definition

Abstraction means: only tell what work will happen, do not tell how it will happen. `interface Payment` only says that there will be a method named `pay(int amount)`. An interface means only a list of work, without code. The class that completes this list writes `implements` and writes the real code of the method itself.

## How it works

In an interface, there is only the line of the method, not the code. At the end of `void pay(int amount);` there is a semicolon, not `{ }`. Writing the code is the work of the class.

`class UpiPayment implements Payment` means: this class will complete the Payment list. It will have to write the `pay` method. If you do not write it, an error will come. Writing `public` before the method is needed.

If you keep the variable type as `Payment`, UPI can also come and Card can also come. On running `p1.pay(500)`, the UPI code will run. Tomorrow, if cash payment has to be added, make a new class; the old code will stay as it is.

The full detail of interface and abstract class is in the coming chapters. For now, just fix this: abstraction means show the work, hide the detail.

:::check
Q: What is the main goal of abstraction?
- [ ] Making every field `public`
- [x] Exposing what an operation does (contract) while hiding how it works internally
- [ ] Running Java without a `main` method
Why: Abstraction decouples callers from internal details so implementations can change without breaking callers.
:::

|  | Interface | Class that uses it |
| --- | --- | --- |
| What it is | Only a list of work | The real code of the list |
| Example | `interface Payment` | `UpiPayment` |
| Word | `interface` | `implements` |

## Example

Now look at the full program. Both variables have the type `Payment`, but the work happened differently.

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

What each line means:

- `interface Payment {` — the interface starts. This is only a list of work.
- `void pay(int amount);` — there is one work in the list: `pay`. There is no code, there is a semicolon at the end.
- `class UpiPayment implements Payment {` — the UPI class promised to complete the list.
- `public void pay(int amount) {` — the real code of `pay` is written here. `public` is needed.
- `System.out.println("Paid " + amount + " by UPI");` — payment by UPI prints.
- `class CardPayment implements Payment {` — the Card class also took the same list.
- `public void pay(int amount) {` — the own `pay` code of Card.
- `System.out.println("Paid " + amount + " by Card");` — payment by Card prints.
- `Payment p1 = new UpiPayment();` — variable type `Payment`, object is the UPI one.
- `Payment p2 = new CardPayment();` — variable type `Payment`, object is the Card one.
- `p1.pay(500);` — the UPI code runs. `Paid 500 by UPI` prints.
- `p2.pay(1000);` — the Card code runs. `Paid 1000 by Card` prints.

:::check
Q: If callers depend on a `PaymentGateway` contract and you swap `RazorpayGateway` for `StripeGateway`, what changes at call sites?
- [ ] Every call site must be rewritten
- [x] Only the object creation site; existing `pay()` calls stay the same
- [ ] It causes a compile error
Why: Callers program to the abstraction, not the concrete implementation class.
:::

## Common mistakes

- Writing code in the interface method, like `void pay(int amount) { ... }` without `default`. In an interface there is only the line; the class writes the code.
- Not writing the method in the `implements` class. Every work of the list will have to be completed, otherwise an error will come.
- Forgetting `public` before the method. The interface method must be `public` in the class.

## Summary

- Abstraction means show the work, hide the inside detail.
- An interface is only a list of work, without code.
- The `implements` class writes every method of the list itself.
- If the variable type is the interface, objects of different classes can come.
- To add a new way, make a new class; do not change the old code.

## Practice

1. Try it yourself: make a `Notification` interface with `void send(String msg);`. Make an `EmailNotification` class that prints the message with `Email: `. Make `Notification n = new EmailNotification();` and run `n.send("Hello")`.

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

The `send` of the email class ran, so `Email: Hello` printed.
:::

:::fix
Task: Use the `Atm` public method `withdraw(200)` instead of accessing its hidden `notes` field so `cash 200` prints.
Hint: Replace `System.out.println(atm.notes);` with `System.out.println(atm.withdraw(200));`.
Why: Abstraction hides internal `private` representation (`notes`) behind a clear operation (`withdraw`).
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
What is abstraction?
---
Only tell what work will happen, do not tell how it will happen. The inside detail stays hidden.
:::

:::qa
Why is there no code in an interface?
---
An interface is only a list of work. The `implements` class writes the code of every method of the list itself.
:::

:::qa
What is the benefit of keeping the variable type as the interface?
---
Objects of different classes can come in that variable. To add a new way, make a new class; do not change the old code.
:::

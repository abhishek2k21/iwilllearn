---
title: Encapsulation
slug: encapsulation
section: java-core
description: Fields private rakho aur controlled methods expose karo jo har write par validation rules enforce karein.
tags: [encapsulation, private, invariant]
template: concept
interview:
  prompt: "Fields are private, yet balance goes to -500 through a setter and a caller clears the internal list returned by a getter. In 90 seconds: why is private alone not encapsulation, and what do you change?"
  junior: "Private fields with getter and setter is encapsulation, so it is already done. Negative balance is caller's mistake, they should validate before calling setter. Returning list is fine because getter is only for reading."
  senior: "Private only hides the field name; a blind setter still lets anyone write -500, so the guard is the validation rule inside the class. I replace setBalance with deposit and withdraw methods that enforce the invariant on every write, and validate in the constructor too, not just in main or a controller that other callers can bypass. A getter returning the internal List hands out a live handle, so I return an unmodifiable view or a defensive copy. Trade-off: a tighter API is slightly less convenient, but it makes invalid states unrepresentable instead of debugging them later."
---

## Why it matters

Bank account ka balance koi bhi seedha badal de to gadbad hogi: balance negative ho sakta hai, ya bina paise ke paise nikal sakte hain. Encapsulation field ko chhupa kar, badlav sirf sahi tareeke se hone deta hai.

### Pehle ye 3 baatein

- Field class ke andar wala variable hai. Object ke field tak dot se pahuchte hain, jaise `s1.name`.
- Method code ka naam wala hissa hai. `return` jawab wapas bhejta hai.
- `if` condition check karta hai. `&&` ka matlab hai dono condition `true` honi chahiye.

## Definition

Encapsulation ka matlab hai: field ko `private` rakho, taaki bahar se koi use seedha na badal sake. `private` matlab sirf usi class ke andar use hoga. Bahar walo ke liye method do: value dekhne ke liye getter method, aur value badalne ke liye aisa method jo pehle check kare ki badlav sahi hai ya nahi.

## How it works

`private int balance;` likhne ke baad `acc.balance = -500;` nahi chalega. Java error dega. Balance sirf class ke andar ke method badal sakte hain.

Value dekhne ke liye `getBalance()` method hai. Iska naam `get` se start hota hai, isliye ise getter kehte hain. Yeh sirf value wapas deta hai, badalta nahi.

Value badalne wale method check lagate hain. `deposit` me check hai ki amount `0` se bada ho. `withdraw` me do check hain: amount `0` se bada ho, aur balance se zyada na ho. Galat amount aaye to kuch nahi hota, balance surakshit rehta hai.

Method ke aage `public` likha hai. `public` matlab yeh method bahar se chal sakta hai. Field `private`, method `public` — yahi is chapter ka main rule hai.

:::check
Q: Encapsulation mein fields ko `private` karke `public` getter/setter kyun dete hain?
- [ ] Code ko lamba dikhane ke liye
- [x] Setter mein validation lagakar galat values (jaise negative balance) ko rokne ke liye
- [ ] `private` fields fast compile hoti hain
Why: `private` fields direct ched-chad rokti hain aur setter ke zariye class apne rules enforce kar sakti hai.
:::

| Cheez | Kaam | Example |
| --- | --- | --- |
| `private` field | Bahar se seedha nahi badalta | `private int balance;` |
| Getter method | Value sirf dikhata hai | `getBalance()` |
| Badalne wala method | Pehle check, phir badlav | `deposit(int amount)` |

## Example

Ab poora program dekho. Ek galat withdraw bhi try kiya hai, woh nahi chalega.

```java AccountDemo.java run
class BankAccount {
    private int balance;

    BankAccount(int balance) {
        this.balance = balance;
    }

    public int getBalance() {
        return balance;
    }

    public void deposit(int amount) {
        if (amount > 0) {
            balance = balance + amount;
        }
    }

    public void withdraw(int amount) {
        if (amount > 0 && amount <= balance) {
            balance = balance - amount;
        }
    }
}

public class AccountDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        BankAccount acc = new BankAccount(1000);
        acc.deposit(500);
        acc.withdraw(200);
        acc.withdraw(5000);
        System.out.println(acc.getBalance());
    }
}
```

```output
1300
```

Har line ka matlab:

- `class BankAccount {` — bank account ki class shuru hui.
- `private int balance;` — balance `private` hai. Bahar se seedha nahi badlega.
- `BankAccount(int balance) {` — constructor shuruaati balance leta hai.
- `this.balance = balance;` — parameter ki value field me gayi.
- `public int getBalance() {` — getter method. Bahar se chal sakta hai.
- `return balance;` — balance ki value wapas bheji.
- `public void deposit(int amount) {` — paise jodne wala method.
- `if (amount > 0) {` — check: amount positive hona chahiye.
- `balance = balance + amount;` — check pass ho to balance badha.
- `public void withdraw(int amount) {` — paise nikalne wala method.
- `if (amount > 0 && amount <= balance) {` — do check: amount positive ho aur balance se zyada na ho.
- `balance = balance - amount;` — dono check pass hon to balance ghata.
- `BankAccount acc = new BankAccount(1000);` — account bana, balance `1000`.
- `acc.deposit(500);` — `500` jude. Balance `1500` hua.
- `acc.withdraw(200);` — `200` nikle. Balance `1300` hua.
- `acc.withdraw(5000);` — balance se zyada hai, check fail hua. Kuch nahi badla.
- `System.out.println(acc.getBalance());` — `1300` print hua.

:::check
Q: Agar ek setter `setAge(int age)` mein `if (age < 0) return;` likha ho aur `setAge(-5)` call ho, toh `age` kya rahega?
- [ ] `-5`
- [x] Purani valid value unchanged rahegi
- [ ] `0` ban jayega
Why: Guard check galat input par `return` kar deta hai, isliye field ki purani valid state safe rehti hai.
:::

## Common mistakes

- Field ko `private` na rakhna. Phir koi bhi `acc.balance = -500;` likh kar balance bigaad sakta hai.
- Getter ke andar value badal dena. Getter sirf value deta hai, badalta nahi.
- Badalne wale method me check na lagana. Bina check ke negative deposit ya zyada withdraw ho jayega.

## Summary

- Encapsulation matlab field `private`, method `public`.
- `private` field bahar se seedha nahi badalta.
- Value dekhne ke liye getter method do, jaise `getBalance()`.
- Value badalne wala method pehle check kare, phir badle.
- Galat value aaye to kuch na badle, purani value surakshit rahe.

## Practice

1. Khud try karo: `Student` class banao jisme `private int marks;` ho. `setMarks(int marks)` method banao jo sirf `0` se `100` ke beech ki value set kare. `getMarks()` se value do. `setMarks(85)` ke baad `setMarks(150)` try karo aur marks print karo.

:::answer
```java MyMarks.java run
class Student {
    private int marks;

    public void setMarks(int marks) {
        if (marks >= 0 && marks <= 100) {
            this.marks = marks;
        }
    }

    public int getMarks() {
        return marks;
    }
}

public class MyMarks {
    public static void main(String[] args) {
        // khud try wala program
        Student s = new Student();
        s.setMarks(85);
        s.setMarks(150);
        System.out.println(s.getMarks());
    }
}
```

```output
85
```

`150` wala check fail hua, isliye marks `85` hi raha aur `85` print hua.
:::

:::fix
Task: `private` field access compile error theek karo taaki `Account` ka balance `500` print ho.
Hint: `acc.balance` direct padhne ki jagah public getter `acc.getBalance()` call karo.
Why: `private` field class ke bahar direct visible nahi hoti; use public getter method se padhte hain.
Expected: 500
Code:
public class FixEncap {
  public static void main(String[] args) {
    Account acc = new Account(500);
    System.out.println(acc.balance);
  }
}

class Account {
  private int balance;

  Account(int balance) {
    this.balance = balance;
  }

  public int getBalance() {
    return balance;
  }
}
:::

## Interview Q&A

:::qa
Encapsulation kya hota hai?
---
Field ko `private` rakho, taaki bahar se koi use seedha na badal sake. Kaam `public` method se karo.
:::

:::qa
Getter method kyu dete hain?
---
`private` field bahar se dikhta nahi. Getter method, jaise `getBalance()`, value sirf dikhata hai, badalta nahi.
:::

:::qa
Value badalne wale method me check kyu lagate hain?
---
Galat value aaye to kuch na badle aur purani value surakshit rahe. Pehle check, phir badlav.
:::

---
title: Encapsulation
slug: encapsulation
section: java-core
description: Keep fields private and expose controlled methods that enforce validation rules on every write.
tags: [encapsulation, private, invariant]
template: concept
interview:
  prompt: "Fields are private, yet balance goes to -500 through a setter and a caller clears the internal list returned by a getter. In 90 seconds: why is private alone not encapsulation, and what do you change?"
  junior: "Private fields with getter and setter is encapsulation, so it is already done. Negative balance is caller's mistake, they should validate before calling setter. Returning list is fine because getter is only for reading."
  senior: "Private only hides the field name; a blind setter still lets anyone write -500, so the guard is the validation rule inside the class. I replace setBalance with deposit and withdraw methods that enforce the invariant on every write, and validate in the constructor too, not just in main or a controller that other callers can bypass. A getter returning the internal List hands out a live handle, so I return an unmodifiable view or a defensive copy. Trade-off: a tighter API is slightly less convenient, but it makes invalid states unrepresentable instead of debugging them later."
---

## Why it matters

If anyone directly changes a bank account balance, there will be trouble: the balance can become negative, or money can be taken out without money. Encapsulation hides the field and lets changes happen only in the correct way.

### First, these 3 things

- A field is a variable inside a class. An object field is reached with a dot, like `s1.name`.
- A method is a named piece of code. `return` sends the answer back.
- `if` checks a condition. `&&` means both conditions must be `true`.

## Definition

Encapsulation means: keep the field `private`, so no one from outside can change it directly. `private` means it will be used only inside that class. For outsiders, give methods: a getter method to see the value, and a method to change the value that first checks whether the change is correct or not.

## How it works

After writing `private int balance;`, `acc.balance = -500;` will not work. Java will give an error. Only methods inside the class can change the balance.

To see the value, there is the `getBalance()` method. Its name starts with `get`, so it is called a getter. It only gives the value back; it does not change it.

Methods that change the value put checks. In `deposit`, the check is that the amount is bigger than `0`. In `withdraw`, there are two checks: the amount is bigger than `0`, and not more than the balance. If a wrong amount comes, nothing happens; the balance stays safe.

`public` is written before the methods. `public` means this method can run from outside. Field `private`, method `public` — this is the main rule of this chapter.

:::check
Q: Why does encapsulation make fields `private` and expose `public` getters/setters?
- [ ] To make the file longer
- [x] To validate changes in setters and block invalid state (like negative balance)
- [ ] Because `private` fields compile faster
Why: Making fields `private` prevents direct outside mutation so setters can enforce invariants.
:::

| Thing | Work | Example |
| --- | --- | --- |
| `private` field | Does not change directly from outside | `private int balance;` |
| Getter method | Only shows the value | `getBalance()` |
| Changing method | First check, then change | `deposit(int amount)` |

## Example

Now look at the full program. One wrong withdraw is also tried; it will not work.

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

What each line means:

- `class BankAccount {` — the bank account class starts.
- `private int balance;` — the balance is `private`. It will not change directly from outside.
- `BankAccount(int balance) {` — the constructor takes the starting balance.
- `this.balance = balance;` — the parameter value goes into the field.
- `public int getBalance() {` — the getter method. It can run from outside.
- `return balance;` — the balance value is sent back.
- `public void deposit(int amount) {` — the method to add money.
- `if (amount > 0) {` — check: the amount must be positive.
- `balance = balance + amount;` — if the check passes, the balance increases.
- `public void withdraw(int amount) {` — the method to take out money.
- `if (amount > 0 && amount <= balance) {` — two checks: the amount is positive and not more than the balance.
- `balance = balance - amount;` — if both checks pass, the balance decreases.
- `BankAccount acc = new BankAccount(1000);` — the account is made, balance `1000`.
- `acc.deposit(500);` — `500` is added. The balance became `1500`.
- `acc.withdraw(200);` — `200` is taken out. The balance became `1300`.
- `acc.withdraw(5000);` — it is more than the balance, the check failed. Nothing changed.
- `System.out.println(acc.getBalance());` — `1300` prints.

:::check
Q: If `setAge(int age)` starts with `if (age < 0) return;` and you call `setAge(-5)`, what happens to `age`?
- [ ] It becomes `-5`
- [x] It stays at its previous valid value
- [ ] It resets to `0`
Why: The guard clause returns early on invalid input, leaving the existing field untouched.
:::

## Common mistakes

- Not keeping the field `private`. Then anyone can write `acc.balance = -500;` and spoil the balance.
- Changing the value inside the getter. A getter only gives the value; it does not change it.
- Not putting a check in the method that changes the value. Without a check, a negative deposit or a bigger withdraw will happen.

## Summary

- Encapsulation means field `private`, method `public`.
- A `private` field does not change directly from outside.
- To see the value, give a getter method, like `getBalance()`.
- The method that changes the value should first check, then change.
- If a wrong value comes, nothing should change; the old value stays safe.

## Practice

1. Try it yourself: make a `Student` class with `private int marks;`. Make a `setMarks(int marks)` method that sets only a value between `0` and `100`. Give the value with `getMarks()`. After `setMarks(85)`, try `setMarks(150)` and print the marks.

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

The `150` check failed, so the marks stayed `85` and `85` printed.
:::

:::fix
Task: Fix the `private` field access error so the program prints the account balance `500`.
Hint: Call `acc.getBalance()` instead of reading `acc.balance` directly.
Why: A `private` field cannot be accessed outside its class; callers must use its public getter.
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
What is encapsulation?
---
Keep the field `private`, so no one from outside can change it directly. Do the work through `public` methods.
:::

:::qa
Why do we give a getter method?
---
A `private` field is not seen from outside. A getter method, like `getBalance()`, only shows the value; it does not change it.
:::

:::qa
Why do we put a check in the method that changes the value?
---
If a wrong value comes, nothing should change and the old value stays safe. First check, then change.
:::

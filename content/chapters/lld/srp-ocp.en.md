---
title: "SRP and OCP"
slug: srp-ocp
section: lld
description: "The amount check is one class and the receipt line is another. A new lane is a new class, not a new switch arm."
tags: ["srp", "ocp", "class"]
code: java
template: concept
interview:
  prompt: "A billing flow validates the amount, formats the receipt, and charges by card today with UPI coming next quarter. Where does each rule live, and how does UPI arrive without editing tested code?"
  junior: "One Bill class can check the amount, build the receipt line, and switch on payment type with a card case. When UPI comes I will add a upi case in the same method and retest the class."
  senior: "Separate change reasons: AmountGate owns the amount rule, including the zero boundary, and ReceiptLine owns formatting, so a receipt redesign cannot break validation. For lanes, run depends on a FareLane interface and delegates quote(amount), so UPI is a new UpiLane class passed in, with no new switch case in old code. The trade-off is more small classes, so a stable closed set of two behaviours can stay a switch; the pattern earns its keep when rules and lanes change on different schedules, which is exactly the scenario given."
---

## Why it matters

In a small eatery, one person cooking, billing, and washing means every change stops the whole shop. Give each job to a different person, and a new dish only needs a new line on the menu — the old recipes stay exactly as they were written.

A class that both validates an amount and formats the receipt line changes every week for two completely different reasons. Worse, if every new payment lane is added as another `switch` arm inside that same method, you have to open and edit the existing file every time. Interviewers often ask about the Single Responsibility Principle and the Open-Closed Principle as separate ideas. In real production code, the amount rule lives in one class, the receipt formatting lives in another, and a new payment method like UPI arrives as its own class.

## Definition

One class should have only one reason to change, and new behaviour should be added by writing new classes rather than modifying existing ones. The first rule is the Single Responsibility Principle (SRP), and the second is the Open-Closed Principle (OCP). Deciding whether `0` is rejected is one responsibility, while formatting the order name and amount on a receipt is another; similarly, card and UPI are separate classes so `run` never needs a new `switch` branch.

As a quick example, `check(0)` returns `reject`, combining `check(100)` with the receipt produces `ok order-12 100`, and the UPI lane returns `upi 100`.

## How it works

### The amount is one class, and the receipt is another

`AmountGate.check` only inspects `amount <= 0`, returning `reject` for `0` or less and `ok` otherwise, without knowing anything about the order name or receipt layout. Conversely, `ReceiptLine.line` simply returns `name + " " + amount`, completely unaware that zero is rejected. Because these two concerns change for different reasons, they belong in separate classes.

In `main`, `gate.check(0)` runs first and prints `reject` because `0 <= 0` is true. Next, `main` joins `gate.check(100)` and `receipt.line("order-12", 100)` with a single space—`main` inserts that separator, not `ReceiptLine`—producing `ok order-12 100`. If the minimum-amount rule changes, only `AmountGate` is touched; if the receipt format changes, only `ReceiptLine` is touched. Mixing both jobs into one class forces every edit to risk breaking both.

Calling `check(-5)` also returns `reject` because `-5 <= 0` is true, and the receipt formatter never runs on that path. Passing `1` returns `ok` because `1` is above zero. The `<=` boundary is enforced inside `AmountGate` so zero is refused while one rupee passes, and `ReceiptLine` never duplicates that check.

### A new lane is a new class

Open-closed means existing source code stays closed for modification while new behaviour arrives as a new class. `FareLane` defines a single method, `quote(int amount)`: `CardLane` returns `"card " + amount`, `UpiLane` returns `"upi " + amount`, and `run` simply calls `lane.quote(amount)` without mentioning `card` or `upi` anywhere. Adding UPI means creating `UpiLane`—neither `CardLane` nor `run` has to be opened or edited, because `main` passes the new object in.

A `switch` statement does the exact opposite: adding `case "card"` and `case "upi"` forces you to modify the existing method for every new payment lane. Keeping each lane in its own class leaves existing code untouched, which is why UPI is `UpiLane` rather than a new branch in `run`. Both lanes receive the same `100` and return `card 100` or `upi 100`; the difference comes purely from which class was instantiated.

Of course, any child class must also behave safely when a caller holds the parent type—a rule covered in the next chapter on LSP. Here, both lanes simply return a formatted string from `quote`, while dependency injection of a port or lane belongs to the chapter after that. This chapter focuses on two core rules: one reason to change per class, and new lanes as new classes.

| | Separate class | New switch arm |
| --- | --- | --- |
| What it is | One reason, one file | A new case in the old method |
| Syntax | `AmountGate` and `ReceiptLine` | `case "upi"` in that same method |
| When to use | The rule or the lane changes apart | When the behaviour never changes |
| Speed or memory | One small class | One method that keeps growing |
| Common pitfall | Both jobs in one class | The old file opens for every lane |

When a new rule or a new lane arrives, choose a new class, because the old file stays closed and one reason stays in one place.

### Before and after, same output

The violation and the fix print the same lines. That is the point: SRP is about which file you open next month, not about today's output. Before, one class checks the amount and formats the receipt, so a receipt redesign can break the amount rule in the same edit. After, each job has its own class.

```java SrpBeforeAfter.java run
class BillGod {
    String make(int amount) {
        if (amount <= 0) {
            return "reject";
        }
        return "ok order-9 " + amount;
    }
}

class AmountGate {
    String check(int amount) {
        return amount <= 0 ? "reject" : "ok";
    }
}

class ReceiptLine {
    String line(int amount) {
        return "order-9 " + amount;
    }
}

public class SrpBeforeAfter {
    public static void main(String[] args) {
        // Same output. Only the split class keeps one job per file.
        System.out.println(new BillGod().make(0));
        AmountGate gate = new AmountGate();
        System.out.println(gate.check(0));
        System.out.println(gate.check(50) + " " + new ReceiptLine().line(50));
    }
}
```

**Expected output**

```output
reject
reject
ok order-9 50
```

Failure modes and honest limits:

- Splitting until every method is its own class is also a cost. A reader now jumps between five files to follow one payment. Split where reasons to change differ, not by counting lines.
- OCP does not mean never editing old code. A bug fix edits the old class. OCP is about new behaviour arriving as a new class instead of a new branch.
- A `switch` over a set that truly never grows, like the seven days of a week, is often clearer than seven classes. Add the lane classes when lanes actually keep arriving. Building the extension point before the second case exists is YAGNI territory.

## Example

What will amount `0` hear from the gate, and which full line will amount `100` build with the receipt? Guess both lines before the output.

```java ReceiptSplit.java run
class AmountGate {
    String check(int amount) {
        if (amount <= 0) {
            return "reject";
        }
        return "ok";
    }
}

class ReceiptLine {
    String line(String name, int amount) {
        return name + " " + amount;
    }
}

public class ReceiptSplit {
    public static void main(String[] args) {
        // One class checks the amount. Another class builds the receipt line.
        AmountGate gate = new AmountGate();
        ReceiptLine receipt = new ReceiptLine();
        System.out.println(gate.check(0));
        System.out.println(gate.check(100) + " " + receipt.line("order-12", 100));
    }
}
```

**Expected output**

```output
reject
ok order-12 100
```

`check(0)` is `reject`, because `0 <= 0` is true. `check(100)` is `ok`. `line` returns `order-12 100`. `main` joins a space in the middle, so the second line is `ok order-12 100`. The gate did not look at the name. The receipt did not look at the zero rule.

Now two lanes. Card already exists. Upi is a new class. Guess whether `run` will change its switch, before the output.

```java OpenLane.java run
interface FareLane {
    String quote(int amount);
}

class CardLane implements FareLane {
    public String quote(int amount) {
        return "card " + amount;
    }
}

class UpiLane implements FareLane {
    public String quote(int amount) {
        return "upi " + amount;
    }
}

public class OpenLane {
    static String run(FareLane lane, int amount) {
        return lane.quote(amount);
    }

    public static void main(String[] args) {
        // A new lane is a new class. run does not grow a switch arm.
        System.out.println(run(new CardLane(), 100));
        System.out.println(run(new UpiLane(), 100));
    }
}
```

**Expected output**

```output
card 100
upi 100
```

`run` is `lane.quote(100)` both times. Card returns `card 100`. Upi returns `upi 100`. `UpiLane` is a new class. `CardLane` and `run` were not edited for it. A switch would have made `upi` a new arm of the old method.

Try it yourself. Pass amount `40` to `run` with `new UpiLane()`. What is the return, and why does the body of `run` not change?

:::answer
The return is `upi 40`. `quote` joins the amount into the string. `run` only calls `lane.quote`, so its body does not open for `40`. A new amount does not ask for a new class. `UpiLane` is already that class.
:::

## Common mistakes

- Keeping the receipt text inside `AmountGate.check`, so the format and the zero rule change together.
- Treating `0` as `ok`. `amount <= 0` is `reject`, and `100` is `ok`.
- Joining a new lane as a `case` in the switch inside `run`. Upi is `UpiLane`.
- Opening the `CardLane` file to write the word upi in it. A new class keeps the old file closed.
- Teaching the gate the order's name. The name is `ReceiptLine`'s job.

## Summary

- **One reason.** `AmountGate` checks the amount, and `ReceiptLine` only builds the line of name and number.
- **Reject.** Amount `0` is `reject`. Amount `100` with the receipt prints `ok order-12 100`.
- **New class.** `UpiLane` is the new lane. `CardLane` is not edited for it.
- **run.** `run` calls `lane.quote`. A new switch arm does not join that method.
- **Two lines.** Card returns `card 100`. Upi returns `upi 100`. The amount is `100` in both.

The next chapter is LSP, where a caller who holds the parent type should not be surprised by the child.

## Practice

1. What does `AmountGate.check(1)` return, and what line do the two split classes make together for order-7 at amount 1?

:::answer
`ok`, because 1 is greater than 0, so the reject branch does not run. Together they make `ok order-7 1`: the gate gives `ok`, the receipt gives `order-7 1`, and the caller joins them with a space. Neither class does the other's job.
:::

2. If you write `if (lane is card)` inside `run`, what gets edited for a new upi lane?

:::answer
The body of `run` opens, because the new word has to join that `if`. In the `FareLane` design, upi is already `UpiLane`, which implements `quote`. `main` passes it to `run`. `run` stays as it is, only `lane.quote(amount)`. The old `CardLane` file stays closed.
:::

## Interview Q&A

:::qa
Where does single responsibility show up in this sample?
---
`AmountGate` only decides whether the amount is greater than `0`. `ReceiptLine` only joins the name and the number into one line. The two have different reasons to change. If the zero rule changes, the gate changes. If the line format changes, the receipt changes. With both in one class, every edit touches both jobs.
:::

:::qa
How does open-closed apply to the upi lane?
---
Upi is a new class `UpiLane` that implements `FareLane`. `run` is not edited. It keeps calling `lane.quote`. `main` passes the new object. A switch that knows `card` and `upi` opens the old file for every new lane. The class file stays closed, and the new class opens.
:::

:::qa
Why are check(0) and check(100) different?
---
`amount <= 0` returns `reject`, so `0` is `reject`. `100` is greater than that check, so it is `ok`. The receipt returns `order-12 100`. `main` joins a space in the middle, so the full line is `ok order-12 100`. The gate did not look at the order name. The receipt did not look at the zero rule.
:::

:::qa
Why is a switch arm a worse design than a new class?
---
Every new lane opens the old method. The `case` joins that same file, so the card test runs again with that edit. A new class writes only its own `quote`. `run` and `CardLane` stay as they were. `upi 100` comes from the new class, not from a new arm of the switch.
:::

**Say it in the interview:** One class should change for one reason, and a new lane should arrive as a new class, not as a new branch in old code.

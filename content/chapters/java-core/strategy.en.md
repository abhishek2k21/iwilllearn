---
title: "Strategy"
slug: strategy
section: java-core
description: "The Strategy pattern encapsulates interchangeable rules behind an interface so callers swap behavior by changing a reference, not editing if-else chains."
tags: ["strategy", "interface", "discount"]
code: java
template: concept
interview:
  prompt: "Discount rules keep growing as if-else chains in checkout, and each new rule edits the same method. In 90 seconds: how does Strategy help, and when is it overkill?"
  junior: "Create DiscountStrategy interface with classes for each discount and pass one to checkout. Then new rule is new class. Use strategy for every if-else to keep code clean."
  senior: "Checkout depends on a DiscountStrategy interface; Festival, Student and NoDiscount implement it, and swapping behavior is swapping the reference, so checkout never edits. That pays when rules grow beyond 2-3 or vary per customer, e.g. 5 pricing rules tested independently. Trade-off: more classes and indirection, so a stable two-branch if-else stays plain; guard by keeping strategies stateless so one instance is safely shared."
---

## Why it matters

If discount rules keep growing, a long line of `if-else` forms in one method. Every new rule has to open and change that same running code. In Strategy, every rule stays in a separate class; the main code is not touched at all.

### First, these 3 things

- An interface is a list of work. A class does that work by `implements`-ing it.
- An object's reference means that name by which the object is called.
- A lambda is a small method, like `price -> price - 20`.

## Definition

In the Strategy pattern, different ways of doing one work are kept in separate classes. All classes follow one interface. The main code calls the interface, not the real class. If the way has to change, only change the reference.

## How it works

Here `Discount` is the interface. It has one method: `apply(price)`. `FlatDiscount` reduces `15`. `PercentDiscount` reduces the tenth part. Both are a `Discount`.

`Checkout` knows only `Discount`. It does not know which class is inside. In `total`, it calls `rule.apply(price)`. The class that is kept, that one's rule will run.

If a new rule is needed, make a new class and pass it. `Checkout` will not have to be opened at all. This is called the Open-Closed Principle: open for adding new, closed for changing old.

If there is only one method in the interface, a lambda will also work: `Discount student = price -> price - 20;`. For a small rule, there is no need for a separate class.

Strategy is useful when rules are more than three or change again and again. For two fixed `if-else`, this is too much. There a direct `if-else` will stay clean. Do not keep changing data in the rule class, so one object runs safely everywhere.

:::check
Q: When should you use the Strategy pattern?
- [ ] When there is only one fixed algorithm
- [x] When you need interchangeable algorithms (like pricing or payment rules) selected at runtime
- [ ] When a class has no methods
Why: Strategy isolates each algorithm behind a common interface so you can swap behavior without giant `if-else` chains.
:::

|  | Strategy | Direct `if-else` |
| --- | --- | --- |
| New rule | Make a new class, the main code stays the same | Add a new line in the `if-else` |
| Main code | It calls only the interface | It knows every rule itself |
| Changing a rule | Change the object, like `setRule(...)` | Change the code and run again |
| When it is right | More than three rules, or rules keep changing | There are two fixed rules |

## Example

Now look at the full program. First from the flat rule `85` came, then the rule changed and `90` came. The code of `Checkout` did not change even once.

```java StrategyDemo.java run
public class StrategyDemo {
    interface Discount {
        int apply(int price);
    }

    static class FlatDiscount implements Discount {
        public int apply(int price) {
            return price - 15;
        }
    }

    static class PercentDiscount implements Discount {
        public int apply(int price) {
            return price - price / 10;
        }
    }

    static class Checkout {
        private Discount rule;

        Checkout(Discount rule) {
            this.rule = rule;
        }

        void setRule(Discount rule) {
            this.rule = rule;
        }

        int total(int price) {
            return rule.apply(price);
        }
    }

    public static void main(String[] args) {
        // ek Checkout, do alag discount rule
        Checkout checkout = new Checkout(new FlatDiscount());
        System.out.println(checkout.total(100));
        checkout.setRule(new PercentDiscount());
        System.out.println(checkout.total(100));
    }
}
```

```output
85
90
```

What each line means:

- `interface Discount { int apply(int price); }` — the promise of a rule: take a price, give a new price.
- `static class FlatDiscount implements Discount {` — the first rule.
- `return price - 15;` — `15` less. On `100`, `85`.
- `static class PercentDiscount implements Discount {` — the second rule.
- `return price - price / 10;` — the tenth part less. On `100`, `100 - 10 = 90`.
- `static class Checkout {` — the class that makes the bill.
- `private Discount rule;` — the rule is of interface type, not of any one class.
- `Checkout(Discount rule) { this.rule = rule; }` — at making time, the rule was got.
- `void setRule(Discount rule) { this.rule = rule; }` — the rule can be changed later.
- `int total(int price) { return rule.apply(price); }` — `Checkout` does not do the calculation itself; it calls the rule.
- `Checkout checkout = new Checkout(new FlatDiscount());` — checkout is made with the flat rule.
- `System.out.println(checkout.total(100));` — `85` printed.
- `checkout.setRule(new PercentDiscount());` — the rule changed. The code of `Checkout` did not change.
- `System.out.println(checkout.total(100));` — now `90` printed.

:::check
Q: When adding a new `UpiDiscount` strategy, do you need to modify the `Checkout` class?
- [ ] Yes, to add another `if-else` branch
- [x] No, you just pass the new `DiscountStrategy` implementation (Open-Closed Principle)
- [ ] Yes, every existing strategy breaks
Why: `Checkout` depends only on the strategy interface, so new strategies plug in without editing `Checkout`.
:::

## Common mistakes

- Choosing the rule with `if-else` inside `Checkout`. Then the benefit of strategy ends.
- Keeping changing data in the rule class. If one object runs at many places, a mess will happen.
- Making a strategy even for two fixed rules. There `if-else` is clean.
- Writing the real class type in place of the interface. Then changing the rule will be hard.

## Summary

- Every rule in a separate class, all behind one interface.
- The main code calls the interface, not the real class.
- Changing the rule means changing the reference. The main code does not change.
- A new rule means a new class. The old code stays closed.
- For a small rule, a lambda will work.

## Practice

1. Try it yourself: make a student discount with a lambda that reduces `20`. Apply it on `100` and print.

:::answer
```java MyStrategy.java run
public class MyStrategy {
    interface Discount {
        int apply(int price);
    }

    public static void main(String[] args) {
        // khud try: lambda bhi ek Discount rule hai
        Discount student = price -> price - 20;
        System.out.println(student.apply(100));
    }
}
```

```output
80
```

`100 - 20 = 80` printed. On an interface with one method, a lambda works.
:::

:::fix
Task: Fix `checkout` so it applies the passed `Discount` strategy instead of returning the raw `price`, printing `85`.
Hint: Inside `checkout`, replace `return price;` with `return rule.apply(price);`.
Why: In the Strategy pattern, the caller delegates calculation to the `Discount` interface via `rule.apply(price)` rather than bypassing the rule.
Expected: 85
Code:
public class FixStrategyCheckout {
  interface Discount {
    int apply(int price);
  }

  static class FlatDiscount implements Discount {
    public int apply(int price) {
      return price - 15;
    }
  }

  static int checkout(int price, Discount rule) {
    return price;
  }

  public static void main(String[] args) {
    System.out.println(checkout(100, new FlatDiscount()));
  }
}
:::

## Interview Q&A

:::qa
What is the Strategy pattern?
---
Keeping different ways of one work in separate classes, all behind one interface. The main code calls the interface.
:::

:::qa
On adding a new rule, what has to change?
---
Only a new class has to be made. Main code like `Checkout` does not change. Pass the new class in; the old code does not need to be touched.
:::

:::qa
When is Strategy too much?
---
When there are only two fixed rules. There a direct `if-else` stays clean. The extra code of the pattern does no work there; it only makes reading harder.
:::

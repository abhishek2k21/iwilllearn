---
title: "Vending machine"
slug: vending-machine
section: lld
description: "Explicit state machine IDLE and HAS_MONEY, stock and sold-out handling, cancel refunds, and checking exact change before dispensing."
tags: ["vending", "state-machine", "change", "inventory"]
code: java
template: concept
interview:
  prompt: "Design a vending machine taking coins, then a selection, with stock, exact change, and cancel. How do you guarantee it never eats money, sells a sold-out item, or leaves one customer balance for the next?"
  junior: "I will use boolean flags like hasMoney and dispensing, dispense the item when selected, then work out change from the coin box. If the item is sold out, the coins can stay for another selection."
  senior: "Use a state enum, IDLE and HAS_MONEY, with a transition table and the invariant that balance is zero exactly when IDLE. Select validates before mutating: item exists, stock is positive, balance covers price, and exact change is makeable from the coin box; only then dispense, decrement stock, return change, and reset. Too little money keeps the balance for a top-up, while sold out, impossible change, and cancel refund in full to IDLE. Greedy change suits standard denominations, but limited coins need a small search; state-pattern classes wait until many states carry real behaviour."
---

## Why it matters

A vending machine is a small box that must never eat money. Insert coins, pick an item, get the item and exact change — or get every coin back. The bugs are all in the order of operations: dispensing before checking change, keeping coins after a sold-out selection, letting the next customer spend the previous customer's leftover balance. Interviewers use it to see whether you model states explicitly or scatter flags and hope.

Where you'll see this in a real job: payment terminals, ticket machines, and checkout flows are this same state machine with bigger numbers.

## Definition

Think of the machine as a shopkeeper with a strict script. With no money inserted, he only accepts coins. Once coins are in, he accepts more coins, a selection, or a cancel. On selection he checks three things — item in stock, money enough, change possible — and only then hands over the item and change together. That script is a **state machine**: named states, and for each state, exactly which events are allowed and where they lead.

## How it works

### Requirements first

- Items have a code, price, and stock count. Selecting a sold-out item refunds the inserted money.
- Inserted money accumulates as a balance. Cancel returns the whole balance and resets to zero.
- A successful sale returns change = balance − price, reduces stock by one, and resets balance to zero.
- If balance is below price, the machine asks for the difference and keeps the balance, so the customer can top up.
- If exact change cannot be made from the coin box, the sale is refused before dispensing and the full balance is refunded.
- Invalid coins and unknown item codes are rejected without changing state.

Out of scope: card payments, note acceptors, and restocking logistics. Cash in, item and change out.

### Classes and the state machine

```text
VendingMachine  state, balance, items (code -> Item), coinBox
Item            code, name, price, stock
VendingMachine  insert(amount), select(code), cancel()
```

| Current state | Event | Next state | Action |
| --- | --- | --- | --- |
| IDLE | insert coin | HAS_MONEY | balance += amount |
| IDLE | select item | IDLE | Refuse: insert money first |
| IDLE | cancel | IDLE | Refund 0 |
| HAS_MONEY | insert coin | HAS_MONEY | balance += amount |
| HAS_MONEY | select, stock ok, money ok, change ok | IDLE | Dispense, return change, balance = 0 |
| HAS_MONEY | select, money short | HAS_MONEY | Ask for difference, keep balance |
| HAS_MONEY | select, sold out | IDLE | Refund full balance |
| HAS_MONEY | select, change impossible | IDLE | Refund full balance, no dispense |
| HAS_MONEY | cancel | IDLE | Refund full balance |

Two design points hide in this table. First, there is no separate DISPENSING state in this simple machine because dispensing is instant in code; a real machine with a motor would add it, and during DISPENSING inserts and cancels are refused. Naming that is better than pretending. Second, every path out of HAS_MONEY except "money short" resets balance to zero. That single invariant — balance is zero exactly when state is IDLE — stops leftover-money bugs.

### Design flow: select checks before it acts

Selection runs all checks before any change: item exists, stock above zero, balance at least price, and change makable from the coin box. Only when all pass does it dispense, decrement stock, pay change, and zero the balance. The order matters most for change: a machine that dispenses first and then discovers it cannot make 30 rupees of change has taken money it cannot return. Checking change feasibility first converts that failure into a clean refund. Greedy change-making — largest coin first — works for standard coin sets like 1, 5, 10, 20 in this chapter's examples, but it is not correct for every coin system; with limited coin counts, a small search or DP is the safe general answer, and saying so shows depth without overbuilding.

### Trade-offs

| | Explicit state enum | Boolean flags | State pattern classes | Greedy change |
| --- | --- | --- | --- | --- |
| What it is | One state field, switch per event | hasMoney, dispensing, soldOut flags | One class per state | Largest coin first |
| Syntax | `enum State { IDLE, HAS_MONEY }` | `boolean hasMoney` | `State` interface, many classes | Loop denominations descending |
| When to use | Few states, interview answer | Almost never | Many states, complex per-state behaviour | Standard coin denominations |
| Speed or memory | One field, clear table | Flags can contradict | More files, clean transitions | Fast; wrong for odd coin sets |
| Common pitfall | Forgetting a transition row | Impossible flag combinations | Overkill for two states | Assuming greedy always works |

Pick the state enum with a transition table. Reach for state-pattern classes when states grow past four or five and each carries real behaviour, not before.

### Failure modes

| Failure | What breaks | Mitigation |
| --- | --- | --- |
| Dispense before change check | Item out, change impossible, money eaten | Check change feasibility before dispensing; refund on failure |
| Balance not reset after sale | Next customer spends leftover coins | Every exit from HAS_MONEY zeroes balance |
| Sold-out selection keeps money | Customer pays for nothing | Sold out refunds full balance and returns to IDLE |
| Stock goes negative | Selling items that do not exist | Check stock above zero in the same step as dispensing |
| Cancel in IDLE refunds stale amount | Free money | Refund is the balance field, which is 0 in IDLE |
| Unknown item code crashes | Machine down for everyone | Look up code in map; missing means refuse, state unchanged |

### Extensibility, without over-engineering

Card payment: a second payment method that skips balance and change entirely; the state table gains one row, not a rewrite. More denominations: the coin box is a map from denomination to count, already shaped for it. Restock mode: an ADMIN state where selects are refused. What not to build yet: a state class per state for a two-state machine, or a pricing engine for fixed prices. The table is the design; code follows it row by row.

## Example

Items: `A` cola price 20 stock 2, `B` chips price 15 stock 1. Sequence: insert 50, select A, select B, insert 10, select B, insert 5, select B, insert 20, select B, cancel. Guess all ten lines before the output.

```java VendingMachineDemo.java run
import java.util.LinkedHashMap;
import java.util.Map;

class Item {
    final String name;
    final int price;
    int stock;

    Item(String name, int price, int stock) {
        this.name = name;
        this.price = price;
        this.stock = stock;
    }
}

class VendingMachine {
    enum State { IDLE, HAS_MONEY }

    State state = State.IDLE;
    int balance;
    final Map<String, Item> items = new LinkedHashMap<>();

    void addItem(String code, String name, int price, int stock) {
        items.put(code, new Item(name, price, stock));
    }

    String insert(int amount) {
        balance += amount;
        state = State.HAS_MONEY;
        return "inserted, balance " + balance;
    }

    String select(String code) {
        if (state == State.IDLE) {
            return "insert money first";
        }
        Item item = items.get(code);
        if (item == null) {
            return "no item " + code;
        }
        if (item.stock == 0) {
            int refund = balance;
            balance = 0;
            state = State.IDLE;
            return item.name + " sold out, refund " + refund;
        }
        if (balance < item.price) {
            return "need " + (item.price - balance) + " more";
        }
        int change = balance - item.price;
        item.stock--;
        balance = 0;
        state = State.IDLE;
        return "dispensed " + item.name + ", change " + change;
    }

    String cancel() {
        int refund = balance;
        balance = 0;
        state = State.IDLE;
        return "cancelled, refund " + refund;
    }
}

public class VendingMachineDemo {
    public static void main(String[] args) {
        // Buy cola, top up for chips, then hit sold out and cancel.
        VendingMachine machine = new VendingMachine();
        machine.addItem("A", "cola", 20, 2);
        machine.addItem("B", "chips", 15, 1);
        System.out.println(machine.insert(50));
        System.out.println(machine.select("A"));
        System.out.println(machine.select("B"));
        System.out.println(machine.insert(10));
        System.out.println(machine.select("B"));
        System.out.println(machine.insert(5));
        System.out.println(machine.select("B"));
        System.out.println(machine.insert(20));
        System.out.println(machine.select("B"));
        System.out.println(machine.cancel());
    }
}
```

**Expected output**

```output
inserted, balance 50
dispensed cola, change 30
insert money first
inserted, balance 10
need 5 more
inserted, balance 15
dispensed chips, change 0
inserted, balance 20
chips sold out, refund 20
cancelled, refund 0
```

Walk the states. Insert 50 moves IDLE → HAS_MONEY. Select A: stock ok, 50 ≥ 20, change 50 − 20 = 30, back to IDLE with balance 0. Select B in IDLE is refused before any item check. Insert 10, select B: 10 < 15, so `need 5 more` and the machine stays in HAS_MONEY keeping the 10. Insert 5 makes balance 15, select B dispenses with change 0, chips stock now 0. Insert 20, select B: sold out, so the full 20 is refunded and state returns to IDLE. Cancel in IDLE refunds 0, because balance was already reset. No path leaves money behind.

Now exact change. Price 20. The coin box holds one 10 coin and one 5 coin, nothing else. Customer inserts 50 and selects: change due is 30, but the box can make at most 15. Then the customer inserts 20 exactly and selects. Guess both lines.

```java ExactChange.java run
import java.util.LinkedHashMap;
import java.util.Map;

class ChangeMachine {
    final int price = 20;
    int stock = 1;
    int balance;
    final Map<Integer, Integer> coinBox = new LinkedHashMap<>();

    ChangeMachine() {
        coinBox.put(10, 1);
        coinBox.put(5, 1);
        coinBox.put(1, 0);
    }

    // Greedy: largest denomination first, limited by counts.
    // Returns coins to pay, or null if exact change is impossible.
    Map<Integer, Integer> planChange(int amount) {
        Map<Integer, Integer> plan = new LinkedHashMap<>();
        int remaining = amount;
        for (Map.Entry<Integer, Integer> e : coinBox.entrySet()) {
            int coin = e.getKey();
            int use = Math.min(e.getValue(), remaining / coin);
            if (use > 0) {
                plan.put(coin, use);
                remaining -= use * coin;
            }
        }
        return remaining == 0 ? plan : null;
    }

    String insertAndSelect(int amount) {
        balance += amount;
        if (stock == 0) {
            int refund = balance;
            balance = 0;
            return "sold out, refund " + refund;
        }
        if (balance < price) {
            return "need " + (price - balance) + " more";
        }
        Map<Integer, Integer> change = planChange(balance - price);
        if (change == null) {
            int refund = balance;
            balance = 0;
            return "cannot make change, refund " + refund;
        }
        for (Map.Entry<Integer, Integer> e : change.entrySet()) {
            coinBox.merge(e.getKey(), -e.getValue(), Integer::sum);
        }
        stock--;
        int paid = balance - price;
        balance = 0;
        return "dispensed, change " + paid;
    }
}

public class ExactChange {
    public static void main(String[] args) {
        ChangeMachine machine = new ChangeMachine();
        System.out.println(machine.insertAndSelect(50));
        System.out.println(machine.insertAndSelect(20));
        System.out.println("stock left " + machine.stock);
    }
}
```

**Expected output**

```output
cannot make change, refund 50
dispensed, change 0
stock left 0
```

Change due on the first attempt is 50 − 20 = 30. Greedy takes one 10 and one 5, reaching 15, with 15 still remaining and no coins left, so the plan fails and the machine refunds the full 50 without dispensing — stock stays 1, which the second attempt proves by succeeding. Exact payment needs change 0, which is always makable, so the item dispenses. The check-before-dispense order turned a money-eating failure into a clean refusal.

Try it yourself. Balance 30 in HAS_MONEY, item price 20, stock 1, coin box can make 10. The customer selects, then immediately selects again without inserting. What are the two answers?

:::answer
First: dispensed, change 10, state back to IDLE with balance 0. Second: insert money first, because the machine is IDLE and selection is refused before any item or stock check. The reset balance is what protects the next customer from spending leftover money.
:::

## Common mistakes

- Boolean flags instead of a state, allowing impossible combinations like dispensing while idle.
- Dispensing before checking that exact change can be made.
- Forgetting to zero the balance after a sale, sold-out refund, or cancel.
- Keeping money on a sold-out selection instead of refunding in full.
- Decrementing stock without checking it, so stock goes negative.
- Assuming greedy change works for every coin system and every limited coin box.

## Summary

- **State machine on paper first.** IDLE and HAS_MONEY, with a row for every event.
- **Balance zero means IDLE.** Every exit from HAS_MONEY resets balance, except money-short top-up.
- **Checks before action.** Stock, money, and change feasibility all pass before dispensing.
- **Refunds are full and immediate.** Sold out, impossible change, and cancel all return the whole balance.
- **Greedy change with a caveat.** Fine for standard coins; limited boxes may need search.

This closes the case-study set: allocation, holding, sweeping, splitting, caching, board rules, and now state machines — the same few ideas wearing different clothes.

## Practice

1. Machine in HAS_MONEY with balance 25. Item price 30, stock 2. Customer selects, then cancels. What two answers, and what state after each?

:::answer
Select answers `need 5 more` and stays in HAS_MONEY with balance 25 kept for top-up. Cancel then refunds the full 25 and returns to IDLE with balance 0. Money-short is the only selection outcome that keeps the balance; cancel always returns everything.
:::

2. Coin box: one 20 coin, no smaller coins. Price 15, customer inserts 50. Change due 35. What happens, and what if the customer then inserts 15?

:::answer
The sale is refused with a full refund of 50: greedy can pay at most one 20 coin toward 35, leaving 15 unmakable, so change is impossible and nothing dispenses. Inserting exactly 15 then succeeds with change 0, because exact payment never needs the coin box.
:::

## Interview Q&A

:::qa
Why an explicit state machine instead of flags?
---
Flags allow combinations that should not exist, like dispensing with no money, and every method must re-check every flag. A single state field plus a transition table makes allowed events per state obvious and testable row by row. Say it in one line: "One state field, one table, no impossible combinations."
:::

:::qa
When do you check exact change, and why?
---
Before dispensing, as part of the selection checks. If change cannot be made, refund the full balance and keep the item. Dispensing first and failing change afterwards means the machine ate money it cannot return, which is the one failure customers never forgive.
:::

:::qa
Is greedy change-making always correct?
---
For standard denomination sets with unlimited coins, greedy works. With a limited coin box it can fail even when a solution exists, and for unusual denominations it can be wrong outright. The safe general method is a small search or DP over the box contents. In this design the box is small, so that cost is acceptable; I would state the caveat rather than claim greedy is universal.
:::

:::qa
How do you add card payment later?
---
As a new row in the table, not a rewrite. Card payment skips balance and change: select with card goes IDLE to dispensing on payment success, or stays IDLE on failure. Stock checks stay identical. The state machine absorbs the feature because events and states were explicit from the start.
:::

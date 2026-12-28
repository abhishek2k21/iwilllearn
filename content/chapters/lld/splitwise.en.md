---
title: "Splitwise expense splitting"
slug: splitwise
section: lld
description: "Equal, exact, and percent splits in paise with the remainder accounted, balances that always sum to zero, and greedy debt simplification."
tags: ["splitwise", "expense", "balance", "graph"]
code: java
template: concept
interview:
  prompt: "Friends split expenses equally, by exact amounts, or by percent, then want few settlement payments and no paisa lost to rounding. Design the splits and balances, and say whether your settlement is truly minimal."
  junior: "I will store amounts as double rupees, divide by the number of people, and record who owes whom for each expense so everyone pays each other back. Matching biggest debtor to biggest creditor gives the minimum payments."
  senior: "Keep money in integer paise and make split type a strategy: equal, exact, and percent each return shares that must sum exactly to the total, with the remainder paisa assigned explicitly and percents checked to total 100 before saving. Balances derive from expenses and always sum to zero, with the payer included in one loop. Greedy settlement repeatedly matches the largest creditor and debtor, zeroing at least one person per payment for at most n minus 1 payments, but the true minimum is NP-hard, so I claim near-minimal, not optimal. A client expense id makes retries idempotent."
---

## Why it matters

Four friends share a trip. One pays for the hotel, another for food, a third for the cab. At the end, nobody should pay everybody else in a web of small transfers; the app should say the fewest payments that settle everyone. Two things can quietly go wrong: a rupee lost in rounding, so the shares do not add up to the bill, and a settlement plan with more payments than needed. Interviewers check the arithmetic first and the graph thinking second.

Where you'll see this in a real job: any ledger — wallets, refunds, marketplace payouts — must keep the same rule that money in equals money out.

## Definition

Think of one notebook page per person. When Asha pays 1,200 for four people, her page says +900 (she is owed) and each other page says −300 (they owe). That signed number is the **balance**: positive means the group owes you, negative means you owe the group. All balances always add up to exactly zero, because every rupee owed by someone is owed to someone. Splitting decides the shares; simplification turns balances into the fewest payments.

## How it works

### Requirements first

- Add an expense: who paid, how much, and who shares it.
- Split types: equal, exact amounts per person, and percent per person. Shares must add up to the total, or the expense is rejected.
- Money is counted in paise as integers, never as floating point, so 100 rupees is 10000 paise and nothing is lost to rounding.
- Show each person's balance, and a settlement plan with few payments.
- The payer also shares the expense unless told otherwise; nobody owes themselves.

Out of scope: currency conversion, recurring bills, and payment reminders. One group, one currency.

### Classes from the requirements

```text
Group    1 ---- * Expense,  1 ---- * User
Expense  payer, amountPaise, shares (user -> paise)
Split    strategy: equal / exact / percent -> shares
Balance  user -> signed paise (derived from expenses)
Settler  balances -> list of payments (from, to, paise)
```

`Split` is the one place a strategy pattern earns its keep: three split types today, maybe shares-by-weight tomorrow, and the expense code should not change when a fourth arrives. Balances are derived from expenses, not stored as a second copy that can drift; if you cache them for speed, the expenses remain the source of truth. An expense records final shares in paise, so re-reading old expenses never re-runs rounding with new rules.

### Design flow: expense to balances to payments

Adding an expense: compute shares with the chosen split, check they sum to the total, then update balances — payer gains `amount − own share`, each other person loses their share. Equivalently, payer balance += amount, and every participant including the payer balance −= share. Both give the same result; the second form is harder to get wrong because one loop handles everyone.

Settlement is a graph problem in disguise. Each person is a node, each debt is an edge, and we want few edges that zero every node. The greedy method: repeatedly take the biggest creditor (most positive) and biggest debtor (most negative), settle the smaller of the two amounts, and repeat. Each payment zeroes at least one person, so with `n` people there are at most `n − 1` payments. Be honest in the interview: greedy gives at most `n − 1`, but finding the truly minimum number of payments is NP-hard in general (it contains subset-sum), so real apps use greedy or similar heuristics. Claiming greedy is always optimal is the trap.

### Split types and the remainder

Equal split of 10000 paise among 3: base share 3333, remainder 1 paisa. Give the extra paisa to the first person: 3334, 3333, 3333, sum 10000. Someone must carry the remainder; hiding it makes the ledger sum to 9999 and breaks the zero-sum rule. Percent split must check percents sum to 100 before computing, and percent shares need the same remainder care: compute each share, then give the leftover paise to one person so the total matches. Exact split is simplest to check: the given amounts must sum to the total exactly, else reject the expense and change nothing.

### Trade-offs

| | Integer paise | Double rupees | Greedy settlement | Exact minimum payments |
| --- | --- | --- | --- | --- |
| What it is | Money as whole paise | Money as decimal fractions | Biggest creditor meets biggest debtor | Search all groupings |
| Syntax | `long amountPaise` | `double amount` | Loop max/min balance | Subset-sum search |
| When to use | Always, for ledgers | Display only | Real apps, any group size | Tiny groups, offline |
| Speed or memory | Exact, fast | 0.1 + 0.2 is not exactly 0.3 | At most n − 1 payments | Exponential in group size |
| Common pitfall | Forgetting remainder paisa | Shares sum to 99.999999 | Claiming it is always optimal | Timing out on 20 friends |

Pick integer paise and greedy settlement, and state the NP-hard caveat before the interviewer asks.

### Failure modes

| Failure | What breaks | Mitigation |
| --- | --- | --- |
| Shares do not sum to total | Balances no longer sum to zero | Validate before saving; reject and change nothing |
| Floating-point money | Paise appear and vanish | Integer paise everywhere; format only for display |
| Payer excluded from own expense wrongly | Payer is owed the full amount | Payer is a participant by default; one loop for all |
| Percent split sums to 90 | 10 percent of the bill unassigned | Check percents sum to 100 first |
| Same expense added twice | Everyone owes double | Client-generated expense id; adding the same id twice is ignored |
| Greedy claimed optimal | Wrong answer under questioning | Say at most n − 1 payments; true minimum is NP-hard |

### Extensibility, without over-engineering

New split type: one new `Split` strategy, expense code untouched. Multiple currencies: store currency on the expense and settle per currency; do not convert silently. Groups within groups: balances per group, settled per group. What not to build yet: a graph database. A map of balances and a loop settle the problem; edges between every pair are exactly what simplification removes.

## Example

Three splits of 10000 paise. Equal among 3 people. Percent 50, 30, 20. Exact 4000 and 6000, then exact 4000 and 5000. Guess all four lines, especially where the remainder paisa goes.

```java SplitTypes.java run
public class SplitTypes {
    // Equal, percent, and exact splits; shares must sum to the total.
    static String equal(int totalPaise, int people) {
        int base = totalPaise / people;
        int remainder = totalPaise % people;
        StringBuilder out = new StringBuilder("equal:");
        for (int i = 0; i < people; i++) {
            int share = base + (i < remainder ? 1 : 0);
            out.append(" ").append(share);
        }
        return out.toString();
    }

    static String percent(int totalPaise, int... percents) {
        int sum = 0;
        for (int p : percents) {
            sum += p;
        }
        if (sum != 100) {
            return "percent rejected: sums to " + sum;
        }
        StringBuilder out = new StringBuilder("percent:");
        int given = 0;
        for (int i = 0; i < percents.length; i++) {
            int share = (i == percents.length - 1)
                    ? totalPaise - given
                    : totalPaise * percents[i] / 100;
            given += share;
            out.append(" ").append(share);
        }
        return out.toString();
    }

    static String exact(int totalPaise, int... shares) {
        int sum = 0;
        for (int s : shares) {
            sum += s;
        }
        if (sum != totalPaise) {
            return "exact rejected: shares sum to " + sum;
        }
        return "exact ok: " + shares[0] + " " + shares[1];
    }

    public static void main(String[] args) {
        System.out.println(equal(10000, 3));
        System.out.println(percent(10000, 50, 30, 20));
        System.out.println(exact(10000, 4000, 6000));
        System.out.println(exact(10000, 4000, 5000));
    }
}
```

**Expected output**

```output
equal: 3334 3333 3333
percent: 5000 3000 2000
exact ok: 4000 6000
exact rejected: shares sum to 9000
```

Check the sums: 3334 + 3333 + 3333 = 10000, so the remainder paisa sits with the first person instead of vanishing. Percent shares 5000 + 3000 + 2000 = 10000; the last share is computed as total minus already given, which absorbs any rounding leftover. Exact 4000 + 6000 = 10000 passes, while 4000 + 5000 = 9000 is rejected and no expense is recorded. Every path either sums to the total or refuses.

Now balances and settlement. Asha pays 1200 for all four. Bala pays 800 for all four. Chitra pays 400 for Asha and Bala. Amounts here are rupees for readability; the code keeps integers either way. Guess the four balances and the settlement payments.

```java SettleDebts.java run
import java.util.LinkedHashMap;
import java.util.Map;

class Ledger {
    final Map<String, Integer> balance = new LinkedHashMap<>();

    void addExpense(String payer, int amount, String... people) {
        balance.merge(payer, amount, Integer::sum);
        int share = amount / people.length;
        int remainder = amount % people.length;
        for (int i = 0; i < people.length; i++) {
            int owed = share + (i < remainder ? 1 : 0);
            balance.merge(people[i], -owed, Integer::sum);
        }
    }

    void printBalances() {
        for (Map.Entry<String, Integer> e : balance.entrySet()) {
            System.out.println(e.getKey() + " balance " + e.getValue());
        }
    }

    void settle() {
        Map<String, Integer> work = new LinkedHashMap<>(balance);
        int payments = 0;
        while (true) {
            String creditor = null;
            String debtor = null;
            for (Map.Entry<String, Integer> e : work.entrySet()) {
                if (e.getValue() > 0 && (creditor == null
                        || e.getValue() > work.get(creditor))) {
                    creditor = e.getKey();
                }
                if (e.getValue() < 0 && (debtor == null
                        || e.getValue() < work.get(debtor))) {
                    debtor = e.getKey();
                }
            }
            if (creditor == null || debtor == null) {
                break;
            }
            int pay = Math.min(work.get(creditor), -work.get(debtor));
            System.out.println(debtor + " pays " + creditor + " " + pay);
            work.merge(creditor, -pay, Integer::sum);
            work.merge(debtor, pay, Integer::sum);
            payments++;
        }
        System.out.println("payments " + payments);
    }
}

public class SettleDebts {
    public static void main(String[] args) {
        // Three expenses, then greedy settlement of the balances.
        Ledger ledger = new Ledger();
        ledger.addExpense("Asha", 1200, "Asha", "Bala", "Chitra", "Dev");
        ledger.addExpense("Bala", 800, "Asha", "Bala", "Chitra", "Dev");
        ledger.addExpense("Chitra", 400, "Asha", "Bala");
        ledger.printBalances();
        ledger.settle();
    }
}
```

**Expected output**

```output
Asha balance 500
Bala balance 100
Chitra balance -100
Dev balance -500
Dev pays Asha 500
Chitra pays Bala 100
payments 2
```

Verify by hand. Expense 1: share 300 each. Asha +1200 − 300 = +900; others −300. Expense 2: share 200 each. Bala −300 + 800 − 200 = +300; Asha +700; Chitra −500; Dev −500. Expense 3: share 200 for Asha and Bala. Chitra −500 + 400 = −100; Asha +500; Bala +100; Dev −500. Sum: 500 + 100 − 100 − 500 = 0, as promised. Greedy first picks biggest creditor Asha (+500) and biggest debtor Dev (−500), and settles the smaller amount, 500, zeroing both at once. Then Bala (+100) and Chitra (−100) settle in one payment. Two payments total, inside the n − 1 = 3 bound for four people, and nobody paid a person they never shared an expense with — Dev pays Asha even though the path of debts ran through several expenses. That rerouting is the whole point of simplification.

Try it yourself. Balances: Meera +300, Kabir −100, Sana −200. How many greedy payments, and who pays whom?

:::answer
Two payments. Biggest creditor Meera (+300), biggest debtor Sana (−200): Sana pays Meera 200, leaving Meera +100 and Kabir −100. Then Kabir pays Meera 100. Everyone is zero in 2 payments, which equals n − 1 for three people.
:::

## Common mistakes

- Using `double` for money, so shares sum to 99.999999 and the ledger never balances.
- Dropping the remainder paisa instead of giving it to one person.
- Forgetting the payer is also a participant, so the payer is owed the full bill.
- Accepting exact or percent splits without checking they sum to the total or to 100.
- Storing balances as the only record, with no expenses to audit or undo.
- Claiming greedy settlement always gives the minimum number of payments.

## Summary

- **Integer paise.** Exact arithmetic; remainder paisa goes to a named person.
- **Zero-sum balances.** Positive is owed, negative owes, and the total is always 0.
- **Split as strategy.** Equal, exact, percent today; a fourth type changes one class.
- **Greedy settlement.** Biggest creditor meets biggest debtor; at most n − 1 payments.
- **Honest limit.** The true minimum is NP-hard; greedy is the practical answer.

The next chapter is the LRU cache, where the graph disappears and a linked list plus a hash map must answer in constant time.

## Practice

1. Equal split of 10001 paise among 4 people. What are the four shares?

:::answer
2501, 2500, 2500, 2500. Base share is 10001 / 4 = 2500, remainder is 10001 % 4 = 1, so the first person carries one extra paisa. Sum check: 2501 + 2500 + 2500 + 2500 = 10001, the full total.
:::

2. Balances for five people: +400, +100, −200, −200, −100. What is the most payments greedy can produce, and what does it produce here?

:::answer
At most n − 1 = 4 payments. Here: biggest creditor +400 meets a −200 debtor, pay 200; again +200 meets the other −200, pay 200; then +100 meets −100, pay 100. Total 3 payments, inside the bound, because two payments zeroed two people at once.
:::

## Interview Q&A

:::qa
Why integer paise instead of double rupees?
---
Floating point cannot represent most decimal fractions exactly; 0.1 + 0.2 is not exactly 0.3. In a ledger those tiny errors break the rule that balances sum to zero. Integer paise are exact, and formatting into rupees happens only when displaying. Say it in one line: "Money is counted in the smallest unit, as integers."
:::

:::qa
Is greedy debt simplification optimal?
---
Not always. Greedy guarantees at most n − 1 payments because each payment zeroes at least one person. The true minimum can be smaller, and finding it is NP-hard in general because it contains subset-sum. For a friends group, greedy is fast and near-minimal; I would say exactly that instead of claiming optimality.
:::

:::qa
Where does the remainder paisa go in an equal split?
---
To one named person, by a written rule: here the first participant gets each leftover paisa. The shares then sum to the total exactly. The unfairness is at most a few paise and it is visible, which beats a ledger that silently sums to less than the bill.
:::

:::qa
Balances stored or derived?
---
Derived from expenses, which are the source of truth and the audit trail. Caching balances for speed is fine, but then the cache must be rebuildable from expenses. If the two ever disagree, expenses win.
:::

---
title: "Vending machine"
slug: vending-machine
section: lld
description: "Saaf state machine IDLE aur HAS_MONEY, stock aur sold-out handling, cancel refund, aur dispense se pehle exact change check."
tags: ["vending", "state-machine", "change", "inventory"]
code: java
template: concept
interview:
  prompt: "Design a vending machine taking coins, then a selection, with stock, exact change, and cancel. How do you guarantee it never eats money, sells a sold-out item, or leaves one customer balance for the next?"
  junior: "I will use boolean flags like hasMoney and dispensing, dispense the item when selected, then work out change from the coin box. If the item is sold out, the coins can stay for another selection."
  senior: "Use a state enum, IDLE and HAS_MONEY, with a transition table and the invariant that balance is zero exactly when IDLE. Select validates before mutating: item exists, stock is positive, balance covers price, and exact change is makeable from the coin box; only then dispense, decrement stock, return change, and reset. Too little money keeps the balance for a top-up, while sold out, impossible change, and cancel refund in full to IDLE. Greedy change suits standard denominations, but limited coins need a small search; state-pattern classes wait until many states carry real behaviour."
---

## Why it matters

Vending machine ek chhota box hai jise paisa kabhi nahi khana chahiye. Coin daalo, item chuno, item aur exact change pao — ya har coin wapas pao. Bug sab operation ke order mein hain: change check karne se pehle dispense karna, sold-out selection ke baad coin rakh lena, agle customer ko pichhle customer ke bache balance se kharidne dena. Interviewer isse dekhta hai ki aap state saaf model karte ho ya flag bikher ke ummeed karte ho.

Asli job mein: payment terminal, ticket machine, aur checkout flow yahi state machine hain bade number ke saath.

## Definition

Machine ko sakht script wala dukaan-daar samjho. Bina paisa daale woh sirf coin leta hai. Coin andar jaayein to woh aur coin, selection, ya cancel leta hai. Selection pe woh teen cheezein check karta hai — item stock mein hai, paisa kaafi hai, change mumkin hai — aur tabhi item aur change ek saath deta hai. Wahi script **state machine** hai: naam wali state, aur har state ke liye exactly kaun se event allowed hain aur woh kahan le jaate hain.

## How it works

### Pehle requirements

- Item ka code, price, aur stock count hai. Sold-out item chunna daala paisa refund karta hai.
- Daala paisa balance banke judta hai. Cancel poora balance lautata hai aur zero pe reset karta hai.
- Safal bikri change = balance − price lautati hai, stock ek kam karti hai, aur balance zero pe reset karti hai.
- Balance price se kam ho to machine farak maangti hai aur balance rakhti hai, taaki customer top up kar sake.
- Coin box se exact change na ban sake to bikri dispense se pehle mana hoti hai aur poora balance refund hota hai.
- Galat coin aur unknown item code state badle bina mana hote hain.

Scope se bahar: card payment, note acceptor, aur restock ki logistics. Cash andar, item aur change bahar.

### Classes aur state machine

```text
VendingMachine  state, balance, items (code -> Item), coinBox
Item            code, name, price, stock
VendingMachine  insert(amount), select(code), cancel()
```

| Current state | Event | Next state | Action |
| --- | --- | --- | --- |
| IDLE | coin daalo | HAS_MONEY | balance += amount |
| IDLE | item chuno | IDLE | Mana: pehle paisa daalo |
| IDLE | cancel | IDLE | Refund 0 |
| HAS_MONEY | coin daalo | HAS_MONEY | balance += amount |
| HAS_MONEY | select, stock theek, paisa theek, change theek | IDLE | Dispense, change lautao, balance = 0 |
| HAS_MONEY | select, paisa kam | HAS_MONEY | Farak maango, balance rakho |
| HAS_MONEY | select, sold out | IDLE | Poora balance refund |
| HAS_MONEY | select, change namumkin | IDLE | Poora balance refund, no dispense |
| HAS_MONEY | cancel | IDLE | Poora balance refund |

Is table mein do design baatein chhupi hain. Pehli, is simple machine mein alag DISPENSING state nahi hai kyunki code mein dispensing turant hai; motor wali asli machine woh jodegi, aur DISPENSING ke dauraan insert aur cancel mana honge. Yeh bolna dikhawa karne se behtar hai. Doosri, "paisa kam" ke alawa HAS_MONEY se bahar ka har raasta balance zero pe reset karta hai. Wahi ek invariant — balance exactly tab zero hai jab state IDLE hai — bache paise wale bug rokta hai.

### Design flow: select pehle check karta hai, phir karta hai

Selection koi badlaav se pehle saare check chalata hai: item hai, stock zero se upar hai, balance kam se kam price hai, aur change coin box se ban sakta hai. Jab sab pass hon tabhi woh dispense karta hai, stock ghataata hai, change deta hai, aur balance zero karta hai. Order change ke liye sabse zyada matter karta hai: jo machine pehle dispense karke phir dhoondhti hai ki woh 30 rupye change nahi bana sakti, usne woh paisa liya jo woh lauta nahi sakti. Change ki sambhavna pehle check karna us failure ko saaf refund mein badal deta hai. Greedy change banana — sabse bada coin pehle — is chapter ke example jaise standard coin set 1, 5, 10, 20 ke liye kaam karta hai, lekin har coin system ke liye sahi nahi hai; limited coin count ke saath chhoti search ya DP surakshit aam jawab hai, aur yeh bolna bina overbuild kiye gehrai dikhata hai.

### Trade-offs

| | Saaf state enum | Boolean flag | State pattern class | Greedy change |
| --- | --- | --- | --- | --- |
| Kya hai | Ek state field, har event pe switch | hasMoney, dispensing, soldOut flag | Har state ki ek class | Sabse bada coin pehle |
| Syntax | `enum State { IDLE, HAS_MONEY }` | `boolean hasMoney` | `State` interface, kai class | Denomination ulta order loop |
| Kab use karein | Kam state, interview jawab | Lagbhag kabhi nahi | Kai state, har state ka jatil behaviour | Standard coin denomination |
| Speed ya memory | Ek field, saaf table | Flag ek doosre se takra sakte hain | Zyada file, saaf transition | Tez; ajeeb coin set ke liye galat |
| Aam galti | Ek transition row bhoolna | Namumkin flag combination | Do state ke liye overkill | Maan lena greedy hamesha kaam karta hai |

Transition table ke saath state enum chuno. State-pattern class tab lo jab state chaar-paanch se badhein aur har ek asli behaviour rakhe, usse pehle nahi.

### Failure modes

| Failure | Kya toot-ta hai | Bachav |
| --- | --- | --- |
| Change check se pehle dispense | Item bahar, change namumkin, paisa khaya gaya | Dispense se pehle change ki sambhavna check karo; failure pe refund |
| Bikri ke baad balance reset nahi | Agla customer bache coin kharch karta hai | HAS_MONEY se har bahar jaana balance zero karta hai |
| Sold-out selection paisa rakhta hai | Customer kuch na milne ke liye deta hai | Sold out poora balance refund karke IDLE pe laut-ta hai |
| Stock negative jaata hai | Jo item hai hi nahi woh bechna | Dispensing wale step mein stock zero se upar check karo |
| IDLE mein cancel purani amount refund | Muft paisa | Refund balance field hai, jo IDLE mein 0 hai |
| Unknown item code crash | Machine sabke liye band | Code map mein dekho; na mile matlab mana, state bina badlaav |

### Extensibility, bina over-engineering ke

Card payment: doosra payment tareeka jo balance aur change poori tarah chhod deta hai; state table ko ek row milti hai, rewrite nahi. Zyada denomination: coin box denomination se count ka map hai, pehle se uske liye bana hua. Restock mode: ek ADMIN state jahan select mana hain. Abhi kya nahi banana: do-state machine ke liye har state ki class, ya fixed price ke liye pricing engine. Table hi design hai; code uske peeche row by row chalta hai.

## Example

Item: `A` cola price 20 stock 2, `B` chips price 15 stock 1. Sequence: insert 50, select A, select B, insert 10, select B, insert 5, select B, insert 20, select B, cancel. Output se pehle saari das line guess karo.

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

State pe chalo. Insert 50 IDLE → HAS_MONEY le jaata hai. Select A: stock theek, 50 ≥ 20, change 50 − 20 = 30, balance 0 ke saath IDLE pe wapas. IDLE mein select B koi item check se pehle mana hota hai. Insert 10, select B: 10 < 15, isliye `need 5 more` aur machine 10 rakhe HAS_MONEY mein rehti hai. Insert 5 balance 15 karta hai, select B change 0 ke saath dispense karta hai, chips stock ab 0 hai. Insert 20, select B: sold out, isliye poora 20 refund hota hai aur state IDLE pe laut-ti hai. IDLE mein cancel 0 refund karta hai, kyunki balance pehle se reset tha. Koi raasta paisa peeche nahi chhodta.

Ab exact change. Price 20. Coin box mein ek 10 ka coin aur ek 5 ka coin hai, aur kuch nahi. Customer 50 daal ke select karta hai: change 30 banta hai, lekin box zyada se zyada 15 bana sakta hai. Phir customer exactly 20 daal ke select karta hai. Dono line guess karo.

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

Pehli koshish pe change 50 − 20 = 30 banta hai. Greedy ek 10 aur ek 5 leta hai, 15 tak pahunchta hai, 15 bacha rehta hai aur coin khatm, isliye plan fail hota hai aur machine bina dispense kiye poora 50 refund karti hai — stock 1 rehta hai, jo doosri koshish safal hoke saabit karti hai. Exact payment ko change 0 chahiye, jo hamesha ban sakta hai, isliye item dispense hota hai. Check-before-dispense order ne paisa khane wale failure ko saaf mana mein badal diya.

Khud try karo. HAS_MONEY mein balance 30, item price 20, stock 1, coin box 10 bana sakta hai. Customer select karta hai, phir bina daale turant phir select karta hai. Do jawab kya hain?

:::answer
Pehla: dispensed, change 10, state balance 0 ke saath IDLE pe wapas. Doosra: insert money first, kyunki machine IDLE hai aur selection koi item ya stock check se pehle mana hota hai. Reset balance hi agle customer ko bacha paisa kharch karne se bachata hai.
:::

## Common mistakes

- State ki jagah boolean flag, namumkin combination allow karna jaise idle hote hue dispensing.
- Exact change ban sakta hai ya nahi check karne se pehle dispense karna.
- Bikri, sold-out refund, ya cancel ke baad balance zero karna bhoolna.
- Sold-out selection pe paisa rakhna, poora refund karne ki jagah.
- Stock check kiye bina ghataana, taaki stock negative jaaye.
- Maan lena greedy change har coin system aur har limited coin box ke liye kaam karta hai.

## Summary

- **Pehle kagaz pe state machine.** IDLE aur HAS_MONEY, har event ke liye ek row.
- **Balance zero matlab IDLE.** HAS_MONEY se har bahar jaana balance reset karta hai, paisa-kam top-up ke alawa.
- **Action se pehle check.** Stock, paisa, aur change ki sambhavna, sab dispense se pehle pass hote hain.
- **Refund poora aur turant.** Sold out, namumkin change, aur cancel sab poora balance lautate hain.
- **Caveat ke saath greedy change.** Standard coin ke liye theek; limited box ko search lag sakti hai.

Yeh case-study set band karta hai: allocation, holding, sweeping, splitting, caching, board rule, aur ab state machine — wahi kuch idea alag kapdon mein.

## Practice

1. Machine HAS_MONEY mein balance 25 ke saath hai. Item price 30, stock 2. Customer select karta hai, phir cancel karta hai. Do jawab kya hain, aur har ek ke baad state kya hai?

:::answer
Select `need 5 more` jawab deta hai aur top-up ke liye balance 25 rakhe HAS_MONEY mein rehta hai. Cancel phir poora 25 refund karke balance 0 ke saath IDLE pe laut-ta hai. Paisa-kam ekmatra selection result hai jo balance rakhta hai; cancel hamesha sab lautata hai.
:::

2. Coin box: ek 20 ka coin, chhota coin koi nahi. Price 15, customer 50 daalta hai. Change 35 banta hai. Kya hota hai, aur customer phir 15 daale to?

:::answer
Bikri 50 ke poore refund ke saath mana hoti hai: greedy 35 ki taraf zyada se zyada ek 20 ka coin de sakta hai, 15 ban-na-mumkin chhod ke, isliye change namumkin hai aur kuch dispense nahi hota. Exactly 15 daalna phir change 0 ke saath safal hota hai, kyunki exact payment ko coin box kabhi nahi chahiye.
:::

## Interview Q&A

:::qa
Flag ki jagah saaf state machine kyun?
---
Flag woh combination allow karte hain jo hone hi nahi chahiye, jaise bina paise dispensing, aur har method ko har flag dobara check karna padta hai. Ek state field plus transition table har state ke allowed event saaf aur row by row testable banata hai. Ek line mein bolo: "Ek state field, ek table, namumkin combination nahi."
:::

:::qa
Exact change kab check karte ho, aur kyun?
---
Dispense se pehle, selection check ke hisse ke roop mein. Change na ban sake to poora balance refund karo aur item rakho. Pehle dispense karke baad mein change fail karna matlab machine ne woh paisa khaya jo woh lauta nahi sakti, jo ek failure hai jise customer kabhi maaf nahi karta.
:::

:::qa
Kya greedy change banana hamesha sahi hai?
---
Unlimited coin wale standard denomination set ke liye greedy kaam karta hai. Limited coin box ke saath woh tab bhi fail ho sakta hai jab hal hai, aur ajeeb denomination ke liye woh seedha galat ho sakta hai. Surakshit aam tareeka box ke content pe chhoti search ya DP hai. Is design mein box chhota hai, isliye woh keemat chalegi; main greedy ko universal bolne ki jagah caveat bolunga.
:::

:::qa
Baad mein card payment kaise jodoge?
---
Table mein nayi row ke roop mein, rewrite ke roop mein nahi. Card payment balance aur change chhod deta hai: card ke saath select payment safal hone pe IDLE se dispensing jaata hai, ya failure pe IDLE rehta hai. Stock check wahi rehte hain. State machine feature ko sokh leta hai kyunki event aur state shuru se saaf the.
:::

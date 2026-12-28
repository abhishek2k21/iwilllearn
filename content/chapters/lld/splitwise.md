---
title: "Splitwise expense splitting"
slug: splitwise
section: lld
description: "Equal, exact, aur percent split paise mein remainder ke saath, balance hamesha zero sum, aur greedy debt simplification."
tags: ["splitwise", "expense", "balance", "graph"]
code: java
template: concept
interview:
  prompt: "Friends split expenses equally, by exact amounts, or by percent, then want few settlement payments and no paisa lost to rounding. Design the splits and balances, and say whether your settlement is truly minimal."
  junior: "I will store amounts as double rupees, divide by the number of people, and record who owes whom for each expense so everyone pays each other back. Matching biggest debtor to biggest creditor gives the minimum payments."
  senior: "Keep money in integer paise and make split type a strategy: equal, exact, and percent each return shares that must sum exactly to the total, with the remainder paisa assigned explicitly and percents checked to total 100 before saving. Balances derive from expenses and always sum to zero, with the payer included in one loop. Greedy settlement repeatedly matches the largest creditor and debtor, zeroing at least one person per payment for at most n minus 1 payments, but the true minimum is NP-hard, so I claim near-minimal, not optimal. A client expense id makes retries idempotent."
---

## Why it matters

Chaar dost trip share karte hain. Ek hotel ka deta hai, doosra khane ka, teesra cab ka. Aakhir mein kisi ko har kisi ko chhoti-chhoti payment ke jaal mein nahi dena chahiye; app ko woh sabse kam payment batani chahiye jo sabko settle kar dein. Do cheezein chupchaap galat ho sakti hain: rounding mein khoya ek rupya, taaki share bill ke barabar na judein, aur settlement plan jisme zaroorat se zyada payment hon. Interviewer pehle arithmetic check karta hai, phir graph ki soch.

Asli job mein: har ledger — wallet, refund, marketplace payout — ko wahi rule rakhna hota hai ki paisa andar barabar paisa bahar.

## Definition

Har insaan ke liye ek notebook page samjho. Asha chaar logon ke liye 1,200 deti hai to uske page pe +900 likha hai (use milna hai) aur har doosre page pe −300 hai (unhe dena hai). Yeh signed number **balance** hai: positive matlab group ko aapko dena hai, negative matlab aapko group ko dena hai. Saare balance hamesha exactly zero judte hain, kyunki har rupya jo kisi ko dena hai woh kisi ko milna bhi hai. Split share tay karta hai; simplification balance ko sabse kam payment mein badalta hai.

## How it works

### Pehle requirements

- Expense jodo: kisne diya, kitna diya, aur kaun share karta hai.
- Split type: equal, har insaan ke exact amount, aur har insaan ke percent. Share kul ke barabar judne chahiye, warna expense mana hota hai.
- Paisa paise mein integer gina jaata hai, floating point mein kabhi nahi, isliye 100 rupye 10000 paise hain aur rounding mein kuch nahi khota.
- Har insaan ka balance dikhao, aur kam payment wala settlement plan dikhao.
- Dene wala bhi expense share karta hai jab tak alag na kaha jaaye; koi khud ko nahi deta.

Scope se bahar: currency conversion, recurring bill, aur payment reminder. Ek group, ek currency.

### Requirements se classes

```text
Group    1 ---- * Expense,  1 ---- * User
Expense  payer, amountPaise, shares (user -> paise)
Split    strategy: equal / exact / percent -> shares
Balance  user -> signed paise (derived from expenses)
Settler  balances -> list of payments (from, to, paise)
```

`Split` woh ek jagah hai jahan strategy pattern apni keemat vasoolta hai: aaj teen split type, kal shayad weight ke hisaab se share, aur chautha aane pe expense code nahi badalna chahiye. Balance expense se niklte hain, doosri copy banke store nahi hote jo behak sake; speed ke liye cache karo to bhi expense hi source of truth rehte hain. Expense final share paise mein record karta hai, isliye purane expense dobara padhne pe naye rule se rounding dobara nahi chalti.

### Design flow: expense se balance se payment

Expense jodna: chune hue split se share gino, check karo woh kul ke barabar judte hain, phir balance update karo — dene wala `amount − apna share` paata hai, har doosra insaan apna share khota hai. Barabar baat doosre tareeke se: dene wale ka balance += amount, aur dene wale samet har participant ka balance −= share. Dono ek hi result dete hain; doosra roop galat karna mushkil hai kyunki ek loop sabko sambhalta hai.

Settlement bhesh mein graph problem hai. Har insaan ek node hai, har karz ek edge hai, aur humein kam edge chahiye jo har node ko zero kar dein. Greedy tareeka: baar-baar sabse bada creditor (sabse positive) aur sabse bada debtor (sabse negative) lo, dono amount mein se chhoti settle karo, aur dohrao. Har payment kam se kam ek insaan ko zero karti hai, isliye `n` logon ke saath zyada se zyada `n − 1` payment hoti hain. Interview mein imaandaar raho: greedy zyada se zyada `n − 1` deta hai, lekin sach mein minimum payment dhoondhna aam taur pe NP-hard hai (usme subset-sum chhupa hai), isliye asli app greedy ya aisi hi heuristic use karte hain. Greedy ko hamesha optimal bolna hi trap hai.

### Split type aur remainder

10000 paise ka equal split 3 logon mein: base share 3333, remainder 1 paisa. Extra paisa pehle insaan ko do: 3334, 3333, 3333, kul 10000. Remainder kisi ko uthana hoga; use chhupana ledger ko 9999 jodta hai aur zero-sum rule todta hai. Percent split ko ginne se pehle check karna chahiye ki percent 100 judte hain, aur percent share ko bhi wahi remainder ki dekhbhaal chahiye: har share gino, phir bache paise ek insaan ko do taaki kul mile. Exact split check karna sabse aasan hai: diye amount kul ke exactly barabar judne chahiye, warna expense mana karo aur kuch mat badlo.

### Trade-offs

| | Integer paise | Double rupye | Greedy settlement | Exact minimum payment |
| --- | --- | --- | --- | --- |
| Kya hai | Paisa poore paise mein | Paisa decimal fraction mein | Sabse bada creditor sabse bade debtor se milta hai | Saari grouping khojo |
| Syntax | `long amountPaise` | `double amount` | Max/min balance loop | Subset-sum search |
| Kab use karein | Hamesha, ledger ke liye | Sirf display | Asli app, koi bhi group size | Chhote group, offline |
| Speed ya memory | Exact, tez | 0.1 + 0.2 exactly 0.3 nahi hai | Zyada se zyada n − 1 payment | Group size mein exponential |
| Aam galti | Remainder paisa bhoolna | Share 99.999999 judte hain | Use hamesha optimal bolna | 20 doston pe timeout |

Integer paise aur greedy settlement chuno, aur NP-hard wali baat interviewer ke poochhne se pehle bolo.

### Failure modes

| Failure | Kya toot-ta hai | Bachav |
| --- | --- | --- |
| Share kul ke barabar nahi judte | Balance ab zero nahi judte | Save karne se pehle validate karo; mana karo aur kuch mat badlo |
| Floating-point paisa | Paise aate aur gayab hote hain | Har jagah integer paise; sirf display ke liye format karo |
| Dene wala galti se apne expense se bahar | Dene wale ko poora amount milna hai | Dene wala default se participant hai; sabke liye ek loop |
| Percent split 90 judta hai | Bill ka 10 percent bina baante | Pehle check karo percent 100 judte hain |
| Wahi expense do baar juda | Sabko do guna dena hai | Client ka banaya expense id; wahi id do baar jodna ignore hota hai |
| Greedy ko optimal bola | Sawal ke neeche galat jawab | Bolo zyada se zyada n − 1 payment; asli minimum NP-hard hai |

### Extensibility, bina over-engineering ke

Naya split type: ek nayi `Split` strategy, expense code bina chhue. Kai currency: expense pe currency rakho aur currency ke hisaab se settle karo; chupchaap convert mat karo. Group ke andar group: group ke hisaab se balance, group ke hisaab se settle. Abhi kya nahi banana: graph database. Balance ka map aur ek loop problem settle kar dete hain; har jode ke beech edge wahi hai jise simplification hatata hai.

## Example

10000 paise ke teen split. 3 logon mein equal. Percent 50, 30, 20. Exact 4000 aur 6000, phir exact 4000 aur 5000. Chaaron line guess karo, khaaskar remainder paisa kahan jaata hai.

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

Kul check karo: 3334 + 3333 + 3333 = 10000, isliye remainder paisa gayab hone ki jagah pehle insaan ke paas hai. Percent share 5000 + 3000 + 2000 = 10000; aakhiri share kul minus pehle diye hue ke roop mein gina jaata hai, jo rounding ka bacha hua hissa sokh leta hai. Exact 4000 + 6000 = 10000 pass hota hai, jabki 4000 + 5000 = 9000 mana hota hai aur koi expense record nahi hota. Har raasta ya kul ke barabar judta hai ya mana karta hai.

Ab balance aur settlement. Asha chaaron ke liye 1200 deti hai. Bala chaaron ke liye 800 deta hai. Chitra Asha aur Bala ke liye 400 deti hai. Amount yahan padhne ke liye rupye mein hain; code dono haal mein integer rakhta hai. Chaar balance aur settlement payment guess karo.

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

Haath se verify karo. Expense 1: har ek ka share 300. Asha +1200 − 300 = +900; baaki −300. Expense 2: har ek ka share 200. Bala −300 + 800 − 200 = +300; Asha +700; Chitra −500; Dev −500. Expense 3: Asha aur Bala ka share 200. Chitra −500 + 400 = −100; Asha +500; Bala +100; Dev −500. Kul: 500 + 100 − 100 − 500 = 0, vaade ke mutaabiq. Greedy pehle sabse badi creditor Asha (+500) aur sabse bada debtor Dev (−500) chunta hai, aur chhoti amount 500 settle karta hai, dono ko ek saath zero karke. Phir Bala (+100) aur Chitra (−100) ek payment mein settle hote hain. Kul do payment, chaar logon ke n − 1 = 3 bound ke andar, aur kisi ne use nahi diya jiske saath usne kabhi expense share nahi kiya — Dev Asha ko deta hai chahe karz ka raasta kai expense se guzra ho. Yahi rerouting simplification ka poora matlab hai.

Khud try karo. Balance: Meera +300, Kabir −100, Sana −200. Greedy payment kitni, aur kaun kisko deta hai?

:::answer
Do payment. Sabse badi creditor Meera (+300), sabse badi debtor Sana (−200): Sana Meera ko 200 deti hai, Meera +100 aur Kabir −100 bachta hai. Phir Kabir Meera ko 100 deta hai. Sab 2 payment mein zero hain, jo teen logon ke liye n − 1 ke barabar hai.
:::

## Common mistakes

- Paise ke liye `double` use karna, taaki share 99.999999 judein aur ledger kabhi balance na ho.
- Remainder paisa kisi insaan ko dene ki jagah gira dena.
- Bhoolna ki dene wala bhi participant hai, taaki dene wale ko poora bill milna ho.
- Exact ya percent split bina check kiye lena ki woh kul ya 100 judte hain.
- Balance ko ekmatra record rakhna, audit ya undo ke liye koi expense nahi.
- Bolna ki greedy settlement hamesha minimum payment deta hai.

## Summary

- **Integer paise.** Exact arithmetic; remainder paisa naam wale insaan ko jaata hai.
- **Zero-sum balance.** Positive ko milna hai, negative ko dena hai, aur kul hamesha 0 hai.
- **Split strategy ke roop mein.** Aaj equal, exact, percent; chautha type ek class badalta hai.
- **Greedy settlement.** Sabse bada creditor sabse bade debtor se milta hai; zyada se zyada n − 1 payment.
- **Imaandaar limit.** Asli minimum NP-hard hai; greedy practical jawab hai.

Agla chapter LRU cache hai, jahan graph gayab ho jaata hai aur linked list plus hash map ko constant time mein jawab dena hota hai.

## Practice

1. 10001 paise ka equal split 4 logon mein. Chaar share kya hain?

:::answer
2501, 2500, 2500, 2500. Base share 10001 / 4 = 2500 hai, remainder 10001 % 4 = 1 hai, isliye pehla insaan ek extra paisa uthata hai. Kul check: 2501 + 2500 + 2500 + 2500 = 10001, poora kul.
:::

2. Paanch logon ke balance: +400, +100, −200, −200, −100. Greedy zyada se zyada kitni payment bana sakta hai, aur yahan kitni banata hai?

:::answer
Zyada se zyada n − 1 = 4 payment. Yahan: sabse bada creditor +400 ek −200 debtor se milta hai, 200 do; phir +200 doosre −200 se milta hai, 200 do; phir +100 −100 se milta hai, 100 do. Kul 3 payment, bound ke andar, kyunki do payment ne do logon ko ek saath zero kiya.
:::

## Interview Q&A

:::qa
Double rupye ki jagah integer paise kyun?
---
Floating point zyadatar decimal fraction ko exactly nahi rakh sakta; 0.1 + 0.2 exactly 0.3 nahi hai. Ledger mein woh chhoti galtiyan woh rule todti hain ki balance zero judte hain. Integer paise exact hain, aur rupye mein format sirf dikhate waqt hota hai. Ek line mein bolo: "Paisa sabse chhoti unit mein, integer mein gina jaata hai."
:::

:::qa
Kya greedy debt simplification optimal hai?
---
Hamesha nahi. Greedy zyada se zyada n − 1 payment ki guarantee deta hai kyunki har payment kam se kam ek insaan ko zero karti hai. Asli minimum usse chhota ho sakta hai, aur use dhoondhna aam taur pe NP-hard hai kyunki usme subset-sum hai. Doston ke group ke liye greedy tez hai aur minimum ke paas hai; main optimality ka daava karne ki jagah exactly yahi bolunga.
:::

:::qa
Equal split mein remainder paisa kahan jaata hai?
---
Ek naam wale insaan ko, likhe hue rule se: yahan pehla participant har bacha paisa paata hai. Share phir kul ke exactly barabar judte hain. Na-insaafi zyada se zyada kuch paise ki hai aur dikhti hai, jo us ledger se behtar hai jo chupchaap bill se kam judta hai.
:::

:::qa
Balance store karein ya nikalein?
---
Expense se nikalo, jo source of truth aur audit trail hain. Speed ke liye balance cache karna theek hai, lekin tab cache expense se dobara banna chahiye. Dono kabhi alag baat bole to expense jeet-te hain.
:::

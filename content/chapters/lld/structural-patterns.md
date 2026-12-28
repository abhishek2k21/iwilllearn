---
title: "Adapter aur decorator"
slug: structural-patterns
section: lld
description: "250 paise rupees 2 bante hain, aur 99 paise rupees 0. Wrap shirt 800 mein 40 jodta hai."
tags: ["adapter", "decorator", "structural"]
code: java
template: concept
interview:
  prompt: "A legacy till accepts rupees while new callers send paise, and a shirt price needs optional wrap and express extras in any combination. Which wrapper fits each problem, and where can money silently disappear?"
  junior: "I will edit the till to accept paise and divide by 100 at call sites that still send rupees, and make ShirtWithWrap and ShirtWithExpress subclasses. Ninety-nine paise will round up to one rupee."
  senior: "The till needs an adapter: it implements the paise interface, wraps the legacy till, and converts in one place, keeping old rupee callers correct. Conversion must not silently drop money, since 99 paise integer-divides to zero rupees, so keep paise as the stored unit or apply a written rounding rule and record the difference. Extras need a decorator: each wrapper implements the same PricedItem interface, delegates inward, and adds its fee and label, so wrap and express stack without subclass combinations. Keep layers few and labelled, since order matters with a percentage layer."
---

## Why it matters

Purana till paise nahi, seedha rupees maangta hai, jabki naya caller paise bhejta hai. Till ko dubara likhoge to woh purane callers toot jaayenge jo pehle se rupees bhejte hain. Wrap ek alag sawaal hai: shirt class ko chhue bina uski price badhani hai. Interviewer aksar poochta hai ki wrap ko shirt ka subclass kyun nahi banaya gaya. Asli job mein purani API ke aage ek chhoti wrapper class khadi kar di jaati hai, aur purani file bilkul band rehti hai.

## Definition

Structural pattern ek nayi class ko purane object ke aage rakhta hai, taaki purani class edit na karni pade—English mein inhe structural patterns kehte hain. Adapter do alag method shapes ya units ke beech convert karta hai, jabki decorator wahi interface rakhte hue upar se extra kaam jod deta hai.

Chhota example: `250` paise `rupees 2` bante hain, `99` paise `rupees 0` bante hain kyunki integer division remainder hata deta hai, aur `800` ki shirt par wrap lagne ke baad `shirt+wrap 840` print hota hai.

## How it works

### Adapter units badalta hai, till nahi

`LegacyTill.collectRupees` jo rupees milte hain wahi return karta hai, aur use paise ki koi jaankari nahi hai. `PaisePay` naya interface hai jiska `pay(int paise)` method paise lekar string return karta hai. `TillAdapter` till ko ek field mein rakhta hai: `pay` pehle `paise / 100` nikalta hai, phir `till.collectRupees` call karta hai, aur aage `"rupees "` jod deta hai.

Integer division mein `250 / 100` `2` deta hai aur remainder `50` gir jaata hai, jabki `99 / 100` `0` deta hai kyunki `99`, `100` se chhota hai. Java positive integers par decimal part ko seedha truncate kar deta hai, isliye `99` paise round up hokar ek rupee nahi banta (round up karne ke liye divide se pehle `50` jodna padta, jo yeh code nahi karta)—isliye `99` ka output `rupees 0` aata hai, `rupees 1` nahi.

Adapter isliye zaroori hai kyunki dono classes ka contract alag hai: purana method `collectRupees(int rupees)` hai aur naya `pay(int paise)`. Caller naye interface se baat karta hai (`PaisePay pay = new TillAdapter(new LegacyTill())`), jisse till ki file mein paise ka zikr nahi aata aur har jagah `/ 100` nahi likhna padta. Agar aap till ko hi edit kar dein, to purana code jo `collectRupees(2)` bhejta hai uske `2` ko galti se `2` paise maan liya jaayega—adapter dono contracts ko alag aur safe rakhta hai.

### Decorator subclass nahi, wrapper hai

`PricedItem` `price()` aur `label()` maangta hai, jismein `PlainShirt` `800` aur `"shirt"` return karta hai. `WrapFee` bhi `PricedItem` implement karta hai aur andar ek `PricedItem` rakhta hai: `price()` `inner.price() + 40` aur `label()` `inner.label() + "+wrap"` return karta hai. Shirt class mein `40` kahin nahi hai aur wrap class mein `800` kahin nahi—`800` shirt se aata hai aur `40` wrap se.

`main` pehle plain shirt print karta hai (`shirt 800`), aur phir `new WrapFee(plain)` print karta hai (`shirt+wrap 840`). Wrap ne `800` ko replace nahi kiya balki usmein `40` joda, aur `plain` variable ab bhi `800` hi dikhata hai kyunki wrap ek alag outer object hai jiske andar wahi shirt rakhi hai.

Subclass banana yahan isliye galat hai kyunki doosra extra (jaise express delivery) aate hi shirt ki ek aur child class banani padegi, aur dono extras saath chahiye hon to teesri class. Kyunki `WrapFee` wahi `PricedItem` interface implement karta hai, isliye ek aur decorator `new WrapFee(plain)` ko phir se wrap kar sakta hai. Yeh file sirf ek baar wrap karti hai, par pattern bilkul same rehta hai: bahar wala object andar wale se poochkar apna hissa jod deta hai, aur shirt ko pata bhi nahi chalta ki use wrap kiya gaya hai.

### Dono aage baithte hain, par kaam alag hai

Adapter caller ko dikhne wala interface badalta hai, kyunki `PaisePay` aur `LegacyTill` ka method signature alag hai. Decorator caller ka interface nahi badalta: plain shirt aur wrap dono `PricedItem` hain aur dono par `price()` aur `label()` hi call hota hai. Isi farq se decide hota hai ki kaun sa pattern use karna hai—jab unit ya method ka naam badalna ho to adapter chuno, aur jab wahi methods rakhte hue extra fee ya label jodna ho to decorator chuno.

Adapter ke andar conversion `100` par aur decorator ke andar extra fee `40` par likhi hai—callers bas `250`, `99`, ya shirt pass karte hain, isliye rule badalne par sirf ek hi class edit hoti hai.

| | Adapter | Decorator |
| --- | --- | --- |
| Kya hai | Doosre method shape mein convert karta hai | Same interface pe extra jodta hai |
| Syntax | `pay(int paise)` se `collectRupees` | `inner.price() + 40` |
| Kab use karo | Purani class ki unit alag ho | Caller pehle se wahi methods maangta ho |
| Speed ya memory | Ek divide, ek call | Ek extra object, ek jod |
| Common pitfall | `99` ko `1` rupee round samajhna | Shirt ka subclass bana kar wrap jodna |

Unit badalti ho to adapter chuno. Method same rahe aur sirf fee jude to decorator chuno. Shirt ko wrap ke liye extend mat karo.

### Yeh do patterns kahan fail hote hain

Units badalne wala adapter chup-chaap paise kho sakta hai. Upar `pay(99)` `rupees 0` deta hai, isliye 99 paise gayab ho jaate hain jab tak koi doosra code remainder na likhe. Asli payment mein yeh bug hai, rounding ka faisla nahi. Fix yeh hai ki rule jaan-boojh kar chuno: paise ko hi stored unit rakho shuru se aakhir tak, ya likhe hue rule se round karo aur farq likh lo. Adapter ko call ka anuvaad karna chahiye, amount chup-chaap nahi badalna chahiye.

Decorator ka stack bhi dhokha de sakta hai. Jab ek layer percentage ho to order matter karta hai: pehle wrap phir das percent jodne par `(800 + 40) * 110 / 100` banta hai, jo `924` hai. Pehle das percent phir wrap par `800 * 110 / 100 + 40` banta hai, jo `920` hai. Wahi do layers, alag totals, isliye wrap ka order price rule ka hissa hai aur ek jagah rehna chahiye, callers mein bikhra nahi. Gehra stack debug karna bhi mushkil hota hai, kyunki price paanch objects banate hain aur koi ek line total nahi dikhati. Stack ko halka rakho aur har layer ka naam label mein likho, jaise `shirt+wrap` karta hai.

Kab na use karein: agar call ke dono side aapke apne hain, to purani method ko paise lene layak badalna aam taur par hamesha ke adapter se saaf hota hai. Aur agar sirf ek hi extra fee kabhi hogi aur woh doosron ke saath kabhi judti nahi, to saada field ya doosri method wrapper class se saaf ho sakti hai. Pattern tab keemat deta hai jab combinations ya doosri team ke interfaces sach hon, soche hue na hon.

## Example

`250` paise aur `99` paise adapter se kya banenge? Dono lines output se pehle guess karo.

```java RupeeAdapter.java run
class LegacyTill {
    int collectRupees(int rupees) {
        return rupees;
    }
}

interface PaisePay {
    String pay(int paise);
}

class TillAdapter implements PaisePay {
    private final LegacyTill till;

    TillAdapter(LegacyTill till) {
        this.till = till;
    }

    public String pay(int paise) {
        int rupees = paise / 100;
        return "rupees " + till.collectRupees(rupees);
    }
}

public class RupeeAdapter {
    public static void main(String[] args) {
        // Adapter turns paise into rupees. 99 paise becomes 0 rupees.
        PaisePay pay = new TillAdapter(new LegacyTill());
        System.out.println(pay.pay(250));
        System.out.println(pay.pay(99));
    }
}
```

**Expected output**

```output
rupees 2
rupees 0
```

`250 / 100` `2` hai. Till wahi `2` lautata hai. Line `rupees 2` hai. `99 / 100` `0` hai. Line `rupees 0` hai. Remainder print nahi hota. Till ne divide nahi kiya. Adapter ne kiya.

Shirt akeli kya bolegi, aur wrap ke baad price kya hogi? Output se pehle dono lines guess karo.

```java GiftWrap.java run
interface PricedItem {
    int price();

    String label();
}

class PlainShirt implements PricedItem {
    public int price() {
        return 800;
    }

    public String label() {
        return "shirt";
    }
}

class WrapFee implements PricedItem {
    private final PricedItem inner;

    WrapFee(PricedItem inner) {
        this.inner = inner;
    }

    public int price() {
        return inner.price() + 40;
    }

    public String label() {
        return inner.label() + "+wrap";
    }
}

public class GiftWrap {
    public static void main(String[] args) {
        // Decorator adds 40 and keeps the shirt label. The shirt class stays as it was.
        PricedItem plain = new PlainShirt();
        PricedItem gift = new WrapFee(plain);
        System.out.println(plain.label() + " " + plain.price());
        System.out.println(gift.label() + " " + gift.price());
    }
}
```

**Expected output**

```output
shirt 800
shirt+wrap 840
```

Plain object `shirt` aur `800` deta hai. Wrap usi object se `800` maangta hai, `40` jodta hai, aur label ke end mein `+wrap` lagata hai. `840` replace nahi, jod hai. Plain line wrap ke baad bhi `shirt 800` rehti, kyunki pehla print plain reference pe hai.

Khud try karo. `pay(100)` is adapter pe kya print karega?

:::answer
`rupees 1`. `100 / 100` `1` hai. Remainder `0` hai. `99` isliye `0` tha kyunki woh `100` se ek kam hai. `100` poora ek rupee hai. Till sirf woh `1` lautata hai jo adapter ne diya.
:::

## Common mistakes

- `LegacyTill` ko paise sikhana, taaki purana caller jo rupees bhejta hai galat unit pe chala jaaye.
- Wrap ke liye `PlainShirt` ka subclass banana. Doosra extra phir ek aur subclass maangega.
- `99` paise ko `1` rupee maan lena. Integer division `0` deti hai.
- Andar ki `800` ko hata kar sirf `40` rakhna. Wrap jodta hai, replace nahi karta.
- Adapter aur decorator ko ek naam de dena. Ek interface badalta hai, doosra wahi interface rakhta hai.

## Summary

- **Adapter.** Paise ko `100` se divide karke till ko rupees deta hai. `250` se `rupees 2` banta hai.
- **Remainder.** `99 / 100` `0` hai. Yeh file round up nahi karti.
- **Decorator.** `WrapFee` shirt se price maangta hai aur `40` jodta hai.
- **Do lines.** `shirt 800` andar hai. `shirt+wrap 840` bahar hai. Shirt class edit nahi hoti.
- **Same type.** Wrap `PricedItem` hai, shirt ka subclass nahi. Caller `price` aur `label` pe hi rehta hai.

Agla chapter Strategy aur observer hai, jahan fare plan swap hota hai aur ek drop kai listeners ko batata hai.

## Practice

1. `pay(275)` kya return karega, kitna gir jaayega, aur `pay(100)` kya return karega?

:::answer
`rupees 2`. Integer division `275 / 100` ko `2` deta hai aur remainder `75` paise gira deta hai. `pay(100)` `rupees 1` deta hai aur kuch nahi girta, kyunki 100 paise bilkul ek rupee hota hai.
:::

2. `WrapFee` ko `PlainShirt` ka subclass bana doge to doosra wrap, express fee, code mein kahan phaslega?

:::answer
Shirt ki family mein ek aur class chahiye, phir gift aur express dono ke liye teesri class. `WrapFee` ab `PricedItem` hai aur andar koi bhi `PricedItem` rakh sakta hai. Doosra extra usi wrap ko phir se wrap kar sakta hai. Shirt ki file band rehti hai. `price` andar se number lekar `40` jodti hai.
:::

## Interview Q&A

:::qa
Adapter till ko edit karne se behtar kyun hai?
---
`LegacyTill.collectRupees` rupees leta hai aur wahi number lautata hai. Naya caller paise bhejta hai. Till ko paise sikhaoge to purana caller jo `2` rupees bhejta hai galat unit pe chala jaayega. `TillAdapter` `paise / 100` karta hai aur till ko rupees deta hai. `250` `rupees 2` hai. `99` `rupees 0` hai. Conversion ek class mein hai.
:::

:::qa
99 paise 1 rupee kyun nahi hai?
---
Java integer division remainder gira deti hai. `99 / 100` `0` hai, kyunki `99` ek poora `100` nahi banata. Round up ke liye divide se pehle `50` jodna padta. Yeh `pay` method woh jod nahi karta. Print `rupees 0` hai. `100` paise `rupees 1` hote, kyunki remainder `0` hai aur quotient `1` hai.
:::

:::qa
Decorator shirt ke subclass se kaise alag hai?
---
`WrapFee` `PlainShirt` ko extend nahi karta. Woh `PricedItem` implement karta hai aur andar ek `PricedItem` rakhta hai. `price` `inner.price() + 40` hai. Label `shirt+wrap` hai. Subclass har naye extra ke liye nayi child class maangta hai. Wrapper same interface pe stack ho sakta hai. Shirt ki file mein `40` nahi hai.
:::

:::qa
Adapter aur decorator ka farak interface pe kya hai?
---
Adapter caller ko naya method deta hai. `PaisePay.pay` aur `LegacyTill.collectRupees` same signature nahi hain. Decorator caller ka method nahi badalta. Plain shirt aur wrap dono `price` aur `label` dete hain. Unit badalni ho to adapter. Same calls pe fee jodni ho to decorator. Dono purani class ko edit nahi karte.
:::

**Interview mein bolo:** Adapter interface badalta hai aur amount chup-chaap nahi badalna chahiye, jabki decorator interface wahi rakhkar behaviour chune hue order mein jodta hai.

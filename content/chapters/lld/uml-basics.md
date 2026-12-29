---
title: "Class box aur multiplicity"
slug: uml-basics
section: lld
description: "Cart box class, field, aur method ka naam likhta hai. Asha ke link mein do ticket ids hain, 12 aur 13."
tags: ["uml", "association", "multiplicity"]
code: java
template: concept
interview:
  prompt: "Draw the class diagram for a shopper with tickets and a cart, then defend it: what goes in each box, what multiplicity sits on the shopper-ticket line, and who owns a ticket if it is shared?"
  junior: "I will draw boxes with class names and connect them with lines, keep an int orderCount on the shopper, and mark the ticket line one-to-one because the example shopper has tickets. Diamonds and arrows are mostly decoration."
  senior: "Each box lists the class name, the fields it remembers, and the methods that change them. The shopper holds a List of tickets as the single source of truth, deriving count and ids from it instead of a counter that can drift, and the line reads 1 to 0..* because the list starts empty and grows with each add; 1..* would require rejecting an empty list. Ownership must match code: composition only if tickets die with the shopper, aggregation if a shared ticket survives, and inheritance arrows point child to parent. Update the diagram with the code, or delete it before it lies."
---

## Why it matters

Ghar ke nakse mein har kamra ek box banta hai aur har darwaza do kamron ko jodne wali line. Darwaze ke paas likha number batata hai ki woh kitne kamron ko jodta hai, taaki baad mein koi wahan doosra darwaza na bana de jahan nakse mein sirf ek tha.

Class diagram woh boxes aur lines hain jinhe aap whiteboard par point karke samjha sakte ho. Box ke upar class ka naam hota hai, beech mein fields, aur neeche methods—aur do boxes ke beech ki line sirf decoration nahi hoti. Woh line batati hai ki ek object doosre ko jaanta hai, aur line ke kinare likha number batata hai ki kitne objects jude hain. Interviewer multiplicity isliye poochta hai kyunki galat number likhne par doosra `add` call diagram ko jhoota sabit kar deta hai. Asli job ke design review mein log sirf box ka naam nahi, balki fields aur link ki multiplicity bhi dhyan se dekhte hain.

## Definition

Class box mein teen hisse hote hain: class ka naam, uske fields, aur uske methods—aur is drawing ko English mein class diagram kehte hain. Association woh field hai jo kisi doosre object ki taraf point karti hai, aur line ke kinare likha number (multiplicity) batata hai ki us link mein kitne objects aa sakte hain.

Chhota example: pehla program `Cart` box print karta hai jismein `itemCount` field aur `addItem` method hai, aur doosra program `Asha` ko tickets `12` aur `13` se jodkar `Asha orders 2 ids 12,13` print karta hai.

## How it works

### Box upar se neeche padho

`ClassCard` mein `box` naam ka method hai jo teen lines print karta hai: `class` ke saath naam, `field` ke saath field ka naam, aur `method` ke saath method ka naam. `Cart`, `itemCount`, aur `addItem` milkar ek class box ka text form banate hain. Upar noun hota hai (class), beech mein woh data jo object yaad rakhta hai, aur neeche woh verb jo us data ko badal sakta hai.

Sirf naam wala box koi poora design nahi hai, kyunki akele `Cart` bolne se yeh nahi pata chalta ki object kya store karta hai ya kaun sa call use badalta hai. `itemCount` batata hai ki count ek number hai, aur `addItem` batata hai ki kaun sa method use badhata hai—agar method gayab ho to yeh nahi pata chalega ki state kaun badalta hai, aur field gayab ho to method ke paas update karne ko kuch nahi hoga. Interview mein box ko hamesha isi order mein padho: naam, field, method; agar teen mein se ek bhi missing ho to box abhi adhoora hai.

### Association number nahi, doosra object hai

`OrderLink` mein `Shopper` ke paas `name` aur `List<ShopTicket>` hai, aur har `ShopTicket` ke paas apna `id` hai. Yahan list hi association hai—koi `int count` nahi—jismein `add` naya ticket jodta hai aur `summary` naam, size, aur har id ko milakar string banata hai. Asha ke liye `12` aur `13` add karne par size `2` ho jaata hai aur ids `12,13` aate hain (beech mein comma, pehle id se pehle koi comma nahi), jisse `Asha orders 2 ids 12,13` print hota hai.

Agar aap sirf `int orderCount` rakhte, to ids print hi nahi ho paate—aur isse bhi badi dikkat yeh hoti ki ek hi jaankari do jagah rakhne se count aur asli list aapas mein mismatch ho sakte the (jaise count `2` dikhe par list mein alag tickets hon). Objects ki list ko hi single source of truth rakhne se size aur saare ids seedha tickets se mil jaate hain, aur koi alag counter rakhne ki zaroorat nahi padti.

`StringBuilder` yahan sirf output line jodne ke liye use hua hai, woh diagram ka hissa nahi hai. Loop sirf `i > 0` hone par comma lagata hai taaki pehle id se pehle comma na aaye, aur `ArrayList` wahi order maintain rakhti hai jis order mein `add` call hua.

### Kinare ka number code se match karo

Customer wale kinare par `1` ka matlab hai ki yeh list ek hi `Shopper` ki hai, jo us object ke single `name` string se match karta hai. Doosri taraf orders ka kinara hai: list khaali (`0`) shuru hoti hai aur har `add` ke saath badhti hai (do adds ke baad `2`). Jo multiplicity zero ya usse zyada objects ko allow kare, use `0..*` ya `*` likhte hain, jabki `1..*` ka matlab kam se kam ek hota hai. Kyunki yeh program khaali list ko reject nahi karta, isliye lower bound `0` hai aur sample ka size `2` aaram se `0..*` ke andar aata hai.

Orders ke kinare par `1` likhna code ke khilaaf hoga, kyunki doosra `add` call "exactly one" wale rule ko tod deta hai. Isi tarah `1..*` do items ko to allow karta hai, par zero ko mana karta hai. Sample mein do ids dikhne ka matlab yeh nahi ki diagram mein "exactly 2" likh do—do bas is ek run ka result hai, jabki multiplicity woh rule batati hai jo `add` follow karta hai: zero se shuru होकर jitne chaho utne add.

Agar rule yeh hota ki kam se kam ek ticket ke bina shopper valid nahi hoga, tab diagram `1..*` dikhata aur code mein khaali list par check lagana padta. Is program mein aisa koi check nahi hai. Diagram ko code se zyada sakht mat banao, aur code ko diagram se zyada dhila mat chhodo—dono ko ek hi rule par rakho.

| | Number field | Association |
| --- | --- | --- |
| Kya hai | Count ek `int` mein pada hai | List doosre objects ko pakadti hai |
| Syntax | `int itemCount` | `List<ShopTicket> tickets` |
| Kab use karo | Sirf itna pata ho ki kitne hain | Har id print karni ho |
| Speed ya memory | Ek integer | Har ticket ek object |
| Common pitfall | Count aur asli tickets alag ho jaayein | Kinare pe `1` likhna jab list badhti ho |

Ids chahiye hon to association chuno, kyunki `int` id `12` aur `13` nahi rakh sakta. Number field tab chuno jab sawal sirf count ka ho aur id ki zaroorat na ho.

### Arrow batata hai ki malik kaun hai

Do boxes ke beech ki line ek hi cheez nahi hoti. Saadi line association hai: ek object doosre ka reference rakhta hai. Whole wale kinare par khaali diamond aggregation hai: part whole ke bina bhi jee sakta hai, jaise ticket jo shopper list mitne par bhi rehta hai. Bhara hua diamond composition hai: part whole ke saath marta hai, jaise order lines jo apne order ke bina kuch nahi hotin. Khaale triangle wala arrow child se parent ki taraf jaata hai inheritance ke liye, isliye `Bike ----|> Ride` padha jaata hai "bike ek ride hai". Dashed arrow dependency hai: class doosri class ko sirf method mein use karti hai, use store nahi karti.

Yeh diagram neeche wale `OrderLink` code se match karta hai, field se field aur method se method.

```text
+----------------+ 1        0..* +----------------+
|    Shopper     |----------------|  ShopTicket    |
|----------------|                |----------------|
| name           |                | id             |
| tickets        |                |----------------|
|----------------|                |                |
| add(ticket)    |                +----------------+
| summary()      |
+----------------+
```

Dhyan dene wale failure modes yeh hain:

- Diagram composition kehta hai lekin code ek ticket object do shoppers ke beech share karta hai. Ek shopper mitne par shared ticket nahi mitna chahiye. Wahi diamond banao jise code sach mein maanta hai.
- Triangle ulta point kare, parent se child ki taraf, to padhne wala sochta hai ki `Ride` `Bike` ko extend karta hai. Arrow ka sir hamesha parent ko chhoota hai.
- Har getter aur setter bana do, to box text ki deewaar ban jaata hai aur asli link kho jaata hai. Fields banao aur woh methods banao jo unhe badalte hain. Diagram ek map hai, file ki copy nahi.
- Diagram ek baar bankar kabhi update na ho, to woh dheere-dheere jhoot bolne lagta hai. Jab code mein multiplicity ya ownership badle, to usi commit mein line badlo, ya diagram hata do.

## Example

Cart ka box teen lines mein kya bolega? Naam, field, aur method output se pehle guess karo.

```java ClassCard.java run
public class ClassCard {
    static void box(String name, String field, String method) {
        System.out.println("class " + name);
        System.out.println("field " + field);
        System.out.println("method " + method);
    }

    public static void main(String[] args) {
        // A class box in words: name, one field, one method.
        box("Cart", "itemCount", "addItem");
    }
}
```

**Expected output**

```output
class Cart
field itemCount
method addItem
```

Pehli line class ka naam `Cart` hai. Doosri line field `itemCount` hai. Teesri line method `addItem` hai. Teen lines mil kar ek box hain. Sirf `class Cart` hota to aap na data jaante, na verb.

Asha do tickets add karti hai, `12` aur `13`. Size aur ids ki line kya hogi? Output se pehle guess karo.

```java OrderLink.java run
class ShopTicket {
    final int id;

    ShopTicket(int id) {
        this.id = id;
    }
}

class Shopper {
    final String name;
    private final java.util.List<ShopTicket> tickets = new java.util.ArrayList<>();

    Shopper(String name) {
        this.name = name;
    }

    void add(ShopTicket ticket) {
        tickets.add(ticket);
    }

    String summary() {
        StringBuilder text = new StringBuilder();
        text.append(name).append(" orders ").append(tickets.size()).append(" ids ");
        for (int i = 0; i < tickets.size(); i++) {
            if (i > 0) {
                text.append(",");
            }
            text.append(tickets.get(i).id);
        }
        return text.toString();
    }
}

public class OrderLink {
    public static void main(String[] args) {
        // Association: one shopper links to many tickets. Multiplicity 1 to many.
        Shopper shopper = new Shopper("Asha");
        shopper.add(new ShopTicket(12));
        shopper.add(new ShopTicket(13));
        System.out.println(shopper.summary());
    }
}
```

**Expected output**

```output
Asha orders 2 ids 12,13
```

`name` `Asha` hai. Do `add` ke baad `size` `2` hai. Loop pehle `12` likhta hai, phir comma, phir `13`. Pehle id se pehle comma nahi hai, kyunki `i > 0` pehli baar false hai. Yeh list association hai. Ek `int` yahi ids nahi deta.

Khud try karo. Asha ke paas sirf ek `add` ho, id `12`. `summary` kya return karega?

:::answer
`Asha orders 1 ids 12`. Size `1` hai. Loop ek baar chalta hai, `i` `0` hai, isliye comma nahi lagta. `1..*` is print ko allow karta hai. Exactly `2` wala diagram is run ko galat keh dega, kyunki code ek ticket ko bhi maan leta hai.
:::

## Common mistakes

- Sirf class ka naam likh kar use poora box keh dena.
- Ticket ki jagah `int` count rakhna, phir ids print na kar paana.
- Orders ke kinare `1` likhna jab doosra `add` list badha deta hai.
- `1..*` ko "sample jitne, matlab do" padhna. `1..*` ek ko bhi allow karta hai, zero ko nahi.
- Khaali list ko `1..*` kehna, jab yeh code zero tickets pe koi refusal nahi karta.

## Summary

- **Class box.** Upar naam, beech field, neeche method. Sample `Cart`, `itemCount`, `addItem` hai.
- **Association.** `Shopper` tickets ki list rakhta hai. Count alag `int` nahi hai.
- **Do ids.** Asha `12` aur `13` add karti hai. Print `Asha orders 2 ids 12,13` hai.
- **Kinara.** Customer side `1` hai. Order side `0..*` hai, kyunki list khaali shuru hoti hai.
- **Sample do nahi rule.** Do is run ka size hai. Diagram "exactly 2" nahi kehta.

Agla chapter Factory aur builder hai, jahan naam se object banta hai aur optional part alag call se set hota hai.

## Practice

1. Ek shopper tickets 21, 22, aur 23 jodta hai, aur diagram ke orders kinare par `0..*` likha hai. Summary kitne tickets batati hai, aur kya diagram ab bhi sahi hai?

:::answer
Teen tickets, ids `21,22,23` add ke order mein. Diagram sahi hai, kyunki `0..*` zero, teen, ya usse bada koi bhi count deta hai. Woh tabhi tootega jab kinare par `1` ya `1..2` likha ho, kyunki teen dono ke bahar hai.
:::

2. `itemCount` field `2` hai aur list mein id `12` aur `13` ke alawa koi link nahi. Ids print kyun nahi ho sakti?

:::answer
`int` sirf number rakhta hai. Uske paas ticket object nahi hota, isliye `12` aur `13` kahin se nahi aate. Association list un objects ko pakadti hai, aur `summary` `tickets.get(i).id` se id nikalta hai. Count list ke `size` se aana chahiye, alag field se nahi, warna dono alag ho sakte hain.
:::

## Interview Q&A

:::qa
Class box mein teen lines kyun hain?
---
Upar class ka naam hota hai, jaise `Cart`. Beech woh field hota hai jo object yaad rakhta hai, jaise `itemCount`. Neeche woh method hota hai jo field badal sakta hai, jaise `addItem`. Sirf naam se yeh nahi pata ki data kya hai aur kaun sa call use badalta hai. Teen lines ke bina box ek label hai, design nahi.
:::

:::qa
Association aur integer count mein kya farak hai?
---
Association doosre object ki list hai. `Shopper` `ShopTicket` rakhta hai, aur har ticket ka `id` hai. Integer sirf ek number hai. Woh `12` aur `13` alag-alag nahi rakh sakta. `summary` size aur ids dono list se nikalta hai. Alag count field list se disagree kar sakti hai, isliye yeh program counter assign nahi karta.
:::

:::qa
1..* aur 0..* mein farak kya hai, aur is program pe kaun sa lagta hai?
---
`1..*` kam se kam ek maanta hai aur usse zyada bhi. `0..*` zero ko bhi maanta hai. `Shopper` ki list khaali ban ti hai, aur pehla `add` se pehle size `0` hai. Code us state ko reject nahi karta. Isliye order wala kinara `0..*` hai. Sample ke baad size `2` hai, jo us range mein aata hai. `1` galat hota, kyunki doosra add exactly-one tod deta hai.
:::

:::qa
Asha ki line comma kahan lagati hai?
---
`summary` naam, phir ` orders `, phir size, phir ` ids ` jodta hai. Loop har id likhta hai. Comma tab lagta hai jab index `0` se bada ho. Isliye pehli id `12` se pehle comma nahi hai, aur `12` aur `13` ke beech ek comma hai. Print `Asha orders 2 ids 12,13` hai. `ArrayList` wohi order rakhti hai jis order mein `add` hua.
:::

**Interview mein bolo:** Line par multiplicity code ki ijazat se match karni chahiye, aur diamond batata hai ki part whole ke bina jee sakta hai ya nahi.

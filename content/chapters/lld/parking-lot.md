---
title: "Parking lot"
slug: parking-lot
section: lld
description: "Requirements se classes: best-fit spot allocation, entry time wala ticket, exit pe fee, aur do gate ek hi spot kyun nahi bech sakte."
tags: ["parking", "allocation", "ticket", "concurrency"]
code: java
template: concept
interview:
  prompt: "Design a parking lot with bike, car, and truck spots across floors, two entry gates working at once, and a ticket used to charge on exit. How do you allocate spots and never sell one twice?"
  junior: "I will keep a list of spots with an occupied flag and give each vehicle the first free spot in the list. Each gate checks the flag, then sets it, and exit calculates the fee from the entry time."
  senior: "Turn nouns into classes: Spot holds size and the one vehicle in it, Ticket carries spot code, plate, and entry hour. Allocate best fit, the smallest free spot that fits, so a bike does not waste the only truck bay; that costs a full scan versus first fit. Make check-and-claim one atomic step, synchronized park in one process or a conditional update across servers, so two gates cannot both claim the same bay. On exit verify the ticket plate matches before freeing and never emit a negative fee; full is a valid answer, and per-spot locks wait until one lot lock is a measured bottleneck."
---

## Why it matters

Parking lot aasan lagta hai, jab tak do entry gate ek hi khaali spot do car ko ek hi second mein nahi de dete. Phir ek car us bay pe pahunchti hai jo pehle se bhari hai, aur koi nahi bata sakta ki kaun sa ticket asli hai. Interviewer is problem se teen cheezein check karta hai: aap requirements ko classes mein badal sakte ho ya nahi, spot samajhdaari se chunte ho ya nahi, aur woh ek rule bacha sakte ho ya nahi jo kabhi tootna nahi chahiye. Woh rule simple hai: ek spot pe ek time pe zyada se zyada ek vehicle hota hai.

Asli job mein: limited cheez ki har booking — seat, room, slot — ka shape is lot jaisa hi hota hai.

## Definition

Lot ko vehicles ka hotel samjho. Vehicle aata hai, desk uske size ke hisaab se khaali room dhoondhta hai, aur driver ko ticket milta hai jisme room aur entry time likha hota hai. Exit pe ticket wapas aata hai, fee entry time se gini jaati hai, aur room phir khaali ho jaata hai. Design ki bhasha mein yeh **resource allocation** hai: spots ka fixed set, har spot ya khaali hai ya exactly ek vehicle ke paas hai, aur ticket is baat ka proof hai ki kisne liya aur kab liya.

## How it works

### Pehle requirements

Classes banane se pehle poochho. Is chapter ke liye chhoti si list kaafi hai:

- Lot mein floors hain, aur har floor pe alag size ke spots hain: bike, car, truck.
- Vehicle sabse chhota khaali spot leta hai jo usme fit ho, taaki bike truck wali bay barbaad na kare.
- Entry pe spot code aur entry time wala ticket milta hai. Exit pe ticket liya jaata hai, ghante ke hisaab se charge lagta hai, aur spot khaali ho jaata hai.
- Agar koi spot fit nahi hota, to entry mana kar di jaati hai. Lot kabhi apne se spot nahi banata.
- Do gate ek saath kaam kar sakte hain, isliye ek spot kabhi do baar nahi milna chahiye.

Abhi scope se bahar: payment gateway, number-plate camera, aur monthly pass. Kya nahi banana hai, yeh bolna bhi ek design decision hai, aur isse design bina wajah bada nahi hota.

### Requirements se classes

Requirements ke nouns classes bante hain. Verbs methods bante hain.

```text
ParkingLot  1 ---- * Floor  1 ---- * Spot
Spot        code, size, vehicle (null = free)
Vehicle     plate, size
Ticket      spot code, plate, entry hour
ParkingLot  park(vehicle) -> ticket or full
            leave(ticket, exit hour) -> fee
```

`Spot` ek hi field mein yeh fact rakhta hai ki "yahan kaun khada hai". Lot alag se free-ya-taken wali string nahi rakhta, kyunki ek fact ki do copy ek din alag-alag baat bolengi. `Ticket` alag class hai, teen loose values nahi, kyunki fee ko entry hour chahiye aur exit ko plate check chahiye, dono ek saath. Size yahan plain number hai (1 bike, 2 car, 3 truck). Enum bhi chalega, lekin number se fit check ek hi comparison rehta hai: `spot.size >= vehicle.size`.

### Design flow: pehle park, phir leave

Park karna matlab search plus claim. Lot spots scan karta hai, sabse chhota khaali spot rakhta hai jo fit ho (best fit), aur phir plate us spot mein likh ke claim kar leta hai. Best fit isliye zaroori hai: agar bike list mein pehle aane ki wajah se ekmatra truck bay le le, to agla truck "full" sunega jabki chhote spots khaali pade hain. First fit code mein tez hai aur kabhi-kabhi theek bhi hai, lekin woh bade spots jaldi barbaad karta hai.

Leave iska ulta hai. Ticket spot ka naam batata hai, lot check karta hai ki ticket ki plate spot ki plate se milti hai ya nahi, entry se exit hour tak fee ginta hai, aur tab jaake spot khaali karta hai. Galat plate kuch nahi badalti. Yeh check ek driver ko doosre driver ka spot copy kiye hue ticket code se khaali karne se rokta hai.

### Race: do gate, ek spot

Yahi woh trap hai jiska interviewer intezaar karta hai. Gate 1 aur Gate 2 ek hi moment pe scan karte hain. Dono ko spot `A2` khaali dikhta hai. Dono apni plate `A2` mein likh dete hain. Doosri write chupchaap pehli ko badal deti hai, aur ab do ticket ek hi bay ki taraf ishara karte hain.

Fix yeh hai ki "free check karo aur claim karo" ek hi na-tootne wala step bane. Java mein claim method pe `synchronized` lagane ka matlab hai ki ek time pe sirf ek thread use chalata hai, isliye doosra gate `A2` ko bhara hua dekhta hai aur aage badh jaata hai. Neeche ke program ek thread pe chalte hain, isliye race hoti hui nahi dikhegi; guard isliye hai taaki jab gate threads banein, design sahi rahe. Bade system mein jahan kai server hain, yahi idea database ka rule banta hai: spot ko ek aisi update se claim karo jo sirf tab kaam kare jab spot abhi bhi khaali ho, aur check karo ki kitni rows badli.

### Trade-offs

| | Best fit | First fit | Poore lot pe ek lock | Har spot pe ek lock |
| --- | --- | --- | --- | --- |
| Kya hai | Sabse chhota spot jo fit ho | Pehla spot jo fit ho | Saare gate baari-baari | Gate sirf ek spot pe takraate hain |
| Syntax | Saare scan karo, sabse chhota fit rakho | Pehle fit pe ruk jao | `synchronized park(...)` | Spot pe `synchronized` |
| Kab use karein | Mixed vehicle size | Saare spot ek size ke | Chhota lot, simple code | Kai gate, busy lot |
| Speed ya memory | Har spot scan hota hai | Jaldi ruk jaata hai | Gate ek doosre ke peeche khade hote hain | Zyada parallel, zyada code |
| Aam galti | Size check bhool jaana | Bike truck bay barbaad karti hai | Lot bada ho to slow | Do spot ulta order mein lock ho to deadlock |

Pehle best fit aur ek lot-level lock chuno. Yeh sahi hai aur samjhane mein aasan hai. Per-spot lock pe tab jao jab gate ka traffic single lock ko bottleneck bana de, aur woh wajah zor se bolo.

### Failure modes

| Failure | Kya toot-ta hai | Bachav |
| --- | --- | --- |
| Do gate ek spot claim karte hain | Do ticket, ek bay | Claim `synchronized` ke andar, ya database mein ek conditional update |
| Exit pe galat plate | Kisi aur ka spot khaali ho jaata hai | Khaali karne se pehle ticket plate ko spot plate se milao |
| Exit hour entry hour se pehle | Negative fee | Mana karo, ya minimum ek ghanta charge karo; negative fee kabhi print mat karo |
| Vehicle har spot se bada | Khatm na hone wali search, phir crash | Jab koi spot fit na ho to "full" lautao; full ek jawab hai, error nahi |
| Ticket kho gaya | Car entry time saabit nahi kar sakti | Asli lot fixed lost-ticket fee lete hain; policy bolo, time ka andaza mat lagao |

### Extensibility, bina over-engineering ke

Naya vehicle size: ek size value jod do; fit check nahi badalta. Nayi pricing (weekend rate, pehla ghanta free): fee ka rule ek `fee` method mein rakho taaki woh ek jagah badle. Staff ke reserved spot: `Spot` pe ek flag lagao aur scan mein reserved spot chhod do. Abhi kya nahi banana: har vehicle type ke liye strategy class, ya pricing ke liye plugin system. Teen size aur ek fee rule ko is machinery ki zaroorat nahi hai.

## Example

Spots hain `A1` size 1, `A2` size 2, `A3` size 2, `A4` size 3. Ek car, ek bike, ek car, aur ek car aati hai, phir ek truck. Output se pehle guess karo ki har vehicle ko kaun sa spot milega, aur truck kya sunega.

```java ParkingLotDemo.java run
import java.util.ArrayList;
import java.util.List;

class Spot {
    final String code;
    final int size;
    String plate; // null means free

    Spot(String code, int size) {
        this.code = code;
        this.size = size;
    }
}

class ParkingLot {
    final List<Spot> spots = new ArrayList<>();

    void addSpot(String code, int size) {
        spots.add(new Spot(code, size));
    }

    // synchronized: check-and-claim is one step, so two gates
    // can never take the same spot.
    synchronized String park(String plate, int vehicleSize) {
        Spot best = null;
        for (Spot spot : spots) {
            if (spot.plate == null && spot.size >= vehicleSize) {
                if (best == null || spot.size < best.size) {
                    best = spot;
                }
            }
        }
        if (best == null) {
            return "full for " + plate;
        }
        best.plate = plate;
        return "parked " + plate + " at " + best.code;
    }
}

public class ParkingLotDemo {
    public static void main(String[] args) {
        ParkingLot lot = new ParkingLot();
        lot.addSpot("A1", 1);
        lot.addSpot("A2", 2);
        lot.addSpot("A3", 2);
        lot.addSpot("A4", 3);
        System.out.println(lot.park("KA01AB1234", 2)); // car
        System.out.println(lot.park("KA02CD5678", 1)); // bike
        System.out.println(lot.park("MH12XY1001", 2)); // car
        System.out.println(lot.park("MH12XY1002", 2)); // car
        System.out.println(lot.park("DL01TR9000", 3)); // truck
    }
}
```

**Expected output**

```output
parked KA01AB1234 at A2
parked KA02CD5678 at A1
parked MH12XY1001 at A3
parked MH12XY1002 at A4
full for DL01TR9000
```

Line by line padho. Pehli car `A1` chhod deti hai kyunki size 1 car se chhota hai, aur `A2` leti hai, sabse chhota spot jo fit hota hai. Bike phir `A1` leti hai, jo first fit bhi deta, lekin dhyan do ki car ne use barbaad nahi kiya. Doosri car `A3` leti hai. Teesri car ko sirf `A4` khaali milta hai; size 3 size 2 ki car ko fit hota hai, isliye woh wahin park hoti hai. Yeh best fit hai jo bache hue mein sabse achha kar raha hai. Truck phir `full` sunta hai, halanki lot mein kabhi truck bay thi, kyunki usme ek car khadi hai. Yeh best fit ka asli trade-off hai: woh barbaadi ko der karta hai, khatm nahi karta.

Ab exit aur fee. Car hour 10 pe aati hai, galat plate leave karne ki koshish karti hai, phir sahi plate hour 13 pe jaati hai. Rate 50 per hour hai, minimum ek ghanta. Teen line guess karo.

```java ParkingFee.java run
class Ticket {
    final String spotCode;
    final String plate;
    final int entryHour;

    Ticket(String spotCode, String plate, int entryHour) {
        this.spotCode = spotCode;
        this.plate = plate;
        this.entryHour = entryHour;
    }
}

class Bay {
    final String code;
    String plate;

    Bay(String code) {
        this.code = code;
    }

    String leave(Ticket ticket, int exitHour, int ratePerHour) {
        if (plate == null || !plate.equals(ticket.plate)) {
            return "missing " + ticket.plate;
        }
        int hours = exitHour - ticket.entryHour;
        if (hours < 1) {
            hours = 1;
        }
        plate = null;
        return "left " + ticket.plate + " fee " + (hours * ratePerHour);
    }
}

public class ParkingFee {
    public static void main(String[] args) {
        // Wrong plate first, then the right plate, then the same ticket again.
        Bay bay = new Bay("B2");
        bay.plate = "MH12XY1001";
        Ticket ticket = new Ticket("B2", "MH12XY1001", 10);
        Ticket wrong = new Ticket("B2", "MH99ZZ0000", 10);
        System.out.println(bay.leave(wrong, 13, 50));
        System.out.println(bay.leave(ticket, 13, 50));
        System.out.println(bay.leave(ticket, 13, 50));
    }
}
```

**Expected output**

```output
missing MH99ZZ0000
left MH12XY1001 fee 150
missing MH12XY1001
```

Galat plate `missing` sunti hai aur spot mein car abhi bhi khadi hai, kyunki plate check khaali karne se pehle chalta hai. Sahi plate 13 − 10 = 3 ghante rukti hai, aur 3 × 50 = 150. Teesri call wahi ticket phir se hai: spot pehle se khaali hai, isliye woh `missing` sunti hai. Ek ticket spot ko sirf ek baar khaali kar sakta hai, aur yahi copy kiye ticket ko dobara use hone se rokta hai.

Khud try karo. Spots `A1` size 2 aur `A2` size 3 dono khaali hain. Size 1 ki bike aati hai. Best fit kaun sa spot deta hai, aur doosra kyun nahi?

:::answer
`A1`. Dono spot size 1 ki bike ko fit hote hain, aur best fit sabse chhota fitting spot rakhta hai, isliye size 2 size 3 ko haraata hai. `A2` us vehicle ke liye khaali rehta hai jise sach mein size 3 chahiye. First fit yahan wahi jawab sirf isliye deta kyunki `A1` list mein bhi pehle hai; list ka order badal do to first fit `A2` barbaad karega jabki best fit ab bhi `A1` chunega.
:::

## Common mistakes

- "Free" check aur claim do alag step mein karna, taaki dono gate check pass karke ek spot le lein.
- Bike ko pehla khaali spot de dena, chahe woh ekmatra truck bay hi kyun na ho. Size fit karo, sirf khaali hona nahi.
- Plate check karne se pehle spot khaali kar dena, taaki galat ticket kisi aur ki car ka spot khaali kar de.
- Fee ticket ke entry aur exit time ki jagah rakhe hue "hours" ke andaze se ginna.
- "Full" ko crash samajhna. Full ek normal jawab hai; driver ko saaf mana chahiye, exception nahi.
- Ek rate ke liye pricing plugin system banana. Ek `fee` method kaafi hai jab tak doosra rule sach mein nahi aata.

## Summary

- **Pehle requirements.** Size, ticket, fee, full, aur do gate — classes inhi line se aati hain.
- **Ek fact, ek jagah.** `Spot.plate` hi ekmatra record hai ki kaun khada hai; `null` matlab khaali.
- **Best fit.** Sabse chhota khaali spot jo fit ho, taaki chhote vehicle badi bay barbaad na karein.
- **Race guard.** Check-and-claim `synchronized` ke andar, taaki ek spot kabhi do baar na bike.
- **Exit check.** Khaali karne se pehle plate milni chahiye, fee ghante × rate hai minimum ek ghante ke saath, aur ek ticket ek hi baar kaam karta hai.

Agla chapter BookMyShow hai, jahan wahi ek-owner rule time limit paata hai: seat hold ho sakti hai, aur hold expire ho jaata hai.

## Practice

1. Spots: `A1` size 1 khaali, `A2` size 2 bhara, `A3` size 3 khaali. Size 2 ki car aati hai, phir size 1 ki bike. Best fit mein har ek kahan park hogi?

:::answer
Car `A1` use nahi kar sakti (bahut chhota) aur `A2` bhara hai, isliye woh `A3` leti hai, ekmatra fitting khaali spot. Bike phir `A1` leti hai. Dhyan do order matter karta hai: bike pehle aati to bhi `A1` hi leti, kyunki best fit `A3` ko bade vehicle ke liye bachata hai. Car yahan dono haal mein `A3` mein hi khatm hoti hai.
:::

2. Ticket pe entry hour 9 likha hai. Car hour 9 pe hi jaati hai, rate 40 per hour hai. Kitni fee lagegi, aur zero kyun nahi?

:::answer
40. Ghante = 9 − 9 = 0, aur minimum-ek-ghanta rule use 1 kar deta hai, isliye 1 × 40 = 40. Zero fee chhoti stay ko free park karne degi aur clock ki galti bhi chhupa legi; minimum har stay ko paid aur har fee ko non-negative rakhta hai.
:::

## Interview Q&A

:::qa
Do gate, ek khaali spot. Dono car ko woh milne se kaise rokoge?
---
Check-and-claim ko ek atomic step banao. Ek Java program mein park method pe `synchronized` ka matlab hai doosra gate rukta hai, phir spot ko bhara dekhta hai. Kai server pe ek conditional database update use karo jo sirf tab kaam kare jab spot khaali ho, aur check karo ki exactly ek row badli. Ek line mein bolo: "Claim atomic hona chahiye; alag check phir write ek race hai."
:::

:::qa
First fit ki jagah best fit kyun?
---
First fit pehla khaali spot deta hai, isliye bike ekmatra truck bay le sakti hai aur agla truck mana sunta hai jabki chhote spot khaali pade hain. Best fit sabse chhota spot deta hai jo fit ho, jo badi bay bade vehicle ke liye bachata hai. Keemat yeh hai ki jaldi rukne ki jagah har spot scan hota hai. Chhote lot ke liye woh scan sasta hai; bahut bade lot ke liye khaali spots ko size ke hisaab se group rakho taaki search chhoti rahe.
:::

:::qa
Fee ka rule kahan rehta hai, aur pricing badle to kya?
---
Ek method mein jo entry hour, exit hour, aur rate leta hai. Weekend pricing ya pehla ghanta free usi ek method ko badalta hai, parking flow ko nahi. Ek rate ke liye main pricing strategy hierarchy nahi banaunga; woh tab jodunga jab doosra asli rule aayega aur method branch karne lagega.
:::

:::qa
Pehle kaun si classes banaoge, aur kyun?
---
`ParkingLot`, `Floor`, `Spot`, `Vehicle`, aur `Ticket`, kyunki yahi requirements ke nouns hain. `Spot` rakhta hai kaun khada hai, `Ticket` spot, plate, aur entry time ko exit check aur fee ke liye ek saath rakhta hai. Payment aur camera main tab tak bahar rakhta hoon jab tak interviewer na poochhe, aur yeh bol bhi deta hoon.
:::

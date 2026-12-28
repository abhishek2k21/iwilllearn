---
title: "Elevator system"
slug: elevator
section: lld
description: "Request set pe SCAN direction algorithm, cabin state machine, aur hall call ko do lift mein se sasti wali ko dena."
tags: ["elevator", "scan", "queue", "dispatch"]
code: java
template: concept
interview:
  prompt: "A cabin at floor 2 moving up has requests for 5, 1, 4, and 9 in a 0 to 9 building, and later several cabins can answer one hall call. In what order do you stop, and which cabin do you dispatch?"
  junior: "I will keep requests in a queue and serve them in the order they were pressed, so 5, 1, 4, 9. With several cabins, the one with the smallest distance to the call floor should go."
  senior: "Keep pending floors in a sorted set, which also dedupes five presses of floor 4 into one stop, and run a LOOK sweep: serve the nearest requested floor ahead in the current direction and reverse only when nothing is ahead, giving 4, 5, 9, 1 and bounding every wait to one up plus one down pass instead of zigzag or nearest-first starvation. Dispatch by distance plus a penalty for travelling away, since a nearby cabin moving away arrives late, and assign each hall call to exactly one cabin. Validate floors at entry and let the state machine forbid moving with doors open."
---

## Why it matters

Jo lift request ko aane ke order mein serve karti hai woh zigzag karegi: floor 2 se 9, wapas 1, upar 8, jabki passenger apna floor guzarta dekhte rahenge. Asli lift ek direction mein sweep karti hai, raaste mein rukti hai, aur tabhi mudti hai jab aage kuch bacha na ho. Interviewer yahan do cheezein check karta hai: ek cabin ke liye direction algorithm, aur jab kai cabin ek hall call ka jawab de sakti hain to dispatch rule. Sweep sahi kar lo, baaki bookkeeping hai.

Asli job mein: disk scheduling, delivery route, aur printer queue, sab isi wajah se kaam ko ek direction mein sweep karte hain.

## Definition

Cabin ko floors ki seedhi sadak pe chalne wali bus samjho. Bus apni current direction mein chalti rehti hai aur jahan koi us taraf intezaar kar raha ho wahan rukti hai. Jab aage koi stop bacha nahi hota, tabhi woh mudti hai. Yahi **SCAN algorithm** hai: current direction ki har request serve karo, phir reverse karo. Request bas ek set mein pada floor number hai; cabin ki state uska current floor aur direction hai.

## How it works

### Pehle requirements

- Building mein floors `0` se `9` hain. Is range se bahar ki request mana hoti hai aur kuch nahi badalti.
- Request do tarah ki: hall call (floor pe khada insaan upar ya neeche jaana chahta hai) aur cabin call (andar khada insaan floor dabata hai). Dono aakhir mein "floor X pe ruko" bante hain; hall call ke saath chahi hui direction bhi aati hai.
- Ek cabin request ko sweep se serve karti hai, aane ke order se nahi.
- Kai cabin hon to hall call us cabin ko jaati hai jo use sabse saste mein pahunch sake, direction gin ke, sirf distance nahi.
- Cabin darwaze khule hone pe kabhi nahi hilti, aur maange floor ko paar karne se pehle wahan rukti hai.

Scope se bahar: weight limit, emergency mode, aur destination-dispatch panel. Naam lo, side mein rakho.

### Classes aur cabin state machine

```text
Building  1 ---- * Elevator
Elevator  floor, direction (UP / DOWN / IDLE), requests (set of floors)
Request   floor, desired direction (for hall calls)
Elevator  addRequest(floor), nextStop(), move()
Dispatcher assign(hallCall) -> elevator
```

| Current state | Event | Next state |
| --- | --- | --- |
| IDLE | Upar ki request | MOVING_UP |
| IDLE | Neeche ki request | MOVING_DOWN |
| MOVING_UP | Maange floor pe pahunche | DOORS_OPEN |
| MOVING_DOWN | Maange floor pe pahunche | DOORS_OPEN |
| DOORS_OPEN | Darwaze band, upar request bachi | MOVING_UP |
| DOORS_OPEN | Darwaze band, sirf neeche request | MOVING_DOWN |
| DOORS_OPEN | Darwaze band, koi request nahi | IDLE |
| MOVING_UP | Upar koi request nahi, kuch neeche | MOVING_DOWN (sabse upar wali request pe reverse) |

Do baatein matter karti hain. Pehli, direction state aur request se niklti hai, alag string mein store nahi hoti jo movement se alag baat bol sake. Doosri, request ka collection set hai, list nahi: paanch log floor 4 dabayein to ek stop hai, paanch nahi. Sorted set "upar ki sabse paas request" ko scan ki jagah seedha lookup bhi bana deta hai.

### Design flow: SCAN sweep

Request ko sorted set mein rakho. Agla stop chunne ke liye: upar ja rahe ho to current floor ke upar ki sabse chhoti maangi floor lo; koi na ho to direction reverse karo aur neeche ki sabse badi lo. Neeche jaane pe iska ulta karo. Cabin jahan ruke, woh floor set se hata do. Yahi poora algorithm hai, aur yeh pakka karta hai ki har request zyada se zyada ek poori sweep upar aur ek neeche mein serve ho jaaye, isliye koi hamesha intezaar nahi karta jabki cabin nayi request pehle serve karti rahe. Is fairness ko starvation-freedom kehte hain. Aane ka order bhi starvation-free hai, lekin woh zigzag karta hai; naive nearest-first woh scheme hai jo door wale floor ko bhukha rakh sakti hai, kyunki nayi paas wali call ki lagataar dhaar usse aage kudti reh sakti hai.

Iska kareebi rishtedaar LOOK hai: sabse upar wali request pe reverse karo, top floor tak jaane ki jagah. Textbook SCAN aakhir tak jaata hai; LOOK pehle mud jaata hai. Pehla program LOOK-style reversal implement karta hai, jo zyadatar building asal mein karti hain, aur kaun sa implement kiya yeh bolna number dilata hai.

### Dispatch: kaun si cabin jawab de?

Sirf distance ek trap hai. Ek floor neeche wali cabin jo neeche ja rahi hai aur stop se bhari hai, woh chaar floor door wali cabin se bahut der se pahunchegi jo aapki taraf aa rahi hai. Simple cost model: cost distance hai, aur penalty jab cabin call wale floor se door ja rahi ho, kyunki use apni sweep khatm karke wapas aana hoga. Doosra program 6 floor ki penalty use karta hai. Asli system ise planned stop samet estimated arrival time se tune karte hain; shape — distance plus direction penalty — wahi hai jo interviewer sunna chahta hai. Har hall call exactly ek cabin ko do, taaki do cabin ek insaan ki taraf na daudein jabki doosra floor intezaar kare.

### Trade-offs

| | SCAN / LOOK sweep | Aane ka order (FIFO) | Sabse paas request pehle | Sirf distance dispatch |
| --- | --- | --- | --- | --- |
| Kya hai | Ek direction sweep, phir reverse | Dabane ke order mein serve | Hamesha sabse paas request pe jao | Sabse paas cabin call leti hai |
| Syntax | Sorted set + direction | Queue | Min distance scan | Min `abs(floor - call)` |
| Kab use karein | Normal building traffic | Ek user, testing | Bahut halka traffic | Sirf idle cabin |
| Speed ya memory | Direction badlaav kam | Zigzag zyada | Door wale floor bhukhe reh sakte hain | Direction ignore karta hai |
| Aam galti | Aage khaali ho to reverse bhoolna | Intezaar wale floor ko paar karna | Door wali request hamesha rukti hai | Door jaati cabin galat jeet-ti hai |

Ek cabin ke liye LOOK aur dispatch ke liye distance-plus-penalty chuno. Dono simple hain, samjhane layak hain, aur bhukha rakhna mushkil hai.

### Failure modes

| Failure | Kya toot-ta hai | Bachav |
| --- | --- | --- |
| 0–9 building mein floor 12 ki request | Cabin us floor ki taraf jaati hai jo hai hi nahi | Entry pe range validate karo; mana karo aur kuch mat badlo |
| List mein duplicate request | Cabin floor 4 pe paanch baar rukti hai | Request set mein rakho; ek floor, ek stop |
| Direction movement se alag store | Cabin UP bolti hai jabki neeche serve kar rahi hai | Direction state aur pending request se nikalo |
| Ek hall call do cabin ko | Ek floor intezaar karta hai jabki do cabin daudti hain | Dispatcher har call exactly ek cabin ko deta hai |
| Darwaze khule hone pe cabin hilti hai | Safety failure | State machine mein DOORS_OPEN se MOVING ka raasta sirf darwaze-band hoke hai |
| Lagataar load mein nearest-first | Door wala floor bhukha rehta hai | Sweep algorithm intezaar ko ek upar plus ek neeche pass mein baandhta hai |

### Extensibility, bina over-engineering ke

Floor chhodne wali express lift: har cabin ke allowed floor ka set, request ke time check ho. Hospital floor ke liye priority call: request pe ek flag jise sweep pehle check kare. Zyada cabin: dispatcher pehle se cabin pe loop karta hai; aur kuch nahi badalta. Abhi kya nahi banana: machine-learned traffic prediction. Tune ki hui penalty constant us model se behtar hai jise interview mein koi samjha na sake.

## Example

Ek cabin floor 2 pe hai, upar ja rahi hai. Request floor 5, 1, 4, aur 9 pe intezaar kar rahi hain. Output se pehle stop ka order guess karo. Aane ka order 5, 1, 4, 9 hoga — sweep usse alag honi chahiye.

```java ElevatorScan.java run
import java.util.TreeSet;

class Elevator {
    int floor;
    int direction; // 1 up, -1 down
    final TreeSet<Integer> requests = new TreeSet<>();

    Elevator(int floor, int direction) {
        this.floor = floor;
        this.direction = direction;
    }

    void addRequest(int target) {
        if (target < 0 || target > 9) {
            System.out.println("reject " + target);
            return;
        }
        requests.add(target);
    }

    // LOOK: serve in current direction; reverse only when
    // nothing is left ahead.
    Integer nextStop() {
        if (requests.isEmpty()) {
            return null;
        }
        if (direction == 1) {
            Integer up = requests.higher(floor);
            if (up != null) {
                return up;
            }
            direction = -1;
            return requests.lower(floor);
        }
        Integer down = requests.lower(floor);
        if (down != null) {
            return down;
        }
        direction = 1;
        return requests.higher(floor);
    }

    void run() {
        Integer stop;
        while ((stop = nextStop()) != null) {
            floor = stop;
            requests.remove(stop);
            System.out.println("stop at " + floor);
        }
        System.out.println("idle at " + floor);
    }
}

public class ElevatorScan {
    public static void main(String[] args) {
        Elevator lift = new Elevator(2, 1);
        lift.addRequest(5);
        lift.addRequest(1);
        lift.addRequest(4);
        lift.addRequest(9);
        lift.addRequest(12);
        lift.run();
    }
}
```

**Expected output**

```output
reject 12
stop at 4
stop at 5
stop at 9
stop at 1
idle at 1
```

Padho: floor 12 kuch hilne se pehle mana hota hai, aur cabin 2 pe rehti hai. 2 se upar jaate hue upar ki sabse paas request 4 hai, phir 5, phir 9. 9 pe upar kuch bacha nahi, isliye direction reverse hoti hai aur cabin neeche 1 pe aati hai. Kul safar 2→4→5→9→1 hai, matlab 2 + 1 + 4 + 8 = 15 floor. Aane ka order 5, 1, 4, 9 is chhote case mein 3 + 4 + 3 + 5 = 15 floor hi chalega, lekin ek ki jagah teen direction badlaav ke saath — aur har badlaav matlab darwaze, intezaar, aur pareshan passenger. Sweep ki jeet traffic ke saath badhti hai.

Ab dispatch. Lift A floor 1 pe upar ja rahi hai. Lift B floor 9 pe neeche ja rahi hai. Cost distance hai, aur 6 extra agar lift call se door ja rahi ho. Call floor 4, 8, aur 0 se aati hain. Output se pehle har baar jeetne wali guess karo.

```java ElevatorDispatch.java run
class Lift {
    final String name;
    final int floor;
    final int direction; // 1 up, -1 down, 0 idle

    Lift(String name, int floor, int direction) {
        this.name = name;
        this.floor = floor;
        this.direction = direction;
    }

    int cost(int callFloor) {
        int distance = Math.abs(floor - callFloor);
        boolean movingAway = direction != 0
                && (callFloor - floor) * direction < 0;
        return movingAway ? distance + 6 : distance;
    }
}

public class ElevatorDispatch {
    static void assign(Lift a, Lift b, int callFloor) {
        int costA = a.cost(callFloor);
        int costB = b.cost(callFloor);
        String winner = costA <= costB ? a.name : b.name;
        System.out.println("call " + callFloor + ": A cost " + costA
                + ", B cost " + costB + " -> " + winner);
    }

    public static void main(String[] args) {
        Lift a = new Lift("A", 1, 1);  // floor 1, moving up
        Lift b = new Lift("B", 9, -1); // floor 9, moving down
        assign(a, b, 4);
        assign(a, b, 8);
        assign(a, b, 0);
    }
}
```

**Expected output**

```output
call 4: A cost 3, B cost 5 -> A
call 8: A cost 7, B cost 1 -> B
call 0: A cost 7, B cost 9 -> A
```

Har cost check karo. Call 4: A 3 door hai aur uski taraf ja rahi hai, cost 3. B 5 door hai aur neeche uski taraf ja rahi hai, cost 5. A jeet-ti hai. Call 8: A 7 door hai, B 1 door hai, B jeet-ti hai. Call 0 dilchasp hai: A sirf 1 floor door hai lekin upar ja rahi hai, floor 0 se door, isliye cost 1 + 6 = 7 hai. B 9 door hai aur uski taraf ja rahi hai, cost 9. A phir bhi jeet-ti hai, lekin mushkil se — sirf distance kehta A meelon se jeet-ti hai, jo galat hai kyunki A ko upar jaana khatm karke wapas aana hoga. Penalty 6 ki jagah 10 hoti to B yeh call jeet-ti. Penalty ek tuning knob hai, aur yeh bolna hi imaandaar jawab hai.

Khud try karo. Cabin floor 6 pe neeche ja rahi hai, request 2, 8, aur 3 pe hain. Stop ka order kya hai?

:::answer
3, 2, phir reverse aur 8. 6 se neeche jaate hue neeche ki sabse paas request 3 hai, phir 2. 2 pe neeche kuch bacha nahi, isliye direction upar reverse hoti hai aur cabin 8 ko sabse aakhir mein serve karti hai, chahe 8 reverse se pehle maanga gaya tha. Yahi sweep apna vaada nibhaati hai: pehle ek direction khatm karo.
:::

## Common mistakes

- Request ko aane ke order mein serve karna, taaki cabin intezaar wale floor ke paar zigzag kare.
- Request list mein rakhna, taaki floor 4 ke paanch press paanch stop ban jaayein.
- Sirf distance se dispatch karna, yeh ignore karke ki paas wali cabin door ja rahi ho sakti hai.
- Ek hall call har cabin ko deke unhe daudne dena.
- Range se bahar ka floor le lena aur us floor ki taraf hilna jo hai hi nahi.
- Direction alag string mein rakhna jo asal movement se alag baat bol sake.

## Summary

- **Sweep karo, zigzag nahi.** SCAN/LOOK ek direction poori serve karta hai, phir reverse karta hai.
- **Request ka set.** Ek floor, ek stop, aur upar ki sabse paas seedha lookup hai.
- **State machine.** IDLE, MOVING_UP, MOVING_DOWN, DOORS_OPEN; darwaze khule hone pe hilna nahi.
- **Dispatch cost.** Distance plus door jaane ki penalty; ek call, ek cabin.
- **Pehle validate karo.** Range se bahar ki request mana hoti hai aur kuch nahi badalti.

Agla chapter Splitwise hai, jahan hilne wali cheez paisa hai aur sweep is graph mein badal jaati hai ki kaun kiska kitna dena hai.

## Practice

1. Cabin floor 0 pe upar ja rahi hai, request 3, 3, 7, aur 2 pe hain. Kitne stop, aur kis order mein?

:::answer
Teen stop: 2, 3, 7. Duplicate 3 set mein ek entry hai, isliye floor 3 ek baar rukta hai. 0 se upar jaate hue sweep pehle 2 leti hai, phir 3, phir 7, bina reverse ke kyunki har request upar hai.
:::

2. Lift A floor 5 pe upar ja rahi hai, lift B floor 5 pe idle hai. Call floor 4 se aati hai. Door jaane pe distance plus 6 use karke, kaun jeet-ti hai aur kitne se?

:::answer
B jeet-ti hai, cost 1, A ke 7 ke saamne. Dono 1 floor door hain, lekin A upar ja rahi hai, floor 4 se door, isliye A 1 + 6 = 7 deti hai. B idle hai, plain distance 1 deti hai, aur call le leti hai. Wahi distance, alag direction, alag jeetne wali.
:::

## Interview Q&A

:::qa
SCAN ek saans mein samjhao, aur LOOK kaise alag hai?
---
Current direction mein chalte raho, raaste ki har maangi floor pe ruko, aur tabhi reverse karo jab aage kuch bacha na ho. Textbook SCAN reverse se pehle building ke aakhir tak jaata hai; LOOK sabse upar wali request pe reverse karta hai. Main LOOK implement karta hoon aur bolta bhi hoon. Dono haal mein intezaar ek sweep upar plus ek neeche mein bandha hai, isliye koi floor bhukha nahi rehta.
:::

:::qa
Hall call aur cabin call — kya design dono ko alag rakhta hai?
---
Dono floor pe stop bante hain. Hall call ke saath woh direction bhi aati hai jo insaan chahta hai, jo dispatch ke liye aur yeh tay karne ke liye matter karti hai ki guzarti cabin ruke ya nahi. Insaan andar aa jaaye to uski cabin call set mein plain floor hai. Chahi direction main request pe rakhta hoon, cabin pe nahi.
:::

:::qa
Kai lift mein call kaise baantoge?
---
Estimated cost se, raw distance se nahi: distance plus penalty agar lift door ja rahi hai, aur bade model mein beech ke planned stop. Har call exactly ek lift ko jaati hai. Ek line mein bolo: "Direction alag ho to sabse paas sabse sasta nahi hota."
:::

:::qa
Cabin chal rahi ho tab request aaye to?
---
Woh set mein jud jaati hai, aur agla stop chunna updated set padhta hai. Naya floor current direction mein aage hai to cabin is sweep mein rukti hai; peeche hai to woh reverse ka intezaar karta hai. Na restart, na special case — yahi fayda hai har baar set se agla stop chunne ka, pehle se route fix karne ki jagah.
:::

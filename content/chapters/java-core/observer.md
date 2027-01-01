---
title: "Observer"
slug: observer
section: java-core
description: "Observer pattern event source ko concrete channels se couple kiye bina ek shared interface ke zariye subscribers ki dynamic list notify karne deta hai."
tags: ["observer", "subscriber", "notify"]
code: java
template: concept
interview:
  prompt: "A price-drop desk must notify mail and SMS today, push tomorrow, without editing the desk each time. In 90 seconds: how do you structure it, and what happens if one channel throws?"
  junior: "We keep a list of subscribers and loop calling onDrop on each. Adding push means adding one class. If mail throws, we can add try-catch later; order probably does not matter much."
  senior: "Desk holds a List<Subscriber> and drop() iterates it in join() registration order, knowing only the interface, so a third push channel is a new class plus join(), zero edits to drop(). Trade-off is a tiny list-iteration cost versus hardcoding mail and SMS calls. I wrap each onDrop() in try-catch so MailBox throwing cannot skip SmsBox, and I never assume a created subscriber was actually joined."
---

## Why it matters

Ek jagah khabar aaye aur kai jagah woh khabar jani ho, to khabar wali class ko har jagah ka naam jaanna padega. Kal ek nayi jagah judegi to woh class phir kholni padegi. Observer pattern me khabar wali class sirf ek list rakhti hai. Jo sunna chahta hai, woh list me jud jata hai.

### Pehle ye 3 baatein

- `interface` sirf method ke naam deta hai. Asli kaam class likhti hai.
- `List` me cheezein ek ke baad ek judti hain. `add` jodta hai.
- For-each loop list ki har cheez ek-ek karke deta hai.

## Definition

Observer pattern me do hisse hote hain. Ek subject hai, jiske paas khabar aati hai. Dusre observers hain, jo khabar sunna chahte hain. Observer matlab sunne wala. Subject observers ki list rakhta hai. Khabar aane par subject list ke har observer ko bula deta hai.

## How it works

Subject sirf `interface` ko jaanta hai, asli class ko nahi. Isi liye mail, SMS, ya kal ko push — teeno chal sakte hain, bina `Desk` badle. Naya channel jodna ho to nayi class banao aur `join()` se jod do. `drop()` ko chhoona hi nahi padta. Ise loose coupling kehte hain: hisse ek dusre se kas kar bandhe nahi hain.

Order bhi pakka hai: jis order me `join()` hua, usi order me khabar jati hai, kyunki list wahi order rakhti hai. Ek baat dhyan do: object banana aur `join()` karna do alag kaam hain. `new MailBox()` banaya par `join()` nahi kiya, to use khabar nahi milegi.

Agar ek observer error phenk de, to bina `try-catch` ke loop wahi ruk jayega aur baaki observers ko khabar nahi milegi. Isliye har `onDrop()` ko alag `try-catch` me rakho. Aur jo observer ab sunna nahi chahta, use list se hatao, warna woh list me pada rahega, memory lega, aur purani khabar bhi payega. Ise unsubscribe kehte hain.

Farak ek nazar me:

| Kaam | Seedha call, bina observer | Observer pattern |
|---|---|---|
| Naya channel jodna | Subject class khol kar naya call likhna padta hai | Nayi class bana kar `join()` kar do, subject nahi badalta |
| Subject kya jaanta hai | Har channel ki asli class ka naam | Sirf `interface`, asli class nahi |
| Ek channel fail ho | Aage ke call ruk sakte hain | Har `onDrop()` alag `try-catch` me rakho, baaki ko khabar milegi |

:::check
Q: Subject ka state badalne par observer pattern me kya hota hai?
- [ ] Har observer ko khud check karna padta hai
- [x] Subject list ke har observer ko bula deta hai
- [ ] Sirf pehle observer ko khabar milti hai
Why: Subject apni list par loop chala kar har registered observer ka method bulata hai.
:::

## Example

Ab poora program dekho. `Desk` ko mail aur SMS ka naam nahi pata, phir bhi dono ko khabar gayi.

```java ObserverDemo.java run
import java.util.ArrayList;
import java.util.List;

interface Subscriber {
    void onDrop(String message);
}

class MailBox implements Subscriber {
    public void onDrop(String message) {
        System.out.println("mail: " + message);
    }
}

class SmsBox implements Subscriber {
    public void onDrop(String message) {
        System.out.println("sms: " + message);
    }
}

class Desk {
    private final List<Subscriber> subscribers = new ArrayList<>();
    void join(Subscriber s) { subscribers.add(s); }
    void drop(String message) {
        for (Subscriber s : subscribers) {
            try {
                s.onDrop(message);
            } catch (RuntimeException e) {
                System.out.println("failed: " + e.getMessage());
            }
        }
    }
}

public class ObserverDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Desk desk = new Desk();
        desk.join(new MailBox());
        desk.join(new SmsBox());
        desk.drop("price dropped");
    }
}
```

```output
mail: price dropped
sms: price dropped
```

Har line ka matlab:

- `import java.util.ArrayList;` aur `import java.util.List;` — list wali class mangayi.
- `interface Subscriber { void onDrop(String message); }` — sunne wale ka rule: uske paas `onDrop` method hoga.
- `class MailBox implements Subscriber` — mail wala observer. Uska `onDrop` `mail: ` ke saath message print karta hai.
- `class SmsBox implements Subscriber` — SMS wala observer. Uska `onDrop` `sms: ` ke saath print karta hai.
- `private final List<Subscriber> subscribers = new ArrayList<>();` — `Desk` ke paas observers ki khali list hai.
- `void join(Subscriber s) { subscribers.add(s); }` — judne wala list me jud gaya.
- `void drop(String message)` — khabar bhejne wala method shuru hua.
- `for (Subscriber s : subscribers)` — list ka har observer ek-ek karke aaya, judne wale order me.
- `try { s.onDrop(message); } catch (RuntimeException e) { ... }` — ek observer fail ho to bhi loop aage badhta hai. Error par `failed: ` print hota hai.
- `Desk desk = new Desk();` — khabar wali desk bani.
- `desk.join(new MailBox());` — mail wala jud gaya. Sirf banana kaafi nahi, `join()` zaroori hai.
- `desk.join(new SmsBox());` — SMS wala bhi jud gaya.
- `desk.drop("price dropped");` — khabar gayi. Pehle mail, phir SMS print hua.

:::check
Q: Observer sunna band karna chahta hai par use list se nahi hataya gaya. Kya risk hai?
- [ ] Koi risk nahi
- [x] Woh list me pada memory lega aur khabar pata rahega
- [ ] Program compile nahi hoga
Why: List me pada observer kabhi saaf nahi hota; yeh memory leak hai aur use khabar bhi milti rehti hai.
:::

## Common mistakes

- `drop()` ke andar mail aur SMS ko seedha naam se bulana. Naya channel aane par `Desk` phir badalna padega.
- Observer banana par `join()` bhool jana. Object hai, par list me nahi hai, isliye khabar nahi milegi.
- Ek observer ke error se poora loop ruk jana. Har `onDrop()` ko alag `try-catch` me rakho.
- Sunna band karne wale ko list se na hatana. Memory leak hoga.

## Summary

- Subject observers ki list rakhta hai; khabar par sabko bulata hai.
- Subject sirf `interface` jaanta hai, asli class nahi. Naya channel bina `Desk` badle judta hai.
- Khabar judne wale order me jati hai.
- Har observer ko alag `try-catch` me rakho, taaki ek fail ho to baaki na rukein.
- Jo sunna band kare, use list se hatao.

## Practice

1. Khud try karo: `PushBox` observer banao jo `push: ` ke saath message print kare. Use `Desk` me `join()` karo aur `drop("sale started")` chalao.

:::answer
```java PushDemo.java run
import java.util.ArrayList;
import java.util.List;

interface Subscriber {
    void onDrop(String message);
}

class PushBox implements Subscriber {
    public void onDrop(String message) {
        System.out.println("push: " + message);
    }
}

class Desk {
    private final List<Subscriber> subscribers = new ArrayList<>();
    void join(Subscriber s) { subscribers.add(s); }
    void drop(String message) {
        for (Subscriber s : subscribers) {
            s.onDrop(message);
        }
    }
}

public class PushDemo {
    public static void main(String[] args) {
        // khud try wala program
        Desk desk = new Desk();
        desk.join(new PushBox());
        desk.drop("sale started");
    }
}
```

```output
push: sale started
```

`PushBox` list me juda tha, isliye `drop()` ne uska `onDrop` bulaya aur `push: sale started` print hua. `Desk` ka code badalna nahi pada.
:::

:::fix
Task: `Desk.join(...)` me missing line jodo taaki `drop()` dono subscribers ko bulaye aur `2` print ho.
Hint: `join` ke andar `subscribers.add(s);` likho.
Why: Bina `add` ke list khali rehti hai, isliye `drop()` kisi ko nahi bulata aur count `0` rehta hai.
Expected: 2
Code:
import java.util.ArrayList;
import java.util.List;

public class FixObserver {
  interface Subscriber { void onDrop(String m); }
  static class Desk {
    private final List<Subscriber> subscribers = new ArrayList<>();
    void join(Subscriber s) { }
    int drop(String m) {
      int count = 0;
      for (Subscriber s : subscribers) { s.onDrop(m); count++; }
      return count;
    }
  }
  public static void main(String[] args) {
    Desk desk = new Desk();
    desk.join(m -> { });
    desk.join(m -> { });
    System.out.println(desk.drop("hi"));
  }
}
:::

## Interview Q&A

:::qa
Observer pattern kya hai?
---
Subject observers ki list rakhta hai. Khabar aane par woh list ke har observer ko bula deta hai.
:::

:::qa
Naya channel jodne par `Desk` kyun nahi badalna padta?
---
`Desk` sirf `Subscriber` interface jaanta hai. Nayi class banao, `join()` karo, bas. `drop()` waisa hi rehta hai.
:::

:::qa
Ek observer error phenk de to kya karoge?
---
Har `onDrop()` ko alag `try-catch` me rakhunga, taaki ek fail ho to baaki observers ko khabar milti rahe.
:::

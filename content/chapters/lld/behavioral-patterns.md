---
title: "Strategy aur observer"
slug: behavioral-patterns
section: lld
description: "Ek trip pe bike 30 deta hai, phir auto 52. Ek drop inbox aur banner dono ko Show-12 batata hai."
tags: ["strategy", "observer", "behavioral"]
code: java
template: concept
interview:
  prompt: "Design fare quoting where bike, auto, and later surge rules can swap at runtime, and a show drop must notify inbox, banner, and later push. How do you separate the one-answer case from notify-everyone?"
  junior: "I will put if-else on vehicle type inside one Trip class, and drop() will directly call inbox and banner. For surge or push I will add another branch and another direct call in the same methods."
  senior: "Use Strategy for the fare: TripQuote holds one FarePlan and delegates quote(km) to plan.cost(km), so a surge rule is a new class and quote() stays closed. Use Observer for the drop: the catalog holds a list of listeners, subscribe adds one, and drop loops calling onDrop with no concrete names. The trade-off is extra classes, wasted if rules never change. Guard the observer loop so one throwing listener does not silently starve the rest, and provide unsubscribe to avoid leaks and duplicate delivery."
---

## Why it matters

Ek trip socho jisme travel plan badal sakte ho — aaj bus, kal cab — bina manzil badle. Yehi badlaav strategy hai. Observer newspaper subscription jaisa hai: akhbaar ek baar chhapta hai, aur har subscriber ko copy mil jaati hai, bina press ko unke naam jaane.

Agar `TripQuote` ke andar vehicle ke hisaab se `if` likhoge, to har nayi ride ke liye purani file kholni padegi. Fare ka formula trip ka fixed field nahi hai, balki ek alag plan hai jise aap swap kar sakte ho. Doosri taraf observer hai: ek event aata hai aur kai listeners ko khabar mil jaati hai, bina `drop` ko `InboxNote` ya `BannerNote` ka class naam jaane. Interviewer aksar poochta hai ki teesra listener add karne par `drop` ko edit kyun nahi karna padta. Asli job mein naya fare plan ek nayi class hoti hai, aur naya listener list mein ek `subscribe` call.

## Definition

Behavioral pattern badalne wale kaam ya communication ko ek alag object mein rakhta hai—English mein inhe behavioral patterns kehte hain. Strategy ek aisa slot hai jise aap swap karte ho aur owner ko ek jawab milta hai, jabki observer listeners ki ek list rakhta hai taaki ek event sabko notify kar sake bina koi return value maange.

Chhota example: wahi 4 km trip pehle `bike 30` aur phir `auto 52` print karti hai, jabki ek `drop("Show-12")` `inbox Show-12` aur `banner Show-12` print karta hai.

## How it works

### Plan trip ke andar nahi hai

`FarePlan` `cost(int km)` maangta hai, jismein `BikePlan` `10 + 5 * km` aur `AutoPlan` `20 + 8 * km` return karta hai. `TripQuote` ek `FarePlan` field rakhta hai, `quote(int km)` seedha `plan.cost(km)` call karta hai, aur `setPlan` us field ko swap kar deta hai. `main` mein trip bike plan se shuru hoti hai to `quote(4)` `30` (`10 + 20`) deta hai, aur usi trip par `setPlan(new AutoPlan())` karne ke baad `quote(4)` `52` (`20 + 32`) deta hai.

Fare ke numbers trip par isliye nahi rakhe jaate kyunki vehicle badalta hai par trip wahi rehti hai. Agar `10` aur `5` trip ke fields mein bhi hon aur plan ki body mein bhi, to rate badalne par do jagah edit karna padega aur dono aapas mein mismatch ho sakte hain. Plan formula ka maalik hai, jabki trip sirf kilometre pass karke result leti hai.

Har vehicle ke liye `TripQuote` ka subclass banana galat approach hai, kyunki har subclass trip ka baaki data (jaise distance ya rider) har fare rule ke saath duplicate karega. Strategy mein ek hi `TripQuote` object rehta hai aur `setPlan` se sirf rule badalta hai—naya vehicle aane par bas `FarePlan` implement karne wali ek nayi class banti hai aur `quote` ka code bilkul nahi khulta.

### Ek drop, list ke order mein

`FanNote` `onDrop(String show)` maangta hai, jahan `InboxNote` `"inbox "` aur `BannerNote` `"banner "` ke saath show print karta hai. `ShowCatalog` ek `List<FanNote>` rakhta hai, `subscribe` se listener jodta hai, aur `drop` list par loop chalakar har fan ka `onDrop` call karta hai. `main` pehle inbox aur phir banner subscribe karta hai, isliye `drop("Show-12")` par pehle `inbox Show-12` aur phir `banner Show-12` print hota hai.

Output ka order wahi rehta hai jis order mein `subscribe` hua: `ArrayList` insertion order preserve rakhti hai, jabki `HashSet` fixed order ki guarantee nahi deta. Teesra listener jodne ke liye bas `subscribe` call karna hota hai—`drop` ki body mein kisi concrete class ka naam nahi hai aur woh na to `InboxNote` ko `new` karta hai na `BannerNote` ko. Har listener ek doosre ko call kiye bina alag-alag wahi show id sun leta hai.

Dhyan dein ki `drop` koi return value collect nahi karta kyunki `onDrop` `void` hai. Catalog ko bas itna pata hai ki har listener ko call gaya, yeh nahi ki usne kya kiya. Agar aapko koi value wapas chahiye to strategy use karo; agar sabko notification bhejni ho to observer use karo.

### Ek slot ya poori list

Strategy mein ek hi collaborator hota hai jise aap replace karte ho, kyunki trip ko ek fare chahiye, do plans ka average nahi. Observer mein kai collaborators hote hain, kyunki har subscriber ko wahi show drop pahunchana hota hai. Galat pattern chunne par ulta problem hota hai: fare ke liye list rakhoge to `quote` ko chunna padega ki kaun sa plan chale, aur drop ke liye sirf ek listener rakhoge to banner ko khabar hi nahi milegi.

Fare ke numbers ko trip aur plan dono jagah mat rakho, aur na hi `drop` ke andar `inbox.onDrop` aur `banner.onDrop` jaise concrete calls likho. Aisa karne se `drop` un classes ke naam par depend ho jaayega, aur har naya listener `subscribe` ke bajaye `drop` ko edit karwayega.

| | Strategy | Observer |
| --- | --- | --- |
| Kya hai | Ek replace hone wala plan | Listeners ki list, ek event |
| Syntax | `setPlan` aur `plan.cost(km)` | `subscribe` aur `drop` ka loop |
| Kab use karo | Trip ko ek number chahiye | Har subscriber ko wahi id chahiye |
| Speed ya memory | Ek call | List ke size jitni calls |
| Common pitfall | Fare number trip mein bhi rakhna | `drop` mein concrete class ka naam |

Ek jawab chahiye to strategy chuno. Sabko khabar deni ho to observer chuno. Dono owner ko switch se bachate hain, lekin slot aur list alag hain.

### Yeh do patterns kahan fail hote hain

Observer ka ek chup-chaap failure hai: pehla listener throw kare, to loop ruk jaata hai aur uske baad wale listeners ko event kabhi milta hi nahi. Sample mein throw karne wala inbox banner ko chup chhod dega, aur `drop` exception ko aise batayega jaise poora drop fail ho gaya ho. Jaan-boojh kar faisla karo: ya to ek kharab listener poora event fail kare, ya har listener par catch karke likho ki kaun fail hua. Exception ko chup-chaap nigalna sabse bura hai, kyunki event delivered lagta hai jab woh hua hi nahi.

Listeners leak bhi karte hain. Har `subscribe` listener object ko list mein zinda rakhta hai, isliye jo screen subscribe karke kabhi unsubscribe nahi karti woh memory mein rehti hai aur woh events paati rehti hai jo woh ab dikhati hi nahi. Lambi umar wale catalogs ko unsubscribe ka rasta chahiye, ya aise listeners chahiye jinki umar catalog jitni hi ho. Duplicate subscribe iska chhota bhai hai: wahi listener do baar judne par do baar print karta hai, isliye add par rok lagao agar aapke case mein yeh bug hoga.

Kab na use karein: do fare rules jo kabhi badalte nahi aur ek jagah chune jaate hain, woh saada `if` reh sakte hain, aur unke liye strategy classes sirf rasm hain. Strategy tab keemat deti hai jab plans aate rahein ya plan runtime par badalna pade. Observer tab keemat deta hai jab listeners aate-jaate rahein. Agar wahi do listeners hamesha usi order mein call hote hain, to do seedhi calls use list aur loop se zyada saaf kehti hain. Jo extensibility kabhi use hi na ho woh sirf padhne ke liye zyada code hai.

## Example

Wahi trip, 4 km. Bike plan ke baad auto plan. Dono lines kya hongi? Output se pehle guess karo.

```java FareStrategy.java run
interface FarePlan {
    int cost(int km);
}

class BikePlan implements FarePlan {
    public int cost(int km) {
        return 10 + 5 * km;
    }
}

class AutoPlan implements FarePlan {
    public int cost(int km) {
        return 20 + 8 * km;
    }
}

class TripQuote {
    private FarePlan plan;

    TripQuote(FarePlan plan) {
        this.plan = plan;
    }

    void setPlan(FarePlan plan) {
        this.plan = plan;
    }

    int quote(int km) {
        return plan.cost(km);
    }
}

public class FareStrategy {
    public static void main(String[] args) {
        // Strategy swaps the fare plan for the same 4 km trip.
        TripQuote trip = new TripQuote(new BikePlan());
        System.out.println("bike " + trip.quote(4));
        trip.setPlan(new AutoPlan());
        System.out.println("auto " + trip.quote(4));
    }
}
```

**Expected output**

```output
bike 30
auto 52
```

Pehli line bike plan hai. `10 + 5 * 4` `30` hai. `setPlan` trip ko auto plan de deta hai. Doosri line `20 + 8 * 4` `52` hai. Trip object wahi hai. Kilometre wahi `4` hain. Jo badla, woh `plan` field hai.

Ab ek show id. Inbox pehle subscribe hota hai, banner baad mein. Dono lines kya hongi? Output se pehle guess karo.

```java ShowAlert.java run
interface FanNote {
    void onDrop(String show);
}

class InboxNote implements FanNote {
    public void onDrop(String show) {
        System.out.println("inbox " + show);
    }
}

class BannerNote implements FanNote {
    public void onDrop(String show) {
        System.out.println("banner " + show);
    }
}

class ShowCatalog {
    private final java.util.List<FanNote> fans = new java.util.ArrayList<>();

    void subscribe(FanNote fan) {
        fans.add(fan);
    }

    void drop(String show) {
        for (FanNote fan : fans) {
            fan.onDrop(show);
        }
    }
}

public class ShowAlert {
    public static void main(String[] args) {
        // Observer: one drop notifies every subscriber, in subscribe order.
        ShowCatalog catalog = new ShowCatalog();
        catalog.subscribe(new InboxNote());
        catalog.subscribe(new BannerNote());
        catalog.drop("Show-12");
    }
}
```

**Expected output**

```output
inbox Show-12
banner Show-12
```

`drop` list ke pehle fan ko `Show-12` deta hai. Woh inbox hai, isliye `inbox Show-12`. Doosra fan banner hai, isliye `banner Show-12`. Dono ne wahi string suni. Kisi ne doosre ko call nahi kiya. Order `subscribe` ka order hai.

Khud try karo. Trip bike plan pe hi rahe aur `quote(2)` ho. Number kya hai?

:::answer
`20`. `10 + 5 * 2` `20` hai. `setPlan` nahi hua, isliye auto ka `20 + 8 * km` nahi chalta. Trip khud formula nahi rakhta. Number us plan se aata hai jo field mein pada hai.
:::

## Common mistakes

- `quote` ke andar bike aur auto ka `if` likhna.
- Fare ke `10` aur `5` trip ke field mein bhi rakhna aur plan mein bhi.
- `drop` ko `InboxNote` aur `BannerNote` ka concrete call sikhana.
- Yeh maan lena ki listeners kisi aur order mein chalenge, jis order mein `subscribe` nahi hua.
- Observer se ek fare number maangna. `onDrop` `void` hai. Number strategy deti hai.

## Summary

- **Strategy.** Ek trip, ek plan slot. `setPlan` rule badalta hai, `quote` nahi.
- **Do fares.** 4 km pe bike `30` hai. Auto `52` hai. Formula plan mein hai.
- **Observer.** `drop` list ke har fan ko wahi id deta hai.
- **Do lines.** `inbox Show-12` pehle hai, `banner Show-12` baad mein, kyunki subscribe usi order mein hua.
- **Naya listener.** Woh `subscribe` se judta hai. `drop` ka loop class ka naam nahi jaanta.

Agla chapter Requirement se classes hai, jahan sentence ke nouns class bante hain aur verbs method.

## Practice

1. Trip bike plan par hai aur aap `quote(6)` karte ho, phir `setPlan(new AutoPlan())` karke `quote(6)` phir karte ho. Do numbers kya hain?

:::answer
Pehle `40`, `10 + 5 * 6` se, phir `68`, `20 + 8 * 6` se. Trip object aur distance kabhi badle hi nahi. Sirf slot ke andar ka plan object badla, isliye wahi `quote` call doosra formula chala gayi.
:::

2. Banner ko inbox se pehle subscribe karoge to print ka order kya hoga, aur `drop` kyun nahi badlega?

:::answer
Pehli line `banner Show-12` hogi, doosri `inbox Show-12`. `ArrayList` `add` ka order rakhti hai, aur `drop` usi order mein loop karta hai. `drop` ke andar class ka naam nahi hai, isliye subscribe ka order badalne se method ki body nahi badalti. Sirf list ka sequence badalta hai.
:::

## Interview Q&A

:::qa
Strategy trip ke subclass se kaise alag hai?
---
Subclass har vehicle ke liye nayi trip class banata hai aur trip ka baaki data copy karta hai. Strategy ek `TripQuote` rehne deti hai. `setPlan` sirf `FarePlan` badalta hai. `quote(4)` pehle `30` deta hai, bike plan se. Phir auto plan pe `52`. `quote` ka source dono baar `plan.cost(km)` hai. Naya vehicle nayi plan class hai, trip ka edit nahi.
:::

:::qa
Fare number trip mein kyun nahi rakhte?
---
Formula plan ki body hai. Bike `10 + 5 * km` hai. Auto `20 + 8 * km` hai. Trip sirf kilometre pass karti hai. Agar wahi numbers trip ke fields bhi hon, ek edit do jagah chahiye aur dono disagree kar sakte hain. `quote` ko number plan se milta hai. Trip us number ko field mein rakh kar dobara nahi nikalti.
:::

:::qa
drop listeners ke baare mein kya jaanta hai?
---
`drop` `List<FanNote>` pe loop karta hai aur `onDrop(show)` call karta hai. Woh `InboxNote` ya `BannerNote` ka naam nahi jaanta. `main` subscribe karta hai. Is run mein pehle inbox hai, phir banner, isliye lines `inbox Show-12` aur `banner Show-12` hain. Teesra listener `add` hai. `drop` ki body waisi hi rehti hai.
:::

:::qa
Strategy aur observer mein slot aur list ka farak kya hai?
---
Strategy ek collaborator rakhti hai aur use replace karti hai. Trip ko ek fare number chahiye, isliye `quote` ek `cost` call hai. Observer kai collaborators rakhta hai aur sabko wahi id deta hai. `onDrop` `void` hai, koi return collect nahi hota. Fare ke liye list rakhoge to chunna padega kaun sa plan chale. Ek hi listener rakhoge to doosra subscriber kabhi nahi sunega.
:::

**Interview mein bolo:** Strategy ek jawab ke liye ek plan badalti hai, aur observer kai listeners ko khabar deta hai, lekin throw karne wala ya leak hua listener sabke liye event tod sakta hai.

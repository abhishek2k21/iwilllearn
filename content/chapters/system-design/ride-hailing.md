---
title: Ride hailing
slug: ride-hailing
section: system-design
description: "100,000 drivers har 4 seconds mein ping karein to 25,000 location writes/s bante hain; geo-index paas ke drivers dhoondhta hai, phir atomic claim ek car deta hai."
tags: [dispatch, geohash, surge, eta]
code: java
interview:
  prompt: "A city has 100,000 drivers and riders need the nearest car fast. In 90 seconds: how do location updates, geo-search and assignment work without double-booking a driver?"
  junior: "Store every driver ping in the database, query all drivers, sort by straight-line distance and assign the closest available one to the rider."
  senior: "Keep only the latest location in an in-memory geo-index with neighbour-cell search, then rank candidates by road ETA, not straight-line distance. Pings every 4 seconds are 25,000 writes/s against about 120 ride requests/s at peak, and storing every ping would be about 216 GB a day, so expire locations after roughly 15 seconds and persist trip events instead. Expand the search radius in steps to trade pickup distance against match speed, and claim the driver with one atomic conditional update plus a 15-second offer TTL so two riders cannot win the same car."
---

## Why it matters

Ride hailing ko seconds mein jawab dena hai: is rider ko kaun sa paas wala driver mile? Locations turant purani hoti hain, aur do riders ek hi car chaah sakte hain. Asli job mein yeh cab, delivery dispatch aur paas ki dukaan khojne mein dikhta hai.

## Definition

Shehar ke nakse ko chaukoron mein baante hue taxi stand ke dispatcher ko socho. Drivers har kuch seconds mein apna chaukor radio par batate hain, isliye rider call kare to dispatcher sirf rider ke chaukor aur uske aas-paas ke chaukor dekhta hai, poora shehar nahi. Ride hailing geo-index se wahi karta hai: har driver ki taza location ek map cell mein rakhta hai, paas ke cells mein candidates dhoondhta hai, unhe rank karta hai, aur ek driver ko atomically claim karta hai taaki doosra rider wahi car na le le. Is chapter mein 100,000 drivers har 4 seconds mein location ping bhejte hain.

### Pehle requirements

Functional: drivers location aur availability batayein, riders price aur pickup time ke saath trip maangein, system ek driver match kare, dono trip track karein. Non-functional: seconds mein match, taza locations, ek driver ko ek samay par ek hi trip, shehar ke hisaab se alagav, aur kam se kam location history. Tazgi aur sahi assignment perfect optimality se zyada zaroori hain.

### Estimation, math ke saath

Maan lo ek bade shehar mein 100,000 active drivers aur roz 1 million ride requests hain.

| Item | Math | Result |
| --- | --- | --- |
| Location writes | 100,000 drivers / 4 s | 25,000 writes/s |
| Location bandwidth | 25,000 × lagbhag 100 bytes | lagbhag 2.5 MB/s |
| Roz ke raw pings | 2.5 MB/s × 86,400 s | sab rakhe to lagbhag 216 GB/day |
| Ride requests | 1,000,000 / 86,400 s | lagbhag 12/s average |
| Peak ride requests | 10 × average | lagbhag 120/s |

Location writes requests se kahin zyada hain: 25,000/s, peak requests lagbhag 120/s ke muqable. Taza location ko chhoti expiry ke saath memory mein rakho; trip events rakho, har ping nahi, jo roz lagbhag 216 GB ban jaayega. Parked driver dheere ping kare, trip par tez.

### Geo-index: geohash, quadtree, S2 aur H3

Geo-index latitude aur longitude ko cell ID mein badalta hai taaki paas ke drivers ek hi key par mil jaayein. Khojne ka matlab hai rider ka cell aur uske padosi cells padhna, kyunki cell ki sarhad ke just paar wala driver sabse paas ho sakta hai.

| Index | Naksa kaise baantta hai | Taakat | Dhyaan do |
| --- | --- | --- | --- |
| Geohash | Latitude/longitude bits ko mila kar string; lamba prefix, chhota cell | Simple, kai stores mein prefix search | Cells aayat hote hain; kinaron par padosiyon ka dhyaan |
| Quadtree | Chaukor ko chaar mein baanto, jahan drivers ghane hon wahan phir baanto | Density ke hisaab se badalta hai: shehar ke beech chhote cells, bahar bade | Drivers ke chalne par tree sambhalna padta hai |
| S2 / H3 | Zameen par tay cells ka grid, S2 chaukor, H3 hexagons | Ek jaise cells, achha padosi math, cell se shard | Library aur cell-size ke choices seekhne padte hain |

Koi bhi index interview mein chalega agar aap padosi search samjhao aur cell size pickup radius ke paas rakho, ghane shehar mein lagbhag 1 se 3 km. Location store ko shehar ya cell se shard karo. Lagbhag 15 seconds se purani location gayi hui samjho, taaki riders ko bhoot drivers na milein.

### Matching: radius badhana aur atomic claim

Rounds mein match karo: 1 km, phir 2 km, phir 4 km. Radius dugna karne se lagbhag chaar guna area khoja jaata hai, isliye candidates aur pickup time saath-saath badhte hain. Radius ya ETA par cap lagao; car na mile to rider ko imaandaari se batao.

Candidates ko rank karo, phir ek ko atomically claim karo: `UPDATE drivers SET status = 'OFFERED' WHERE driver_id = ? AND status = 'AVAILABLE'`. Ek rider jeetega; haarne wala agla candidate try karega. Offers 15 seconds mein expire hote hain agar driver dhyaan na de. Requests ko kuch seconds batch karne se overall matches behtar ho sakte hain, lekin har rider ko utna intezaar karna padega.

### ETA dispatch nahi hai

ETA sadak se rider tak ka samay hai, traffic ke saath; nakse par sabse paas wala driver nadi ke paar ho sakta hai. Dispatch tay karta hai ki trip kisko mile, ETA, accept karne ki sambhavna, fairness, disha aur aage ki supply ko taul kar. Bachav yogya ETA range dikhao aur use update karte raho.

### Surge pricing, imaandaari se

Jab requests drivers se kahin zyada hon, surge fare ko guna kar deta hai: kuch riders rukte hain, zyada drivers us ilaake ki taraf aate hain. Har ilaake ki demand aur supply naapo, multiplier ko smooth aur cap karo, confirm karne se pehle poori keemat dikhao, aur use us booking ke liye lock kar do.

Surge turant drivers paida nahi kar sakta aur padosi cells se drivers kheench leta hai. Wajah, expected wait aur normal fare dikhao; har multiplier ka audit log rakho.

### Trade-offs

| Choice | Fayda | Keemat | Kab chuno |
| --- | --- | --- | --- |
| Har 4 s ping | Taza locations, behtar matches | Hamare scale par 25,000 writes/s | Demand ke paas ya trip par drivers |
| Har 15 s ping | Bahut kam writes | Purani positions, kharab ETA | Parked ya kam-demand drivers |
| Pehle chhota radius | Chhote pickups | Zyada rounds, supply kam ho to dheera match | Ghani shehar supply |
| Ek saath bada radius | Tez match | Lambe pickups, door se drivers kheenche jaate hain | Kam supply wale ilaake, der raat |
| Greedy nearest match | Simple, tez jawab | Ilaake aur drivers bhooke reh sakte hain | Default shuruaat |
| Batched matching | Behtar overall assignment | Har rider batch ka intezaar karta hai | Bahut ghani demand |
| Surge pricing | Demand aur supply santulan | Rider ka gussa, fairness ke sawaal | Cap, pehle keemat aur audit log ke saath |

### Failure modes aur ilaaj

- Purane ya bhoot drivers: bina ping ke lagbhag 15 seconds mein locations expire hoti hain, aur fail offer driver ko turant candidates se hata deta hai.
- Do riders, ek driver: atomic claim ek ko jeetne deta hai; doosra bina error dekhe agle candidate se match hota hai.
- Driver offer ko nazarandaaz kare: 15-second offer TTL expire hota hai aur matching aage badhti hai; baar-baar nazarandaaz karne se us driver ki priority ya availability kam karo.
- Stadium par hot cell: per cell shard aur rate-limit karo, requests queue karo, radius kadam-kadam badhao.
- Ek shehar mein location store fail ho: matching kuch seconds ke liye aakhri jaani positions par chalti hai, phir us shehar mein naye matches rukte hain jabki doosre shehar chalte rehte hain; chal rahi trips driver aur rider apps se jaari rehti hain.
- GPS spoofing ya uchhalti locations: pings ke beech speed check karo, namumkin uchhaal ignore karo, aur baar-baar aisa karne wale accounts ko flag karo.
- Surge ka feedback loop: smoothing, caps aur per-area windows multiplier ko dolne aur padosi ilaake khaali karne se rokte hain.

## Example

Rider trip maangta hai. Service paas ke cells padhti hai, available drivers ko ETA se rank karti hai, sabse achhe ko atomically claim karti hai, aur driver ke paas accept karne ke 15 seconds hote hain.

:::diagram
title: Geo-index search, phir atomic claim
caption: Drivers har 4 seconds mein geo cells mein location ping karte hain. Ride request paas ke cells khojti hai, drivers ko ETA se rank karti hai, aur 15-second offer ke saath ek driver ko atomically claim karti hai.
lane: driver apps | location store | dispatch
lane: rider app | dispatch
lane: dispatch | trip db
:::

```http
POST /v1/rides HTTP/1.1
Host: api.example.com
Content-Type: application/json

{ "riderId": "rdr_501", "pickup": { "lat": 12.9716, "lon": 77.5946 } }
```

```sql illustrative
-- Atomic claim: exactly one rider wins this driver
UPDATE drivers
SET status = 'OFFERED', current_ride_id = 'ride_9910',
    offer_expires_at = now() + interval '15 seconds'
WHERE driver_id = 'drv_108' AND status = 'AVAILABLE'
RETURNING driver_id;
-- 0 rows means another rider claimed the driver first
```

Pehla program ek samtal grid par chhota sa geo-index hai. Positions shehar ke kone se purab (x) aur uttar (y) kilometres mein hain, cells 2 km ke chaukor hain, aur search rider ka cell aur uske aath padosi padhti hai.

```java GeoCells.java run
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class GeoCells {
    // Driver positions in km; cell size is 2 km
    record Driver(String id, double x, double y) {}

    static String cellOf(double x, double y) {
        return (int) (x / 2) + "," + (int) (y / 2);
    }

    public static void main(String[] args) {
        List<Driver> drivers = List.of(
            new Driver("d1", 5.2, 5.1),
            new Driver("d2", 6.5, 5.8),
            new Driver("d3", 3.9, 6.1),
            new Driver("d4", 15.0, 15.0));
        Map<String, List<Driver>> index = new HashMap<>();
        for (Driver d : drivers) {
            index.computeIfAbsent(cellOf(d.x(), d.y()),
                k -> new ArrayList<>()).add(d);
        }

        double riderX = 5.0, riderY = 5.0;
        int cellX = (int) (riderX / 2), cellY = (int) (riderY / 2);
        System.out.println("rider cell " + cellX + "," + cellY);
        int found = 0;
        for (int dx = -1; dx <= 1; dx++) {
            for (int dy = -1; dy <= 1; dy++) {
                List<Driver> inCell = index.getOrDefault(
                    (cellX + dx) + "," + (cellY + dy), List.of());
                for (Driver d : inCell) {
                    double dist = Math.hypot(d.x() - riderX, d.y() - riderY);
                    System.out.printf("%s at %.2f km%n", d.id(), dist);
                    found++;
                }
            }
        }
        System.out.println("candidates: " + found + " of " + drivers.size());
    }
}
```

**Expected output**

```output
rider cell 2,2
d3 at 1.56 km
d1 at 0.22 km
d2 at 1.70 km
candidates: 3 of 4
```

Doosra program drivers ko seedhi doori ki jagah ETA se rank karta hai, ek driver ko claim karta hai, aur capped surge fare nikaalta hai.

```java DispatchClaim.java run
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public class DispatchClaim {
    // etaMinutes is road time; distanceKm is straight-line distance
    record Driver(String id, double distanceKm, int etaMinutes,
                  boolean available) {}

    public static void main(String[] args) {
        List<Driver> drivers = new ArrayList<>(List.of(
            new Driver("nearRiver", 0.5, 11, true),
            new Driver("sameRoad", 1.4, 4, true),
            new Driver("busyOne", 0.9, 3, false)));
        drivers.sort(Comparator.comparingInt(Driver::etaMinutes));

        String claimed = null;
        for (Driver d : drivers) {
            if (d.available()) {
                claimed = d.id();
                System.out.println("offered to " + d.id()
                    + ", eta " + d.etaMinutes() + " min");
                break;
            }
            System.out.println(d.id() + " not available, skipped");
        }
        System.out.println("claimed: " + claimed);

        int requests = 90, freeDrivers = 30;
        double surge = Math.min(2.5, 1.0 + (double) requests / freeDrivers / 2);
        long baseFareMinor = 20000;
        long fareMinor = Math.round(baseFareMinor * surge);
        System.out.printf("surge %.2fx, fare %d paise%n", surge, fareMinor);
    }
}
```

**Expected output**

```output
busyOne not available, skipped
offered to sameRoad, eta 4 min
claimed: sameRoad
surge 2.50x, fare 50000 paise
```

Asal system mein availability check aur claim ek conditional update hote hain, upar wale SQL jaise, kyunki do dispatchers ek hi pal mein ek hi driver ko pehle rank kar sakte hain.

## Dry run

Rider (5, 5) cell 2,2 mein hai. d1 usi cell mein 0.22 km par hai; cell 3,2 mein d2 aur cell 1,3 mein d3 padosi hain, 1.70 km aur 1.56 km par mile. Cell 7,7 mein d4 kabhi padha hi nahi gaya: poore shehar ki jagah 3 candidates check hue.

`DispatchClaim` mein ETA se sort karne par busyOne 3 minute ke saath pehle aata hai, lekin woh driver available nahi hai, isliye dispatch use chhod deta hai. SameRoad, 1.4 km door aur 4-minute ETA ke saath, nearRiver ko hara deta hai jo sirf 0.5 km door hai lekin sadak se 11 minute leta hai. Surge ke liye, 30 free drivers ke muqable 90 requests se 1 + 3 / 2 = 2.5 banta hai, bilkul cap par, isliye ₹200.00 ka base fare 50,000 paise, matlab ₹500.00, ho jaata hai, rider ko confirm karne se pehle dikhaya gaya.

## Common mistakes

- Geo-index aur padosi cells ki jagah har request par shehar ke har driver ko scan karna.
- Sirf rider ka apna cell khojna aur sarhad ke paar wale sabse paas driver ko chook jaana.
- Sadak ETA ki jagah seedhi doori se rank karna.
- App mein availability check karke phir likhna, jisse do riders ek driver claim kar lein.
- Har location ping ko location store mein expire karne ki jagah trip database mein hamesha rakhna.
- Bina TTL ke offers, jisse nazarandaaz offer driver ko lock karke rider ko atka de.
- Bina cap, pehle keemat ya audit log ke surge pricing, phir use fair kehna.

## Summary

- Location traffic sabse bada hai: 100,000 drivers har 4 seconds mein ping karein to 25,000 writes/s, lagbhag 2.5 MB/s, peak par lagbhag 120 ride requests/s ke muqable.
- Geo-index, geohash, quadtree, S2 ya H3, shehar ko paas ke cells tak seemit karta hai; padosi hamesha khojo aur purani locations lagbhag 15 seconds mein expire karo.
- Badhte radius rounds mein match karo, 1 km, 2 km, 4 km, aur ek driver ko atomic conditional update aur 15-second offer TTL ke saath claim karo.
- ETA rider tak sadak ka samay hai; dispatch assignment ka faisla hai jo accept, fairness aur supply bhi taulta hai.
- Surge pricing ko smoothing, cap, pehle dikhayi lock keemat aur audit log chahiye, aur woh phir bhi turant drivers nahi bana sakta.

Agla chapter ticket booking hai, jahan wahi atomic claim chalti car ki jagah tay seat ki hifazat karta hai.

## Practice

1. Ek shehar mein 240,000 active drivers har 5 seconds mein ping karte hain, har ping lagbhag 100 bytes ka hai. Location writes per second aur bandwidth ka andaza lagao. Parked drivers har 20 seconds mein ping karein aur aadhe drivers parked hon to kya badlega?

:::answer
Writes: 240,000 / 5 = 48,000 writes/s. Bandwidth: 48,000 × 100 bytes = 4.8 MB/s. Aadhe parked hon to: 120,000 chalte drivers har 5 s mein 24,000 writes/s dete hain, aur 120,000 parked drivers har 20 s mein 6,000 writes/s dete hain. Kul 30,000 writes/s, lagbhag 3.0 MB/s, parked drivers ki purani locations ki keemat par.
:::

2. Matching 1 km radius se shuru hokar 2 km, phir 4 km tak dugna hota hai. Drivers barabar faile hon to har kadam lagbhag kitne guna area, aur isliye candidates, khojta hai? Seedha 4 km se kyun nahi shuru karte?

:::answer
Area radius ke varg ke saath badhta hai, isliye 2 km lagbhag 4 guna aur 4 km lagbhag 16 guna area khojta hai. Seedha 4 km se match tez hoga lekin aksar door wala driver lambe pickup ke saath milega aur doosre ilaakon se supply kheenchega. Chhota shuru karna chhote pickups ko pehle rakhta hai aur supply asal mein na ho tabhi badhta hai.
:::

3. Ek ilaake mein 40 requests aur 40 free drivers hain, base fare ₹300.00 hai, aur example wala surge rule hai: multiplier = min(2.5, 1 + requests / freeDrivers / 2). Multiplier aur fare nikaalo. Phir requests 200 ho jaayein, drivers wahi rahein: kitna lagega, aur rider ko kya dikhna chahiye?

:::answer
Pehla case: requests / freeDrivers = 1 hai, isliye multiplier 1 + 0.5 = 1.5 hai, cap ke neeche. Fare 30,000 × 1.5 = 45,000 paise, ₹450.00 hai. Doosra case: 200 / 40 = 5 hai, isliye 1 + 2.5 = 3.5, cap 2.5 par. Fare 30,000 × 2.5 = 75,000 paise, ₹750.00 hai. Rider ko poora ₹750.00 dikhna chahiye, ho sake to normal fare aur wajah ke saath, confirm karne se pehle, aur woh keemat booking ke liye lock rehti hai.
:::

## Interview Q&A

:::qa
Poora shehar scan kiye bina paas ke drivers kaise dhoondhoge?
---
Taza locations ko geo-index mein rakho, geohash, quadtree, S2 ya H3. Rider ka cell aur padosi padho, road ETA se rank karo, bina ping ke lagbhag 15 seconds mein locations expire karo.
:::

:::qa
Ride hailing mein sabse bada load kya hai, aur use kaise sambhaloge?
---
Location updates: 100,000 drivers har 4 seconds mein 25,000 writes/s dete hain, peak par lagbhag 120 requests/s se kahin zyada. Taza location memory mein rakho, shehar ya cell se shard karo; trip events rakho, har ping nahi.
:::

:::qa
Do riders ko ek hi driver milne se kaise rokoge?
---
Driver ko ek atomic conditional update se claim karo jo sirf available hote hue safal ho. Ek rider jeetega, doosra agla candidate try karega. Offers nazarandaaz hon to 15 seconds mein expire ho jaate hain.
:::

:::qa
Matching radius badhana kaise kaam karta hai?
---
Chhota shuru karo, lagbhag 1 km, chhote pickups ke liye, aur koi accept na kare to 2 km phir 4 km karo. Har dugna lagbhag chaar guna area khojta hai. Radius ya ETA cap karo aur car na ho to imaandaari se batao.
:::

:::qa
ETA aur dispatch mein kya farak hai?
---
ETA traffic ke saath sadak se rider tak ka samay hai; seedhi doori nadiyon aur banti sadkon par dhokha deti hai. Dispatch assignment ka faisla hai: ETA ke saath accept ki sambhavna, driver fairness aur aage ki supply taulta hai.
:::

:::qa
Surge pricing zimmedaari se kaise design karoge?
---
Har ilaake ki demand aur supply taza window mein naapo, multiplier smooth aur cap karo, rider ke confirm karne se pehle poori keemat dikhao aur use booking ke liye lock karo. Har trip par multiplier log karo. Surge demand santulan karta hai aur drivers kheenchta hai, lekin turant drivers nahi bana sakta, isliye wajah aur normal fare dikhne chahiyein.
:::

## Problems

Geospatial indexes, conditional updates aur locks par official references:

1. [Redis Geospatial Indexes](https://redis.io/docs/latest/develop/data-types/geospatial/)
2. [Redis Distributed Locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
3. [PostgreSQL UPDATE](https://www.postgresql.org/docs/current/dml-update.html)
4. [PostgreSQL Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
5. [AWS DynamoDB Conditional Writes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/WorkingWithItems.html#WorkingWithItems.ConditionalUpdate)
6. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

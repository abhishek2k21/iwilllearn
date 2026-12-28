---
title: Ride hailing
slug: ride-hailing
section: system-design
description: "100,000 drivers pinging every 4 seconds is 25,000 location writes/s; a geo-index finds nearby drivers, then an atomic claim assigns one car."
tags: [dispatch, geohash, surge, eta]
code: java
interview:
  prompt: "A city has 100,000 drivers and riders need the nearest car fast. In 90 seconds: how do location updates, geo-search and assignment work without double-booking a driver?"
  junior: "Store every driver ping in the database, query all drivers, sort by straight-line distance and assign the closest available one to the rider."
  senior: "Keep only the latest location in an in-memory geo-index with neighbour-cell search, then rank candidates by road ETA, not straight-line distance. Pings every 4 seconds are 25,000 writes/s against about 120 ride requests/s at peak, and storing every ping would be about 216 GB a day, so expire locations after roughly 15 seconds and persist trip events instead. Expand the search radius in steps to trade pickup distance against match speed, and claim the driver with one atomic conditional update plus a 15-second offer TTL so two riders cannot win the same car."
---

## Why it matters

Ride hailing must answer one question in seconds: which nearby driver should get this rider? Drivers move constantly, so their locations are stale the moment they are stored. Two riders can also want the same car at the same moment. Where you'll see this in a real job: cab and delivery dispatch, nearby-store search, and any system that matches moving supply to waiting demand.

## Definition

Think of a taxi stand dispatcher with a city map divided into squares. Drivers radio in their square every few seconds, so when a rider calls, the dispatcher looks only at the rider's square and the squares around it, not the whole city. Ride hailing does the same with a geo-index: it stores each driver's latest location in a map cell, searches nearby cells for candidates, ranks them, and atomically claims one driver so no second rider gets the same car. In this chapter 100,000 drivers send a location ping every 4 seconds.

### Requirements first

Functional: drivers report location and availability, riders request trips with price and pickup time, system matches one driver, both track the trip. Non-functional: match in seconds, fresh locations, one trip per driver, city-level isolation, minimal location history.

### Estimation, with the math shown

Assume one large city with 100,000 active drivers and 1 million ride requests a day.

| Item | Math | Result |
| --- | --- | --- |
| Location writes | 100,000 drivers / 4 s | 25,000 writes/s |
| Location bandwidth | 25,000 × about 100 bytes | about 2.5 MB/s |
| Raw pings per day | 2.5 MB/s × 86,400 s | about 216 GB/day if all stored |
| Ride requests | 1,000,000 / 86,400 s | about 12/s average |
| Peak ride requests | 10 × average | about 120/s |

Location writes dwarf requests: 25,000/s against about 120/s at peak. Keep latest location in memory with short expiry; persist trip events, not every ping (about 216 GB a day). Ping slower when parked, faster on a trip.

### Geo-index: geohash, quadtree, S2 and H3

A geo-index turns latitude and longitude into a cell ID so nearby drivers share a key you can look up. Searching means reading the rider's cell plus its neighbours, because a driver just across a cell border may be the closest.

| Index | How it divides the map | Strength | Watch out for |
| --- | --- | --- | --- |
| Geohash | Latitude/longitude bits interleaved into a string; longer prefix, smaller cell | Simple, prefix search in many stores | Cells are rectangles; neighbours need care at edges |
| Quadtree | Square split into four, again where drivers are dense | Adapts to density: small cells downtown, large outside | Tree must be maintained as drivers move |
| S2 / H3 | Fixed grid of cells over the earth, S2 squares, H3 hexagons | Uniform cells, good neighbour math, shard by cell | Library and cell-size choices to learn |

Any index works if you explain neighbour search and pick cell size near pickup radius, roughly 1 to 3 km. Shard by city or cell. Locations older than about 15 seconds are gone, so no ghost matches.

### Matching: radius expansion and the atomic claim

Match in rounds: 1 km, 2 km, then 4 km. Doubling radius searches about four times the area, so candidates and pickup times grow together. Cap radius or ETA; tell the rider honestly when no car is coming.

Rank candidates, then claim one atomically: `UPDATE drivers SET status = 'OFFERED' WHERE driver_id = ? AND status = 'AVAILABLE'`. One rider wins; the loser tries the next candidate. Offers expire in 15 seconds. Batching can improve matches, at the cost of rider wait.

### ETA is not dispatch

ETA is road time to the rider, with traffic; the map-closest driver may be across a river. Dispatch decides who gets the trip, weighing ETA, acceptance, fairness, direction, and future supply. Show a defensible ETA range.

### Surge pricing, honestly

When requests far exceed drivers, surge multiplies the fare: some riders wait, more drivers head to the area. Compute demand and supply per area, smooth and cap the multiplier, show full price first, lock it for the booking.

Surge cannot create drivers instantly and pulls them from neighbouring cells. Show reason, expected wait, and normal fare; audit-log every multiplier.

### Trade-offs

| Choice | Gain | Cost | Pick when |
| --- | --- | --- | --- |
| Ping every 4 s | Fresh locations, better matches | 25,000 writes/s at our scale | Drivers near demand or on a trip |
| Ping every 15 s | Far fewer writes | Stale positions, worse ETA | Parked or low-demand drivers |
| Small search radius first | Short pickups | More rounds, slower match when supply is thin | Dense city supply |
| Large radius at once | Faster match | Long pickups, drivers pulled from far away | Sparse areas, late night |
| Greedy nearest match | Simple, fast answer | Can starve areas and drivers | Default starting point |
| Batched matching | Better overall assignment | Every rider waits for the batch | Very dense demand |
| Surge pricing | Balances demand and supply | Rider anger, fairness questions | With cap, upfront price, audit log |

### Failure modes and mitigations

- Stale or ghost drivers: locations expire after about 15 seconds without a ping, and a failed offer removes the driver from candidates at once.
- Two riders, one driver: the atomic claim lets one win; the other is matched to the next candidate without seeing an error.
- Driver ignores the offer: the 15-second offer TTL expires and matching moves on; repeated ignores lower that driver's priority or availability.
- Hot cell at a stadium or airport: many riders and drivers share a few cells, so shard and rate-limit per cell, queue requests briefly, and widen the radius in steps instead of scanning the city.
- Location store failure in one city: matching degrades to last known positions for seconds, then pauses new matches in that city while other cities keep working; trips already running continue from driver and rider apps.
- GPS spoofing or jumping locations: sanity-check speed between pings, ignore impossible jumps, and flag accounts that repeatedly report them.
- Surge feedback loop: smoothing, caps, and per-area windows stop the multiplier from oscillating and emptying neighbouring areas.

## Example

A rider requests a trip. The service reads nearby cells, ranks available drivers by ETA, claims the best one atomically, and the driver has 15 seconds to accept.

:::diagram
title: Geo-index search, then atomic claim
caption: Drivers ping location into geo cells every 4 seconds. A ride request searches nearby cells, ranks drivers by ETA, and atomically claims one driver with a 15-second offer.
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

The first program is a tiny geo-index on a flat grid. Positions are kilometres east (x) and north (y) of a city corner, cells are 2 km squares, and the search reads the rider's cell plus its eight neighbours.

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

The second program ranks drivers by ETA rather than straight-line distance, claims one driver atomically in effect, and computes a capped surge fare.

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

In a real system the availability check and claim are one conditional update, as in the SQL above, because two dispatchers can rank the same driver first at the same moment.

## Dry run

In `GeoCells`, the rider at (5, 5) is in cell 2,2, since 5 / 2 rounds down to 2. Driver d1 at (5.2, 5.1) is in the same cell, 0.22 km away. Driver d2 at (6.5, 5.8) is in cell 3,2 and d3 at (3.9, 6.1) is in cell 1,3; both are neighbour cells, so the 3 by 3 search finds them at 1.70 km and 1.56 km. Driver d4 at (15, 15) is in cell 7,7, far outside the neighbourhood, and is never read. That is the whole point of the index: 3 candidates checked instead of every driver in the city.

In `DispatchClaim`, sorting by ETA puts busyOne first at 3 minutes, but that driver is not available, so dispatch skips them. SameRoad, 1.4 km away with a 4-minute ETA, beats nearRiver, only 0.5 km away but 11 minutes by road. For surge, 90 requests against 30 free drivers gives 1 + 3 / 2 = 2.5, exactly the cap, so the ₹200.00 base fare becomes 50,000 paise, that is ₹500.00, shown to the rider before confirming.

## Common mistakes

- Scanning every driver in the city for each request instead of using a geo-index with neighbour cells.
- Searching only the rider's own cell and missing the closest driver across a border.
- Ranking by straight-line distance instead of road ETA.
- Checking availability in the app and then writing, letting two riders claim one driver.
- Storing every location ping forever in the trip database instead of expiring it in a location store.
- Offers without a TTL, so an ignored offer locks a driver and strands a rider.
- Surge pricing without a cap, upfront price, or audit log, then calling it fair.

## Summary

- Location traffic dominates: 100,000 drivers pinging every 4 seconds is 25,000 writes/s, about 2.5 MB/s, against roughly 120 ride requests/s at peak.
- A geo-index, geohash, quadtree, S2, or H3, narrows the city to nearby cells; always search neighbours and expire stale locations in about 15 seconds.
- Match in widening radius rounds, 1 km, 2 km, 4 km, and claim one driver with an atomic conditional update plus a 15-second offer TTL.
- ETA is road time to the rider; dispatch is the assignment decision that also weighs acceptance, fairness, and supply.
- Surge pricing needs smoothing, a cap, an upfront locked price, and an audit log, and it still cannot create drivers instantly.

Next chapter is ticket booking, where the same atomic claim protects a fixed seat instead of a moving driver.

## Practice

1. A city has 240,000 active drivers pinging every 5 seconds, each ping about 100 bytes. Estimate location writes per second and bandwidth. What changes if parked drivers ping every 20 seconds and half the drivers are parked?

:::answer
Writes: 240,000 / 5 = 48,000 writes/s. Bandwidth: 48,000 × 100 bytes = 4.8 MB/s. With half parked: 120,000 moving drivers ping every 5 s, giving 24,000 writes/s, and 120,000 parked drivers ping every 20 s, giving 6,000 writes/s. Total is 30,000 writes/s, about 3.0 MB/s, at the cost of staler parked-driver locations.
:::

2. Matching starts at 1 km radius and doubles to 2 km, then 4 km. Assuming drivers are spread evenly, roughly how many times more area, and so candidates, does each step search? Why not start at 4 km immediately?

:::answer
Area grows with radius squared, so 2 km searches about 4 times the area of 1 km, and 4 km about 16 times. Starting at 4 km would match faster but often assign a far driver with a long pickup, pulling supply from other areas. Starting small prefers short pickups and only widens when nearby supply is truly absent.
:::

3. An area has 40 requests and 40 free drivers, base fare ₹300.00, and the surge rule from the example: multiplier = min(2.5, 1 + requests / freeDrivers / 2). Compute the multiplier and fare. Then requests jump to 200 with the same drivers: what is charged, and what must the rider see?

:::answer
First case: requests / freeDrivers = 1, so the multiplier is 1 + 0.5 = 1.5, under the cap. Fare is 30,000 × 1.5 = 45,000 paise, ₹450.00. Second case: 200 / 40 = 5, so 1 + 2.5 = 3.5, capped at 2.5. Fare is 30,000 × 2.5 = 75,000 paise, ₹750.00. The rider must see the full ₹750.00, ideally beside the normal fare and the reason, before confirming, and that price stays locked for the booking.
:::

## Interview Q&A

:::qa
How do you find nearby drivers without scanning the whole city?
---
I store each driver's latest location in a geo-index keyed by map cell, using geohash, a quadtree, S2, or H3. A request reads the rider's cell plus its neighbours, which catches drivers just across a border, then ranks those candidates by road ETA.
:::

:::qa
What dominates the load in ride hailing, and how do you handle it?
---
Location updates. 100,000 drivers pinging every 4 seconds is 25,000 writes/s, far above roughly 120 ride requests/s at peak.
:::

:::qa
How do you stop two riders getting the same driver?
---
Candidate search does not assign anyone. I claim the chosen driver with one atomic conditional update that succeeds only while the driver is still available, so exactly one rider wins and the other moves to the next candidate.
:::

:::qa
How does matching radius expansion work?
---
I start small, around 1 km, to prefer short pickups, and widen to 2 km then 4 km if nobody accepts. Each doubling searches about four times the area, so candidates grow quickly while pickup times worsen.
:::

:::qa
What is the difference between ETA and dispatch?
---
ETA is how long a driver needs to reach the rider by road, with traffic; straight-line distance misleads across rivers and divided highways. Dispatch is the assignment decision: it weighs ETA with acceptance likelihood, driver fairness, direction, and keeping supply for future riders.
:::

:::qa
How do you design surge pricing responsibly?
---
I compute demand and supply per area over a recent window, smooth the multiplier, cap it, and show the full price before the rider confirms, locked for that booking. I log the multiplier on every trip for audit.
:::

## Problems

Official references on geospatial indexes, conditional updates, and locks:

1. [Redis Geospatial Indexes](https://redis.io/docs/latest/develop/data-types/geospatial/)
2. [Redis Distributed Locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
3. [PostgreSQL UPDATE](https://www.postgresql.org/docs/current/dml-update.html)
4. [PostgreSQL Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
5. [AWS DynamoDB Conditional Writes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/WorkingWithItems.html#WorkingWithItems.ConditionalUpdate)
6. [HTTP Semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

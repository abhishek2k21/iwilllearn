---
title: "Elevator system"
slug: elevator
section: lld
description: "SCAN direction algorithm over a request set, a cabin state machine, and dispatching a hall call to the cheaper of two lifts."
tags: ["elevator", "scan", "queue", "dispatch"]
code: java
template: concept
interview:
  prompt: "A cabin at floor 2 moving up has requests for 5, 1, 4, and 9 in a 0 to 9 building, and later several cabins can answer one hall call. In what order do you stop, and which cabin do you dispatch?"
  junior: "I will keep requests in a queue and serve them in the order they were pressed, so 5, 1, 4, 9. With several cabins, the one with the smallest distance to the call floor should go."
  senior: "Keep pending floors in a sorted set, which also dedupes five presses of floor 4 into one stop, and run a LOOK sweep: serve the nearest requested floor ahead in the current direction and reverse only when nothing is ahead, giving 4, 5, 9, 1 and bounding every wait to one up plus one down pass instead of zigzag or nearest-first starvation. Dispatch by distance plus a penalty for travelling away, since a nearby cabin moving away arrives late, and assign each hall call to exactly one cabin. Validate floors at entry and let the state machine forbid moving with doors open."
---

## Why it matters

A lift that serves requests in the order they arrived will zigzag: floor 2 to 9, back to 1, up to 8, while passengers watch their floor pass by. Real lifts sweep in one direction, stopping on the way, and only turn when nothing is left ahead. Interviewers check two things here: the direction algorithm for one cabin, and the dispatch rule when many cabins can answer one hall call. Get the sweep right and the rest is bookkeeping.

Where you'll see this in a real job: disk scheduling, delivery routes, and printer queues all sweep work in one direction for the same reason.

## Definition

Think of the cabin as a bus on a straight road of floors. The bus keeps driving in its current direction and stops wherever someone is waiting on that side. Only when no stop is left ahead does it turn around. This is the **SCAN algorithm**: serve every request in the current direction, then reverse. A request is just a floor number in a set; the cabin's state is its current floor and direction.

## How it works

### Requirements first

- The building has floors `0` to `9`. A request outside that range is rejected and changes nothing.
- Two kinds of request: a hall call (a person on a floor wants to go up or down) and a cabin call (a person inside presses a floor). Both end as "stop at floor X"; the hall call also carries a desired direction.
- One cabin serves requests by sweeping, not by arrival order.
- With many cabins, a hall call goes to the cabin that can reach it cheapest, counting direction, not only distance.
- The cabin never moves with doors open, and it stops at a requested floor before passing it.

Out of scope: weight limits, emergency mode, and destination-dispatch panels. Name them, park them.

### Classes and the cabin state machine

```text
Building  1 ---- * Elevator
Elevator  floor, direction (UP / DOWN / IDLE), requests (set of floors)
Request   floor, desired direction (for hall calls)
Elevator  addRequest(floor), nextStop(), move()
Dispatcher assign(hallCall) -> elevator
```

| Current state | Event | Next state |
| --- | --- | --- |
| IDLE | Request above | MOVING_UP |
| IDLE | Request below | MOVING_DOWN |
| MOVING_UP | Arrive at requested floor | DOORS_OPEN |
| MOVING_DOWN | Arrive at requested floor | DOORS_OPEN |
| DOORS_OPEN | Doors close, requests above remain | MOVING_UP |
| DOORS_OPEN | Doors close, only requests below | MOVING_DOWN |
| DOORS_OPEN | Doors close, no requests | IDLE |
| MOVING_UP | No request above, some below | MOVING_DOWN (reverse at the topmost request) |

Two details matter. First, direction is derived from state and requests, not stored as a separate string that can disagree with movement. Second, the request collection is a set, not a list: five people pressing floor 4 is one stop, not five. A sorted set also makes "nearest request above" a direct lookup instead of a scan.

### Design flow: the SCAN sweep

Keep requests in a sorted set. To pick the next stop: if moving up, take the smallest requested floor above the current floor; if none, reverse direction and take the largest below. Mirror that for moving down. Remove each floor from the set when the cabin stops there. That is the whole algorithm, and it guarantees every request is served in at most one full sweep up plus one down, so nobody waits forever while the cabin serves newer requests first. That fairness property is called starvation-freedom. Arrival order is also starvation-free, but it zigzags; a naive nearest-first scheme is the one that can starve a far floor, because a steady stream of new nearby calls can keep jumping ahead of it.

A close cousin is LOOK: reverse at the topmost request instead of travelling to the top floor. SCAN in textbooks goes to the end; LOOK turns earlier. The first program implements LOOK-style reversal, which is what most buildings effectively do, and saying which one you implemented earns marks.

### Dispatch: which cabin answers?

Distance alone is a trap. A cabin one floor below you but moving down, full of stops, may reach you much later than a cabin four floors away moving toward you. A simple cost model: cost is distance, plus a penalty when the cabin is moving away from the call floor, because it must finish its sweep and come back. The second program uses a penalty of 6 floors. Real systems tune this with estimated arrival time including planned stops; the shape — distance plus direction penalty — is what the interviewer wants to hear. Also assign each hall call to exactly one cabin, so two cabins do not race to the same person while another floor waits.

### Trade-offs

| | SCAN / LOOK sweep | Arrival order (FIFO) | Nearest request first | Distance-only dispatch |
| --- | --- | --- | --- | --- |
| What it is | Sweep one direction, then reverse | Serve in press order | Always go to closest request | Closest cabin takes the call |
| Syntax | Sorted set + direction | Queue | Scan for min distance | Min `abs(floor - call)` |
| When to use | Normal building traffic | One user, testing | Very light traffic | Idle cabins only |
| Speed or memory | Few direction changes | Many zigzags | Can starve far floors | Ignores direction |
| Common pitfall | Forgetting to reverse when empty ahead | Passing a waiting floor | Far request waits forever | Cabin moving away wins wrongly |

Pick LOOK for one cabin and distance-plus-penalty for dispatch. Both are simple, explainable, and hard to starve.

### Failure modes

| Failure | What breaks | Mitigation |
| --- | --- | --- |
| Request for floor 12 in a 0–9 building | Cabin targets a floor that does not exist | Validate range on entry; reject and change nothing |
| Duplicate requests in a list | Cabin stops five times at floor 4 | Store requests in a set; one floor, one stop |
| Direction stored separately from movement | Cabin says UP while serving below | Derive direction from state and pending requests |
| Two cabins assigned one hall call | One floor waits while two cabins race | Dispatcher assigns each call to exactly one cabin |
| Cabin moves with doors open | Safety failure | State machine has no MOVING transition out of DOORS_OPEN except via doors-closed |
| Nearest-first under steady load | Far floor starves | Sweep algorithm bounds waiting to one up plus one down pass |

### Extensibility, without over-engineering

Express lift skipping floors: a per-cabin set of allowed floors checked at request time. Priority call for a hospital floor: a flag on the request that the sweep checks first. More cabins: the dispatcher already loops over cabins; nothing else changes. What not to build yet: machine-learned traffic prediction. A tuned penalty constant beats a model nobody can explain in the interview.

## Example

One cabin at floor 2, moving up. Requests wait at floors 5, 1, 4, and 9. Guess the stop order before the output. Arrival order would be 5, 1, 4, 9 — the sweep should differ.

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

Read it: floor 12 is rejected before anything moves, and the cabin stays at 2. Moving up from 2, the nearest request above is 4, then 5, then 9. At 9 nothing is left above, so direction reverses and the cabin comes down to 1. Total travel is 2→4→5→9→1, which is 2 + 1 + 4 + 8 = 15 floors. Arrival order 5, 1, 4, 9 would travel 3 + 4 + 3 + 5 = 15 floors too in this small case, but with three direction changes instead of one — and every change is doors, waiting, and annoyed passengers. The sweep's win grows with traffic.

Now dispatch. Lift A is at floor 1 moving up. Lift B is at floor 9 moving down. Cost is distance plus 6 if the lift moves away from the call. Calls come from floors 4, 8, and 0. Guess the winner each time before the output.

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

Check each cost. Call 4: A is 3 away moving toward it, cost 3. B is 5 away moving down toward it, cost 5. A wins. Call 8: A is 7 away, B is 1 away, B wins. Call 0 is the interesting one: A is only 1 floor away but moving up, away from floor 0, so cost is 1 + 6 = 7. B is 9 away moving toward it, cost 9. A still wins, but barely — distance alone would have said A wins by a mile, which is wrong because A must finish going up and come back. If the penalty were 10 instead of 6, B would win this call. The penalty is a tuning knob, and saying so is the honest answer.

Try it yourself. Cabin at floor 6 moving down, requests at 2, 8, and 3. What is the stop order?

:::answer
3, 2, then reverse and 8. Moving down from 6, the nearest request below is 3, then 2. At 2 nothing is left below, so direction reverses to up and the cabin serves 8 last, even though 8 was requested before the reversal. That is the sweep keeping its promise: finish one direction first.
:::

## Common mistakes

- Serving requests in arrival order, so the cabin zigzags past waiting floors.
- Storing requests in a list, so five presses of floor 4 become five stops.
- Dispatching by distance only, ignoring that a nearby cabin may be moving away.
- Assigning one hall call to every cabin and letting them race.
- Accepting an out-of-range floor and moving toward a floor that does not exist.
- Storing direction as a separate string that can disagree with actual movement.

## Summary

- **Sweep, do not zigzag.** SCAN/LOOK serves one direction fully, then reverses.
- **Set of requests.** One floor, one stop, and nearest-above is a direct lookup.
- **State machine.** IDLE, MOVING_UP, MOVING_DOWN, DOORS_OPEN; no moving with doors open.
- **Dispatch cost.** Distance plus a penalty for moving away; one call, one cabin.
- **Validate first.** Out-of-range requests are rejected and change nothing.

The next chapter is Splitwise, where the moving thing is money and the sweep becomes a graph of who owes whom.

## Practice

1. Cabin at floor 0 moving up, requests at 3, 3, 7, and 2. How many stops, and in what order?

:::answer
Three stops: 2, 3, 7. The duplicate 3 is one entry in the set, so floor 3 stops once. Moving up from 0, the sweep takes 2 first, then 3, then 7, with no reversal needed because every request is above.
:::

2. Lift A at floor 5 moving up, lift B at floor 5 idle. A call comes from floor 4. Using distance plus 6 for moving away, who wins and by how much?

:::answer
B wins, cost 1 against A's 7. Both are 1 floor away, but A is moving up, away from floor 4, so A pays 1 + 6 = 7. B is idle, pays plain distance 1, and takes the call. Same distance, different direction, different winner.
:::

## Interview Q&A

:::qa
Explain SCAN in one breath, and how LOOK differs.
---
Keep moving in the current direction, stopping at every requested floor on the way, and reverse only when nothing is left ahead. Textbook SCAN travels to the building's end before reversing; LOOK reverses at the topmost request. I implement LOOK and say so. Either way, waiting is bounded by one sweep up plus one down, so no floor starves.
:::

:::qa
Hall call versus cabin call — does the design treat them differently?
---
Both become a stop at a floor. The hall call also carries the direction the person wants, which matters for dispatch and for deciding whether a passing cabin should stop. Once the person is inside, their cabin call is a plain floor in the set. I store the desired direction on the request, not on the cabin.
:::

:::qa
How do you assign a call among many lifts?
---
By estimated cost, not raw distance: distance plus a penalty if the lift is moving away, and in a fuller model the planned stops in between. Each call goes to exactly one lift. Say it in one line: "Closest is not cheapest when direction disagrees."
:::

:::qa
What if a request arrives while the cabin is moving?
---
It joins the set, and the next-stop choice reads the updated set. If the new floor is ahead in the current direction, the cabin stops on this sweep; if behind, it waits for the reversal. No restart, no special case — that is the benefit of choosing the next stop from the set each time instead of fixing a route in advance.
:::

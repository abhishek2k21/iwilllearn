---
title: "Snake and ladder"
slug: snake-ladder
section: lld
description: "Board as a jump map, dice behind an interface for testable games, exact-roll win rule, and board validation that rejects cycles."
tags: ["snake", "ladder", "board", "dice"]
code: java
template: concept
interview:
  prompt: "Design Snake and Ladder on a 100-square board with a custom board layout, several players, and an exact roll needed to win. How do you model jumps, test a random game, and stop a bad board hanging it?"
  junior: "I will make Snake and Ladder classes and check instanceof on landing, roll with Random inside the game loop, and let a roll past 100 count as a win. Following jumps in a while loop handles chains."
  senior: "Both are one idea, a jump, so the board is a start-to-end map and direction lives in the numbers; Board.resolve follows chains while Game only rolls, moves, and checks the win. Dice sits behind an interface, RandomDice for play and a fixed sequence for tests, so rules get exact expected positions. Exact roll means overshoot is no move. Validate the board at build time, direction, range, duplicate starts, no jump from 100, and cycles via a visited set, because a 10 to 20 to 10 loop would hang resolve mid-game; separate Snake classes wait until their behaviour truly differs."
---

## Why it matters

Snake and Ladder looks like a children's game, but it is a clean test of modelling: a board, players, a dice, and rules that must hold on every turn. The traps are quiet ones. A snake whose tail is above its head, two jumps that chase each other in a circle, a token that rolls past 100 and wins by accident — each is a design decision the interviewer will probe. Get the board representation right and the game loop becomes a few lines.

Where you'll see this in a real job: board games, workflow engines, and state machines all share this shape — a position, a move, and rules that rewrite the position.

## Definition

Think of the board as a map of shortcuts and slides drawn over numbered squares. Land on the foot of a ladder and you climb; land on a snake's head and you slide. In code both are the same thing: a **jump** from one square to another, stored in a map from start square to end square. A square with no entry in the map is plain ground. The direction of the jump — up for a ladder, down for a snake — lives in the numbers, not in separate classes.

## How it works

### Requirements first

- Board of 100 squares, numbered 1 to 100. Players start off-board at 0.
- Two or more players take turns rolling one dice, 1 to 6.
- Landing on a jump start moves the token to the jump end. Chained jumps resolve until the token rests on a plain square.
- Exact roll wins: from 97, a roll of 5 does not move the token; a roll of 3 reaches 100 and wins. State this rule, because some house rules bounce back instead.
- The board is validated before play: snakes go down, ladders go up, no jump starts or ends outside the board, and jumps cannot form a cycle.

Out of scope: graphics, online multiplayer, and extra-turn-on-six. That last one is a one-line rule change once turns are modelled, and naming it shows you thought about it.

### Classes from the requirements

```text
Game    1 ---- 1 Board,  1 ---- * Player,  1 ---- 1 Dice
Board   size, jumps (start -> end), resolve(square) -> resting square
Player  name, position
Dice    interface: roll() -> 1..6
        RandomDice for play, FixedDice for tests
Game    playTurn(player): roll, move, resolve jump, check win
```

`Dice` as an interface is the extensibility point that matters most. A random dice makes the game real but untestable; a fixed dice returning a scripted sequence makes every rule testable with exact expected positions. The game code does not change between the two. `Board.resolve` owns jump logic, including chains, so `Game` never reaches into the map. `Player` is just name and position; giving Player the move logic would scatter board rules across players.

### Design flow: one turn

Roll the dice. Add to position. If the sum passes 100, the token stays and the turn ends. Otherwise resolve jumps: while the square is a jump start, move to its end. If the resting square is 100, that player wins and the game stops accepting turns. Then the next player rolls. Every rule from the requirements appears exactly once in that flow, which is what makes it easy to test: script the dice, run turns, compare positions.

### Validation: the board must be sane

A jump map built from configuration can contain nonsense, and the game loop should not discover it mid-match. Validate at build time: a snake's end must be below its start, a ladder's end above its start, both ends inside 1..100, no jump may start at 100 (the winning square must rest), and no square may be the start of two jumps. The subtle one is cycles: ladder 10 → 20 with snake 20 → 10 sends `resolve` into an infinite loop. Detect it by following each jump chain with a visited set during validation, or cap resolve steps and fail loudly. Rejecting a bad board at startup with a clear message beats hanging during a game. The second program shows these checks returning accept or reject per jump.

### Trade-offs

| | Jump map | Snake and Ladder classes | Fixed dice in tests | Random dice everywhere |
| --- | --- | --- | --- | --- |
| What it is | One map, direction in numbers | Class per jump type | Scripted roll sequence | `Random` inside game loop |
| Syntax | `map.get(square)` | `instanceof` checks | `Dice` interface, two impls | `new Random().nextInt(6) + 1` |
| When to use | Always for this game | Only if types behave differently | Tests and demos | Real play |
| Speed or memory | O(1) lookup per jump | More classes, same lookup | Exact expected output | Output changes every run |
| Common pitfall | No validation, cycles hang | Token code branches per type | Forgetting it is test-only | Untestable rules, flaky tests |

Pick the jump map and dice behind an interface. Add Snake/Ladder classes only if a future rule truly treats them differently, for example a ladder that can be used once.

### Failure modes

| Failure | What breaks | Mitigation |
| --- | --- | --- |
| Jump cycle 10 → 20 → 10 | `resolve` loops forever | Validate chains with a visited set at build time |
| Snake end above start | Slide becomes a climb, rules lie | Validate direction per jump type |
| Roll past 100 wins | Wrong winner | Exact-roll rule: overshoot means no move |
| Jump starting at 100 | Winner slides away after winning | Reject jumps starting at the final square |
| Two jumps from one square | Ambiguous resting square | Map keeps one entry; validation rejects duplicates loudly instead of silent overwrite |
| Random dice in tests | Expected positions change per run | Fixed dice sequence behind the same interface |

### Extensibility, without over-engineering

Bigger board: size is a constructor value, jumps come from configuration. More dice: roll returns a sum; the turn flow is unchanged. Extra turn on six: one condition in `playTurn`. Special squares like skip-a-turn: a second map from square to effect, resolved in the same loop. What not to build yet: a plugin system for square effects, or separate class hierarchies for snakes and ladders. One map and one interface carry this game.

## Example

Board jumps: ladder 4 → 14, ladder 9 → 31, ladder 20 → 38, snake 17 → 7. Asha and Bala alternate with fixed rolls 4, 2, 6, 6, 6, 1. Guess each resting square before the output.

```java SnakeLadderGame.java run
import java.util.HashMap;
import java.util.Map;

interface Dice {
    int roll();
}

class FixedDice implements Dice {
    private final int[] rolls;
    private int index;

    FixedDice(int... rolls) {
        this.rolls = rolls;
    }

    public int roll() {
        return rolls[index++];
    }
}

class Board {
    final int size = 100;
    final Map<Integer, Integer> jumps = new HashMap<>();

    void addJump(int from, int to) {
        jumps.put(from, to);
    }

    int resolve(int square) {
        while (jumps.containsKey(square)) {
            square = jumps.get(square);
        }
        return square;
    }
}

class Player {
    final String name;
    int position;

    Player(String name) {
        this.name = name;
    }
}

public class SnakeLadderGame {
    public static void main(String[] args) {
        Board board = new Board();
        board.addJump(4, 14);   // ladder
        board.addJump(9, 31);   // ladder
        board.addJump(20, 38);  // ladder
        board.addJump(17, 7);   // snake
        Player[] players = {new Player("Asha"), new Player("Bala")};
        Dice dice = new FixedDice(4, 2, 6, 6, 6, 1);
        for (int turn = 0; turn < 6; turn++) {
            Player player = players[turn % players.length];
            int roll = dice.roll();
            int target = player.position + roll;
            if (target <= board.size) {
                player.position = board.resolve(target);
            }
            System.out.println(player.name + " rolled " + roll
                    + " -> " + player.position);
        }
    }
}
```

**Expected output**

```output
Asha rolled 4 -> 14
Bala rolled 2 -> 2
Asha rolled 6 -> 38
Bala rolled 6 -> 8
Asha rolled 6 -> 44
Bala rolled 1 -> 31
```

Trace every line. Asha 0 + 4 = 4, ladder to 14. Bala 0 + 2 = 2, plain. Asha 14 + 6 = 20, ladder to 38. Bala 2 + 6 = 8, plain. Asha 38 + 6 = 44, plain. Bala 8 + 1 = 9, ladder foot, climbs to 31. Three ladders in six turns, and the fixed dice made every position predictable before running. That predictability is exactly why the dice sits behind an interface.

Now validation and the exact-win rule. Jumps offered: snake 17 → 7, snake 10 → 25, ladder 3 → 22, ladder 30 → 12, jump from 100 → 5, and a cycle pair 10 → 20 then 20 → 10. Then a token at 97 rolls 5, then 3. Guess each accept or reject and both positions.

```java BoardRules.java run
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

class BoardBuilder {
    final int size = 100;
    final Map<Integer, Integer> jumps = new HashMap<>();

    String addSnake(int head, int tail) {
        if (tail >= head) {
            return "reject snake " + head + "->" + tail;
        }
        return addJump(head, tail, "snake");
    }

    String addLadder(int foot, int top) {
        if (top <= foot) {
            return "reject ladder " + foot + "->" + top;
        }
        return addJump(foot, top, "ladder");
    }

    private String addJump(int from, int to, String kind) {
        if (from < 1 || from >= size || to < 1 || to > size) {
            return "reject " + kind + " " + from + "->" + to;
        }
        if (jumps.containsKey(from)) {
            return "reject duplicate start " + from;
        }
        // Cycle check: follow the chain from 'to' with the new jump added.
        Map<Integer, Integer> trial = new HashMap<>(jumps);
        trial.put(from, to);
        Set<Integer> seen = new HashSet<>();
        int square = from;
        while (trial.containsKey(square)) {
            if (!seen.add(square)) {
                return "reject cycle at " + from;
            }
            square = trial.get(square);
        }
        jumps.put(from, to);
        return "accept " + kind + " " + from + "->" + to;
    }

    int move(int position, int roll) {
        int target = position + roll;
        if (target > size) {
            return position; // exact roll needed
        }
        while (jumps.containsKey(target)) {
            target = jumps.get(target);
        }
        return target;
    }
}

public class BoardRules {
    public static void main(String[] args) {
        BoardBuilder board = new BoardBuilder();
        System.out.println(board.addSnake(17, 7));
        System.out.println(board.addSnake(10, 25));
        System.out.println(board.addLadder(3, 22));
        System.out.println(board.addLadder(30, 12));
        System.out.println(board.addSnake(100, 5));
        System.out.println(board.addLadder(10, 20));
        System.out.println(board.addSnake(20, 10));
        System.out.println("97 roll 5 -> " + board.move(97, 5));
        System.out.println("97 roll 3 -> " + board.move(97, 3));
    }
}
```

**Expected output**

```output
accept snake 17->7
reject snake 10->25
accept ladder 3->22
reject ladder 30->12
reject snake 100->5
accept ladder 10->20
reject cycle at 20
97 roll 5 -> 97
97 roll 3 -> 100
```

Each rejection names its reason. Snake 10 → 25 goes up, so it is not a snake. Ladder 30 → 12 goes down, so it is not a ladder. A jump from 100 is rejected because the winning square must rest. Ladder 10 → 20 is fine alone, but adding snake 20 → 10 would close a cycle: resolve would bounce 10 → 20 → 10 forever, so the second jump is rejected and the board keeps the first. Finally the exact-win rule: 97 + 5 = 102 passes 100, so the token stays at 97; 97 + 3 = 100 wins.

Try it yourself. Board has ladder 28 → 84 and snake 87 → 24. Token at 22 rolls 6. Where does it rest?

:::answer
84. The roll lands on 28, the ladder foot, so resolve moves the token to 84. Square 84 is plain — the snake head is 87, not 84 — so the token rests at 84. Only the landing square and jump ends matter; squares passed over do nothing.
:::

## Common mistakes

- Separate Snake and Ladder classes with branching in the token code, when one jump map carries both.
- No board validation, so a cycle hangs the game instead of failing at startup.
- Letting a roll past 100 win, or bouncing back without stating the house rule.
- Random dice inside the game loop, making every rule untestable.
- Resolving only one jump when chains exist, leaving the token on a jump start.
- Silent overwrite when two jumps share a start square.

## Summary

- **Board is a jump map.** Direction lives in the numbers; plain squares have no entry.
- **Dice behind an interface.** Random for play, fixed for exact tests.
- **Exact roll wins.** Overshoot means no move; state the rule out loud.
- **Validate at build time.** Direction, bounds, duplicates, and cycles rejected before play.
- **Resolve chains.** Follow jumps until the token rests on a plain square.

The next chapter is the vending machine, where the board becomes a state machine and money must come back exactly.

## Practice

1. Board: snake 54 → 34, ladder 40 → 59. Token at 48 rolls 6, then next turn rolls 6 again. Where does it rest after each roll?

:::answer
First roll: 48 + 6 = 54, snake head, slide to 34. Second roll: 34 + 6 = 40, ladder foot, climb to 59. Resting squares are 34 then 59. The snake and ladder are the same map lookup; only the numbers differ.
:::

2. A board offers ladder 5 → 25 and snake 25 → 5 in that order. Which jump is accepted, which rejected, and why not the reverse?

:::answer
The ladder is accepted first; the snake is then rejected as a cycle, because together they bounce 5 → 25 → 5 forever. Order matters only for which one is kept: whichever arrives second closes the cycle and is refused. The board never holds both.
:::

## Interview Q&A

:::qa
Why one jump map instead of Snake and Ladder classes?
---
Both do the same thing: move the token from a start square to an end square. The direction is already in the numbers, so separate classes add branching without new behaviour. I would split them only if a rule treated them differently, such as a one-time ladder. Say it in one line: "One map, direction in the numbers."
:::

:::qa
How do you test a dice game?
---
Put the dice behind an interface. Production uses a random dice; tests use a fixed sequence, so positions after each turn are exact and repeatable. Every rule — ladder, snake, overshoot, win — gets a scripted test. Randomness inside the game loop would make those tests flaky.
:::

:::qa
What board validation do you run, and when?
---
At build time, before play: snakes go down, ladders go up, ends inside the board, no jump from the final square, no duplicate starts, and no cycles, checked by following each chain with a visited set. A bad board fails at startup with a reason instead of hanging mid-game.
:::

:::qa
Roll past 100 — what happens in your design?
---
The token does not move; an exact roll is required to win. Some house rules bounce back the extra steps, which is also fine if stated. The design point is that the rule is chosen, written in requirements, and tested — not discovered by accident in code.
:::

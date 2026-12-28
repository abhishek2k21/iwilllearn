---
title: "Snake and ladder"
slug: snake-ladder
section: lld
description: "Board jump map ke roop mein, testable game ke liye interface ke peeche dice, exact-roll win rule, aur cycle mana karne wali board validation."
tags: ["snake", "ladder", "board", "dice"]
code: java
template: concept
interview:
  prompt: "Design Snake and Ladder on a 100-square board with a custom board layout, several players, and an exact roll needed to win. How do you model jumps, test a random game, and stop a bad board hanging it?"
  junior: "I will make Snake and Ladder classes and check instanceof on landing, roll with Random inside the game loop, and let a roll past 100 count as a win. Following jumps in a while loop handles chains."
  senior: "Both are one idea, a jump, so the board is a start-to-end map and direction lives in the numbers; Board.resolve follows chains while Game only rolls, moves, and checks the win. Dice sits behind an interface, RandomDice for play and a fixed sequence for tests, so rules get exact expected positions. Exact roll means overshoot is no move. Validate the board at build time, direction, range, duplicate starts, no jump from 100, and cycles via a visited set, because a 10 to 20 to 10 loop would hang resolve mid-game; separate Snake classes wait until their behaviour truly differs."
---

## Why it matters

Snake and Ladder bachchon ka game lagta hai, lekin yeh modelling ka saaf test hai: ek board, player, ek dice, aur rule jo har turn pe khade rehne chahiye. Trap chupchaap wale hain. Saanp jiski poonchh uske sar se upar hai, do jump jo gol ghumke ek doosre ka peechha karte hain, token jo 100 ke paar roll karke galti se jeet jaata hai — har ek design faisla hai jise interviewer kuredega. Board representation sahi kar lo to game loop kuch line ka ho jaata hai.

Asli job mein: board game, workflow engine, aur state machine, sab ka yahi shape hai — ek position, ek move, aur rule jo position dobara likhte hain.

## Definition

Board ko number wale square pe bane shortcut aur slide ka map samjho. Seedhi ke pair pe utro to chadh jaate ho; saanp ke sar pe utro to phisal jaate ho. Code mein dono ek hi cheez hain: ek square se doosre square tak **jump**, start square se end square ke map mein rakha hua. Jis square ki map mein entry nahi woh plain zameen hai. Jump ki direction — seedhi ke liye upar, saanp ke liye neeche — number mein rehti hai, alag class mein nahi.

## How it works

### Pehle requirements

- 100 square ka board, 1 se 100 number. Player board se bahar 0 se shuru karte hain.
- Do ya zyada player baari-baari ek dice roll karte hain, 1 se 6.
- Jump start pe utarna token ko jump end pe le jaata hai. Chain wale jump tab tak resolve hote hain jab tak token plain square pe na ruke.
- Exact roll jeet-ta hai: 97 se 5 ka roll token nahi hilata; 3 ka roll 100 pahunch ke jeet-ta hai. Yeh rule bolo, kyunki kuch house rule uski jagah bounce back karte hain.
- Board khel se pehle validate hota hai: saanp neeche jaate hain, seedhi upar, koi jump board ke bahar shuru ya khatm nahi hota, aur jump cycle nahi bana sakte.

Scope se bahar: graphics, online multiplayer, aur six pe extra turn. Woh aakhiri wala turn model ho jaane pe ek line ka rule badlaav hai, aur use bolna dikhata hai ki aapne socha.

### Requirements se classes

```text
Game    1 ---- 1 Board,  1 ---- * Player,  1 ---- 1 Dice
Board   size, jumps (start -> end), resolve(square) -> resting square
Player  name, position
Dice    interface: roll() -> 1..6
        RandomDice for play, FixedDice for tests
Game    playTurn(player): roll, move, resolve jump, check win
```

Interface ke roop mein `Dice` woh extensibility point hai jo sabse zyada matter karta hai. Random dice game ko asli banata hai lekin untestable; scripted sequence lautane wala fixed dice har rule ko exact expected position ke saath testable banata hai. Game code dono ke beech nahi badalta. `Board.resolve` jump logic rakhta hai, chain samet, isliye `Game` kabhi map mein haath nahi daalta. `Player` bas naam aur position hai; Player ko move logic dena board rule ko player mein bikher dega.

### Design flow: ek turn

Dice roll karo. Position mein jodo. Kul 100 ke paar jaaye to token rukta hai aur turn khatm hoti hai. Warna jump resolve karo: jab tak square jump start hai, uske end pe jao. Rukne wala square 100 hai to woh player jeet-ta hai aur game turn lena band kar deta hai. Phir agla player roll karta hai. Requirements ka har rule us flow mein exactly ek baar aata hai, yahi use test karna aasan banata hai: dice script karo, turn chalao, position milao.

### Validation: board samajhdaar hona chahiye

Configuration se bane jump map mein bakwaas ho sakta hai, aur game loop ko use match ke beech mein nahi dhoondhna chahiye. Build time pe validate karo: saanp ka end uske start se neeche hona chahiye, seedhi ka end uske start se upar, dono sire 1..100 ke andar, koi jump 100 se shuru nahi ho sakta (jeetne wala square rukna chahiye), aur koi square do jump ka start nahi ho sakta. Nazuk wala cycle hai: seedhi 10 → 20 aur saanp 20 → 10 `resolve` ko infinite loop mein bhejta hai. Validation ke dauraan visited set ke saath har jump chain follow karke use pakdo, ya resolve step pe cap lagao aur zor se fail karo. Bure board ko startup pe saaf message ke saath mana karna game ke dauraan hang hone se behtar hai. Doosra program yeh check har jump pe accept ya reject lautate dikhata hai.

### Trade-offs

| | Jump map | Snake aur Ladder class | Test mein fixed dice | Har jagah random dice |
| --- | --- | --- | --- | --- |
| Kya hai | Ek map, direction number mein | Har jump type ki class | Scripted roll sequence | Game loop ke andar `Random` |
| Syntax | `map.get(square)` | `instanceof` check | `Dice` interface, do impl | `new Random().nextInt(6) + 1` |
| Kab use karein | Is game ke liye hamesha | Sirf jab type alag behave karein | Test aur demo | Asli khel |
| Speed ya memory | Har jump pe O(1) lookup | Zyada class, wahi lookup | Exact expected output | Output har run badalta hai |
| Aam galti | Validation nahi, cycle hang | Token code type ke hisaab se branch | Bhoolna ki woh sirf test hai | Untestable rule, flaky test |

Jump map aur interface ke peeche dice chuno. Snake/Ladder class tab jodo jab bhavishya ka rule sach mein unhe alag rakhe, jaise ek baar use hone wali seedhi.

### Failure modes

| Failure | Kya toot-ta hai | Bachav |
| --- | --- | --- |
| Jump cycle 10 → 20 → 10 | `resolve` hamesha loop karta hai | Build time pe visited set se chain validate karo |
| Saanp ka end start se upar | Slide chadhaai ban jaati hai, rule jhooth bolta hai | Har jump type ki direction validate karo |
| 100 ke paar roll jeet-ta hai | Galat jeetne wala | Exact-roll rule: overshoot matlab no move |
| 100 se shuru hota jump | Jeetne wala jeet ke phisal jaata hai | Final square se shuru jump mana karo |
| Ek square se do jump | Rukne wala square ambiguous | Map ek entry rakhta hai; validation duplicate ko chupchaap overwrite ki jagah zor se mana karta hai |
| Test mein random dice | Expected position har run badalti hai | Usi interface ke peeche fixed dice sequence |

### Extensibility, bina over-engineering ke

Bada board: size constructor value hai, jump configuration se aate hain. Zyada dice: roll kul lautata hai; turn flow bina badlaav. Six pe extra turn: `playTurn` mein ek shart. Skip-a-turn jaise special square: square se effect ka doosra map, usi loop mein resolve. Abhi kya nahi banana: square effect ke liye plugin system, ya saanp aur seedhi ke alag class hierarchy. Ek map aur ek interface is game ko uthate hain.

## Example

Board jump: seedhi 4 → 14, seedhi 9 → 31, seedhi 20 → 38, saanp 17 → 7. Asha aur Bala fixed roll 4, 2, 6, 6, 6, 1 ke saath baari lete hain. Output se pehle har rukne wala square guess karo.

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

Har line trace karo. Asha 0 + 4 = 4, seedhi se 14. Bala 0 + 2 = 2, plain. Asha 14 + 6 = 20, seedhi se 38. Bala 2 + 6 = 8, plain. Asha 38 + 6 = 44, plain. Bala 8 + 1 = 9, seedhi ka pair, 31 pe chadhta hai. Chhah turn mein teen seedhi, aur fixed dice ne har position chalne se pehle predictable bana di. Yahi predictability wajah hai ki dice interface ke peeche baithta hai.

Ab validation aur exact-win rule. Jump diye gaye: saanp 17 → 7, saanp 10 → 25, seedhi 3 → 22, seedhi 30 → 12, 100 → 5 se jump, aur cycle joda 10 → 20 phir 20 → 10. Phir 97 pe token 5 roll karta hai, phir 3. Har accept ya reject aur dono position guess karo.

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

Har mana apni wajah bolta hai. Saanp 10 → 25 upar jaata hai, isliye woh saanp nahi hai. Seedhi 30 → 12 neeche jaati hai, isliye woh seedhi nahi hai. 100 se jump mana hai kyunki jeetne wala square rukna chahiye. Seedhi 10 → 20 akeli theek hai, lekin saanp 20 → 10 jodna cycle band kar dega: resolve 10 → 20 → 10 hamesha bounce karega, isliye doosra jump mana hai aur board pehle ko rakhta hai. Aakhir mein exact-win rule: 97 + 5 = 102 100 ke paar jaata hai, isliye token 97 pe rukta hai; 97 + 3 = 100 jeet-ta hai.

Khud try karo. Board mein seedhi 28 → 84 aur saanp 87 → 24 hai. Token 22 pe 6 roll karta hai. Woh kahan rukta hai?

:::answer
84. Roll 28 pe utarta hai, seedhi ka pair, isliye resolve token ko 84 pe le jaata hai. Square 84 plain hai — saanp ka sar 87 hai, 84 nahi — isliye token 84 pe rukta hai. Sirf utarne wala square aur jump end matter karte hain; paar kiye square kuch nahi karte.
:::

## Common mistakes

- Alag Snake aur Ladder class token code mein branching ke saath, jab ek jump map dono uthata hai.
- Board validation nahi, taaki cycle startup pe fail hone ki jagah game hang kare.
- 100 ke paar roll ko jeetne dena, ya house rule bole bina bounce back karna.
- Game loop ke andar random dice, har rule ko untestable banana.
- Chain hon tab sirf ek jump resolve karna, token ko jump start pe chhodna.
- Do jump ek start square share karein tab chupchaap overwrite.

## Summary

- **Board jump map hai.** Direction number mein rehti hai; plain square ki entry nahi hoti.
- **Interface ke peeche dice.** Khel ke liye random, exact test ke liye fixed.
- **Exact roll jeet-ta hai.** Overshoot matlab no move; rule zor se bolo.
- **Build time pe validate karo.** Direction, bounds, duplicate, aur cycle khel se pehle mana.
- **Chain resolve karo.** Jump tab tak follow karo jab tak token plain square pe na ruke.

Agla chapter vending machine hai, jahan board state machine ban jaata hai aur paisa exactly wapas aana chahiye.

## Practice

1. Board: saanp 54 → 34, seedhi 40 → 59. Token 48 pe 6 roll karta hai, phir agli turn phir 6 roll karta hai. Har roll ke baad woh kahan rukta hai?

:::answer
Pehla roll: 48 + 6 = 54, saanp ka sar, 34 pe phislo. Doosra roll: 34 + 6 = 40, seedhi ka pair, 59 pe chadho. Rukne wale square 34 phir 59 hain. Saanp aur seedhi wahi map lookup hain; sirf number alag hain.
:::

2. Board us order mein seedhi 5 → 25 aur saanp 25 → 5 deta hai. Kaun sa jump accept hota hai, kaun sa mana, aur ulta kyun nahi?

:::answer
Seedhi pehle accept hoti hai; saanp phir cycle banke mana hota hai, kyunki saath mein woh 5 → 25 → 5 hamesha bounce karte hain. Order sirf isliye matter karta hai ki kaun rakha jaata hai: jo doosra aata hai woh cycle band karta hai aur mana hota hai. Board kabhi dono nahi rakhta.
:::

## Interview Q&A

:::qa
Snake aur Ladder class ki jagah ek jump map kyun?
---
Dono wahi karte hain: token ko start square se end square le jaate hain. Direction pehle se number mein hai, isliye alag class bina naye behaviour ke branching jodti hain. Main unhe tab baantunga jab rule unhe alag rakhe, jaise ek baar wali seedhi. Ek line mein bolo: "Ek map, direction number mein."
:::

:::qa
Dice game test kaise karoge?
---
Dice ko interface ke peeche rakho. Production random dice use karta hai; test fixed sequence use karte hain, isliye har turn ke baad position exact aur repeatable hain. Har rule — seedhi, saanp, overshoot, jeet — ko scripted test milta hai. Game loop ke andar randomness un test ko flaky bana degi.
:::

:::qa
Kaun si board validation chalate ho, aur kab?
---
Build time pe, khel se pehle: saanp neeche jaate hain, seedhi upar, sire board ke andar, final square se koi jump nahi, duplicate start nahi, aur cycle nahi, visited set ke saath har chain follow karke check kiya hua. Bura board wajah ke saath startup pe fail hota hai, match ke beech hang hone ki jagah.
:::

:::qa
100 ke paar roll — aapke design mein kya hota hai?
---
Token nahi hilta; jeetne ke liye exact roll chahiye. Kuch house rule extra step bounce back karte hain, woh bhi theek hai agar bola jaaye. Design ki baat yeh hai ki rule chuna gaya hai, requirements mein likha hai, aur test kiya gaya hai — code mein galti se dhoondha nahi gaya.
:::

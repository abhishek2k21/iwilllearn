---
title: Loops
slug: loops
section: java-core
description: Loops condition true rehne tak block repeat karte hain—for counter sambhalta hai, while event check karta hai, aur break/continue flow control karte hain.
tags: [for, while, loops]
template: concept
interview:
  prompt: "Printing 1 to 3 misses the 3, a while loop spins forever at 100 percent CPU, a sum resets every pass, and incrementing the index inside the body skips elements. In 90 seconds: trace the loop mechanics behind each bug."
  junior: "Loop missing 3 is because condition is less than, we should always use less than equal. While loop infinite means condition is wrong type. Sum inside loop is fine because it adds each time. Index increment in body makes loop faster."
  senior: "A for loop inits once, checks before each pass, then updates: i < 3 from 0 gives 0, 1, 2, right for 3 elements, while i <= length crashes. The while loop spins because the body never updates its variable, so the condition never turns false. Declaring sum inside the body recreates it at 0 each pass; accumulators live before the loop, and updating i in body and header skips elements. I use for for a known count, while for an event, do-while for one guaranteed pass, enhanced for when no index is needed, and break or continue sparingly."
---

## Why it matters

Maidan ke chakkar lagane wala tab tak daudta hai jab tak ginati poori na ho; har chakkar mein wahi raasta, bas ginati badhti hai. Loop bhi waisa hi chakkar hai: wahi code baar-baar chalta hai, aur condition jhoothi hote hi daud ruk jaati hai.

Ek hi 5 line ke code ko 50 baar copy-paste koi nahi karna chahta—aur baad mein logic badalna ho to 50 jagah dhoondhna padega. Loops iska solution hain, par do galtiyan aksar hoti hain: `while` loop mein condition update karna bhoolna jisse backend thread 100% CPU par atak jaata hai, ya `<` aur `<=` ki off-by-one galti se batch ka aakhri record chhoot jaana.

Jab aap loop ke har pass ko step by step trace karna seekh jaate ho, to collections process karna, retry loops likhna, aur off-by-one bugs pakadna bahut aasaan ho jaata hai.

## Definition

**Loop** tab tak ek code block ko repeat karta hai jab tak condition `true` rahe, aur `false` hote hi bahar nikal jaata hai.

Java mein alag-alag kaam ke liye alag loops hain: **`for`** initialization, condition, aur update ko ek hi header mein rakhta hai (jab count pata ho), **`while`** har pass se pehle condition check karta hai, aur **`do-while`** condition check karne se pehle body ko kam se kam ek baar zaroor chalata hai.

## How it works

### `for` loop ko step by step trace karte hain

`for (int i = 1; i <= 3; i++)` ko dekho. Aksar beginners sochte hain ki teeno hisse har baar saath chalte hain, par asal order yeh hai:

1. **Initialization** (`int i = 1`) shuru mein **sirf ek baar** chalta hai.
2. **Condition** (`i <= 3`) body mein ghusne se *pehle* check hoti hai. Agar pehli hi baar `false` nikli, to body ek baar bhi nahi chalegi.
3. **Body** execute hoti hai.
4. **Update** (`i++`) body khatam hone ke *baad* chalta hai, aur phir Java wapas step 2 par jaata hai.

Agar `for` yeh sab kar leta hai, to `while` ki zaroorat hi kyun padi? Kyunki har baar aapke paas fixed counter nahi hota—kabhi aap user ke `-1` type karne ka wait kar rahe hote ho, ya file khatam hone tak lines padh rahe hote ho. `while` mein condition wala variable body ke andar update karna aapki zimmedari hai; agar bhool gaye to **infinite loop** ban jayega.

Kisi bhi loop ke andar `break` sabse andar wale loop ko turant khatam kar deta hai, jabki `continue` current pass ka bacha code skip karke seedha agle iteration par chala jaata hai. Jab aap ek loop ke andar doosra loop rakhte ho—jise **nested loop** kehte hain—to outer loop ke *har ek pass* par inner loop shuru se aakhir tak poora chalta hai, yani `R` rows aur `C` columns milkar inner body ko `R * C` baar chalate hain.

### Chaaron loop styles ek nazar mein

| | `for` | `while` | `do-while` | Enhanced `for` |
| --- | --- | --- | --- | --- |
| Best for | Known count ya index | Event/sentinel par rukna | Kam se kam ek baar chalna | Har item, bina index ke |
| Syntax | `for (int i = 0; i < n; i++)` | `while (cups <= 3)` | `do { } while (cups <= 3);` | `for (int mark : marks)` |
| Common pitfall | `<` vs `<=` off-by-one | Update bhoolne se infinite loop | `while (...)` ke baad `;` bhoolna | Index `i` se array modify nahi kar sakte |

Dhyan dena ki `do-while` ke end mein `while (...)` ke baad semicolon `;` lagta hai—yahan log aksar syntax error kha jaate hain.

## Example

Pehle fixed count (`1` se `3`) ke liye `for` loop dekho.

```java Overs.java run
public class Overs {
    public static void main(String[] args) {
        // The counter moves, the body repeats
        for (int over = 1; over <= 3; over++) {
            System.out.println("Over " + over);
        }
    }
}
```

**Expected output**

```output
Over 1
Over 2
Over 3
```

Agar `<=` ko `<` kar diya to loop `2` par ruk jayega aur `Over 3` chhoot jayega.

Ab `while` se sentinel input padho jab tak `-1` na aaye (`stdin: 10`, `20`, `-1`).

```java SentinelSum.java run stdin:10|20|-1
import java.util.Scanner;

public class SentinelSum {
    public static void main(String[] args) {
        // -1 is the signal to stop, not a mark to add
        Scanner scanner = new Scanner(System.in);
        int sum = 0;
        int value = scanner.nextInt();
        while (value != -1) {
            sum = sum + value;
            value = scanner.nextInt();
        }
        System.out.println(sum);
    }
}
```

**Expected output**

```output
30
```

`-1` ek stop signal hai—yeh `sum` mein add hue bina loop rok deta hai.

Aakhir mein `continue` (`3` skip karta hai) aur `break` (`5` par exit karta hai) dekho.

```java BreakDemo.java run
public class BreakDemo {
    public static void main(String[] args) {
        // break leaves the loop; continue skips the rest of this pass
        for (int n = 1; n <= 5; n++) {
            if (n == 3) {
                continue;
            }
            if (n == 5) {
                break;
            }
            System.out.println(n);
        }
    }
}
```

**Expected output**

```output
1
2
4
```

Jab `n` `3` hota hai to `continue` neeche ka print skip karta hai, aur `5` print hone se pehle `break` loop band kar deta hai.

Ab nested `for` loop se ek compact `2 x 3` seat grid (`2` rows, har row mein `3` seats) print karke dekho.

```java SeatGrid.java run
public class SeatGrid {
    public static void main(String[] args) {
        // Outer loop picks the row; inner loop finishes all 3 seats
        for (int row = 1; row <= 2; row++) {
            for (int seat = 1; seat <= 3; seat++) {
                if (seat > 1) {
                    System.out.print(" ");
                }
                System.out.print("R" + row + "S" + seat);
            }
            System.out.println();
        }
    }
}
```

**Expected output**

```output
R1S1 R1S2 R1S3
R2S1 R2S2 R2S3
```

Pehle `row = 1` ke liye inner loop `seat = 1, 2, 3` poora chalata hai, phir `println()` line badalta hai aur `row = 2` ke liye teeno seats phir print hoti hain (`2 * 3 = 6` inner prints).

### Khud try karo

`cups = 1` se shuru karke agar `while (cups <= 3)` loop `cups` print kare aur `cups` ko kabhi update na kare, to kya hoga?

:::answer
Woh hamesha ke liye `1` print karta rahega (infinite loop) jab tak process kill na karo, kyunki `cups <= 3` kabhi `false` nahi hoga.
:::

## Common mistakes

- `<` vs `<=` ki off-by-one galti—`1, 2, 3` chahiye par `over < 3` likhne se `3` chhoot jaata hai.
- `while` body ke andar loop variable update karna bhoolna, jo infinite loop bana kar CPU ko 100% par lock kar deta hai.
- `for` header ke saath-saath body ke andar bhi `i` ko badalna, jisse elements skip hone lagte hain.
- `int sum = 0;` ko loop ke pehle declare karne ke bajaye loop ke andar rakhna, jisse har pass par total wapas `0` ho jaata hai.

## Summary

- Loop condition `true` rehne tak block repeat karta hai aur `false` hote hi exit karta hai.
- `for` initialization ek baar chalata hai, har pass se pehle condition check karta hai, aur har pass ke baad update chalata hai.
- `while` mein body ke andar condition update karna zaroori hai taaki loop khatam ho sake.
- `do-while` condition check karne se pehle body ek baar zaroor chalata hai; enhanced `for` bina index ke items iterate karta hai.
- `break` loop se turant bahar nikalta hai; `continue` agle iteration par jump karta hai.

## Practice

1. Aapko overs `1` se `5` tak chahiye, aur aapne `for (int over = 1; over < 5; over++)` likha. Kaun sa over missing hai, aur kaise fix karoge?

:::answer
Over `5` missing hai kyunki `over` ke `5` hote hi loop ruk jaata hai. `< 5` ko `<= 5` (ya `< 6`) karo.
:::

## Interview Q&A

:::qa
for loop ke teen parts kya hote hain?
---
Initialization (ek baar chalta hai), condition (har pass se pehle check hoti hai), aur update (har pass ke baad chalta hai).
:::

:::qa
while aur for kab use karein?
---
Jab iteration count ya index range pata ho tab `for` use karo; jab rukna kisi runtime event ya sentinel value par depend kare tab `while` use karo.
:::

:::qa
break aur continue mein kya farak hai?
---
`break` loop se turant bahar nikalta hai, jabki `continue` current iteration ka bacha code skip karke agle condition/update check par jaata hai.
:::

:::qa
Agar shuru mein hi condition false ho to kya for ka update chalta hai?
---
Nahi. Pehle pass se pehle hi condition check hoti hai; agar woh `false` hai, to na body chalti hai aur na update.
:::

### Interview me ye bolo:

- "Jab iterations ki ginti ya index range pata ho tab `for` loop use karo, aur jab rukna kisi runtime condition par tike tab `while` loop."
- "`break` sabse andar wale loop ko turant khatam kar deta hai, jabki `continue` sirf current iteration skip karke agle round par le jaata hai."
- "Nested loop mein outer `N` aur inner `M` baar chale to andar ka code total `N * M` baar execute hota hai."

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

Ek hi kaam baar-baar karna padta hai. 1 se 5 tak print karne ke liye bina loop ke paanch `println` lines chahiye. Loop wahi code baar-baar chala deta hai.

### Pehle ye 3 baatein

- Variable naam hai jisme value store hoti hai; `int i = 1;` ke baad `i = 2;` se value badal sakti hai.
- Comparison matlab do values compare karna; jawab sirf `true` ya `false` hota hai, jaise `i <= 5`.
- `i++` ka matlab hai `i` ki value 1 badha do; yeh `i = i + 1;` likhne jaisa hi hai.

## Definition

Loop ek code ko baar-baar chalata hai. Har baar pehle condition check hoti hai. `true` hai to code chalta hai, phir condition dobara check hoti hai. `false` hote hi loop ruk jata hai. Kitni baar chalana hai pata ho to `for` use karte hain. Condition par rukna ho to `while` use karte hain.

## How it works

Pehle `for` loop se 1 se 5 tak print karo.

```java Count.java run
public class Count {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        for (int i = 1; i <= 5; i++) {
            System.out.println(i);
        }
    }
}
```

```output
1
2
3
4
5
```

`for` wali line ke teen hisse hain. Semicolon `;` se alag hote hain:

| Hissa | Matlab | Kab chalta hai |
| --- | --- | --- |
| `int i = 1` | `i` ki shuruaat `1` se | Sirf ek baar, sabse pehle |
| `i <= 5` | Condition: `i` 5 ya usse chhota hai kya | Har baar, code chalne se pehle |
| `i++` | `i` ki value 1 badha do | Har baar, code chalne ke baad |

`i` `1` se shuru hua. `1 <= 5` sahi hai, `1` print hua, `i++` se `i` `2` ho gaya. Aise hi `2`, `3`, `4`, `5` print hue. `i` `6` hote hi `6 <= 5` galat ho gaya, loop ruk gaya.

Wahi kaam `while` se. Isme sirf condition likhte hain; shuruaat pehle, `i++` andar.

```java
int i = 1;
while (i <= 5) {
    System.out.println(i);
    i++;
}
```

- `int i = 1;` — `i` ki shuruaat loop se pehle hui.
- `while (i <= 5) {` — condition `true` hai to andar ka code chalega.
- `System.out.println(i);` — `i` ki abhi wali value print hui.
- `i++;` — `i` 1 badh gaya. Yeh line sabse zaroori hai.

Warning: `i++` bhool gaye to `i` hamesha `1` rahega, condition hamesha `true` rahegi, aur loop kabhi nahi rukega. Ise infinite loop kehte hain. Aisa ho to program band karke `i++` check karo.

:::check
Q: `for (int i = 0; i < 3; i++) { System.out.print(i); }` kya print karega?
- [ ] `123`
- [x] `012`
- [ ] `0123`
Why: `i` `0` se shuru hota hai aur `i < 3` tak chalta hai (`0`, `1`, `2`), `3` par condition false ho jati hai.
:::

## Example

Ab loop se 1 se 5 ka sum nikalo. Sum matlab total.

```java Sum.java run
public class Sum {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        int sum = 0;
        for (int i = 1; i <= 5; i++) {
            System.out.println(i);
            sum = sum + i;
        }
        System.out.println("Sum: " + sum);
    }
}
```

```output
1
2
3
4
5
Sum: 15
```

Har line ka matlab:

- `int sum = 0;` — `sum` loop se pehle banaya. Total yahi jama hoga.
- `for (int i = 1; i <= 5; i++) {` — `i` `1` se `5` tak chalega, har baar 1 badhega.
- `System.out.println(i);` — `i` print hua: `1`, `2`, aise hi `5` tak.
- `sum = sum + i;` — purane `sum` me `i` jod kar naya total `sum` me daal diya.
- `System.out.println("Sum: " + sum);` — loop ke baad total print hua.

`sum` aise badha: `0`, phir `1`, `3`, `6`, `10`, aur last me `15`. Isliye `Sum: 15` print hua.

:::check
Q: Agar condition shuru se hi `false` ho, toh `while` aur `do-while` mein kya farq hai?
- [ ] Dono zero baar chalte hain
- [x] `while` zero baar chalta hai, par `do-while` kam se kam 1 baar zaroor chalta hai
- [ ] Dono 1 baar chalte hain
Why: `do-while` pehle loop body chalata hai aur aakhir mein condition check karta hai.
:::

## Common mistakes

- `while` loop me `i++` bhool jana. Condition hamesha `true` rahegi aur loop kabhi nahi rukega. Yeh infinite loop hai.
- Galat sign lagana, jaise 1 se 5 ke liye `i < 5`. Sirf 1 se 4 print hoga. Sahi hai `i <= 5`.
- `sum` loop ke andar banana. Har baar `sum` dobara `0` ho jayega. `sum` loop se pehle banao.

## Summary

- Loop ek code ko baar-baar chalata hai, jab tak condition `true` hai.
- `for` loop me shuruaat, condition aur `i++` ek hi line me hote hain.
- `while` loop me sirf condition hoti hai; shuruaat pehle aur `i++` andar likhte hain.
- `i++` bhoolne se infinite loop banta hai, jo kabhi nahi rukta.
- Total jama karne wala variable, jaise `sum`, loop se pehle banate hain.

## Practice

1. Khud try karo: `while` se 5 se 1 tak ulta count print karo. `int i = 5;` se shuru karo, har baar print karke `i--;` likho. `i--` matlab value 1 kam.

:::answer
```java Countdown.java run
public class Countdown {
    public static void main(String[] args) {
        // khud try wala program
        int i = 5;
        while (i >= 1) {
            System.out.println(i);
            i--;
        }
    }
}
```

```output
5
4
3
2
1
```

`i` `5` se shuru hua, har baar print hokar 1 kam hua. `i` `0` hote hi condition `0 >= 1` `false` ho gayi aur loop ruk gaya.
:::

:::fix
Task: Loop ki off-by-one condition theek karo taaki 1 se 5 tak ka sum `15` print ho.
Hint: `i < 5` sirf 4 tak chalta hai; 5 ko include karne ke liye `i <= 5` karo.
Why: `i < 5` likhne par `5` skip ho jata hai aur sum `10` aata hai.
Expected: 15
Code:
public class FixLoop {
  public static void main(String[] args) {
    int sum = 0;
    for (int i = 1; i < 5; i++) {
      sum += i;
    }
    System.out.println(sum);
  }
}
:::

## Interview Q&A

:::qa
`for` aur `while` loop me kya farak hai?
---
`for` me shuruaat, condition aur `i++` ek line me hote hain. `while` me sirf condition hoti hai.
:::

:::qa
Infinite loop kyun banta hai?
---
Jab condition kabhi `false` nahi hoti, loop rukta hi nahi. Sabse aam wajah hai `while` loop me `i++` bhool jana, kyunki phir `i` ki value kabhi badalti nahi aur condition hamesha `true` rehti hai.
:::

:::qa
`i < 5` aur `i <= 5` me kya farak hai, jab `i` `1` se shuru ho?
---
`i < 5` par loop 1, 2, 3, 4 ke liye chalega, kul 4 baar. `i <= 5` par loop 1 se 5 tak chalega, kul 5 baar.
:::

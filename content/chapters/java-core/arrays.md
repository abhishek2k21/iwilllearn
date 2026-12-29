---
title: Arrays
slug: arrays
section: java-core
description: Array ek naam ke andar same-type values ki fixed-size, 0-indexed row store karta hai, aur java.util.Arrays helper methods deta hai.
tags: [arrays, index, length]
template: concept
interview:
  prompt: "A marks array of 5 crashes in a loop, printing it shows [I@1a2b3c, and == says two identical arrays are different. In 90 seconds: explain each bug and when you would abandon the array for a List."
  junior: "Array index starts from 1, so loop should go till length. Printing array gives address because Java does not print values. == compares values but maybe types are different. List is always better than array, so we should never use array."
  senior: "Arrays are fixed-size and 0-indexed, so 5 marks live at indexes 0 to 4 and length is a field, not a method; i <= marks.length reads one slot past the end and throws ArrayIndexOutOfBoundsException, so the loop is i < marks.length. Printing the array shows its identity, so I use Arrays.toString, and == compares references, so content comparison needs Arrays.equals. New slots default to 0 or null. Trade-off: arrays are compact and fast for a known count like 5 subjects, but once the count is unknown or items are inserted and removed, ArrayList wins despite boxing overhead for objects."
---

## Why it matters

Paanch subjects ke marks rakhne hain. Bina array ke paanch alag variable banane padenge: `marks1`, `marks2`, aur aise hi. Array me ek hi naam ke andar saari values aa jati hain. Phir loop laga kar sab ek-ek karke print kar sakte hain. Code chhota aur saaf rehta hai.

### Pehle ye 3 baatein

- Variable ek naam hai jisme value store hoti hai, aur type batata hai value kis tarah ki hai; `int age = 17;` me type `int` hai.
- `int` ka matlab hai poora number, bina decimal ke, jaise `17` ya `80`.
- `for` loop matlab ek code ko baar-baar chalana; `for (int i = 0; i < 3; i++)` me `i` `0`, phir `1`, phir `2` hota hai.

## Definition

Array ek hi naam ke andar kai values rakhta hai. Saari values ek hi type ki hoti hain, jaise saare `int`. Har value ka ek number hota hai, use index kehte hain. Index `0` se shuru hota hai, `1` se nahi. Array banate time jitni values daal di, size utna hi fix ho jata hai. Baad me nayi value jod nahi sakte. `length` batata hai ki array me kul kitni values hain.

## How it works

Pehle ek chhota array banao aur uski values dekho.

```java Marks.java run
public class Marks {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        int[] marks = {80, 90, 70};
        System.out.println(marks[0]);
        System.out.println(marks[1]);
        System.out.println(marks.length);
    }
}
```

```output
80
90
3
```

Har nayi line ka matlab:

- `int[] marks = {80, 90, 70};` — `marks` naam ka array bana. `int[]` ka matlab hai: `int` values ka array. `{ }` ke andar teen values hain: `80`, `90`, `70`.
- `System.out.println(marks[0]);` — `marks[0]` matlab pehli value. Index `0` se shuru hota hai, isliye `80` print hua.
- `System.out.println(marks[1]);` — `marks[1]` matlab dusri value, `90` print hua.
- `System.out.println(marks.length);` — `marks.length` matlab kul kitni values hain. Teen values hain, isliye `3` print hua. Dhyan do, `length` ke baad brackets `()` nahi lagte.

Index aur value ka table yaad karo:

| Index | Value |
| --- | --- |
| `marks[0]` | `80` |
| `marks[1]` | `90` |
| `marks[2]` | `70` |

Teen values hain, lekin last index `2` hai, `3` nahi. Kyunki ginti `0` se shuru hoti hai. Last index hamesha `length - 1` hota hai.

Value badalna bhi easy hai. `marks[1] = 95;` likhne se dusri value `90` se badal kar `95` ho jayegi. Size wahi rahega, sirf value badlegi.

:::check
Q: `int[] a = new int[4];` mein `a` ka aakhiri valid index kya hai?
- [ ] `4`
- [x] `3`
- [ ] `5`
Why: Array indexing `0` se shuru hoti hai, isliye length `4` ke array ke valid indices `0, 1, 2, 3` hote hain.
:::

## Example

Ab loop laga kar saari values print karo. Yahi array ka sabse zyada use hai.

```java PrintMarks.java run
public class PrintMarks {
        // chhota program, output neeche hai
    public static void main(String[] args) {
        int[] marks = {80, 90, 70, 60};
        for (int i = 0; i < marks.length; i++) {
            System.out.println(marks[i]);
        }
    }
}
```

```output
80
90
70
60
```

Har line ka matlab:

- `int[] marks = {80, 90, 70, 60};` — chaar values wala array bana. `marks.length` ki value `4` hai.
- `for (int i = 0; i < marks.length; i++) {` — `i` `0` se shuru hoga. Condition hai `i < 4`. Har baar `i` 1 badhega.
- `System.out.println(marks[i]);` — `i` jo bhi hai, us index wali value print hogi.

Step by step dekho. `i` `0` par `marks[0]` yani `80` print hua. `i` `1` par `marks[1]` yani `90` print hua. `i` `2` par `70` aur `i` `3` par `60` print hua. Phir `i` `4` ho gaya. Condition `4 < 4` `false` hai, loop ruk gaya.

Ek warning. `marks[4]` likhne ki koshish mat karo. Index sirf `0` se `3` tak hai. `marks[4]` par program error dekar ruk jayega. Is error ka naam hai `ArrayIndexOutOfBoundsException`. Matlab simple hai: index range se bahar gaya. Isi liye loop me `i < marks.length` likhte hain, `i <= marks.length` nahi.

:::check
Q: `int[] a = {1, 2}; int[] b = {1, 2}; System.out.println(a == b);` kya print karega?
- [ ] `true`
- [x] `false`
- [ ] `[1, 2]`
Why: `==` dono arrays ke memory references compare karta hai, contents nahi; contents ke liye `Arrays.equals(a, b)` use karte hain.
:::

## Common mistakes

- Index `1` se shuru samajhna. Pehli value `marks[0]` hai, `marks[1]` dusri value hai.
- Loop me `i <= marks.length` likhna. Last baar `i` length ke barabar ho jayega aur index range se bahar chala jayega. Sahi hai `i < marks.length`.
- `marks.length()` brackets ke saath likhna. Array me `length` ke baad brackets nahi lagte. Sahi hai `marks.length`.

## Summary

- Array ek naam ke andar kai values rakhta hai, saari ek hi type ki.
- `int[] marks = {80, 90, 70};` aise array banta hai.
- Index `0` se shuru hota hai; pehli value `marks[0]` hai.
- `marks.length` kul values ki ginti deta hai, bina brackets ke.
- Loop me `i < marks.length` likhne se saari values surakshit print hoti hain.

## Practice

1. Khud try karo: `int[] prices = {10, 20, 30};` banao. `for` loop laga kar teeno prices ek-ek line me print karo. Condition me `prices.length` use karo.

:::answer
```java Prices.java run
public class Prices {
    public static void main(String[] args) {
        // khud try wala program
        int[] prices = {10, 20, 30};
        for (int i = 0; i < prices.length; i++) {
            System.out.println(prices[i]);
        }
    }
}
```

```output
10
20
30
```

`i` `0`, `1`, `2` hua aur teeno values print huin. `i` `3` hote hi condition `3 < 3` `false` ho gayi aur loop ruk gaya.
:::

:::fix
Task: Array index out-of-bounds bug theek karo taaki aakhiri mark `90` print ho.
Hint: 3 elements ke array mein valid indices `0, 1, 2` hote hain, `3` nahi.
Why: Zero-based indexing ki wajah se length `3` wale array ka aakhiri element `marks[2]` par hota hai.
Expected: 90
Code:
public class FixArray {
  public static void main(String[] args) {
    int[] marks = {70, 80, 90};
    System.out.println(marks[3]);
  }
}
:::

## Interview Q&A

:::qa
Array ka index `0` se kyun shuru hota hai?
---
Java me array ka pehla index hamesha `0` hota hai. Isliye teen values wale array ke index `0`, `1`, `2` hote hain aur last index `length - 1` hota hai.
:::

:::qa
`marks.length` kya deta hai?
---
Array me kul kitni values hain, woh ginti deta hai. Iske baad brackets `()` nahi lagte.
:::

:::qa
`ArrayIndexOutOfBoundsException` kab aata hai?
---
Jab index range se bahar ho, jaise chaar values wale array me `marks[4]` padhne ki koshish. Loop me `i < marks.length` likhne se yeh error nahi aata.
:::

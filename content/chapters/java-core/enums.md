---
title: Enums
slug: enums
section: java-core
description: Enum named constants ka ek fixed set define karta hai, jahan har constant ek singleton instance hota hai jo fields aur methods rakh sakta hai.
tags: [enum, constants]
template: concept
interview:
  prompt: "Order status is stored as a String and typos pass silently, ordinal() values are saved in the database, and == is used to compare statuses. In 90 seconds: how do enums fix this, and is == safe here?"
  junior: "String status is flexible, we can add new status anytime without code change. Ordinal is number of constant, saving it saves space in database. == compares reference so for enum we must use equals always."
  senior: "An enum fixes values at compile time, so Status.PAID cannot be mistyped like the string 'piad', and each constant is a singleton that can carry fields via a private constructor. With one instance per constant, == is safe and null-safe. Persisting ordinal() is the trap: inserting a constant shifts later ordinals and silently corrupts stored rows, so I save name() or an explicit code. valueOf needs the exact name or throws IllegalArgumentException. Trade-off: adding a status is a code change, but unknown values then fail loudly instead of flowing through."
---

## Why it matters

Order ka status `String` me rakho toh spelling ki galti chup chaap ghus jati hai, jaise `PAID` ki jagah `piad`. Program galti pakadta hi nahi. Enum me status pehle se tay hote hain. Galat naam likho toh compile error aata hai.

### Pehle ye 3 baatein

- `String` letters ka text hai. `"PAID"` aur `"piad"` Java ke liye do alag text hain.
- Class me field, constructor aur method hote hain.
- `==` check karta hai ki dono ek hi object hain ya nahi.

## Definition

Enum tay naam wale constants ka set hai. Constant matlab na badalne wali value. Jaise order status sirf `PENDING`, `PAID` ya `CANCELLED` ho sakta hai, iske alawa kuch nahi. Har constant ek hi object hota hai, jo field aur method bhi rakh sakta hai.

## How it works

Enum class jaisa hi hai, bas uske object pehle se tay hain:

- `enum Status { PENDING, PAID, CANCELLED }` — teen constants tay ho gaye. Bahar se `new Status()` nahi bana sakte. Constructor hamesha `private` hota hai.
- Har constant ke saath data rakh sakte ho. `PAID(1)` likhne se constructor ko `1` milta hai, jo field me rakha jata hai.
- `Status.values()` saare constants ki list deta hai, likhe gaye order me.
- `Status.valueOf("PAID")` naam se constant deta hai. Naam galat ho, jaise `"piad"`, toh `IllegalArgumentException` aata hai. Galti chhupti nahi, saamne aati hai.
- `name()` constant ka naam deta hai, jaise `"PAID"`. `ordinal()` uska number deta hai: pehla `0`, dusra `1`.
- Enum ko `==` se compare karna safe hai. Har constant ka ek hi object hai, isliye `status == Status.PAID` sahi chalta hai. `status` `null` ho tab bhi `==` error nahi deta.

Ek trap: `ordinal()` ko database me save mat karo. Beech me naya constant joda toh baad wale number badal jayenge aur purana data galat padha jayega. `name()` save karo, ya apna tay code rakho jaise `PAID(1)` wala `1`.

### Comparison: enum vs int/String constants

| Baat | `enum` | `int` constants | `String` constants |
| --- | --- | --- | --- |
| Galat value | Compile time par rukti hai | Koi bhi number ghus sakta hai | Typo compile ho jata hai |
| Example | `Status.PAID` | `int PAID = 1;` | `String PAID = "PAID";` |
| Data saath rakhna | Haan, field aur constructor se | Nahi, alag se rakhna padega | Nahi, alag se rakhna padega |
| Saare options ki list | `Status.values()` se milti hai | Khud banani padti hai | Khud banani padti hai |
| `switch` me use | Haan, saaf aur safe | Haan, par galat number bhi chalega | Haan, par typo runtime par milega |

:::check
Q: `enum` ke constructor ko `public` kyun nahi banaya ja sakta?
- [ ] `enum` mein constructor nahi hota
- [x] `enum` constants fixed hote hain, isliye bahar se `new` karke naya constant nahi banaya ja sakta
- [ ] Compiler `enum` ko `static` bana deta hai
Why: `enum` ke saare instances class load par fix hote hain, isliye uska constructor hamesha `private` hota hai.
:::

## Example

Ab poora program dekho. Har status ke saath uska code bhi rakha hai.

```java EnumDemo.java run
enum Status {
    PENDING(0),
    PAID(1),
    CANCELLED(2);

    private final int code;

    Status(int code) {
        this.code = code;
    }

    int getCode() {
        return code;
    }
}

public class EnumDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Status status = Status.PAID;
        System.out.println(status);
        System.out.println(status.getCode());
        System.out.println(status == Status.PAID);
        for (Status s : Status.values()) {
            System.out.println(s.name() + ":" + s.getCode());
        }
        System.out.println(Status.valueOf("PENDING"));
    }
}
```

```output
PAID
1
true
PENDING:0
PAID:1
CANCELLED:2
PENDING
```

Har line ka matlab:

- `enum Status {` — `Status` enum shuru hua.
- `PENDING(0), PAID(1), CANCELLED(2);` — teen constants tay hue. Har ek ke saath ek code gaya: `0`, `1`, `2`.
- `private final int code;` — har constant apna code rakhega. `final` hai, badlega nahi.
- `Status(int code) { this.code = code; }` — constructor code ko field me rakhta hai. Yeh constructor `private` hi hota hai, bahar se naya status nahi ban sakta.
- `int getCode() { return code; }` — constant ka code deta hai.
- `Status status = Status.PAID;` — `status` me `PAID` constant aaya.
- `System.out.println(status);` — `PAID` print hua.
- `System.out.println(status.getCode());` — `PAID` ka code `1` print hua.
- `System.out.println(status == Status.PAID);` — dono ek hi object hain, isliye `true` print hua. Enum me `==` safe hai.
- `for (Status s : Status.values()) {` — saare constants ek-ek karke `s` me aayenge, likhe gaye order me.
- `System.out.println(s.name() + ":" + s.getCode());` — `PENDING:0`, phir `PAID:1`, phir `CANCELLED:2` print hua.
- `System.out.println(Status.valueOf("PENDING"));` — naam `"PENDING"` se constant mila, `PENDING` print hua.

:::check
Q: `Day.MONDAY.ordinal()` kya return karta hai agar `MONDAY` `enum Day { MONDAY, TUESDAY }` mein pehla constant hai?
- [ ] `1`
- [x] `0`
- [ ] `"MONDAY"`
Why: `ordinal()` zero-based index (`0`, `1`, ...) return karta hai jismein constants declare hue hain.
:::

## Common mistakes

- Status ko `String` me rakhna. Spelling ki galti chup chaap ghus jati hai. Enum me galat naam compile error deta hai.
- `ordinal()` ko database me save karna. Beech me constant juda toh number badal jayenge aur purana data galat hoga.
- Enum ko `String` se `equals` karna, jaise `Status.PAID.equals("PAID")`. Yeh hamesha `false` dega. `valueOf` ya `name()` use karo.
- `valueOf` ko galat naam dena aur error ke liye taiyaar na rehna. Naam pakka na ho toh pehle check karo.

## Summary

- Enum tay constants ka set hai. Galat naam compile time par rukta hai.
- Har constant ek hi object hai, isliye `==` safe hai.
- Constant ke saath field aur method rakh sakte ho.
- `values()` saare constants, `valueOf` naam se constant deta hai.
- `ordinal()` save mat karo. `name()` ya apna code save karo.

## Practice

1. Khud try karo: `enum Day { MONDAY, TUESDAY, WEDNESDAY }` banao. `values()` par loop chalakar saare din print karo. Phir `Day.TUESDAY.ordinal()` print karo.

:::answer
```java MyEnum.java run
enum Day {
    MONDAY,
    TUESDAY,
    WEDNESDAY
}

public class MyEnum {
    public static void main(String[] args) {
        // khud try wala program
        for (Day day : Day.values()) {
            System.out.println(day);
        }
        System.out.println(Day.TUESDAY.ordinal());
    }
}
```

```output
MONDAY
TUESDAY
WEDNESDAY
1
```

Din likhe gaye order me print hue. `TUESDAY` dusra constant hai, isliye uska `ordinal()` `1` hai. Ginti `0` se shuru hoti hai.
:::

:::fix
Task: String `"PAID"` ko `Status.PAID` enum se sahi tarah match karo taaki `true` print ho.
Hint: Enum object `String` ke equal kabhi nahi hota; `Status.PAID == Status.valueOf(raw)` ya `Status.PAID.name().equals(raw)` likho.
Why: `Enum.equals(Object)` type mismatch par hamesha `false` deta hai kyunki `Status` aur `String` alag types hain; `valueOf(raw)` ya `name()` dono ko ek hi type mein compare karta hai.
Expected: true
Code:
public class FixEnumCompare {
  enum Status { PENDING, PAID, CANCELLED }

  public static void main(String[] args) {
    String raw = "PAID";
    boolean paid = Status.PAID.equals(raw);
    System.out.println(paid);
  }
}
:::

## Interview Q&A

:::qa
Status ke liye `String` ki jagah enum kyun?
---
`String` me spelling ki galti chup chaap ghus jati hai. Enum me sirf tay constants hain, galat naam likhne par compile error aata hai.
:::

:::qa
Enum ko `==` se compare karna safe kyun hai?
---
Har constant ka ek hi object hota hai. Isliye `status == Status.PAID` sahi chalta hai, aur `status` `null` ho tab bhi error nahi aata.
:::

:::qa
`ordinal()` save karna kyun galat hai?
---
Beech me naya constant jodne se baad wale number badal jate hain. Purana save kiya data galat constant padhega. `name()` ya apna tay code save karo.
:::

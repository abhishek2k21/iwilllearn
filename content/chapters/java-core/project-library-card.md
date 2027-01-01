---
title: Project: Library card
slug: project-library-card
section: java-core
description: Ek card naam, id, aur teen titles rakhta hai. Slip ek buffer mein banti hai. Id equals se milti hai.
tags: [project, strings, classes]
template: concept
interview:
  prompt: "A library card holds name, id and three titles; two cards with same id must match and a slip must be built efficiently. In 90 seconds: design the state and comparisons."
  junior: "Make a class with fields and borrow method adding title to list. Compare ids with == if they look same, and build slip by joining strings with plus in loop."
  senior: "Encapsulate name, id and a bounded title list, e.g. reject the 4th borrow instead of silently growing. Compare ids with equals, never ==, because equal text from different sources is different objects. Build the slip with one StringBuilder append loop instead of + creating a new String per title. Guard: return a copy or unmodifiable view of titles so callers cannot mutate card state behind borrow()."
---

## Why it matters

Ab tak class, constructor aur encapsulation alag-alag seekhe. Yeh project teeno ko jodta hai: ek library card, jisme member ka naam hai, book lene ki limit hai, aur book wapas karne ka hisaab hai.

### Pehle ye 3 baatein

- Class design hai, object asal cheez hai. Constructor object bante hi field set karta hai.
- Encapsulation matlab field `private`, method `public`, aur badlav se pehle check.
- `booksIssued++` ka matlab hai value me 1 jodo. `booksIssued--` ka matlab hai 1 ghatao.

## Definition

Library card ek class hai. Uske paas do field hain: member ka naam aur kitni book li hain. Dono `private` hain, taaki bahar se koi ginti na bigaad sake. Book lena aur wapas karna method se hota hai, aur har method pehle check karta hai ki kaam ho sakta hai ya nahi.

## How it works

Project ko teen hisso me samjho.

Pehla hissa, data: `memberName` aur `booksIssued` field. Dono `private` hain.

Dusra hissa, shuruaat: constructor naam leta hai aur `booksIssued` ko `0` set karta hai. Naya card matlab koi book nahi li.

Teesra hissa, kaam: `issueBook()` pehle check karta hai ki books `3` se kam hain ya nahi. Kam hon to ginti badhti hai. `3` ho jayein to `Limit reached` print hota hai aur ginti nahi badhti. `returnBook()` check karta hai ki ginti `0` se badi ho. Badi ho to ginti ghatti hai.

Dhyan do, limit wala number `3` sirf ek jagah hai. Kal limit `5` karni ho to sirf ek line badlegi.

:::check
Q: Library Card project mein `issuedCount` ko `private` rakh kar sirf `issueBook()` aur `returnBook()` methods se badalna kis rule ko enforce karta hai?
- [ ] Inheritance
- [x] Encapsulation — taaki koi bahar se direct negative ya limit se zyada count set na kar sake
- [ ] Polymorphism
Why: State ko `private` rakhne aur methods ke through update karne se business rules (jaise max borrow limit) safe rehte hain.
:::

| Kaam | Pehle check | Check fail ho to |
| --- | --- | --- |
| `issueBook()` | Books `3` se kam hain | `Limit reached` print hota hai, count nahi badhta |
| `returnBook()` | Count `0` se bada hai | Count nahi ghatta |
| `printCard()` | Koi check nahi | Member aur count print hota hai |

## Example

Ab poora program dekho. Rahul 4 baar book lene ki koshish karta hai, chauthi baar limit aa jati hai.

```java LibraryCardDemo.java run
class LibraryCard {
    private String memberName;
    private int booksIssued;

    LibraryCard(String memberName) {
        this.memberName = memberName;
        this.booksIssued = 0;
    }

    public void issueBook() {
        if (booksIssued < 3) {
            booksIssued++;
            System.out.println("Book issued. Total: " + booksIssued);
        } else {
            System.out.println("Limit reached");
        }
    }

    public void returnBook() {
        if (booksIssued > 0) {
            booksIssued--;
            System.out.println("Book returned. Total: " + booksIssued);
        } else {
            System.out.println("No book to return");
        }
    }

    public void printCard() {
        System.out.println(memberName + " has " + booksIssued + " books");
    }
}

public class LibraryCardDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        LibraryCard card = new LibraryCard("Rahul");
        card.issueBook();
        card.issueBook();
        card.issueBook();
        card.issueBook();
        card.returnBook();
        card.printCard();
    }
}
```

```output
Book issued. Total: 1
Book issued. Total: 2
Book issued. Total: 3
Limit reached
Book returned. Total: 2
Rahul has 2 books
```

Har line ka matlab:

- `class LibraryCard {` — library card ki class shuru hui.
- `private String memberName;` — member ka naam, `private` hai.
- `private int booksIssued;` — li hui books ki ginti, yeh bhi `private` hai.
- `LibraryCard(String memberName) {` — constructor naam leta hai.
- `this.memberName = memberName;` — naam field me set hua.
- `this.booksIssued = 0;` — naye card par koi book nahi hai.
- `public void issueBook() {` — book lene wala method.
- `if (booksIssued < 3) {` — check: books limit se kam hain ya nahi.
- `booksIssued++;` — ginti ek badhi.
- `System.out.println("Book issued. Total: " + booksIssued);` — nayi ginti ke saath message print hua.
- `System.out.println("Limit reached");` — limit poori ho to yeh print hota hai, ginti nahi badhti.
- `public void returnBook() {` — book wapas karne wala method.
- `if (booksIssued > 0) {` — check: wapas karne ke liye book hai ya nahi.
- `booksIssued--;` — ginti ek ghati.
- `public void printCard() {` — card ki jaankari print karne wala method.
- `LibraryCard card = new LibraryCard("Rahul");` — Rahul ka card bana, books `0`.
- `card.issueBook();` teen baar chala — ginti `1`, phir `2`, phir `3` hui.
- Chautha `card.issueBook();` — limit poori thi, `Limit reached` print hua.
- `card.returnBook();` — ek book wapas hui, ginti `2` hui.
- `card.printCard();` — `Rahul has 2 books` print hua.

:::check
Q: Agar ek student ki card limit `3` books hai aur usne pehle se `3` books issue kar rakhi hain, toh 4th `issueBook()` call par kya hona chahiye?
- [ ] Count `4` ho jana chahiye
- [x] Request reject honi chahiye aur count `3` hi rehna chahiye
- [ ] Count `0` par reset hona chahiye
Why: Domain invariant ("max 3 books") tabhi sach rehta hai jab method limit check karke extra issue ko block kare.
:::

## Common mistakes

- Field ko `private` na rakhna. Phir koi `card.booksIssued = 100;` likh kar limit tod sakta hai.
- `issueBook()` me limit ka check bhool jana. Bina check ke kitni bhi book ja sakti hai.
- `returnBook()` me `0` wala check bhool jana. Bina check ke ginti negative ho sakti hai.

## Summary

- Project me class, constructor aur encapsulation ek saath kaam karte hain.
- Field `private` rakho, kaam `public` method se karo.
- Har badlav se pehle check lagao: limit aur zero dono.
- Constructor shuruaati value set karta hai, jaise books `0`.
- Limit jaisi value ek jagah rakho, taaki badalna easy ho.

## Practice

1. Khud try karo: Apna card banao: `LibraryCard` class waisi hi rakho, lekin member ka naam `"Meera"` rakho. 2 baar `issueBook()` chalao, phir `printCard()` chalao.

:::answer
```java MyCard.java run
class LibraryCard {
    private String memberName;
    private int booksIssued;

    LibraryCard(String memberName) {
        this.memberName = memberName;
        this.booksIssued = 0;
    }

    public void issueBook() {
        if (booksIssued < 3) {
            booksIssued++;
            System.out.println("Book issued. Total: " + booksIssued);
        } else {
            System.out.println("Limit reached");
        }
    }

    public void printCard() {
        System.out.println(memberName + " has " + booksIssued + " books");
    }
}

public class MyCard {
    public static void main(String[] args) {
        // khud try wala program
        LibraryCard card = new LibraryCard("Meera");
        card.issueBook();
        card.issueBook();
        card.printCard();
    }
}
```

```output
Book issued. Total: 1
Book issued. Total: 2
Meera has 2 books
```

Do book issue hui, isliye aakhir me `Meera has 2 books` print hua.
:::

:::fix
Task: `LibraryCard` mein limit check ka off-by-one bug theek karo taaki max limit `3` par 4 calls ke baad bhi `3` hi print ho.
Hint: `if (issued > 3)` ko `if (issued >= 3)` karo taaki `3` books hone par agli book block ho jaye.
Why: `issued > 3` tabhi rukta hai jab count `4` ho chuka ho, jisse limit toot kar `4` books issue ho jati hain.
Expected: 3
Code:
public class FixCardLimit {
  public static void main(String[] args) {
    LibraryCard card = new LibraryCard();
    card.issue();
    card.issue();
    card.issue();
    card.issue();
    System.out.println(card.getIssued());
  }
}

class LibraryCard {
  private int issued = 0;

  public void issue() {
    if (issued > 3) {
      return;
    }
    issued++;
  }

  public int getIssued() {
    return issued;
  }
}
:::

## Interview Q&A

:::qa
Is project me field `private` kyu rakhe hain?
---
Bahar se koi books ka count seedha na badal sake. Count sirf `issueBook()` aur `returnBook()` se badalta hai, check ke baad.
:::

:::qa
`issueBook()` me limit ka check kyu hai?
---
Ek member zyada se zyada `3` book le sakta hai. Limit poori ho to count nahi badhta aur `Limit reached` print hota hai.
:::

:::qa
Constructor is project me kya karta hai?
---
Constructor member ka naam set karta hai aur books ka count `0` se shuru karta hai.
:::

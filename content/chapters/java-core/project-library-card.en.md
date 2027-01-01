---
title: Project: Library Card
slug: project-library-card
section: java-core
description: One card holds a name, an id, and up to three titles. The slip is built in one buffer. The id matches with equals.
tags: [project, strings, classes]
template: concept
interview:
  prompt: "A library card holds name, id and three titles; two cards with same id must match and a slip must be built efficiently. In 90 seconds: design the state and comparisons."
  junior: "Make a class with fields and borrow method adding title to list. Compare ids with == if they look same, and build slip by joining strings with plus in loop."
  senior: "Encapsulate name, id and a bounded title list, e.g. reject the 4th borrow instead of silently growing. Compare ids with equals, never ==, because equal text from different sources is different objects. Build the slip with one StringBuilder append loop instead of + creating a new String per title. Guard: return a copy or unmodifiable view of titles so callers cannot mutate card state behind borrow()."
---

## Why it matters

Till now class, constructor, and encapsulation were learnt separately. This project joins all three: a library card, which has the member name, a limit for taking books, and an account of returning books.

### First, these 3 things

- A class is a design, an object is the real thing. A constructor sets fields as soon as the object is made.
- Encapsulation means field `private`, method `public`, and a check before a change.
- `booksIssued++` means add 1 to the value. `booksIssued--` means subtract 1.

## Definition

A library card is a class. It has two fields: the member name and how many books are taken. Both are `private`, so no one from outside can spoil the count. Taking a book and returning a book happen through methods, and every method first checks whether the work can happen or not.

## How it works

Understand the project in three parts.

First part, data: the `memberName` and `booksIssued` fields. Both are `private`.

Second part, start: the constructor takes the name and sets `booksIssued` to `0`. A new card means no book is taken.

Third part, work: `issueBook()` first checks whether the books are less than `3` or not. If they are less, the count increases. If they become `3`, `Limit reached` prints and the count does not increase. `returnBook()` checks whether the count is bigger than `0`. If it is bigger, the count decreases.

Notice, the limit number `3` is in only one place. Tomorrow, if the limit has to become `5`, only one line will change.

:::check
Q: In the Library Card project, keeping `issuedCount` `private` and changing it only via `issueBook()` and `returnBook()` enforces which principle?
- [ ] Inheritance
- [x] Encapsulation — preventing outside code from setting invalid counts
- [ ] Polymorphism
Why: Hiding the field ensures every update passes through methods that check borrow limits.
:::

| Work | Check first | If the check fails |
| --- | --- | --- |
| `issueBook()` | Books are less than `3` | `Limit reached` prints, the count does not increase |
| `returnBook()` | The count is bigger than `0` | The count does not decrease |
| `printCard()` | No check | The member and count print |

## Example

Now look at the full program. Rahul tries to take a book 4 times; the fourth time, the limit comes.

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

What each line means:

- `class LibraryCard {` — the library card class starts.
- `private String memberName;` — the member name; it is `private`.
- `private int booksIssued;` — the count of taken books; this is also `private`.
- `LibraryCard(String memberName) {` — the constructor takes the name.
- `this.memberName = memberName;` — the name is set in the field.
- `this.booksIssued = 0;` — on a new card, there is no book.
- `public void issueBook() {` — the method to take a book.
- `if (booksIssued < 3) {` — check: are the books less than the limit or not.
- `booksIssued++;` — the count increases by one.
- `System.out.println("Book issued. Total: " + booksIssued);` — the message prints with the new count.
- `System.out.println("Limit reached");` — if the limit is full, this prints; the count does not increase.
- `public void returnBook() {` — the method to return a book.
- `if (booksIssued > 0) {` — check: is there a book to return or not.
- `booksIssued--;` — the count decreases by one.
- `public void printCard() {` — the method to print the card information.
- `LibraryCard card = new LibraryCard("Rahul");` — the card of Rahul is made, books `0`.
- `card.issueBook();` ran three times — the count became `1`, then `2`, then `3`.
- The fourth `card.issueBook();` — the limit was full, `Limit reached` printed.
- `card.returnBook();` — one book was returned, the count became `2`.
- `card.printCard();` — `Rahul has 2 books` printed.

:::check
Q: If a card's max limit is `3` books and `3` are already issued, what should a 4th `issueBook()` call do?
- [ ] Increment `issuedCount` to `4`
- [x] Reject the issue and keep `issuedCount` at `3`
- [ ] Reset `issuedCount` to `0`
Why: The method must guard the invariant so the borrowed count never exceeds the card limit.
:::

## Common mistakes

- Not keeping the fields `private`. Then someone can write `card.booksIssued = 100;` and break the limit.
- Forgetting the limit check in `issueBook()`. Without a check, any number of books can go.
- Forgetting the `0` check in `returnBook()`. Without a check, the count can become negative.

## Summary

- In the project, class, constructor, and encapsulation work together.
- Keep fields `private`, do work through `public` methods.
- Put a check before every change: both limit and zero.
- The constructor sets the starting value, like books `0`.
- Keep a value like the limit in one place, so changing it is easy.

## Practice

1. Try it yourself: make your own card: keep the `LibraryCard` class the same, but keep the member name `"Meera"`. Run `issueBook()` 2 times, then run `printCard()`.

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

Two books were issued, so in the end `Meera has 2 books` printed.
:::

:::fix
Task: Fix the off-by-one guard in `LibraryCard.issue()` so 4 borrow attempts never exceed the max limit of `3`.
Hint: Change `if (issued > 3)` to `if (issued >= 3)`.
Why: Checking `issued > 3` allows a 4th book to be issued when `issued` is already `3`.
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
Why are the fields `private` in this project?
---
So no one from outside can change the book count directly. The count changes only through `issueBook()` and `returnBook()`, after a check.
:::

:::qa
Why is there a limit check in `issueBook()`?
---
One member can take at most `3` books. If the limit is full, the count does not increase and `Limit reached` prints.
:::

:::qa
What does the constructor do in this project?
---
The constructor sets the member name and starts the book count from `0`. So a new card always starts with no books taken.
:::

---
title: Object class
slug: object-class
section: java-core
description: Every class is an Object, and toString, equals, and hashCode fix printing and the same-value check.
tags: [object, equals, tostring]
template: concept
interview:
  prompt: "Two Card objects with the same id both enter a HashSet, printing a card shows Card@6d06d69c, and a card vanishes from a HashMap after its id changes. In 90 seconds: explain the Object contract behind all three."
  junior: "HashSet allows duplicates if objects are different memory locations, that is correct. Printing shows address because toString is not called automatically. Changing id after putting in map is fine, map will search again with new id."
  senior: "Every class extends Object, whose default equals and hashCode are identity-based, so two Cards with id 7 are unequal until I override both together: equal objects need equal hash codes, or HashSet buckets them apart and never compares. toString must be overridden to print fields instead of Card@6d06d69c. Mutating a hashCode field after insertion strands the entry in the wrong bucket, so keys stay effectively immutable. I compare String fields with equals, handle null and type, and consider a record, which generates all three consistently."
---

## Why it matters

Two cards have the same id, still the set keeps both. On printing a card, strange text like `Card@6d06d69c` comes. The root of both mistakes is one: the default methods of the `Object` class.

### First, these 3 things

- Objects are made of every class. `new` makes a new object.
- `HashSet` does not keep duplicates. To recognise a duplicate, it uses `hashCode()` and `equals()`.
- `@Override` means: writing the parent class's method again in your own way.

## Definition

In Java, every class is a child of the `Object` class, whether you write `extends` or not. So every object gets the methods of `Object`: `toString()`, `equals()`, and `hashCode()`. Default means already received. The default way is often not of our use, so we override them.

## How it works

Understand three methods:

| Method | What the default does | Why override |
| --- | --- | --- |
| `toString()` | Gives text like `Card@6d06d69c` | Real data should show in print |
| `equals()` | Only the same object is equal | Two objects with the same id should be equal |
| `hashCode()` | Gives a different number to every object | Equal objects should get the same number |

`System.out.println(card)` calls `card.toString()` from inside. If you do not override, the class name and a hex number are printed. Hex means a number with 0-9 and a-f.

`HashSet` and `HashMap` first choose a bucket from `hashCode()`, then check inside the bucket with `equals()`. From this, one fixed rule is made:

- If two objects are equal by `equals()`, their `hashCode()` should also be equal.
- So if you override `equals()`, override `hashCode()` together. Doing only one is a bug.
- The reverse is not needed: even when `hashCode()` is equal, objects may not be equal. Then `equals()` does the final check.

While writing `equals()`, keep three checks: the other object is not `null`, it is of the same class or not, and the real field is equal or not. `instanceof` checks the class. Compare a `String` field with `equals()`, not with `==`.

One more trap: after putting an object in a `HashSet`, if you change the field on which `hashCode()` is made, the object gets stuck in the wrong bucket. Then `contains` cannot find it. So do not let a key like id change; keep the field `final`. `final` means set once, then it cannot change.

For a small data class, there is also `record`. It makes `toString()`, `equals()`, and `hashCode()` correctly by itself.

:::check
Q: If you override `equals()` in a class without overriding `hashCode()`, which collections break?
- [ ] `ArrayList`
- [x] `HashMap` and `HashSet`
- [ ] `StringBuilder`
Why: Hash-based collections locate buckets using `hashCode()`; unequal hash codes for equal objects break lookups.
:::

## Example

Now see the full program. The id of two cards is one, so only one card stays in the set.

```java ObjectDemo.java run
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

class Card {
    final String id;

    Card(String id) {
        this.id = id;
    }

    @Override
    public String toString() {
        return "Card " + id;
    }

    @Override
    public boolean equals(Object o) {
        return (o instanceof Card c) && Objects.equals(id, c.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}

public class ObjectDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Card c1 = new Card("L18");
        Card c2 = new Card("L18");
        Card c3 = new Card("L19");
        System.out.println(c1);
        System.out.println(c1.equals(c2));
        System.out.println(c1.hashCode() == c2.hashCode());
        Set<Card> cards = new HashSet<>();
        cards.add(c1);
        cards.add(c2);
        cards.add(c3);
        System.out.println(cards.size());
    }
}
```

```output
Card L18
true
true
2
```

Meaning of every line:

- `import java.util.HashSet;` — the `HashSet` class is brought in.
- `import java.util.Objects;` — the `Objects` class is brought in. It helps in `equals` and `hashCode`.
- `import java.util.Set;` — `Set` is brought in.
- `class Card {` — the `Card` class starts. It is a child of `Object` by itself.
- `final String id;` — every card's id. It is `final`, so once set it will not change.
- `Card(String id) { this.id = id; }` — the constructor keeps the id in the field.
- `public String toString() { return "Card " + id; }` — on print, clean text like `Card L18` will be found.
- `public boolean equals(Object o) {` — the method to check equality with another object.
- `return (o instanceof Card c) && Objects.equals(id, c.id);` — `true` only if the other object is a `Card` and both ids are equal. If `o` is `null`, `instanceof` gives `false`.
- `public int hashCode() { return Objects.hashCode(id); }` — the hash number is made from the id. Same id, same number.
- `Card c1 = new Card("L18");` — the first card is made, id `L18`.
- `Card c2 = new Card("L18");` — the second card is made, id again `L18`. The object is different, the id is one.
- `Card c3 = new Card("L19");` — the third card is made, id `L19`.
- `System.out.println(c1);` — `toString()` ran, `Card L18` is printed.
- `System.out.println(c1.equals(c2));` — both ids are one, so `true` is printed.
- `System.out.println(c1.hashCode() == c2.hashCode());` — the same hash number is made from the same id, so `true` is printed.
- `Set<Card> cards = new HashSet<>();` — an empty set is made.
- `cards.add(c1);` — the first card went into the set.
- `cards.add(c2);` — the hash and id of `c2` are like `c1`, so the set took it as duplicate and did not take it.
- `cards.add(c3);` — `L19` is a different id, so this card went into the set.
- `System.out.println(cards.size());` — there are 2 cards in the set, so `2` is printed.

:::check
Q: If a class does not override `toString()`, what does `System.out.println(obj)` print?
- [ ] JSON of all fields
- [x] `ClassName@hexHashCode`
- [ ] An empty string
Why: `Object.toString()` defaults to the class name followed by `@` and the unsigned hex hash code.
:::

## Common mistakes

- Overriding only `equals()` and forgetting `hashCode()`. Equal objects will go to different buckets and the set will keep duplicates.
- Not overriding `toString()`. In print, text like `Card@6d06d69c` will come instead of data.
- Comparing a `String` field with `==` inside `equals()`. `==` checks the object, not the letters. Use `Objects.equals`.
- Changing the id after putting it in the set. The object will get stuck in the wrong bucket and `contains` will not find it.

## Summary

- Every class is a child of `Object`. `toString()`, `equals()`, `hashCode()` are found from there.
- If you override `toString()`, clean data shows in print.
- Always override `equals()` and `hashCode()` together.
- The `hashCode()` of equal objects should be equal.
- Keep the key field `final`, so the stuck-in-set bug does not come.

## Practice

1. Try yourself: make a `Student` class with `final int roll`. Make `equals()` and `hashCode()` on roll. Put two students of roll `7` and one of roll `8` in a set. Print the size of the set.

:::answer
```java MyObject.java run
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

class Student {
    final int roll;

    Student(int roll) {
        this.roll = roll;
    }

    @Override
    public boolean equals(Object o) {
        return (o instanceof Student s) && roll == s.roll;
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(roll);
    }
}

public class MyObject {
    public static void main(String[] args) {
        // khud try wala program
        Set<Student> students = new HashSet<>();
        students.add(new Student(7));
        students.add(new Student(7));
        students.add(new Student(8));
        System.out.println(students.size());
    }
}
```

```output
2
```

The two students of roll `7` were taken as equal, so only one stayed in the set. Roll `8` is different. Size `2` is printed.
:::

:::fix
Task: Complete the `equals`/`hashCode` contract on `Card` so `HashSet` deduplicates `"L18"` and prints `1`.
Hint: Override `hashCode()` in `Card` with `@Override public int hashCode() { return Objects.hashCode(id); }`.
Why: Without overriding `hashCode()`, two equal `Card` instances receive different identity hashes so `HashSet` stores both instead of recognizing the duplicate.
Expected: 1
Code:
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class FixCardHash {
  static class Card {
    final String id;
    Card(String id) { this.id = id; }

    @Override
    public boolean equals(Object o) {
      return (o instanceof Card c) && Objects.equals(id, c.id);
    }
  }

  public static void main(String[] args) {
    Set<Card> cards = new HashSet<>();
    cards.add(new Card("L18"));
    cards.add(new Card("L18"));
    System.out.println(cards.size());
  }
}
:::

## Interview Q&A

:::qa
If `equals()` is overridden, why is `hashCode()` needed?
---
`HashSet` first chooses a bucket from `hashCode()`. If the hash of equal objects is different, they will go to different buckets, the `equals()` check will not happen, and the duplicate will stay in the set.
:::

:::qa
Why does `Card@6d06d69c` come in print?
---
This is the default `toString()` of `Object`: the class name and a hex hash number. Override `toString()` in your class and clean data will print.
:::

:::qa
Why is an object put in a set not found later?
---
The field on which `hashCode()` is made was changed. The object is in the old bucket, but searching happens in the new bucket. So keep the key field `final`.
:::

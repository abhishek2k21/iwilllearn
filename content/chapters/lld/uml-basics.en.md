---
title: "Class boxes and multiplicity"
slug: uml-basics
section: lld
description: "A Cart box names the class, one field, and one method. Asha's link holds two ticket ids, 12 and 13."
tags: ["uml", "association", "multiplicity"]
code: java
template: concept
interview:
  prompt: "Draw the class diagram for a shopper with tickets and a cart, then defend it: what goes in each box, what multiplicity sits on the shopper-ticket line, and who owns a ticket if it is shared?"
  junior: "I will draw boxes with class names and connect them with lines, keep an int orderCount on the shopper, and mark the ticket line one-to-one because the example shopper has tickets. Diamonds and arrows are mostly decoration."
  senior: "Each box lists the class name, the fields it remembers, and the methods that change them. The shopper holds a List of tickets as the single source of truth, deriving count and ids from it instead of a counter that can drift, and the line reads 1 to 0..* because the list starts empty and grows with each add; 1..* would require rejecting an empty list. Ownership must match code: composition only if tickets die with the shopper, aggregation if a shared ticket survives, and inheritance arrows point child to parent. Update the diagram with the code, or delete it before it lies."
---

## Why it matters

A house plan draws each room as a box and each door as a line joining two rooms. The number written beside a door says how many rooms it connects, so nobody later builds a second door where the plan allowed only one.

A class diagram is the set of boxes and lines you point at on a whiteboard. The top of a box holds the class name, the middle lists its fields, the bottom lists its methods, and the line between two boxes is never just decoration. That line declares that one object knows about another, while the number at each end specifies how many. Interviewers ask about multiplicity because writing the wrong number turns a second `add` call into a contradiction. In real design reviews, teammates inspect the fields and link cardinalities, not just the class names.

## Definition

A class box has three sections: the class name, its fields, and its methods—and the resulting drawing is called a class diagram. An association is a field that references another object, while the number at an end of that line, called multiplicity, specifies how many objects the link may hold.

As a quick example, the first program prints a box for `Cart` with field `itemCount` and method `addItem`, and the second links `Asha` to tickets `12` and `13`, printing `Asha orders 2 ids 12,13`.

## How it works

### Read the box from top to bottom

`ClassCard` defines a `box` method that prints three lines: `class` with the class name, `field` with the field name, and `method` with the method name. For `Cart`, `itemCount`, and `addItem`, those three lines form a single class box in text. The top names the noun (the class), the middle lists the state the object remembers, and the bottom names the verb that updates that state.

A box with only a class name is not a complete design, because saying `Cart` alone reveals neither what the object stores nor how callers modify it. Naming `itemCount` shows that the count is a number, and `addItem` identifies the method that increments it; without the method you cannot see who mutates the state, and without the field the method has nothing to update. In an interview, always read a class box from top to bottom—name, field, method—because if any of the three is missing, the box is still incomplete.

### An association is another object, not a number

In `OrderLink`, a `Shopper` holds a `name` and a `List<ShopTicket>`, where each `ShopTicket` has an `id`. That list is the association—not an `int count`—with `add` appending a ticket and `summary` joining the shopper's name, the list size, and every ticket id. After adding tickets `12` and `13` for Asha, the list size is `2` and the ids are `12,13` with a comma between them and none before the first id, producing `Asha orders 2 ids 12,13`.

If you stored only an `int orderCount`, you could never print the ticket ids—and worse, a separate counter could drift out of sync, showing `2` while the list holds `12` and `99`, or `1` while the list holds two items. Keeping the list of objects as the single source of truth lets both the size and every id come directly from the tickets without maintaining a separate counter.

`StringBuilder` is only used here to format the output string and is not part of the diagram. The loop inserts a comma only when `i > 0` so there is no leading comma before the first id, and `ArrayList` preserves the exact order in which `add` was called.

### Match the end number to the code

On the customer side, a multiplicity of `1` means the ticket list belongs to a single `Shopper`, matching the single `name` string on that object. On the orders side, the list starts empty (`0`) and grows with each `add` call (becoming `2` after two additions). A multiplicity that allows zero or more objects is written `0..*` (or `*`), whereas `1..*` requires at least one. Because this program never rejects an empty list, the lower bound is `0`, and the sample's size of `2` falls cleanly within `0..*`.

Writing `1` on the orders end would contradict the code, since a second `add` breaks "exactly one." Similarly, `1..*` allows two items but forbids zero. Seeing two ids in the sample output does not mean the diagram should say "exactly 2"—two is merely the outcome of this particular run, whereas the multiplicity expresses the rule that `add` permits: starting at zero and growing without a fixed cap.

If the domain rule required every shopper to have at least one ticket, the diagram would use `1..*` and the code would have to reject an empty list. Since this implementation has no such check, keep the diagram and code aligned: never draw a stricter multiplicity than the code enforces, and never leave the code looser than the diagram promises.

| | Number field | Association |
| --- | --- | --- |
| What it is | A count stored in an `int` | A list that holds other objects |
| Syntax | `int itemCount` | `List<ShopTicket> tickets` |
| When to use | You only need how many | You must print each id |
| Speed or memory | One integer | One object per ticket |
| Common pitfall | The count and the real tickets drift apart | Writing `1` on an end while the list grows |

Pick an association when you need the ids, because an `int` cannot hold id `12` and id `13`. Pick a number field when the question is only the count and no id is required.

### Arrows say who owns whom

The line between two boxes is not one thing. A plain line is an association: one object holds a reference to another. A hollow diamond on the whole end is aggregation: the part can live without the whole, like a ticket that still exists if the shopper list is deleted. A filled diamond is composition: the part dies with the whole, like order lines that mean nothing without their order. An arrow with a hollow triangle points from child to parent for inheritance, so `Bike ----|> Ride` reads "bike is a ride". A dashed arrow is a dependency: the class only uses the other in a method, it does not store it.

This diagram matches the `OrderLink` code below, field for field and method for method.

```text
+----------------+ 1        0..* +----------------+
|    Shopper     |----------------|  ShopTicket    |
|----------------|                |----------------|
| name           |                | id             |
| tickets        |                |----------------|
|----------------|                |                |
| add(ticket)    |                +----------------+
| summary()      |
+----------------+
```

Failure modes to watch for:

- The diagram says composition but the code shares one ticket object between two shoppers. Deleting one shopper must not delete a shared ticket. Draw the diamond the code actually follows.
- The triangle points the wrong way, from parent to child. The reader then thinks `Ride` extends `Bike`. The arrowhead always touches the parent.
- Every getter and setter is drawn, so the box becomes a wall of text and the real link is lost. Draw the fields and the methods that change them. A diagram is a map, not a copy of the file.
- The diagram is drawn once and never updated, so it slowly lies. When multiplicity or ownership changes in code, change the line in the same commit, or delete the diagram.

## Example

What will the Cart box say in three lines? Guess the name, the field, and the method before the output.

```java ClassCard.java run
public class ClassCard {
    static void box(String name, String field, String method) {
        System.out.println("class " + name);
        System.out.println("field " + field);
        System.out.println("method " + method);
    }

    public static void main(String[] args) {
        // A class box in words: name, one field, one method.
        box("Cart", "itemCount", "addItem");
    }
}
```

**Expected output**

```output
class Cart
field itemCount
method addItem
```

The first line is the class name `Cart`. The second line is the field `itemCount`. The third line is the method `addItem`. The three lines together are one box. Only `class Cart` would leave both the data and the verb unknown.

Asha adds two tickets, `12` and `13`. What will the size and the ids look like? Guess the line before the output.

```java OrderLink.java run
class ShopTicket {
    final int id;

    ShopTicket(int id) {
        this.id = id;
    }
}

class Shopper {
    final String name;
    private final java.util.List<ShopTicket> tickets = new java.util.ArrayList<>();

    Shopper(String name) {
        this.name = name;
    }

    void add(ShopTicket ticket) {
        tickets.add(ticket);
    }

    String summary() {
        StringBuilder text = new StringBuilder();
        text.append(name).append(" orders ").append(tickets.size()).append(" ids ");
        for (int i = 0; i < tickets.size(); i++) {
            if (i > 0) {
                text.append(",");
            }
            text.append(tickets.get(i).id);
        }
        return text.toString();
    }
}

public class OrderLink {
    public static void main(String[] args) {
        // Association: one shopper links to many tickets. Multiplicity 1 to many.
        Shopper shopper = new Shopper("Asha");
        shopper.add(new ShopTicket(12));
        shopper.add(new ShopTicket(13));
        System.out.println(shopper.summary());
    }
}
```

**Expected output**

```output
Asha orders 2 ids 12,13
```

`name` is `Asha`. After two `add` calls, `size` is `2`. The loop writes `12`, then a comma, then `13`. There is no comma before the first id, because `i > 0` is false the first time. This list is the association. An `int` does not give these ids.

Try it yourself. Asha has only one `add`, id `12`. What does `summary` return?

:::answer
`Asha orders 1 ids 12`. The size is `1`. The loop runs once, `i` is `0`, so no comma is written. `1..*` allows this print. A diagram that says exactly `2` would call this run wrong, because the code also accepts one ticket.
:::

## Common mistakes

- Writing only the class name and calling that a finished box.
- Storing an `int` count instead of tickets, then being unable to print the ids.
- Writing `1` on the order end when a second `add` grows the list.
- Reading `1..*` as "however many the sample has, so two". `1..*` allows one, and it does not allow zero.
- Calling an empty list `1..*` when this code has no refusal for zero tickets.

## Summary

- **Class box.** Name on top, field in the middle, method at the bottom. The sample is `Cart`, `itemCount`, `addItem`.
- **Association.** A `Shopper` holds a list of tickets. The count is not a separate `int`.
- **Two ids.** Asha adds `12` and `13`. The print is `Asha orders 2 ids 12,13`.
- **Ends.** The customer side is `1`. The order side is `0..*`, because the list starts empty.
- **Two is not the rule.** Two is the size of this run. The diagram does not say "exactly 2".

The next chapter is Factory and builder, where an object is chosen by name and an optional part is set by its own call.

## Practice

1. A shopper adds tickets 21, 22, and 23, and the orders end of the diagram says `0..*`. How many tickets does the summary report, and does the diagram still hold?

:::answer
Three tickets, with ids `21,22,23` in add order. The diagram holds, because `0..*` allows zero, three, or any larger count. It would break only if the end said `1` or `1..2`, since three is outside both.
:::

2. The field `itemCount` is `2`, and there is no link to the ids `12` and `13`. Why can the ids not be printed?

:::answer
An `int` stores only a number. It has no ticket object, so `12` and `13` have nowhere to live. An association list holds those objects, and `summary` reads the id with `tickets.get(i).id`. The count should come from the list `size`, not from a separate field, or the two can disagree.
:::

## Interview Q&A

:::qa
Why does a class box have three lines?
---
The top is the class name, such as `Cart`. The middle is the field the object remembers, such as `itemCount`. The bottom is the method that can change the field, such as `addItem`. A name alone does not say what the data is or which call changes it. Without the three lines the box is a label, not a design.
:::

:::qa
What is the difference between an association and an integer count?
---
An association is a list of other objects. A `Shopper` holds `ShopTicket` objects, and each ticket has an `id`. An integer is only one number. It cannot keep `12` and `13` apart. `summary` takes both the size and the ids from the list. A separate count field can disagree with the list, so this program does not assign a counter.
:::

:::qa
What is the difference between 1..* and 0..*, and which one fits this program?
---
`1..*` means at least one, and more than one is allowed. `0..*` also allows zero. A `Shopper` list is created empty, and the size is `0` before the first `add`. The code does not reject that state. The order end is therefore `0..*`. After the sample the size is `2`, which is inside that range. `1` would be wrong, because the second add breaks exactly-one.
:::

:::qa
Where does Asha's line put the comma?
---
`summary` appends the name, then ` orders `, then the size, then ` ids `. The loop writes each id. A comma is written when the index is greater than `0`. There is no comma before the first id `12`, and there is one comma between `12` and `13`. The print is `Asha orders 2 ids 12,13`. `ArrayList` keeps the order of `add`.
:::

**Say it in the interview:** The multiplicity on the line must match what the code allows, and the diamond says whether the part can live without the whole.

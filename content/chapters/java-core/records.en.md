---
title: Records
slug: records
section: java-core
description: A Java record is a shallowly immutable data carrier that generates its constructor, accessors, equals, hashCode, and toString from a single header.
tags: [record, equals, tostring]
template: concept
interview:
  prompt: "A DTO class needs constructor, getters, equals, hashCode and toString, and someone mutates a list inside it. In 90 seconds: what does a record give you and what does it not?"
  junior: "Record is short class for data; compiler makes getters and equals. It is fully immutable, so list inside also cannot change. Use records instead of all classes and beans."
  senior: "record Point(int x, int y) generates canonical constructor, accessors x(), equals, hashCode and toString from the header, and fields are final. It is shallowly immutable: a List component can still be mutated unless the compact constructor copies it with List.copyOf. Trade-off versus a bean: no setters or no-arg constructor, so frameworks needing those may not fit; validation belongs in the compact constructor, e.g. rejecting negative age."
---

## Why it matters

Even in a class that only holds data, the constructor, getter, `equals`, `hashCode`, and `toString` have to be written by hand. Forget one field and a bug comes. In a `record`, tell the data in one line; the compiler makes the rest.

### First, these 3 things

- A class keeps data and work together. An object is the real thing made from that class.
- A constructor gives values at the time of making an object, like `new Student("Meera", 86)`.
- `equals` checks whether the values of two objects are equal or not.

## Definition

A `record` is a class that only holds data. On writing `record Student(String name, int score)`, the compiler itself makes the constructor, the `name()` and `score()` methods, `equals`, `hashCode`, and `toString`. The `name` and `score` written in the header are called components. A component means one part of the record's data.

## How it works

The fields of a record are `final`. `final` means the value will not change after being set once. So there is no setter in a record. To read a value, write `a.name()`, not `a.getName()`.

A record is shallowly immutable. Immutable means it cannot be changed. Shallowly means only the top value is fixed. If a component is a `List`, the values inside the list can still change. To stop that, make a copy with `List.copyOf(...)` in the compact constructor.

The compact constructor is a special constructor of a record in which only checks are written. In the program above, if `score < 0`, an error is thrown. The work of setting values is done by the compiler itself.

A record cannot `extends` any class, and no class can be made from a record either. A record can implement an interface. Where a value has to change or a setter is needed, use a normal class there. Where data only has to be sent or kept, a record is right there.

:::check
Q: Does `record Point(int x, int y) {}` generate setter methods for `x` and `y`?
- [ ] Yes, `setX()` and `setY()`
- [x] No, records are shallowly immutable and only generate `x()` and `y()` accessors
- [ ] Only for `public` records
Why: Records store `final` components and generate accessors, `equals`, `hashCode`, and `toString`, with no setters.
:::

|  | Record | Normal class |
| --- | --- | --- |
| Setter | No, the field is `final` | Yes, one can be made |
| `equals`, `hashCode`, `toString` | The compiler makes them itself | They have to be written by hand |
| Reading a value | `a.name()` | Usually `a.getName()` |
| When to use it | Data only has to be kept or sent | A value has to change |

## Example

Now look at the full program. The two students are the same, so `equals` gave `true`.

```java RecordDemo.java run
public class RecordDemo {
    record Student(String name, int score) {
        Student {
            if (score < 0) {
                throw new IllegalArgumentException("score negative nahi ho sakta");
            }
        }
    }

    public static void main(String[] args) {
        // record khud constructor, equals aur toString banata hai
        Student a = new Student("Meera", 86);
        Student b = new Student("Meera", 86);
        System.out.println(a);
        System.out.println(a.name());
        System.out.println(a.score());
        System.out.println(a.equals(b));
    }
}
```

```output
Student[name=Meera, score=86]
Meera
86
true
```

What each line means:

- `record Student(String name, int score) {` — the record is made. There are two components: `name` and `score`.
- `Student {` — this is the compact constructor. Only a check is written in it.
- `if (score < 0) {` — whether the score is negative or not is checked.
- `throw new IllegalArgumentException(...)` — if the score is negative, the program will stop with an error.
- `Student a = new Student("Meera", 86);` — the first object is made. The constructor was made by the compiler.
- `Student b = new Student("Meera", 86);` — the second object is made, with exactly the same values.
- `System.out.println(a);` — `toString` ran and `Student[name=Meera, score=86]` printed.
- `System.out.println(a.name());` — `Meera` printed. Note, it is `name()`, not `getName()`.
- `System.out.println(a.score());` — `86` printed.
- `System.out.println(a.equals(b));` — the values of both are equal, so `true` printed.

:::check
Q: For `record Point(int x, int y) {}`, what does `new Point(1, 2).equals(new Point(1, 2))` return?
- [ ] `false`
- [x] `true`
- [ ] Compile error
Why: Records automatically generate value-based `equals()` and `hashCode()` comparing all components.
:::

## Common mistakes

- Writing `a.getName()`. In a record, the method name is like the component: `a.name()`.
- Trying to change a record's value. The field is `final`; there is no setter at all. Make a new record.
- Thinking the list inside a record is also fixed. The list can change. Make a copy with `List.copyOf`.
- Making every class a record. Where a value has to change, a normal class is right there.

## Summary

- A `record` is a class that only holds data. Tell the components in one line.
- The compiler makes the constructor, methods like `name()`, `equals`, `hashCode`, and `toString`.
- The field is `final`. There is no setter.
- If a check has to be put, write it in the compact constructor.
- A list inside can change. Keep a copy.

## Practice

1. Try it yourself: make `record Point(int x, int y)`. Make `new Point(3, 4)` and print `x()`, `y()`, and the full object.

:::answer
```java MyRecord.java run
public class MyRecord {
    record Point(int x, int y) {
    }

    public static void main(String[] args) {
        // khud try: Point record ke x aur y padho
        Point p = new Point(3, 4);
        System.out.println(p.x());
        System.out.println(p.y());
        System.out.println(p);
    }
}
```

```output
3
4
Point[x=3, y=4]
```

On printing `p`, the compiler-made `toString` ran: `Point[x=3, y=4]`.
:::

:::fix
Task: Fix the broken JavaBean getter call on the `Card` record so `Meera:86` prints.
Hint: Record accessors omit the `get` prefix; replace `card.getName()` with `card.name()`.
Why: `record Card(String name, int score)` generates component-named accessors `name()` and `score()`, not `getName()`.
Expected: Meera:86
Code:
public class FixRecordAccessor {
  record Card(String name, int score) {}

  public static void main(String[] args) {
    Card card = new Card("Meera", 86);
    System.out.println(card.getName() + ":" + card.score());
  }
}
:::

## Interview Q&A

:::qa
What all does a record make by itself?
---
The constructor, component methods like `name()`, and `equals`, `hashCode`, `toString`.
:::

:::qa
Why is there no setter in a record?
---
The field is `final`. The value is set once, then it does not change. If a new value is needed, make a new record; the old one stays as it is.
:::

:::qa
If there is a list inside a record, what should be kept in mind?
---
The list can change, because a record is shallowly immutable. Make a copy with `List.copyOf` in the compact constructor.
:::

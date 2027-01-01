---
title: Comparable and Comparator
slug: comparable-comparator
section: java-core
description: Comparable defines a class's natural sort order, while Comparator supplies alternate sort rules without modifying the class.
tags: [comparable, comparator, sort]
template: concept
interview:
  prompt: "Students must sort by marks, then name; a TreeSet silently drops a student, and compare using a - b flips order for large values. In 90 seconds: where do Comparable and Comparator each belong, and what went wrong?"
  junior: "Comparable and Comparator both sort, Comparable is inside class and Comparator outside. a - b is fine for sorting numbers. TreeSet drops duplicate because students have same marks, that is expected behaviour of set."
  senior: "Comparable defines the one natural order inside the class, such as by id, while Comparator is an external rule: Comparator.comparingInt(Student::marks).thenComparing(Student::name) sorts by marks then name without touching the class, and reversed() flips it. I never write a - b: near 2 billion it overflows and flips the sign, so Integer.compare is the safe form. TreeSet judges duplicates by compareTo, not equals, so compareTo on marks alone collapses two students with 80 marks into one; keeping it consistent with equals avoids silent loss."
---

## Why it matters

A list of students has to be sorted by marks. How will Java know who comes first? The sort rule has to be told. One rule stays inside the class, the other is given from outside.

### First, these 3 things

- `Collections.sort(list)` puts a list in small-to-big order.
- An interface has method names. A class writes those methods itself by `implements`.
- A `String` is compared with `compareTo`, like `"Aman".compareTo("Ravi")`.

## Definition

`Comparable` is the sort rule inside the class. The class does `implements Comparable` and writes the `compareTo` method. This is called natural order, meaning the class's own fixed order. `Comparator` is the sort rule from outside. Without changing the class, you can give a different rule while sorting.

## How it works

The difference of both:

| Thing | `Comparable` | `Comparator` |
| --- | --- | --- |
| Where is the rule | Inside the class, in `compareTo` | Outside the class, in a separate object |
| How many rules | One natural order only | As many as you want, different ones |
| How to sort | `Collections.sort(list)` | `list.sort(comparator)` |

The answer of `compareTo` is a number. The sign of that number has meaning:

- Negative number: I will come first.
- `0`: both are equal.
- Positive number: I will come later.

For numbers, do not write `a - b`. On big numbers, `a - b` can give the opposite sign, because the limit of `int` is crossed. This is called overflow. The safe way is `Integer.compare(a, b)`.

If marks are equal, apply a second rule, like name. With `Comparator.comparingInt(...)` and `thenComparing(...)` you can join two such rules. `reversed()` reverses the order.

One trap: `TreeSet` sees `compareTo`, not `equals()`, to recognise duplicates. If `compareTo` is only on marks, two students with `80` marks will be taken as one and one will vanish. So keep in `compareTo` the same fields from which equality is made, or join a second rule like name.

:::check
Q: If you need to sort `Student` objects sometimes by marks and sometimes by name, which should you use?
- [ ] Only `Comparable`
- [x] Separate `Comparator` implementations
- [ ] The `==` operator
Why: `Comparable` defines one natural order inside the class, while `Comparator` lets you define multiple external sort orders.
:::

## Example

Now see the full program. First sorting happened by natural order: marks, then name. Then a reverse-order `Comparator` was applied.

```java SortDemo.java run
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

class Student implements Comparable<Student> {
    String name;
    int marks;

    Student(String name, int marks) {
        this.name = name;
        this.marks = marks;
    }

    @Override
    public int compareTo(Student other) {
        int byMarks = Integer.compare(this.marks, other.marks);
        if (byMarks != 0) {
            return byMarks;
        }
        return this.name.compareTo(other.name);
    }

    @Override
    public String toString() {
        return name + " " + marks;
    }
}

public class SortDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        List<Student> students = new ArrayList<>();
        students.add(new Student("Ravi", 80));
        students.add(new Student("Aman", 80));
        students.add(new Student("Meera", 90));
        Collections.sort(students);
        for (Student s : students) {
            System.out.println(s);
        }
        students.sort(Collections.reverseOrder());
        for (Student s : students) {
            System.out.println(s);
        }
    }
}
```

```output
Aman 80
Ravi 80
Meera 90
Meera 90
Ravi 80
Aman 80
```

Meaning of every line:

- `import java.util.ArrayList;` — the `ArrayList` class is brought in.
- `import java.util.Collections;` — the `Collections` class is brought in.
- `import java.util.List;` — `List` is brought in.
- `class Student implements Comparable<Student> {` — `Student` will tell its own natural order itself.
- `String name; int marks;` — every student's name and marks.
- `Student(String name, int marks) { ... }` — the constructor sets name and marks.
- `public int compareTo(Student other) {` — the sort rule. `this` is me, `other` is the other student.
- `int byMarks = Integer.compare(this.marks, other.marks);` — first marks are compared. Negative on smaller marks, `0` on equal, positive on bigger.
- `if (byMarks != 0) { return byMarks; }` — if marks are different, that answer is final.
- `return this.name.compareTo(other.name);` — if marks are equal, the decision will be by name. `Aman` first, `Ravi` later.
- `public String toString() { return name + " " + marks; }` — on print, text like `Aman 80` will be found.
- `List<Student> students = new ArrayList<>();` — an empty list is made.
- `students.add(new Student("Ravi", 80));` — `Ravi` is added, marks `80`.
- `students.add(new Student("Aman", 80));` — `Aman` is added, marks `80`.
- `students.add(new Student("Meera", 90));` — `Meera` is added, marks `90`.
- `Collections.sort(students);` — sorting happened by natural order. The `80` ones first; among them `Aman` first by name.
- The first loop prints `Aman 80`, `Ravi 80`, `Meera 90`.
- `students.sort(Collections.reverseOrder());` — a reverse rule is given from outside. `Collections.reverseOrder()` is a `Comparator` that reverses the natural order.
- The second loop prints `Meera 90`, `Ravi 80`, `Aman 80`.

:::check
Q: In `compare(a, b)`, what return value puts `a` before `b`?
- [ ] A positive integer
- [x] A negative integer
- [ ] `0`
Why: Negative means `a` comes before `b`, `0` means equal in order, and positive means `a` comes after `b`.
:::

## Common mistakes

- Writing `a - b` in `compareTo`. On big numbers, overflow happens and the sign reverses. Write `Integer.compare(a, b)`.
- Putting in a `TreeSet` with `compareTo` only on marks. Two students with the same marks will be taken as one; one will vanish.
- Changing the class for every sort. Keep one natural order in the class; give the rest of the rules from outside with `Comparator`.
- Understanding the meaning of negative, `0`, positive in reverse. Negative means I come first.

## Summary

- `Comparable` is one natural order inside the class. The method is `compareTo`.
- `Comparator` is a rule from outside. Many orders can be made without changing the class.
- Negative means first, `0` means equal, positive means later.
- For number compare, `Integer.compare` is safe, not `a - b`.
- `TreeSet` recognises duplicates from `compareTo`, not from `equals()`.

## Practice

1. Try yourself: make a marks list `70, 40, 90`. Sort with `Collections.sort` and print. Then apply `Collections.reverseOrder()` in the `list.sort` way and print reversed. Keep the list name `marks`.

:::answer
```java MySort.java run
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class MySort {
    public static void main(String[] args) {
        // khud try wala program
        List<Integer> marks = new ArrayList<>(List.of(70, 40, 90));
        Collections.sort(marks);
        System.out.println(marks);
        marks.sort(Collections.reverseOrder());
        System.out.println(marks);
    }
}
```

```output
[40, 70, 90]
[90, 70, 40]
```

The natural order of `Integer` is small to big, so first `[40, 70, 90]` came. On applying the reverse rule, `[90, 70, 40]` came.
:::

:::fix
Task: Fix the reversed `Comparator` so marks sort in ascending order and print `[40, 70, 90]`.
Hint: `b - a` sorts in descending order; replace it with `Integer.compare(a, b)` for safe ascending order.
Why: Returning `b - a` puts larger numbers first and risks integer overflow, whereas `Integer.compare(a, b)` orders elements from smallest to largest.
Expected: [40, 70, 90]
Code:
import java.util.ArrayList;
import java.util.List;

public class FixMarksSort {
  public static void main(String[] args) {
    List<Integer> marks = new ArrayList<>(List.of(70, 40, 90));
    marks.sort((a, b) -> b - a);
    System.out.println(marks);
  }
}
:::

## Interview Q&A

:::qa
What is the difference between `Comparable` and `Comparator`?
---
`Comparable` gives one natural order inside the class, with the `compareTo` method. `Comparator` is a rule from outside, so many orders of one class can be made without changing the class.
:::

:::qa
Why is `a - b` wrong in `compareTo`?
---
On big numbers, `a - b` crosses the limit of `int` and gives the opposite sign. The sort reverses. `Integer.compare(a, b)` is safe.
:::

:::qa
Why did one student vanish in a `TreeSet`?
---
`TreeSet` recognises duplicates from `compareTo`. `compareTo` was only on marks, so two students with the same marks were taken as equal and only one stayed.
:::

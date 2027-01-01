---
title: Comparable aur Comparator
slug: comparable-comparator
section: java-core
description: Comparable class ka natural sort order define karta hai, jabki Comparator class ko badle bina alternate sort rules deta hai.
tags: [comparable, comparator, sort]
template: concept
interview:
  prompt: "Students must sort by marks, then name; a TreeSet silently drops a student, and compare using a - b flips order for large values. In 90 seconds: where do Comparable and Comparator each belong, and what went wrong?"
  junior: "Comparable and Comparator both sort, Comparable is inside class and Comparator outside. a - b is fine for sorting numbers. TreeSet drops duplicate because students have same marks, that is expected behaviour of set."
  senior: "Comparable defines the one natural order inside the class, such as by id, while Comparator is an external rule: Comparator.comparingInt(Student::marks).thenComparing(Student::name) sorts by marks then name without touching the class, and reversed() flips it. I never write a - b: near 2 billion it overflows and flips the sign, so Integer.compare is the safe form. TreeSet judges duplicates by compareTo, not equals, so compareTo on marks alone collapses two students with 80 marks into one; keeping it consistent with equals avoids silent loss."
---

## Why it matters

Student ki list ko marks se sort karna hai. Java ko kaise pata kaun pehle aayega? Sort ka niyam batana padta hai. Ek niyam class ke andar rehta hai, dusra bahar se diya jata hai.

### Pehle ye 3 baatein

- `Collections.sort(list)` list ko chhote se bade order me karta hai.
- Interface me method ke naam hote hain. Class `implements` karke woh method khud likhti hai.
- `String` ko `compareTo` se compare karte hain, jaise `"Aman".compareTo("Ravi")`.

## Definition

`Comparable` class ke andar ka sort niyam hai. Class `implements Comparable` karti hai aur `compareTo` method likhti hai. Ise natural order kehte hain, matlab class ka apna pakka order. `Comparator` bahar ka sort niyam hai. Class ko badle bina, sort karte waqt alag niyam de sakte ho.

## How it works

Dono ka farak:

| Baat | `Comparable` | `Comparator` |
| --- | --- | --- |
| Niyam kahan hai | Class ke andar, `compareTo` me | Class ke bahar, alag object me |
| Kitne niyam | Ek hi natural order | Jitne chaho, alag-alag |
| Sort kaise | `Collections.sort(list)` | `list.sort(comparator)` |

`compareTo` ka jawab ek number hai. Us number ka sign matlab rakhta hai:

- Negative number: main pehle aaunga.
- `0`: dono barabar hain.
- Positive number: main baad me aaunga.

Number ke liye `a - b` mat likho. Bade number par `a - b` ulta sign de sakta hai, kyunki `int` ki limit paar ho jati hai. Ise overflow kehte hain. Safe tareeka hai `Integer.compare(a, b)`.

Marks barabar hon toh dusra niyam lagao, jaise naam. `Comparator.comparingInt(...)` aur `thenComparing(...)` se aise do niyam jod sakte ho. `reversed()` order ulta kar deta hai.

Ek trap: `TreeSet` duplicate pehchanne ke liye `equals()` nahi, `compareTo` dekhta hai. `compareTo` sirf marks par ho, toh `80` marks wale do student ek mane jayenge aur ek gayab ho jayega. Isliye `compareTo` me wohi field rakho jinse barabari banti hai, ya naam jaisa dusra niyam jodo.

:::check
Q: Agar ek hi `Student` class ko kabhi marks se aur kabhi naam se sort karna ho, toh kya use karna chahiye?
- [ ] Sirf `Comparable`
- [x] Alag-alag `Comparator` implementations
- [ ] `==` operator
Why: `Comparable` class ko ek natural order deta hai, jabki `Comparator` multiple alag sorting rules banane deta hai.
:::

## Example

Ab poora program dekho. Pehle natural order se sort hua: marks, phir naam. Phir ulta order wala `Comparator` laga.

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

Har line ka matlab:

- `import java.util.ArrayList;` — `ArrayList` class mangayi.
- `import java.util.Collections;` — `Collections` class mangayi.
- `import java.util.List;` — `List` mangaya.
- `class Student implements Comparable<Student> {` — `Student` apna natural order khud batayega.
- `String name; int marks;` — har student ka naam aur marks.
- `Student(String name, int marks) { ... }` — constructor naam aur marks set karta hai.
- `public int compareTo(Student other) {` — sort ka niyam. `this` main hoon, `other` dusra student hai.
- `int byMarks = Integer.compare(this.marks, other.marks);` — pehle marks compare hue. Chhote marks par negative, barabar par `0`, bade par positive.
- `if (byMarks != 0) { return byMarks; }` — marks alag hon toh wahi jawab final hai.
- `return this.name.compareTo(other.name);` — marks barabar hon toh naam se faisla hoga. `Aman` pehle, `Ravi` baad me.
- `public String toString() { return name + " " + marks; }` — print par `Aman 80` jaisa text milega.
- `List<Student> students = new ArrayList<>();` — khali list bani.
- `students.add(new Student("Ravi", 80));` — `Ravi` juda, marks `80`.
- `students.add(new Student("Aman", 80));` — `Aman` juda, marks `80`.
- `students.add(new Student("Meera", 90));` — `Meera` judi, marks `90`.
- `Collections.sort(students);` — natural order se sort hua. `80` wale pehle, unme naam se `Aman` pehle.
- Pehla loop `Aman 80`, `Ravi 80`, `Meera 90` print karta hai.
- `students.sort(Collections.reverseOrder());` — bahar se ulta niyam diya. `Collections.reverseOrder()` ek `Comparator` hai jo natural order ulta kar deta hai.
- Dusra loop `Meera 90`, `Ravi 80`, `Aman 80` print karta hai.

:::check
Q: `compare(a, b)` mein agar `a` ko `b` se pehle rakhna ho, toh method kya return karta hai?
- [ ] Positive number
- [x] Negative number
- [ ] `0`
Why: Negative return ka matlab `a < b`, `0` ka matlab barabar, aur positive ka matlab `a > b`.
:::

## Common mistakes

- `compareTo` me `a - b` likhna. Bade number par overflow hokar sign ulta ho jata hai. `Integer.compare(a, b)` likho.
- Sirf marks par `compareTo` karke `TreeSet` me dalna. Same marks wale do student ek mane jayenge, ek gayab ho jayega.
- Har sort ke liye class badalna. Ek natural order class me rakho, baki niyam `Comparator` se bahar do.
- Negative, `0`, positive ka matlab ulta samajhna. Negative matlab main pehle.

## Summary

- `Comparable` class ke andar ka ek natural order hai. Method hai `compareTo`.
- `Comparator` bahar ka niyam hai. Class badle bina kai order ban sakte hain.
- Negative matlab pehle, `0` matlab barabar, positive matlab baad me.
- Number compare ke liye `Integer.compare` safe hai, `a - b` nahi.
- `TreeSet` duplicate `compareTo` se pehchanta hai, `equals()` se nahi.

## Practice

1. Khud try karo: marks ki list `70, 40, 90` banao. `Collections.sort` se sort karke print karo. Phir `students.sort` wale tareeke se `Collections.reverseOrder()` lagakar ulta print karo. List ka naam `marks` rakho.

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

`Integer` ka natural order chhote se bada hai, isliye pehle `[40, 70, 90]` aaya. Ulta niyam lagne par `[90, 70, 40]` aaya.
:::

:::fix
Task: Reversed `Comparator` ko theek karo taaki marks ascending order mein sort hokar `[40, 70, 90]` print hon.
Hint: `b - a` descending order deta hai; safe ascending sort ke liye `Integer.compare(a, b)` use karo.
Why: `Comparator` mein `b - a` bada number pehle rakhta hai aur overflow ka risk bhi deta hai, jabki `Integer.compare(a, b)` chhote se bade order mein sort karta hai.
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
`Comparable` aur `Comparator` me kya farak hai?
---
`Comparable` class ke andar ek natural order deta hai, `compareTo` method se. `Comparator` bahar ka niyam hai, isliye ek class ke kai order ban sakte hain bina class badle.
:::

:::qa
`compareTo` me `a - b` kyun galat hai?
---
Bade number par `a - b` `int` ki limit paar karke ulta sign de deta hai. Sort ulta ho jata hai. `Integer.compare(a, b)` safe hai.
:::

:::qa
`TreeSet` me ek student kyun gayab ho gaya?
---
`TreeSet` duplicate `compareTo` se pehchanta hai. `compareTo` sirf marks par tha, isliye same marks wale do student barabar mane gaye aur ek hi raha.
:::

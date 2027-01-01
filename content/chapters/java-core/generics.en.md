---
title: Generics
slug: generics
section: java-core
description: Generics add compile-time type safety with type parameters like <T> and bounds like <T extends Comparable<T>>, while compile-time type erasure removes <T> (leaving Signature metadata in bytecode).
tags: [generics, erasure, bounds]
template: concept
interview:
  prompt: "A method taking List of Number rejects a List of Integer, a raw list lets a wrong type in and crashes later with ClassCastException, and new T does not compile. In 90 seconds: explain all three."
  junior: "Generics give type safety, so List of Integer should be accepted where Number is expected because Integer extends Number. Raw list is old style but works, and new T fails because compiler does not know which constructor to call."
  senior: "Generics are invariant, so List of Integer is not a List of Number, otherwise code could add a Double through the Number view and corrupt the list. I use wildcards with PECS: extends when the method only reads Numbers out, super when it only writes Integers in. A raw list switches off compile-time checks, so the wrong type enters silently and explodes as ClassCastException far from the mistake, raw types never pass review. Erasure explains new T: after checking, type arguments are removed and one Box class serves every T at runtime, so the JVM cannot construct a T it no longer knows."
---

## Why it matters

If by mistake a name enters a list instead of a number, the program falls later somewhere else. The mistake is hard to catch. Generics stops the mistake at compile time itself. Compile time means before the code runs, when Java checks the code.

### First, these 3 things

- `List<String>` means: only `String` will go in this list.
- `<>` is called the diamond. The type does not have to be written again; Java understands.
- A class has fields and methods. The constructor runs while making the object.

## Definition

Generics means giving a name to the type in a class or method, like `<T>`. `T` is an empty place. While using, the real type is filled, like `Box<String>` or `Box<Integer>`. Then Java checks that a wrong type does not go inside.

## How it works

By writing `class Box<T>`, one class works for every type. In `Box<String>`, `set` will take only `String` and `get` will give `String`. Cast means forcibly changing the type, like `(String)`. With generics, a cast is not needed.

Three things are asked in interviews:

- Do not use a raw type. Raw means without `<...>`, like only `List`. In a raw list anything enters and later `ClassCastException` comes. Write `List<String>`; the mistake will be caught at compile time.
- `List<Integer>` cannot be put into `List<Number>`, even though `Integer` is a child of `Number`. This is called invariance. If putting were allowed, a `Double` could enter from `List<Number>` and spoil `List<Integer>`. If only reading is needed, we write `List<? extends Number>`. `?` means: some one type, which is `Number` or its child. If only writing is needed, `List<? super Integer>` works. The small rule to remember is PECS: `extends` for reading, `super` for writing.
- A limit can be put on the type, like `<T extends Comparable<T>>`. This means: `T` will be that type which can compare itself. Then `compareTo` can be called on `T`.

The inside thing: after compile, Java removes `<T>`. This is called type erasure. At runtime, one `Box` class stays, whether it is `Box<String>` or `Box<Integer>`. That is why `new T()` cannot be written. Java does not know at runtime what `T` really is.

### Comparison: raw, exact, and wildcard

| Form | Reading | Writing | When to use |
| --- | --- | --- | --- |
| `List` (raw) | Gives `Object`, cast needed | Anything can be added | Never; type safety is lost |
| `List<String>` | Gives `String`, no cast | Only `String` can be added | Normal choice when the type is fixed |
| `List<? extends Number>` | Gives `Number` | Nothing except `null` can be added | Only reading is needed (producer) |
| `List<? super Integer>` | Gives `Object` | `Integer` can be added | Only writing is needed (consumer) |

:::check
Q: When you write `list.add(42);` on a `List<String> list`, when does the error happen?
- [ ] At runtime with `ClassCastException`
- [x] At compile time
- [ ] No error happens
Why: Generics enforce type safety at compile time, catching mismatched types before the program runs.
:::

## Example

Now see the full program. The same `Box` class ran for `String` and also for `Integer`.

```java GenericsDemo.java run
import java.util.ArrayList;
import java.util.List;

class Box<T> {
    private T value;

    void set(T value) {
        this.value = value;
    }

    T get() {
        return value;
    }
}

public class GenericsDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Box<String> city = new Box<>();
        city.set("Delhi");
        System.out.println(city.get());
        Box<Integer> marks = new Box<>();
        marks.set(90);
        System.out.println(marks.get());
        List<String> names = new ArrayList<>();
        names.add("Asha");
        names.add("Ravi");
        System.out.println(names);
    }
}
```

```output
Delhi
90
[Asha, Ravi]
```

Meaning of every line:

- `import java.util.ArrayList;` — the `ArrayList` class is brought in.
- `import java.util.List;` — `List` is brought in.
- `class Box<T> {` — the `Box` class is made. `T` is the empty place of the type.
- `private T value;` — one value will stay inside the box, of type `T` which will be filled later.
- `void set(T value) { this.value = value; }` — keeps the value in the box. Only a value of type `T` will come.
- `T get() { return value; }` — gives the box's value. No cast is needed; the type is fixed from before.
- `Box<String> city = new Box<>();` — here `String` is filled in place of `T`. Now this box will take only `String`.
- `city.set("Delhi");` — `Delhi` went into the box. If `city.set(90)` were written here, a compile error would come.
- `System.out.println(city.get());` — `Delhi` is printed.
- `Box<Integer> marks = new Box<>();` — a second box is made; here `Integer` is filled in place of `T`.
- `marks.set(90);` — `90` went into the box.
- `System.out.println(marks.get());` — `90` is printed.
- `List<String> names = new ArrayList<>();` — a list of only `String` is made.
- `names.add("Asha");` — `Asha` went into the list.
- `names.add("Ravi");` — `Ravi` went into the list.
- `System.out.println(names);` — `[Asha, Ravi]` is printed.

:::check
Q: Why can't you assign a `List<Integer>` directly to a `List<Number>` variable?
- [ ] `Integer` does not extend `Number`
- [x] Java generics are invariant; use `List<? extends Number>` for read-only covariance
- [ ] `List` is a final class
Why: If it were allowed, someone could add a `Double` through the `List<Number>` reference and break type safety.
:::

## Common mistakes

- Using a raw type, like only `List`. A wrong type enters and the program falls later with `ClassCastException`.
- Taking `List<Integer>` as `List<Number>`. This does not work in generics. For reading, write `List<? extends Number>`.
- Trying to write `new T()`. At runtime the real type of `T` is not known, so a compile error comes.
- Writing `Box<int>`. A primitive type does not work in generics. Write `Box<Integer>`.

## Summary

- `<T>` is the empty place of the type. While using, the real type is filled.
- A wrong type stops at compile time. No cast is needed.
- Never use a raw type.
- `List<Integer>` is not `List<Number>`. `? extends` for reading, `? super` for writing.
- After compile, `<T>` is removed. This is called type erasure.

## Practice

1. Try yourself: use the `Box<T>` class above. Keep `99.5` in a `Box<Double>` and print it. Keep `true` in a `Box<Boolean>` and print it.

:::answer
```java MyBox.java run
class Box<T> {
    private T value;

    void set(T value) {
        this.value = value;
    }

    T get() {
        return value;
    }
}

public class MyBox {
    public static void main(String[] args) {
        // khud try wala program
        Box<Double> price = new Box<>();
        price.set(99.5);
        System.out.println(price.get());
        Box<Boolean> passed = new Box<>();
        passed.set(true);
        System.out.println(passed.get());
    }
}
```

```output
99.5
true
```

The same `Box` class ran for `Double` and also for `Boolean`. In every box, only a value of that type went.
:::

:::fix
Task: Parameterize the raw `List` as `List<String>` and fix the `Integer` entry to `"86"` so `ClassCastException` disappears and `Meera-86` prints.
Hint: Use `List<String> names = new ArrayList<>();` and change `names.add(86)` to `names.add("86")`.
Why: A raw `List` accepts `Integer` `86` silently and crashes with `ClassCastException` on the `String` cast, whereas `List<String>` enforces `String` elements at compile time.
Expected: Meera-86
Code:
import java.util.ArrayList;
import java.util.List;

public class FixRawList {
  public static void main(String[] args) {
    List names = new ArrayList();
    names.add("Meera");
    names.add(86);
    String second = (String) names.get(1);
    System.out.println(names.get(0) + "-" + second);
  }
}
:::

## Interview Q&A

:::qa
What is the biggest benefit of generics?
---
A wrong type stops at compile time. Instead of the program falling with `ClassCastException` after running, the mistake is caught before. A cast also does not have to be written.
:::

:::qa
Why cannot `List<Integer>` be put into `List<Number>`?
---
If putting were allowed, a `Double` would enter through the `List<Number>` way and `List<Integer>` would be spoiled. So generics is invariant. If only reading is needed, use `List<? extends Number>`.
:::

:::qa
Why cannot `new T()` be written?
---
After compile, `<T>` is removed, called type erasure. At runtime Java does not know which class `T` really is, so it cannot make its object.
:::

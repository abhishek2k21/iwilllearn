---
title: Local var
slug: var-keyword
section: java-core
description: The var keyword infers a local variable's static type from its initializer at compile time while keeping Java strongly typed.
tags: [var, local, inference]
template: concept
interview:
  prompt: "A reviewer says var makes Java dynamically typed like Python, and var x = null fails. In 90 seconds: what does var actually do and where do you avoid it?"
  junior: "var infers type from value, so Java becomes flexible. Use var everywhere to reduce typing, including fields and method parameters. var x = null should work as Object."
  senior: "var is compile-time inference for local variables only: var list = new ArrayList<String>() is statically ArrayList<String> in bytecode, still strongly typed, and reassignment to another type fails. It needs an initializer, so var x = null cannot infer. Trade-off is readability: use it when the type is obvious from the right side, avoid it when var result = service.process() hides an important type; never for fields, parameters or returns."
---

## Why it matters

Writing a long type again and again makes code heavy. On writing `var`, the compiler sees the value on the right side and decides the type itself. The type still stays fixed; it does not change.

### First, these 3 things

- A variable is a name that holds a value, like `int marks = 86;`.
- A type tells what kind of value it is, like `int` for a number and `String` for text.
- The compiler is the program that checks Java code before it runs. If there is a mistake, it stops the code.

## Definition

`var` is for a local variable. A local variable means a variable made inside a method. On writing `var`, the compiler sees the value on the right side and decides the type. This work happens at compile time, not while the program runs. So Java is still strongly typed. Strongly typed means every variable has a fixed type and a value of the wrong type cannot go in.

## How it works

In `var name = "Meera";` the right side is text, so the type of `name` became `String`. In `var marks = 86;` the type of `marks` became `int`. Later `marks = 90;` will work, because `90` is also an `int`. But `marks = "hello";` will give a compile error.

For `var`, giving a value on the right side is necessary. Without a value, the compiler cannot know the type. So `var x;` and `var x = null;` are both wrong. `null` has no type.

`var` works only on a local variable. On a class field, a method parameter, and a return type, `var` will not work. There the type must be written clearly.

Use `var` when the type is clearly seen from the right side, like `var list = new ArrayList<String>();`. When the type is not clearly seen from the right side, like `var result = service.process();`, writing the type is better. The reader should know at once what type the value is.

:::check
Q: After `var x = 10;`, can you later assign `x = "hello";`?
- [ ] Yes, `var` is dynamically typed
- [x] No, `var` uses compile-time type inference, so `x` is statically `int`
- [ ] Only outside loops
Why: Java stays statically typed; the compiler infers `int` from `10` and rejects assigning a `String`.
:::

|  | `var` | Writing the type |
| --- | --- | --- |
| Who decides the type | The compiler, seeing the right side | We write it ourselves |
| Where it works | Only a local variable, with a value | Field, parameter, return, and local, everywhere |
| Example | `var marks = 86;` | `int marks = 86;` |
| Can the type change | No, the type stays fixed | No, the type stays fixed |

## Example

Now look at the full program. All three variables are made with `var`, but the types of all three are different and fixed.

```java VarDemo.java run
import java.util.ArrayList;

public class VarDemo {
    public static void main(String[] args) {
        // var ka type right side ki value se tay hota hai
        var name = "Meera";
        var marks = 86;
        var subjects = new ArrayList<String>();
        subjects.add("Java");
        subjects.add("SQL");
        marks = 90;
        System.out.println(name);
        System.out.println(marks);
        System.out.println(subjects);
    }
}
```

```output
Meera
90
[Java, SQL]
```

What each line means:

- `import java.util.ArrayList;` — the `ArrayList` class is brought. `ArrayList` is a list of values that can grow.
- `var name = "Meera";` — the right side is text, so the type of `name` became `String`.
- `var marks = 86;` — the right side is a number, so the type of `marks` became `int`.
- `var subjects = new ArrayList<String>();` — the type of `subjects` became `ArrayList<String>`. Only `String` will go in it.
- `subjects.add("Java");` and `subjects.add("SQL");` — two subjects were added to the list.
- `marks = 90;` — the new value is also an `int`, so it worked.
- `System.out.println(name);` — `Meera` printed.
- `System.out.println(marks);` — `90` printed, because the value has changed.
- `System.out.println(subjects);` — the list printed: `[Java, SQL]`.

:::check
Q: Where is `var` allowed in Java?
- [ ] Class fields and method parameters
- [x] Local variables with an initializer (including `for` and `try-with-resources`)
- [ ] Method return types
Why: `var` is restricted to local variable declarations that have an initializer to infer the type from.
:::

## Common mistakes

- Thinking `var` is a dynamic type. The type becomes fixed at compile time. Later a value of another type cannot go in.
- Writing `var x = null;`. A type does not form from `null`; a compile error will come.
- Writing `var` on a field or parameter. `var` is only for a local variable.
- Putting `var` everywhere. Where the type is not clearly seen, write the type.

## Summary

- `var` lets the compiler decide the type by seeing the right side.
- The type becomes fixed at compile time. Java stays strongly typed.
- Giving a value on the right side is necessary. `var x = null;` is wrong.
- `var` works only on a local variable, not on a field and parameter.
- When the type is clearly seen, use `var`; otherwise write the type.

## Practice

1. Try it yourself: keep a city name and a pin code with `var`. Print both.

:::answer
```java MyVar.java run
public class MyVar {
    public static void main(String[] args) {
        // khud try: var se city aur pin ka type tay hua
        var city = "Patna";
        var pin = 800001;
        System.out.println(city);
        System.out.println(pin);
    }
}
```

```output
Patna
800001
```

The compiler itself decided the type of `city` as `String` and of `pin` as `int`.
:::

:::fix
Task: Fix the illegal `var` declaration on the class field so the program compiles and prints `Meera`.
Hint: `var` is only allowed on local variables; change `static var name = "Meera";` to `static String name = "Meera";`.
Why: `var` performs local variable type inference only and fails to compile on class fields, which require explicit types.
Expected: Meera
Code:
public class FixVarScope {
  static var name = "Meera";

  public static void main(String[] args) {
    System.out.println(name);
  }
}
:::

## Interview Q&A

:::qa
What does `var` do?
---
The compiler sees the value on the right side and decides the type of the local variable. This happens at compile time.
:::

:::qa
Does `var` make Java a dynamic type language?
---
No. The type stays fixed. After `var marks = 86;`, `marks = "hello";` will give a compile error.
:::

:::qa
Where will `var` not work?
---
It will not work on a field, parameter, and return type. It will also not work without a value, like `var x = null;`.
:::

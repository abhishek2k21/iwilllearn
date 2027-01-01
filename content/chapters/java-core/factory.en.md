---
title: "Factory"
slug: factory
section: java-core
description: "A Simple Factory centralizes object creation behind a shared interface so callers never couple to concrete classes with new."
tags: ["factory", "thali", "object"]
code: java
template: concept
interview:
  prompt: "Callers scatter new VegThali() and new EggThali() everywhere, a typo like 'vegg' silently returns a default thali, and one caller casts the result back to EggThali. In 90 seconds: what does a factory buy you here?"
  junior: "Factory creates objects so caller does not use new keyword. If key is wrong, returning default thali is good because program does not crash. Casting is needed when we want specific methods of EggThali class."
  senior: "A simple factory centralizes creation behind the Thali interface: callers ask create('veg') and never name a concrete class, so a new thali changes one place, not 20 call sites. An unknown key like 'vegg' must throw IllegalArgumentException; silently serving a default hides the bug. Casting back to EggThali re-couples the caller; needed behaviour belongs on the interface. This differs from a static factory method like List.of and from GoF Factory Method, where subclasses decide. Trade-off: a big switch factory becomes a bottleneck, so many types call for a registry of suppliers."
---

## Why it matters

If you write `new VegThali()` and `new EggThali()` everywhere, on a new thali joining, every place will have to change. In a Factory, making objects stays at one place. The rest of the code only gives a name and works with the interface.

### First, these 3 things

- An interface is a list of work. A class does that work by `implements`-ing it.
- An object is made with `new`, like `new VegThali()`.
- A switch expression gives one answer according to the value.

## Definition

A factory is that method or class which makes an object and gives it. The caller gives a name, like `create("veg")`. Which class was made inside, the caller does not know. The answer is got of interface type, like `Thali`.

## How it works

The `create` method sees the name and makes the right class. On `"veg"`, `VegThali`; on `"egg"`, `EggThali`. The caller knows only the `Thali` interface. It calls `kind()`.

If a wrong name comes, like `"vegg"`, throw an error. Do not quietly give a default thali. On giving a default, the bug will hide and wrong food will go. An error coming at once is called fail-fast. Fail-fast means the mistake comes in front at once.

Changing the answer back into the real class, like `(EggThali) thali`, is wrong. From this, the caller again joins with the real class. Keep the work that is needed in the interface.

This is a simple factory: one method, an object from a name. A static factory method like `List.of(...)` is different from this; it gives an object of its own class. GoF Factory Method is also different; there the subclass decides which object will be made.

If the factory becomes very big, the list of names becomes long, then that same place becomes a block. Then a registry keeping the making method with the name is used. Registry means a list of name and making work.

:::check
Q: What does the Factory pattern hide from callers?
- [ ] Calling interface methods
- [x] Concrete class names (`new EmailNotifier()`, `new SmsNotifier()`) and creation branching logic
- [ ] The `return` keyword
Why: A factory centralizes object creation and returns the common interface type.
:::

|  | Factory | Direct `new` |
| --- | --- | --- |
| Who makes the object | The `create(...)` method | The caller makes it itself |
| What the caller knows | Only the interface, like `Thali` | The name of the real class too |
| Adding a new class | Add one case in the factory | Change every caller place |
| When it is right | An object has to be made from a name | There is one fixed class, direct `new` will work |

## Example

Now look at the full program. The caller only gave a name; the factory chose the class.

```java FactoryDemo.java run
public class FactoryDemo {
    interface Thali {
        String kind();
    }

    static class VegThali implements Thali {
        public String kind() {
            return "veg";
        }
    }

    static class EggThali implements Thali {
        public String kind() {
            return "egg";
        }
    }

    static Thali create(String name) {
        return switch (name) {
            case "veg" -> new VegThali();
            case "egg" -> new EggThali();
            default -> throw new IllegalArgumentException("unknown thali: " + name);
        };
    }

    public static void main(String[] args) {
        // create naam dekh kar sahi Thali deta hai
        Thali first = create("veg");
        Thali second = create("egg");
        System.out.println(first.kind());
        System.out.println(second.kind());
    }
}
```

```output
veg
egg
```

What each line means:

- `interface Thali { String kind(); }` — every thali will tell its type.
- `static class VegThali implements Thali {` — the class of the veg thali.
- `return "veg";` — its type is `veg`.
- `static class EggThali implements Thali {` — the class of the egg thali.
- `return "egg";` — its type is `egg`.
- `static Thali create(String name) {` — the factory method. The answer will be got of `Thali` type.
- `return switch (name) {` — the answer will be chosen according to the name.
- `case "veg" -> new VegThali();` — if the name is `veg`, a veg thali was made.
- `case "egg" -> new EggThali();` — if the name is `egg`, an egg thali was made.
- `default -> throw new IllegalArgumentException(...)` — on a wrong name, an error at once. A default thali will not be got.
- `Thali first = create("veg");` — the caller gave a name, a thali was got. The caller did not write the class name.
- `Thali second = create("egg");` — an egg thali was got.
- `System.out.println(first.kind());` — `veg` printed.
- `System.out.println(second.kind());` — `egg` printed.

:::check
Q: Why should a factory throw `IllegalArgumentException` on an unknown type instead of returning `null`?
- [ ] Returning `null` is faster
- [x] It fails fast with a clear error instead of causing a delayed `NullPointerException`
- [ ] It creates a default instance
Why: Failing immediately on bad input prevents silent `null` propagation.
:::

## Common mistakes

- Giving a default object on a wrong name. The bug will hide. Throw an error.
- Changing the answer into `(EggThali)`. The caller will again join with the real class. Keep the work in the interface.
- Matching a name with `==`. Match the value of text with `equals` or a switch.
- Making a factory for every small class. If there is only one class, a direct `new` is clean.

## Summary

- A factory keeps making objects at one place.
- The caller gives a name; the answer is got of interface type.
- On a wrong name, throw an error at once. Do not give a default.
- Do not change the answer into the real class. Keep the work in the interface.
- On a new type joining, only the factory will change, not the caller.

## Practice

1. Try it yourself: make the `Thali` interface and `VegThali` class. Take a thali from `create("veg")` and print `kind()`. Match the name with `"veg".equals(name)`.

:::answer
```java MyFactory.java run
public class MyFactory {
    interface Thali {
        String kind();
    }

    static class VegThali implements Thali {
        public String kind() {
            return "veg";
        }
    }

    static Thali create(String name) {
        if ("veg".equals(name)) {
            return new VegThali();
        }
        throw new IllegalArgumentException("unknown thali: " + name);
    }

    public static void main(String[] args) {
        // khud try: create("veg") se VegThali milega
        System.out.println(create("veg").kind());
    }
}
```

```output
veg
```

`veg` printed. The name matched by value, so the right class was made.
:::

:::fix
Task: Fix the `String` comparison bug in the factory method `make(String name)` so `"egg"` input prints `egg`.
Hint: `if (name == "egg")` compares object references; replace it with `if ("egg".equals(name))`.
Why: `new String("egg")` allocates a distinct heap object, so `==` returns `false` while `"egg".equals(name)` compares character content safely.
Expected: egg
Code:
public class FixThaliFactory {
  interface Thali {
    String kind();
  }

  static class VegThali implements Thali {
    public String kind() { return "veg"; }
  }

  static class EggThali implements Thali {
    public String kind() { return "egg"; }
  }

  static Thali make(String name) {
    if (name == "egg") {
      return new EggThali();
    }
    return new VegThali();
  }

  public static void main(String[] args) {
    String input = new String("egg");
    System.out.println(make(input).kind());
  }
}
:::

## Interview Q&A

:::qa
What does a factory do?
---
It keeps making objects at one place. The caller gives a name and an object of interface type is got.
:::

:::qa
What should be done on a wrong name?
---
Throw `IllegalArgumentException` at once. On giving a default object, the bug hides.
:::

:::qa
Why should the answer not be changed into the real class?
---
The caller will again join with the real class. Keep the work that is needed in the interface.
:::

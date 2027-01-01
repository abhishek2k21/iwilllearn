---
title: "Builder"
slug: builder
section: java-core
description: "The Builder pattern uses named fluent setters returning this and a final build() call to construct objects clearly without positional argument bugs."
tags: ["builder", "constructor", "chain"]
code: java
template: concept
interview:
  prompt: "A Label constructor takes 6 positional arguments, cheese and size keep getting swapped, and invalid combinations slip through. In 90 seconds: how does a Builder fix this, and when is it overkill?"
  junior: "Builder is used to create object step by step with setters. We call setters in any order and object is ready. It is always better than constructor because code looks clean, even for 2 fields we should use builder pattern."
  senior: "Named fluent setters like size('medium').cheese(true) remove positional swaps, each setter returns this so calls chain, and build() is the single gate that checks required fields and invalid combinations before creating an immutable Label. Forgetting build() leaves you holding the builder, which the compiler catches by type. Defaults live in the builder, so callers set only what differs, say 2 of 6 fields. Trade-off: it is extra boilerplate, so for 1 or 2 required fields a plain constructor or record is clearer; Builder earns its keep with many optional parameters."
---

## Why it matters

If many values have to be given in one line in a constructor, the order goes wrong. `new Label("cheese", "medium")` will also compile, because both are `String`. In a Builder, every value is given with a name; there is no place for a mistake.

### First, these 3 things

- A constructor gives values at the time of making an object.
- The value of a `final` field is set once, then it does not change.
- `this` means this very object.

## Definition

The Builder pattern makes an object step by step. Every setting happens with a named method, like `.size("large")`. Every method returns `this`, so calls can join one after another. This is called chaining. At the end, `build()` gives the real object.

## How it works

Default values stay inside the builder. Default means a value decided beforehand. Here size is `medium` and cheese is `false`. Write only what has to change; the rest will stay default.

Every setter method does `return this;`. `this` is that same builder. So `.size("large").cheese(true)` can run in one line. If some method returns `null`, a `NullPointerException` will come on the next call.

`build()` is the one place where the check is put. If size is empty, the error is thrown here itself. A wrong object is not made at all. The fields of the real `Label` are `final`, so after being made, the value will not change.

If you forget `build()`, the builder will stay in hand, not the `Label`. The compiler will see the type and give an error.

Builder is useful when values are many and many are optional. Optional means giving is not necessary. If there are only one or two necessary values, a constructor or record will stay clean. Builder is extra code there.

:::check
Q: What problem does the Builder pattern solve?
- [ ] Creating single-method interfaces
- [x] Replacing unreadable constructors that have many optional parameters
- [ ] Making a class `abstract`
Why: A builder lets callers set optional fields by name (`.timeout(500).retries(3).build()`) cleanly and safely.
:::

|  | Builder | Constructor |
| --- | --- | --- |
| Giving values | With a name, like `.size("large")` | The order has to be remembered |
| Optional value | The default stays | Every value has to be given, or make a separate constructor |
| Checks | At one place, in `build()` | They have to be written in the constructor |
| When it is right | Many values, some of them optional | There are one or two necessary values |

## Example

Now look at the full program. In the first label both values were given; in the second nothing was given, the default ran.

```java BuilderDemo.java run
public class BuilderDemo {
    static class Label {
        private final String size;
        private final boolean cheese;

        private Label(Builder builder) {
            this.size = builder.size;
            this.cheese = builder.cheese;
        }

        public String toString() {
            return size + (cheese ? " cheese" : " plain");
        }

        static class Builder {
            private String size = "medium";
            private boolean cheese = false;

            Builder size(String size) {
                this.size = size;
                return this;
            }

            Builder cheese(boolean cheese) {
                this.cheese = cheese;
                return this;
            }

            Label build() {
                if (size == null || size.isBlank()) {
                    throw new IllegalStateException("size zaroori hai");
                }
                return new Label(this);
            }
        }
    }

    public static void main(String[] args) {
        // Builder se naam ke saath value do, phir build karo
        Label first = new Label.Builder().size("large").cheese(true).build();
        Label second = new Label.Builder().build();
        System.out.println(first);
        System.out.println(second);
    }
}
```

```output
large cheese
medium plain
```

What each line means:

- `static class Label {` — the class of the real object.
- `private final String size;` and `private final boolean cheese;` — after being made, the value will not change.
- `private Label(Builder builder) {` — the constructor is private. From outside, `new Label(...)` will not be made directly; it will be made from the builder only.
- `this.size = builder.size;` — the builder's value went into the label.
- `return size + (cheese ? " cheese" : " plain");` — if cheese is there, `cheese` will join, otherwise `plain`.
- `static class Builder {` — the making class, inside `Label`.
- `private String size = "medium";` — the default size.
- `Builder size(String size) { this.size = size; return this; }` — size was set and that same builder was got back, so the next call joins.
- `Builder cheese(boolean cheese) { ... return this; }` — cheese was set, the builder was got back.
- `Label build() {` — the last step.
- `if (size == null || size.isBlank())` — if size is empty, throw an error. A wrong object will not be made.
- `return new Label(this);` — the real label was made and given.
- `new Label.Builder().size("large").cheese(true).build()` — the builder was made, size `large`, cheese `true`, then the label was made.
- `new Label.Builder().build()` — nothing was set. The default ran: `medium`, no cheese.
- `System.out.println(first);` — `large cheese` printed.
- `System.out.println(second);` — `medium plain` printed.

:::check
Q: Why validate required fields inside `.build()`?
- [ ] To make the built object mutable
- [x] To catch missing or invalid combinations before the immutable object is constructed
- [ ] To halve memory usage
Why: `.build()` acts as one final gate that enforces invariants before returning the completed object.
:::

## Common mistakes

- Writing `return null;` in place of `return this;` in a setter method. A `NullPointerException` will come on the next call.
- Forgetting `build()`. The builder will stay in hand, not the label. The compiler will give an error.
- Putting checks in every setter. Keep the check at one place in `build()`; all values are seen there.
- Making a builder even for one or two values. There a constructor or record is clean.

## Summary

- Builder makes an object with named steps. A mistake of order does not happen.
- Every setter returns `this`, so chaining runs.
- Default values stay in the builder. Write only the changed value.
- `build()` is the one place of checks. A wrong object is not made at all.
- When there are many optional values, use Builder; otherwise a constructor or record.

## Practice

1. Try it yourself: make a `Label` builder in which there is only size, default `medium`. Do `.size("small").build()` and print.

:::answer
```java MyBuilder.java run
public class MyBuilder {
    static class Label {
        private final String size;

        private Label(Builder builder) {
            this.size = builder.size;
        }

        public String toString() {
            return size;
        }

        static class Builder {
            private String size = "medium";

            Builder size(String size) {
                this.size = size;
                return this;
            }

            Label build() {
                return new Label(this);
            }
        }
    }

    public static void main(String[] args) {
        // khud try: size dekar Label banao
        Label label = new Label.Builder().size("small").build();
        System.out.println(label);
    }
}
```

```output
small
```

`small` printed. Size was given with a name, so there is no place for a mistake of order.
:::

:::fix
Task: Fix the fluent chaining bug in `LabelBuilder.size(...)` so `medium cheese` prints instead of throwing `NullPointerException`.
Hint: In `size(String size)`, change `return null;` to `return this;` so `.cheese(...)` chains on the same builder.
Why: Every fluent builder setter must return `this`; returning `null` breaks method chaining on the very next call.
Expected: medium cheese
Code:
public class FixLabelBuilder {
  static class LabelBuilder {
    private String size;
    private String cheese;

    LabelBuilder size(String size) {
      this.size = size;
      return null;
    }

    LabelBuilder cheese(String cheese) {
      this.cheese = cheese;
      return this;
    }

    String build() {
      return size + " " + cheese;
    }
  }

  public static void main(String[] args) {
    String line = new LabelBuilder().size("medium").cheese("cheese").build();
    System.out.println(line);
  }
}
:::

## Interview Q&A

:::qa
Which problem does Builder solve?
---
The problem of order going wrong in a constructor with many values. In a Builder, every value is given with a name.
:::

:::qa
Why does a setter return `this`?
---
So that the next call joins on that same builder. This is called chaining. With this, `.size("large").cheese(true).build()` runs in one line.
:::

:::qa
What is the benefit of putting checks in `build()`?
---
All values are seen at one place. On a wrong combination, the object is not made at all. So the mistake stops at `build()` itself, not later in the program.
:::

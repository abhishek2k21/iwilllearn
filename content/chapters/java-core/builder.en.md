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

Ordering a thali, you name each item one by one: two rotis, sabzi with less chilli, no raita. The counter notes everything and only then prepares the full plate. The builder pattern works the same way: each setting is a named step, and `build()` creates the final object.

Suppose a constructor takes two `String` values: `new Label("medium", "cheese")`. If someone accidentally swaps them and writes `new Label("cheese", "medium")`, Java compiles it happily without a single warning—and your app silently prints `"cheese medium"`.

That bug happens because positional arguments force you to memorize parameter order. A builder replaces those blind positions with named methods like `.size("medium").cheese("cheese").build()`, so every value announces what it is right at the call site.

## Definition

The **Builder** pattern constructs an object step by step using named setter methods, and then returns the finished result when you call `build()`.

Each setter (`size(...)`, `cheese(...)`) saves its field on the builder object and returns `this`—a reference to the builder itself—so the next method can chain right after it. Until you call `build()`, you are still holding the builder, not the final object. And because `build()` does the final assembly, the order in which you call the setters does not change the output.

## How it works

### Why setters return `this` and why `build()` matters

Trace the types in this chain:

```java
String line = new LabelBuilder()
    .size("medium")   // returns LabelBuilder (this)
    .cheese("cheese") // returns LabelBuilder (this)
    .build();         // assembles and returns final String
```

Because `size("medium")` returns `this` (the same `LabelBuilder` instance), you can immediately dot-call `.cheese("cheese")` on it. Then `.build()` takes both stored fields and returns `size + " " + cheese`.

Three neat consequences follow from this design. First, if you forget `.build()` at the end, the expression evaluates to `LabelBuilder`, not `String`—so the compiler catches it right away if you try to pass it where a `String` is expected. Second, calling `.cheese("cheese").size("medium").build()` gives the exact same `"medium cheese"`, because `build()` controls the assembly order. Third, `build()` acts as a validation gate: checking `size == null || size.isBlank()` (and `cheese`) and throwing `IllegalArgumentException` guarantees a caller never silently gets `"null cheese"` when a required setter is skipped.

### Builder vs positional constructor

| | Builder | Positional constructor |
| --- | --- | --- |
| What it is | Named fluent setters + `build()` | All arguments in one positional call |
| Syntax | `.size("medium").cheese("cheese").build()` | `new Label("medium", "cheese")` |
| When to use | Multiple fields of the same type or optional fields | Few arguments with distinct types |
| Common pitfall | Forgetting `build()`, or skipping required fields | Swapping two `String` arguments silently |

Reach for a **builder** whenever a class has multiple fields of the same type (especially `String` or `int`) or lots of optional parameters—like HTTP requests or config objects. If a class only needs 2 or 3 required fields with distinct types, a plain **constructor** is cleaner and less code.

:::check
Q: What problem does the Builder pattern solve?
- [ ] Creating single-method interfaces
- [x] Replacing unreadable constructors that have many optional parameters
- [ ] Making a class `abstract`
Why: A builder lets callers set optional fields by name (`.timeout(500).retries(3).build()`) cleanly and safely.
:::

## Example

First, chain `size("medium")` and `cheese("cheese")` and finalize with `build()`.

```java DeskLabel.java run
public class DeskLabel {
    public static void main(String[] args) {
        // builder stores size and cheese, then joins the two words
        String line = new LabelBuilder().size("medium").cheese("cheese").build();
        System.out.println(line);
    }
}

class LabelBuilder {
    private String size;
    private String cheese;

    LabelBuilder size(String size) {
        this.size = size;
        return this;
    }

    LabelBuilder cheese(String cheese) {
        this.cheese = cheese;
        return this;
    }

    String build() {
        if (size == null || size.isBlank()) {
            throw new IllegalArgumentException("size is required");
        }
        if (cheese == null || cheese.isBlank()) {
            throw new IllegalArgumentException("cheese is required");
        }
        return size + " " + cheese;
    }
}
```

**Expected output**

```output
medium cheese
```

Each setter stores its value and returns `this`, and `build()` returns `"medium cheese"`.

Next, flip the order—call `cheese("cheese")` before `size("medium")`—and see that `build()` still formats `size` first.

```java CheeseFirst.java run
public class CheeseFirst {
    public static void main(String[] args) {
        // cheese is set first; build still joins size, a space, then cheese
        String line = new LabelBuilder().cheese("cheese").size("medium").build();
        System.out.println(line);
    }
}

class LabelBuilder {
    private String size;
    private String cheese;

    LabelBuilder size(String size) {
        this.size = size;
        return this;
    }

    LabelBuilder cheese(String cheese) {
        this.cheese = cheese;
        return this;
    }

    String build() {
        if (size == null || size.isBlank()) {
            throw new IllegalArgumentException("size is required");
        }
        if (cheese == null || cheese.isBlank()) {
            throw new IllegalArgumentException("cheese is required");
        }
        return size + " " + cheese;
    }
}
```

**Expected output**

```output
medium cheese
```

Setter call order does not matter because `build()` always joins `size + " " + cheese`.

Finally, verify what happens when a caller forgets to set `size` before calling `build()`: validation rejects the incomplete object instead of returning `"null cheese"`.

```java MissingSizeLabel.java run
public class MissingSizeLabel {
    public static void main(String[] args) {
        // build() rejects missing required fields instead of returning "null cheese"
        try {
            String line = new LabelBuilder().cheese("cheese").build();
            System.out.println(line);
        } catch (IllegalArgumentException e) {
            System.out.println("Rejected: " + e.getMessage());
        }
    }
}

class LabelBuilder {
    private String size;
    private String cheese;

    LabelBuilder size(String size) {
        this.size = size;
        return this;
    }

    LabelBuilder cheese(String cheese) {
        this.cheese = cheese;
        return this;
    }

    String build() {
        if (size == null || size.isBlank()) {
            throw new IllegalArgumentException("size is required");
        }
        if (cheese == null || cheese.isBlank()) {
            throw new IllegalArgumentException("cheese is required");
        }
        return size + " " + cheese;
    }
}
```

**Expected output**

```output
Rejected: size is required
```

Validating required fields inside `build()` catches missing or blank values right at object creation.

### Try it yourself

If you forget `build()`, what type do you hold, and what happens when `build()` runs if `size` was never set?

:::answer
Without `build()`, the expression has type `LabelBuilder` instead of `String` (compile error if passed as a `String`). If `size` was never set (or was blank), `build()` throws `IllegalArgumentException("size is required")` instead of returning `"null cheese"`.
:::

:::check
Q: Why validate required fields inside `.build()`?
- [ ] To make the built object mutable
- [x] To catch missing or invalid combinations before the immutable object is constructed
- [ ] To halve memory usage
Why: `.build()` acts as one final gate that enforces invariants before returning the completed object.
:::

## Common mistakes

- Forgetting `.build()` at the end of a long chain, which leaves you holding a `LabelBuilder` instead of the finished result.
- Assuming that calling `cheese` before `size` will print `"cheese medium"`, forgetting that `build()` dictates the final format.
- Slapping a builder onto a 1- or 2-field class where a simple constructor is cleaner and avoids extra boilerplate.
- Skipping validation in `build()`, which leaves any unset field as `null` (`"null cheese"`).

## Summary

- The Builder pattern uses named fluent setters returning `this` so call sites are self-documenting.
- Calling `build()` produces the final `String` (`"medium cheese"`); without `build()`, you hold `LabelBuilder`.
- Setter order does not affect output order: `.cheese(...).size(...)` still produces `"medium cheese"`.
- Builders prevent silent positional argument swaps when multiple fields share the same type (e.g., `String`).
- Use a plain constructor when arguments are few and have distinct types.

## Practice

1. After calling `size("medium")` and `cheese("cheese")`, what does `build()` print?

:::answer
`medium cheese`. The setters store both fields on `LabelBuilder`, and `build()` joins them with a space.
:::

2. Why does `new Label("cheese", "medium")` compile when both parameters are `String`, and how does a builder prevent it?

:::answer
Both parameters have type `String`, so swapping them is still type-valid. A builder uses named methods (`size`, `cheese`) so each argument's meaning is explicit at the call site.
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
What problem does the Builder pattern solve over constructors?
---
It prevents positional argument swaps (especially with multiple `String` or optional fields) and avoids telescoping constructor overloads by providing named fluent setters returning `this` plus a final `build()` method.
:::

:::qa
If cheese is set before size, what does build() return?
---
`"medium cheese"`. Each setter stores its field independently, and `build()` controls the final formatting (`size + " " + cheese`).
:::

:::qa
What happens if you forget build(), or skip a required setter?
---
Forgetting `build()` leaves you with a `LabelBuilder` instead of `String`. Skipping a required setter causes `build()` to fail fast with `IllegalArgumentException` (or `IllegalStateException`) rather than silently producing `"null cheese"`.
:::

:::qa
When is a plain constructor better than a builder?
---
When a class has only 2–3 required arguments with distinct types, a plain constructor is simpler and avoids extra boilerplate.
:::

### Say this in the interview:

- "The Builder pattern replaces error-prone telescoping constructors when an object has several optional or same-typed configuration fields."
- "Always validate required fields and cross-field invariants inside `build()` so an incomplete builder throws immediately rather than producing corrupt state."
- "Have `build()` construct an immutable target object (no public setters) so thread-safety holds after construction."

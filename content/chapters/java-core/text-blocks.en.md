---
title: Text blocks
slug: text-blocks
section: java-core
description: Text blocks (""") hold multi-line strings cleanly in source code while automatically stripping shared incidental indentation.
tags: [text-block, string, sql]
template: concept
interview:
  prompt: "A SQL query is unreadable with escapes and plus signs, and indentation changes the string content. In 90 seconds: how do text blocks handle incidental indentation?"
  junior: "Text block with triple quotes keeps multiline text clean for SQL or JSON. All indentation in code becomes part of string, so keep it at left margin to avoid spaces."
  senior: "Text blocks keep SQL or JSON readable; the compiler strips incidental indentation based on the least-indented line or closing delimiter, so code indentation does not pollute content, while extra indentation beyond that is preserved. Trade-off versus files: embedded text is fine for small fixed queries, external files suit large templates. Guard trailing spaces, which are stripped, and use formatted placeholders carefully to avoid injection-style string building for SQL."
---

## Why it matters

If you write many lines of text in the old way, on every line a quote, `\n`, and `+` have to be put. If even one is missed, the text spoils. In a text block, write the text just as it is.

### First, these 3 things

- `String` holds text, like `"Meera"`.
- `\n` means a new line. In the old way, this had to be written at the end of every line.
- `System.out.print` does not give a new line. `println` gives a new line after printing.

## Definition

A text block is a way to write a `String` of many lines. It starts with `"""` and ends at `"""`. After the starting `"""`, giving a new line is necessary. Text cannot be started on that same line.

## How it works

In code, a text block is written towards the inside, so the code looks clean. Those left spaces do not become part of the text. The compiler removes the common left space in all lines. This is called incidental indentation. Incidental means that space which is only for making the code look clean, not for the text.

The place of the closing `"""` decides how much space will be cut. Keep the closing `"""` level with the text and the left space will be cut. Take it more to the left and space will remain in the text. If extra space is needed in some line, write that line more inside; that space will remain.

At the end of a text block, one new line comes by itself, because after the last line the closing `"""` is on a new line. The compiler removes spaces at the end of a line. If a fixed space is needed, write `\s`.

A text block is useful for SQL, JSON, and HTML. If values have to be filled, use `.formatted(...)`. But in SQL, joining a user's value directly is not safe. Use a prepared statement there.

:::check
Q: What must immediately follow the opening `"""` of a Java text block?
- [ ] The first character of text on the same line
- [x] A newline (line terminator)
- [ ] A semicolon `;`
Why: Text block syntax requires a line break after the opening `"""` delimiter.
:::

|  | Text block | Normal `String` |
| --- | --- | --- |
| Many lines | They can be written directly | `\n` has to be joined |
| One quote `"` | It works directly | `\"` has to be written |
| Left space | The compiler removes the common space | What is written stays as it is |
| Work | Long text like SQL, JSON, and HTML | Short, one-line text |

## Example

Now look at the full program. The text is of two lines and at the end the count of lines printed.

```java TextBlockDemo.java run
public class TextBlockDemo {
    public static void main(String[] args) {
        // text block me do line ka message hai
        String message = """
                Name: Meera
                Score: 86
                """;
        System.out.print(message);
        System.out.println(message.lines().count());
    }
}
```

```output
Name: Meera
Score: 86
2
```

What each line means:

- `String message = """` — the text block started. After this, a new line is necessary.
- `Name: Meera` — the first line. The left spaces are for the code; they will not go into the text.
- `Score: 86` — the second line.
- `""";` — the text block closed. From its place it was decided that the left space will be cut.
- `System.out.print(message);` — both lines printed. At the end of the text, a new line is already there.
- `System.out.println(message.lines().count());` — `lines()` breaks the text into lines, `count()` gives the count. The count `2` printed.

:::check
Q: How does Java handle common leading indentation inside a text block?
- [ ] All leading spaces are preserved literally
- [x] The compiler strips incidental indentation based on the closing `"""` position
- [ ] It strips all spaces at runtime
Why: Shifting the closing `"""` controls how much shared left indentation the compiler removes.
:::

## Common mistakes

- Writing text on the line of the starting `"""` itself. After it, a new line is necessary.
- Keeping the closing `"""` too far left. Extra space will come in the text.
- Trusting spaces at the end of a line. They get cut. If a fixed space is needed, write `\s`.
- Joining a user's value directly in a text block in SQL. Use a prepared statement.

## Summary

- A text block starts with `"""` and ends at `"""`.
- After the starting `"""`, a new line is necessary.
- The compiler removes the common left space. The place of the closing `"""` decides this.
- At the end, one new line comes by itself.
- It is useful for many lines of text like SQL, JSON, HTML.

## Practice

1. Try it yourself: write a two-line address in a text block, first line city, second line state. Print it.

:::answer
```java MyTextBlock.java run
public class MyTextBlock {
    public static void main(String[] args) {
        // khud try: address text block me hai
        String address = """
                Patna
                Bihar
                """;
        System.out.print(address);
    }
}
```

```output
Patna
Bihar
```

Both lines printed without left space, because the common space was cut.
:::

:::fix
Task: Fix the opening `"""` text block syntax error so `{"name":"Meera"}` prints.
Hint: Put a newline immediately after the opening `"""` so `{"name":"Meera"}` starts on the next line.
Why: Java requires a line terminator right after the opening `"""` delimiter, so content on the opening line fails to compile.
Expected: {"name":"Meera"}
Code:
public class FixTextBlock {
  public static void main(String[] args) {
    String json = """{"name":"Meera"}""";
    System.out.println(json.strip());
  }
}
:::

## Interview Q&A

:::qa
What is a text block?
---
A way to write a `String` of many lines. It starts with `"""` and after it a new line is necessary.
:::

:::qa
What happens to the left space?
---
The compiler removes the common left space. The place of the closing `"""` decides how much space will be cut.
:::

:::qa
Where is a text block useful?
---
In many lines of text like SQL, JSON, and HTML. To fill values, `.formatted(...)` is used.
:::

---
title: "Builder"
slug: builder
section: java-core
description: "Builder pattern named fluent setters (jo this return karein) aur final build() call se positional argument bugs ke bina objects banata hai."
tags: ["builder", "constructor", "chain"]
code: java
template: concept
interview:
  prompt: "A Label constructor takes 6 positional arguments, cheese and size keep getting swapped, and invalid combinations slip through. In 90 seconds: how does a Builder fix this, and when is it overkill?"
  junior: "Builder is used to create object step by step with setters. We call setters in any order and object is ready. It is always better than constructor because code looks clean, even for 2 fields we should use builder pattern."
  senior: "Named fluent setters like size('medium').cheese(true) remove positional swaps, each setter returns this so calls chain, and build() is the single gate that checks required fields and invalid combinations before creating an immutable Label. Forgetting build() leaves you holding the builder, which the compiler catches by type. Defaults live in the builder, so callers set only what differs, say 2 of 6 fields. Trade-off: it is extra boilerplate, so for 1 or 2 required fields a plain constructor or record is clearer; Builder earns its keep with many optional parameters."
---

## Why it matters

Thali order karte waqt aap ek-ek cheez naam lekar bolte ho: roti do, sabzi kam mirch wali, raita nahi chahiye. Counter wala sab note karke aakhir mein poori thali banata hai. Builder pattern bhi waisa hi hai: har setting naam wale step se hoti hai, aur `build()` par final object banta hai.

Socho ek constructor do `String` values leta hai: `new Label("medium", "cheese")`. Agar kisi ne galti se dono ko swap karke `new Label("cheese", "medium")` likh diya, to Java bina kisi warning ke code compile kar dega—aur app chupchap `"cheese medium"` print kar degi.

Yeh bug isliye hota hai kyunki positional arguments mein aapko parameter order yaad rakhna padta hai. Builder un blind positions ko named methods se replace kar deta hai: `.size("medium").cheese("cheese").build()`, taaki call site par hi har value ka matlab saaf dikhe.

## Definition

**Builder** pattern named setter methods ke zariye step by step object banata hai, aur jab aap `build()` call karte ho tab final result deta hai.

Har setter (`size(...)`, `cheese(...)`) apni field builder par store karta hai aur `this`—yani usi builder object ka reference—return karta hai taaki agla method seedha chain ho sake. `build()` call hone tak aapke paas builder hota hai, finished object nahi. Aur kyunki final assembly `build()` karta hai, setters ko kis order mein call kiya gaya usse output nahi badalta.

## How it works

### Setters `this` kyun return karte hain aur `build()` kya karta hai

Is chain ke types ko trace karo:

```java
String line = new LabelBuilder()
    .size("medium")   // LabelBuilder (this) return karta hai
    .cheese("cheese") // LabelBuilder (this) return karta hai
    .build();         // assemble karke final String return karta hai
```

Kyunki `size("medium")` `this` (wahi `LabelBuilder` instance) return karta hai, aap turant uspe `.cheese("cheese")` call kar sakte ho. Phir `.build()` dono stored fields lekar `size + " " + cheese` return karta hai.

Is design ke teen bade fayde hain. Pehla, agar aap end mein `.build()` lagana bhool gaye, to expression ka type `LabelBuilder` hoga, `String` nahi—to jahan `String` chahiye wahan compiler turant error pakad lega. Doosra, `.cheese("cheese").size("medium").build()` call karne par bhi bilkul wahi `"medium cheese"` milega, kyunki assembly order `build()` tay karta hai. Teesra, `build()` validation gate ka kaam karta hai: `size == null || size.isBlank()` (aur `cheese`) check karke `IllegalArgumentException` throw karne se required setter chhootne par kabhi chupchap `"null cheese"` nahi banta.

### Builder vs positional constructor

| | Builder | Positional constructor |
| --- | --- | --- |
| Kya hai | Named fluent setters + `build()` | Ek positional call mein saare arguments |
| Syntax | `.size("medium").cheese("cheese").build()` | `new Label("medium", "cheese")` |
| Kab use karo | Ek hi type ki kai fields ya optional fields | Kam arguments aur alag types |
| Common pitfall | `build()` bhoolna, ya required fields skip karna | Do `String` arguments chupchap swap ho jaana |

Jab class mein ek hi type ki kai fields hon (khaaskar `String` ya `int`) ya bahut saare optional parameters hon—jaise HTTP requests ya config objects—tab **builder** lagao. Agar sirf 2–3 distinct-type arguments hain, to normal **constructor** zyada clean aur chhota rehta hai.

:::check
Q: Builder pattern kis problem ko solve karta hai?
- [ ] Single-method interface banana
- [x] Bahut saare optional parameters wale constructor ("telescoping constructor") ko readable aur safe banana
- [ ] Class ko `abstract` banana
Why: Builder har field ko naam wale fluent method (`.timeout(500).retries(3).build()`) se set karne deta hai.
:::

## Example

Pehle `size("medium")` aur `cheese("cheese")` chain karo aur `build()` se finalize karo.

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

Har setter apni value store karke `this` return karta hai, aur `build()` `"medium cheese"` deta hai.

Ab order ulta karke dekho—`size("medium")` se pehle `cheese("cheese")` call karo—`build()` ab bhi `size` ko pehle format karega.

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

Setter call order se farak nahi padta kyunki `build()` hamesha `size + " " + cheese` jodta hai.

Aakhir mein dekho jab koi `size` set kiye bina `build()` call karta hai: validation `"null cheese"` return karne ke bajay adhoore object ko turant reject kar deti hai.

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

`build()` ke andar required fields validate karne se missing ya blank values object creation par hi pakdi jaati hain.

### Khud try karo

Agar aap `build()` bhool jao, to aapke paas kis type ki value hogi, aur agar `size` kabhi set na ho to `build()` chalne par kya hoga?

:::answer
`build()` ke bina expression ka type `String` ke bajay `LabelBuilder` hoga (jahan `String` chahiye wahan compile error). Agar `size` set na ho (ya blank ho), to `build()` `"null cheese"` dene ke bajay `IllegalArgumentException("size is required")` throw karta hai.
:::

:::check
Q: Builder ke `.build()` method mein validation lagane ka kya fayda hai?
- [ ] Object mutable ban jata hai
- [x] Invalid combinations (jaise missing required field) object banne se pehle hi catch ho jaati hain
- [ ] Memory half ho jati hai
Why: `.build()` ek single checkpoint deta hai jahan saare invariants check karke immutable object return hota hai.
:::

## Common mistakes

- Lambi chain ke end mein `.build()` lagana bhool jaana, jisse haath mein finished result ke bajay `LabelBuilder` reh jaata hai.
- Yeh maan lena ki `cheese` ko `size` se pehle call karne par `"cheese medium"` print hoga, jabki final format `build()` control karta hai.
- 1–2 fields wali chhoti class par zabardasti builder likhna, jahan normal constructor zyada saaf aur chhota hai.
- `build()` mein validation chhod dena, jisse koi setter skip hone par field `null` (`"null cheese"`) reh jaati hai.

## Summary

- Builder pattern `this` return karne wale named fluent setters use karta hai taaki call sites self-documenting rahein.
- `build()` call karne par final `String` (`"medium cheese"`) milta hai; bina `build()` ke aapke paas `LabelBuilder` rehta hai.
- Setter order output order par asar nahi daalta: `.cheese(...).size(...)` ab bhi `"medium cheese"` deta hai.
- Jab ek hi type (jaise `String`) ke kai fields hon, to builders silent positional argument swaps ko rokte hain.
- Jab arguments kam aur distinct types ke hon, tab normal constructor use karein.

## Practice

1. `size("medium")` aur `cheese("cheese")` call karne ke baad `build()` kya print karta hai?

:::answer
`medium cheese`. Setters `LabelBuilder` par dono fields store karte hain, aur `build()` unhe ek space se jodta hai.
:::

2. Jab dono parameters `String` hon to `new Label("cheese", "medium")` compile kyun ho jaata hai, aur builder ise kaise rokta hai?

:::answer
Dono parameters ka type `String` hai, isliye unhe swap karna type-valid rehta hai. Builder named methods (`size`, `cheese`) use karta hai taaki call site par har argument ka matlab saaf rahe.
:::

:::fix
Task: `LabelBuilder.size(...)` mein fluent chaining bug theek karo taaki `NullPointerException` hate aur `medium cheese` print ho.
Hint: `size(String size)` mein `return null;` ko `return this;` mein badlo taaki agli `.cheese(...)` call usi builder par chale.
Why: Fluent builder setter ko current builder instance (`this`) return karna zaroori hai, warna chained call `null` par `NullPointerException` phenk deta hai.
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
Constructors ke muqable Builder pattern kaun si problem solve karta hai?
---
Yeh positional argument swaps (khaaskar kai `String` ya optional fields ke saath) rokta hai aur `this` return karne wale named fluent setters + final `build()` method dekar telescoping constructor overloads se bachata hai.
:::

:::qa
Agar cheese pehle aur size baad mein set ho, to build() kya return karega?
---
`"medium cheese"`. Har setter apni field alag store karta hai, aur `build()` final formatting (`size + " " + cheese`) control karta hai.
:::

:::qa
Agar build() bhool jayein, ya koi required setter skip karein to kya hoga?
---
`build()` bhoolne par `String` ke bajay `LabelBuilder` milta hai. Required setter skip karne par `build()` chupchap `"null cheese"` banane ke bajay `IllegalArgumentException` (ya `IllegalStateException`) ke saath fail-fast karta hai.
:::

:::qa
Builder se behtar normal constructor kab hota hai?
---
Jab class mein distinct types ke sirf 2–3 required arguments hon, tab normal constructor zyada simple rehta hai aur extra boilerplate se bachata hai.
:::

### Interview me ye bolo:

- "Jab constructor mein bahut saare optional ya same-type parameters hon, tab Builder pattern readable fluent steps deta hai."
- "`build()` method ke andar required fields validate karna zaroori hai taaki adhoora ya `null` data wala object kabhi bahar na nikle."
- "Builder mutable hota hai, par `build()` se banne wala final object immutable rakhna best practice hai."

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

Constructor me bahut saari value ek line me deni pade to order galat ho jata hai. `new Label("cheese", "medium")` bhi compile ho jayega, kyunki dono `String` hain. Builder me har value naam ke saath di jati hai, galti ki jagah nahi rehti.

### Pehle ye 3 baatein

- Constructor object banate time value deta hai.
- `final` field ki value ek baar set hoti hai, phir badalti nahi.
- `this` ka matlab hai yahi wala object.

## Definition

Builder pattern object ko step by step banata hai. Har setting naam wale method se hoti hai, jaise `.size("large")`. Har method `this` return karta hai, isliye call ek ke baad ek jud sakte hain. Ise chaining kehte hain. Aakhir me `build()` asal object deta hai.

## How it works

Builder ke andar default value rehti hai. Default matlab pehle se tay value. Yahan size `medium` aur cheese `false` hai. Jo badalna hai sirf wahi likho, baaki default rahega.

Har setter method `return this;` karta hai. `this` wahi builder hai. Isliye `.size("large").cheese(true)` ek line me chal sakta hai. Agar koi method `null` return kar de to agli call par `NullPointerException` aayega.

`build()` ek hi jagah hai jahan check lagta hai. Size khali ho to yahin error feka jata hai. Galat object banta hi nahi. Asal `Label` ke field `final` hain, isliye banne ke baad value badlegi nahi.

`build()` bhool jao to haath me builder rahega, `Label` nahi. Compiler type dekh kar error de dega.

Builder tab kaam ka hai jab value zyada hon aur kai optional hon. Optional matlab dena zaroori nahi. Sirf ek-do zaroori value hon to constructor ya record saaf rahega. Builder wahan faltu code hai.

:::check
Q: Builder pattern kis problem ko solve karta hai?
- [ ] Single-method interface banana
- [x] Bahut saare optional parameters wale constructor ("telescoping constructor") ko readable aur safe banana
- [ ] Class ko `abstract` banana
Why: Builder har field ko naam wale fluent method (`.timeout(500).retries(3).build()`) se set karne deta hai.
:::

|  | Builder | Constructor |
| --- | --- | --- |
| Value dena | Naam ke saath, jaise `.size("large")` | Order yaad rakhna padta hai |
| Optional value | Default reh jata hai | Har value deni padti hai, ya alag constructor banao |
| Check | `build()` me ek jagah | Constructor me likhna padta hai |
| Kab theek hai | Bahut saari value, kuch optional hon | Ek ya do zaroori value hon |

## Example

Ab poora program dekho. Pehle label me dono value di, dusre me kuch nahi diya, default chala.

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

Har line ka matlab:

- `static class Label {` — asal object ki class.
- `private final String size;` aur `private final boolean cheese;` — value banne ke baad badlegi nahi.
- `private Label(Builder builder) {` — constructor private hai. Bahar se seedha `new Label(...)` nahi banega, builder se hi banega.
- `this.size = builder.size;` — builder ki value label me gayi.
- `return size + (cheese ? " cheese" : " plain");` — cheese ho to `cheese`, warna `plain` judega.
- `static class Builder {` — banane wali class, `Label` ke andar.
- `private String size = "medium";` — default size.
- `Builder size(String size) { this.size = size; return this; }` — size set hua aur wahi builder wapas mila, taaki agli call jude.
- `Builder cheese(boolean cheese) { ... return this; }` — cheese set hua, builder wapas mila.
- `Label build() {` — aakhri step.
- `if (size == null || size.isBlank())` — size khali hai to error feko. Galat object nahi banega.
- `return new Label(this);` — asal label bana kar diya.
- `new Label.Builder().size("large").cheese(true).build()` — builder bana, size `large`, cheese `true`, phir label bana.
- `new Label.Builder().build()` — kuch set nahi kiya. Default chala: `medium`, cheese nahi.
- `System.out.println(first);` — `large cheese` print hua.
- `System.out.println(second);` — `medium plain` print hua.

:::check
Q: Builder ke `.build()` method mein validation lagane ka kya fayda hai?
- [ ] Object mutable ban jata hai
- [x] Invalid combinations (jaise missing required field) object banne se pehle hi catch ho jaati hain
- [ ] Memory half ho jati hai
Why: `.build()` ek single checkpoint deta hai jahan saare invariants check karke immutable object return hota hai.
:::

## Common mistakes

- Setter method me `return this;` ki jagah `return null;` likhna. Agli call par `NullPointerException` aayega.
- `build()` bhool jana. Haath me builder rahega, label nahi. Compiler error dega.
- Check har setter me lagana. Check `build()` me ek jagah rakho, saari value wahi dikhti hai.
- Ek-do value ke liye bhi builder banana. Wahan constructor ya record saaf hai.

## Summary

- Builder object ko naam wale step se banata hai. Order ki galti nahi hoti.
- Har setter `this` return karta hai, isliye chaining chalti hai.
- Default value builder me rehti hai. Sirf badli hui value likho.
- `build()` check ki ek jagah hai. Galat object banta hi nahi.
- Zyada optional value hon tab builder, warna constructor ya record.

## Practice

1. Khud try karo: `Label` builder banao jisme sirf size ho, default `medium`. `.size("small").build()` karke print karo.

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

`small` print hua. Size naam ke saath diya, isliye order ki galti ki jagah nahi.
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
Builder kis problem ko hal karta hai?
---
Bahut saari value wale constructor me order galat hone ki problem. Builder me har value naam ke saath di jati hai.
:::

:::qa
Setter `this` kyu return karta hai?
---
Taaki agli call usi builder par jude. Ise chaining kehte hain. Isse `.size("large").cheese(true).build()` ek hi line me chal jata hai.
:::

:::qa
`build()` me check lagane ka kya fayda hai?
---
Saari value ek jagah dikhti hai. Galat combination par object banta hi nahi. Isliye galti aage nahi badhti, woh `build()` par hi ruk jati hai.
:::

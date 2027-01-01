---
title: "Factory"
slug: factory
section: java-core
description: "Simple Factory object creation ko ek shared interface ke peeche centralize karta hai taaki callers kabhi new se concrete classes se na judein."
tags: ["factory", "thali", "object"]
code: java
template: concept
interview:
  prompt: "Callers scatter new VegThali() and new EggThali() everywhere, a typo like 'vegg' silently returns a default thali, and one caller casts the result back to EggThali. In 90 seconds: what does a factory buy you here?"
  junior: "Factory creates objects so caller does not use new keyword. If key is wrong, returning default thali is good because program does not crash. Casting is needed when we want specific methods of EggThali class."
  senior: "A simple factory centralizes creation behind the Thali interface: callers ask create('veg') and never name a concrete class, so a new thali changes one place, not 20 call sites. An unknown key like 'vegg' must throw IllegalArgumentException; silently serving a default hides the bug. Casting back to EggThali re-couples the caller; needed behaviour belongs on the interface. This differs from a static factory method like List.of and from GoF Factory Method, where subclasses decide. Trade-off: a big switch factory becomes a bottleneck, so many types call for a registry of suppliers."
---

## Why it matters

`new VegThali()` aur `new EggThali()` har jagah likho to nayi thali judne par har jagah badalna padega. Factory me object banana ek jagah rehta hai. Baaki code sirf naam deta hai aur interface se kaam karta hai.

### Pehle ye 3 baatein

- Interface kaam ki list hai. Class use `implements` karke woh kaam karti hai.
- `new` se object banta hai, jaise `new VegThali()`.
- Switch expression value ke hisaab se ek jawab deta hai.

## Definition

Factory woh method ya class hai jo object bana kar deti hai. Caller naam deta hai, jaise `create("veg")`. Andar kaunsi class bani, caller ko nahi pata. Jawab interface type ka milta hai, jaise `Thali`.

## How it works

`create` method naam dekh kar sahi class banata hai. `"veg"` par `VegThali`, `"egg"` par `EggThali`. Caller ko sirf `Thali` interface pata hai. Woh `kind()` bulata hai.

Galat naam aaye, jaise `"vegg"`, to error feko. Chupchaap default thali mat do. Default dene se bug chhup jayega aur galat khana chala jayega. Turant error aane ko fail-fast kehte hain. Fail-fast matlab galti turant saamne aaye.

Jawab ko wapas asal class me badalna, jaise `(EggThali) thali`, galat hai. Isse caller phir asal class se jud jata hai. Jo kaam chahiye woh interface me rakho.

Yeh simple factory hai: ek method, naam se object. `List.of(...)` jaisi static factory method isse alag hai, woh apni hi class ka object deti hai. GoF Factory Method bhi alag hai, wahan subclass tay karti hai ki kaunsa object banega.

Factory bahut badi ho jaye, naam ki list lambi ho jaye, to wohi jagah rukawat ban jati hai. Tab naam ke saath banane wala method rakhne wali registry use hoti hai. Registry matlab naam aur banane wale kaam ki list.

:::check
Q: Factory method pattern caller ko kis cheez se bachata hai?
- [ ] Methods call karne se
- [x] Har jagah concrete class ka naam (`new EmailNotifier()`, `new SmsNotifier()`) aur creation logic likhne se
- [ ] `return` keyword se
Why: Factory object creation ko ek jagah centralize karti hai aur common interface return karti hai.
:::

|  | Factory | Seedha `new` |
| --- | --- | --- |
| Object kaun banata hai | `create(...)` method | Caller khud banata hai |
| Caller kya jaanta hai | Sirf interface, jaise `Thali` | Asal class ka naam bhi |
| Nayi class jodna | Factory me ek case jodo | Har caller wali jagah badlo |
| Kab theek hai | Naam se object banana ho | Ek pakki class ho, seedha `new` chalega |

## Example

Ab poora program dekho. Caller ne sirf naam diya, class factory ne chuni.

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

Har line ka matlab:

- `interface Thali { String kind(); }` — har thali apna type batayegi.
- `static class VegThali implements Thali {` — veg thali ki class.
- `return "veg";` — iska type `veg` hai.
- `static class EggThali implements Thali {` — egg thali ki class.
- `return "egg";` — iska type `egg` hai.
- `static Thali create(String name) {` — factory method. Jawab `Thali` type ka milega.
- `return switch (name) {` — naam ke hisaab se jawab chuna jayega.
- `case "veg" -> new VegThali();` — naam `veg` ho to veg thali bani.
- `case "egg" -> new EggThali();` — naam `egg` ho to egg thali bani.
- `default -> throw new IllegalArgumentException(...)` — galat naam par turant error. Default thali nahi milegi.
- `Thali first = create("veg");` — caller ne naam diya, thali mili. Class ka naam caller ne nahi likha.
- `Thali second = create("egg");` — egg thali mili.
- `System.out.println(first.kind());` — `veg` print hua.
- `System.out.println(second.kind());` — `egg` print hua.

:::check
Q: Agar factory `create("unknown")` par `IllegalArgumentException` throw kare, toh iska kya fayda hai?
- [ ] `null` return ho jata hai
- [x] Galat input turant fail-fast error deta hai bajaye baad mein `NullPointerException` dene ke
- [ ] Default object silently ban jata hai
Why: Unsupported type par fail-fast exception bug ko turant pakad leta hai.
:::

## Common mistakes

- Galat naam par default object dena. Bug chhup jayega. Error feko.
- Jawab ko `(EggThali)` me badalna. Caller phir asal class se jud jayega. Kaam interface me rakho.
- Naam ko `==` se milana. Text ki value `equals` ya switch se milao.
- Har chhoti class ke liye factory banana. Ek hi class ho to seedha `new` saaf hai.

## Summary

- Factory object banana ek jagah rakhti hai.
- Caller naam deta hai, jawab interface type ka milta hai.
- Galat naam par turant error feko. Default mat do.
- Jawab ko asal class me mat badlo. Kaam interface me rakho.
- Nayi type judne par sirf factory badlegi, caller nahi.

## Practice

1. Khud try karo: `Thali` interface aur `VegThali` class banao. `create("veg")` se thali lekar `kind()` print karo. Naam `"veg".equals(name)` se milao.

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

`veg` print hua. Naam value se mila, isliye sahi class bani.
:::

:::fix
Task: Factory method `make(String name)` mein `String` comparison bug theek karo taaki `"egg"` input par `egg` print ho.
Hint: `if (name == "egg")` reference compare karta hai; value compare karne ke liye `if ("egg".equals(name))` likho.
Why: Runtime par bane `new String("egg")` ka heap address string literal se alag hota hai, isliye `==` `false` deta hai jabki `"egg".equals(name)` content check karta hai.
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
Factory kya karti hai?
---
Object banana ek jagah rakhti hai. Caller naam deta hai aur interface type ka object milta hai.
:::

:::qa
Galat naam par kya karna chahiye?
---
Turant `IllegalArgumentException` feko. Default object dene se bug chhup jata hai.
:::

:::qa
Jawab ko asal class me kyu nahi badalna chahiye?
---
Caller phir asal class se jud jayega. Jo kaam chahiye woh interface me rakho. Phir factory ka fayda khatam ho jata hai, kyunki caller ko asal class phir se jaanna padta hai.
:::

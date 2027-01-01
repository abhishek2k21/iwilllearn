---
title: Optional
slug: optional
section: java-core
description: Optional explicitly ek aisi value model karta hai jo present ya empty ho sakti hai, aur silent null returns ko safe unwrapping se replace karta hai.
tags: [optional, null, orelse]
template: concept
interview:
  prompt: "A repository returns null for missing users and callers keep crashing; a fallback database call also runs even when the user exists. In 90 seconds: fix both with Optional."
  junior: "Return Optional<User> and call get() after isPresent check. Use orElse with the database fallback so empty case is handled. Optional can also be used for fields and parameters to be safe everywhere."
  senior: "Return Optional<User> so absence is in the type, then map/flatMap and finish with orElseGet(supplier), which runs lazily only when empty; orElse(dbCall()) evaluates eagerly even on a hit, wasting one query per call. Never blind get(), which throws NoSuchElementException on empty; use orElseThrow with a domain exception. Keep Optional for return values only, not fields or parameters, and use ofNullable when the value may be null."
---

## Why it matters

Method kabhi value deta hai, kabhi kuch nahi milta. Pehle aise me `null` milta tha. `null` par method bulate hi program gir jata tha. `Optional` type me hi saaf bata deta hai: value ho bhi sakti hai, nahi bhi.

### Pehle ye 3 baatein

- `null` matlab koi object nahi. `null` par method bulane se `NullPointerException` aata hai.
- Lambda chhota method hai. `Supplier` bina input ke value deta hai.
- `String::length` method reference hai. Input string ki length deta hai.

## Definition

`Optional<T>` ek dabba hai jisme ek value ho sakti hai ya dabba khali ho sakta hai. Value hai to present, nahi hai to empty. Dabba kholne se pehle check karna padta hai, ya khali hone par dusri value deni padti hai.

## How it works

Optional banane ke teen tareeke hain:

| Tareeka | Kab use karo |
| --- | --- |
| `Optional.of(value)` | Value pakki hai, `null` nahi |
| `Optional.ofNullable(value)` | Value `null` ho sakti hai |
| `Optional.empty()` | Value hai hi nahi |

Value nikalne ke safe tareeke:

- `orElse("guest")` — value hai to woh, nahi to `"guest"`.
- `orElseGet(() -> "guest")` — khali hone par hi lambda chalta hai. Mehenga kaam, jaise database call, isme rakho.
- `map(...)` — value hai to badlo, khali hai to khali hi rahega. Kuch nahi chalega.
- `isPresent()` — value hai ya nahi, `true` ya `false`.
- `orElseThrow(...)` — khali hai to apni error phenko.

`orElse` aur `orElseGet` me ek farak hai. `orElse(dbCall())` me `dbCall()` hamesha chalta hai, value ho tab bhi. `orElseGet(() -> dbCall())` me call sirf khali hone par chalta hai.

`get()` seedha value nikalta hai. Khali dabbe par `get()` se `NoSuchElementException` aata hai. Isiliye bina check ke `get()` mat bulao.

Optional sirf return value ke liye hai. Field ya parameter me Optional mat rakho.

:::check
Q: `Optional<String> name = Optional.empty();` ke baad `name.map(String::length).orElse(0)` kya dega?
- [ ] Error
- [x] `0`
- [ ] `null`
Why: Dabba khali hai, isliye `map` kuch nahi karta. Phir `orElse(0)` se `0` milta hai.
:::

## Example

Ab poora program dekho. Ek dabbe me naam hai, dusra khali hai.

```java OptionalDemo.java run
import java.util.Optional;

public class OptionalDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Optional<String> name = Optional.of("Meera");
        Optional<String> missing = Optional.empty();
        System.out.println(name.orElse("guest"));
        System.out.println(missing.orElse("guest"));
        System.out.println(name.map(String::length).orElse(0));
        System.out.println(missing.isPresent());
    }
}
```

```output
Meera
guest
5
false
```

Har line ka matlab:

- `import java.util.Optional;` — `Optional` class mangayi.
- `Optional<String> name = Optional.of("Meera");` — dabbe me `"Meera"` hai.
- `Optional<String> missing = Optional.empty();` — dusra dabba khali hai.
- `System.out.println(name.orElse("guest"));` — value hai, isliye `Meera` print hua. `"guest"` use nahi hua.
- `System.out.println(missing.orElse("guest"));` — dabba khali hai, isliye `guest` print hua.
- `System.out.println(name.map(String::length).orElse(0));` — `"Meera"` ki length 5 hai, isliye `5` print hua.
- `System.out.println(missing.isPresent());` — khali dabbe me value nahi hai, isliye `false` print hua.

:::check
Q: Database call sirf khali hone par chalana hai. Kaun sa tareeka sahi hai?
- [ ] `orElse(dbCall())`
- [x] `orElseGet(() -> dbCall())`
- [ ] `get()`
Why: `orElse` wala call hamesha chalta hai. `orElseGet` wala lambda sirf khali hone par chalta hai.
:::

## Common mistakes

- Bina check ke `get()` bulana. Khali dabbe par program gir jata hai.
- `Optional.of(null)` likhna. `null` ho sakta hai to `ofNullable` use karo.
- Field ya parameter me Optional rakhna. Optional sirf return ke liye hai.

## Summary

- `Optional` batata hai ki value ho bhi sakti hai, nahi bhi.
- `of` pakki value ke liye, `ofNullable` shayad-null ke liye, `empty` khali ke liye.
- `orElse` khali par dusri value deta hai.
- `orElseGet` khali par hi kaam chalata hai.
- Bina check ke `get()` mat bulao.

## Practice

1. Khud try karo: `Optional<String> city = Optional.ofNullable(null);` banao. `city.orElse("unknown")` aur `city.isPresent()` print karo.

:::answer
```java MyOptional.java run
import java.util.Optional;

public class MyOptional {
    public static void main(String[] args) {
        // khud try wala program
        Optional<String> city = Optional.ofNullable(null);
        System.out.println(city.orElse("unknown"));
        System.out.println(city.isPresent());
    }
}
```

```output
unknown
false
```

Value `null` thi, isliye dabba khali bana. `orElse` se `unknown` print hua aur `isPresent()` `false` raha.
:::

:::fix
Task: Empty `Optional` par direct `get()` se aane wala `NoSuchElementException` theek karo taaki fallback value `guest` print ho.
Hint: `user.get()` ko `user.orElse("guest")` se replace karo.
Why: Empty `Optional` par `get()` call karne se `NoSuchElementException` throw hota hai, jabki `orElse("guest")` value na hone par safely default string deta hai.
Expected: guest
Code:
import java.util.Optional;

public class FixEmptyOptional {
  public static void main(String[] args) {
    Optional<String> user = Optional.empty();
    String label = user.get();
    System.out.println(label);
  }
}
:::

## Interview Q&A

:::qa
`Optional` kyu use karte hain, `null` kyu nahi?
---
`Optional` type me saaf batata hai ki value nahi bhi ho sakti. Bulane wale ko khali wala case sambhalna padta hai. `null` chhupa rehta hai aur program girta hai.
:::

:::qa
`orElse` aur `orElseGet` me kya farak hai?
---
`orElse` ki value hamesha banti hai, chahe dabbe me value ho. `orElseGet` ka lambda sirf khali hone par chalta hai. Mehenga kaam `orElseGet` me rakho.
:::

:::qa
`get()` kab khatarnak hai?
---
Khali dabbe par `get()` se `NoSuchElementException` aata hai. `orElse`, `orElseGet` ya `orElseThrow` safe hain.
:::

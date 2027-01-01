---
title: "Eager Singleton"
slug: singleton
section: java-core
description: "Eager singleton class initialization par ek shared object banata hai aur lazy double-checked locking mein volatile zaroori hai; tests mein shared mutable state se bachein."
tags: ["singleton", "static", "volatile", "test"]
code: java
template: concept
interview:
  prompt: "A config object must exist exactly once across threads, and tests keep leaking state between cases. In 90 seconds: eager vs lazy singleton, and where does volatile fit?"
  junior: "Make constructor private and static getInstance with double-checked locking. Volatile is for visibility, add it to be safe. Singleton is good for shared config and tests can reuse same object."
  senior: "Eager static final instance is simplest: class initialization is thread-safe by JVM guarantee, no locking. Lazy double-checked locking needs volatile, otherwise a thread can see a partially constructed object due to reordering. Trade-off is global mutable state: tests pollute each other and dependencies hide, so prefer dependency injection with one scoped instance; reserve singleton for truly stateless or immutable config."
---

## Why it matters

Kabhi poore program me kisi class ka sirf ek hi object chahiye hota hai, jaise ek hi config. Agar har jagah naya object ban jaye, to ek jagah ka badlaav dusri jagah nahi dikhega. Singleton is problem ko rokta hai: object ek hi banta hai, sab wahi use karte hain.

### Pehle ye 3 baatein

- `static` cheez class ki hoti hai, har object ki alag nahi. Ek hi copy rehti hai.
- `private` constructor ko bahar se koi `new` se nahi bula sakta.
- `a == b` check karta hai ki dono variable ek hi object ko point karte hain ya nahi.

## Definition

Singleton ek design pattern hai. Pattern matlab ek jaana-pehchana tareeka. Isme class ka sirf ek object banta hai. Constructor `private` hota hai, isliye bahar se `new` nahi chal sakta. Object ek `static` method se milta hai, jaise `getInstance()`.

## How it works

Sabse simple tareeka eager singleton hai. Eager matlab object class load hote hi ban jata hai. `private static final Config INSTANCE = new Config("prod");` ek hi object banata hai. Class initialization, matlab class ke pehli baar load hone ka kaam, JVM khud thread-safe tareeke se karta hai. Thread matlab program ka ek alag chalne wala hissa. Isliye eager singleton me lock ki zaroorat nahi padti.

Dusra tareeka lazy hai: object pehli maang par banta hai. Lazy me do thread ek saath aa sakte hain, isliye double-checked locking use hota hai: pehle bina lock check, phir `synchronized` block ke andar dobara check. Isme field par `volatile` zaroori hai. `volatile` bina, ek thread aadha bana object dekh sakta hai, kyunki JVM instructions ka order badal sakta hai. Sabse safe tareeka ek `enum` singleton hai; woh serialization aur reflection se bhi bachta hai. Serialization matlab object ko bytes me badalna.

Ek badi kamzori bhi hai. Singleton global state hai: ek hi object sab jagah. Agar woh badal sakta hai, to ek test ka badlaav dusre test me reh jata hai aur test bina wajah fail hota hai. Isliye asli project me aksar dependency injection better hai: object ek hi banta hai, par woh bahar se diya jata hai, chhupa nahi rehta. Singleton sirf wahan rakho jahan cheez sach me ek hi ho aur badle nahi, jaise fixed config.

Farak ek nazar me:

| Tareeka | Object kab banta hai | Dhyan kya rakhein |
|---|---|---|
| Eager | Class load hote hi | Lock nahi chahiye, class initialization JVM thread-safe karta hai |
| Lazy | Pehli maang par | Double-checked locking me field par `volatile` zaroori hai |
| `enum` | Class load hote hi | Serialization aur reflection se bhi safe hai, sabse safe maana jata hai |

:::check
Q: Java me singleton banane ka sabse safe tareeka kaunsa maana jata hai?
- [ ] Har baar `new` karna
- [x] Ek `enum` singleton
- [ ] Public constructor rakhna
Why: `enum` singleton serialization aur reflection dono se bachta hai, aur JVM ek hi instance ki guarantee deta hai.
:::

## Example

Ab poora program dekho. `getInstance()` do baar bulaya, par object ek hi mila.

```java SingletonDemo.java run
class Config {
    private static final Config INSTANCE = new Config("prod");
    private final String env;
    private Config(String env) { this.env = env; }
    static Config getInstance() { return INSTANCE; }
    String getEnv() { return env; }
}

public class SingletonDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Config a = Config.getInstance();
        Config b = Config.getInstance();
        System.out.println(a == b);
        System.out.println(a.getEnv());
    }
}
```

```output
true
prod
```

Har line ka matlab:

- `class Config {` — config wali class shuru hui.
- `private static final Config INSTANCE = new Config("prod");` — class load hote hi ek hi object bana. `final` matlab yeh reference dobara nahi badlega.
- `private final String env;` — har object ke paas `env` value hai, jo badlegi nahi.
- `private Config(String env) { this.env = env; }` — constructor `private` hai, isliye bahar se `new Config(...)` nahi chalega.
- `static Config getInstance() { return INSTANCE; }` — yahi ek object har baar milta hai.
- `String getEnv() { return env; }` — `env` ki value deta hai.
- `Config a = Config.getInstance();` — `a` ko wahi ek object mila.
- `Config b = Config.getInstance();` — `b` ko bhi wahi object mila, naya nahi bana.
- `System.out.println(a == b);` — dono ek hi object hain, isliye `true` print hua.
- `System.out.println(a.getEnv());` — `env` me `"prod"` hai, isliye `prod` print hua.

:::check
Q: Double-checked locking me `volatile` kyun zaroori hai?
- [ ] Object tez banane ke liye
- [x] Aadha bana object dusre thread ko na dikhe, isliye
- [ ] `private` hatane ke liye
Why: `volatile` bina instruction reorder se ek thread aadha bana object dekh sakta hai.
:::

## Common mistakes

- Constructor `public` rakhna. Phir koi bhi `new` karke dusra object bana lega, singleton khatam.
- `getInstance()` me har baar `new` return karna. Naam singleton hai, par object har baar naya hai.
- Badal sakne wala data singleton me rakhna. Ek test ya ek request ka badlaav sabko dikhega.
- Lazy singleton me `volatile` bhool jana. Do thread ke saath aadha bana object mil sakta hai.

## Summary

- Singleton me class ka sirf ek object banta hai.
- Constructor `private` hota hai; object `getInstance()` se milta hai.
- Eager singleton simple aur thread-safe hai, kyunki class initialization JVM sambhalta hai.
- Lazy double-checked locking me `volatile` zaroori hai. `enum` sabse safe hai.
- Badal sakne wala global state test ko kharab karta hai. Aksar dependency injection better hai.

## Practice

1. Khud try karo: `Counter` singleton banao jisme `count` ho. `getInstance().inc()` do baar chalao, phir `getCount()` print karo.

:::answer
```java CounterDemo.java run
class Counter {
    private static final Counter INSTANCE = new Counter();
    private int count = 0;
    private Counter() { }
    static Counter getInstance() { return INSTANCE; }
    void inc() { count++; }
    int getCount() { return count; }
}

public class CounterDemo {
    public static void main(String[] args) {
        // khud try wala program
        Counter.getInstance().inc();
        Counter.getInstance().inc();
        System.out.println(Counter.getInstance().getCount());
    }
}
```

```output
2
```

Dono `inc()` ek hi object par chale, isliye count `2` print hua. Agar har baar naya object banta, to count `1` hi rehta.
:::

:::fix
Task: `Desk.get()` ka bug theek karo taaki har call wahi ek object de aur `prod` print ho.
Hint: `return new Desk();` ki jagah `return INSTANCE;` likho.
Why: Har call par `new Desk()` naya object banata hai, isliye `Desk.get() == Desk.get()` false hota hai.
Expected: prod
Code:
public class FixSingleton {
  static class Desk {
    private static final Desk INSTANCE = new Desk();
    private final String env = "prod";
    private Desk() { }
    static Desk get() { return new Desk(); }
    String getEnv() { return env; }
  }
  public static void main(String[] args) {
    System.out.println(Desk.get() == Desk.get() ? Desk.get().getEnv() : "different");
  }
}
:::

## Interview Q&A

:::qa
Singleton kaise banate hain?
---
Constructor `private` rakho, ek `private static final` instance banao, aur `getInstance()` se wahi do.
:::

:::qa
Eager aur lazy singleton me kya farak hai?
---
Eager me object class load hote hi banta hai. Lazy me pehli maang par banta hai, aur thread safety ke liye double-checked locking aur `volatile` chahiye.
:::

:::qa
Singleton ki sabse badi kamzori kya hai?
---
Global mutable state. Ek jagah ka badlaav sab jagah dikhta hai, test ek dusre ko kharab karte hain. Isliye aksar dependency injection better hai.
:::

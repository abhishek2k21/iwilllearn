---
title: Polymorphism
slug: polymorphism
section: java-core
description: Parent variable child object ko point kar sakta hai, aur overridden method runtime par child ka chalta hai. Fields variable type ko follow karte hain, object ko nahi.
tags: [polymorphism, overriding, overloading]
template: concept
interview:
  prompt: "A Shape variable holds a Circle, a field prints the parent value, and a static method ignores the child. In 90 seconds: explain which type decides what."
  junior: "Polymorphism means parent reference calls child method at runtime. Fields also come from child object because object is Circle. Static methods are overridden too, so child version should run."
  senior: "Method dispatch is runtime: Shape s = new Circle() calls Circle.area() because the object decides, after compile-time checks against Shape. Fields and static methods are bound by the declared variable type, so s.label and s.staticCall() use Shape versions; that mismatch is the classic trap. I avoid field hiding and calling statics through instances, and I downcast only after instanceof, since a blind cast to Circle throws ClassCastException for a Square."
---

## Why it matters

Dog bhonkta hai, cat meow karti hai. Dono ke liye alag-alag code likhne ke bajaye ek hi naam `sound()` rakho. Object jo bhi ho, usi ka sound chalega. Yahi polymorphism hai.

### Pehle ye 3 baatein

- `extends` se child class parent ki field aur method le leti hai.
- Method code ka naam wala hissa hai, jo object par dot se chalta hai, jaise `d.bark()`.
- Array ek naam me kai values rakhta hai aur loop unhe ek-ek karke padhta hai.

## Definition

Polymorphism ka matlab hai: ek hi method naam, lekin alag-alag object par alag kaam. Child class parent ke method ko apne tareeke se dobara likhti hai. Ise override kehte hain, matlab parent wale ko badal kar apna wala rakhna. Method chalate time Java dekhta hai ki object asal me kis class ka hai, aur usi class ka method chalata hai.

## How it works

Override karne ke liye child me bilkul wahi method likho: wahi naam, wahi parameter. Upar `@Override` likhna achhi aadat hai. Yeh Java ko batata hai ki hum parent ka method badal rahe hain. Agar naam me galti ho jaye to Java error de dega, chup nahi rahega.

Sabse khaas baat yeh hai: `Animal a1 = new Dog();` chal sakta hai, kyunki Dog ek Animal hai. Variable ka type `Animal` hai, lekin object asal me `Dog` hai. `a1.sound()` chalane par Dog wala `sound()` chalega, Animal wala nahi. Java variable ka type nahi, object ki asal class dekhta hai.

Isi wajah se alag-alag object ek array me rakhe ja sakte hain aur loop me sab par ek hi `sound()` chal sakta hai. Naya animal jodna ho to bas nayi class banao, purana code nahi badalna padega.

:::check
Q: `Parent p = new Child(); p.speak();` mein agar `Child` ne `speak()` override kiya hai, toh kiska `speak()` chalega?
- [ ] `Parent` ka `speak()`
- [x] `Child` ka `speak()`
- [ ] Compile error aayega
Why: Runtime polymorphism (dynamic dispatch) actual object (`Child`) ke type par method choose karta hai, reference (`Parent`) par nahi.
:::

| Cheez | Example | Matlab |
| --- | --- | --- |
| Variable ka type | `Animal a` | Naam parent type ka hai |
| Object ki asal class | `new Dog()` | Asal object Dog ka hai |
| Method call | `a.sound()` | Dog wala method chalega |

## Example

Ab poora program dekho. Teeno variable ka type `Animal` hai, lekin output teeno ka alag hai.

```java SoundDemo.java run
class Animal {
    void sound() {
        System.out.println("Some sound");
    }
}

class Dog extends Animal {
    @Override
    void sound() {
        System.out.println("Bark");
    }
}

class Cat extends Animal {
    @Override
    void sound() {
        System.out.println("Meow");
    }
}

public class SoundDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Animal a1 = new Dog();
        Animal a2 = new Cat();
        Animal a3 = new Animal();
        a1.sound();
        a2.sound();
        a3.sound();
    }
}
```

```output
Bark
Meow
Some sound
```

Har line ka matlab:

- `class Animal {` — parent class shuru hui.
- `void sound() {` — parent ka `sound()` method. Yeh `Some sound` print karta hai.
- `class Dog extends Animal {` — Dog class Animal se bani.
- `@Override` — batata hai ki neeche wala method parent ke method ko badal raha hai.
- `void sound() {` — Dog ka apna `sound()`. Naam aur parameter parent jaisi hi hai.
- `System.out.println("Bark");` — Dog wala sound `Bark` print karta hai.
- `class Cat extends Animal {` — Cat class bhi Animal se bani.
- `void sound() {` — Cat ka apna `sound()`, jo `Meow` print karta hai.
- `Animal a1 = new Dog();` — variable ka type `Animal`, lekin object asal me `Dog` hai.
- `Animal a2 = new Cat();` — variable `Animal`, object `Cat`.
- `Animal a3 = new Animal();` — variable bhi `Animal`, object bhi `Animal`.
- `a1.sound();` — object Dog hai, isliye `Bark` print hua.
- `a2.sound();` — object Cat hai, isliye `Meow` print hua.
- `a3.sound();` — object Animal hai, isliye `Some sound` print hua.

:::check
Q: Method overloading aur overriding mein kya farq hai?
- [ ] Overloading runtime par hota hai, overriding compile time par
- [x] Overloading compile time par parameter list dekh kar resolve hota hai, overriding runtime par object type dekh kar
- [ ] Dono mein return type alag hona zaroori hai
Why: Overloading same class mein different parameters par compile-time binding hai; overriding subclass mein runtime dispatch hai.
:::

## Common mistakes

- Override karte time method ka naam ya parameter badal dena. Phir woh naya method ban jata hai, parent wala hi chalega. `@Override` lagane se yeh galti pakdi jati hai.
- Sochna ki variable ke type se method chalega. Method hamesha object ki asal class se chalta hai.
- Parent ke `private` method ko override karne ki koshish karna. `private` method child ko milta hi nahi, isliye override bhi nahi hota.

## Summary

- Polymorphism matlab ek method naam, alag object par alag kaam.
- Child parent ke method ko override karke apna tareeka rakhta hai.
- Override par `@Override` likho, galti pakdi jayegi.
- `Animal a = new Dog();` chal sakta hai, kyunki Dog ek Animal hai.
- Method object ki asal class se chalta hai, variable ke type se nahi.

## Practice

1. Khud try karo: `Shape` class banao jisme `draw()` method `Drawing shape` print kare. `Circle extends Shape` banao aur `draw()` override karke `Drawing circle` print karo. `Shape s = new Circle();` bana kar `s.draw()` chalao.

:::answer
```java MyShape.java run
class Shape {
    void draw() {
        System.out.println("Drawing shape");
    }
}

class Circle extends Shape {
    @Override
    void draw() {
        System.out.println("Drawing circle");
    }
}

public class MyShape {
    public static void main(String[] args) {
        // khud try wala program
        Shape s = new Circle();
        s.draw();
    }
}
```

```output
Drawing circle
```

Object Circle hai, isliye Circle wala `draw()` chala aur `Drawing circle` print hua.
:::

:::fix
Task: `Dog` mein method override ka typo theek karo taaki `Animal a = new Dog();` par `Bark` print ho.
Hint: `Dog` mein `speaks()` ka naam badal kar parent ke exact `speak()` jaisa karo.
Why: Method ka naam alag hone par override nahi hota aur runtime par parent `Animal` ka `speak()` chal jata hai.
Expected: Bark
Code:
public class FixOverride {
  public static void main(String[] args) {
    Animal a = new Dog();
    System.out.println(a.speak());
  }
}

class Animal {
  String speak() {
    return "Silent";
  }
}

class Dog extends Animal {
  String speaks() {
    return "Bark";
  }
}
:::

## Interview Q&A

:::qa
Polymorphism kya hota hai?
---
Ek method naam, lekin alag object par alag kaam. Child parent ke method ko override karke apna tareeka rakhta hai.
:::

:::qa
Override par `@Override` kyu likhte hain?
---
Naam ya parameter me galti ho to Java wahi bata deta hai. Bina `@Override` ke galti chhup sakti hai.
:::

:::qa
`Animal a = new Dog();` me kaun sa method chalega?
---
Dog wala method chalega. Method object ki asal class se chalta hai, variable ke type se nahi.
:::

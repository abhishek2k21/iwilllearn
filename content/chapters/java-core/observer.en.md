---
title: "Observer"
slug: observer
section: java-core
description: "The Observer pattern lets an event source notify a dynamic list of subscribers through a shared interface without coupling to concrete channels."
tags: ["observer", "subscriber", "notify"]
code: java
template: concept
interview:
  prompt: "A price-drop desk must notify mail and SMS today, push tomorrow, without editing the desk each time. In 90 seconds: how do you structure it, and what happens if one channel throws?"
  junior: "We keep a list of subscribers and loop calling onDrop on each. Adding push means adding one class. If mail throws, we can add try-catch later; order probably does not matter much."
  senior: "Desk holds a List<Subscriber> and drop() iterates it in join() registration order, knowing only the interface, so a third push channel is a new class plus join(), zero edits to drop(). Trade-off is a tiny list-iteration cost versus hardcoding mail and SMS calls. I wrap each onDrop() in try-catch so MailBox throwing cannot skip SmsBox, and I never assume a created subscriber was actually joined."
---

## Why it matters

If news comes at one place and that news must go to many places, the news class will have to know the name of every place. Tomorrow a new place will join and that class will have to be opened again. In the observer pattern, the news class keeps only one list. Whoever wants to listen joins the list.

### First, these 3 things

- An `interface` gives only method names. The real work is written by the class.
- In a `List`, things join one after another. `add` joins.
- The for-each loop gives every thing in the list one by one.

## Definition

In the observer pattern there are two parts. One is the subject, where the news comes. The others are observers, who want to hear the news. Observer means the listener. The subject keeps a list of observers. When news comes, the subject calls every observer in the list.

## How it works

The subject knows only the `interface`, not the real class. That is why mail, SMS, or tomorrow push — all three can work, without changing `Desk`. To add a new channel, make a new class and join it with `join()`. `drop()` does not have to be touched at all. This is called loose coupling: the parts are not tied tightly to each other.

The order is also fixed: in the order `join()` happened, in that same order the news goes, because the list keeps that order. Note one thing: making an object and doing `join()` are two separate works. If `new MailBox()` was made but `join()` was not done, it will not get the news.

If one observer throws an error, without `try-catch` the loop will stop there and the remaining observers will not get the news. So keep every `onDrop()` in a separate `try-catch`. And remove from the list the observer who no longer wants to listen, otherwise it will stay lying in the list, take memory, and also get old news. This is called unsubscribe.

The difference at a glance:

| Work | Direct call, without observer | Observer pattern |
|---|---|---|
| Adding a new channel | The subject class has to be opened and a new call written | Make a new class and `join()` it; the subject does not change |
| What the subject knows | The name of every channel's real class | Only the `interface`, not the real class |
| One channel fails | The calls after it can stop | Keep every `onDrop()` in a separate `try-catch`; the rest will get the news |

:::check
Q: When the subject's state changes, what happens in the observer pattern?
- [ ] Every observer has to check by itself
- [x] The subject calls every observer in the list
- [ ] Only the first observer gets the news
Why: The subject runs a loop on its list and calls the method of every registered observer.
:::

## Example

Now look at the full program. `Desk` does not know the names of mail and SMS, yet the news went to both.

```java ObserverDemo.java run
import java.util.ArrayList;
import java.util.List;

interface Subscriber {
    void onDrop(String message);
}

class MailBox implements Subscriber {
    public void onDrop(String message) {
        System.out.println("mail: " + message);
    }
}

class SmsBox implements Subscriber {
    public void onDrop(String message) {
        System.out.println("sms: " + message);
    }
}

class Desk {
    private final List<Subscriber> subscribers = new ArrayList<>();
    void join(Subscriber s) { subscribers.add(s); }
    void drop(String message) {
        for (Subscriber s : subscribers) {
            try {
                s.onDrop(message);
            } catch (RuntimeException e) {
                System.out.println("failed: " + e.getMessage());
            }
        }
    }
}

public class ObserverDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        Desk desk = new Desk();
        desk.join(new MailBox());
        desk.join(new SmsBox());
        desk.drop("price dropped");
    }
}
```

```output
mail: price dropped
sms: price dropped
```

What each line means:

- `import java.util.ArrayList;` and `import java.util.List;` — the list classes were brought in.
- `interface Subscriber { void onDrop(String message); }` — the listener's rule: it will have an `onDrop` method.
- `class MailBox implements Subscriber` — the mail observer. Its `onDrop` prints the message with `mail: `.
- `class SmsBox implements Subscriber` — the SMS observer. Its `onDrop` prints with `sms: `.
- `private final List<Subscriber> subscribers = new ArrayList<>();` — `Desk` has an empty list of observers.
- `void join(Subscriber s) { subscribers.add(s); }` — the one joining joined the list.
- `void drop(String message)` — the news-sending method started.
- `for (Subscriber s : subscribers)` — every observer in the list came one by one, in joining order.
- `try { s.onDrop(message); } catch (RuntimeException e) { ... }` — even if one observer fails, the loop moves ahead. On error, `failed: ` is printed.
- `Desk desk = new Desk();` — the news desk was made.
- `desk.join(new MailBox());` — the mail one joined. Only making is not enough; `join()` is necessary.
- `desk.join(new SmsBox());` — the SMS one also joined.
- `desk.drop("price dropped");` — the news went. First mail, then SMS was printed.

:::check
Q: An observer wants to stop listening but was not removed from the list. What is the risk?
- [ ] No risk
- [x] It will stay in the list, take memory, and keep getting news
- [ ] The program will not compile
Why: An observer lying in the list is never cleaned; this is a memory leak and it also keeps getting news.
:::

## Common mistakes

- Calling mail and SMS directly by name inside `drop()`. When a new channel comes, `Desk` will have to be changed again.
- Making an observer but forgetting `join()`. The object is there, but not in the list, so news will not be got.
- The whole loop stopping from one observer's error. Keep every `onDrop()` in a separate `try-catch`.
- Not removing the one who stops listening from the list. There will be a memory leak.

## Summary

- The subject keeps a list of observers; on news it calls everyone.
- The subject knows only the `interface`, not the real class. A new channel joins without changing `Desk`.
- News goes in joining order.
- Keep every observer in a separate `try-catch`, so if one fails the rest do not stop.
- Remove from the list whoever stops listening.

## Practice

1. Try it yourself: make a `PushBox` observer that prints the message with `push: `. `join()` it in `Desk` and run `drop("sale started")`.

:::answer
```java PushDemo.java run
import java.util.ArrayList;
import java.util.List;

interface Subscriber {
    void onDrop(String message);
}

class PushBox implements Subscriber {
    public void onDrop(String message) {
        System.out.println("push: " + message);
    }
}

class Desk {
    private final List<Subscriber> subscribers = new ArrayList<>();
    void join(Subscriber s) { subscribers.add(s); }
    void drop(String message) {
        for (Subscriber s : subscribers) {
            s.onDrop(message);
        }
    }
}

public class PushDemo {
    public static void main(String[] args) {
        // khud try wala program
        Desk desk = new Desk();
        desk.join(new PushBox());
        desk.drop("sale started");
    }
}
```

```output
push: sale started
```

`PushBox` had joined the list, so `drop()` called its `onDrop` and `push: sale started` was printed. `Desk` code did not have to be changed.
:::

:::fix
Task: Add the missing line in `Desk.join(...)` so `drop()` calls both subscribers and `2` is printed.
Hint: Write `subscribers.add(s);` inside `join`.
Why: Without `add`, the list stays empty, so `drop()` calls no one and the count stays `0`.
Expected: 2
Code:
import java.util.ArrayList;
import java.util.List;

public class FixObserver {
  interface Subscriber { void onDrop(String m); }
  static class Desk {
    private final List<Subscriber> subscribers = new ArrayList<>();
    void join(Subscriber s) { }
    int drop(String m) {
      int count = 0;
      for (Subscriber s : subscribers) { s.onDrop(m); count++; }
      return count;
    }
  }
  public static void main(String[] args) {
    Desk desk = new Desk();
    desk.join(m -> { });
    desk.join(m -> { });
    System.out.println(desk.drop("hi"));
  }
}
:::

## Interview Q&A

:::qa
What is the observer pattern?
---
The subject keeps a list of observers. When news comes, it calls every observer in the list.
:::

:::qa
Why does `Desk` not have to change when a new channel is added?
---
`Desk` knows only the `Subscriber` interface. Make a new class, `join()` it, that is all. `drop()` stays as it is.
:::

:::qa
What will you do if one observer throws an error?
---
I will keep every `onDrop()` in a separate `try-catch`, so if one fails, the remaining observers keep getting the news.
:::

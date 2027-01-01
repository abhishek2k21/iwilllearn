---
title: "JUnit and Mockito"
slug: junit-mockito
section: java-core
description: "JUnit verifies return values and exceptions with @Test assertions; Mockito stubs dependencies and verifies calls without real side effects."
tags: ["junit", "mockito", "test"]
code: none
template: concept
interview:
  prompt: "A fee service depends on a payment gateway; tests must prove a declined payment throws, charge is called once, and no receipt is sent. In 90 seconds: how do JUnit and Mockito divide this work?"
  junior: "We mock everything including fee service itself and check methods are called. assertThrows we pass fee(0) directly. If mock is null we create it with new. Verify is same as assert, both check result."
  senior: "JUnit runs tests and asserts outcomes; Mockito replaces the gateway so no real charge happens. @ExtendWith(MockitoExtension.class) initializes @Mock fields instead of leaving them null, and strict stubs flag unused stubbings. I stub charge to throw, then assertThrows(() -> service.pay()), because calling pay() directly would throw before assertThrows sees it. assertEquals(expected, actual) order keeps failure messages readable. verify times(1) for charge and never() for the receipt check interactions, assertions check state, and I mock the dependency, never the class under test."
---

## Why it matters

After every change, checking by seeing prints by hand is hard. And some code cuts real money or sends email; in a test that real work should not run. JUnit runs tests and checks the result. Mockito stands a fake in place of the real dependency.

### First, these 3 things

- By giving a value to a method, its result is got.
- An `interface` is a rule of method names; the real work is written by the class.
- `equals` compares the letters of a string.

## Definition

JUnit is Java's test framework. Framework means a ready structure. A test is a small method that runs code and checks whether the result is right or not. Mockito is a library that makes a fake object, which is called a mock. A mock does not do real work; we tell it what answer to give.

## How it works

A test is written in three parts: Arrange, Act, Assert. This is called the AAA pattern. Arrange means preparation, Act means running the real work, Assert means checking the result. In JUnit, `@Test` is put on the test method. The `@` mark is an annotation: special information given to Java. In `assertEquals(expected, actual)`, first the expected value, then the real value. On reversing the order, the fail message will look reversed.

For checking an error there is `assertThrows`. A lambda is given to it: `assertThrows(IllegalStateException.class, () -> service.pay())`. A lambda is why, so JUnit itself runs the code and catches the error. If `service.pay()` is written directly, the error will not reach `assertThrows` at all.

In Mockito, a fake dependency is made with `@Mock`. Dependency means that other thing on which our code depends, like a payment gateway. Putting `@ExtendWith(MockitoExtension.class)` is necessary, otherwise the `@Mock` field will stay `null`. `when(gateway.charge(500)).thenReturn("charged:500")` is called stubbing: teaching the fake the answer. The stub that is not used at all, Mockito catches it with strict stubs, so the old test stays clean.

`verify(gateway, times(1)).charge(500)` checks that the method was called once. `verify(receipt, never()).send()` checks that it was never called. Assert checks the result; verify checks the call. And one rule: mock the dependency; never mock the class whose test it is. The program below shows the same thinking without a library: a fake gateway, a real service, and a check of the result.

The difference at a glance:

| Point | JUnit | Mockito |
|---|---|---|
| Work | Running tests and checking the result | Standing a fake object in place of the real dependency |
| Example | `@Test`, `assertEquals(expected, actual)`, `assertThrows(...)` | `@Mock`, `when(...).thenReturn(...)`, `verify(...)` |
| What is checked | Whether the result is right or an error came | How many times a method was called, like `times(1)` or `never()` |
| What to take care of | In `assertEquals`, keep the expected value first | Mock the dependency; never mock the class whose test it is |

:::check
Q: What is the main reason to use a Mockito mock?
- [ ] To run code fast
- [x] To test without the real dependency, without real side effects
- [ ] To remove the `main` method
Why: A mock does not do work like cutting real money or sending email; we decide the answer.
:::

## Example

Now look at the small program. It shows the JUnit-Mockito thinking without a library: a fake gateway and a check of the result.

```java MiniTestDemo.java run
interface Gateway {
    String charge(int amount);
}

class StubGateway implements Gateway {
    public String charge(int amount) {
        return "charged:" + amount;
    }
}

class FeeService {
    private final Gateway gateway;
    FeeService(Gateway gateway) { this.gateway = gateway; }
    String pay(int amount) { return gateway.charge(amount); }
}

public class MiniTestDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        FeeService service = new FeeService(new StubGateway());
        String result = service.pay(500);
        if ("charged:500".equals(result)) {
            System.out.println("PASS");
        } else {
            System.out.println("FAIL: " + result);
        }
    }
}
```

```output
PASS
```

What each line means:

- `interface Gateway { String charge(int amount); }` — the gateway's rule: there will be a `charge` method.
- `class StubGateway implements Gateway` — this is the fake gateway. It does not cut real money.
- `return "charged:" + amount;` — the fake answer is fixed: `charged:` with the amount.
- `class FeeService` — this is the real class whose test is happening.
- `FeeService(Gateway gateway) { this.gateway = gateway; }` — the gateway is given from outside, so a fake can also be given.
- `String pay(int amount) { return gateway.charge(amount); }` — the service calls the gateway.
- `FeeService service = new FeeService(new StubGateway());` — the real service was made with the fake gateway.
- `String result = service.pay(500);` — Act: the work was run; the result was got.
- `if ("charged:500".equals(result))` — Assert: the result was matched with the expectation. Letters were compared, so `equals` was used.
- `System.out.println("PASS");` — the result is right, so `PASS` was printed.

:::check
Q: What is the right order of arguments of `assertEquals` in JUnit 5?
- [ ] `assertEquals(actual, expected)`
- [x] `assertEquals(expected, actual)`
- [ ] Order makes no difference
Why: On writing expected first, then actual, the fail message is read correctly.
:::

## Common mistakes

- Mocking the same class whose test it is. Then the real code will not be tested at all.
- Forgetting `@ExtendWith(MockitoExtension.class)`. The `@Mock` field will stay `null`.
- Calling the method directly in `assertThrows` in place of a lambda. The error will come before itself.
- Writing the order of `assertEquals` reversed. The fail message will be understood reversed.
- Comparing a string with `==`. For letters, use `equals`.

## Summary

- JUnit runs tests and matches the result with checks like `assertEquals`.
- Write a test in AAA: Arrange, Act, Assert.
- Mockito makes a fake mock of the dependency; with stubbing we teach the answer.
- `verify` checks the call; assert checks the result.
- Mock the dependency, never the class under test.

## Practice

1. Try it yourself: make a small helper named `assertEquals(expected, actual)` that compares with `equals` and prints `PASS` or `FAIL`. Run it on `"Java"` and `"Ja" + "va"`.

:::answer
```java MiniAssert.java run
public class MiniAssert {
    static void assertEquals(String expected, String actual) {
        if (expected.equals(actual)) {
            System.out.println("PASS");
        } else {
            System.out.println("FAIL: expected " + expected + " but got " + actual);
        }
    }

    public static void main(String[] args) {
        // khud try wala program
        assertEquals("Java", "Ja" + "va");
    }
}
```

```output
PASS
```

The letters of both strings are the same, so `equals` came `true` and `PASS` was printed. If it were `==`, it could fail on a different object.
:::

:::fix
Task: Fix the string comparison bug of the mini test runner's `assertEquals` so `PASS` is printed.
Hint: Write `expected.equals(actual)` in place of `expected == actual`.
Why: `==` compares references. Even when letters are the same, on a different object `false` comes.
Expected: PASS
Code:
public class FixAssert {
  static void assertEquals(String expected, String actual) {
    if (expected == actual) {
      System.out.println("PASS");
    } else {
      System.out.println("FAIL");
    }
  }
  public static void main(String[] args) {
    assertEquals("charged:500", "charged:" + 500);
  }
}
:::

## Interview Q&A

:::qa
How is the work of JUnit and Mockito divided?
---
JUnit runs tests and checks the result. Mockito gives a fake mock of the dependency, so real money or email does not go.
:::

:::qa
Why is a lambda given in `assertThrows`?
---
So JUnit itself runs the code and catches the error. On calling directly, the error will not reach `assertThrows` at all.
:::

:::qa
What is the difference between assert and verify?
---
Assert checks the result, like what value came. Verify checks the call, like how many times the method was called.
:::

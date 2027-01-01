---
title: "JUnit aur Mockito"
slug: junit-mockito
section: java-core
description: "JUnit @Test assertions se return values aur exceptions verify karta hai; Mockito bina asli side effects ke dependencies stub aur calls verify karta hai."
tags: ["junit", "mockito", "test"]
code: none
template: concept
interview:
  prompt: "A fee service depends on a payment gateway; tests must prove a declined payment throws, charge is called once, and no receipt is sent. In 90 seconds: how do JUnit and Mockito divide this work?"
  junior: "We mock everything including fee service itself and check methods are called. assertThrows we pass fee(0) directly. If mock is null we create it with new. Verify is same as assert, both check result."
  senior: "JUnit runs tests and asserts outcomes; Mockito replaces the gateway so no real charge happens. @ExtendWith(MockitoExtension.class) initializes @Mock fields instead of leaving them null, and strict stubs flag unused stubbings. I stub charge to throw, then assertThrows(() -> service.pay()), because calling pay() directly would throw before assertThrows sees it. assertEquals(expected, actual) order keeps failure messages readable. verify times(1) for charge and never() for the receipt check interactions, assertions check state, and I mock the dependency, never the class under test."
---

## Why it matters

Har badlaav ke baad haath se print dekh kar check karna mushkil hai. Aur kuch code asli paisa kaatta hai ya email bhejta hai; test me woh asli kaam nahi chalana chahiye. JUnit test chalata aur result check karta hai. Mockito asli dependency ki jagah nakli khada kar deta hai.

### Pehle ye 3 baatein

- Method ko value de kar uska result milta hai.
- `interface` method ke naam ka rule hai; asli kaam class likhti hai.
- `equals` string ke letters compare karta hai.

## Definition

JUnit Java ka test framework hai. Framework matlab taiyaar dhancha. Test ek chhota method hai jo code chalata hai aur check karta hai ki result sahi hai ya nahi. Mockito ek library hai jo nakli object banati hai, jise mock kehte hain. Mock asli kaam nahi karta; hum use batate hain ki kya jawab dena hai.

## How it works

Test teen hisse me likhte hain: Arrange, Act, Assert. Ise AAA pattern kehte hain. Arrange matlab taiyaari, Act matlab asli kaam chalana, Assert matlab result check karna. JUnit me test method par `@Test` lagta hai. `@` wala nishan annotation hai: Java ko di gayi khaas jaankari. `assertEquals(expected, actual)` me pehle ummeed wali value, phir asli value. Order ulta karne se fail message ulta dikhega.

Error check karne ke liye `assertThrows` hai. Use lambda dete hain: `assertThrows(IllegalStateException.class, () -> service.pay())`. Lambda isliye, taaki JUnit khud code chalaye aur error pakde. Agar `service.pay()` seedha likh diya, to error `assertThrows` tak pahunchega hi nahi.

Mockito me `@Mock` se nakli dependency banti hai. Dependency matlab woh dusri cheez jispar hamara code nirbhar hai, jaise payment gateway. `@ExtendWith(MockitoExtension.class)` lagana zaroori hai, warna `@Mock` field `null` reh jayega. `when(gateway.charge(500)).thenReturn("charged:500")` ko stubbing kehte hain: nakli ko jawab sikhana. Jo stub use hi na ho, Mockito strict stubs se use pakad leta hai, taaki purana test saaf rahe.

`verify(gateway, times(1)).charge(500)` check karta hai ki method ek baar bulaaya gaya. `verify(receipt, never()).send()` check karta hai ki woh kabhi nahi bulaaya gaya. Assert result check karta hai, verify bulaava check karta hai. Aur ek rule: dependency ko mock karo, jis class ka test hai use kabhi mock mat karo. Neeche wala program bina library ke wahi soch dikhata hai: nakli gateway, asli service, aur result ka check.

Farak ek nazar me:

| Baat | JUnit | Mockito |
|---|---|---|
| Kaam | Test chalana aur result check karna | Asli dependency ki jagah nakli object khada karna |
| Example | `@Test`, `assertEquals(expected, actual)`, `assertThrows(...)` | `@Mock`, `when(...).thenReturn(...)`, `verify(...)` |
| Kya check hota hai | Result sahi hai ya error aaya | Method kitni baar bulaaya gaya, jaise `times(1)` ya `never()` |
| Dhyan kya rakhein | `assertEquals` me pehle ummeed wali value rakho | Dependency mock karo, jis class ka test hai use kabhi mock mat karo |

:::check
Q: Mockito ka mock use karne ka main kaaran kya hai?
- [ ] Code tez chalana
- [x] Asli dependency ke bina, bina asli side effect ke test karna
- [ ] `main` method hatana
Why: Mock asli paisa kaatne ya email bhejne jaisa kaam nahi karta; jawab hum tay karte hain.
:::

## Example

Ab chhota program dekho. Yeh JUnit-Mockito wali soch bina library ke dikhata hai: nakli gateway aur result ka check.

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

Har line ka matlab:

- `interface Gateway { String charge(int amount); }` — gateway ka rule: `charge` method hoga.
- `class StubGateway implements Gateway` — yeh nakli gateway hai. Asli paisa nahi kaatta.
- `return "charged:" + amount;` — nakli jawab tay hai: `charged:` ke saath amount.
- `class FeeService` — yahi asli class hai jiska test ho raha hai.
- `FeeService(Gateway gateway) { this.gateway = gateway; }` — gateway bahar se diya jata hai, isliye nakli bhi de sakte hain.
- `String pay(int amount) { return gateway.charge(amount); }` — service gateway ko bulaati hai.
- `FeeService service = new FeeService(new StubGateway());` — asli service, nakli gateway ke saath bani.
- `String result = service.pay(500);` — Act: kaam chalaya, result mila.
- `if ("charged:500".equals(result))` — Assert: result ummeed se milaya. Letters compare hue, isliye `equals` use hua.
- `System.out.println("PASS");` — result sahi hai, isliye `PASS` print hua.

:::check
Q: JUnit 5 me `assertEquals` ke argument ka sahi order kya hai?
- [ ] `assertEquals(actual, expected)`
- [x] `assertEquals(expected, actual)`
- [ ] Order se farak nahi padta
Why: Pehle expected, phir actual likhne se fail message sahi padha jata hai.
:::

## Common mistakes

- Jis class ka test hai, usi ko mock karna. Phir asli code test hi nahi hoga.
- `@ExtendWith(MockitoExtension.class)` bhool jana. `@Mock` field `null` reh jayega.
- `assertThrows` me lambda ki jagah seedha method bula lena. Error pehle hi aa jayega.
- `assertEquals` ka order ulta likhna. Fail message ulta samajh aayega.
- String ko `==` se compare karna. Letters ke liye `equals` use karo.

## Summary

- JUnit test chalata hai aur `assertEquals` jaise check se result milata hai.
- Test AAA me likho: Arrange, Act, Assert.
- Mockito dependency ka nakli mock banata hai; stubbing se jawab sikhate hain.
- `verify` bulaava check karta hai, assert result check karta hai.
- Dependency mock karo, test wali class kabhi nahi.

## Practice

1. Khud try karo: `assertEquals(expected, actual)` naam ka chhota helper banao jo `equals` se compare karke `PASS` ya `FAIL` print kare. Use `"Java"` aur `"Ja" + "va"` par chalao.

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

Dono string ke letters ek jaise hain, isliye `equals` `true` aaya aur `PASS` print hua. `==` hota to alag object par fail ho sakta tha.
:::

:::fix
Task: Mini test runner ke `assertEquals` ka string comparison bug theek karo taaki `PASS` print ho.
Hint: `expected == actual` ki jagah `expected.equals(actual)` likho.
Why: `==` reference compare karta hai. Letters ek jaise hone par bhi alag object par `false` aata hai.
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
JUnit aur Mockito ka kaam kaise banta hai?
---
JUnit test chalata hai aur result check karta hai. Mockito dependency ka nakli mock deta hai, taaki asli paisa ya email na jaye.
:::

:::qa
`assertThrows` me lambda kyun dete hain?
---
Taaki JUnit khud code chalaye aur error pakde. Seedha bulaane par error `assertThrows` tak pahunchega hi nahi.
:::

:::qa
Assert aur verify me kya farak hai?
---
Assert result check karta hai, jaise value kya aayi. Verify bulaava check karta hai, jaise method kitni baar bulaaya gaya.
:::

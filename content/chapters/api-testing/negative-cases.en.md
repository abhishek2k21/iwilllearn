---
title: "Negative API Cases"
slug: negative-cases
section: api-testing
description: "A negative case sends a bad body on purpose and expects 400. A 201 on a negative fee fails the assertion."
tags: ["negative", "validation"]
code: none
template: concept
interview:
  prompt: "A payment API accepts a negative fee and returns 201. In 90 seconds: which negative cases do you write for a create-card endpoint, and what exactly do you assert?"
  junior: "I will send wrong data like negative fee and empty name and check it gives error. If it gives 201, I will raise a bug to the developer."
  senior: "Missing, empty, negative, and wrong-type are separate rows, each expecting 400 and an error body naming the field, because one generic bad request hides which validation fired. I also verify no record was created, since a 400 after a partial write is still a bug. Boundary rows like fee 0 and 1 sit beside the negatives; the guard is that a 201 on any reject row fails the suite, never gets asserted as acceptable."
---

## Why it matters

A negative case is like deliberately trying a wrong key in a lock to prove the lock refuses it. If the wrong key also opens the door, the lock is broken, not convenient.

The happy path shows 201 for a fee of 40. If a bad fee also comes back as 201, you can call it a pass, because the number is green. A negative case expects the opposite. A missing fee is 400, an empty fee is 400, and a negative fee is 400 too. Where you'll see this in a real job, a 201 on bad input creates the wrong fee, so the expected status is 4xx, not success. An interviewer asks why 201 is a fail on the negative row.

## Definition

A negative case is a request sent bad on purpose. The English term is negative case. The expected status is 4xx, not 201. The server should reject it. A missing field, an empty field, and a negative number are separate rows. All three can return status 400, and the reasons differ.

A small example is three POST calls. If the body has no fee key, the check is `statusCode(400)`. If the fee is `""`, it is 400 again. If the fee is `-1`, it is 400 again. If the server returns 201 for a negative fee, the third test fails. That fail is right, because the test caught a wrong accept.

## How it works

### Bad on purpose, and the expected result is a reject

A happy case sends good input and asks for 201, because `POST /cards` creates a new card. Reading that card back with GET is 200, and a login action that creates no card is also 200 in this course; do not copy those numbers onto a create. A negative case sends bad input and asks for 400. A 201 on bad input is not a success. It is a bug. The server accepted a fee it should have rejected. That is why the third chain writes `statusCode(400)`. If the actual status is 201, the message says expected was 400 and actual was 201. Do not call that fail a mistake in the test. The test caught the product.

In this lesson's API, 400 is the validation code; some APIs use 422 for the same job, so take the expected code from that API's contract. The client sent a bad body, and the server understood it and refused. 404 is a missing id. 401 is the header. 500 is a server crash. Do not turn a negative case into a 500. A crash is not expected. A clean 400 is expected. `contentType("application/json")` is set because the body is JSON. Without a content type the server can return 415, and you will think the fee rule failed. 415 is a different ticket. Do not file it on the 400 row.

### Missing, empty, and negative are separate rows

Missing means the JSON has no `fee` key. The body is `{"name":"Meera"}`. Empty means the key is present and the value is `""`. The body is `{"name":"Meera","fee":""}`. Negative means the key is present and the number is below zero. The body is `{"name":"Meera","fee":-1}`. All three chains call `post("/cards")` and ask for `statusCode(400)`. The number can be the same. The body differs, so the row differs.

If you assert only 400 and leave the body difference out of the report, the developer looks in the wrong place. On missing, the form field must be added. On empty, the empty string must be rejected after the key is present. On negative, the range must stop a number below zero from becoming a fee. There are three fixes. One status turns them into one bug when you drop the row name.

Each test writes its own body string. Do not edit one shared string in the middle. If the first test removes fee from the string and the second test reads that same string, the empty row becomes missing. You will think the server rejected an empty value, when the key was absent. Its own body stops that lie.

In this lesson's API the rule is: `fee` is required and must be a positive integer. That gives the full row set. The code below shows three rows; the others follow the same shape.

| Row | `POST /cards` body | Expected | Error the body names |
| --- | --- | --- | --- |
| Missing | `{"name": "Meera"}` | 400 | `fee is required` |
| Empty | `{"name": "Meera", "fee": ""}` | 400 | `fee must be a number` |
| Wrong type | `{"name": "Meera", "fee": "40"}` | 400 | `fee must be a number` |
| Zero | `{"name": "Meera", "fee": 0}` | 400 | `fee must be positive` |
| Negative | `{"name": "Meera", "fee": -1}` | 400 | `fee must be positive` |
| Smallest valid | `{"name": "Meera", "fee": 1}` | 201 | none, card created |

Assert the error body, not only the status, because one generic 400 hides which validation fired. Where the API allows it, also verify no card was created, for example by searching for a unique name from that row: a 400 after a partial write is still a bug.

### 201 does not turn a negative fee into a pass

The fee `-1` is below zero. A fee should not be negative. If the server returns 400, the negative case passes. If the server returns 201, `statusCode(400)` fails. The sample result is that failed assertion. The expected status code was 400. The actual status was 201. A green number does not pass this test, because green was not expected. The question is reversed. The happy path asks for 201. This path asks for 400. One assert cannot serve both.

If you run the negative row through the happy method, a 400 makes that method fail, because it asked for 201. Here 400 is expected. 201 is unexpected. If you mix both in one folder, the reader reads the expected value backwards. The test name should be the row name, such as missing, empty, or negative. The name `post card` turns all three into one happy call.

| | Missing fee | Empty fee | Negative fee |
| --- | --- | --- | --- |
| What it is | The key `fee` is absent | The key is present and the value is an empty string | The number is below zero |
| Syntax | `{"name":"Meera"}` and 400 | `fee` `""` and 400 | `fee` `-1` and 400 |
| When to use | When the client omits the field | When the client sends an empty string | When the client sends a minus number |
| Speed or memory | One POST, a short body | One POST, an empty value | One POST, a bad range |
| Common pitfall | Calling empty a missing key | Treating 415 as 400 | Calling 201 a pass on this row |

Keep the three rows apart, because status 400 can be the same and the fix differs. If a negative fee comes back as 201, pick the fail, because 400 was expected.

## Example

A good create and one reject look like this on the wire. Note the `Location` header on the 201: it names the new card.

```http
POST /cards HTTP/1.1
Host: example.com
Content-Type: application/json

{"name": "Meera", "fee": 40}

HTTP/1.1 201 Created
Content-Type: application/json
Location: /cards/17

{"id": 17, "name": "Meera", "fee": 40, "state": "draft"}
```

```http
POST /cards HTTP/1.1
Host: example.com
Content-Type: application/json

{"name": "Meera", "fee": -1}

HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": "fee must be positive", "field": "fee"}
```

Three POST calls ask for 400 with their own body, and each also checks the error body. The first body has no fee at all.

```java
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import org.junit.jupiter.api.Test;

class MissingFeeTest {
    @Test
    void missingFeeIs400() {
        given().baseUri("https://example.com")
            .contentType("application/json")
            .body("{\"name\":\"Meera\"}")
            .when().post("/cards")
            .then().statusCode(400)
                .body("error", equalTo("fee is required"))
                .body("field", equalTo("fee"));
    }
}
```

The second body keeps fee as an empty string.

```java
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import org.junit.jupiter.api.Test;

class EmptyFeeTest {
    @Test
    void emptyFeeIs400() {
        given().baseUri("https://example.com")
            .contentType("application/json")
            .body("{\"name\":\"Meera\",\"fee\":\"\"}")
            .when().post("/cards")
            .then().statusCode(400)
                .body("error", equalTo("fee must be a number"))
                .body("field", equalTo("fee"));
    }
}
```

The third body sends fee `-1` and asks for 400. If the server returns 201, this test fails.

```java
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import org.junit.jupiter.api.Test;

class NegativeFeeTest {
    @Test
    void negativeFeeIs400() {
        given().baseUri("https://example.com")
            .contentType("application/json")
            .body("{\"name\":\"Meera\",\"fee\":-1}")
            .when().post("/cards")
            .then().statusCode(400)
                .body("error", equalTo("fee must be positive"))
                .body("field", equalTo("fee"));
    }
}
```

The result below is a sample, and this page does not call a server. On a negative fee the actual status came back as 201.

```output
1 expectation failed.
Expected status code <400> but was <201>.
```

`statusCode(400)` did not accept 201. This fail is not a gap in the test. The server accepted a minus fee, so the assertion broke. The missing row and the empty row pass their own 400 when the server rejects them. Do not join them to this fail. Their bodies differ.

Try it yourself. The fee is `-1` and the server returns 201. Does the test pass or fail, and what was the expected number?

:::answer
The test fails. The expected status was 400. The actual status was 201. The message writes both numbers. 201 is not a pass on this row, because a negative case asks for a reject.
:::

## Common mistakes

- Expecting 201 from a negative case, because the happy tests ask for 201.
- Joining a missing fee and an empty fee into one body.
- Dropping `contentType`, then reading a 415 as the fee's 400.
- Calling a 201 on a negative fee a pass.
- Calling 400 a 500. Validation is not a server crash.
- Asserting only the 400 and never the error body or whether a card was created anyway.

## Summary

- **Negative.** A POST that is bad on purpose expects 400, not 201.
- **Missing.** When the fee key is absent, the test writes `statusCode(400)`.
- **Empty.** When the fee is an empty string, a separate test asks for 400 again.
- **Minus.** Fee `-1` also asks for 400. An actual 201 fails the assertion.
- **Own body.** Each test keeps its own JSON string, so the row name stays true.

The next chapter is Test Data. Each row brings its own card there, not the previous test's id.

## Practice

1. How do the missing-fee body and the empty-fee body differ, and which status is expected?

:::answer
The missing body is `{"name":"Meera"}`, and it has no fee key. The empty body is `{"name":"Meera","fee":""}`, and the key is present with an empty value. Both tests write `statusCode(400)`. The fix differs, so the row differs.
:::

2. What does the test do when the server returns 201 for fee `-1`?

:::answer
`statusCode(400)` fails. The message writes expected 400 and actual 201. That fail is right, because the server accepted a bad fee. A green status does not turn this row into a pass.
:::

## Interview Q&A

:::qa
What does a negative case expect?
---
A negative case sends a request that is bad on purpose and expects 400, not 201. A 201 on bad input is a bug, because the server created a card from a fee it should have rejected. The happy create asks for 201, because a new resource exists; a GET read or a login action is 200. The negative path asks for a reject. Assert the error body naming the field, and where the API allows it, verify no card was created. The content type should be JSON, or 415 becomes a separate ticket.
:::

:::qa
Why are a missing fee and an empty fee different when both are 400?
---
Missing means the key fee is not in the body at all. Empty means the key is present and the value is an empty string. The number can be the same, and the fix differs. An omitted field is added on the form. An empty string is rejected after the key exists. If you write only 400, the developer looks in the wrong place. Each test writes its own body.
:::

:::qa
Why is 201 a fail on a negative fee?
---
The fee is below zero, so the chain writes `statusCode(400)`. If the actual status is 201, the assertion fails. The message shows expected 400 and actual 201. A green status does not pass this row. The fail is not a mistake in the test. The server accepted a minus fee, and the test caught it.
:::

:::qa
Why not call 400 a 500?
---
In this API, 400 means the server read the body and refused it on validation; another API can do the same job with 422. 500 means the server itself broke. A negative fee is a client mistake, not a crash. If you write 500, the developer reads a crash log instead of the form. A clean 400 is expected. Forgetting the content type returns 415, and that is not a 500 either.
:::

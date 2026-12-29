---
title: "Test Data"
slug: test-data
section: api-testing
description: "Test data is the row JUnit `@CsvSource` gives each call. Each row creates its own card with a 201, reads it back, and deletes it, so no test reads another test's id."
tags: ["test-data", "csvsource"]
code: none
template: concept
interview:
  prompt: "API tests pass alone but fail when run together because they share one card id. In 90 seconds: how do you give each test its own data and clean up safely?"
  junior: "I will use one test card for all tests and run them in sequence. If data changes, I will update the id in the test code."
  senior: "Each test creates its own row through the API or a fixture and passes the id as an argument, so no test reads another test's leftovers and order stops mattering. Unique names or amounts per run avoid collisions when CI runs in parallel. Cleanup deletes what the test created, but assertions never depend on cleanup succeeding; the trade-off is more setup calls, bought back by tests that can run in any order, twice in a row."
---

## Why it matters

Test data is like each cook bringing their own ingredients instead of sharing one half-used bowl. If one cook never arrives, the next cook's dish does not collapse with them.

On one shared id the first test creates a card and the second test reads that same id. If the first test is skipped, the second test is left with id 0 or an old number. The GET then asks for the wrong card, and Meera arrives where Asha was required. Each row here brings its own name and fee, creates its own card, and cleans up after itself. Where you'll see this in a real job, a shared id makes the suite flaky when tests run in a new order or in parallel. An interviewer asks why a change in order should not change the result.

## Definition

Test data is the row the check compares. The English term is test data. Each case brings its own row. A shared id makes the next case depend on the first case.

On this page `@CsvSource` supplies two rows: name Meera with fee 40, and name Asha with fee 50. No card is assumed to exist already. Each row creates its card with `POST /cards`, which returns 201 because a new resource exists, reads it back with GET for 200, and deletes it in a `finally` block. The id comes from that row's own create response. A small example: two rows, two cards created and removed, and no static id.

## How it works

### The row arrives as method arguments

`@ParameterizedTest` runs the method once per row. `@CsvSource` keeps those rows as text. `"Meera, 40"` is the first row. `"Asha, 50"` is the second row. JUnit splits the columns into `String name` and `int fee`. Inside the method the row first creates its card and takes `id` from the 201 response. Then `get("/cards/" + id)` reads that same card back, `body("name", equalTo(uniqueName))` asks for that row's name, and `body("fee", equalTo(fee))` asks for that row's fee. The name gets a unique suffix per run, so two parallel runs creating a Meera card do not collide.

The arguments exist because the expected value is inside the same call. Change the order of the rows and each call still creates and checks its own card. The first row does not touch the second. That independence stops the flake. A shared field does the opposite. The first test writes the id into a static field. The second test reads that static field. If the first test never ran, the static is 0; if the same JVM is reused it can also hold an old value, which a fresh JVM in a new run would not. The GET goes to the wrong path.

### Why the second test must not read the first test's id

The first test can POST and receive a new id, such as 17. That 17 exists only in that response. If you keep it in `savedId`, the second test calls `get("/cards/" + savedId)`. If the second test runs alone, `savedId` is empty. If the suite order changes, the second test can run first, and the id does not exist yet. A pass can be a lie too. You are checking card 1 while the row says card 2, and if the name happens to match, the green belongs to the wrong card.

A fail also blames the wrong test. The report says the second test broke, when the data belonged to the first test. Its own row stops that blame. The second csv line writes Asha and 50 itself, and its id comes from its own POST. It does not need the first line's response. That is why the second test does not read the first test's id. Both rows tell the truth without each other.

The fee is part of the row too. Meera comes with 40. Asha comes with 50. If both rows read one `fee` field, the second row picks up the first row's number. That is shared data as well. Keep the number in the argument, not in a field of the class. Half a row shared and half a row owned is still a dependency. Every row on this page brings both columns, and creates the card those columns describe.

### Do not run the static-id shape

The wrong shape keeps two `@Test` methods. The first POSTs and fills `savedId` with `extract().path("id")`. The second GETs that id and asks for the name Asha, while the first card was named Meera. Two mistakes sit together. The id is shared, and the expected value belongs to the other card. The csv shape removes both. Name and fee are on one line, and the id is extracted inside the same call that created the card. No extract feeds another test.

`extract` is fine when the same test needs the id, such as the POST, GET, and DELETE in one method here. Cleanup sits in `finally`, so the card is deleted even when the read assertion fails; in this API a good delete returns 204. The cleanup result is not asserted in the `finally`, so a cleanup problem never hides the real failure; log it where your suite reports teardown problems. Do not hand that id to another test. A static shared by two methods depends on order. A parameterized method does not. Say that difference in the interview. The runner can run methods separately. Your data has to be complete without that order.

| | Own row | Shared id |
| --- | --- | --- |
| What it is | Each call brings its own name and fee, and creates its own card | The second test reads the first test's id |
| Syntax | A separate `@CsvSource` line | `static int savedId` |
| When to use | When the two cards differ | Not when a second test exists |
| Speed or memory | One method, two short calls | One static, and the next test depends on it |
| Common pitfall | Turning both fees into one number | Reading an old id when the test runs alone |

Pick the own row, because the Asha row still creates and reads its own card when the Meera row is skipped. A shared id breaks when the first test does not run.

## Example

`@CsvSource` supplies two rows. Each row creates its card (201), reads it back (200), and deletes it in `finally`.

```java
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CardRowsTest {
    @ParameterizedTest
    @CsvSource({
        "Meera, 40",
        "Asha, 50"
    })
    void eachRowCreatesAndReadsItsOwnCard(String name, int fee) {
        String uniqueName = name + "-" + System.nanoTime();
        int id = given().baseUri("https://example.com")
            .contentType("application/json")
            .body("{\"name\":\"" + uniqueName + "\",\"fee\":" + fee + "}")
            .when().post("/cards")
            .then().statusCode(201)
            .extract().path("id");
        try {
            given().baseUri("https://example.com")
                .when().get("/cards/" + id)
                .then().statusCode(200)
                    .body("name", equalTo(uniqueName))
                    .body("fee", equalTo(fee));
        } finally {
            given().baseUri("https://example.com")
                .when().delete("/cards/" + id);
        }
    }
}
```

The result below is a sample, and this page does not call a server.

```output
row Meera, 40: POST /cards -> 201, GET /cards/17 -> 200, DELETE /cards/17 -> 204
row Asha, 50:  POST /cards -> 201, GET /cards/18 -> 200, DELETE /cards/18 -> 204
```

The ids 17 and 18 in the sample are only examples; the code reads each id from its own 201 response, never from a fixed number. The first row creates a Meera card with fee 40, reads it back, and deletes it. The second row does the same for Asha with fee 50. Reverse the order and each row still creates, reads, and removes its own card.

The wrong shape gives the second test the first test's id. Do not run it.

```java
static int savedId;

@Test
void createsFirstCard() {
    savedId = given().baseUri("https://example.com")
        .contentType("application/json")
        .body("{\"name\":\"Meera\",\"fee\":40}")
        .when().post("/cards")
        .then().statusCode(201)
        .extract().path("id");
}

@Test
void readsWhatTheFirstTestSaved() {
    given().baseUri("https://example.com")
        .when().get("/cards/" + savedId)
        .then().body("name", equalTo("Asha"));
}
```

`readsWhatTheFirstTestSaved` runs only after `createsFirstCard` has filled `savedId`. Alone, the path goes to the wrong id. Expected is Asha, while the first POST created Meera. The second test must not read the first test's id.

Try it yourself. The second row is Asha with fee 50. Where does its id come from, and why does it not take the first row's id?

:::answer
Its id comes from its own `POST /cards` 201 response, extracted inside the same call. The method builds `get("/cards/" + id)` from that local value, not from a static field. If the first row is skipped, the second row still creates its own card. A shared `savedId` cannot do that.
:::

## Common mistakes

- Letting the second test read the first test's id from `savedId`.
- Keeping one fee for both Meera and Asha.
- Blaming the second test for a shared-id fail, when the data belonged to the first test.
- Passing `extract().path("id")` across to the second test.
- Treating a change in row order as a change in the result, when each row is complete.
- Skipping cleanup, or asserting inside the cleanup `finally` so a delete problem hides the real failure.

## Summary

- **Row.** Test data is the name and fee that `@CsvSource` gives each call; the id comes from that row's own create.
- **Two cards.** Meera with fee 40 and Asha with fee 50. Each row creates its card with 201, reads it with 200, and deletes it.
- **Do not take the id.** The second test does not read the first test's id, because that id is missing when the test runs alone.
- **Full line.** The fee is an argument too, not a field of the class, and the name is made unique per run.
- **Order.** Changing row order does not change the result, because each row creates the card it checks.

The next chapter is API Contracts. Required keys and the allowed list of states come there.

## Practice

1. What does the second `@CsvSource` row create, read, and delete, and which name and fee does it check?

:::answer
It creates an Asha card with fee 50 and a unique name suffix, takes the id from the 201 response, reads `/cards/` plus that id for 200, checks the unique name and fee 50, and deletes the card in `finally`. The first row's id does not enter this call.
:::

2. `savedId` comes from the first test and the second test reads it. What does the second test get wrong when it runs alone?

:::answer
It has no id of its own. The static can be 0, or it can hold an old value when the same JVM is reused. The GET asks for the wrong card. Expected Asha can still meet Meera from the first card, or the path can break. A row creates its own card, so this dependency is not wanted.
:::

## Interview Q&A

:::qa
How does test data arrive with REST Assured?
---
`@CsvSource` keeps each row as text, and `@ParameterizedTest` runs the method once on that row. On this page the rows are Meera with fee 40 and Asha with fee 50. Each row creates its card with `POST /cards` for 201, takes the id from that response, reads it back with GET for 200, and deletes it in `finally`. The body matchers ask for that row's unique name and fee. There is no static id in between.
:::

:::qa
Why must the second test not read the first test's id?
---
The first test's id exists only when the first test runs. If you keep it in `savedId`, the second test depends on that field. When the second test runs alone, the id is missing or old. The GET checks the wrong card. A pass can be a lie, because you are reading the first card while the row says Asha. Each row creates its own card instead.
:::

:::qa
Why is the fee its own column?
---
Meera's fee is 40 and Asha's fee is 50. One shared number gives the second row the first row's fee. That is a dependency too, the same kind as the id. `equalTo(fee)` reads the argument, not a field of the class. Half a row owned and half shared is still a flake. Each line keeps both columns.
:::

:::qa
When is `extract().path("id")` fine?
---
It is fine inside the same test when the POST, GET, and DELETE share one method, as in the row example here. Do not hand that id to another test. A static shared by two `@Test` methods depends on order, and the runner can change that order. A parameterized row stays complete without the order. The shared-id second test asks for the name Asha on a card that may belong to Meera.
:::

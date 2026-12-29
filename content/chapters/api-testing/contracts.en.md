---
title: "API Contracts"
slug: contracts
section: api-testing
description: "A contract is the required keys and the allowed states the client relies on. The state mystery is not in that list, so the check fails."
tags: ["contract", "enum"]
code: none
template: concept
interview:
  prompt: "The frontend breaks after a backend deploy even though every API test is green. In 90 seconds: what contract would you pin down, and how do you catch a renamed field or a new enum value before release?"
  junior: "I will check the response has all the fields and the values are correct. If backend changes something, our tests will fail and we will inform the team."
  senior: "I pin the consumer contract: required keys, types, and the closed set of allowed states like draft and paid, asserted with exact matchers, not containsString, so a mystery state fails. Field order is not part of the contract, so I never assert it. Running the contract suite against the provider in CI catches a rename at merge time; the trade-off is updating the contract deliberately when the API legitimately evolves."
---

## Why it matters

A contract is like the menu a kitchen promises to honour: the dish names and choices are fixed before you order. If a promised item silently vanishes, the order breaks even though the kitchen is open.

The client reads the name and takes the next step from state paid or draft. If the name is missing, the client gets no value at all and stops. If the state is mystery, the client treats it as paid and does the wrong work. A contract writes the list first, not after a sample body. Where you'll see this in a real job, the user breaks after the response changes, so an unknown state should fail in the test. An interviewer asks why `containsString` does not make paid true.

## Definition

A contract is the list of required keys and allowed values the client can rely on. The English term is contract. The client that reads the response is the consumer; the API that sends it is the provider. If a required key is missing, the consumer breaks. A state outside the allowed values breaks the consumer too.

On this page the name is required. The enum for state is `paid` and `draft`. Mystery is not in that enum, so the check fails. A small example keeps the required name and state in a schema file, and REST Assured matches the whole body with `matchesJsonSchemaInClasspath`. `containsString("paid")` is not this check, because the text `not paid` hides those letters.

## How it works

### The list is written before the sample

A contract is not one sample response. The sample can show paid today and mystery tomorrow. The client remembers that sample and writes code, and then the provider sends a new state. A test that only saved yesterday's body catches mystery after the user has already broken. The contract is written first. This page has two things the client relies on. The name must be present, because the screen reads a word. The state must be only paid or draft, because the next step is written on those two values.

`card-contract.json` is the consumer's expectation, written as a schema file. It keeps name and state in `required`. The `enum` array on `state` is `paid` and `draft`. Running this same check against the provider in CI is what catches a renamed field or a new state before release, instead of after the consumer breaks. Paid passes. Draft passes too. Mystery fails. Both allowed values should be proved, not only the reject. If you run only mystery, you will not know that paid is still in the list. A happy body and an unknown body are both samples in this chapter.

### The matcher asks for the whole value, not containsString

`body(matchesJsonSchemaInClasspath("card-contract.json"))` matches the file to the whole body. The file lives on the classpath under `src/test/resources`, like the file in the JSON Schema chapter. The enum keyword reads the whole value of state. `paid` matches. `draft` matches. `mystery` is not in the list, so the validator fails.

Part of the rule is also written with Hamcrest, without a substring matcher. `body("name", notNullValue())` only says the name is not null; a number or an empty string passes it too, so it is weaker than the schema's `type: string` with `minLength: 1`, which also rejects an empty name. `body("state", anyOf(equalTo("paid"), equalTo("draft")))` says the state is one of those two values. Mystery sits outside `anyOf`, so the matcher fails. `containsString("paid")` is the wrong tool. A body with `"state":"not paid"` keeps those letters inside, and containsString passes. The client does not treat `not paid` as paid. A whole-value `equalTo` or an enum stops that lie.

A missing name and an unknown state break in different ways. A missing name means the key is not there. The client gets no value at all. An unknown state means the key is present and the value is outside the enum. A developer should know whether to add the field or to remove the value. One word, fail, does not say that. The schema message writes the keyword: required, or enum. Copy that keyword into the report.

### Order is not the contract

The client reads by key name, not by byte order. Name can arrive first or state can arrive first, and the contract stays fine while the required key is present and the state is in the enum. A change in order does not break the client. A removed key does. A value outside the list does too. That is why you do not `equalTo` the whole JSON string. The path and the schema read by key.

Keep `additionalProperties` true when the client does not rely on an extra key. A new key, such as city, does not break the contract. Do not open the state enum the way you open city. The next step depends on state, so the list stays closed. The name can be Meera or Asha, and required passes as long as it is a non-empty string; `"name": ""` fails `minLength`. State has an enum on top of the type, so every string does not pass. Mystery is a string, and it still fails. A type alone is not an allowed value.

| | Required key | Allowed enum |
| --- | --- | --- |
| What it is | The client cannot run without this key | The client knows only these values |
| Syntax | `name` inside `required` | `paid` and `draft` inside `enum` |
| When to use | When the field must be read | When the next step depends on state |
| Speed or memory | One missing-key check | One list, the whole value |
| Common pitfall | Calling a missing key only an enum fail | Letting `not paid` pass through `containsString("paid")` |

Pick the required key when the field is absent, because the client gets no value at all. Pick the allowed enum when the state is outside the list, because mystery is not paid or draft. Both live together in one schema file.

## Example

The contract file keeps name required and non-empty, and keeps state to paid or draft.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "CardContract",
  "type": "object",
  "required": ["name", "state"],
  "properties": {
    "name": { "type": "string", "minLength": 1 },
    "state": { "type": "string", "enum": ["paid", "draft"] }
  },
  "additionalProperties": true
}
```

REST Assured matches that file to the body. Hamcrest writes the same enum with matchers.

```java
import static io.restassured.RestAssured.given;
import static io.restassured.module.jsv.JsonSchemaValidator.matchesJsonSchemaInClasspath;
import static org.hamcrest.Matchers.anyOf;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;

import org.junit.jupiter.api.Test;

class CardContractTest {
    @Test
    void nameAndStateStayInContract() {
        given().baseUri("https://example.com")
            .when().get("/cards/1")
            .then().statusCode(200)
                .body(matchesJsonSchemaInClasspath("card-contract.json"))
                .body("name", notNullValue())
                .body("state", anyOf(equalTo("paid"), equalTo("draft")));
    }
}
```

A provider reply that satisfies the contract looks like this. Reading one card is 200. Creating one with `POST /cards` returns 201 with a `Location` header for the new card, and the body must satisfy the same contract; the status is part of the contract too, not only the keys.

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"id": 1, "name": "Meera", "fee": 40, "state": "paid"}
```

The body below is a sample, and this page does not call a server. The state is mystery, so this provider reply breaks the contract.

```json
{
  "name": "Meera",
  "state": "mystery"
}
```

```output
1 expectation failed.
Response body doesn't match expectation.
Expected: the content to match the given JSON schema.
error: instance value ("mystery") not found in enum (possible values: ["paid","draft"])
```

The name Meera satisfies required. The state mystery is not in the enum, so the first `body(...)` call, the schema one, fails and throws, and the chain stops there; the `anyOf` call never runs in this run, though on its own it would fail mystery too. `containsString("paid")` could still run on a body and hand out a false pass if the letters paid were hidden in the text. Here the whole value is compared. Paid or draft passes this same chain.

Try it yourself. The body is `{"state":"paid"}`, and the name is missing. Which part fails, and why is that different from mystery?

:::answer
`required` fails on name, because the key is absent. State paid is in the enum, so the enum still passes on that part. On mystery the key is present and the value is outside the list. The fix for a missing key and the fix for an unknown state differ.
:::

## Common mistakes

- Treating a sample response as the contract, then watching the client break on tomorrow's new state.
- Checking state with `containsString("paid")`, so `not paid` passes.
- Treating mystery as a default paid.
- Joining a missing name and an unknown state into one word, fail.
- Opening the state enum only because `additionalProperties` is true.
- Renaming a field or adding a state on the provider without updating the consumer contract in the same change. A new enum value is a breaking change for a consumer that switches on state.

## Summary

- **Contract.** The consumer's list of required keys, allowed values, and expected status that the provider must keep.
- **Enum.** State can only be `paid` or `draft`. Both pass.
- **Mystery.** An unknown state is not in the list, so the schema and `anyOf` fail.
- **Whole value.** `equalTo` and the enum ask for the whole state. `containsString` passes a lie on letters.
- **Separate breaks.** A missing name fails on required. Mystery fails on the enum.

The next course is Test Frameworks. The test runner runs these chains as methods there.

## Practice

1. What does the contract say for state paid and state draft?

:::answer
Both pass. The enum holds `paid` and `draft`. The client can write the next step on those two values. Mystery is not in that list, so paid and mystery are not one result.
:::

2. The body has state mystery and the name Meera. Why does the check fail?

:::answer
Mystery is not `paid` or `draft`. The schema enum fails in the first `body(...)` call and the chain stops; `anyOf(equalTo("paid"), equalTo("draft"))` on its own would fail mystery too. The name can pass required. The state fail is separate. `containsString` is not the right tool for this question.
:::

## Interview Q&A

:::qa
What is an API contract?
---
A contract is the consumer's list of required keys and allowed values that the provider must keep. On this page the name is required and non-empty, and the enum for state is paid and draft. A sample response is not the contract, because the provider can send a new state tomorrow. The list is written first, and running it against the provider in CI catches a rename or a new enum value before release. REST Assured checks it with a schema file or with body matchers, together with the expected status.
:::

:::qa
Why does the state mystery fail?
---
The enum holds only paid and draft. Mystery is not a third value. The schema says the instance value was not found in the enum. `anyOf` fails it outside those two `equalTo` matchers as well. The client cannot write the next step on this state. Treating an unknown state as a default paid is the bug this check stops.
:::

:::qa
Why is `containsString("paid")` not the contract?
---
`containsString` searches for letters, not for the whole value. A body can keep `not paid` and containsString will pass. The client does not treat that text as paid. `equalTo("paid")` or an enum asks for the whole string. Mystery does not even hold the letters of paid, but the `not paid` lie slips through containsString. That is why the main example is not containsString.
:::

:::qa
Why are a missing name and mystery different?
---
A missing name means the key is not there, so the client gets no value at all and required fails. Mystery means the key state is present and the value is not in the enum, so the enum fails. Both break the client, and the fix differs. One word, fail, does not say whether to add the field or to remove the value. Write the keyword from the message in the report.
:::

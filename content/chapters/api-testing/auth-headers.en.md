---
title: "Auth Headers"
slug: auth-headers
section: api-testing
description: "The Authorization header carries the token with the request. A missing header and a wrong token both come back as status 401."
tags: ["auth", "header"]
code: none
template: concept
interview:
  prompt: "A protected cards endpoint returns 401 for some clients but works in Postman. In 90 seconds: how do you test the Authorization header, and how do you separate a missing header from an expired token?"
  junior: "I will send the token in the header and check it works. If it gives 401, the token is wrong, so I will generate a new token and try again."
  senior: "I test three rows: no header, malformed or expired Bearer token, and a valid token, expecting 401, 401, and 200 with the body asserted, because status alone cannot prove auth passed. I also check a valid token with the wrong role gives 403, not 401. Tokens come from a setup call or env variable, never hard-coded, so expiry does not flake the suite in CI."
---

## Why it matters

An auth header is like showing your entry pass at the door instead of describing yourself to the guard. No pass and an expired pass both stop you, but the fix is different in each case.

A protected card should not open for a caller the server cannot identify. Without the header, the answer is 401, not 200. A wrong or expired token is also 401, but the fix is different: add the header in one row, replace the value in the other. If you report only the number, the developer does not know which line to fix. Where you'll see this in a real job, a token copied into a shared report is a leaked secret, so the test asserts the status and body, never prints the token. An interviewer asks why a missing header is not a 500.

## Definition

An auth header is the line that carries the token with the request. The English term is the Authorization header. The token is the value the server already trusts. The test does not create a new trust. It checks that the header is present and that the value matches that trusted token.

A small example is `.header("Authorization", "Bearer " + token)`, where `token` comes from an environment variable, never from a value typed into the test. With a valid token the read asks for status 200. If the header is missing, the status is 401. If the token is wrong or expired, the status is also 401. The number is the same. The row is different. `Bearer` is the scheme word that comes before the token, with one space between them.

## How it works

### The header first, the body after

The `header` call sits on `given()`, because the header is fixed before the call. `when().get("/cards/1")` runs after the header is already on the request. `then().statusCode(200)` runs when the server has accepted that token. Do not write the header on `then()`. Then reads the response. The header is part of the request.

The name must be `Authorization`; header names are case-insensitive, so `authorization` is the same header. Any other name, such as `Auth`, is missing as far as the server is concerned. The server looks up that name in its list. On the wrong name it never reads the token. Put the name right first, then the value. One space sits between `Bearer` and the token. Without the space the server cannot split the scheme from the value, and 401 can arrive even when the token is right. The sample writes that space: `"Bearer " + token`.

The token is issued before this request, usually by a login call. In this course `POST /auth/login` is an action, not a new resource, so a good login returns 200 with the token in the body. Creating a card with `POST /cards` is different: a new resource exists, so it returns 201. Do not copy one number onto the other. The test reads the token from the environment or a setup call, so an expired value is replaced in one place. Never hard-code it, and never write it to `log()` or `System.out`: logs get shared, and a shared token is a leaked secret.

### A missing header is 401

If the header call is absent, `Authorization` never arrives on the request. The server cannot tell who the caller is. The status is 401, and a correct 401 response also carries a `WWW-Authenticate` header from the server, naming the scheme it wants, such as `Bearer`. 401 is the client family. The server did not break. The client did not send the thing the server trusts. 404 is about the id. 500 is a server failure. 401 is about identity. Do not write a missing header as 500, or the developer will hunt a server crash instead of the missing header.

The test for this row asks for `statusCode(401)`. If 401 arrives, this test passes, because that was expected. If 200 arrives, this test fails, because the card should not be returned without the header. Pass does not mean the header is fine. On this row, pass means the server sent the right reject. Do not join the two results into one word.

### A wrong token is also 401, on a different row

If the header is present and the value is not the trusted token, the status is 401 again. The number is the same, and the fix differs. On missing, you add the header. On a wrong token, you change the value, not the name. If you write only 401, the developer does not know which line to open. Name the row in the report: missing header, or wrong token. The second test asks for `statusCode(401)` together with `header("Authorization", "Bearer invalid-token-for-test")`.

`invalid-token-for-test` is a clearly fake value, safe to write in the source because it is not a secret. An expired real token belongs in the same row: present, well formed, and no longer accepted. Do not read the valid and invalid values from one variable, or the wrong-token row will send the valid token too and you will see 200 instead of 401.

Status alone does not prove auth passed, so the valid row also asserts the body, here the name Meera. The reject rows assert the `WWW-Authenticate` header, so a random 401 from some other layer is not mistaken for the auth check. One more row is different again: a valid token with the wrong role is usually 403 Forbidden, not 401. 401 means "who are you?"; 403 means "I know you, and you may not do this." Some APIs hide that difference on purpose, so take the expected code from the API contract.

| | Missing header | Wrong token |
| --- | --- | --- |
| What it is | `Authorization` never arrived | The name is right, and the value is not trusted |
| Syntax | no header call, `statusCode(401)` | `Bearer invalid-token-for-test`, `statusCode(401)` |
| When to use | When the request has no header at all | When the header is present and the value differs |
| Speed or memory | One request, rejected before the body | One request, then a value compare |
| Common pitfall | Calling 401 a 500 | Writing the token into the output |

Pick both rows, because the number 401 is the same and the fix differs. On missing, add the header. On a wrong value, change the token, and do not print it.

## Example

On the wire the valid row is one request line, the header, and a JSON body in the reply. `<token>` is a placeholder here, never a real value.

```http
GET /cards/1 HTTP/1.1
Host: example.com
Accept: application/json
Authorization: Bearer <token>

HTTP/1.1 200 OK
Content-Type: application/json

{"id": 1, "name": "Meera", "fee": 40, "state": "paid"}
```

The first chain reads the card with the header and asks for 200. It also checks the name, because 200 alone does not prove the right card came back.

```java
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import org.junit.jupiter.api.Test;

class LessonHeaderTest {
    @Test
    void bearerTokenIsAccepted() {
        String token = System.getenv("CARD_API_TOKEN");
        if (token == null) throw new IllegalStateException("CARD_API_TOKEN is not set");
        given().baseUri("https://example.com")
            .header("Authorization", "Bearer " + token)
            .when().get("/cards/1")
            .then().statusCode(200)
                .body("name", equalTo("Meera"));
    }
}
```

Remove the header and the expected status is 401, with `WWW-Authenticate: Bearer` in the reply naming the scheme the server wants. Send a fake or expired token and the expected status is 401 again.

```http
GET /cards/1 HTTP/1.1
Host: example.com
Accept: application/json

HTTP/1.1 401 Unauthorized
Content-Type: application/json
WWW-Authenticate: Bearer realm="cards"

{"error": "unauthorized", "message": "missing or invalid token"}
```

```java
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;

import org.junit.jupiter.api.Test;

class RejectHeaderTest {
    @Test
    void missingHeader() {
        given().baseUri("https://example.com")
            .when().get("/cards/1")
            .then().statusCode(401)
                .header("WWW-Authenticate", containsString("Bearer"));
    }

    @Test
    void wrongToken() {
        given().baseUri("https://example.com")
            .header("Authorization", "Bearer invalid-token-for-test")
            .when().get("/cards/1")
            .then().statusCode(401)
                .header("WWW-Authenticate", containsString("Bearer"));
    }
}
```

The result below is a sample, and this page does not call a server.

```output
valid header   -> 200, body name Meera
missing header -> 401, WWW-Authenticate: Bearer
wrong token    -> 401, WWW-Authenticate: Bearer
```

The first line passes when the name is `Authorization`, the scheme is `Bearer`, the value is accepted, and the body name is Meera. The second line asks for 401 when the header is absent. The third line asks for 401 when the header carries a fake value. Both reject lines also carry `WWW-Authenticate: Bearer`. The output holds the row name and the status, never the token. The 200 line should not arrive without the header.

Try it yourself. The header is absent, and a separate test sends `Bearer invalid-token-for-test`. What is the expected status for both, and why is the fix different?

:::answer
Both expect 401. On the first row you add the header. On the second row you change the value, not the name. The number is the same, so write the row name in the report. Do not call 401 a 500.
:::

## Common mistakes

- Calling a missing header a 500. 401 is the client's identity, not a server failure.
- Treating a wrong token and a missing header as one row, only because the number is 401.
- Deleting the space between `Bearer` and the token.
- Writing the header on `then()`. The header travels on the request with `given()`.
- Printing the token in the log, or hard-coding it in the test. Read it from the environment or a setup call, and fail fast with a clear message when that variable is missing, instead of sending `Bearer null`.
- Expecting 401 for a valid token with the wrong role. That row is usually 403, unless the API contract says it hides the difference.

## Summary

- **Header.** `Authorization` carries the token with the request, after the scheme `Bearer`.
- **200.** With a valid `Bearer` token from the environment, the first chain asks for status 200 and checks the body name.
- **Missing.** When the header is absent, the test expects status 401.
- **Wrong.** When the header is present and the token is wrong, the test expects 401 again.
- **Separate row.** Missing and wrong are both 401 and the fix differs, so the report names the row; a wrong role is usually 403.

The next chapter is Negative API Cases. A body that is bad on purpose expects 400 there, not 200.

## Practice

1. Which status does the valid-token chain ask for, and which call sets the header?

:::answer
The chain asks for status 200 and checks the body name Meera. The header sits on `given()`, through `header("Authorization", "Bearer " + token)`, with the token read from the environment. `when()` sends the GET after that. `then()` checks the status. The header is not part of then.
:::

2. Which status do the missing header and `Bearer invalid-token-for-test` expect?

:::answer
Both tests write `statusCode(401)` and check `WWW-Authenticate` contains `Bearer`. The first test does not call `header` at all. The second test sends the header with a fake value. A 401 is a pass on these rows. A 200 is a fail on these rows.
:::

## Interview Q&A

:::qa
What does the Authorization header carry?
---
The Authorization header carries the token issued at login, after the scheme `Bearer` and one space. On this page the value is built as `"Bearer " + token`, with the token read from the environment. The test checks that the header is present, the status is 200, and the body is the expected card. The header sits on `given()`, not on the response.
:::

:::qa
Why are a missing header and a wrong token both 401?
---
On a missing header the server cannot tell who the caller is. On a wrong token the header is present and the value is not in the trusted list. Both are client mistakes, so the status is 401, not 500. The number is the same and the fix differs. Add the header when it is missing. Change the token when the value is wrong. Name the row in the report.
:::

:::qa
Why is `Bearer` written before the token?
---
`Bearer` is the scheme word. The server splits the scheme and the token on the space. Without the space it cannot read the value, and 401 can arrive even with the right token. The first chain in the sample writes `"Bearer " + token`. A wrong scheme, such as the token alone, can be a separate reject. The name `Authorization` has to be right too.
:::

:::qa
Why does the test not write the token in the log?
---
The log gets shared, and a copy of the token travels with that share, so anyone reading the report can call the API as that user until the token expires. The assert needs the status, 200 or 401, and the body on the valid row. The value stays in the environment, not in the source and not in the output. The fake value `invalid-token-for-test` is the only token-shaped string written in the test, because it is not a secret.
:::

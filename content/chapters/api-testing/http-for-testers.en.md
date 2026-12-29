---
title: "HTTP for Testers"
slug: http-for-testers
section: api-testing
description: "A request has a method, a path, headers, and a body. A response has a status code, headers, and a body: 201 on create, 200 on read and login, 4xx on a client mistake, 5xx on a server failure."
tags: ["http", "status"]
code: none
template: concept
interview:
  prompt: "Your API suite passes on 200s but production clients still fail. In 90 seconds: how do status families guide your test design, and what do you assert beyond the code?"
  junior: "2xx means success, 4xx means client mistake and 5xx means server problem. I will check status code is 200 for positive cases and 400 for negative cases."
  senior: "I design by family: 2xx for accepted work, 4xx for client rejects the caller can fix, 5xx for server faults that should page someone. Each case asserts the exact code plus body, because a 200 with an error payload or a 400 with the wrong field name still breaks clients. Creating a resource is 201 with a Location header, a read or a login action is 200, so a refactor returning the wrong success code fails loudly."
---

## Why it matters

HTTP is like a courier exchange: you send a labelled parcel with a request inside, and the reply parcel carries a status stamp plus the answer. Reading only the parcel without its stamp tells half the story.

A tester sends a request and reads the answer. If you skip the status code, you write the bug report on the wrong side. Creating a card returns 201, reading it returns 200, a missing id returns 404, a blank name returns 400, and a broken server returns 500. Each number points at different work. Where you'll see this in a real job: the ticket starts with that number, because a missing id and a failed server are different fixes even when the body looks similar.

## Definition

An HTTP request is the message the client sends. It has a method, a path, headers, and sometimes a body. The method says the action, such as `GET` to read or `POST` to create. The path says which thing, such as `/cards/1`. Headers are metadata lines, such as `Content-Type: application/json`. The body is the data, such as a JSON name. An HTTP response is the answer. It has a status code, headers, and a body. Tiny example: `GET /cards/1` returns status 200 and the body `{"id":1,"name":"Meera"}`.

## How it works

### The request: method, path, headers, body

This is a real request that creates a card. Read it line by line.

```http
POST /cards HTTP/1.1
Host: example.com
Content-Type: application/json

{"name": "Meera", "fee": 40}
```

The first line is the request line: method `POST`, path `/cards`, and the HTTP version. `Host` says which server. `Content-Type: application/json` says the body is JSON, so the server knows how to read it. A blank line ends the headers. The JSON after it is the body. A `GET` request usually has no body, because it only reads. The method and the path together say the job: `POST /cards` creates, `GET /cards/1` reads one card, and `DELETE /cards/1` removes it.

### The response: status, headers, body

The answer to that create request looks like this.

```http
HTTP/1.1 201 Created
Content-Type: application/json
Location: /cards/1

{"id": 1, "name": "Meera", "fee": 40, "state": "draft"}
```

The first line carries the status code, 201, and its short name, Created. Headers follow. `Location: /cards/1` is the address of the new card, so the client knows where to read it next. The body is the created card, now with the `id` the server gave it and the starting `state`, draft. A tester reads all three parts: the number first, then headers such as `Location`, then the body fields.

### 201 for create, 200 for read and for actions

Creating a new resource is 201 Created. That is the rule this course uses everywhere: `POST /cards` makes a card that did not exist, so the answer is 201, not 200. Reading is 200 OK: `GET /cards/1` makes nothing new. Some `POST` calls also return 200, because they run an action instead of creating a resource. `POST /login` checks a password and returns a token; no new card appears, so this API answers 200. `POST /cards/1/pay` changes the state from draft to paid and also answers 200. The question to ask is always the same: did a new resource come into being? If yes, expect 201 and a `Location`. If the call only read data or ran an action, expect 200. A real API can choose differently for login, because some treat a session as a created resource; the contract of that API decides, and your test asserts the contract, not a guess.

Deleting is its own case. `DELETE /cards/1` on this API returns 204 No Content: accepted, and the body is empty on purpose. An empty body with 204 is correct, not a missing answer.

### The first digit is the family

Codes from 200 through 299 are 2xx: the server accepted the request. Codes from 400 through 499 are 4xx: the client sent something the server rejects. A blank name is 400 Bad Request, because the field arrived with no letters. A missing id is 404 Not Found, because card 9 is not in the list. Codes from 500 through 599 are 5xx: the server failed, even though the request may have been fine. The family is the first filter, and the exact code is the second. Calling a missing id a 500 sends the developer to the server logs instead of the id. Calling a server crash a 400 sends them to the form instead of the desk. Accepted also does not mean every body field is right; the body is a separate check, and the Status and Body chapter takes that up.

| | 2xx | 4xx | 5xx |
| --- | --- | --- | --- |
| What it is | The server accepted the request | The client sent something the server rejects | The server failed |
| Syntax | `201` create, `200` read or login, `204` delete | `400` blank name, `404` missing id | `500` when the server breaks |
| When to use | When the work was done | When the id is absent or the name is blank | When the request is fine and the server breaks |
| Speed or memory | One number, no second call | Do not send the same bad body again | A retry spends another call |
| Common pitfall | Expecting `200` on create instead of `201` | Calling `404` a server crash | Blaming the client's name |

Pick the exact code from the family that matches the fact. Use 201 when a resource was created, 200 when data was read or an action ran, 4xx on a client mistake, and 5xx on a server failure.

## Example

`curl` sends a real request from the terminal. The `-i` flag prints the response headers with the body, so you see the status line. The results below are samples from this lesson's cards API.

```sh
curl -i -X POST https://example.com/cards \
  -H "Content-Type: application/json" \
  -d '{"name": "Meera", "fee": 40}'
```

```output
HTTP/1.1 201 Created
Content-Type: application/json
Location: /cards/1

{"id": 1, "name": "Meera", "fee": 40, "state": "draft"}
```

`-X POST` sets the method. `-H` adds the `Content-Type` header. `-d` sends the JSON body. The status is 201 because a new card now exists, and `Location` gives its address, `/cards/1`. Before reading on, guess the status for reading that address, and for reading card 9, which was never created.

```sh
curl -i https://example.com/cards/1
curl -i https://example.com/cards/9
```

```output
HTTP/1.1 200 OK
Content-Type: application/json

{"id": 1, "name": "Meera", "fee": 40, "state": "draft"}

HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": "card 9 not found"}
```

The read is 200, because nothing new was made. Card 9 is 404, a client mistake: the id does not exist. The body explains, but the number already told you the family. A blank name is a different 4xx. `POST /cards` with `{"name": "", "fee": 40}` returns 400 with an error body naming the `name` field, because the field arrived empty. That is not 404, since no id was asked for, and not 500, since the server read the request fine and refused it.

Try it yourself. A tester creates a card and the API returns 200 with the new card in the body. Is that a pass? And what should `POST /login` return on this API?

:::answer
The create is a bug against this contract. A new resource was created, so the status should be 201 with a `Location` header; 200 hides the difference between creating and reading, and clients that wait for 201 will misread it. `POST /login` returns 200 here, because login runs an action and creates no card; it returns a token in the body.
:::

## Common mistakes

- Expecting 200 on create. A new resource means 201 Created, with a `Location` header.
- Expecting 201 on every `POST`. Login and pay are actions on this API, so they return 200.
- Reading only the body and skipping the status code, so 200 and 404 look the same.
- Calling a missing id a 500. 404 is a client mistake, not a server failure.
- Calling a blank name a 404. The field is empty, the id is not missing, so the code is 400.
- Treating an empty body as an error after delete. 204 No Content has an empty body on purpose.

## Summary

- **Request.** Method, path, headers, and a body when data is sent, such as `POST /cards` with JSON.
- **Response.** A status code, headers, and a body. Read the number first, then headers, then fields.
- **201 and 200.** Creating a resource is 201 with `Location`. Reading, login, and pay actions are 200. Delete is 204.
- **4xx.** The client sent something the server rejects. A blank name is 400. A missing id is 404.
- **5xx.** The server failed. Do not call a good request a 400, or the developer walks to the form.

The next chapter is Postman Collections. A named list of requests and the order inside a folder come there.

## Practice

1. Which status arrives for `POST /cards` with a good name, for `GET /cards/1`, and for `GET /cards/9`? Why do the first two differ?

:::answer
Create returns 201 Created, because a new card came into being, and the `Location` header gives `/cards/1`. The read returns 200 OK, because nothing new was made. Card 9 returns 404 Not Found, because that id does not exist. Create and read are both 2xx, but the exact code says what happened.
:::

2. Why is a blank name 400, and not 404 or 500? What does `POST /login` return, and why is it not 201?

:::answer
A blank name is an empty field the client sent, so the server rejects it with 400. 404 is for an id that does not exist, and 500 is for a server failure. Login returns 200 on this API because it runs an action and returns a token; no new resource is created, so 201 does not apply.
:::

## Interview Q&A

:::qa
What are the parts of an HTTP request and an HTTP response?
---
A request has a method such as `POST`, a path such as `/cards`, headers such as `Content-Type: application/json`, and a body when data is sent. A response has a status code, headers such as `Location`, and a body. The status comes first in a report because it stays stable while body fields can change order.
:::

:::qa
When is a POST 201, and when is it 200?
---
When the POST creates a new resource, the answer is 201 Created, usually with a `Location` header pointing at the new resource, as in `POST /cards`. When the POST runs an action and creates nothing, such as login returning a token or pay changing a state, 200 OK fits. The API contract decides edge cases like sessions, and the test asserts that contract exactly.
:::

:::qa
What do 2xx, 4xx, and 5xx mean?
---
2xx means the server accepted the request: 201 for create, 200 for read and actions, 204 for delete with no body. 4xx means the client sent something the server rejects, such as 400 for a blank name or 404 for a missing id. 5xx means the server failed. The first digit is the family; write the exact code after it, because 400 and 404 are both 4xx and the fixes differ.
:::

:::qa
Why is a missing id 404, and not 500?
---
404 means the id is not in the card list. The server read the request and refused it, so this is the client family. 500 happens when the server itself cannot answer, even if the id is real. Calling a missing id a 500 sends the developer to the server logs instead of checking the id the client sent.
:::

:::qa
Which code does a blank name get, and why is that different from 404?
---
A blank name gets 400, because the client sent an empty field and the server rejected the body. 404 arrives when the id in the path does not exist at all. Both are 4xx, and the tickets still differ: 400 points at the form field, 404 points at the list of ids.
:::

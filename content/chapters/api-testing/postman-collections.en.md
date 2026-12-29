---
title: "Postman Collections"
slug: postman-collections
section: api-testing
description: "A collection is a named list of requests. A folder groups one job, folder order is the default run order, and variables carry the base URL and the created card id between requests."
tags: ["postman", "collection"]
code: none
template: concept
interview:
  prompt: "A teammate cannot run your Postman requests in the right order. In 90 seconds: how do you structure a collection so login, create, and verify run repeatably for anyone?"
  junior: "I will save all requests in one collection and share it. They can run requests one by one in the order I tell them on call."
  senior: "I group by job into folders, because folder order is the default run order: login first at 200, then create at 201 saving the id into a collection variable, then read-back at 200 using that variable, so nobody copy-pastes ids. Each request carries its own tests so a green run means assertions passed, not just calls sent. Secrets stay out of the collection JSON and out of exported environment initial values, because either file can leak a token when shared."
---

## Why it matters

A collection is like a labelled file holding one job's papers in order, instead of loose sheets on separate desks. Create, read, and delete stay in that order because the file keeps them together.

Three requests get lost in separate tabs when they do not share one name. Create, read, and delete are one card job, and delete can still run first if nobody writes the order. A collection is the name of that list, and a folder keeps that one job together. The order in the folder is the default run order, because a runner walks from top to bottom unless you reorder in the runner or a script picks the next request. Where you'll see this in a real job: a teammate imports one collection file, picks the environment, and runs the folder; the create step saves the new id so read and delete find the same card.

## Definition

A collection is a named list of requests. The English term is collection. A folder is a group inside that list for one job. On this page the collection is named desk-cards, and the folder is named cards. The folder holds three requests: create, then read, then delete. Create is `POST /cards` and expects 201. Read is `GET /cards/{{cardId}}` and expects 200. Delete is `DELETE /cards/{{cardId}}` and expects 204. Tiny example: the first request makes the card, the second reads the id the first one saved, and the third removes that same card.

## How it works

### A name gives the list a home

Without a name, three requests are three separate notes. The next tester cannot tell that they are one job. The collection name desk-cards binds them into one list. Name each request by its behaviour: create, read, delete. A name like request1 does not say whether a card is created or removed. The three requests sit in one folder, because all three are one job. A second job, such as login, needs its own folder. If you mix two jobs in one folder, the order stops meaning anything, because a reader cannot tell which line belongs to which job.

A collection is not a test plan. A plan says which folder this round will run. A collection is the requests themselves, saved so they can be shared, imported, and run again. Do not give both ideas one word.

### Folder order is the default run order

A runner reads a folder from top to bottom by default. There is no hidden sort, but you can reorder in the runner and a script can pick the next request with `pm.execution.setNextRequest`. Writing create, read, delete is writing the order. Read comes after create, because the id comes from the create response. Delete is last, because the card has to exist before it can be removed, and after delete the read would return 404.

If delete runs first, there is no card to remove. On this API `DELETE /cards/1` before any create returns 404, because card 1 does not exist yet. That 404 is a real server answer, and it tells you the order is wrong, not that delete is broken. The same is true for read before create. Order is part of the test, so the folder writes it down where everyone can see it.

### Variables carry values between requests

Two values change between runs and between machines: the base URL and the card id. Variables hold them. `{{baseUrl}}` stands for `https://example.com` here; on a test server the same collection points at that server by changing one environment value, not every request. An environment is a named set of such values, and you pick one before a run. `{{cardId}}` starts empty. The create request's test script saves the id from its 201 response into that variable, and read and delete then use `{{cardId}}` in the path. Nobody copy-pastes an id, so the folder still works when the server gives id 7 instead of id 1. The script itself is the next chapter; here you only need the idea that the value travels through the variable.

Keep secrets out of the collection. A login token belongs in an environment value that is not exported with the file, because a shared collection JSON can leak it. The collection holds the shape of the requests; the environment holds where they run and what must stay private.

### The collection JSON is the saved shape

Postman saves a collection as JSON, and that file is what you share and import. This is the desk-cards collection. Read it against the prose above: the name, the folder, the three methods, the variable in the read and delete paths, and the JSON body on create.

```json
{
  "info": {
    "name": "desk-cards",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "cards",
      "item": [
        {
          "name": "create",
          "request": {
            "method": "POST",
            "header": [{ "key": "Content-Type", "value": "application/json" }],
            "body": { "mode": "raw", "raw": "{\"name\": \"Meera\", \"fee\": 40}" },
            "url": { "raw": "{{baseUrl}}/cards", "host": ["{{baseUrl}}"], "path": ["cards"] }
          }
        },
        {
          "name": "read",
          "request": {
            "method": "GET",
            "header": [],
            "url": { "raw": "{{baseUrl}}/cards/{{cardId}}", "host": ["{{baseUrl}}"], "path": ["cards", "{{cardId}}"] }
          }
        },
        {
          "name": "delete",
          "request": {
            "method": "DELETE",
            "header": [],
            "url": { "raw": "{{baseUrl}}/cards/{{cardId}}", "host": ["{{baseUrl}}"], "path": ["cards", "{{cardId}}"] }
          }
        }
      ]
    }
  ]
}
```

`info.name` is the name of the list and `info.schema` states the format version, which import needs. The outer `item` is the folder named cards. The three inner items are requests because each one carries a `request` with a `method` and a `url`; an item with only a `name` and an inner `item` list is a folder. Create carries a `header` and a raw `body`, because it sends JSON. Read and delete carry no body, because they only name the card in the path. The order of the inner items is the default run order, exactly as written in the file.

| | Collection | Folder |
| --- | --- | --- |
| What it is | A named list of requests | The requests for one job |
| Syntax | `info.name` desk-cards | create, read, delete inside |
| When to use | When the whole list needs a name and a file to share | When one job needs an order |
| Speed or memory | One JSON file to import | Three requests, run top to bottom |
| Common pitfall | Treating the name as the check | Placing delete before create |

Pick the folder when order matters, because the folder order is the default run order. The collection is the name and the file, not the check; the check lives in each request's test script.

## Example

Run the cards folder with `baseUrl` set to `https://example.com`. Before reading the sample result, guess the three status codes in order.

The result below is a sample run against this lesson's cards API.

```output
create  POST   {{baseUrl}}/cards            201 Created
read    GET    {{baseUrl}}/cards/{{cardId}} 200 OK
delete  DELETE {{baseUrl}}/cards/{{cardId}} 204 No Content
```

Create returns 201, because a new card came into being, and its script saves the returned `id` into `cardId`. Read returns 200 and the card body, because the card now exists at that id. Delete returns 204 with an empty body, because the card is gone and there is nothing to send back. Run the same folder again and it still works: create makes a fresh card, possibly with a new id, and the variable carries that new id to read and delete. That repeatability is the point of the folder and the variable together.

Now drag delete to the top and run again. Delete asks for a card that was never created in this run, so the server answers 404. The request is written correctly; the order is wrong. Move delete back to the bottom and the folder is green again.

Try it yourself. The folder order is read, create, delete, and `cardId` is empty at the start. What happens on the first request, and what is the fix?

:::answer
Read runs first with an empty `cardId`, so the path names no real card and the server cannot return the created card; on this API that read fails instead of returning 200. The fix is order, not a new request: create first so its 201 response saves the id, then read, then delete.
:::

## Common mistakes

- Treating the collection name as a test. The name is the list, not a status check.
- Putting delete at the top of the folder and still expecting a pass. Delete before create returns 404.
- Hard-coding `/cards/1` in read and delete, so the folder breaks when create returns a different id. Use `{{cardId}}`.
- Hard-coding the host in every request instead of `{{baseUrl}}`, so moving to a test server means editing every request.
- Saving a login token inside the collection JSON, where anyone who receives the file can read it.
- Mixing two jobs in one folder, so the order stops meaning anything.

## Summary

- **Collection.** It is a named list of requests saved as JSON. On this page the name is desk-cards.
- **Folder.** A folder groups one job. The cards job holds create, read, and delete.
- **Order.** Folder order is the default run order. Create at 201, then read at 200, then delete at 204.
- **Variables.** `{{baseUrl}}` picks the server and `{{cardId}}` carries the created id to read and delete.
- **Wrong order.** Delete before create returns 404, because there is no card to remove yet.

The next chapter is Postman Tests. A script check for status and name on the request comes there.

## Practice

1. In what order do the three requests run, which status does each expect, and why is read in the middle?

:::answer
Create, read, delete. Create is `POST /cards` and expects 201, because a new card is made and its id is saved into `cardId`. Read is `GET /cards/{{cardId}}` and expects 200; it sits in the middle because the id exists only after create, and the card is gone after delete. Delete expects 204 with an empty body.
:::

2. A teammate runs delete first and gets 404. Is delete broken? What do you change?

:::answer
Delete is not broken. No card was created yet in that run, so the id names nothing and 404 is the correct server answer. Change the order: create first, then read, then delete, and let `{{cardId}}` carry the id that create returned.
:::

## Interview Q&A

:::qa
What is a Postman collection?
---
A collection is a named list of requests, saved as JSON so it can be shared and imported. On this page the name is desk-cards. It is not a test plan, and it is not a status check. A plan says which folder this round will run; the collection holds the requests, their methods, urls, headers, and bodies.
:::

:::qa
How does a folder group one job, and why does its order matter?
---
A folder keeps the requests for one job together, and a runner walks it from top to bottom by default. The cards folder holds create, read, and delete in that order, because read needs the id create returns and delete needs the card to exist. A second job such as login needs its own folder, or the order stops meaning anything.
:::

:::qa
How does the created id reach the read and delete requests?
---
Through a variable. The create request's test script saves the `id` from the 201 response into `{{cardId}}`, and read and delete write `{{cardId}}` in the path. Nobody copy-pastes an id, so the folder still works when the server returns id 7 instead of id 1. The same idea holds for `{{baseUrl}}`, which an environment sets per server.
:::

:::qa
Why does the request JSON write the method, the url, and the body?
---
The folder name only calls the list. It does not say the call is `POST`, that the path is `/cards`, or that the body is `{"name": "Meera", "fee": 40}`. The method, url, headers, and body stay inside each request, so the next person imports the file and sends exactly the same calls. A request name alone does not state the behaviour.
:::

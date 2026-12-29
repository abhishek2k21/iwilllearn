---
title: "API Contracts"
slug: contracts
section: api-testing
description: "Contract woh required keys aur allowed states hain jinpe client tikta hai. State mystery us list mein nahi hai, isliye check fail hota hai."
tags: ["contract", "enum"]
code: none
template: concept
interview:
  prompt: "The frontend breaks after a backend deploy even though every API test is green. In 90 seconds: what contract would you pin down, and how do you catch a renamed field or a new enum value before release?"
  junior: "I will check the response has all the fields and the values are correct. If backend changes something, our tests will fail and we will inform the team."
  senior: "I pin the consumer contract: required keys, types, and the closed set of allowed states like draft and paid, asserted with exact matchers, not containsString, so a mystery state fails. Field order is not part of the contract, so I never assert it. Running the contract suite against the provider in CI catches a rename at merge time; the trade-off is updating the contract deliberately when the API legitimately evolves."
---

## Why it matters

Contract us menu jaisa hota hai jise kitchen nibhane ka waada karti hai: dish ke naam aur choices order se pehle tay hote hain. Agar waada ki hui cheez chupchaap gayab ho jaaye, to kitchen khuli hote hue bhi order toot jaata hai.

Client name padhta hai aur state paid ya draft samajh kar agla step chalata hai. Name gayab ho to client ko value hi nahi milti aur woh ruk jaata hai. State mystery ho to client use paid maan kar galat kaam karta hai. Contract pehle list likhta hai, sample body ke baad nahi likhta. Asli job mein response badalne ke baad user tootta hai, isliye unknown state test mein fail hona chahiye. Interviewer poochta hai ki `containsString` paid ko sach kyun nahi maanta.

## Definition

Contract woh list hai jisme required keys aur allowed values hain jinpe client tik sakta hai. English mein ise contract kehte hain. Response padhne wala client consumer hai; use bhejne wali API provider hai. Required key gayab ho to consumer tootta hai. Allowed value ke bahar ki state bhi consumer ko todti hai.

Is page pe name required hai. State ka enum `paid` aur `draft` hai. Mystery us enum mein nahi hai, isliye check fail hota hai. Chhota example schema file required name aur state rakhti hai, aur REST Assured `matchesJsonSchemaInClasspath` se poori body milati hai. `containsString("paid")` yahi check nahi hai, kyunki text `not paid` un letters ko chhupa leta hai.

## How it works

### List sample se pehle likhi jaati hai

Contract ek sample response nahi hai. Sample aaj paid dikha sakta hai aur kal mystery. Client us sample ko yaad karke code likhta hai, phir provider nayi state bhej deta hai. Test jo sirf kal ki body save kare, woh mystery ko tab pakdega jab user pehle toot chuka ho. Contract pehle likha jaata hai. Is page pe do cheezein hain jinpe client tikta hai. Name hona chahiye, kyunki screen word padhti hai. State sirf paid ya draft hona chahiye, kyunki agla step in do values pe likha hai.

`card-contract.json` consumer ki expectation hai, schema file ke roop mein likhi hui. Woh `required` mein name aur state rakhta hai. `state` ki `enum` array `paid` aur `draft` hai. Yahi check CI mein provider ke against chalana renamed field ya nayi state ko release se pehle pakadta hai, consumer tootne ke baad nahi. Paid pass hota hai. Draft bhi pass hota hai. Mystery fail hota hai. Dono allowed values prove honi chahiye, sirf reject nahi dikhate. Agar aap sirf mystery chalaoge to yeh pata nahi chalega ki paid ab bhi list mein hai. Happy body aur unknown body dono is chapter ke sample hain.

### Matcher poori value maangta hai, containsString nahi

`body(matchesJsonSchemaInClasspath("card-contract.json"))` file ko poori body se milata hai. File classpath pe `src/test/resources` mein rehti hai, jaise JSON Schema chapter ki file. Enum keyword state ki poori value dekhta hai. `paid` match hota hai. `draft` match hota hai. `mystery` list mein nahi hai, isliye validator fail karta hai.

Rule ka ek hissa Hamcrest se bhi likha jaata hai, bina substring matcher ke. `body("name", notNullValue())` sirf kehta hai ki name null nahi hai; number ya khaali string bhi isse pass ho jaayegi, isliye yeh schema ke `type: string` aur `minLength: 1` se kamzor hai, jo khaali naam bhi reject karta hai. `body("state", anyOf(equalTo("paid"), equalTo("draft")))` kehta hai ki state in do values mein se ek hai. Mystery `anyOf` se bahar hai, isliye matcher fail hota hai. `containsString("paid")` galat tool hai. Body `"state":"not paid"` un letters ko andar rakhti hai, aur containsString pass ho jaata hai. Client `not paid` ko paid nahi maanta. Poori value ka `equalTo` ya enum yeh jhoot rokta hai.

Missing name aur unknown state alag todte hain. Missing name ka matlab key hai hi nahi. Client ko value milegi hi nahi. Unknown state ka matlab key hai aur value enum se bahar hai. Developer ko pata chalna chahiye ki field jodni hai ya value hatani hai. Ek shabd fail yeh nahi kehta. Schema ka message keyword likhta hai: required, ya enum. Report mein woh keyword copy karo.

### Order contract nahi hai

Client key ke naam se padhta hai, byte ke order se nahi padhta. Name pehle aaye ya state pehle, contract tab tak theek hai jab required key maujood ho aur state enum mein ho. Order badalne se client nahi tootta. Key hatne se tootta hai. Value list se bahar jaane se bhi tootta hai. Isliye aap poori JSON string ko `equalTo` nahi karte. Path aur schema key se padhte hain.

`additionalProperties` true rakho jab client extra key pe na tike. Nayi key, jaise city, contract ko nahi todti. State ki enum ko city ki tarah mat khol dena. State pe agla step hai, isliye list band hai. Name ki value Meera ho ya Asha, non-empty string hone se required pass hota hai; `"name": ""` `minLength` pe fail hota hai. State pe type ke saath enum hai, isliye har string pass nahi hoti. Mystery string hai, phir bhi fail hai. Type akela allowed value nahi hai.

| | Required key | Allowed enum |
| --- | --- | --- |
| Kya hai | Client is key ke bina nahi chal sakta | Client sirf in values ko jaanta hai |
| Syntax | `required` mein `name` | `enum` mein `paid` aur `draft` |
| Kab use karo | Jab field padhna hi ho | Jab state pe agla step ho |
| Speed ya memory | Ek missing-key check | Ek list, poori value |
| Common pitfall | Missing ko sirf enum fail kehna | `containsString("paid")` se `not paid` pass kar dena |

Required key tab chuno jab field gayab ho, kyunki client ko value milegi hi nahi. Allowed enum tab chuno jab state list se bahar ho, kyunki mystery paid ya draft nahi hai. Dono ek schema file mein saath rehte hain.

## Example

Contract file name ko required aur non-empty rakhti hai, aur state ko paid ya draft tak rakhti hai.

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

REST Assured us file ko body se milata hai. Hamcrest wahi enum matchers se likhta hai.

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

Contract ko satisfy karne wala provider reply aisa dikhta hai. Ek card padhna 200 hai. `POST /cards` se card banana 201 deta hai, naye card ke `Location` header ke saath, aur body ko wahi contract satisfy karna hota hai; status bhi contract ka hissa hai, sirf keys nahi.

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"id": 1, "name": "Meera", "fee": 40, "state": "paid"}
```

Neeche ki body sample hai, aur yeh page kisi server ko call nahi karti. State mystery hai, isliye yeh provider reply contract todta hai.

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

Name Meera required ko satisfy karta hai. State mystery enum mein nahi hai, isliye pehli `body(...)` call, schema wali, fail hokar throw karti hai aur chain wahi ruk jaati hai; `anyOf` wali call is run mein chalti hi nahi, halanki akeli chalti to woh bhi mystery ko fail karti. `containsString("paid")` is body pe bhi chal sakta tha aur jhoot pass de sakta tha agar text ke andar paid chhupa ho. Yahan poori value compare hoti hai. Paid ya draft isi chain ko pass karte hain.

Khud try karo. Body `{"state":"paid"}` ho, name gayab ho. Kaun sa hissa fail hota hai, aur mystery se yeh alag kyun hai?

:::answer
`required` name pe fail hota hai, kyunki key gayab hai. State paid enum mein hai, isliye enum us hisse pe pass rehta hai. Mystery pe key maujood hoti hai aur value list se bahar hoti hai. Missing key aur unknown state ka fix alag hai.
:::

## Common mistakes

- Sample response ko contract maan lena, phir kal ki nayi state pe client toot jaana.
- `containsString("paid")` se state check karna, taaki `not paid` pass ho jaaye.
- Mystery ko default paid maan lena.
- Missing name aur unknown state ko ek shabd fail mein jod dena.
- State ki enum ko khol dena sirf isliye ki `additionalProperties` true hai.
- Provider pe field rename karna ya nayi state jodna, consumer contract ko usi change mein update kiye bina. Nayi enum value us consumer ke liye breaking change hai jo state pe switch karta hai.

## Summary

- **Contract.** Consumer ki required keys, allowed values, aur expected status ki list hai jo provider ko rakhni hai.
- **Enum.** State sirf `paid` ya `draft` ho sakta hai. Dono pass hain.
- **Mystery.** Unknown state list mein nahi hai, isliye schema aur `anyOf` fail hote hain.
- **Poori value.** `equalTo` aur enum poori state maangte hain. `containsString` letters se jhoot pass karta hai.
- **Alag tod.** Missing name required pe fail hai. Mystery enum pe fail hai.

Agla course Test Frameworks hai. Wahan test runner in chains ko method ke roop mein chalata hai.

## Practice

1. State paid aur state draft pe contract kya kehta hai?

:::answer
Dono pass hain. Enum mein `paid` aur `draft` hain. Client inhi do values pe agla step likh sakta hai. Mystery us list mein nahi hai, isliye paid aur mystery ek result nahi hain.
:::

2. Body mein state mystery hai aur name Meera hai. Check kyun fail hota hai?

:::answer
Mystery `paid` ya `draft` nahi hai. Schema ka enum pehli `body(...)` call mein fail hota hai aur chain ruk jaati hai; `anyOf(equalTo("paid"), equalTo("draft"))` akela chalta to woh bhi mystery ko fail karta. Name required ko pass kar sakta hai. State ka fail alag hai. `containsString` is sawal ka sahi tool nahi hai.
:::

## Interview Q&A

:::qa
API contract kya hai?
---
Contract consumer ki required keys aur allowed values ki list hai jo provider ko rakhni hai. Is page pe name required aur non-empty hai, aur state ka enum paid aur draft hai. Sample response contract nahi hai, kyunki kal provider nayi state bhej sakta hai. List pehle likhi jaati hai, aur use CI mein provider ke against chalana rename ya nayi enum value ko release se pehle pakadta hai. REST Assured use schema file ya body matchers se check karti hai, expected status ke saath.
:::

:::qa
State mystery fail kyun hota hai?
---
Enum mein sirf paid aur draft hain. Mystery teesri value nahi hai. Schema kehti hai instance value enum mein nahi mili. `anyOf` bhi in do `equalTo` ke bahar use fail karta hai. Client is state pe agla step nahi likh sakta. Unknown state ko default paid maan lena wahi bug hai jo yeh check rokta hai.
:::

:::qa
`containsString("paid")` contract kyun nahi hai?
---
`containsString` letters dhundhta hai, poori value nahi dhundhta. Body mein `not paid` un letters ko rakh sakta hai aur containsString pass ho jaata hai. Client us text ko paid nahi maanta. `equalTo("paid")` ya enum poori string maangta hai. Mystery mein paid ke letters hain hi nahi, par `not paid` wala jhoot containsString se nikal jaata hai. Isliye main example containsString nahi hai.
:::

:::qa
Missing name aur mystery alag kyun hain?
---
Missing name ka matlab key hai hi nahi, isliye client ko value milegi hi nahi aur required fail hoga. Mystery ka matlab key state hai aur value enum mein nahi, isliye enum fail hoga. Dono client ko todte hain, fix alag hai. Ek shabd fail yeh nahi kehta ki field jodni hai ya value hatani hai. Message ka keyword report mein likho.
:::

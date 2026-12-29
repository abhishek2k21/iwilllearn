---
title: "Auth Headers"
slug: auth-headers
section: api-testing
description: "Authorization header token ko request ke saath le jaata hai. Header gayab ho ya token galat ho, dono pe status 401 aata hai."
tags: ["auth", "header"]
code: none
template: concept
interview:
  prompt: "A protected cards endpoint returns 401 for some clients but works in Postman. In 90 seconds: how do you test the Authorization header, and how do you separate a missing header from an expired token?"
  junior: "I will send the token in the header and check it works. If it gives 401, the token is wrong, so I will generate a new token and try again."
  senior: "I test three rows: no header, malformed or expired Bearer token, and a valid token, expecting 401, 401, and 200 with the body asserted, because status alone cannot prove auth passed. I also check a valid token with the wrong role gives 403, not 401. Tokens come from a setup call or env variable, never hard-coded, so expiry does not flake the suite in CI."
---

## Why it matters

Auth header darwaaze pe apna entry pass dikhane jaisa hota hai, guard ko apne baare mein batane jaisa nahi. Pass na ho ya pass expired ho, dono mein aap rukte ho, par dono ka fix alag hai.

Protected card us caller ke liye nahi khulna chahiye jise server pehchaan hi na paaye. Bina header ke jawab 401 hai, 200 nahi. Galat ya expired token bhi 401 hai, par fix alag hai: ek row mein header jodna hai, doosri mein value badalni hai. Sirf number report karoge to developer yeh nahi jaanta kaun si line theek karni hai. Asli job mein share hui report mein copy hua token leak hua secret hai, isliye test status aur body assert karta hai, token kabhi print nahi karta. Interviewer poochta hai ki missing header 500 kyun nahi hai.

## Definition

Auth header woh line hai jo token ko request ke saath le jaati hai. English mein ise Authorization header kehte hain. Token woh value hai jise server pehle se trust karta hai. Test naya trust nahi banata. Woh dekhta hai ki header maujood hai aur value usi trusted token se milti hai.

Chhota example `.header("Authorization", "Bearer " + token)` hai, jahan `token` environment variable se aata hai, test mein type ki hui value se nahi. Sahi token pe read status 200 maangta hai. Header gayab ho to status 401 hai. Token galat ya expired ho to status phir 401 hai. Number same hai. Row alag hai. `Bearer` scheme ka shabd hai jo token se pehle aata hai, beech mein ek space ke saath.

## How it works

### Header pehle, body baad mein

`header` call `given()` pe lagti hai, kyunki header call se pehle tay hota hai. `when().get("/cards/1")` tab chalta hai jab header request pe lag chuka ho. `then().statusCode(200)` tab chalega jab server ne us token ko accept kiya ho. Header ko `then()` pe mat likho. Then response padhta hai. Header request ka hissa hai.

Naam `Authorization` hona chahiye; header ke naam case-insensitive hote hain, isliye `authorization` bhi wahi header hai. Koi aur naam, jaise `Auth`, server ke liye missing hai. Server us naam ko apni list mein dhundhta hai. Galat naam pe woh token padhta hi nahi. Isliye pehle naam sahi rakho, phir value. `Bearer` aur token ke beech ek space hota hai. Bina space ke server scheme aur value ko alag nahi kar pata, aur 401 aa sakta hai chahe token sahi ho. Sample mein woh space likha hai: `"Bearer " + token`.

Token is request se pehle banta hai, aam taur pe login call se. Is course mein `POST /auth/login` ek action hai, naya resource nahi, isliye sahi login 200 deta hai aur token body mein aata hai. `POST /cards` se card banana alag hai: naya resource banta hai, isliye woh 201 deta hai. Ek number ko doosre pe copy mat karo. Test token environment ya setup call se padhta hai, taaki expired value ek jagah badle. Use hard-code mat karo, aur `log()` ya `System.out` pe mat likho: log share hota hai, aur share hua token leak hua secret hai.

### Missing header 401 hai

Header call gayab ho to request pe `Authorization` aata hi nahi. Server caller ko pehchaan nahi paata. Status 401 hai, aur sahi 401 response ke saath server ko `WWW-Authenticate` header bhi bhejna hota hai, jo batata hai ki kaun si scheme chahiye, jaise `Bearer`. 401 client family hai. Server toota nahi. Client ne woh cheez nahi bheji jise server trust karta hai. 404 id ki baat hai. 500 server fail hai. 401 identity ki baat hai. Missing header ko 500 mat likho, warna developer missing header ki jagah server crash dhundhega.

Is row ka test `statusCode(401)` maangta hai. 401 aaye to yeh test pass hota hai, kyunki expected yahi tha. 200 aaye to yeh test fail hota hai, kyunki bina header ke card nahi milna chahiye. Pass ka matlab header theek hai, yeh nahi. Is row pe pass ka matlab server ne sahi reject diya. Dono results ko ek shabd mein mat jodo.

### Galat token bhi 401 hai, alag row

Header maujood ho aur value trusted token na ho, to status phir 401 hai. Number same hai, fix alag hai. Missing pe aap header jodte ho. Galat token pe aap value badalte ho, naam nahi. Sirf 401 likhoge to developer yeh nahi jaanta kaun si line kholen. Report mein row ka naam likho: missing header, ya wrong token. Doosra test `header("Authorization", "Bearer invalid-token-for-test")` ke saath `statusCode(401)` maangta hai.

`invalid-token-for-test` saaf fake value hai, source mein likhna safe hai kyunki woh secret nahi hai. Expired asli token bhi isi row mein aata hai: maujood hai, shape sahi hai, par ab accept nahi hota. Sahi aur galat value ek hi variable se mat padho, warna wrong wali row sahi token bhej degi aur 401 ki jagah 200 aa jaayega.

Sirf status se auth pass prove nahi hota, isliye valid row body bhi assert karti hai, yahan naam Meera. Reject rows `WWW-Authenticate` header assert karti hain, taaki kisi aur layer ka 401 auth check na samajh liya jaaye. Ek aur row phir alag hai: sahi token par galat role aam taur pe 403 Forbidden hai, 401 nahi. 401 ka matlab hai "aap kaun ho?"; 403 ka matlab hai "main aapko jaanta hoon, par yeh kaam aap nahi kar sakte." Kuch APIs yeh farak jaan kar chhupati hain, isliye expected code API ke contract se lo.

| | Missing header | Wrong token |
| --- | --- | --- |
| Kya hai | `Authorization` aaya hi nahi | Naam sahi hai, value trusted nahi |
| Syntax | header call nahi, `statusCode(401)` | `Bearer invalid-token-for-test`, `statusCode(401)` |
| Kab use karo | Jab request pe header hi na ho | Jab header ho aur value alag ho |
| Speed ya memory | Ek request, body se pehle reject | Ek request, value compare |
| Common pitfall | 401 ko 500 kehna | Token ko output mein likh dena |

Dono rows chuno, kyunki number 401 same hai aur fix alag hai. Missing pe header jodo. Galat value pe token badlo, use print mat karo.

## Example

Wire pe valid row ek request line, header, aur jawab mein JSON body hai. `<token>` yahan placeholder hai, asli value kabhi nahi.

```http
GET /cards/1 HTTP/1.1
Host: example.com
Accept: application/json
Authorization: Bearer <token>

HTTP/1.1 200 OK
Content-Type: application/json

{"id": 1, "name": "Meera", "fee": 40, "state": "paid"}
```

Pehli chain header ke saath card padhti hai aur 200 maangti hai. Woh naam bhi check karti hai, kyunki sirf 200 se sahi card aana prove nahi hota.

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

Header hatao to expected 401 hai, aur jawab mein `WWW-Authenticate: Bearer` batata hai ki server kaun si scheme chahta hai. Fake ya expired token bhejo to expected phir 401 hai.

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

Neeche ka result sample hai, aur yeh page kisi server ko call nahi karti.

```output
valid header   -> 200, body name Meera
missing header -> 401, WWW-Authenticate: Bearer
wrong token    -> 401, WWW-Authenticate: Bearer
```

Pehli line tab pass hai jab naam `Authorization` ho, scheme `Bearer` ho, value accept ho, aur body ka naam Meera ho. Doosri line header gayab hone pe 401 maangti hai. Teesri line header ke saath fake value pe 401 maangti hai. Dono reject lines ke saath `WWW-Authenticate: Bearer` bhi aata hai. Output mein row ka naam aur status hai, token kabhi nahi. 200 wali line header ke bina nahi aani chahiye.

Khud try karo. Header gayab ho, aur alag test mein `Bearer invalid-token-for-test` ho. Dono expected status kya hain, aur fix alag kyun hai?

:::answer
Dono pe expected 401 hai. Pehli row mein header jodna hai. Doosri row mein value badalni hai, naam nahi. Number same hai, isliye report mein row ka naam likho. 401 ko 500 mat kaho.
:::

## Common mistakes

- Missing header ko 500 kehna. 401 client ki pehchaan hai, server fail nahi.
- Galat token aur missing header ko ek hi row maan lena, sirf isliye ki number 401 hai.
- `Bearer` aur token ke beech ka space hata dena.
- Header ko `then()` pe likhna. Header request pe `given()` ke saath jaata hai.
- Token ko log mein print karna ya test mein hard-code karna. Use environment ya setup call se padho, aur woh variable missing ho to saaf message ke saath wahin ruk jao, `Bearer null` mat bhejo.
- Sahi token par galat role pe 401 expect karna. Woh row aam taur pe 403 hai, jab tak API ka contract farak chhupane ko na kahe.

## Summary

- **Header.** `Authorization` token ko request ke saath le jaata hai, scheme `Bearer` ke baad.
- **200.** Environment se aaye sahi `Bearer` token pe pehli chain status 200 maangti hai aur body ka naam check karti hai.
- **Missing.** Header gayab ho to test status 401 expect karta hai.
- **Wrong.** Header ho aur token galat ho to test phir 401 expect karta hai.
- **Alag row.** Missing aur wrong dono 401 hain aur fix alag hai, isliye report mein row ka naam likho; galat role aam taur pe 403 hai.

Agla chapter Negative API Cases hai. Wahan jaan kar kharab body 400 expect karti hai, 200 nahi.

## Practice

1. Sahi token wali chain kaun sa status maangti hai, aur header kis call pe lagta hai?

:::answer
Chain status 200 maangti hai aur body ka naam Meera check karti hai. Header `given()` pe lagta hai, `header("Authorization", "Bearer " + token)` se, token environment se padh kar. `when()` uske baad GET karta hai. `then()` status check karta hai. Header then ka hissa nahi hai.
:::

2. Missing header aur `Bearer invalid-token-for-test` pe kaun sa status expect hota hai?

:::answer
Dono tests `statusCode(401)` likhte hain aur check karte hain ki `WWW-Authenticate` mein `Bearer` hai. Pehla test header call hi nahi karta. Doosra test fake value ke saath header bhejta hai. 401 aana in rows ka pass hai. 200 aana in rows ka fail hai.
:::

## Interview Q&A

:::qa
Authorization header kya le kar jaata hai?
---
Authorization header login pe bana token le kar jaata hai, scheme `Bearer` aur ek space ke baad. Is page pe value `"Bearer " + token` se banti hai, token environment se padh kar. Test dekhta hai ki header maujood hai, status 200 aata hai, aur body expected card hai. Header `given()` pe lagta hai, response pe nahi.
:::

:::qa
Missing header aur galat token dono 401 kyun hain?
---
Missing header pe server caller ko pehchaan nahi paata. Galat token pe header hai aur value trusted list mein nahi. Dono client ki galti hain, isliye 401 hai, 500 nahi. Number same hai aur fix alag hai. Missing pe header jodo. Galat value pe token badlo. Report mein row ka naam likho.
:::

:::qa
`Bearer` token se pehle kyun likhte hain?
---
`Bearer` scheme ka shabd hai. Server space pe scheme aur token ko alag karta hai. Bina space ke woh value ko padh nahi paata, aur sahi token pe bhi 401 aa sakta hai. Sample ki pehli chain `"Bearer " + token` likhti hai. Galat scheme, jaise sirf token, alag reject ho sakta hai. Naam `Authorization` bhi sahi hona chahiye.
:::

:::qa
Test token ko log mein kyun nahi likhta?
---
Log share hota hai, aur token ki copy us share mein chali jaati hai, to report padhne wala token expire hone tak us user ki tarah API call kar sakta hai. Assert ko status chahiye, 200 ya 401, aur valid row pe body. Value environment mein rehti hai, source mein nahi aur output mein nahi. Fake value `invalid-token-for-test` hi test mein likhi token jaisi string hai, kyunki woh secret nahi hai.
:::

---
title: "Negative API Cases"
slug: negative-cases
section: api-testing
description: "Negative case jaan kar kharab body bhejta hai aur 400 expect karta hai. Negative fee pe 201 aaye to assertion fail hoti hai."
tags: ["negative", "validation"]
code: none
template: concept
interview:
  prompt: "A payment API accepts a negative fee and returns 201. In 90 seconds: which negative cases do you write for a create-card endpoint, and what exactly do you assert?"
  junior: "I will send wrong data like negative fee and empty name and check it gives error. If it gives 201, I will raise a bug to the developer."
  senior: "Missing, empty, negative, and wrong-type are separate rows, each expecting 400 and an error body naming the field, because one generic bad request hides which validation fired. I also verify no record was created, since a 400 after a partial write is still a bug. Boundary rows like fee 0 and 1 sit beside the negatives; the guard is that a 201 on any reject row fails the suite, never gets asserted as acceptable."
---

## Why it matters

Negative case jaan-boojh kar taale mein galat chaabi ghumane jaisa hota hai, taaki saabit ho ki taala use mana karta hai. Agar galat chaabi se bhi darwaaza khul jaaye, to taala toota hai, suvidha nahi hai.

Happy path fee 40 pe 201 dikhata hai. Kharab fee pe bhi 201 aa jaaye to aap use pass keh dete ho, kyunki number green hai. Negative case ulta expect karta hai. Missing fee 400 hai, empty fee 400 hai, aur negative fee bhi 400 hai. Asli job mein galat input ka 201 galat fee bana deta hai, isliye expected 4xx hota hai, success nahi hota. Interviewer poochta hai ki 201 negative row pe fail kyun hai.

## Definition

Negative case woh request hai jo jaan kar kharab bheji jaati hai. English mein ise negative case kehte hain. Expected status 4xx hai, 201 nahi hota. Server ko reject karna chahiye. Missing field, empty field, aur negative number alag rows hain. Teeno pe status 400 ho sakta hai, aur wajah alag hoti hai.

Chhota example teen POST hain. Body mein fee key na ho to `statusCode(400)` hai. Fee `""` ho to phir 400 hai. Fee `-1` ho to phir 400 hai. Agar negative fee pe server 201 de, to teesra test fail hota hai. Woh fail sahi hai, kyunki test ne galat accept pakda.

## How it works

### Jaan kar kharab, expected bhi reject

Happy case sahi input bhejta hai aur 201 maangta hai, kyunki `POST /cards` naya card banata hai. Us card ko GET se wapas padhna 200 hai, aur login action jo koi card nahi banata woh bhi is course mein 200 hai; woh numbers create pe copy mat karo. Negative case galat input bhejta hai aur 400 maangta hai. Galat input pe 201 aana success nahi hai. Woh bug hai. Server ne woh fee accept kar liya jise use reject karna chahiye tha. Isliye teesri chain `statusCode(400)` likhti hai. Actual 201 ho to message kehta hai expected 400 tha aur actual 201 hai. Aap us fail ko test ki galti mat kaho. Test ne product ko pakda.

Is lesson ki API mein validation ka code 400 hai; kuch APIs isi kaam ke liye 422 use karti hain, isliye expected code hamesha us API ke contract se lo. Client ne kharab body bheji, aur server ne use samajh kar mana kar diya. 404 missing id hai. 401 header hai. 500 server ka crash hai. Negative case ko 500 mat banao. Crash expected nahi hai. Saaf 400 expected hai. `contentType("application/json")` isliye lagta hai kyunki body JSON hai. Bina content type ke server 415 de sakta hai, aur aap samajh baithoge ki fee ka rule fail hua. 415 alag ticket hai. Use 400 wali row mein mat jodo.

### Missing, empty, aur negative alag rows hain

Missing ka matlab JSON mein `fee` key hai hi nahi. Body `{"name":"Meera"}` hai. Empty ka matlab key hai aur value `""` hai. Body `{"name":"Meera","fee":""}` hai. Negative ka matlab key hai aur number zero se chhota hai. Body `{"name":"Meera","fee":-1}` hai. Teeno chains `post("/cards")` karti hain aur `statusCode(400)` maangti hain. Number same ho sakta hai. Body alag hai, isliye row alag hai.

Sirf 400 assert karoge aur body ka farak report mein nahi likhoge to developer galat jagah dekhega. Missing pe form field jodna hai. Empty pe khaali string reject karni hai, key ke maujood hone ke baad. Negative pe range rokni hai, taaki zero se chhota number fee na bane. Teen fixes hain. Ek status unhe ek bug bana deta hai jab aap row ka naam chhod dete ho.

Har test apni body string khud likhta hai. Ek shared string ko beech mein mat badlo. Pehla test string se fee hata de aur doosra test wahi string padhe, to empty wali row missing ban jaayegi. Aap samajhoge server ne khaali value reject ki, jab asal mein key gayab thi. Apni body is jhoot ko rokti hai.

Is lesson ki API mein rule hai: `fee` required hai aur positive integer hona chahiye. Isse poori row list banti hai. Neeche ka code teen rows dikhata hai; baaki rows waisi hi shape rakhti hain.

| Row | `POST /cards` body | Expected | Error body kya kehti hai |
| --- | --- | --- | --- |
| Missing | `{"name": "Meera"}` | 400 | `fee is required` |
| Empty | `{"name": "Meera", "fee": ""}` | 400 | `fee must be a number` |
| Wrong type | `{"name": "Meera", "fee": "40"}` | 400 | `fee must be a number` |
| Zero | `{"name": "Meera", "fee": 0}` | 400 | `fee must be positive` |
| Negative | `{"name": "Meera", "fee": -1}` | 400 | `fee must be positive` |
| Sabse chhota valid | `{"name": "Meera", "fee": 1}` | 201 | koi nahi, card bana |

Error body assert karo, sirf status nahi, kyunki ek generic 400 chhupa deta hai kaun si validation chali. Jahan API allow kare, yeh bhi verify karo ki koi card bana hi nahi, jaise us row ke unique naam ko search karke: partial write ke baad 400 bhi bug hai.

### 201 negative fee ko pass nahi banata

Fee `-1` zero se chhota hai. Fee negative nahi honi chahiye. Server 400 de to negative case pass hai. Server 201 de to `statusCode(400)` fail hota hai. Sample result wahi failed assertion hai. Expected status code 400 tha. Actual 201 tha. Green number is test ko pass nahi karta, kyunki expected green nahi tha. Ulta sawal hai. Happy path 201 maangta hai. Yeh path 400 maangta hai. Ek hi assert dono ko nahi de sakta.

Agar aap negative row ko happy method se chalaoge, 400 aate hi woh fail keh dega, kyunki usne 201 maanga tha. Yahan 400 expected hai. 201 unexpected hai. Dono ko ek folder mein milaoge to reader expected ulta padh lega. Test ka naam row ka naam hona chahiye, jaise missing, empty, ya negative. Naam `post card` teenon ko ek happy call bana deta hai.

| | Missing fee | Empty fee | Negative fee |
| --- | --- | --- | --- |
| Kya hai | Key `fee` hai hi nahi | Key hai aur value khaali string hai | Number zero se chhota hai |
| Syntax | `{"name":"Meera"}` aur 400 | `fee` `""` aur 400 | `fee` `-1` aur 400 |
| Kab use karo | Jab client field chhod de | Jab client khaali string bheje | Jab client minus number bheje |
| Speed ya memory | Ek POST, chhoti body | Ek POST, khaali value | Ek POST, galat range |
| Common pitfall | Empty ko missing keh dena | 415 ko 400 samajh lena | 201 ko is row ka pass kehna |

Teen rows alag rakho, kyunki status 400 same ho sakta hai aur fix alag hai. Negative fee pe 201 aaye to fail chuno, kyunki expected 400 tha.

## Example

Sahi create aur ek reject wire pe aise dikhte hain. 201 pe `Location` header dekho: woh naye card ka naam leta hai.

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

Teen POST apni body ke saath 400 maangte hain, aur har ek error body bhi check karta hai. Pehli body mein fee hota hi nahi.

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

Doosri body fee ko khaali string rakhti hai.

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

Teesri body fee `-1` bhejti hai aur 400 maangti hai. Server 201 de to yeh test fail hota hai.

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

Neeche ka result sample hai, aur yeh page kisi server ko call nahi karti. Negative fee pe actual status 201 aa gaya.

```output
1 expectation failed.
Expected status code <400> but was <201>.
```

`statusCode(400)` ne 201 ko accept nahi kiya. Yeh fail test ki kami nahi hai. Server ne minus fee accept kar liya, isliye assertion tooti. Missing aur empty rows apna 400 tab pass hoti hain jab server reject kare. Unhe is fail se mat jodo. Unki body alag hai.

Khud try karo. Fee `-1` hai aur server 201 deta hai. Test pass hota hai ya fail, aur expected number kya tha?

:::answer
Test fail hota hai. Expected status 400 tha. Actual 201 tha. Message yahi dono numbers likhta hai. 201 is row ka pass nahi hai, kyunki negative case reject maangta hai.
:::

## Common mistakes

- Negative case se 201 expect karna, kyunki happy tests 201 maangte hain.
- Missing fee aur empty fee ko ek body mein jod dena.
- `contentType` chhod dena, phir 415 ko fee ka 400 samajh lena.
- Negative fee ke 201 ko pass kehna.
- 400 ko 500 kehna. Validation server crash nahi hai.
- Sirf 400 assert karna, error body ya card ban gaya ya nahi, yeh kabhi na dekhna.

## Summary

- **Negative.** Jaan kar kharab POST 400 expect karta hai, 201 nahi maangta.
- **Missing.** Fee key gayab ho to `statusCode(400)` likha jaata hai.
- **Empty.** Fee khaali string ho to alag test phir 400 maangta hai.
- **Minus.** Fee `-1` bhi 400 maangta hai. Actual 201 assertion ko fail karta hai.
- **Apni body.** Har test apni JSON string rakhta hai, taaki row ka naam sach rahe.

Agla chapter Test Data hai. Wahan har row apna card laati hai, previous test ka id nahi padhti.

## Practice

1. Missing fee aur empty fee ki body alag kaise hai, aur status kya expect hota hai?

:::answer
Missing body `{"name":"Meera"}` hai, ismein fee key nahi hai. Empty body `{"name":"Meera","fee":""}` hai, ismein key hai aur value khaali hai. Dono tests `statusCode(400)` likhte hain. Fix alag hai, isliye row alag hai.
:::

2. Fee `-1` pe server 201 de to test kya karta hai?

:::answer
`statusCode(400)` fail hota hai. Message expected 400 aur actual 201 likhta hai. Yeh fail sahi hai, kyunki server ne kharab fee accept kar liya. Green status is row ko pass nahi banata.
:::

## Interview Q&A

:::qa
Negative case expected kya rakhta hai?
---
Negative case jaan kar kharab request bhejta hai aur 400 expect karta hai, 201 nahi maangta. Galat input pe 201 bug hai, kyunki server ne us fee se card bana diya jise use reject karna chahiye tha. Happy create 201 maangta hai, kyunki naya resource banta hai; GET read ya login action 200 hai. Negative path reject maangta hai. Field ka naam lene wali error body assert karo, aur jahan API allow kare, verify karo ki koi card bana hi nahi. Content type JSON hona chahiye, warna 415 alag ticket ban jaata hai.
:::

:::qa
Missing fee aur empty fee alag kyun hain jab dono 400 hain?
---
Missing ka matlab key fee body mein hai hi nahi. Empty ka matlab key hai aur value khaali string hai. Number same ho sakta hai, fix alag hai. Chhoda hua field form pe add hota hai. Khaali string key ke baad reject hoti hai. Sirf 400 likhoge to developer galat jagah dekhega. Har test apni body khud likhta hai.
:::

:::qa
Negative fee pe 201 fail kyun hai?
---
Fee zero se chhota hai, isliye chain `statusCode(400)` likhti hai. Actual 201 ho to assertion fail hoti hai. Message expected 400 aur actual 201 dikhata hai. Green status is row ko pass nahi banata. Fail test ki galti nahi hai. Server ne minus fee accept kar liya, aur test ne use pakda.
:::

:::qa
400 ko 500 kyun nahi kehte?
---
Is API mein 400 ka matlab hai server ne body padh li aur validation pe mana kar diya; doosri API yahi kaam 422 se bhi kar sakti hai. 500 ka matlab server khud toot gaya. Negative fee client ki galti hai, crash nahi hota. Use 500 likhoge to developer form ki jagah crash log dekhega. Saaf 400 expected hai. Content type bhoolne se 415 aata hai, aur woh bhi 500 nahi hai.
:::

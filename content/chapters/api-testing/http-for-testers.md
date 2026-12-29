---
title: "HTTP for Testers"
slug: http-for-testers
section: api-testing
description: "Request mein method, path, headers, aur body hote hain. Response mein status code, headers, aur body hote hain: create pe 201, read aur login pe 200, client ki galti pe 4xx, server fail pe 5xx."
tags: ["http", "status"]
code: none
template: concept
interview:
  prompt: "Your API suite passes on 200s but production clients still fail. In 90 seconds: how do status families guide your test design, and what do you assert beyond the code?"
  junior: "2xx means success, 4xx means client mistake and 5xx means server problem. I will check status code is 200 for positive cases and 400 for negative cases."
  senior: "I design by family: 2xx for accepted work, 4xx for client rejects the caller can fix, 5xx for server faults that should page someone. Each case asserts the exact code plus body, because a 200 with an error payload or a 400 with the wrong field name still breaks clients. Creating a resource is 201 with a Location header, a read or a login action is 200, so a refactor returning the wrong success code fails loudly."
---

## Why it matters

HTTP courier ke len-den jaisa hota hai: aap label laga parcel bhejte ho jiske andar request hoti hai, aur jawab wale parcel pe status ki mohar ke saath answer aata hai. Mohar padhe bina sirf parcel dekhna aadhi kahani hai.

Tester request bhejta hai aur jawab padhta hai. Agar aap status code chhod doge to bug report galat side pe likh doge. Card create karne pe 201 aata hai, use padhne pe 200 aata hai, missing id pe 404 aata hai, blank naam pe 400 aata hai, aur server tootne pe 500 aata hai. Har number alag kaam ki taraf ishara karta hai. Asli job mein ticket usi number se shuru hota hai, kyunki missing id aur fail hua server alag fix hain, chahe body ek jaisi dikhe.

## Definition

HTTP request woh message hai jo client bhejta hai. Usme method, path, headers, aur kabhi kabhi body hota hai. Method action batata hai, jaise padhne ke liye `GET` ya banane ke liye `POST`. Path batata hai ki kaun si cheez, jaise `/cards/1`. Headers metadata ki lines hain, jaise `Content-Type: application/json`. Body woh data hai, jaise JSON mein naam. HTTP response woh jawab hai jo wapas aata hai. Usme status code, headers, aur body hote hain. Chhota example: `GET /cards/1` pe status 200 aata hai aur body `{"id":1,"name":"Meera"}` aati hai.

## How it works

### Request: method, path, headers, body

Neeche wali request card banane ki asli request hai. Use line by line padho.

```http
POST /cards HTTP/1.1
Host: example.com
Content-Type: application/json

{"name": "Meera", "fee": 40}
```

Pehli line request line hai: method `POST`, path `/cards`, aur HTTP version. `Host` batata hai ki server kaun sa hai. `Content-Type: application/json` batata hai ki body JSON hai, isliye server use padh sakta hai. Ek khaali line headers ko khatam karti hai. Uske baad ka JSON body hai. `GET` request mein aam taur pe body nahi hoti, kyunki woh sirf padhta hai. Method aur path milkar kaam batate hain: `POST /cards` banata hai, `GET /cards/1` ek card padhta hai, aur `DELETE /cards/1` use hatata hai.

### Response: status, headers, body

Us create request ka jawab aisa dikhta hai.

```http
HTTP/1.1 201 Created
Content-Type: application/json
Location: /cards/1

{"id": 1, "name": "Meera", "fee": 40, "state": "draft"}
```

Pehli line mein status code 201 hai aur uska chhota naam Created hai. Uske baad headers aate hain. `Location: /cards/1` naye card ka address hai, isliye client ko pata hai ki use aage kahan padhna hai. Body bana hua card hai, jisme server ki di hui `id` hai aur shuru wali `state` draft hai. Tester teeno hisse padhta hai: pehle number, phir `Location` jaise headers, phir body ke fields.

### Create pe 201, read aur action pe 200

Naya resource banana 201 Created hai. Yeh rule is course mein har jagah chalta hai: `POST /cards` woh card banata hai jo pehle nahi tha, isliye jawab 201 hai, 200 nahi. Padhna 200 OK hai: `GET /cards/1` kuch naya nahi banata. Kuch `POST` calls bhi 200 lautaati hain, kyunki woh resource banane ke bajaye ek action chalati hain. `POST /login` password check karke token deta hai; koi naya card nahi banta, isliye yeh API 200 deti hai. `POST /cards/1/pay` state ko draft se paid karta hai aur woh bhi 200 deta hai. Sawaal hamesha ek hi hai: kya naya resource bana? Haan to 201 aur `Location` expect karo. Call ne sirf data padha ya action chalaya to 200 expect karo. Asli API login pe alag faisla le sakti hai, kyunki kuch API session ko bana hua resource maanti hain; us API ka contract faisla karta hai, aur aapka test usi contract ko assert karta hai, andaze ko nahi.

Delete ka case alag hai. Is API pe `DELETE /cards/1` 204 No Content deta hai: request accept hui, aur body jaan boojh kar khaali hai. 204 ke saath khaali body sahi hai, gayab jawab nahi.

### Pehla digit family hai

200 se 299 tak 2xx hai: server ne request accept kar li. 400 se 499 tak 4xx hai: client ne woh bheja jise server reject karta hai. Blank naam 400 Bad Request hai, kyunki field bina letters ke aayi. Missing id 404 Not Found hai, kyunki card 9 list mein nahi hai. 500 se 599 tak 5xx hai: server fail hua, chahe request theek hi kyun na ho. Family pehla filter hai, exact code doosra. Missing id ko 500 kehna developer ko id ke bajaye server logs pe bhej dega. Server crash ko 400 kehna use desk ke bajaye form pe bhej dega. Accept ka matlab yeh bhi nahi ki body ka har field sahi hai; body alag check hai, aur Status and Body chapter wahi leta hai.

| | 2xx | 4xx | 5xx |
| --- | --- | --- | --- |
| Kya hai | Server ne request accept kar li | Client ne woh bheja jise server reject karta hai | Server khud fail hua |
| Syntax | `201` create, `200` read ya login, `204` delete | `400` blank naam, `404` missing id | `500` jab server toot jaaye |
| Kab use karo | Jab kaam ho gaya ho | Jab id gayab ho ya naam blank ho | Jab request theek ho aur server toot jaaye |
| Speed ya memory | Ek number, dobara call nahi | Wahi galat body dubara mat bhejo | Retry ek aur call kharch karti hai |
| Common pitfall | Create pe `201` ke bajaye `200` expect karna | `404` ko server crash kehna | Client ke naam ko blame karna |

Exact code us family se chuno jo fact se milta ho. Resource bana ho to 201, data padha ho ya action chala ho to 200, client ki galti pe 4xx, aur server fail pe 5xx.

## Example

`curl` terminal se asli request bhejta hai. `-i` flag response ke headers body ke saath print karta hai, isliye status line dikhti hai. Neeche ke results is lesson ki cards API ke samples hain.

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

`-X POST` method set karta hai. `-H` `Content-Type` header jodta hai. `-d` JSON body bhejta hai. Status 201 hai kyunki naya card ab maujood hai, aur `Location` uska address `/cards/1` deta hai. Aage padhne se pehle guess karo: us address ko padhne pe kaun sa status aayega, aur card 9 padhne pe kaun sa, jo kabhi bana hi nahi.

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

Read 200 hai, kyunki kuch naya nahi bana. Card 9 pe 404 hai, jo client ki galti hai: woh id maujood nahi hai. Body samjhati hai, par number ne family pehle hi bata di thi. Blank naam doosri 4xx hai. `{"name": "", "fee": 40}` ke saath `POST /cards` 400 deta hai aur error body `name` field ka naam leti hai, kyunki field khaali aayi thi. Yeh 404 nahi hai, kyunki koi id maangi hi nahi gayi, aur 500 bhi nahi, kyunki server ne request theek se padhi aur mana kar diya.

Khud try karo. Tester card banata hai aur API 200 ke saath naya card body mein deti hai. Kya yeh pass hai? Aur is API pe `POST /login` kya dena chahiye?

:::answer
Create is contract ke khilaf bug hai. Naya resource bana hai, isliye status 201 hona chahiye aur `Location` header bhi; 200 banane aur padhne ka farq chhupa deta hai, aur jo client 201 ka intezaar karte hain woh use galat padhenge. `POST /login` yahan 200 deta hai, kyunki login action chalata hai aur koi card nahi banata; woh body mein token deta hai.
:::

## Common mistakes

- Create pe 200 expect karna. Naya resource matlab 201 Created, `Location` header ke saath.
- Har `POST` pe 201 expect karna. Is API pe login aur pay action hain, isliye woh 200 dete hain.
- Sirf body padhna aur status code chhod dena, phir 200 aur 404 ek jaise dikhte hain.
- Missing id ko 500 kehna. 404 client ki galti hai, server fail nahi.
- Blank naam ko 404 kehna. Field khaali hai, id gayab nahi, isliye code 400 hai.
- Delete ke baad khaali body ko error maan lena. 204 No Content ki body jaan boojh kar khaali hoti hai.

## Summary

- **Request.** Method, path, headers, aur data bhejne pe body, jaise JSON ke saath `POST /cards`.
- **Response.** Status code, headers, aur body. Pehle number padho, phir headers, phir fields.
- **201 aur 200.** Resource banana 201 hai `Location` ke saath. Padhna, login, aur pay action 200 hain. Delete 204 hai.
- **4xx.** Client ne woh bheja jise server reject karta hai. Blank naam 400 hai. Missing id 404 hai.
- **5xx.** Server khud fail hua. Sahi request ko 400 mat kaho, warna developer form pe chala jaata hai.

Agla chapter Postman Collections hai. Wahan requests ki named list aur folder ka order aata hai.

## Practice

1. Sahi naam ke saath `POST /cards`, `GET /cards/1`, aur `GET /cards/9` pe kaun sa status aata hai? Pehle do alag kyun hain?

:::answer
Create 201 Created deta hai, kyunki naya card bana hai, aur `Location` header `/cards/1` deta hai. Read 200 OK deta hai, kyunki kuch naya nahi bana. Card 9 pe 404 Not Found aata hai, kyunki woh id maujood nahi hai. Create aur read dono 2xx hain, par exact code batata hai ki hua kya.
:::

2. Blank naam pe 400 kyun hai, 404 ya 500 kyun nahi? `POST /login` kya deta hai, aur woh 201 kyun nahi hai?

:::answer
Blank naam client ki bheji khaali field hai, isliye server use 400 se reject karta hai. 404 us id ke liye hai jo maujood nahi, aur 500 server fail ke liye hai. Login is API pe 200 deta hai kyunki woh action chalata hai aur token deta hai; koi naya resource nahi banta, isliye 201 lagta hi nahi.
:::

## Interview Q&A

:::qa
HTTP request aur HTTP response ke hisse kya hain?
---
Request mein method hota hai jaise `POST`, path hota hai jaise `/cards`, headers hote hain jaise `Content-Type: application/json`, aur data bhejne pe body hoti hai. Response mein status code, `Location` jaise headers, aur body hoti hai. Report mein status pehle aata hai kyunki woh stable rehta hai, jabki body ke fields ka order badal sakta hai.
:::

:::qa
POST kab 201 hota hai, aur kab 200?
---
Jab POST naya resource banata hai to jawab 201 Created hota hai, aam taur pe `Location` header ke saath jo naye resource ki taraf ishara karta hai, jaise `POST /cards` mein. Jab POST action chalata hai aur kuch banata nahi, jaise login token deta hai ya pay state badalta hai, to 200 OK sahi hai. Session jaise kinare wale cases API ka contract tay karta hai, aur test usi contract ko exact assert karta hai.
:::

:::qa
2xx, 4xx, aur 5xx ka matlab kya hai?
---
2xx ka matlab server ne request accept kar li: create pe 201, read aur action pe 200, delete pe bina body ke 204. 4xx ka matlab client ne woh bheja jise server reject karta hai, jaise blank naam pe 400 ya missing id pe 404. 5xx ka matlab server khud fail hua. Pehla digit family hai; exact code uske baad likho, kyunki 400 aur 404 dono 4xx hain aur fix alag hain.
:::

:::qa
Missing id 404 kyun hai, 500 kyun nahi?
---
404 ka matlab id card list mein nahi hai. Server ne request padh li aur mana kar diya, isliye yeh client family hai. 500 tab hota hai jab server khud jawab na de sake, chahe id sahi ho. Missing id ko 500 kehne se developer client ki bheji id check karne ke bajaye server logs mein ghus jaata hai.
:::

:::qa
Blank naam pe kaun sa code aata hai, aur 404 se yeh alag kyun hai?
---
Blank naam pe 400 aata hai, kyunki client ne khaali field bheji aur server ne body reject kar di. 404 tab aata hai jab path wali id maujood hi na ho. Dono 4xx hain, phir bhi ticket alag hai: 400 form ke field ko dikhata hai, 404 id ki list ko dikhata hai.
:::

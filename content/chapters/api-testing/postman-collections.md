---
title: "Postman Collections"
slug: postman-collections
section: api-testing
description: "Collection requests ki named list hai. Folder ek job ko group karta hai, folder ka order default run order hai, aur variables base URL aur bane hue card ki id requests ke beech le jaate hain."
tags: ["postman", "collection"]
code: none
template: concept
interview:
  prompt: "A teammate cannot run your Postman requests in the right order. In 90 seconds: how do you structure a collection so login, create, and verify run repeatably for anyone?"
  junior: "I will save all requests in one collection and share it. They can run requests one by one in the order I tell them on call."
  senior: "I group by job into folders, because folder order is the default run order: login first at 200, then create at 201 saving the id into a collection variable, then read-back at 200 using that variable, so nobody copy-pastes ids. Each request carries its own tests so a green run means assertions passed, not just calls sent. Secrets stay out of the collection JSON and out of exported environment initial values, because either file can leak a token when shared."
---

## Why it matters

Collection ek label lagi file jaisi hoti hai jisme ek kaam ke kagaz order mein rakhe hote hain, alag-alag desk pe bikhre panno ki tarah nahi. Create, read, aur delete usi order mein rehte hain kyunki file unhe saath rakhti hai.

Teen requests alag tabs mein gum ho jaati hain jab unka ek shared naam na ho. Create, read, aur delete ek hi card job hain, phir bhi order likhe bina delete pehle chal sakta hai. Collection us list ka naam hai, aur folder us ek job ko saath rakhta hai. Folder ka order hi default run order hai, kyunki runner upar se neeche chalta hai, jab tak aap runner mein order na badlo ya script agli request na chune. Asli job mein saathi ek collection file import karta hai, environment chunta hai, aur folder chalata hai; create wala step nayi id save kar deta hai, isliye read aur delete ko wahi card milta hai.

## Definition

Collection requests ki named list hai. English mein ise collection kehte hain. Folder us list ke andar ek job ka group hai. Is page pe collection ka naam desk-cards hai, aur folder ka naam cards hai. Folder mein teen requests hain: create, phir read, phir delete. Create `POST /cards` hai aur 201 expect karta hai. Read `GET /cards/{{cardId}}` hai aur 200 expect karta hai. Delete `DELETE /cards/{{cardId}}` hai aur 204 expect karta hai. Chhota example: pehli request card banati hai, doosri woh id padhti hai jo pehli ne save ki, aur teesri wahi card hatati hai.

## How it works

### Naam list ko ghar deta hai

Bina naam ke teen requests teen alag notes hain. Agla tester nahi jaanta ki yeh ek job hai. Collection ka naam desk-cards unhe ek list mein baandhta hai. Har request ka naam uske kaam se rakho: create, read, delete. request1 jaisa naam nahi batata ki card banta hai ya hatata hai. Teenon requests ek folder mein hain, kyunki teenon ek hi job hain. Doosra job, jaise login, apna folder maangta hai. Ek folder mein do jobs mila doge to order ka matlab khatam ho jaata hai, kyunki reader nahi bata sakta ki kaun si line kis job ki hai.

Collection test plan nahi hai. Plan batata hai ki is round mein kaun sa folder chalega. Collection khud woh requests hain, save ki hui taaki share, import, aur dubara run ho sakein. Dono ideas ko ek shabd mat do.

### Folder ka order default run order hai

Runner folder ko default mein upar se neeche padhta hai. Koi hidden sort nahi hai, par runner mein aap order badal sakte ho aur script `pm.execution.setNextRequest` se agli request chun sakti hai. Create, read, delete likhna hi order likhna hai. Read create ke baad aata hai, kyunki id create ke response se aati hai. Delete aakhir mein hai, kyunki card pehle maujood hona chahiye tabhi hat sakta hai, aur delete ke baad read 404 dega.

Agar delete pehle chale to hatane ke liye card hi nahi hai. Is API pe kisi create se pehle `DELETE /cards/1` 404 deta hai, kyunki card 1 abhi maujood nahi hai. Woh 404 server ka asli jawab hai, aur woh batata hai ki order galat hai, yeh nahi ki delete toota hai. Create se pehle read ke saath bhi wahi hota hai. Order test ka hissa hai, isliye folder use wahan likhta hai jahan sab dekh sakein.

### Variables values ko requests ke beech le jaate hain

Do values har run aur har machine pe badalti hain: base URL aur card ki id. Variables unhe rakhte hain. `{{baseUrl}}` yahan `https://example.com` hai; test server pe wahi collection ek environment value badalne se us server ki taraf ishara karti hai, har request badalne se nahi. Environment aisi values ka named set hai, aur run se pehle aap ek chunte ho. `{{cardId}}` khaali shuru hota hai. Create request ki test script uske 201 response se id us variable mein save kar deti hai, aur read aur delete phir path mein `{{cardId}}` use karte hain. Koi id copy-paste nahi karta, isliye folder tab bhi chalta hai jab server id 1 ke bajaye id 7 de. Script khud agla chapter hai; yahan sirf yeh idea chahiye ki value variable se safar karti hai.

Secrets ko collection se bahar rakho. Login token us environment value mein rehta hai jo file ke saath export nahi hoti, kyunki shared collection JSON use leak kar sakti hai. Collection requests ka shape rakhti hai; environment rakhta hai ki woh kahan chalengi aur kya private rehna chahiye.

### Collection JSON save hua shape hai

Postman collection ko JSON mein save karti hai, aur wahi file aap share aur import karte ho. Neeche desk-cards collection hai. Use upar ki baaton se milakar padho: naam, folder, teen methods, read aur delete ke path mein variable, aur create pe JSON body.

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

`info.name` list ka naam hai aur `info.schema` format ka version batata hai, jo import ke liye chahiye. Bahar wala `item` cards naam ka folder hai. Andar wale teen items requests hain, kyunki har ek ke paas `method` aur `url` wala `request` hai; jis item ke paas sirf `name` aur andar ki `item` list ho, woh folder hai. Create ke paas `header` aur raw `body` hai, kyunki woh JSON bhejta hai. Read aur delete ke paas body nahi hai, kyunki woh card ka naam sirf path mein lete hain. Andar wale items ka order hi default run order hai, bilkul jaise file mein likha hai.

| | Collection | Folder |
| --- | --- | --- |
| Kya hai | Requests ki named list | Ek job ki requests |
| Syntax | `info.name` desk-cards | Andar create, read, delete |
| Kab use karo | Jab poori list ko naam aur share karne ki file chahiye | Jab ek job ko order chahiye |
| Speed ya memory | Import ke liye ek JSON file | Teen requests, upar se neeche run |
| Common pitfall | Naam ko check samajh lena | Delete ko create se pehle rakhna |

Order matter kare to folder chuno, kyunki folder ka order hi default run order hai. Collection naam aur file hai, check nahi; check har request ki test script mein rehta hai.

## Example

Cards folder ko `baseUrl` ko `https://example.com` set karke chalao. Sample result padhne se pehle guess karo: teen status codes kis order mein aayenge.

Neeche ka result is lesson ki cards API ka sample run hai.

```output
create  POST   {{baseUrl}}/cards            201 Created
read    GET    {{baseUrl}}/cards/{{cardId}} 200 OK
delete  DELETE {{baseUrl}}/cards/{{cardId}} 204 No Content
```

Create 201 deta hai, kyunki naya card bana hai, aur uski script lauti hui `id` ko `cardId` mein save kar deti hai. Read 200 aur card ki body deta hai, kyunki card ab us id pe maujood hai. Delete khaali body ke saath 204 deta hai, kyunki card gaya aur wapas bhejne ko kuch nahi hai. Wahi folder dubara chalao to woh phir chalta hai: create naya card banata hai, shayad nayi id ke saath, aur variable woh nayi id read aur delete tak le jaata hai. Yahi dubara chalna folder aur variable ka saath wala maksad hai.

Ab delete ko upar kheench kar dubara chalao. Delete woh card maangta hai jo is run mein kabhi bana hi nahi, isliye server 404 deta hai. Request sahi likhi hai; order galat hai. Delete ko wapas neeche rakho aur folder phir green hai.

Khud try karo. Folder ka order read, create, delete hai, aur shuru mein `cardId` khaali hai. Pehli request pe kya hoga, aur fix kya hai?

:::answer
Read pehle khaali `cardId` ke saath chalta hai, isliye path kisi asli card ka naam nahi leta aur server bana hua card nahi de sakta; is API pe woh read 200 dene ke bajaye fail hota hai. Fix order hai, nayi request nahi: pehle create taaki uska 201 response id save kare, phir read, phir delete.
:::

## Common mistakes

- Collection ke naam ko test samajh lena. Naam list hai, status check nahi.
- Delete ko folder ke upar rakhna aur phir bhi pass expect karna. Create se pehle delete 404 deta hai.
- Read aur delete mein `/cards/1` hard-code karna, phir folder tab toot ta hai jab create doosri id de. `{{cardId}}` use karo.
- Har request mein host hard-code karna `{{baseUrl}}` ke bajaye, phir test server pe jaane ka matlab har request badalna hai.
- Login token collection JSON ke andar save karna, jahan file paane wala har insaan use padh sakta hai.
- Ek folder mein do jobs mila dena, phir order ka matlab khatam ho jaata hai.

## Summary

- **Collection.** Yeh JSON mein save requests ki named list hai. Is page pe naam desk-cards hai.
- **Folder.** Folder ek job ko group karta hai. Cards job mein create, read, aur delete hain.
- **Order.** Folder ka order default run order hai. Create 201 pe, phir read 200 pe, phir delete 204 pe.
- **Variables.** `{{baseUrl}}` server chunta hai aur `{{cardId}}` bani hui id ko read aur delete tak le jaata hai.
- **Galat order.** Create se pehle delete 404 deta hai, kyunki hatane ke liye card abhi hai hi nahi.

Agla chapter Postman Tests hai. Wahan request pe status aur name ka script check aata hai.

## Practice

1. Teen requests kis order mein chalti hain, har ek kaun sa status expect karti hai, aur read beech mein kyun hai?

:::answer
Create, read, delete. Create `POST /cards` hai aur 201 expect karta hai, kyunki naya card banta hai aur uski id `cardId` mein save hoti hai. Read `GET /cards/{{cardId}}` hai aur 200 expect karta hai; woh beech mein hai kyunki id create ke baad hi maujood hoti hai, aur delete ke baad card gaya hota hai. Delete khaali body ke saath 204 expect karta hai.
:::

2. Saathi delete pehle chalata hai aur 404 paata hai. Kya delete toota hai? Aap kya badloge?

:::answer
Delete toota nahi hai. Us run mein abhi koi card bana hi nahi tha, isliye id kisi cheez ka naam nahi leti aur 404 server ka sahi jawab hai. Order badlo: pehle create, phir read, phir delete, aur `{{cardId}}` ko woh id le jaane do jo create ne lautaayi.
:::

## Interview Q&A

:::qa
Postman collection kya hai?
---
Collection requests ki named list hai, JSON mein save ki hui taaki share aur import ho sake. Is page pe naam desk-cards hai. Yeh test plan nahi hai, aur status check bhi nahi hai. Plan batata hai ki is round mein kaun sa folder chalega; collection requests, unke methods, urls, headers, aur bodies rakhti hai.
:::

:::qa
Folder ek job ko kaise group karta hai, aur uska order kyun matter karta hai?
---
Folder ek job ki requests saath rakhta hai, aur runner default mein use upar se neeche chalta hai. Cards folder mein create, read, aur delete usi order mein hain, kyunki read ko woh id chahiye jo create lautaata hai aur delete ko card ka maujood hona chahiye. Login jaisa doosra job apna folder maangta hai, warna order ka matlab khatam ho jaata hai.
:::

:::qa
Bani hui id read aur delete requests tak kaise pahunchti hai?
---
Variable se. Create request ki test script 201 response ki `id` ko `{{cardId}}` mein save kar deti hai, aur read aur delete path mein `{{cardId}}` likhte hain. Koi id copy-paste nahi karta, isliye folder tab bhi chalta hai jab server id 1 ke bajaye id 7 de. Wahi idea `{{baseUrl}}` pe bhi hai, jise environment har server ke hisaab se set karta hai.
:::

:::qa
Request JSON method, url, aur body kyun likhti hai?
---
Folder ka naam sirf list ko bulata hai. Woh nahi batata ki call `POST` hai, path `/cards` hai, ya body `{"name": "Meera", "fee": 40}` hai. Method, url, headers, aur body har request ke andar rehte hain, isliye agla insaan file import karke bilkul wahi calls bhejta hai. Sirf request ka naam behaviour nahi batata.
:::

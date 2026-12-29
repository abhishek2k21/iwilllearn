---
title: "Postman Tests"
slug: postman-tests
section: api-testing
description: "Postman test request ke response pe chalne wali JavaScript hai. Woh read pe status 200 aur name Meera, create pe 201 aur save ki hui id check karti hai, collection ka title nahi dekhti."
tags: ["postman", "test-script"]
code: none
template: concept
interview:
  prompt: "Your Postman request returns 200 but the name in the body is wrong and nobody notices. In 90 seconds: what tests do you attach, and how do you make failures readable?"
  junior: "I will add a test script to check status is 200. If response is coming fine in Postman, mostly data will also be correct."
  senior: "The test script lives on the request and asserts status plus exact body values with eql, so name Meera is checked as a whole value, not a substring that also matches Meerabai. Each assertion names the field, so a failure message points at the broken field instead of a generic mismatch. I keep one behaviour per test block; the cost is more lines, but a red run tells the next engineer exactly what regressed. On create I assert 201, not 200, and save the returned id to a variable for the read that follows."
---

## Why it matters

Postman test script us checker jaisi hoti hai jo parcel khol kar andar ka saaman padhta hai, dabbe ke label ko nahi. Galat saaman pe sahi label bhi galat delivery hi hai.

Collection ka naam desk-cards ho sakta hai aur body mein naam Asha ho sakta hai. Title dekh kar aap pass likh dete ho, kyunki list Meera jaisi lagti hai. Script request ke response pe chalti hai, folder ke title pe nahi chalti. Status 200 aur field Meera dono chahiye. Asli job mein galat field wala 200 green collection ke peeche chhup jaata hai, isliye script apna expected naam khud likhti hai. Interviewer poochta hai ki `pm.test` collection ke naam se alag kyun hai.

## Definition

Postman test woh JavaScript hai jo request ke response pe chalti hai. English mein ise test script kehte hain. Yeh status code aur ek JSON field check karti hai. Collection ka naam woh check nahi hai.

Chhota example `pm.test` se status 200 maangta hai, aur `pm.expect` name ko Meera se milata hai. Dono lines usi request ke Post-response tab mein likhi jaati hain, jise purane Postman mein Tests tab kehte the. Name Asha ho aur expected Meera ho to expect fail hota hai, chahe status 200 ho. Script Postman ke sandbox mein chalti hai. Yeh Java method nahi hai.

## How it works

### Script request pe hai, title pe nahi

Collection ka naam list ko bulata hai. Woh response nahi padhta. Aap folder ko desk-cards keh sakte ho aur body mein Asha aa sakti hai. Dono facts alag hain. Is chapter ki test script us request pe lagti hai jiska response aaya. Script collection ya folder pe bhi lag sakti hai, aur tab woh har request ke baad chalti hai; collection ka title phir bhi check nahi hai. `pm` Postman ka sandbox object hai. `pm.test` check ka naam rakhta hai aur function ko response ke baad chalata hai. Function ke andar `pm.response.to.have.status(200)` exact number maangta hai. Number alag ho to yeh test fail hota hai aur naam `status is 200` report mein dikhta hai.

`pm.expect(pm.response.json().name).to.eql("Meera")` body ko JSON mein padhta hai aur path `name` ko Meera se milata hai. `eql` Chai ka deep equal hai, jo Postman sandbox ke saath aata hai. Meera aur meera alag hain, kyunki letters exact hone chahiye. `json()` tab fail hota hai jab body JSON na ho. Pehle status dekho, phir parse. Parse ki galti ko naam ki galti mat kaho.

Sirf status 200 pass nahi hai, kyunki 200 ke saath galat naam aa sakta hai. Sirf naam Meera bhi pass nahi hai, kyunki status 500 ho to server fail hua aur naam purani copy ho sakti hai. Isliye dono lines script mein hain. Pehla test number ka hai. Doosri line field ki hai. Collection ka title inme se kisi compare mein aata hi nahi.

### eql poori value maangta hai

`to.eql("Meera")` wahi value maangta hai jo aapne likhi. Asha ke letters Meera se nahi milte, isliye expect assertion error deta hai. Status wala `pm.test` us body pe pass ho sakta hai. Reader sirf pehli green line dekh kar ruk jaata hai, isliye doosri line bhi Post-response tab mein honi chahiye. Ek collection green ka matlab har field sahi hai, yeh nahi hota. Matlab yeh hai ki jin scripts ne fail nahi kiya, woh pass hain. Field wali script na ho to Asha chhup jaati hai.

Expected naam script ke andar likha hai, title se copy nahi hota. Title badal sakta hai jab aap folder ka naam saaf karo. Body ka naam tab bhi Meera hona chahiye. Title ko expected banaoge to rename test ko tod dega, chahe response sahi ho. Doosra insaan script padh kar expected jaanta hai, folder ke naam se nahi jaanta.

Sandbox browser ka page nahi hai. `pm.response` usi request ka jawab hai jo abhi chali. Doosri request ka JSON yahan nahi aata. Aap `pm.response.json().name` ko pichhli request se mat jodo. Is chapter mein har request apni script rakhti hai, halanki shared check collection ya folder level pe bhi reh sakta hai. Shared global mein naam rakhoge to doosri request pehli ka Meera padh legi, jaise shared id agle chapter se pehle wala bug hai. Global tab use karo jab aap jaan kar ek value aage bhej rahe ho, aur uska naam report mein likho.

### Create 201 expect karta hai, aur id save karta hai

Create request ki script alag hai, kyunki uska contract alag hai. `POST /cards` resource banata hai, isliye status test 201 maangta hai, 200 nahi. Jo script create pe 200 maange woh sahi API pe fail hogi, aur jo koi bhi 2xx accept kar le woh us API ko bhi pass kar degi jo galti se 200 deti hai. Exact code maango. Wahi script `pm.response.headers.get("Location")` se `Location` header padhti hai aur `pm.collectionVariables.set("cardId", pm.response.json().id)` se nayi id save kar deti hai, isliye read aur delete requests copy kiye number ke bajaye `{{cardId}}` use karti hain. Login ulta case hai: `POST /login` action chalata hai aur koi card nahi banata, isliye uski script 200 maangti hai aur check karti hai ki token field wapas aaya. Method ek hai, contract alag hai, expected code alag hai.

### Fail ka message field batata hai

Pass ka matlab dono facts mile, jab dono lines likhi hon. Fail ka matlab kam se kam ek fact alag hai. Status 200 ho aur name Asha ho to pehli line pass rehti hai aur `eql` fail hota hai. Message expected Meera aur actual Asha likhta hai. Sirf shabd fail developer ko path nahi deta. `pm.test` ka pehla argument wahi naam hai jo report mein dikhega, isliye use `status is 200` jaisa rakho, desk-cards jaisa nahi rakhte.

Har `pm.expect` ko apne `pm.test` ke andar likho, taaki fail usi naam se dikhe. `pm.test` ke bahar wala expect bhi chalta hai, par uska fail ek script error banta hai, naam wala test result nahi, aur uske baad ki lines ruk jaati hain. Is page ki dono lines isliye apne-apne `pm.test` mein hain.

| | Test script | Collection name |
| --- | --- | --- |
| Kya hai | Response pe status aur field ka check | Requests ki list ka title |
| Syntax | `pm.test` aur `pm.expect(...).to.eql` | desk-cards |
| Kab use karo | Jab jawab sahi hai ya nahi yeh poochna ho | Jab list ko dhoondhna ho |
| Speed ya memory | Do compare, usi response pe | Ek string, check nahi |
| Common pitfall | Sirf status 200 ko pass kehna | Title ko expected name maan lena |

Check ke liye script chuno, kyunki woh status aur field dono dekhti hai. Collection ka naam sirf list ko bulata hai.

## Example

Yeh script is chapter ka main example hai. Pehli line status 200 maangti hai. Doosri line name Meera maangti hai.

```js
pm.test("status is 200", function () {
  pm.response.to.have.status(200);
});
pm.test("name is Meera", function () {
  pm.expect(pm.response.json().name).to.eql("Meera");
});
```

Neeche ka result sample hai, aur yeh page kisi server ko call nahi karti. Body mein name Asha hai aur status 200 hai.

```json
{
  "name": "Asha",
  "fee": 40
}
```

```output
status is 200 passed
name is Meera failed: AssertionError: expected 'Asha' to deeply equal 'Meera'
```

`pm.response.to.have.status(200)` pass hota hai, kyunki number 200 hai. `to.eql("Meera")` fail hota hai, kyunki Asha Meera nahi hai. Collection ka title is script mein hai hi nahi. Fee 40 is fail ko nahi rokta, kyunki expect sirf `name` padhta hai. Name Meera ho aur status 200 ho to dono lines pass hoti hain.

Usi folder ki create request yeh script rakhti hai. Woh 201 maangti hai, `Location` header check karti hai, aur upar wali read request ke liye id save kar deti hai.

```js
pm.test("status is 201", function () {
  pm.response.to.have.status(201);
});
pm.test("location points at the new card", function () {
  pm.expect(pm.response.headers.get("Location")).to.eql("/cards/1");
});
pm.collectionVariables.set("cardId", pm.response.json().id);
```

Sample create response pe, `Location: /cards/1` ke saath `{"id": 1, "name": "Meera", "fee": 40, "state": "draft"}`, dono tests pass hote hain aur `cardId` 1 ban jaata hai. Agar API us create pe 200 deti to pehla test fail hota, chahe body sahi dikhe, kyunki is contract pe resource banana 201 hai.

Khud try karo. Status 500 ho aur name Meera ho. Kaun si line fail hoti hai, aur title usme kyun nahi aata?

:::answer
`pm.test("status is 200")` fail hota hai, kyunki number 500 hai. Name Meera doosri line ko pass kara sakta hai. Title desk-cards expected value nahi hai. Script response ke facts padhti hai, folder ka naam nahi padhti.
:::

## Common mistakes

- Collection ke naam ko pass maan lena, jab body ka name alag ho.
- Sirf status 200 check karna aur `pm.expect` chhod dena.
- Create pe 200 maangna. Resource banana 201 hai, isliye create script 201 maangti hai aur id save karti hai.
- Expected naam title se copy karna, script mein likhne ki jagah.
- `pm.response.json()` ko tab chalana jab body JSON hi na ho, aur use naam ki galti kehna.
- Meera aur meera ko same maan lena. `eql` exact value maangta hai.

## Summary

- **Script.** Postman test request ke response pe chalti hai, Post-response tab mein.
- **Status.** `pm.test` exact number maangta hai: read aur login pe 200, create pe 201, aur report mein apna naam dikhata hai.
- **Name.** `pm.expect(...name).to.eql("Meera")` field ko Meera se milata hai.
- **Asha.** Status 200 ke saath name Asha expect ko fail karta hai.
- **Title nahi.** Collection ka naam expected value nahi hai. Woh list ko bulata hai.

Agla chapter REST Assured hai. Wahan yahi status aur name Java chain `given`, `when`, aur `then` se likhe jaate hain.

## Practice

1. Read script status aur name ko kaise check karti hai, aur create script usse kaise alag hai?

:::answer
`pm.test("status is 200")` ke andar `pm.response.to.have.status(200)` number maangta hai. `pm.expect(pm.response.json().name).to.eql("Meera")` JSON name ko Meera se milata hai. Dono request ki script hain. Collection ka title in calls mein nahi aata. Create script 200 ke bajaye 201 maangti hai, `Location` header check karti hai, aur lauti hui id ko `pm.collectionVariables.set("cardId", ...)` se aage wali read ke liye save kar deti hai.
:::

2. Status 200 hai aur name Asha hai. Kaun si line pass hoti hai, aur kaun si fail?

:::answer
Status wali `pm.test` pass hoti hai. `to.eql("Meera")` fail hoti hai, kyunki Asha Meera nahi hai. Message expected Meera aur actual Asha dikhata hai. Sirf status wala test is bug ko green chhod deta.
:::

## Interview Q&A

:::qa
Postman test kya check karta hai?
---
Postman test woh JavaScript hai jo request ke response pe status aur ek field check karti hai. `pm.test` status 200 maangta hai. `pm.expect(pm.response.json().name).to.eql("Meera")` name ko Meera se milata hai. Collection ka naam us check mein nahi aata. Title list ko bulata hai. Expected value script ke andar likhi hoti hai.
:::

:::qa
Status 200 aur name Asha fail kyun hai?
---
Expected name Meera hai aur actual name Asha hai. `eql` poori value maangta hai, isliye assertion error aata hai. Status wala `pm.test` pass ho sakta hai, kyunki number 200 hai. Sirf status wala check galat naam ko chhupa deta hai. Dono lines Post-response tab mein hon to pehli green doosre bug ko nahi chhupati.
:::

:::qa
`pm.test` ka naam report mein kyun dikhta hai?
---
Pehla argument check ka label hai. Fail hone pe report `status is 200` dikhati hai, desk-cards nahi dikhati. Naam behaviour se rakho, folder ke title se nahi rakhte. `pm.expect` ko apne `pm.test` ke andar likhoge to field ka fail bhi apne label se dikhega. Bahar wali line chalti hai, par uska fail naam wala test result nahi banta.
:::

:::qa
Collection ka naam expected name kyun nahi ban sakta?
---
Collection ka naam badal sakta hai jab aap folder ko saaf karte ho. Body ka name tab bhi Meera hona chahiye. Title ko expected banaoge to rename test ko tod dega, chahe response sahi ho. Expected `eql` ke andar likho. List ka naam alag kaam karta hai. Woh response padhta hi nahi.
:::

:::qa
Create request ki script kya assert karti hai, aur login alag kyun hai?
---
Create `pm.response.to.have.status(201)` se 201 assert karta hai, kyunki naya resource bana hai, `Location` header check karta hai, aur lauti hui id ko read aur delete ke liye `cardId` mein save kar deta hai. Login 200 assert karta hai, kyunki woh action chalata hai aur card banaye bina token deta hai. Dono cases mein method `POST` hai; code contract tay karta hai.
:::

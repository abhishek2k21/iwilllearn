---
title: "Document aur embed"
slug: mongodb-documents
section: nosql-kafka
description: "Chhota menu document ke andar rehta hai. Shared city alag collection mein rehti hai aur id se judti hai."
tags: ["mongodb", "document", "embed"]
code: none
template: concept
interview:
  prompt: "A restaurant document embeds its menu, but city names are shared by 10,000 restaurants and order history keeps growing inside the user document. In 90 seconds: embed or reference, and why?"
  junior: "Embedding is always faster because one query gets everything, so I will embed menu, city, and full order history in the document. MongoDB documents can grow as needed."
  senior: "Embed what belongs only to the parent and is read with it: a 2-item menu returns in one findOne with no second read. Reference what is shared: cityId points to one cities document, so a rename changes 1 place instead of 10,000 copies that can disagree. Unbounded arrays are the trap; pushing every order into the user document grows toward the 16 MB limit and rewrites a huge document per order, so history goes to its own collection. The rule is access pattern and growth, not document versus join ideology."
---

## Why it matters

Restaurant screen ko naam, menu, aur prices ek saath chahiye hote hain. Agar menu kisi alag collection mein ho to screen ko do reads karni padengi, aur agar shehar ka naam har restaurant mein copy kar dein to city rename karne par sau documents badalne padenge. Embed aur reference ka faisla isi trade-off ko solve karta hai. Interviews mein poocha jaata hai ki array kab document ke andar rahe aur ID kab bahar jaaye, aur asli kaam mein chhota menu usi restaurant document ke andar rehta hai jab woh sirf usi restaurant ka ho.

## Definition

Ek analogy se shuru karte hain: thali ke saath papad usi plate mein aata hai kyunki woh sirf usi thali ka hai, par paani ka jug poori table share karti hai, isliye woh alag rakha hai. Embed papad hai, reference jug hai. Jo cheez sirf ek parent ki hai woh andar, jo sabki shared hai woh bahar id se judi.

*Embed* ka matlab hai related data ko usi document ke andar rakhna, jabki *reference* ka matlab hai shared data ko alag document mein rakh kar ID se point karna. Annapurna ka menu (idli 40 aur dosa 70) embedded hai kyunki woh sirf usi restaurant ka hai, jabki shehar `pune` ek ID se referenced hai kyunki kai restaurants ek hi shehar share karte hain.

Chhote example se samjhein: `menu` array restaurant document ke andar rehta hai, jabki `cityId` sirf `"pune"` rakhta hai aur shehar ka poora record `cities` collection mein hota hai.

## How it works

### Ek document, ek screen

`mongosh` mein `restaurants` collection par `insertOne` ek document likhta hai jahan aap khud `_id: "r1"`, string `name`, aur `{ name, price }` objects wala `menu` array de sakte hain. `findOne({ _id: "r1" })` poora document ek hi read mein laata hai, isliye screen ko dosa ki price ke liye doosri query nahi karni padti.

Embed tab sabse sahi rehta hai jab array chhota ho, sirf usi parent ka ho, aur aap use hamesha parent ke saath hi padhte hon—jaise idli bina Annapurna ke nahi bikti. Agar array lagatar badhta rahe, jaise har order ki poori history, to document bahut bhari ho jaata hai aur har read par poora bhari payload uthana padta hai.

### Shared fact id se judta hai

Shehar ka naam kai restaurants share karte hain. Use har document mein copy karenge to `Pune` ko `Pune City` karne mein sau updates lagenge, jabki `cityId: "pune"` rakhne par `cities` collection mein `{ _id: "pune", name: "Pune" }` ek hi baar rehta hai aur rename sirf ek document badalta hai. Jab screen ko shehar ka naam dikhana ho tab doosri read use le aati hai.

Reference sirf tab khalta hai jab har screen ko woh doosri read chahiye ho aur ID kabhi na badle—menu ke liye yeh kharch zyada hai, par shehar ke liye kam. Dono faisle ek hi niyam se aate hain: jo data sirf ek parent ka hai use andar embed karein, aur jo kai parents mein shared hai use ID se reference karein.

### Array ki had

MongoDB document ki size limit `16 MB` hoti hai. Do items wala chhota menu is had ke aas-paas bhi nahi aata, par agar aap har user click ko usi document mein push karne lagein to limit bhar sakti hai—lambi event lists ke liye wide-column ya alag collection behtar hai. Yahan do items ka menu aasani se embed hota hai.

`findOne` ka doosra argument projection hota hai, jaise `{ "menu.price": 1, name: 1 }` sirf wahi fields laata hai—jise hum agle chapter mein detail mein dekhenge. Menu embed hone ke baad aap ek hi read mein uski prices nikaal sakte hain.

| | Embed | Reference |
| --- | --- | --- |
| Kya hai | Fact usi document ke andar | Fact alag document, id se juda |
| Syntax | `menu: [{ name, price }]` | `cityId: "pune"` |
| Kab use karo | Chhota, isi parent ka | Kai parents ka shared fact |
| Speed ya memory | Ek read, document mota ho sakta hai | Do reads, ek jagah update |
| Common pitfall | Lambi history push karna | Menu ko id bana dena |

Kaun sa chunein? Menu ko embed karein kyunki woh chhota hai aur sirf isi restaurant ka hai, aur city ko ID se reference karein kyunki kai restaurants use share karte hain.

Screen ka code bhi isi split ko follow karta hai: restaurant page ek baar `findOne` chala kar menu array dikhata hai, aur shehar ke naam ke liye doosri query tabhi chalata hai jab header mein naam dikhana ho. Order history ko is document mein na rakhein—har naya order ek alag document hota hai jisme restaurant ID ka reference hota hai, aur lambi ingredients recipe bhi bahar hi rakhein taaki har read bhari na ho.

### Failure modes aur bachaav

Pehla failure hai unbounded array: har order ya comment usi document mein push karte raho, to document mota hota jaata hai. Hisab dekho: ek comment lagbhag 200 bytes ka ho to 1,00,000 comments 200 x 1,00,000 = 2,00,00,000 bytes, yani lagbhag 19 MB — 16 MB ki had se upar, aur write fail ho jaayega. Had se pehle hi har read poora bhari document uthayegi. Bachaav hai badi hoti list ko alag collection mein rakhna aur parent ki id se jodna; andar sirf chhota, bandha hua hissa rakho, jaise pehle 3 comments.

Doosra failure hai reference ka orphan: MongoDB mein foreign key nahi hoti, isliye `cityId: "pune"` likh sakte ho jab `cities` mein woh document hai hi nahi, aur city delete karne par restaurant ka reference latka reh jaata hai. Bachaav code mein hai: likhte waqt check karo, ya delete ko roko, kyunki database khud nahi rokega.

Teesra failure hai har jagah `$lookup` se join karna. Join mumkin hai, par woh mehnga hai aur roz ki screen par lage to design ka sanket hai ki kuch embed hona chahiye tha, ya ek chhota sa duplicate field, jaise `cityName` ki copy, jaan-boojh kar rakhna chahiye tha — copy ke saath rename ka kharcha samajh kar. MongoDB mein multi-document transaction bhi hai, par woh relational transaction jitna sasta aur aam nahi hai; design aisa rakho ki ek document ka update hi kaafi ho, kyunki ek document ka update atomic hota hai.

## Example

Pehle socho: dosa ki price ek read mein aani chahiye ya do mein.

```javascript
db.restaurants.insertOne({
  _id: "r1",
  name: "Annapurna",
  cityId: "pune",
  menu: [
    { name: "idli", price: 40 },
    { name: "dosa", price: 70 }
  ]
})
db.restaurants.findOne({ _id: "r1" })
```

Sample:

```output
{
  _id: "r1",
  name: "Annapurna",
  cityId: "pune",
  menu: [
    { name: "idli", price: 40 },
    { name: "dosa", price: 70 }
  ]
}
```

Shehar alag collection mein ek baar hai.

```javascript
db.cities.insertOne({ _id: "pune", name: "Pune" })
db.cities.findOne({ _id: "pune" })
```

```output
{ _id: "pune", name: "Pune" }
```

Pehli query menu ke saath restaurant laati hai. Dosa 70 usi document mein hai. Doosri query shehar ka naam laati hai. `cityId` dono ko jodti hai. Shehar ka naam restaurant document mein copy nahi hua.

Khud try karo. Sau restaurants ka shehar `Pune` se `Pune City` karna ho, to kitne documents badalte hain?

:::answer
Ek. `cities` mein `_id: "pune"` ka `name` badalta hai. Restaurants ke paas sirf `cityId` hai, naam nahi. Agar naam har restaurant mein copy hota, to sau documents badalte.
:::

## Common mistakes

- Shehar ka naam har restaurant document mein copy kar dena.
- Do item ka menu alag collection bana dena aur har screen par do reads lena.
- Har click ko usi restaurant document mein `push` karte rehna.
- `cityId` rakhna aur phir bhi naam copy karna.
- Embed ko tab chunna jab array hazaar orders ki history ho.

## Summary

- **Embed.** Chhota menu usi restaurant document ke andar rehta hai.
- **Ek read.** `findOne` dosa ki price 70 usi document se laata hai.
- **Reference.** `cityId` sirf `"pune"` hai. Naam `cities` mein ek baar hai.
- **Rename.** Shehar ka naam ek document badalta hai, sau nahi.
- **Had.** 16 MB se pehle hi lambi history ko alag rakho.

Agla chapter Filter aur projection hai, jahan Pune ke orders ka sum 110 banega aur chef client tak nahi jaayega.

## Practice

1. Ek blog post par comments aate rehte hain, hazaaron tak ja sakte hain. Author ka naam kai posts mein aata hai. Kya embed karoge aur kya reference?

:::answer
Comments alag collection mein, har comment par `postId` ke saath, kyunki list bina had ke badhti hai aur post document 16 MB ki taraf badhega. Author reference hoga `authorId` se, kyunki naam kai posts share karte hain aur badalne par ek jagah badalna chahiye. Post ke andar sirf title, body aur tags embed rahenge.
:::

2. Ek comment 200 bytes ka hai. Ek post par 50,000 comments embed karne se document kitna bada hoga, aur kya hoga?

:::answer
200 x 50,000 = 1,00,00,000 bytes, lagbhag 9.5 MB. Had 16 MB hai, isliye write abhi chalega, par har read 9.5 MB uthayegi aur list badhti rahi to had paar karke write fail hoga. Comments alag collection mein rakho.
:::

## Interview Q&A

:::qa
Embed aur reference mein farak kya hai?
---
Embed fact ko usi document ke andar rakhta hai. Annapurna ka menu array wahi hai. Reference shared fact ko alag document mein rakhta hai aur id se point karta hai. cityId pune hai, aur naam cities mein ek baar hai. Chhota aur isi parent ka fact embed hota hai. Kai parents ka fact reference hota hai.
:::

:::qa
Menu ko alag collection kyun nahi banaya?
---
Menu do items ka hai aur sirf isi restaurant ka hai. Screen use hamesha restaurant ke saath padhti hai. Alag collection har screen par doosri read lagati hai. Embed ek findOne mein naam aur prices de deta hai.
:::

:::qa
Document kitna bada ho sakta hai?
---
MongoDB ki had 16 MB hai. Do item ka menu uske kareeb nahi hai. Had tab matter karti hai jab aap har event usi document mein push karte ho. Lambi history alag collection ya wide-column maangti hai.
:::

:::qa
Rename par kaun sa design jeetta hai?
---
Reference. cities mein ek name badalta hai. Restaurants ke paas sirf cityId rehti hai. Embed ya copy mein wahi naam har document mein hota, aur rename un sab ko likhta. Shared fact ke liye id rakho.
:::

**Interview mein bolo:** "Jo data chhota hai, sirf ek parent ka hai aur hamesha parent ke saath padha jaata hai, use main embed karta hoon; jo shared hai ya bina had ke badhta hai, use id se reference karta hoon, kyunki document ki had 16 MB hai."

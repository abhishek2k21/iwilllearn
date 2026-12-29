---
title: "Load Scenarios"
slug: scenarios
section: performance-testing
description: "Scenario ek path hai jo chune hue count pe chalta hai. Path same rehta hai. Count sawal badalta hai. 10, 50, 100, aur 20 lesson numbers hain."
tags: ["scenario", "load", "soak"]
code: none
template: concept
interview:
  prompt: "One load test at 50 users passes, but launch day expects a spike. In 90 seconds: how do load, stress, soak, and spike scenarios differ on the same path?"
  junior: "We will run load test with maximum users we expect. If it passes at peak load, all other scenarios will also pass."
  senior: "The path stays the same and the count question changes: load checks expected traffic, stress pushes past the limit to find breaking behaviour, soak holds moderate load for hours to expose leaks, spike jumps suddenly to test autoscaling and queues. Numbers like 10, 50, 100 users are scenario settings tied to a forecast, not magic. Passing at peak for five minutes says nothing about a four-hour soak, so each scenario earns its own run."
---

## Why it matters

Scenario ek tay sawaal ko chuni hui volume pe poochhne jaisa hota hai: wahi sadak, pehle das car ke saath, phir sau ke saath. Sadak aur volume dono saath badal do, to kisi ko nahi pata chalega ki jam kis badlaav se hua.

Agar aap path aur count ek saath badal do, result yeh nahi kehta ki dheere kaun si change ki wajah se aaya. Checkout 10 pe aur search 100 pe do alag sawal hain, aur unhe ek scenario keh doge to report mix ho jaati hai. Interviewer poochta hai ki scenario kya hai, aur count badalne se sawal kyun badalta hai jab path wahi ho. Asli job mein ek scenario file ek path rakhti hai aur count ko alag line pe likhti hai, taaki review sirf size badle, destination nahi. Is page ke counts lesson numbers hain, kisi company ka measured traffic nahi.

## Definition

Scenario ek path hai jo ek chune hue count pe, chuni hui duration ke liye, ramp aur think time ke saath chalta hai. Is lesson mein path wahi rehta hai. Count sawal ko badalta hai. Asli scenario paths ko mix bhi kar sakta hai, jaise zyada search aur kuch checkout; tab mix bhi scenario ka hissa hai. English mein ise scenario kehte hain. Path woh request hai, jaise checkout. Count woh scripts hain jo wahi path chalate hain.

Chhota example: checkout 10 pe, 50 pe, aur 100 pe, har line ke saath word `lesson`. Soak wahi path 20 pe pakadta hai. 10, 50, 100, aur 20 lesson numbers hain. Yeh measurement nahi hai.

## How it works

### Path same kyun rehta hai

Path scenario ki identity hai. Checkout ka matlab cart se order tak ki request hai. Search ka matlab doosri request hai. Agar aap dono ko ek naam de do, to dheera result yeh nahi bata payega ki kaun sa path wait kar raha tha. Isliye lesson path ko checkout pe rokta hai. Count badalta hai, path nahi. Yeh rule isliye hai kyunki aap ek waqt pe ek sawal padhna chahte ho. Do changes ek saath hon to aap cause nahi keh sakte. Aap sirf itna keh sakte ho ki kuch badla. Interview mein yeh line kaafi hai: the path stays, the count changes the question.

### Count sawal badalta hai

10 scripts ka checkout aur 100 scripts ka checkout same path hai, alag sawal hai. Chhota count yeh dekhta hai ki path chal bhi raha hai ya nahi. Bada count yeh dekhta hai ki wahi path expected size pe limit ke andar hai ya nahi. Is lesson mein teeno counts 10, 50, aur 100 hain, aur har line pe word `lesson` hai. Yeh kisi run ki table nahi hai. Yeh kisi company ka peak nahi hai. Label isliye har line pe hai kyunki reader sirf number yaad rakhta hai. Word lesson us yaad ko measurement banne se rokta hai. Aap 10 ko "the site has 10 users" nahi kehte. Aap kehte ho checkout at 10, lesson.

### Soak wahi path, ek count

Soak naya path nahi hai. Soak wahi checkout hai, count 20 pe ruka hua. Count climb nahi karta. Sawal time ka hai, size ka nahi. Soak ki line `soak checkout 20` path ko wahi rakhti hai aur count ko ek hi number pe rakhti hai. 20 bhi lesson number hai. Soak ki line pe duration bhi chahiye; sirf `soak checkout 20` yeh nahi kehta ki kitni der. 20 tak ramp karke phir hold karna ab bhi soak hai; poori der climb karte rehna doosra scenario hai. Naam alag rakho. Path alag mat karo jab tak aap jaan boojh kar naya sawal na likho.

### Lesson word usi line pe

Word `lesson` footnote mein nahi hai. Woh usi line pe hai jis pe count hai. Footnote copy karte waqt gir jaati hai. Koi ek line slide pe chipka de, `checkout 100`, aur 100 measured peak ban jaaye. Usi line pe lesson ho to copy ke saath label bhi jaata hai. Isliye teen lines aur soak line, chaaron pe label hai, soak pe word soak bhi hai taaki time wala sawal size wale sawal se alag dikhe. 20 ko 100 ke beech ka step mat samajhna. Soak climb nahi karta. 10, 50, aur 100 size badalte hain. 20 ek count pe rukta hai. Charon numbers lesson assumptions hain. Tool ne inhe produce nahi kiya.

| | Same path, new count | New path and new count |
| --- | --- | --- |
| Kya hai | Ek scenario, size badla | Do changes ek saath |
| Syntax | `checkout 10 lesson` | `checkout` phir `search` |
| Kab use karo | Size ka asar dekhna ho | Naya path alag sawal ho |
| Speed ya memory | Ek request shape, naya count | Do shapes, compare mushkil |
| Common pitfall | 10, 50, 100 ko measured peak keh dena | Dono changes ko ek cause keh dena |

Same path aur naya count chuno jab aap size ka sawal padh rahe ho, kyunki tab sirf count badla hai aur path pehle jaisa hai.

Is page ke 10, 50, 100, aur 20 lesson assumptions hain. Inhe kisi company ke sale day ka number mat banao.

## Example

Neeche wali lines ek lesson sample hain. Teesri line ka count kya hai, yeh guess karo.

```output
checkout 10 lesson
checkout 50 lesson
checkout 100 lesson
soak checkout 20 lesson
```

Path pehli teen lines pe `checkout` hai. Count 10, phir 50, phir 100 hai. Word `lesson` har line pe hai. 10, 50, aur 100 lesson numbers hain, measurement nahi. Path same hai aur count sawal badalta hai. Chauthi line soak kehti hai, path checkout hai, count 20 hai. Count climb nahi kar raha. 20 bhi lesson number hai. Yeh label hai ki same path ek count pe held hai.

Khud try karo. Checkout ko 50 pe hi rakho aur word lesson hata do. Line padhne wala kya galat samajh sakta hai?

:::answer
Line `checkout 50` ban jaati hai. Path aur count to hain, par label lesson nahi hai. Reader 50 ko measured traffic samajh sakta hai. Is page pe 50 lesson number hai. Word lesson hataane se number measurement jaisa dikhne lagta hai.
:::

## Common mistakes

- Path aur count ek saath badal dena, phir ek cause bata dena.
- 10, 50, aur 100 ko kisi company ka peak keh dena. Yeh lesson numbers hain.
- Har line se word lesson hata dena. Number akela measurement jaisa dikhta hai.
- Soak line bina duration ke likhna, ya hold ki jagah poori der climb karte rehna.
- Checkout aur search ko bina mix likhe mila dena, taaki result path ka naam na de sake.

## Summary

- **Scenario.** Ek path, ek chuna hua count. Path identity hai. Count sawal ka size hai.
- **Same path.** Checkout 10, 50, aur 100 pe wahi path hai. Sirf count badla hai.
- **Lesson label.** Har line pe `lesson` hai. 10, 50, 100, aur 20 measured result nahi hain.
- **Soak.** Wahi checkout, count 20 pe ruka hua. Count climb nahi karta.
- **One change.** Ek waqt pe ek change padho. Do changes ko ek cause mat kaho.

Agla chapter Reading a Result Table hai. Wahan aap samples, errors, aur p95 ko lesson row ki tarah padhoge, average ko tail mat samajhna.

## Practice

1. Checkout 10 aur checkout 100 same path kyun hain, aur sawal alag kyun hai?

:::answer
Path dono mein checkout hai, isliye scenario ki identity same hai. Count 10 se 100 ho gaya, isliye sawal ka size badal gaya. 10 aur 100 lesson numbers hain, measurement nahi. Word lesson har line pe isi liye hai taaki number live traffic na ban jaye.
:::

2. `soak checkout 20` mein count climb kyun nahi karta?

:::answer
Soak wahi path ko ek count pe pakadta hai. Sawal time ka hai, size badalne ka nahi. 20 lesson number hai. Agar count 10 se 100 tak badle, to woh naya scenario ban jaata hai. Line sirf label hai.
:::

## Interview Q&A

:::qa
Scenario kya hota hai?
---
Scenario ek path hai jo ek chune hue count pe chalta hai. Path same rehta hai, jaise checkout. Count sawal ko badalta hai. Is lesson mein checkout 10, 50, aur 100 pe hai, har line pe word lesson ke saath. Yeh numbers lesson assumptions hain. Yeh kisi company ka measured traffic nahi hai.
:::

:::qa
Path aur count ek saath kyun nahi badalte?
---
Do changes ek saath hon to result yeh nahi kehta ki dheera kis change ki wajah se aaya. Aap sirf itna keh sakte ho ki kuch badla. Same path rakhoge to count hi naya sawal hai. Naya path alag scenario hai, aur use alag naam chahiye. Ek waqt pe ek sawal padho.
:::

:::qa
10, 50, aur 100 ko peak kyun nahi kehte?
---
Teeno lesson numbers hain. Kisi company ka traffic measure hoke yeh numbers nahi bane. Word lesson har line pe hai taaki number akela measurement na lage. Jab team real target de, tab count badalta hai. Tab tak aap kehte ho checkout at this count, lesson.
:::

:::qa
Soak scenario load scenario se kaise alag hai?
---
Load wale teen lines count badalti hain: 10, 50, aur 100. Soak ek hi count hold karta hai, is lesson mein ramp ke baad 20, likhi hui duration ke liye, aur path wahi checkout hai. Sawal time ka hai. Is page pe lamba run nahi hota. Line `soak checkout 20` sirf woh label print karti hai.
:::

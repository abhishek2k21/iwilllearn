---
title: "Lambda"
slug: lambda
section: aws
description: "Lambda event pe function chalata hai. Timeout 10 aur memory 256 lesson choices hain. Role ARN sample placeholder hai."
tags: ["lambda", "aws", "serverless"]
code: none
template: concept
interview:
  prompt: "An image-processing Lambda times out on big files, cold starts hurt p99, and one noisy function starves the others. In 90 seconds: what limits and settings do you use?"
  junior: "Lambda scales automatically and we pay per request, so I will increase memory and timeout. For cold starts we can ping the function every few minutes to keep it warm."
  senior: "Timeout caps at 15 minutes, so long jobs move to a queue plus workers, with SQS visibility timeout above the function timeout or messages reappear mid-work. Memory 128 MB to 10 GB also scales CPU, so raising memory can cut duration and sometimes total cost. Provisioned concurrency pre-warms environments for p99 but bills around the clock, while reserved concurrency caps one function and guarantees its share of the shared regional quota, protecting neighbours. Events can arrive twice, so the handler must be idempotent, Secrets come from the execution role, never hardcoded."
---

## Why it matters

Har chhoti event-based call ke liye EC2 instance 24/7 chalu rakhoge to bekaar ka bill banta rahega, aur agar Lambda ka timeout bahut chhota rakhoge to lamba kaam beech mein hi kat jayega. Production mein Lambda function sirf event aane par chalta hai, aur uske IAM role ko sirf logs aur zaroori APIs ki permission di jaati hai. Interviewer aksar handler, timeout, memory-to-CPU scaling, aur IAM role ke baare mein poochta hai.

## Definition

Ek analogy se shuru karte hain: Lambda apni gaadi khareed kar khadi rakhna nahi hai, taxi bulana hai — call aayi, taxi aayi, kaam khatm to taxi chali gayi. Event woh call hai, aur bill sirf safar ka banta hai, khadi gaadi ka nahi.

**AWS Lambda** ek serverless compute service hai jo event aane par aapka code chalaati hai, bina aapko koi server provision ya patch kiye. AWS runtime environment manage karta hai, aur aap sirf **handler** likhte ho—woh entry-point function jo event aate hi execute hota hai.

Neeche diye gaye chhote example mein `FunctionName` `demo-order-hook` hai, `Runtime` `nodejs20.x` hai, aur `Handler` `index.handler` hai (yaani `index` file ka `handler` export). `Timeout` (`10` seconds) aur `MemorySize` (`256` MB) seekhne ke liye safe defaults hain, aur `Role` ARN isliye nahi diya gaya kyunki usme aapki account ID hoti hai.

## How it works

### Event aata hai, handler chalta hai

Jab bhi koi trigger fire hota hai—jaise API Gateway HTTP request, SQS queue message, ya S3 event—Lambda aapka handler invoke karta hai. Function configuration ko event payload se alag rakhne ka fayda yeh hai ki ek hi function alag-alag triggers handle kar sakta hai, bas file aur export ka naam `Handler` (`index.handler`) se match hona chahiye. Supported runtimes aur fields aap [Lambda guide](https://docs.aws.amazon.com/lambda/latest/dg/welcome.html) mein dekh sakte ho.

EC2 ki tarah aap Lambda machine par SSH nahi karte, aur AWS purane runtimes ko time ke saath retire karta hai isliye version lifecycle docs mein check karte rehna chahiye. Jab pehli baar naya environment spin up hota hai to **cold start** lagta hai, jise kam rakhne ke liye deployment package chhota rakho.

### Timeout, memory, aur idempotency

`Timeout: 10` ka matlab hai ki ek invocation zyada se zyada 10 seconds chal sakti hai, aur `MemorySize: 256` function ko 256 MB RAM deta hai—Lambda mein memory badhane par CPU power bhi proportionally badhti hai. Yeh numbers sirf starting bounds hain; deploy karne ke baad CloudWatch Logs aapko actual billed duration dikhayega.

Kyunki queues aur async triggers error ke baad ek hi event dobara bhej sakte hain, isliye aapka handler **idempotent** hona chahiye taaki same `orderId` do baar aane par customer se double charge na ho.

### Role field aur secrets

Har Lambda function ko CloudWatch Logs likhne ya kisi aur AWS service ko call karne ke liye ek execution **IAM role** chahiye hota hai. Kyunki role ARN mein account ID hoti hai, isliye sample mein `Role` chhoda gaya hai; apne account mein shuruat mein sirf basic log-writing permission do aur S3 ya database access tabhi jodo jab sach mein zaroorat ho.

`stage=demo` jaise non-sensitive values aap environment variables mein rakh sakte ho, lekin API tokens ya passwords hamesha Secrets Manager ya Parameter Store mein rakho. Agar event mein personal customer data ho to poora event kabhi logs mein print mat karo.

| | Lambda | EC2 |
| --- | --- | --- |
| Kya hai | Event pe function, server aap manage nahi karte | Virtual machine jo aap start karte ho |
| Syntax | Runtime, handler, timeout, memory | AMI, instance type, count |
| Kab use karo | Chhoti call jo event pe aaye | Jab machine pe lambi process chahiye |
| Speed ya memory | Memory size CPU ke saath badalti hai | Type size fixed rehti hai jab tak badlo |
| Common pitfall | Role ARN mein account id chipka dena | Running instance bhool kar bill |

Chhoti event call ke liye Lambda choose karo, kyunki aap server patch nahi karte, aur role ki permission chhoti rakhte ho.

### Paanch fields, teen missing

Sample config mein `FunctionName`, `Runtime`, `Handler`, `Timeout`, aur `MemorySize` diye gaye hain, jabki `Role`, VPC config, aur `Environment` bahar rakhe gaye hain taaki aap pehle event-aur-limits model samajh sako. Real setup mein pehle ek chhota handler likho jo order ID log kare, phir logs-only role aur trigger attach karo, aur Lambda ko VPC mein tabhi daalo jab use kisi private database se connect hona ho.

### Cold starts, concurrency, aur 15 minute ki deewaar

Jab event aata hai aur koi warm environment khaali nahi hota, Lambda ek naya banata hai: woh aapka package download karta hai, runtime start karta hai, aur handler ke bahar ka init code chalata hai. Woh extra latency hi **cold start** hai. Chhote packages, kam dependencies, aur lazy loading use chhota rakhte hain; **provisioned concurrency** tay sankhya mein environments ko pre-warmed rakhta hai, events aayein ya na aayein steady hourly cost par.

Concurrency matlab kitne environments ek saath chalte hain, aur woh shared hoti hai. Aapke account ki regional concurrency quota hoti hai — aksar default 1,000, lekin apni check karo, kyunki naye accounts kam se shuru ho sakte hain. Ek bhaagta hua function poori quota kha sakta hai aur account ke baaki har function ko throttle kar sakta hai. **Reserved concurrency** ek function ko cap karti hai aur use woh hissa guarantee karti hai; use noisy ya recursive functions par lagao taaki woh baakiyon ko bhooka na rakhein. Provisioned concurrency alag hai: woh pre-warm karti hai, reserved sirf limit aur guarantee karti hai.

Limits design ko shape dete hain. Timeout zyada se zyada **15 minute** (900 seconds) hota hai, isliye lambe jobs queue-plus-worker design ya container task mein jaate hain, ek invocation mein nahi. 128 MB se 10 GB tak memory CPU ko bhi proportionally badhati hai, isliye CPU-bound function aksar zyada memory par tez aur per run sasta padta hai — measure karo, andaaza mat lagao. Jab SQS Lambda ko trigger kare, to queue ka **visibility timeout** function timeout ka kam se kam chhah guna rakho, taaki message dobara dikh kar do baar process na ho jab pehli koshish abhi chal rahi ho; aur handler ko idempotent rakho, kyunki retries phir bhi hote hain.

Cost, assumed rates $0.20 per million requests aur $0.0000166667 per GB-second ke saath (current pricing check karna): 256 MB par 200 ms ki ek million runs 1,000,000 × 0.25 × 0.2 = 50,000 GB-seconds leti hain, lagbhag $0.83 aur requests ke $0.20 — kul lagbhag $1.03. Trap Lambda khud nahi hai; woh CloudWatch Logs ingestion hai assume kiye $0.50 per GB par, jahan har event ko poora log karna compute se zyada mehnga pad sakta hai.

**Asli job mein:** aap API Gateway, S3, aur SQS triggers ko functions se jodoge, CloudWatch mein throttles aur duration dekhoge, aur poore events log kiye bina logs ko useful rakhoge.

## Example

Neeche ki config `nodejs20.x` par `demo-order-hook` define karti hai, 10 second timeout aur 256 MB memory ke saath. Yeh numbers shuruaati bounds hain, measured production values nahi.

```json lambda.json
{
  "FunctionName": "demo-order-hook",
  "Runtime": "nodejs20.x",
  "Handler": "index.handler",
  "Timeout": 10,
  "MemorySize": 256
}
```

Function ko execution role ke saath banao, phir demo event se invoke karo. Role ARN mein account ID `123456789012` clearly-sample placeholder hai.

```sh
aws lambda create-function --cli-input-json file://lambda.json \
  --role arn:aws:iam::123456789012:role/demo-order-hook-role \
  --zip-file fileb://function.zip
aws lambda invoke --function-name demo-order-hook \
  --payload '{"orderId":"demo-1001"}' response.json
cat response.json
```

Pehle result ka andaaza lagao, phir sample output padho. Neeche ka output invoke response ke shape ka sample hai.

```output
{"StatusCode": 200, "ExecutedVersion": "$LATEST"}
{"ok": true, "orderId": "demo-1001"}
```

`StatusCode: 200` ka matlab hai invoke call khud safal hui; doosri line woh hai jo handler ne return kiya. Handler error par bhi invoke API HTTP 200 deta hai `FunctionError` field ke saath, isliye sirf status code par bharosa karne ki jagah woh field check karo.

Khud try karo: SQS-triggered function ka timeout 30 seconds hai aur queue ka visibility timeout bhi 30 seconds hai. Kya galat hoga?

:::answer
Slow run abhi process kar hi raha hoga jab message dobara visible ho jayega, isliye doosri invocation wahi message utha legi aur kaam do baar hoga. Visibility timeout function timeout ka kam se kam chhah guna rakho — yahan 180 seconds — aur jo retries phir bhi hon unke liye handler ko idempotent rakho.
:::

## Common mistakes

- 30 minute ke job ko ek Lambda invocation design karna. Timeout 15 minute par rukta hai; kaam baanto ya container task use karo.
- Recursive ya noisy function par reserved concurrency na rakhna. Woh account quota kha kar baaki sab ko throttle kar sakta hai.
- SQS visibility timeout ko function timeout ke barabar rakhna. Messages processing ke beech dobara dikhte hain aur do baar handle hote hain; kam se kam chhah guna rakho.
- Har run par poora event, personal data samet, log kar dena. IDs aur outcomes log karo; log ingestion compute se zyada mehnga pad sakta hai.
- Yeh maan lena ki zyada memory hamesha zyada mehngi hai. CPU memory ke saath badhta hai, isliye tez run per invocation sasta pad sakta hai — dono measure karo.
- Tokens ko environment variables mein rakhna ya role ko `*:*` dena. Secrets Manager aur least-privilege role use karo.

## Summary

- **Event-driven.** Code tab chalta hai jab event aaye; servers AWS sambhalta hai, handler aap likhte ho.
- **Cold start.** Naya environment latency jodta hai; chhote packages madad karte hain, provisioned concurrency cost par pre-warm karti hai.
- **Concurrency.** Account quota shared hai; reserved concurrency ek function ka hissa cap aur guarantee karti hai.
- **Limits.** Timeout zyada se zyada 15 minute hai, aur memory CPU ko bhi badhati hai, isliye duration measure karke memory tune karo.
- **Retries.** Queues dobara deliver karti hain, isliye handlers idempotent hone chahiye aur SQS visibility timeout function timeout ka kam se kam chhah guna hona chahiye.

Agle course Agile, Scrum and Jira mein aap dekhoge ki team kaam kaise plan karti hai aur tickets kaise aage badhte hain.

## Practice

1. Ek function mahine mein 2 million baar 512 MB par chalta hai, average 100 ms. $0.20 per million requests aur $0.0000166667 per GB-second assume karo. Monthly Lambda cost ka andaaza lagao.

:::answer
GB-seconds: 2,000,000 × 0.5 × 0.1 = 100,000, cost 100,000 × 0.0000166667 ≈ $1.67. Requests: 2 × $0.20 = $0.40. Logs se pehle kul lagbhag $2.07 per month — isliye surprise aam taur par log volume hota hai, compute nahi.
:::

2. Ek function ka bug use loop mein khud ko invoke karata hai aur doosre functions throttle hone lagte hain. Turant wala cap aur design fix batao.

:::answer
Turant looping function par reserved concurrency kam set karo, ya use rokne ke liye zero, taaki account quota bacha rahe. Phir recursion khud theek karo aur throttles aur concurrent executions par alarm lagao taaki agla loop users ke notice karne se pehle aapko page kare.
:::

## Interview Q&A

:::qa
Cold start kya hai, aur use kam kaise karte ho?
---
Jab koi warm environment khaali na ho, Lambda ek naya banata hai — package download karke aur init code chala kar — aur woh pehli request mein latency jod deta hai. Chhote packages aur kam dependencies madad karte hain, aur provisioned concurrency steady cost par environments ko pre-warmed rakhti hai.
:::

:::qa
Reserved aur provisioned concurrency mein farak?
---
Reserved concurrency ek function ko cap karti hai aur use account quota ka woh hissa guarantee karti hai, doosre functions ko usse bachate hue. Provisioned concurrency cold starts se bachne ke liye tay sankhya mein environments pre-warm karti hai, aur events aayein ya na aayein aap unke paise dete ho.
:::

:::qa
Kaun si limits Lambda design ko shape deti hain?
---
Timeout 15 minute par rukta hai, memory 128 MB se 10 GB tak hoti hai CPU ke saath badhte hue, aur account concurrency shared regional quota hai. Lambe jobs queues aur workers mein jaate hain, aur SQS visibility timeout function timeout ka kam se kam chhah guna hona chahiye.
:::


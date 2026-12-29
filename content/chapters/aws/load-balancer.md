---
title: "Load balancer"
slug: load-balancer
section: aws
description: "Load balancer traffic healthy targets tak bhejta hai. /health pe 200 chahiye. Counts lesson choices hain."
tags: ["elb", "aws", "health-check"]
code: none
template: concept
interview:
  prompt: "Users get 503s from your ALB even though instances look running. In 90 seconds: where do you look first, and how do you design the health check so one outage does not empty the target group?"
  junior: "503 means the server is down, so I will restart the instances and check the load balancer listener. Health check should test the database also, so only fully healthy servers get traffic."
  senior: "503 usually means no healthy targets, so I read each target state and reason first, then verify app port, security groups, and that /health returns 200 on the instance itself. The health check stays shallow, process up and responding, because checking a shared database means one DB outage marks every target unhealthy and the ALB fails open anyway. ALB is layer 7 with host and path routing and TLS termination; NLB is layer 4 for raw TCP, static IPs, and lowest latency, so I pick ALB for web apps by default."
---

## Why it matters

Agar users seedha ek instance ke IP par hit karein, to us machine ke down hote hi saara traffic ruk jaata hai—aur agar `/health` endpoint hamesha `200` return kare, to tooti hui app bhi healthy dikhti rehti hai. Production mein users ek load balancer ke DNS naam par aate hain aur `/health` sach bolta hai. Interviewer aksar target group, health check, aur thresholds ke baare mein poochta hai.

## Definition

Ek analogy se shuru karte hain: bank ki reception graahak ko khaali counter par bhejti hai, band counter par kabhi nahi bhejti. Load balancer wahi reception hai: health check batata hai kaun sa counter khula hai, aur traffic sirf healthy targets ko jaata hai.

**Load balancer** incoming traffic ko multiple targets mein distribute karta hai aur kisi bhi unhealthy target ko automatically rotation se hata deta hai. Ek instance ke private IP ki jagah users ek single DNS endpoint se baat karte hain, jiske peeche ek **target group** mein instances registered hote hain.

Neeche diye gaye chhote example mein `Name` `demo-orders-tg` placeholder hai, `Protocol` `HTTP` aur `Port` `80` hai, aur health check `/health` par HTTP `200` expect karta hai. `HealthyThresholdCount` (`2`) aur `UnhealthyThresholdCount` (`2`) seekhne ke defaults hain, aur balancer ARN ya subnet IDs is file mein nahi rakhe gaye hain.

## How it works

### Ek front door

Ek akela EC2 IP single point of failure hota hai, isliye load balancer beech mein ek single DNS entry point ki tarah baith-ta hai. `/health` check tabhi pass hoga jab aapki app sach mein us path ko serve kare. Kyunki instance IDs (`i-...`) aapke account mein machine boot hone par banti hain, isliye targets register karne ka step group banane ke baad aata hai. Saare API fields aap [Elastic Load Balancing docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html) mein dekh sakte ho.

Is sample mein JSON ko simple rakhne ke liye HTTP aur port `80` rakha gaya hai; production mein aap ACM certificate ke saath HTTPS listener lagate ho aur `demo-orders-tg` ko apni service ke naam se badalte ho.

### 200 ka matlab up

Load balancer lagatar `/health` ko call karta hai aur `Matcher` `200` ko healthy maanta hai. Dono thresholds `2` hone ka matlab hai ki do lagatar `200` responses par target in-service maana jaata hai aur do lagatar failures par traffic se bahar ho jaata hai—aap apni app ki zaroorat ke hisaab se yeh numbers tune kar sakte ho.

Health check ka asli maksad kharab backend ko traffic bhejna rokna hai. Agar `/health` bina kuch check kiye hamesha `200` bhej de, to woh jhooth bol raha hai. Aapko yeh design khud decide karna hota hai ki `/health` sirf app process zinda hai ya nahi dekhe, ya database jaisi dependencies bhi check kare.

### ARN aur subnets kyun missing hain

Load balancer ARN aur subnet IDs aapke AWS account aur VPC se judi hoti hain, isliye yeh sample sirf portable target-group shape dikhata hai. Setup ka order yaad rakho: pehle VPC, phir subnets, aur phir load balancer.

Sticky sessions (ek user ko ek hi target par pin karna) aur custom idle timeout yahan default par chhode gaye hain; shuruat mein service ko stateless rakhna best rehta hai aur stickiness tabhi on karo jab sach mein zaroorat ho.

| | Instance IP | Load balancer |
| --- | --- | --- |
| Kya hai | User seedha ek machine se baat karta hai | User ek DNS se baat karta hai |
| Syntax | Private ya public IP | Target group, health path, matcher |
| Kab use karo | Ek demo machine, users nahi | Jab ek machine down pe traffic rukna nahi chahiye |
| Speed ya memory | Ek target, koi health check nahi | Check ka time, unhealthy hataata hai |
| Common pitfall | Woh IP down ho to sab ruk jaata hai | `/health` hamesha 200, jhoot healthy |

Users ko balancer do, ek instance IP nahi, kyunki unhealthy target ko traffic band hona chahiye.

### App ka contract

Load balancer tabhi kaam ka hai jab `/health` sach bole. Target group banane se pehle `/health` ko local par zaroor test karo—agar path ya port galat hua to saare targets unhealthy dikhenge aur saara traffic ruk jayega. Template use karte waqt `Name` update karo, zaroorat ho to `HealthCheckPath` badlo, aur domain ready hone par ACM certificate ke saath HTTPS add karo.

### ALB banam NLB, aur health ka asal matlab

**Application Load Balancer (ALB)** layer 7 par kaam karta hai, HTTP aur HTTPS. Woh path aur host ke hisaab se route kar sakta hai, isliye `/api/*` ek target group ko jaata hai aur `/images/*` doosre ko, aur woh ACM certificate se TLS terminate karta hai. **Network Load Balancer (NLB)** layer 4 par kaam karta hai, TCP aur UDP: woh connections ko bahut kam latency se forward karta hai, per AZ static IPs deta hai, aur TLS ko bina chhue aage bhej deta hai, lekin woh paths nahi dekh sakta. Normal web apps aur APIs ke liye ALB chuno; NLB tab jab static IPs, non-HTTP protocols, ya bahut zyada connection rate chahiye.

Health checks decide karte hain ki traffic kise milega, isliye `/health` ko imaandaari se design karo. Shallow check jo sirf process ke zinda hone ko saabit kare woh database outage ke dauran bhi target ko rotation mein rakhta hai, jo sahi ho sakta hai — agar shared database down hone se har target health fail kar de, to balancer ke paas traffic bhejne ko koi nahi bachta aur users ko error dono haal mein milta hai. Deep check jo database ko test kare woh failure ko saaf dikhata hai lekin poora target group ek saath khaali kar sakta hai. Zyadaatar teams `/health` shallow rakhti hain aur dependency checks par alag se alert lagati hain. Woh failure mode note karo jab **saare** targets unhealthy hon: ALB fail open karta hai aur traffic phir bhi sab ko bhejta hai, jo incident ke waqt logon ko chaunka deta hai.

Cost trap: balancer per hour bill banata hai, traffic aaye ya na aaye. ALB ka rate assume karo $0.0225 per hour capacity units ke upar (current pricing check karna): practice se bhoola hua idle ALB 0.0225 × 730 ≈ $16.43 per month hai, bilkul bekaar. Practice balancers delete karo, aur yaad rakho private subnets ke targets phir bhi kaam karte hain — balancer public subnets mein baithta hai aur traffic andar forward karta hai.

**Asli job mein:** aap 502 aur 503 errors ko pehle target health check karke debug karoge, aur DNS badle bina naye API versions ko path se route karoge.

## Example

Neeche ka target group `/health` se HTTP `200` expect karta hai, service mein aane ke liye do lagatar successes aur bahar hone ke liye do failures ke saath. Yeh counts lesson choices hain jinhe aap apni app ke hisaab se tune karte ho.

```json target-group.json
{
  "Name": "demo-orders-tg",
  "Protocol": "HTTP",
  "Port": 80,
  "HealthCheckProtocol": "HTTP",
  "HealthCheckPath": "/health",
  "HealthyThresholdCount": 2,
  "UnhealthyThresholdCount": 2,
  "Matcher": {"HttpCode": "200"}
}
```

Group ko apne VPC mein banao, targets register karo, phir target health padho. Jin IDs mein `demo` hai aur account ID `123456789012` clearly-sample placeholders hain.

```sh
aws elbv2 create-target-group --cli-input-json file://target-group.json \
  --vpc-id vpc-0demo1234567890a \
  --query 'TargetGroups[].{Name:TargetGroupName,Port:Port,Health:HealthCheckPath}'
aws elbv2 describe-target-health \
  --target-group-arn arn:aws:elasticloadbalancing:ap-south-1:123456789012:targetgroup/demo-orders-tg/0demo1234567890a
```

Pehle result ka andaaza lagao, phir sample output padho. Neeche ka output target-health response ke shape ka sample hai.

```output
{
  "TargetHealthDescriptions": [
    {"Target": {"Id": "i-0demo1234567890a", "Port": 80},
     "TargetHealth": {"State": "healthy"}},
    {"Target": {"Id": "i-0demo1234567890b", "Port": 80},
     "TargetHealth": {"State": "unhealthy", "Reason": "Target.ResponseCodeMismatch"}}
  ]
}
```

Ek target `healthy` hai aur traffic paata hai. Doosra `Target.ResponseCodeMismatch` ke saath `unhealthy` hai: uske `/health` ne jawab diya, lekin `200` se nahi. Incident mein yahi reason string sabse pehle padhni chahiye — woh galat status code ko timeout ya refused connection se alag karti hai.

Khud try karo: database outage ke dauran teeno targets unhealthy ho jaate hain kyunki `/health` database check karta hai. ALB kya karega?

:::answer
Woh fail open karega: koi healthy target na ho to ALB traffic phir bhi saare targets ko bhejta hai, isliye requests un apps tak pahunchti hain jo phir database par fail hoti hain. Shallow `/health` targets ko rotation mein rakhta aur wahi user errors saaf signals ke saath deta. Dono haal mein database theek karo; balancer shared dependency ke aas-paas route nahi kar sakta.
:::

## Common mistakes

- `/health` ko hamesha `200` return karana. Tooti app phir healthy dikhti hai aur traffic paati rehti hai.
- `/health` ko har downstream system par nirbhar kar dena. Ek shared outage target group khaali kar deta hai aur ALB fail open karta hai.
- Users ko balancer DNS naam ki jagah instance IP dena. Woh machine single point of failure ban jaati hai.
- Practice ALB chalta chhod dena. Assume kiye $0.0225/hour par woh zero traffic par bhi lagbhag $16.43 per month hai.
- Normal HTTP API ke liye NLB chunna aur phir path routing aur TLS termination miss karna. Web traffic ke liye ALB default hai.
- Bhool jaana ki target security group ko app port par balancer ke group ko allow karna chahiye. Phir health checks timeouts se fail hote hain.

## Summary

- **Front door.** Users ek DNS naam tak pahunchte hain; balancer sirf healthy targets ko forward karta hai.
- **ALB vs NLB.** ALB layer 7 hai path routing aur TLS termination ke saath; NLB layer 4 hai static IPs aur raw TCP/UDP ke saath.
- **Health.** `/health` ko sach bolna chahiye, aur shallow checks shared outage mein group khaali hone se bachate hain.
- **Fail open.** Jab har target unhealthy ho, ALB phir bhi traffic sab ko bhejta hai.
- **Cost.** Balancer idle rehne par bhi hourly bill banata hai, isliye practice balancers delete karo.

Agle chapter Auto Scaling mein aap is balancer ke peeche sahi sankhya mein healthy targets khud-ba-khud rakhoge.

## Practice

1. Aapki API ko ek HTTPS domain ke peeche `/v1/*` purani service par aur `/v2/*` nayi service par chahiye. ALB ya NLB, aur setup kaise hoga?

:::answer
ALB. ACM certificate ke saath ek HTTPS listener, do target groups, aur path prefix match karne wale listener rules: `/v2/*` naye group ko, default ya `/v1/*` purane ko. NLB HTTP paths dekh hi nahi sakta, isliye woh yeh routing nahi kar sakta.
:::

2. Health checks laptop se curl par pass hote hain, lekin targets timeouts ke saath unhealthy dikhte hain. Do sambhaavit kaaran batao.

:::answer
Pehla, target security group app port par balancer ke security group ko allow nahi karta, isliye health-check traffic pahunchta hi nahi. Doosra, app kisi alag port par ya sirf localhost par sunti hai, jabki target group registered port check karta hai. Target health ki reason string timeout ko response-code mismatch se alag karti hai.
:::

## Interview Q&A

:::qa
ALB aur NLB mein farak?
---
ALB layer 7 hai: woh HTTP ko path aur host se route karta hai aur ACM certificates se TLS terminate karta hai. NLB layer 4 hai: raw TCP aur UDP, per AZ static IPs, aur bahut kam latency, lekin path ki samajh nahi. Web apps ALB se shuru hoti hain; NLB non-HTTP protocols aur static-IP zarooraton ke liye theek hai.
:::

:::qa
Health check ko asal mein kya check karna chahiye?
---
Ki yeh target traffic serve kar sakta hai, aam taur par shallow check ki process zinda hai aur jawab de raha hai. Har shared dependency ko check karne se ek outage mein poora target group khaali ho sakta hai, aur phir ALB waise bhi fail open karta hai.
:::

:::qa
Users ko 503 errors mil rahe hain. Pehle kahan dekhoge?
---
Target health. Agar koi target healthy nahi hai to balancer ke paas requests bhejne ki jagah nahi hai, isliye main har target ki state aur reason padhta hoon, phir app port, security groups, aur instance par khud /health response check karta hoon.
:::


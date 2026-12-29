---
title: "Autoscaling"
slug: autoscaling
section: aws
description: "Auto Scaling group desired count rakhta hai. Min 1, max 2, aur desired 1 lesson choices hain."
tags: ["autoscaling", "aws", "asg"]
code: none
template: concept
interview:
  prompt: "Your EC2 fleet must survive an AZ failure and a traffic spike without the bill exploding. In 90 seconds: how do min, desired, and max plus a scaling policy achieve that?"
  junior: "I will set min 1, max 10, desired 2 and enable autoscaling on CPU. AWS will add instances when traffic comes and remove them later, so cost stays low."
  senior: "Min is the floor, desired is the count the group defends by launching or terminating, and max is a hard ceiling I set from cost math, because max is the worst-case bill. I spread subnets across at least 2 AZs so one AZ loss still leaves capacity, use target tracking, say average CPU 50 percent like a thermostat, with warmup so fresh instances do not distort the metric, and health checks replace sick instances. A new AMI rolls via launch template update plus instance refresh keeping a minimum healthy percentage, so a broken template is caught before the whole fleet turns over."
---

## Why it matters

Agar ek instance crash ho jaaye aur koi naya instance start na ho, to users ke liye service down ho jaati hai. Doosri taraf, agar aap `MaxSize` bahut bada rakh do, to ek chhoti si galti ya traffic spike par galti se bahut saari machines khul sakti hain. Production mein Auto Scaling group fleet ko `DesiredCapacity` ke aas-paas rakhta hai, jahan `MinSize` floor aur `MaxSize` safety ceiling ka kaam karta hai. Interviewer in teen numbers, ELB health checks, aur scale-in behavior ke baare mein poochta hai taaki dekh sake ki aap availability aur cost control dono samajhte ho ya nahi.

## Definition

Ek analogy se shuru karte hain: restaurant manager bheed dekhkar table badhata hai, lekin table ek had se zyada kabhi nahi lagte, aur bimar waiter ki jagah naya aa jaata hai. Auto Scaling group wahi manager hai: `MinSize` aur `MaxSize` woh had hain, unhealthy instance replace ho jaata hai.

**Auto Scaling group (ASG)** ek AWS service hai jo EC2 instances ki count ko ek target number ke paas rakhti hai aur unhealthy ya band hue instances ko automatically replace karti hai. Yeh load balancer se bilkul alag hai: load balancer incoming traffic ko healthy targets tak bhejta hai, jabki ASG peeche chal rahe instances ki count manage karta hai.

Neeche diye gaye chhote example mein `MinSize` `1`, `MaxSize` `2`, aur `DesiredCapacity` `1` rakha gaya hai. Yeh sirf seekhne ke liye safe defaults hain, kisi live load test ka result nahi. `HealthCheckType` `ELB` hai, `demo-orders-asg` ek placeholder naam hai, aur subnet ID, launch template ID, ya account ID is JSON mein jaan-boojh kar nahi daale gaye hain.

## How it works

### Teen numbers ka order

`MinSize` woh minimum floor hai jisse kam instances kabhi nahi hone chahiye, `DesiredCapacity` woh target count hai jise group maintain karta hai, aur `MaxSize` maximum ceiling hai. Is sample mein floor `1`, target `1`, aur ceiling `2` hai taaki practice ke dauran galti se do se zyada machines na khulein. Agar aap desired ko max se bada likhoge, to AWS configuration reject kar dega—hamesha `MinSize <= DesiredCapacity <= MaxSize` hona chahiye. Exact field names aap [EC2 Auto Scaling docs](https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html) mein check kar sakte ho.

Production mein scaling policies CPU utilization ya request count ke hisaab se `DesiredCapacity` ko apne aap upar-neeche karti hain. Is sample mein koi policy ya CPU threshold nahi hai kyunki sahi threshold aapke actual traffic pattern par depend karta hai, kisi blog ke random number par nahi. Pehle manual capacity bounds ko achhe se samjho, phir automatic scaling policy lagao.

### Health checks aur replacement

`HealthCheckType` `ELB` ka matlab hai ki ASG sirf EC2 status par nahi, balki load balancer ke health check par bharosa karega. Agar koi target unhealthy mark hota hai, to group use terminate karke launch template (`lt-...`) se ek bilkul naya instance boot karta hai—instead of ki aap SSH karke haath se fix karo.

Jab load badhta hai to **scale out** naye instances add karta hai, aur jab load ghat-ta hai to **scale in** extra instances hataata hai. Scale-in ke waqt kuch users ki active requests us instance par chal rahi ho sakti hain, isliye load balancer ko pehle connection draining ke zariye traffic rokna chahiye aur phir ASG ko instance terminate karna chahiye.

### Subnets aur launch template

Instances ko kisi network mein boot karne ke liye ASG ko subnets (`VPCZoneIdentifier`) aur ek launch template (jisme AMI, instance type, aur user data hota hai) chahiye hota hai. Sample in account-specific IDs ko chhodta hai aur `MaxSize` `2` par rakhta hai taaki aapka budget safe rahe. Dhyaan rakho ki real AWS mein `DesiredCapacity: 1` set karte hi ek billable machine chal padti hai, halanki yeh page koi live AWS resource create nahi karta.

| | Load balancer | Auto Scaling group |
| --- | --- | --- |
| Kya hai | Traffic healthy targets tak bhejta hai | Instances ki count rakhta hai |
| Syntax | Target group aur `/health` | Min, desired, max, health type |
| Kab use karo | Jab user ek DNS se aaye | Jab giri machine ki jagah nayi chahiye |
| Speed ya memory | Check ka time | Nayi instance ka boot time |
| Common pitfall | Health hamesha 200 | Max bahut bada, bill ud jaata hai |

Dono chahiye, lekin kaam alag hai: balancer traffic bhejta hai, ASG count rakhta hai. Count ke liye ASG choose karo.

### Seekhne ka order

AWS setup sahi order mein karo: pehle VPC, phir EC2 instance, phir load balancer, aur uske baad Auto Scaling group. Subnets ke bina ASG akela boot nahi kar sakta, isliye yeh sample account-specific IDs ko chhod kar sirf capacity structure par focus karta hai. Launch template mein AMI hamesha catalog se lo aur user data mein kabhi secrets mat daalna.

### Scaling policies aur instance refresh

Desired capacity woh number hai jise group defend karta hai; policies use ghumati hain. **Target tracking** aam choice hai: aap ek metric aur target naam dete ho, jaise average CPU 50% par, aur AWS desired capacity ko wahan rokne ke liye adjust karta hai, thermostat ki tarah. **Step scaling** alarm thresholds par fixed jumps se react karta hai, aur **scheduled scaling** jaane-pehchaane rush se pehle capacity badha deta hai, jaise subah ka peak. Policy jo bhi ho, min aur max use phir bhi baandhte hain — max aapki budget ceiling hai, isliye use cost se set karo, ummeed se nahi: agar ek instance $0.04 per hour assume karein, to max 10 compute ko 10 × 0.04 × 730 ≈ $292 per month ke paas rokta hai, jabki laparwah max 100 use lagbhag $2,920 ke paas rokta hai.

Naye instances ko time chahiye: boot, code pull, cache warm. **Health check grace period** group ko un instances ko maarne se rokta hai jo abhi start ho rahe hain, aur target tracking ka warmup nayi capacity ko metric bigaadne se rokta hai. Scale-in khatarnaak direction hai: instance terminate hone se pehle balancer ko connections drain karne chahiye (deregistration delay), warna beech mein chal rahi requests mar jaati hain.

Jab aap launch template badalte ho — nayi AMI ya app version — to running instances khud nahi badalte. **Instance refresh** fleet ko roll karta hai: woh instances ko batches mein replace karta hai, minimum healthy percentage ko service mein rakhte hue, isliye fleet bina downtime naye template par aa jaati hai. Woh failure mode jaan lo: agar naya template toota hai, to refresh aur ELB health checks instances ko hamesha cycle kar sakte hain, launch aur kill karte hue; activity history dekho aur churn chalne dene ki jagah refresh roko.

**Asli job mein:** aap min, desired, aur max traffic aur budget se set karoge, instance refresh se nayi AMIs roll karoge, aur capacity bigadne par scaling activity history padhoge.

## Example

Neeche ka group ek instance rakhta hai, kabhi ek se neeche nahi aur kabhi do se upar nahi, aur load balancer ke health check par bharosa karta hai. Yeh numbers lesson choices hain, measured load test nahi.

```json asg.json
{
  "AutoScalingGroupName": "demo-orders-asg",
  "MinSize": 1,
  "MaxSize": 2,
  "DesiredCapacity": 1,
  "HealthCheckType": "ELB"
}
```

Group ko launch template aur do AZs ke subnets ke saath banao, phir use describe karo. Jin subnet IDs mein `demo` hai woh clearly-sample placeholders hain.

```sh
aws autoscaling create-auto-scaling-group --cli-input-json file://asg.json \
  --launch-template LaunchTemplateName=demo-orders-lt,Version='$Latest' \
  --vpc-zone-identifier subnet-0demo1234567890a,subnet-0demo1234567890b
aws autoscaling describe-auto-scaling-groups \
  --auto-scaling-group-names demo-orders-asg \
  --query 'AutoScalingGroups[].{Min:MinSize,Desired:DesiredCapacity,Max:MaxSize,Instances:length(Instances)}'
```

Pehle result ka andaaza lagao, phir sample output padho. Neeche ka output describe response ke shape ka sample hai.

```output
[{"Min": 1, "Desired": 1, "Max": 2, "Instances": 1}]
```

`Min 1, Desired 1, Max 2` ek instance ke saath matlab group apne target par hai. Us instance ko maar do to group desired par wapas aane ke liye replacement launch karta hai — koi scaling policy hone se pehle bhi yahi self-healing core behaviour hai.

Khud try karo: traffic har subah 9 baje double ho jaata hai aur raat ko gir jaata hai. Kaun si policy theek hai, aur budget ko phir bhi kya bachata hai?

:::answer
9 baje se pehle desired capacity badhane ke liye scheduled scaling, ya khud react karne ke liye CPU ya request count par target tracking; pattern pata ho to scheduled shaant rehta hai. MaxSize phir bhi sab kuch rokta hai, isliye bura metric ya traffic spike bhi aapki cost se set ceiling ke paar launch nahi kar sakta.
:::

## Common mistakes

- Cost math kiye bina `MaxSize` 100 set kar dena. Max budget ceiling hai; spike ya bura metric wahan tak kharch karega.
- Desired capacity ko min–max range ke bahar rakhna. Order `MinSize <= DesiredCapacity <= MaxSize` rehna chahiye.
- Health check grace period na rakhna, isliye slow boot hone wale instances loop mein mare aur replace hote rehte hain.
- Launch template update karke ummeed rakhna ki running instances badal jayenge. Woh nahi badalte; instance refresh chalao.
- Bina deregistration delay ke scale-in karna, beech ki requests ko maarte hue. Balancer ko pehle drain karne do.
- Poore group ke liye ek AZ mein ek subnet rakhna. Phir AZ failure poori fleet le jaata hai; kam se kam do AZs mein phailao.

## Summary

- **Teen numbers.** Min floor hai, desired defend kiya jaane wala target hai, max budget ceiling hai.
- **Policies.** Target tracking metric ko rokta hai, step scaling alarms par jump karta hai, scheduled scaling jaane rush ki taiyaari karta hai.
- **Health.** ELB health checks toote instances replace karte hain; grace period boot hote instances ko bachata hai.
- **Instance refresh.** Template changes batches mein roll hote hain, minimum healthy share service mein rehte hue.
- **Cost cap.** Max guna instance price aapka worst-case compute bill hai — set karne se pehle use gin lo.

Agle chapter Lambda mein aap bina scale karne wale instances ke events par code chalaoge.

## Practice

1. Ek instance aapke CPU target par lagbhag 200 requests per second sambhalta hai, aur peak traffic 900 requests per second hai. $0.04 per instance-hour assume karo. Peak ko kaun si desired capacity cover karegi, aur woh capacity poora month chale to monthly cost kya hai?

:::answer
900 / 200 = 4.5, isliye peak par 5 instances. 5 ko poora month chalana 5 × 0.04 × 730 = $146 hai. Asal mein target tracking off-peak mein scale down karta hai, isliye asli bill kam hota hai; max ko 5 se thoda upar rakho, 100 par nahi.
:::

2. Aap nayi AMI publish karke launch template update karte ho, lekin ek ghante baad bhi users ko purana app version dikhta hai. Aapne kya miss kiya?

:::answer
Running instances template changes khud kabhi nahi uthate. Instance refresh shuru karo taaki fleet naye template ke saath batches mein replace ho, minimum healthy percentage service mein rehte hue, aur naye instances register hote waqt target health dekho.
:::

## Interview Q&A

:::qa
Auto Scaling group mein min, desired, aur max ka matlab kya hai?
---
Min woh floor hai jisse group kabhi neeche nahi jaata, desired woh target count hai jise woh instances launch ya terminate karke defend karta hai, aur max woh ceiling hai jise woh kabhi paar nahi karta. Max budget cap ka kaam bhi karta hai, isliye use cost math se set karte hain.
:::

:::qa
Target tracking scaling kaise kaam karta hai?
---
Aap ek metric aur target value chunte ho, jaise average CPU 50 percent par, aur AWS desired capacity ko metric ko wahan rokne ke liye adjust karta hai, thermostat ki tarah. Min aur max use phir bhi baandhte hain, aur warmup time naye instances ko metric bigaadne se rokta hai.
:::

:::qa
Running fleet par nayi AMI kaise roll karte ho?
---
Launch template update karo, phir instance refresh shuru karo. Woh minimum healthy percentage ko service mein rakhte hue instances ko batches mein replace karta hai, isliye fleet bina downtime naye template par aa jaati hai — aur aap health dekhte ho taaki toota template hamesha cycle na kare.
:::


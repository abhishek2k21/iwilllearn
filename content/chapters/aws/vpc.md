---
title: "VPC"
slug: vpc
section: aws
description: "VPC AWS ke andar aapka private network hai. 10.0.0.0/16 example range hai, kisi company ka network nahi."
tags: ["vpc", "aws", "cidr"]
code: none
template: concept
interview:
  prompt: "Design the network for a web app: public load balancer, private app and database, outbound patching. In 90 seconds: subnets, routes, security groups, and the NAT cost trap?"
  junior: "I will make one public subnet for everything and use security groups to block unwanted ports. A NAT gateway in one AZ is enough for the private servers to reach internet."
  senior: "Public or private is decided by the route table, not the name: public routes 0.0.0.0/0 to an Internet Gateway, private has no IGW route, so ALB sits public while app and DB sit private across 2 AZs. Security groups are stateful and instance-level with allow rules only; NACLs are stateless subnet guards needing both directions including ephemeral ports. NAT bills per hour plus per GB, about 32.85 dollars a month idle at 0.045 an hour, and one per AZ multiplies it, so I use gateway endpoints for S3 and DynamoDB to skip NAT where possible."
---

## Why it matters

Agar do VPCs ke CIDR ranges overlap kar jayein to baad mein unhe connect (peer) karna mushkil ho jaata hai, aur SSH (`22`) ko `0.0.0.0/0` par kholne se poora internet aapke server par brute-force kar sakta hai. Production mein databases private subnets mein rehte hain aur sirf load balancers ya web tier public subnets mein hote hain. Interviewer aksar CIDR, public vs private subnets, aur security groups ke baare mein poochta hai.

## Definition

Ek analogy se shuru karte hain: VPC AWS sheher ke andar aapki boundary wall wali colony hai. Gate ke paas wali gali public hai, andar wale ghar private hain. Subnet colony ka ek mohalla hai, aur security group har ghar ke darwaze ka taala hai.

**VPC (Virtual Private Cloud)** AWS ke andar aapka logically isolated private network hai. Ek VPC ke andar aap chhote IP address ranges banate ho jinhe **subnets** kehte hain, aur inhe **CIDR** notation (jaise private block `10.0.0.0/16`) mein likha jaata hai.

Neeche diye gaye sample request mein sirf `CidrBlock` (`10.0.0.0/16`) aur placeholder `Name` tag (`demo-vpc`) diya gaya hai. Account mein banne wali IDs (`vpc-...`, `subnet-...`, `sg-...`) is JSON mein shamil nahi hain.

## How it works

### CIDR ek range hai

`10.0.0.0/16` ek standard private IPv4 block hai jisme 65,536 addresses milte hain. Agar aap do VPCs ko baad mein peer karne ka plan rakhte ho, to shuruat se hi alag, non-overlapping CIDR ranges rakho. Dhyaan rakho ki `ResourceType` `vpc` set hai taaki `Name` tag VPC par lage, aur JSON mein trailing comma na ho. Saare API fields aap [What is Amazon VPC](https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html) mein dekh sakte ho.

### Public subnet aur private subnet

Subnet VPC ke andar ek chhota CIDR hissa hota hai (usually ek Availability Zone mein). **Public subnet** ki route table mein `0.0.0.0/0` ka route **Internet Gateway (IGW)** ki taraf hota hai, jabki **private subnet** mein IGW ka direct route nahi hota. Databases ko hamesha private subnet mein rakho aur sirf internet-facing entry points (jaise load balancers) ko public subnet mein daalo; agar private subnet ko updates ke liye outbound internet chahiye, to public subnet mein ek billable **NAT Gateway** lagaya jaata hai.

### Security group aur network ACL

**Security group** ek stateful virtual firewall hai jo instance ya database par lagta hai—aap port aur source CIDR ke hisaab se allow rules likhte ho (SSH ya database ke liye kabhi `0.0.0.0/0` mat do), aur return traffic apne aap allow ho jaata hai. **Network ACL (NACL)** subnet level par ek stateless filter hai jahan inbound aur outbound dono rules alag se likhne padte hain; rozmarra ke port rules ke liye pehle security groups seekho aur default NACL ko bina samjhe mat chhedo.

| | Security group | Network ACL |
| --- | --- | --- |
| Kya hai | Instance ya database pe firewall | Subnet pe extra filter |
| Syntax | Port aur source allow | Numbered rules, allow ya deny |
| Kab use karo | Roz ka rule, pehle yahi seekho | Jab subnet pe extra filter chahiye |
| Speed ya memory | Return traffic khud allow hota hai | Stateless, return alag se likhna padta hai |
| Common pitfall | SSH ko `0.0.0.0/0` de dena | Galat rule poora subnet band kar deta hai |

Pehle security group choose karo, kyunki roz ka port rule usi pe likha jaata hai aur return traffic alag se nahi likhna padta.

### Jo ids gayab hain

AWS mein network create karne par VPC ID (`vpc-...`) milti hai, jiske baad aap subnets, route tables, aur sirf zaroori app ports kholne wale security groups banate ho. Production setups mein high availability ke liye kam se kam do alag Availability Zones mein public aur private subnets banaye jaate hain. Yeh sample sirf VPC CIDR par rukta hai taaki core network boundary clear rahe.

### Route table decide karta hai ki public kya hai

Subnet kisi checkbox se public nahi hota. Woh public isliye hota hai kyunki uski **route table** `0.0.0.0/0` ko **Internet Gateway (IGW)** ki taraf bhejti hai, aur private isliye kyunki aisi route hai hi nahi. Har route table mein VPC CIDR ke liye ek implicit `local` route bhi hoti hai, isliye ek VPC ke subnets network layer par hamesha ek doosre tak pahunch sakte hain; phir security group decide karta hai ki kaun se ports asal mein connect honge. Ek subnet exactly ek Availability Zone mein rehta hai, isliye jo design ek AZ failure jhelna chahta hai use kam se kam do AZs mein subnets chahiye.

Private subnets ko aksar patches aur API calls ke liye outbound internet phir bhi chahiye hota hai. Public subnet mein laga **NAT gateway** unhe outbound-only access deta hai: connection andar se shuru ho sakta hai, lekin bahar se koi connection andar shuru nahi kar sakta. NAT hi classic cost trap hai. Rate assume karo $0.045 per hour aur $0.045 per GB processed (apne region ki current pricing check karna): ek NAT gateway chalta chhod do to data se pehle hi 0.045 × 730 ≈ $32.85 per month lagta hai, aur usse guzra 100 GB aur 100 × 0.045 = $4.50 jod deta hai. Ek NAT per AZ highly available pattern hai, isliye teen AZs ka matlab sirf hourly charges mein lagbhag $98.55 per month; ek shared NAT sasta hai lekin single point of failure ban jaata hai aur traffic ko AZs ke paar kheenchta hai, jispar khud per-GB charge lagta hai. S3 aur DynamoDB ke liye **gateway VPC endpoint** NAT ko poori tarah bypass kar deta hai aur uska hourly charge nahi hota, isliye woh aam taur par pehla fix hota hai.

### Failure modes jinka naam lena chahiye

Agar NAT gateway ka AZ down ho jaaye, to usse route karne wale private subnets outbound access kho dete hain, chahe unka apna AZ healthy ho — yahi AZ-local NAT ke paksh mein argument hai. Agar aap security group mein SSH ya database port ko `0.0.0.0/0` par khol do, to poori internet us port ko try kar sakti hai; source ko apne IP tak ya kisi doosre security group tak seemit rakho, jaise database sirf app tier ke group se 5432 accept kare. Aur agar do VPCs ka CIDR range same ho, to baad mein bina renumber kiye unhe peer nahi kar sakte, isliye pehle din se non-overlapping ranges chuno.

**Asli job mein:** aap load balancer ko public subnets mein, app server aur database ko private subnets mein rakhoge, aur achanak aaye NAT bill ko line by line samjhaoge.

## Example

Neeche ki request `10.0.0.0/16` CIDR aur naam tag ke saath VPC banati hai. Yeh range standard private example block hai, kisi company ka network nahi.

```json create-vpc.json
{
  "CidrBlock": "10.0.0.0/16",
  "TagSpecifications": [
    {
      "ResourceType": "vpc",
      "Tags": [
        {"Key": "Name", "Value": "demo-vpc"}
      ]
    }
  ]
}
```

Banane ke baad route table wapas padho. Jin IDs mein `demo` hai woh clearly-sample placeholders hain; asli IDs aapke account ke andar banti hain.

```sh
aws ec2 create-vpc --cli-input-json file://create-vpc.json
aws ec2 describe-route-tables \
  --filters Name=vpc-id,Values=vpc-0demo1234567890a \
  --query 'RouteTables[].Routes[].{Dest:DestinationCidrBlock,Target:GatewayId}'
```

Pehle result ka andaaza lagao, phir sample output padho. Neeche ka output route list ke shape ka sample hai.

```output
[
  {"Dest": "10.0.0.0/16", "Target": "local"},
  {"Dest": "0.0.0.0/0", "Target": "igw-0demo1234567890a"}
]
```

Do routes important hain. `10.0.0.0/16` se `local` ka matlab hai VPC ke andar ka traffic andar hi rehta hai. `0.0.0.0/0` se IGW wali route hi is table ko use karne wale subnet ko public banati hai. Doosri route hata do to wahi subnet private ban jaata hai — aur kuch nahi badalta.

Khud try karo: ek private subnet ko OS patches download karne hain. Kaun si route jodoge, aur NAT gateway khud kahan rehta hai?

:::answer
`0.0.0.0/0` ko NAT gateway ki taraf point karo, IGW ki taraf nahi. NAT gateway public subnet mein rehta hai, kyunki use internet tak pahunchne ke liye IGW route chahiye. Bahar se inbound connection phir bhi shuru nahi ho sakta, aur private ka maksad yahi hai.
:::

## Common mistakes

- SSH (22) ya database port ko `0.0.0.0/0` par khol dena. Source ko apne IP tak ya app tier ke security group tak seemit rakho.
- Subnet ko private kehna jabki uski route table ab bhi `0.0.0.0/0` ko IGW bhejti hai. Route table decide karta hai, naam tag nahi.
- Practice ke baad NAT gateway chalta chhod dena. Assume kiye $0.045/hour par woh zero traffic par bhi lagbhag $32.85 per month hai.
- Har AZ ke liye ek shared NAT use karna bina trade-off ka naam liye: sasta hai, lekin ek AZ failure sabka outbound access kaat deta hai.
- Har project mein same CIDR copy kar dena. Overlapping ranges baad mein bina renumber kiye peer nahi hote.
- Security group ke liye return-traffic rule likhna, ya NACL mein use bhool jaana. Security group stateful hai; NACL stateless hai aur use dono directions chahiye, ephemeral ports samet.

## Summary

- **VPC.** AWS ke andar aapka private network; yahan `10.0.0.0/16` example range hai jisme 65,536 addresses hain.
- **Public vs private.** Route table decide karta hai: `0.0.0.0/0` se IGW matlab public, IGW route nahi matlab private.
- **NAT cost.** Private subnets ke liye outbound-only access, hourly aur per-GB dono charge; AZ-local NAT HA pattern hai.
- **Security group vs NACL.** Group stateful hai aur instance par lagta hai; NACL stateless hai aur poore subnet ki rakhwali karta hai.
- **CIDR plan karo.** Pehle din non-overlapping ranges rakhne se baad mein peering mumkin rehti hai.

Agle chapter load balancer mein aap public subnets mein ek front door lagaoge aur targets ko uske peeche rakhoge.

## Practice

1. Aapka VPC `10.0.0.0/16` hai. Aapko do AZs mein chaar subnets chahiye: har AZ mein public aur private. Har subnet ko `/24` CIDR do aur batao har ek mein kitne addresses hain.

:::answer
Ek saaf split: public-a `10.0.1.0/24`, private-a `10.0.2.0/24`, public-b `10.0.3.0/24`, private-b `10.0.4.0/24`. `/24` mein 256 addresses hote hain, jinme se AWS har subnet mein 5 reserve karta hai, isliye 251 usable bachte hain. Exact numbers alag ho sakte hain; important hai overlap na ho aur dono AZs cover hon.
:::

2. Ek private app server ko din bhar S3 se padhna hai, aur NAT bill sabse badi line hai. Do fixes batao aur har ek ka trade-off.

:::answer
Pehla, S3 ke liye gateway VPC endpoint jodo: S3 traffic phir NAT ko skip karta hai, aur endpoint ka hourly charge nahi hota. Doosra, check karo ki is workload ko sach mein ek NAT per AZ chahiye ya nahi; ek shared NAT par aane se hourly cost girta hai lekin woh AZ single point of failure ban jaata hai aur cross-AZ data charges jud jaate hain.
:::

## Interview Q&A

:::qa
Subnet ko public ya private kya banata hai?
---
Uski route table. Public subnet 0.0.0.0/0 ko Internet Gateway ki taraf route karta hai; private subnet mein IGW route hoti hi nahi. Naam tag ka koi matlab nahi — sirf route decide karta hai.
:::

:::qa
Security group aur network ACL mein farak?
---
Security group instance par lagta hai aur stateful hai, isliye return traffic khud allow ho jaata hai aur aap sirf allow rules likhte ho. NACL poore subnet ki rakhwali karta hai, stateless hai, aur use dono directions mein numbered allow ya deny rules chahiye, ephemeral ports samet.
:::

:::qa
NAT gateway cost trap kyun hai?
---
Woh per hour aur per GB processed dono charge karta hai, isliye idle NAT bhi bill banata hai — assume kiye $0.045 per hour par lagbhag $32.85 per month. Ek NAT per AZ highly available pattern hai, jo isse guna kar deta hai, isliye teams jahan ho sake S3 aur DynamoDB ke liye gateway endpoint use karke NAT skip karti hain.
:::


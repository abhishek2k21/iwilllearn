---
title: "EC2"
slug: ec2
section: aws
description: "EC2 virtual machine hai. ami-placeholder asli AMI id nahi hai, aur file mein account id nahi hai."
tags: ["ec2", "aws", "ami"]
code: none
template: concept
interview:
  prompt: "You are deploying a stateless Spring Boot API on EC2 behind an ALB. In 90 seconds: how do you secure credentials, restrict network access, and survive an AZ outage?"
  junior: "We put AWS access keys in application.yml on an EC2 instance, open port 8080 to 0.0.0.0/0, and keep an EBS snapshot for backup."
  senior: "Never store static IAM keys on EC2—attach an IAM Instance Profile with least-privilege permissions. Place EC2 instances in private subnets across >=2 AZs behind an Auto Scaling Group + public ALB, restrict the instance Security Group to accept 8080 only from the ALB Security Group (never 0.0.0.0/0), and front RDS in private subnets."
---

## Why it matters

Agar aap EC2 instance start karke band karna bhool jaao, to bill chalta rehta hai—chahe machine bilkul idle hi kyun na ho. Isi tarah, kisi tutorial se purana AMI ID copy karne par galat OS image boot ho sakti hai. Real projects mein aap apne region ke hisaab se image, instance size, aur ek clear name tag chunte ho, aur account ID ya secrets ko config files se bahar rakhte ho. Interviewer aksar AMI, instance type, aur stop vs terminate ke farq par sawaal poochta hai.

## Definition

Ek analogy se shuru karte hain: EC2 ghar khareedna nahi, hotel room kiraye par lena hai — size aap chunte ho, aur jab tak room rakha hai bill chalta hai, chahe aap so rahe ho. AMI us room ka ready setup hai jo aapke aane se pehle laga hota hai.

**Amazon EC2 (Elastic Compute Cloud)** cloud mein resizable virtual machines (instances) deta hai taaki aap bina hardware khareede apne workloads chala sako. Aap ek OS image aur compute/memory size chunte ho, aur AWS instance boot kar deta hai. **AMI (Amazon Machine Image)** ek prepackaged disk template hai jisme operating system aur initial software hota hai.

Neeche diye gaye chhote example mein `ImageId` ko `ami-placeholder` rakha gaya hai, `InstanceType` `t3.micro` hai, `MinCount` aur `MaxCount` dono `1` hain, aur `Name` tag `demo-web` hai. Account ID, security group ID, aur private key jaise sensitive ya account-specific fields is JSON mein jaan-boojh kar nahi diye gaye hain.

## How it works

### Image, type, aur count

`ImageId` batata hai ki instance kis disk image se boot hoga. Kyunki har AWS region mein AMI IDs alag hoti hain, isliye real launch ke waqt hamesha apne current region ke catalog se asli `ami-...` ID lo. `t3.micro` chhote tests ke liye kaafi hai, lekin production mein instance type hamesha actual CPU aur memory load dekh kar choose karna chahiye.

`MinCount` aur `MaxCount` `1` rakhe gaye hain kyunki yeh lesson ek single demo machine samjhaata hai. Yaad rakho ki akela EC2 instance ek single point of failure hota hai—production traffic ke liye load balancer aur Auto Scaling group lagaya jaata hai. Saare API fields aap [EC2 concepts](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html) mein dekh sakte ho.

### Name tag security nahi hai

`TagSpecifications` instance par `Name: demo-web` tag lagata hai taaki aap console mein use aasani se pehchaan sako. Tags sirf labels hote hain; network security ka kaam alag se security groups aur subnets karte hain. Region aur 12-digit account ID bhi is JSON mein nahi rakhe gaye taaki template portable rahe.

### Keys aur secrets file mein nahi jaate

SSH login ke liye key pair use hota hai, lekin private key ko kabhi launch config mein mat likho aur na hi Git mein commit karo. Is sample mein `KeyName` nahi diya gaya hai, aur agar aap baad mein user data startup script likho to usme bhi passwords ya tokens mat daalna kyunki user data logs mein dikh sakta hai.

Apne account ke liye is JSON ko use karte waqt valid JSON syntax (double quotes aur bina trailing comma) rakho, aur `ImageId`, `InstanceType`, aur `Name` tag ko apne workload ke hisaab se update karo.

### Stop aur terminate alag hain

Jab tak instance running rehta hai, uska compute bill banta rehta hai, isliye practice ke baad instance ko stop ya terminate karna zaroori hai. **Stop** karne par machine band ho jaati hai par attached EBS disk bachi rehti hai (jiska storage charge lagta hai), jabki **Terminate** karne par instance aur uska root volume permanently delete ho jaata hai. Dono ke liye alag API calls hoti hain.

| | Stop | Terminate |
| --- | --- | --- |
| Kya hai | Instance band, disk aksar rehta hai | Instance hata diya jaata hai |
| Syntax | Alag stop API, is JSON mein nahi | Alag terminate API, is JSON mein nahi |
| Kab use karo | Practice ke baad, disk chahiye ho | Jab demo machine khatam karni ho |
| Speed ya memory | Compute band, storage reh sakti hai | Compute aur instance dono jaate hain |
| Common pitfall | Band samajh kar bill ignore kar dena | Bina soch ke disk ka data chala jaata hai |

Practice ke baad stop choose karo jab disk chahiye, aur terminate jab demo machine khatam karni ho, kyunki running instance paise leti rehti hai.

### Jo file mein nahi hai

Account ID, password, asli bucket name, aur security group ID jaan-boojh kar bahar rakhe gaye hain taaki template safe aur reusable rahe. JSON ko upar se neeche—image, type, counts, aur tag—padho; example mein IDs sample placeholders hain, asli account ki IDs nahi.

### Storage, identity, aur bill

Instance AMI se boot hokar root volume par aata hai. **EBS** volumes ke saath disk machine se alag rehti hai, isliye EBS-backed instance ko stop karne par disk bachi rehti hai (aur uska storage charge bhi) jabki compute billing ruk jaati hai. **Instance store** iska ulta hai: tez local disk jo instance stop ya terminate hote hi gayab ho jaati hai, isliye woh cache aur scratch data ke liye theek hai, kisi cheez ki akeli copy ke liye kabhi nahi. Terminate instance ko delete karta hai, aur by default uska root EBS volume bhi saath jaata hai; extra volumes tabhi bachte hain jab unka delete-on-termination flag aisa kahe.

Instance ko **IAM role** do, copy ki hui access key kabhi nahi. Phir machine par chalta code temporary credentials khud paa leta hai, aur aap machine ko chhue bina role ko tight kar sakte ho. User data startup script ke saath bhi wahi dhyaan rakho: woh API se dikhti hai, isliye passwords aur tokens usme nahi jaate.

Cost par hi beginner ko chot lagti hai. `t3.micro` ka rate assume karo $0.0104 per hour (current pricing check karna): poora month chalta chhod do to 0.0104 × 730 ≈ $7.59 us machine ke liye jise koi use hi nahi kar raha, upar se EBS storage, aur idle Elastic IP assume kiye $0.005 per hour par lagbhag $3.65 per month us address ke liye jo kisi cheez se attached hi nahi. Spot instances compute cost tez girate hain badle mein interruption ke, jab AWS ko capacity wapas chahiye ho; yeh restart ho sakne wale batch jobs ke liye theek hai, database ke liye nahi. Pick rule: seekhte waqt on-demand, spot sirf interruptible kaam ke liye, aur practice machines usi din stop ya terminate.

**Asli job mein:** aap load balancer ke peeche launch template se instances launch karoge, health check fail hone par unke logs padhoge, aur bill mein idle machines dhoondhoge.

## Example

Neeche ki request `demo-web` naam ka ek `t3.micro` launch karti hai. `ami-placeholder` asli AMI ID nahi hai; asli `ami-...` ID apne region ke catalog se lo, kyunki AMI IDs region ke hisaab se alag hoti hain.

```json run-instances.json
{
  "ImageId": "ami-placeholder",
  "InstanceType": "t3.micro",
  "MinCount": 1,
  "MaxCount": 1,
  "TagSpecifications": [
    {
      "ResourceType": "instance",
      "Tags": [
        {"Key": "Name", "Value": "demo-web"}
      ]
    }
  ]
}
```

Launch karo, phir kaam ho jaaye to practice machine stop kar do. Jis instance ID mein `demo` hai woh clearly-sample placeholder hai.

```sh
aws ec2 run-instances --cli-input-json file://run-instances.json \
  --query 'Instances[].{Id:InstanceId,State:State.Name,Type:InstanceType}'
aws ec2 stop-instances --instance-ids i-0demo1234567890a
```

Pehle result ka andaaza lagao, phir sample output padho. Neeche ka output launch response ke shape ka sample hai.

```output
[
  {"Id": "i-0demo1234567890a", "State": "pending", "Type": "t3.micro"}
]
```

State `pending` se shuru hoti hai jab machine boot hoti hai, phir `running` ban jaati hai — aur running rehte hi billing chalti hai, use ho ya na ho. `stop-instances` compute billing khatam karta hai lekin EBS disk rakhta hai; terminate woh alag call hai jo instance ko hata deti hai.

Khud try karo: aapki practice instance ke root volume par ek report ki akeli copy hai. Stop ya terminate, aur kya bachega?

:::answer
Stop karo. Stop karne par EBS root volume bacha rehta hai, isliye report bachi rehti hai aur sirf storage charges chalte hain. Terminate instance ko delete kar deta aur by default report wala root volume bhi. Aur behtar: report ko S3 par copy karo, phir bina dare terminate karo.
:::

## Common mistakes

- Doosre region ke tutorial se AMI ID copy kar dena. AMI IDs region-specific hoti hain; apne region ka catalog use karo.
- Running practice instance ko bhool jaana. Assume kiye $0.0104/hour par bhoola hua `t3.micro` lagbhag $7.59 per month hai, aur bade types aur zyada chubhte hain.
- User data mein lambi access key ya password daal dena. IAM role use karo, aur secrets Secrets Manager mein rakho.
- Data ki akeli copy instance store par, ya us root volume par rakhna jise baad mein terminate kar doge. EBS aur S3 durable jagah hain.
- Security group mein SSH ko `0.0.0.0/0` par khol dena. Use apne IP tak seemit rakho, ya Session Manager use karke open port hi hata do.
- Stop aur terminate ko ek hi kaam samajhna. Stop disk rakhta hai; terminate instance aur aam taur par uska root volume hata deta hai.

## Summary

- **Instance.** Virtual machine hai: AMI disk image chunta hai, instance type CPU aur memory ka size chunta hai.
- **Storage.** EBS stop ke baad bachta hai; instance store nahi. Terminate instance aur by default uska root volume delete karta hai.
- **Identity.** Instance ko temporary credentials wala IAM role milta hai, copy ki hui access key kabhi nahi.
- **Cost.** Running rehte hi per-hour bill banta hai, idle ho tab bhi; idle Elastic IP aur bhoole hue volumes bhi bill banate hain.
- **Single point of failure.** Akela instance production nahi hai; load balancer aur Auto Scaling group aage aayenge.

Agle chapter S3 mein aap files ko machine ki disk ki jagah objects ke roop mein store karoge.

## Practice

1. Ek batch job raat ko 3 ghante chalta hai, checkpoint se restart ho sakta hai, aur machine ka assumed cost on-demand $0.10/hour ya Spot par $0.03/hour hai. Har ek ka 30 raaton ke month mein cost kya hai, aur aap kaun sa chunoge?

:::answer
On-demand: 0.10 × 3 × 30 = $9.00 per month. Spot: 0.03 × 3 × 30 = $2.70 per month. Spot chuno, kyunki job checkpoint karta hai aur interruption ke baad restart ho sakta hai; checkpoint S3 ya EBS par rakho, instance store par nahi jo machine ke saath gayab ho jaata hai.
:::

2. Aapke app server ko ek S3 bucket padhna hai aur AWS mein aur kuch nahi. Use permission kaise milegi, aur aap kya nahi karoge?

:::answer
Instance par IAM role attach karo jisme sirf us bucket ke ARN par zaroori S3 actions allowed hon. Access key bana kar disk par ya user data mein copy mat karo: woh khud expire nahi hoti aur kisi bhi disk snapshot ya Git commit ke saath leak ho jaati hai.
:::

## Interview Q&A

:::qa
AMI aur instance type — har ek kya decide karta hai?
---
AMI woh disk template hai jisse machine boot hoti hai, operating system samet. Instance type size hai: machine ko kitna CPU aur memory milega. AMI IDs region ke hisaab se alag hoti hain, isliye unhe apne region ke catalog se chunte hain.
:::

:::qa
Stop aur terminate mein farak?
---
Stop machine ko band karta hai aur uske EBS volumes rakhta hai, isliye compute billing rukti hai lekin storage charges chalte rehte hain. Terminate instance ko hata deta hai aur by default uska root volume delete kar deta hai, isliye jo kuch sirf us disk par tha woh gaya.
:::

:::qa
EC2 instance doosri AWS services ko kaise call kare?
---
Instance par attach IAM role ke zariye, jo khud rotate hone wale temporary credentials deta hai. Lambi access key machine par kabhi copy nahi karte, kyunki woh snapshots ke saath leak hoti hai aur khud expire nahi hoti.
:::


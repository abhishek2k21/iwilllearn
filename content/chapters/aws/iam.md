---
title: "IAM"
slug: iam
section: aws
description: "IAM decide karta hai kaun si action allowed hai. Sample sirf s3:ListAllMyBuckets allow karta hai."
tags: ["iam", "aws", "policy"]
code: none
template: concept
interview:
  prompt: "A developer asks for administrator access just to read one S3 bucket, and last month a leaked key was used from another country. In 90 seconds, explain how you would grant access safely in AWS."
  junior: "I will create an IAM user, give S3 full access policy, and share the access key with the developer. Later we can reduce permissions if there is any problem in production."
  senior: "IAM decides by principal, action, and resource: anything not explicitly allowed is denied, and an explicit Deny wins over Allow. So I grant only the needed actions, like s3:GetObject on one bucket prefix, never a wildcard resource for data access, and prefer short-lived role credentials over long-lived user keys because a leaked key works until revoked. Root stays locked away with MFA, and I add a guard such as a permission boundary plus CloudTrail alerts so one bad policy cannot widen access silently."
---

## Why it matters

Agar aap `"Action": "*"` aur `"Resource": "*"` ek saath de do, to data delete karne se lekar poore account par control tak sab khul jaata hai—aur agar access key Git mein commit ho jaaye to woh leak ho jaati hai. Real projects mein IAM policy sirf wahi actions allow karti hai jo kaam ke liye zaroori hon. Interviewer aksar least privilege, IAM user vs role, aur root account security ke baare mein poochta hai.

## Definition

Ek analogy se shuru karte hain: office mein ID card batata hai ki aap kaun ho, aur permission list batati hai ki kaun se kamre khulenge. List mein kamra nahi hai to darwaza band rahega, aur `Deny` matlab us kamre par saaf mana hai. IAM bilkul yahi karta hai.

**IAM (Identity and Access Management)** AWS ki woh service hai jo decide karti hai ki kaun (principal) kis resource par kaun si API action chala sakta hai. Explicit `Allow` call ko permit karta hai (jab tak koi explicit `Deny` na ho), aur jo action explicitly allowed nahi hai woh by default deny rehti hai.

Neeche diye gaye chhote example mein sirf `s3:ListAllMyBuckets` ko `Resource: "*"` par allow kiya gaya hai. Yeh list call account-wide hoti hai, isliye `s3:GetObject` jaise object reads abhi bhi blocked hain. Account ID aur user ARN is sample JSON mein jaan-boojh kar nahi rakhe gaye hain.

## How it works

### Teen sawaal: kaun, kya, aur kis resource par

Har IAM policy statement ek principal, action, aur resource ko jodti hai. Yahan `Effect` `Allow` hai aur `Action` mein sirf ek string hai; agar ise `*` kar doge to saari S3 calls khul jayengi. Kyunki yeh ek **identity policy** hai jo seedha user ya role par attach hoti hai, isliye isme `Principal` field nahi hota—jabki **resource policy** (jaise S3 bucket policy) mein `Principal` andar likha jaata hai. Policy types aap [IAM introduction docs](https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html) mein dekh sakte ho.

**Least privilege** ka matlab hai sirf utni hi permission dena jitni kaam ke liye zaroori ho. Buckets list karne ke liye `s3:ListAllMyBuckets` kaafi hai; jab tak object padhna zaroori na ho `GetObject` mat jodo, aur practice ke liye kabhi `*:*` admin policy mat banao.

### Resource `*` yahan full S3 admin kyun nahi hai

`s3:ListAllMyBuckets` ko `Resource: "*"` isliye chahiye kyunki yeh kisi ek bucket ka nahi, balki account ke saare buckets ki list maangta hai. Lekin `Action` array mein sirf `s3:ListAllMyBuckets` hai, isliye `GetObject`, `PutObject`, aur `DeleteBucket` abhi bhi blocked hain. `Sid` ko `ListBucketsOnly` rakhne se policy padhne wale ko turant samajh aa jaata hai ki yeh policy kya karti hai; policy behavior aap [access policies guide](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html) aur IAM Policy Simulator se verify kar sakte ho.

### User ARNs aur temporary credentials

User ya role ARN mein 12-digit account ID hoti hai, isliye sample mein koi fake ARN nahi diya gaya hai. Jab aap apne account mein IAM user banao, to access key ko password manager mein safe rakho aur kabhi Git mein commit mat karo.

Insaanon (console ya CLI chalane) ke liye IAM users hote hain, jabki EC2 ya Lambda jaisi services ko hamesha **IAM role** dena chahiye. Role temporary credentials deta hai jo automatically rotate hote hain, isliye server par long-lived keys nahi chhodni padti. Teams ke liye har user par alag policy chipkaane ki jagah IAM groups use karo.

### Root account roz ke kaam se door rakho

Root user poore AWS account ka malik hota hai, isliye use roz ke deployments ya CLI kaam ke liye bilkul use mat karo. Root par MFA on karke use safe rakho aur daily kaam ke liye ek scoped IAM user ya role use karo.

| | IAM user | IAM role |
| --- | --- | --- |
| Kya hai | Insaan ki identity | Machine ya service ki identity |
| Syntax | User pe policy attach | Role pe wahi policy attach |
| Kab use karo | Jab koi insaan console ya CLI chalaye | Jab EC2 ya Lambda call kare |
| Speed ya memory | Lambi access key, rotate karni padti hai | Temporary credentials, key chipakti nahi |
| Common pitfall | Key ko git mein commit kar dena | Action star de dena role ko |

Machine ke liye role choose karo, kyunki temporary credentials lambi access key se kam leak karte hain.

### Baad mein kya jodoge

Agar baad mein objects padhne ki zaroorat pade, to list statement ko kholne ki jagah ek alag statement mein `s3:GetObject` likho aur `Resource` ko us specific bucket ke ARN (`arn:aws:s3:::your-bucket/*`) tak limit rakho. `Version` `2012-10-17` IAM policy language ka version batata hai, aur account IDs ya real bucket names template se bahar hi rakhe jaate hain.

### Request ka faisla asal mein kaise hota hai

Har call policy evaluation se guzarti hai, aur order important hai. Kahin bhi **explicit `Deny`** ho to woh har `Allow` ko hara deta hai, isliye deny statement aapka sabse strong tool hai. Agar koi statement action ko allow hi nahi karti, to result **implicit deny** hota hai — chuppi ka matlab hai na. Sirf explicit `Allow`, jiske khilaaf koi explicit `Deny` na ho, call ko aage jaane deta hai.

Yahan do policy families milti hain. **Identity policy** user, group, ya role pe attach hoti hai aur kehti hai ki woh identity kya kar sakti hai. **Resource policy** resource par hi baithti hai, jaise S3 bucket policy, aur andar `Principal` ka naam likhti hai jise woh allow ya deny karti hai. Ek hi account ke andar ek taraf ka allow kaafi ho sakta hai; do accounts ke beech dono taraf se allow chahiye. Do aur layers sirf permission ki hadd bandhti hain, deti kuch nahi: **permission boundary** user ya role ki maximum hadd tay karti hai, aur AWS Organizations ki **SCP** (service control policy) poore account ki hadd bandh deti hai. Admin policy bhi in haddo ke paar nahi ja sakti.

Isliye least privilege ek aadat hai, naara nahi. Sabse chhoti action list se shuru karo jo kaam kare, jahan API maane wahan `Resource` ko ek bucket ya table tak seemit rakho, aur tabhi bada karo jab asal call fail ho. Policy kisi pe attach karne se pehle IAM Policy Simulator ya `simulate-principal-policy` se test kar lo.

**Asli job mein:** aap `AccessDenied` error ko policy padh kar debug karoge, explicit deny dhoondhoge, aur poochoge ki allow identity par hai, resource par hai, ya kahin bhi nahi.

## Example

Neeche ki identity policy sirf buckets list karne deti hai. Isme `Principal` nahi hai, kyunki yeh identity par attach hoti hai.

```json list-buckets.json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListBucketsOnly",
      "Effect": "Allow",
      "Action": ["s3:ListAllMyBuckets"],
      "Resource": "*"
    }
  ]
}
```

Pehle policy banao, phir demo user par do actions simulate karo. ARN mein account ID `123456789012` clearly-sample placeholder hai, asli account nahi.

```sh
aws iam create-policy --policy-name ListBucketsOnly \
  --policy-document file://list-buckets.json
aws iam simulate-principal-policy \
  --policy-source-arn arn:aws:iam::123456789012:user/demo-reader \
  --action-names s3:ListAllMyBuckets s3:GetObject
```

Pehle result ka andaaza lagao, phir sample output padho. Neeche ka output simulator response ke shape ka sample hai.

```output
{
  "EvaluationResults": [
    {"EvalActionName": "s3:ListAllMyBuckets", "EvalDecision": "allowed"},
    {"EvalActionName": "s3:GetObject", "EvalDecision": "implicitDeny"}
  ]
}
```

Line by line padho: `s3:ListAllMyBuckets` `allowed` hai kyunki policy use naam se kehti hai. `s3:GetObject` `implicitDeny` hai kyunki koi statement use allow nahi karti — kisi ne deny likha hi nahi, phir bhi call fail hoti hai. Chuppi matlab na, yahi poora lesson hai.

Khud try karo: aap ek doosra statement jod do jisme `Effect: Deny` aur `Action: s3:ListAllMyBuckets` hai. Ab simulator kya kahega?

:::answer
Dono actions fail honge. `s3:ListAllMyBuckets` `explicitDeny` ban jayega, kyunki explicit deny pehle statement ke allow ko hara deta hai. `s3:GetObject` `implicitDeny` hi rahega. File mein statements ka order isse nahi badalta.
:::

## Common mistakes

- Seekhne ke liye `"Action": "*"` aur `"Resource": "*"` attach kar dena. Yeh full admin hai, aur key leak ho to account usi ka ho jaata hai.
- Yeh ummeed rakhna ki `Allow` explicit `Deny` ko hara dega. Kabhi nahi; deny hamesha jeet-ta hai.
- Identity policy ke andar `Principal` likh dena, ya bucket policy mein use chhod dena. Har family ka apna shape hai.
- EC2 server ya Lambda function mein lambi access key chipka dena. Machine ko temporary credentials wala role do.
- Access key ko Git mein commit kar dena. Secret sirf ek baar dikhta hai; password manager mein rakho aur leak ho to rotate karo.
- Root user se roz ka deploy karna. Root par MFA lagao, use alag rakho, aur scoped user ya role se kaam karo.

## Summary

- **Evaluation.** Explicit deny jeet-ta hai, chuppi implicit deny hai, aur sirf saaf allow call ko aage jaane deta hai.
- **Do families.** Identity policy user aur role par lagti hai; resource policy resource par baithti hai aur principal ka naam likhti hai.
- **Hadd.** Permission boundary aur SCP sirf maximum hadd bandhte hain; khud kuch dete nahi.
- **Least privilege.** Sabse chhoti action list se shuru karo, resource seemit rakho, aur asal failure par hi bada karo.
- **Machine ke liye role.** EC2 aur Lambda ko temporary credentials wala role milta hai, copy ki hui access key kabhi nahi.

Agle chapter VPC mein aap woh private network banaoge jiske andar yeh identities chalti hain.

## Practice

1. Ek role `arn:aws:s3:::demo-orders/*` par `s3:GetObject` allow karta hai, lekin bucket policy office IP range ke bahar sab ke liye `s3:GetObject` deny karti hai. Request ghar se aati hai. Allowed ya denied, aur kyun?

:::answer
Denied. Bucket policy explicit deny hai, aur explicit deny identity policy ke allow ko hara deta hai. Fix yeh hai ki allowed network se aao ya bucket policy jaan-boojh kar badlo — role mein aur allow jodna fix nahi hai.
:::

2. Ek naye Lambda function ko sirf logs likhne hain aur `orders` naam ki ek DynamoDB table padhni hai. Woh action list likho jisse aap shuru karoge.

:::answer
Function ke log group par `logs:CreateLogStream` aur `logs:PutLogEvents` se shuru karo, saath mein `orders` table ke ARN tak seemit `dynamodb:GetItem` aur `dynamodb:Query`. Na `dynamodb:*`, na jahan API table ARN maane wahan `Resource: "*"`. Action tabhi jodo jab asal call AccessDenied de.
:::

## Interview Q&A

:::qa
IAM kaise decide karta hai ki call allowed hai ya nahi?
---
Kahin bhi explicit deny ho to woh har allow ko hara deta hai. Agar kuch bhi action ko allow nahi karta, to woh implicit deny hai, matlab chuppi ka matlab na hai. Sirf explicit allow, jiske khilaaf deny na ho, call ko aage jaane deta hai.
:::

:::qa
Identity policy aur resource policy mein farak kya hai?
---
Identity policy user, group, ya role par attach hoti hai aur kehti hai ki woh identity kya kar sakti hai. Resource policy resource par, jaise bucket par, baithti hai aur principal ka naam likhti hai. Do accounts ke beech dono taraf se allow chahiye.
:::

:::qa
Machine ko access key ki jagah role kyun milta hai?
---
Role short-lived temporary credentials deta hai jo khud rotate hote hain, isliye server par koi lamba secret nahi baithta. Git ya disk image se leak hui key tab tak chalti hai jab tak koi notice na kare; role credential khud expire ho jaata hai.
:::

:::qa
Permission boundary aur SCP kya karte hain?
---
Yeh identity ya poore account ki maximum permission ki hadd bandhte hain, aur khud kuch dete nahi. Admin policy bhi hadd ke paar nahi ja sakti, aur isi se platform team account owner ko kuch kaam karne se rok-ti hai.
:::


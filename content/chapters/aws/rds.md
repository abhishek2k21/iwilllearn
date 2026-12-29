---
title: "RDS"
slug: rds
section: aws
description: "RDS managed database hai. Password JSON mein nahi hai, aur PubliclyAccessible false hai."
tags: ["rds", "aws", "postgres"]
code: none
template: concept
interview:
  prompt: "Your RDS database must survive an AZ failure, serve heavy reads, and never be reachable from the internet. In 90 seconds: Multi-AZ or read replica, and what network settings?"
  junior: "I will enable Multi-AZ so reads go to the standby and reduce load, and open the database port to my IP for debugging. Automated backups will restore it if something fails."
  senior: "Multi-AZ is a synchronous standby in another AZ that is not readable and fails over automatically; it buys availability. A read replica is asynchronous, readable, and can lag; it buys read scale, and production often runs both. PubliclyAccessible stays false in private subnets, with a security group allowing the DB port only from the app tier group, and humans use a bastion or tunnel. A restore creates a new instance with a new endpoint, so I test restores and keep the endpoint in config, not code."
---

## Why it matters

Database ko public internet par khol dene se koi bhi port scan aur brute-force attack try kar sakta hai, aur master password ko JSON mein likhne se woh Git history mein leak ho jaata hai. Production mein aap schema aur SQL likhte ho, jabki OS patching AWS sambhalta hai aur master password Secrets Manager mein safe rehta hai. Interviewer aksar database engine, `PubliclyAccessible` flag, aur Secrets Manager ke baare mein poochta hai.

## Definition

Ek analogy se shuru karte hain: RDS hotel ki kitchen jaisa hai — safai, gas, aur maintenance hotel ka kaam hai, menu aur recipe aapki hai. Waise hi patching aur backup AWS sambhalta hai, lekin schema aur SQL aapke hi rehte hain.

**Amazon RDS (Relational Database Service)** ek managed relational database service hai jahan aap PostgreSQL ya MySQL jaisa engine chunte ho aur AWS host provisioning, OS patching, aur automated backups handle karta hai, jabki aap schema design aur SQL queries par focus karte ho.

Neeche diye gaye chhote example mein `DBInstanceIdentifier` `demo-orders-db` hai, `MasterUsername` `demo_admin` hai, `ManageMasterUserPassword` `true` hai (taaki password JSON mein na likhna pade), `PubliclyAccessible` `false` hai, aur `AllocatedStorage` `20` GiB rakha gaya hai. Account ID aur generated endpoint is file mein nahi hain.

## How it works

### Aap SQL likhte ho, host AWS sambhalta hai

Is sample mein `postgres` engine aur chhota `db.t3.micro` instance class `20` GiB storage ke saath liya gaya hai—yeh sirf seekhne ke liye safe defaults hain, production sizing aapke data aur traffic par depend karti hai. Kyunki running RDS instance ka bill banta rehta hai, practice ke baad use band ya delete karna mat bhoolna. Connection endpoint instance create hone par console mein dikhta hai, aur saare API fields aap [RDS user guide](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html) mein dekh sakte ho.

### Password file se bahar rakho

Config mein `MasterUserPassword` likhne ki jagah `ManageMasterUserPassword: true` set karne se RDS master password ko AWS Secrets Manager mein generate aur manage karta hai. Database passwords ya connection strings kabhi Git mein commit mat karo aur na hi logs mein print karo; agar aapke account mein yeh feature available na ho to password console mein interactively enter karo.

### Public flag false rakho

`PubliclyAccessible: false` ka matlab hai database ko koi public IP nahi milega aur sirf aapke VPC ke andar se (jaise app servers ya bastion host se) hi connection aayega. Sirf laptop se direct connect karne ki suvidha ke liye ise `true` mat karna; database ko private subnets mein rakho aur security group (PostgreSQL ke liye port `5432`) sirf app tier tak restrict rakho.

### Backup aur delete

RDS automated backups aur snapshots support karta hai, jahan backup retention period aap apne recovery target ke hisaab se set karte ho. Production workloads mein high availability ke liye **Multi-AZ** deployment bhi enable kiya jaata hai taaki ek Availability Zone down hone par RDS automatically standby replica par failover kar sake. Dhyaan rakho ki delete karte waqt agar aap final snapshot na lo to saara data permanently chala jaata hai, isliye practice instances ko hamesha clear demo naam do taaki galti se koi real database delete na ho jaaye.

| | RDS | Database on your own EC2 |
| --- | --- | --- |
| Kya hai | Managed engine, aap SQL likhte ho | Aap host aur engine dono sambhalte ho |
| Syntax | `Engine` postgres, class, storage | Instance plus khud ka install |
| Kab use karo | Jab patch AWS kare aur aap schema likho | Jab host pe poora control chahiye |
| Speed ya memory | Class aur storage aap choose karte ho | Instance size plus aapka tuning |
| Common pitfall | Password JSON mein likh dena | Public port aur missed patch |

RDS choose karo jab aap SQL likhna chahte ho aur host ka patch roz ka kaam nahi banana chahte, kyunki password phir bhi file se bahar rehta hai.

### JSON mein kya hai aur kya nahi

Is template mein identifier, engine, class, storage, username, `PubliclyAccessible`, aur `ManageMasterUserPassword` shamil hain, jabki password, account ID, aur endpoint bahar rakhe gaye hain. Apne test ke hisaab se identifier aur class badlo, `PubliclyAccessible` ko `false` hi rakho, aur practice ke baad instance ko stop ya delete karna mat bhoolna.

### Multi-AZ read replica nahi hai

Yeh dono har interview mein mix hote hain, isliye inhe saaf alag rakho. **Multi-AZ** doosre Availability Zone mein synchronous standby rakhta hai. Writes dono par commit hote hain, standby **readable nahi** hota, aur agar primary ya uska AZ fail ho jaaye to RDS khud standby par failover kar deta hai, aam taur par ek-do minute mein, wahi endpoint rakhte hue. Aap doosri instance ke paise dete ho, isliye instance cost lagbhag double assume karo: jo class $0.017 per hour assume ki woh single-AZ mein lagbhag $12.41 per month hai aur Multi-AZ ke saath lagbhag $24.82 (current pricing check karna). Yeh paisa availability khareedta hai, speed nahi.

**Read replica** iska ulta tool hai. Replication asynchronous hai, isliye replica primary se peeche reh sakta hai — apni hi write ko replica se padho to purana data dikh sakta hai. Badle mein replica readable hota hai, isliye reporting queries aur read-heavy traffic primary se hat jaata hai, aur disaster ke waqt replica ko standalone database promote kiya ja sakta hai, uske lag ko sweekar karke. Multi-AZ tab chuno jab sawaal ho "yeh AZ mar jaaye to kya"; read replica tab jab sawaal ho "reads primary ko kuchal rahe hain". Production aksar dono chalata hai.

Backups tasveer poori karte hain. Automated backups retention window ke andar point-in-time restore dete hain, lekin restore ek **nayi** instance naye endpoint ke saath banata hai, isliye aapki app config badalni padegi — yeh usi database par undo button nahi hai. Zaroorat padne se pehle ek restore test karo; bina test kiya backup ummeed hai, plan nahi.

**Asli job mein:** aap database ko private subnets mein rakhoge, sirf app tier ke security group ko port 5432 tak pahunchne doge, aur design review mein failover aur replica lag ka farak samjhaoge.

## Example

Neeche ki create request `demo-orders-db` naam ki chhoti PostgreSQL instance banati hai. `PubliclyAccessible` `false` hai, aur password field hai hi nahi: `ManageMasterUserPassword` RDS ko master password Secrets Manager mein rakhne deta hai.

```json create-db.json
{
  "DBInstanceIdentifier": "demo-orders-db",
  "Engine": "postgres",
  "DBInstanceClass": "db.t3.micro",
  "AllocatedStorage": 20,
  "MasterUsername": "demo_admin",
  "PubliclyAccessible": false,
  "ManageMasterUserPassword": true
}
```

Use CLI se banao. Asli account mein aap apne VPC se DB subnet group aur security group bhi doge; woh IDs aapke account ki hain, isliye yahan invent nahi ki gayi.

```sh
aws rds create-db-instance --cli-input-json file://create-db.json \
  --query 'DBInstance.{Id:DBInstanceIdentifier,Status:DBInstanceStatus,Public:PubliclyAccessible}'
```

Pehle result ka andaaza lagao, phir sample output padho. Neeche ka output create response ke shape ka sample hai.

```output
{"Id": "demo-orders-db", "Status": "creating", "Public": false}
```

`Status: creating` ka matlab hai instance abhi provision ho raha hai; endpoint tab aata hai jab woh `available` ho jaaye. `Public: false` pakka karta hai ki public IP nahi hai — sirf aapka VPC us tak pahunch sakta hai, aur security group decide karta hai ki kaun sa tier connect karega.

Khud try karo: reports checkout writes ko slow kar rahi hain. Multi-AZ, read replica, ya dono — aur kyun?

:::answer
Read replica. Reports reads hain, isliye unhe readable replica par bhejo aur writes primary par rakho. Multi-AZ madad nahi karega: uska standby readable nahi hota. Yeh sweekar karo ki report data primary se thoda peeche ho sakta hai, jo reports aam taur par jhel leti hain.
:::

## Common mistakes

- `PubliclyAccessible: true` kar dena taaki laptop seedha connect ho jaaye. Uski jagah bastion, VPN, ya Session Manager tunnel use karo.
- `MasterUserPassword` ko JSON ya Git mein likh dena. RDS ko use Secrets Manager mein manage karne do, ya interactively daalo.
- Multi-AZ standby se padhne ki ummeed rakhna. Woh synchronous hai aur readable nahi; readable copies read replicas hain.
- Apni hi write ko read replica se padh kar lag ko bug kehna. Replication asynchronous hai; read-after-write ko primary par bhejo.
- Bina final snapshot ke instance delete kar dena, ya restore kabhi test na karna. Dono sabse bure waqt par pata chalte hain.
- Practice instance chalta chhod dena. Woh EC2 ki tarah per hour bill banata hai, aur Multi-AZ instance cost lagbhag double kar deta hai.

## Summary

- **Managed.** Aap engine chunte ho aur SQL likhte ho; AWS host provision karta hai, patch karta hai, aur automated backups chalata hai.
- **Private.** `PubliclyAccessible: false`, private subnets, aur tight security group database ko internet se door rakhte hain.
- **Password.** Files mein password nahi: RDS use Secrets Manager mein manage karta hai.
- **Multi-AZ.** Synchronous standby, readable nahi, automatic failover — lagbhag double instance cost par availability khareedta hai.
- **Read replicas.** Asynchronous aur readable, lag ke saath — yeh read scale khareedte hain, failover nahi.

Agle chapter IAM mein aap decide karoge ki kaun si AWS action kaun, aur kis par, chala sakta hai.

## Practice

1. Checkout writes ko AZ failure jhelna hai, aur ek dashboard order totals padhta hai jo kuch seconds purane ho sakte hain. Kaun se features on karoge, aur har ek kya bachata hai?

:::answer
Checkout ke liye Multi-AZ: primary ka AZ fail ho to synchronous standby khud sambhal leta hai, wahi endpoint rakhte hue. Dashboard ke liye read replica: reads primary se hat jaate hain, aur totals ke liye kuch seconds ka replica lag chalega. Ek doosre ki jagah nahi leta.
:::

2. Assume karo aapki instance class $0.04 per hour hai. Single-AZ mein monthly instance cost kya hai, aur Multi-AZ ke saath? 730 hours use karo.

:::answer
Single-AZ: 0.04 × 730 = $29.20 per month. Multi-AZ doosri instance chalata hai, isliye lagbhag double: storage aur backups se pehle lagbhag $58.40 per month. Yeh doubling automatic failover ki keemat hai, extra read capacity ki nahi.
:::

## Interview Q&A

:::qa
Multi-AZ aur read replica mein farak?
---
Multi-AZ doosre AZ mein synchronous standby rakhta hai jo readable nahi hota aur failure par khud sambhal leta hai — yeh availability khareedta hai. Read replica asynchronously replicate karta hai, readable hota hai, aur peeche reh sakta hai — yeh read scale khareedta hai. Dono alag problems solve karte hain aur production aksar dono chalata hai.
:::

:::qa
RDS database ko internet se door kaise rakhte ho?
---
PubliclyAccessible false, private subnets, aur security group jo database port sirf app tier ke group se accept kare. Insaan ki access ke liye bastion ya tunnel use karte hain, public database port kabhi nahi.
:::

:::qa
Automated backup restore karne par kya hota hai?
---
RDS ek nayi instance naye endpoint ke saath banata hai, retention window ke andar aapke chune point in time par restored. App config ko naye endpoint ki taraf point karna padta hai, isliye incident se pehle restore test karte hain.
:::


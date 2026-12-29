---
title: "VPC"
slug: vpc
section: aws
description: "A VPC is your private network inside AWS. 10.0.0.0/16 is an example range, not a company's network."
tags: ["vpc", "aws", "cidr"]
code: none
template: concept
interview:
  prompt: "Design the network for a web app: public load balancer, private app and database, outbound patching. In 90 seconds: subnets, routes, security groups, and the NAT cost trap?"
  junior: "I will make one public subnet for everything and use security groups to block unwanted ports. A NAT gateway in one AZ is enough for the private servers to reach internet."
  senior: "Public or private is decided by the route table, not the name: public routes 0.0.0.0/0 to an Internet Gateway, private has no IGW route, so ALB sits public while app and DB sit private across 2 AZs. Security groups are stateful and instance-level with allow rules only; NACLs are stateless subnet guards needing both directions including ephemeral ports. NAT bills per hour plus per GB, about 32.85 dollars a month idle at 0.045 an hour, and one per AZ multiplies it, so I use gateway endpoints for S3 and DynamoDB to skip NAT where possible."
---

## Why it matters

Overlapping CIDR ranges make peering two VPCs painful later, and opening SSH (`22`) to `0.0.0.0/0` exposes your servers to the entire internet. In production, databases live in private subnets while only load balancers or web tiers sit in public subnets. Interviewers ask about CIDRs, public versus private subnets, and security groups to test your cloud networking fundamentals.

## Definition

Start with an analogy: a VPC is your walled colony inside the AWS city. The street near the gate is public, the houses inside are private. A subnet is one neighbourhood of the colony, and a security group is the lock on each house's door.

A **VPC (Virtual Private Cloud)** is your logically isolated private network inside AWS. Inside a VPC, you carve out smaller IP address ranges called **subnets**, written in **CIDR** notation (such as the RFC 1918 private block `10.0.0.0/16`).

In the sample request below, only `CidrBlock` (`10.0.0.0/16`) and the placeholder `Name` tag (`demo-vpc`) are specified. Account-generated IDs (`vpc-...`, `subnet-...`, `sg-...`) are omitted until AWS creates the resources.

## How it works

### A CIDR is a range

`10.0.0.0/16` is a standard private IPv4 block giving you 65,536 addresses. If you ever plan to peer or connect two VPCs, give each one a non-overlapping CIDR range from the start. Note also that `ResourceType` is set to `vpc` so the `Name` tag applies to the VPC itself, and keep valid JSON syntax without trailing commas. You can check all parameters in the [Amazon VPC guide](https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html).

### Public subnets vs private subnets

A subnet is a smaller CIDR slice inside the VPC (usually tied to one Availability Zone). A **public subnet** has a route in its route table pointing `0.0.0.0/0` to an **Internet Gateway (IGW)**, whereas a **private subnet** has no direct route to an IGW. Keep databases in private subnets and place only internet-facing entry points (like load balancers) in public subnets; if a private subnet needs outbound internet access for OS updates, route it through a billable **NAT Gateway** in a public subnet.

### Security groups vs network ACLs

A **security group** acts as a stateful virtual firewall attached to an instance or database—you write allow rules by port and source CIDR (never `0.0.0.0/0` for SSH or databases), and return traffic is automatically permitted. A **network ACL (NACL)** is an optional stateless subnet-level filter where both inbound and outbound rules must be written explicitly; start with security groups for day-to-day port rules before touching the default NACL.

| | Security group | Network ACL |
| --- | --- | --- |
| What it is | A firewall on an instance or a database | An extra filter on the subnet |
| Syntax | Allow a port and a source | Numbered rules, allow or deny |
| When to use | The daily rule, learn this first | When the subnet needs an extra filter |
| Speed or memory | Return traffic is allowed on its own | Stateless, so return traffic is written separately |
| Common pitfall | Giving SSH `0.0.0.0/0` | A wrong rule closes the whole subnet |

Choose a security group first, because the daily port rule is written there and return traffic does not need a separate line.

### The ids that are absent

AWS generates the VPC ID (`vpc-...`) when you create the network, after which you add subnets, route tables, and security groups that open only the required application ports. The sample stops at the VPC CIDR so the core network boundary stays clear.

### Route tables decide what public means

A subnet is not public because of a checkbox. It is public because its **route table** sends `0.0.0.0/0` to an **Internet Gateway (IGW)**, and private because no such route exists. Every route table also has an implicit `local` route for the VPC CIDR, so subnets inside one VPC can always reach each other at the network layer; security groups then decide which ports actually connect. A subnet lives in exactly one Availability Zone, so a design that must survive one AZ failure needs subnets in at least two AZs.

Private subnets often still need outbound internet for patches and API calls. A **NAT gateway** in a public subnet gives them outbound-only access: connections can start inside, but nothing outside can start one in. NAT is the classic cost trap. Assume rates of $0.045 per hour plus $0.045 per GB processed (check current pricing for your region): one NAT gateway left running costs 0.045 × 730 ≈ $32.85 a month before any data, and 100 GB through it adds 100 × 0.045 = $4.50. One NAT per AZ is the highly available pattern, so three AZs means about $98.55 a month in hourly charges alone; a single shared NAT is cheaper but becomes a single point of failure and pulls traffic across AZs, which itself is billed per GB. For S3 and DynamoDB, a **gateway VPC endpoint** avoids NAT entirely and has no hourly charge, which is why it is usually the first fix.

### Failure modes worth naming

If the NAT gateway's AZ goes down, private subnets routing through it lose outbound access even though their own AZ is healthy — that is the argument for AZ-local NAT. If you open SSH or a database port to `0.0.0.0/0` in a security group, the whole internet can try that port; scope the source to your IP or to another security group, for example letting the database accept 5432 only from the app tier's group. And if two VPCs share a CIDR range, you cannot peer them later without renumbering, so pick non-overlapping ranges on day one.

**Where you'll see this in a real job:** you will place load balancers in public subnets, app servers and databases in private ones, and explain a surprise NAT bill line by line.

## Example

The request below creates a VPC with CIDR `10.0.0.0/16` and a name tag. That range is a standard private example block, not any company's network.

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

After creating it, read the route table back. The IDs with `demo` in them are clearly-sample placeholders; real IDs are generated inside your account.

```sh
aws ec2 create-vpc --cli-input-json file://create-vpc.json
aws ec2 describe-route-tables \
  --filters Name=vpc-id,Values=vpc-0demo1234567890a \
  --query 'RouteTables[].Routes[].{Dest:DestinationCidrBlock,Target:GatewayId}'
```

First guess the result, then read the sample output. The output below is a sample of the route list shape.

```output
[
  {"Dest": "10.0.0.0/16", "Target": "local"},
  {"Dest": "0.0.0.0/0", "Target": "igw-0demo1234567890a"}
]
```

Two routes matter. `10.0.0.0/16` to `local` means traffic inside the VPC stays inside. `0.0.0.0/0` to the IGW is what makes a subnet using this table public. Delete that second route and the same subnet becomes private — nothing else changes.

Try it yourself: a private subnet needs to download OS patches. Which route do you add, and where does the NAT gateway itself live?

:::answer
Add `0.0.0.0/0` pointing to a NAT gateway, not to the IGW. The NAT gateway lives in a public subnet, because it needs the IGW route to reach the internet. Inbound connections from outside still cannot start, which is the point of private.
:::

## Common mistakes

- Opening SSH (22) or a database port to `0.0.0.0/0`. Scope the source to your IP or to the app tier's security group.
- Calling a subnet private while its route table still sends `0.0.0.0/0` to the IGW. The route table decides, not the name tag.
- Leaving a NAT gateway running after practice. At an assumed $0.045/hour it is about $32.85 a month even with zero traffic.
- Using one shared NAT for every AZ without naming the trade-off: cheaper, but one AZ failure cuts outbound access for all.
- Copying the same CIDR into every project. Overlapping ranges cannot be peered later without renumbering.
- Writing return-traffic rules for a security group, or forgetting them in a NACL. Security groups are stateful; NACLs are stateless and need both directions, including ephemeral ports.

## Summary

- **VPC.** Your private network inside AWS; `10.0.0.0/16` here is an example range with 65,536 addresses.
- **Public vs private.** The route table decides: `0.0.0.0/0` to an IGW is public, no IGW route is private.
- **NAT cost.** Outbound-only access for private subnets, billed hourly plus per GB; AZ-local NAT is the HA pattern.
- **Security group vs NACL.** Groups are stateful and attach to instances; NACLs are stateless and guard whole subnets.
- **Plan CIDRs.** Non-overlapping ranges on day one keep peering possible later.

Next chapter, load balancer: you will put one front door in the public subnets and keep the targets behind it.

## Practice

1. Your VPC is `10.0.0.0/16`. You need four subnets across two AZs: public and private in each. Give each subnet a `/24` CIDR and say how many addresses each has.

:::answer
One clean split: public-a `10.0.1.0/24`, private-a `10.0.2.0/24`, public-b `10.0.3.0/24`, private-b `10.0.4.0/24`. A `/24` has 256 addresses, of which AWS reserves 5 per subnet, leaving 251 usable. The exact numbers can differ; what matters is no overlap and both AZs covered.
:::

2. A private app server must read from S3 all day, and the NAT bill is the biggest line. Name two fixes and the trade-off of each.

:::answer
First, add a gateway VPC endpoint for S3: S3 traffic then skips NAT, and the endpoint has no hourly charge. Second, check whether one NAT per AZ is really needed for this workload; dropping to one shared NAT cuts the hourly cost but makes that AZ a single point of failure and adds cross-AZ data charges.
:::

## Interview Q&A

:::qa
What makes a subnet public or private?
---
Its route table. A public subnet routes 0.0.0.0/0 to an Internet Gateway; a private subnet has no IGW route. The name tag means nothing — only the route decides.
:::

:::qa
Security group versus network ACL?
---
A security group attaches to an instance and is stateful, so return traffic is allowed automatically and you write allow rules only. A NACL guards a whole subnet, is stateless, and needs numbered allow or deny rules in both directions, including ephemeral ports.
:::

:::qa
Why is NAT gateway a cost trap?
---
It charges per hour plus per GB processed, so an idle one still bills — at an assumed $0.045 an hour, about $32.85 a month. One per AZ is the highly available pattern, which multiplies that, so teams use gateway endpoints for S3 and DynamoDB to skip NAT where they can.
:::


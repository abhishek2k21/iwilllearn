---
title: "EC2"
slug: ec2
section: aws
description: "EC2 is a virtual machine. ami-placeholder is not a real AMI id, and the file has no account id."
tags: ["ec2", "aws", "ami"]
code: none
template: concept
interview:
  prompt: "You are deploying a stateless Spring Boot API on EC2 behind an ALB. In 90 seconds: how do you secure credentials, restrict network access, and survive an AZ outage?"
  junior: "We put AWS access keys in application.yml on an EC2 instance, open port 8080 to 0.0.0.0/0, and keep an EBS snapshot for backup."
  senior: "Never store static IAM keys on EC2—attach an IAM Instance Profile with least-privilege permissions. Place EC2 instances in private subnets across >=2 AZs behind an Auto Scaling Group + public ALB, restrict the instance Security Group to accept 8080 only from the ALB Security Group (never 0.0.0.0/0), and front RDS in private subnets."
---

## Why it matters

Leaving an EC2 instance running continues to generate charges even when it sits completely idle, and copying a stale AMI ID from a tutorial can boot the wrong operating system image. In a real workflow, you pick a region-specific AMI, an instance type, and a descriptive name tag while keeping account IDs and secrets out of your config files. Interviewers ask about AMIs, instance types, and the difference between stopping and terminating an instance to check your operational fundamentals.

## Definition

Start with an analogy: EC2 is not buying a house, it is renting a hotel room — you pick the size, and the bill runs while you hold the room, even while you sleep. The AMI is the room's ready setup, in place before you arrive.

**Amazon EC2 (Elastic Compute Cloud)** provides resizable virtual machines (instances) in the AWS cloud so you can run workloads without buying physical hardware. You choose an operating system image, select a compute and memory size, and launch the instance. An **AMI (Amazon Machine Image)** is the prepackaged disk template containing the OS and initial software used to boot that machine.

In the sample request below, `ImageId` is set to `ami-placeholder` as a non-functional stand-in, `InstanceType` is `t3.micro` for lightweight testing, `MinCount` and `MaxCount` are both `1`, and the `Name` tag is `demo-web`. Account-specific values such as a security group ID, key pair, and AWS account ID are intentionally omitted.

## How it works

### Image, type, and count

`ImageId` tells EC2 which disk image to boot from. Because AMI IDs vary by AWS region, you should always look up a valid `ami-...` ID from the current region's catalog rather than copying a placeholder from an example. `t3.micro` is a real instance type suitable for small experiments, though production sizing should be driven by actual CPU and memory measurements.

`MinCount` and `MaxCount` are both `1` because this example focuses on launching a single demo machine. A single EC2 instance is still a single point of failure, so production workloads typically place multiple instances behind a load balancer and an Auto Scaling group. You can check the full parameter list in the [EC2 concepts guide](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html).

### Name tags are labels, not security

`TagSpecifications` attaches `Name: demo-web` so you can easily identify the instance in the AWS Console. Tags are purely organizational metadata—they do not control network access, which is handled separately by security groups and subnets. Region values and 12-digit account IDs are also kept out of the sample JSON so the template stays portable and account-agnostic.

### Keys and secrets stay out of the config

An SSH key pair lets you log in to an instance, but you should never embed a private key in a launch config or commit it to Git. This sample omits `KeyName` to avoid fake key references, and if you add a user data startup script later, keep secrets out of it as well since user data can appear in instance logs.

When adapting this JSON for your own account, keep valid JSON syntax (double quotes, no trailing commas) and update `ImageId` from the catalog, `InstanceType` for your workload, and the `Name` tag value while leaving `MinCount` at `1` during initial testing.

### Stop and terminate are different

A running instance costs money whether or not it serves traffic, so remember to stop or terminate practice instances as soon as you finish. **Stopping** an instance shuts down the compute layer while keeping the attached EBS root volume (which still incurs storage charges), whereas **terminating** permanently deletes the instance and, by default, its root volume. Both actions are separate API calls from launching an instance.

| | Stop | Terminate |
| --- | --- | --- |
| What it is | Instance off, disk often remains | The instance is removed |
| Syntax | A separate stop API, not in this JSON | A separate terminate API, not in this JSON |
| When to use | After practice, when you still need the disk | When the demo machine should end |
| Speed or memory | Compute stops, storage can remain | Compute and the instance both go |
| Common pitfall | Treating off as a reason to ignore the bill | Data on the disk goes without a second thought |

After practice, choose stop when you still need the disk, and terminate when the demo machine should end, because a running instance keeps costing money.

### What the file leaves out

Account IDs, passwords, real bucket names, and security group IDs are omitted so the template stays safe and reusable. Read the JSON from top to bottom—image, type, counts, and tag—and remember that the IDs in the example are sample placeholders, not IDs from a real account.

### Storage, identity, and the bill

An instance boots from an AMI onto a root volume. With **EBS** volumes the disk lives separately from the machine, so stopping an EBS-backed instance keeps the disk (and its storage charge) while compute billing stops. **Instance store** is the opposite: fast local disk that disappears when the instance stops or terminates, so it suits caches and scratch data, never the only copy of anything. Terminate deletes the instance, and by default its root EBS volume goes with it; extra volumes survive only if their delete-on-termination flag says so.

Give the instance an **IAM role**, never a copied access key. Code on the box then gets temporary credentials automatically, and you can tighten the role without touching the machine. The same care applies to user data startup scripts: they are visible through the API, so passwords and tokens do not belong in them.

Cost is where beginners get hurt. Assume a `t3.micro` at $0.0104 per hour (check current pricing): left running all month that is 0.0104 × 730 ≈ $7.59 for a machine nobody is using, plus EBS storage, plus an idle Elastic IP at an assumed $0.005 per hour ≈ $3.65 a month for an address attached to nothing. Spot instances cut compute cost sharply in exchange for interruption when AWS needs the capacity back, which fits batch jobs that can restart and not a database. The pick rule: on-demand while learning, spot only for interruptible work, and stop or terminate practice machines the same day.

**Where you'll see this in a real job:** you will launch instances from a launch template behind a load balancer, read their logs when health checks fail, and hunt idle machines in the bill.

## Example

The request below launches one `t3.micro` named `demo-web`. `ami-placeholder` is not a real AMI ID; take the real `ami-...` ID for your region from the catalog, because AMI IDs differ per region.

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

Launch, then stop the practice machine when you are done. The instance ID with `demo` in it is a clearly-sample placeholder.

```sh
aws ec2 run-instances --cli-input-json file://run-instances.json \
  --query 'Instances[].{Id:InstanceId,State:State.Name,Type:InstanceType}'
aws ec2 stop-instances --instance-ids i-0demo1234567890a
```

First guess the result, then read the sample output. The output below is a sample of the launch response shape.

```output
[
  {"Id": "i-0demo1234567890a", "State": "pending", "Type": "t3.micro"}
]
```

The state starts as `pending` while the machine boots, then becomes `running` — and billing runs while it is running, used or not. `stop-instances` ends compute billing but keeps the EBS disk; terminate is the separate call that removes the instance.

Try it yourself: your practice instance holds the only copy of a report on its root volume. Stop or terminate, and what survives?

:::answer
Stop it. Stopping keeps the EBS root volume, so the report survives and only storage charges continue. Terminate would delete the instance and, by default, the root volume with the report on it. Better still: copy the report to S3, then terminate without fear.
:::

## Common mistakes

- Copying an AMI ID from a tutorial in another region. AMI IDs are region-specific; use your region's catalog.
- Forgetting a running practice instance. At an assumed $0.0104/hour a forgotten `t3.micro` is about $7.59 a month, and bigger types hurt more.
- Putting a long-lived access key or a password in user data. Use an IAM role, and keep secrets in Secrets Manager.
- Storing the only copy of data on instance store, or on a root volume you later terminate. EBS and S3 are the durable places.
- Opening SSH to `0.0.0.0/0` in the security group. Scope it to your IP, or use Session Manager and skip the open port.
- Treating stop and terminate as the same. Stop keeps the disk; terminate removes the instance and usually its root volume.

## Summary

- **Instance.** A virtual machine: AMI picks the disk image, instance type picks CPU and memory size.
- **Storage.** EBS survives stop; instance store does not. Terminate deletes the instance and by default its root volume.
- **Identity.** The instance gets an IAM role with temporary credentials, never a copied access key.
- **Cost.** Running bills by the hour even when idle; idle Elastic IPs and forgotten volumes bill too.
- **Single point of failure.** One instance alone is not production; a load balancer and Auto Scaling group come later.

Next chapter, S3: you will store files as objects instead of on a machine's disk.

## Practice

1. A batch job runs 3 hours a night, can restart from a checkpoint, and uses a machine assumed to cost $0.10/hour on-demand or $0.03/hour on Spot. What does each cost per 30-night month, and which do you pick?

:::answer
On-demand: 0.10 × 3 × 30 = $9.00 a month. Spot: 0.03 × 3 × 30 = $2.70 a month. Pick Spot, because the job checkpoints and can restart after an interruption; keep the checkpoint in S3 or EBS, not on instance store that vanishes with the machine.
:::

2. Your app server must read one S3 bucket and nothing else in AWS. How does it get permission, and what do you not do?

:::answer
Attach an IAM role to the instance with a policy allowing only the needed S3 actions on that bucket's ARN. Do not create an access key and copy it onto the disk or into user data: it never expires on its own and leaks with any disk snapshot or Git commit.
:::

## Interview Q&A

:::qa
AMI versus instance type — what does each decide?
---
The AMI is the disk template the machine boots from, including the operating system. The instance type is the size: how much CPU and memory the machine gets. AMI IDs differ per region, so you pick them from your own region's catalog.
:::

:::qa
Stop versus terminate?
---
Stop shuts the machine down and keeps its EBS volumes, so compute billing ends but storage charges continue. Terminate removes the instance and by default deletes its root volume, so anything only on that disk is gone.
:::

:::qa
How should an EC2 instance call other AWS services?
---
Through an IAM role attached to the instance, which supplies temporary credentials that rotate automatically. You never copy a long-lived access key onto the machine, because it leaks with snapshots and never expires by itself.
:::


---
title: "Autoscaling"
slug: autoscaling
section: aws
description: "An Auto Scaling group keeps a desired count. Min 1, max 2, and desired 1 are lesson choices."
tags: ["autoscaling", "aws", "asg"]
code: none
template: concept
interview:
  prompt: "Your EC2 fleet must survive an AZ failure and a traffic spike without the bill exploding. In 90 seconds: how do min, desired, and max plus a scaling policy achieve that?"
  junior: "I will set min 1, max 10, desired 2 and enable autoscaling on CPU. AWS will add instances when traffic comes and remove them later, so cost stays low."
  senior: "Min is the floor, desired is the count the group defends by launching or terminating, and max is a hard ceiling I set from cost math, because max is the worst-case bill. I spread subnets across at least 2 AZs so one AZ loss still leaves capacity, use target tracking, say average CPU 50 percent like a thermostat, with warmup so fresh instances do not distort the metric, and health checks replace sick instances. A new AMI rolls via launch template update plus instance refresh keeping a minimum healthy percentage, so a broken template is caught before the whole fleet turns over."
---

## Why it matters

If an instance crashes and nothing replaces it, users lose access to that service. On the other hand, setting a huge `MaxSize` can accidentally spin up dozens of machines after a small misconfiguration or traffic spike. In production, an Auto Scaling group keeps your fleet near a desired count, using `MinSize` as a floor and `MaxSize` as a safety ceiling. Interviewers ask about those three capacity numbers, ELB health checks, and scale-in behavior to see if you understand how availability and cost control work together.

## Definition

Start with an analogy: a restaurant manager adds tables as the crowd grows, but never beyond a limit, and a sick waiter is replaced. An Auto Scaling group is that manager: `MinSize` and `MaxSize` are the limit, and an unhealthy instance gets replaced.

An **Auto Scaling group (ASG)** is an AWS construct that maintains a fleet of EC2 instances around a target count, automatically replacing unhealthy or terminated machines. Unlike a load balancer—which routes incoming traffic to healthy targets—an ASG manages the number of running instances behind it.

In the sample configuration below, `MinSize` is `1`, `MaxSize` is `2`, and `DesiredCapacity` is `1`. These values are conservative lesson defaults rather than production load-test numbers. `HealthCheckType` is set to `ELB`, the name `demo-orders-asg` is a placeholder, and account-specific fields such as subnet IDs, a launch template ID, and an account ID are intentionally omitted.

## How it works

### The order of the three numbers

`MinSize` acts as the floor so the instance count never drops below it, `DesiredCapacity` is the target count the group tries to maintain, and `MaxSize` is the ceiling. Here the floor is `1`, the target is `1`, and the ceiling is `2`, keeping the lesson bounded to at most two machines. The group rejects any configuration that violates the ordering rule `MinSize <= DesiredCapacity <= MaxSize`. You can verify the exact API field names in the [EC2 Auto Scaling guide](https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html).

In real deployments, scaling policies adjust `DesiredCapacity` automatically based on CPU utilization or request count per target. This sample omits a scaling policy and CPU threshold because those thresholds depend on your measured traffic profile rather than a generic blog number. Master the manual capacity bounds first, and then layer automatic scaling policies on top.

### Health checks and instance replacement

Setting `HealthCheckType` to `ELB` tells the Auto Scaling group to trust the load balancer's health check rather than relying solely on EC2 status checks. When a target fails its load balancer health check, the ASG terminates it and launches a replacement from a launch template (`lt-...`) instead of expecting someone to SSH in and patch the broken machine.

**Scale out** adds instances when load rises, while **scale in** removes instances when load drops. Because this sample has no scaling policy, neither happens automatically here, but the terminology matters in interviews. During scale-in, active users may still have open requests on an instance, so the load balancer should drain existing connections before the ASG terminates the machine (check the docs for the default connection-draining timeout).

### Subnets and launch templates

An ASG needs subnets (`VPCZoneIdentifier`) so it knows which Availability Zones and networks can host new instances, along with a launch template that bundles the AMI, instance type, and user data. The sample omits those IDs—and keeps `MaxSize` at `2` as a budget guardrail—because subnet and template IDs belong to your own AWS account and should never be copied from static examples. Remember that `DesiredCapacity: 1` boots one billable machine as soon as you create a real group, though nothing on this page provisions live AWS resources.

| | Load balancer | Auto Scaling group |
| --- | --- | --- |
| What it is | Sends traffic to healthy targets | Keeps a count of instances |
| Syntax | A target group and `/health` | Min, desired, max, health type |
| When to use | When the user arrives through one DNS name | When a dead machine needs a new one |
| Speed or memory | Time for the check | Boot time of a new instance |
| Common pitfall | Health always returns 200 | A huge max, and the bill jumps |

You want both, but the work differs: the balancer sends traffic, and the ASG keeps the count. Choose the ASG for the count.

### The order of learning

Build your AWS stack in order: first a VPC, then an EC2 instance, then a load balancer, and finally an Auto Scaling group. An ASG cannot boot instances without subnets, which is why the sample omits account-specific IDs while keeping the capacity structure clear.

### Scaling policies and instance refresh

Desired capacity is the number the group defends; policies move it. **Target tracking** is the usual choice: you name a metric and a target, such as average CPU at 50%, and AWS adjusts desired capacity to hold it there, like a thermostat. **Step scaling** reacts to alarm thresholds with fixed jumps, and **scheduled scaling** raises capacity before a known rush, such as a morning peak. Whatever the policy, min and max still bound it — max is your budget ceiling, so set it from cost, not hope: if one instance is assumed at $0.04 per hour, a max of 10 caps compute near 10 × 0.04 × 730 ≈ $292 a month, while a careless max of 100 caps it near $2,920.

New instances need time: boot, pull code, warm caches. A **health check grace period** stops the group from killing instances that are still starting, and target tracking's warmup keeps fresh capacity from distorting the metric. Scale-in is the dangerous direction: the balancer should drain connections (deregistration delay) before the instance terminates, or in-flight requests die.

When you change the launch template — a new AMI or app version — running instances do not change by themselves. An **instance refresh** rolls the fleet: it replaces instances in batches, keeping a minimum healthy percentage in service, so the fleet converges on the new template without downtime. Failure mode to know: if the new template is broken, refresh plus ELB health checks can cycle instances forever, launching and killing; watch the activity history and stop the refresh rather than letting it churn.

**Where you'll see this in a real job:** you will set min, desired, and max from traffic and budget, roll new AMIs with instance refresh, and read scaling activity history when capacity misbehaves.

## Example

The group below keeps one instance, never below one and never above two, and trusts the load balancer's health check. Those numbers are lesson choices, not a measured load test.

```json asg.json
{
  "AutoScalingGroupName": "demo-orders-asg",
  "MinSize": 1,
  "MaxSize": 2,
  "DesiredCapacity": 1,
  "HealthCheckType": "ELB"
}
```

Create the group with a launch template and subnets in two AZs, then describe it. Subnet IDs containing `demo` are clearly-sample placeholders.

```sh
aws autoscaling create-auto-scaling-group --cli-input-json file://asg.json \
  --launch-template LaunchTemplateName=demo-orders-lt,Version='$Latest' \
  --vpc-zone-identifier subnet-0demo1234567890a,subnet-0demo1234567890b
aws autoscaling describe-auto-scaling-groups \
  --auto-scaling-group-names demo-orders-asg \
  --query 'AutoScalingGroups[].{Min:MinSize,Desired:DesiredCapacity,Max:MaxSize,Instances:length(Instances)}'
```

First guess the result, then read the sample output. The output below is a sample of the describe response shape.

```output
[{"Min": 1, "Desired": 1, "Max": 2, "Instances": 1}]
```

`Min 1, Desired 1, Max 2` with one instance means the group is at its target. Kill that instance and the group launches a replacement to return to desired — that self-healing is the core behaviour, even before any scaling policy exists.

Try it yourself: traffic doubles every morning at 9 and falls at night. Which policy fits, and what still protects the budget?

:::answer
Scheduled scaling to raise desired capacity before 9, or target tracking on CPU or request count to react automatically; scheduled is calmer when the pattern is known. MaxSize still caps everything, so even a bad metric or a traffic spike cannot launch past the ceiling you set from cost.
:::

## Common mistakes

- Setting `MaxSize` to 100 without doing the cost math. Max is a budget ceiling; a spike or bad metric will spend up to it.
- Desired capacity outside the min–max range. The order `MinSize <= DesiredCapacity <= MaxSize` must hold.
- No health check grace period, so slow-booting instances get killed and replaced in a loop.
- Updating the launch template and expecting running instances to change. They do not; run an instance refresh.
- Scale-in with no deregistration delay, killing in-flight requests. Let the balancer drain first.
- One subnet in one AZ for the whole group. An AZ failure then takes the whole fleet; spread across at least two.

## Summary

- **Three numbers.** Min is the floor, desired is the defended target, max is the budget ceiling.
- **Policies.** Target tracking holds a metric, step scaling jumps on alarms, scheduled scaling prepares for known rushes.
- **Health.** ELB health checks replace broken instances; a grace period protects instances still booting.
- **Instance refresh.** Template changes roll out in batches, keeping a minimum healthy share in service.
- **Cost cap.** Max times instance price is your worst-case compute bill — compute it before you set it.

Next chapter, Lambda: you will run code on events with no instances to scale at all.

## Practice

1. One instance handles about 200 requests per second at your CPU target, and peak traffic is 900 requests per second. Assume $0.04 per instance-hour. What desired capacity covers peak, and what is the monthly cost if that capacity ran all month?

:::answer
900 / 200 = 4.5, so 5 instances at peak. Running 5 all month costs 5 × 0.04 × 730 = $146. In practice target tracking scales down off-peak, so the real bill is lower; set max a little above 5, not at 100.
:::

2. You publish a new AMI and update the launch template, but users still see the old app version an hour later. What did you miss?

:::answer
Running instances never pick up template changes by themselves. Start an instance refresh so the fleet is replaced in batches with the new template, keeping a minimum healthy percentage in service, and watch target health as new instances register.
:::

## Interview Q&A

:::qa
What do min, desired, and max mean in an Auto Scaling group?
---
Min is the floor the group never goes below, desired is the target count it defends by launching or terminating instances, and max is the ceiling it never exceeds. Max doubles as a budget cap, so you set it from cost math.
:::

:::qa
How does target tracking scaling work?
---
You pick a metric and a target value, like average CPU at 50 percent, and AWS adjusts desired capacity to hold the metric there, like a thermostat. Min and max still bound it, and warmup time keeps fresh instances from distorting the metric.
:::

:::qa
How do you roll a new AMI onto a running fleet?
---
Update the launch template, then start an instance refresh. It replaces instances in batches while keeping a minimum healthy percentage in service, so the fleet converges on the new template without downtime — and you watch health so a broken template does not cycle forever.
:::


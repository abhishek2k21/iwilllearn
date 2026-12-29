---
title: "Load balancer"
slug: load-balancer
section: aws
description: "A load balancer sends traffic to healthy targets. /health must return 200. The counts are lesson choices."
tags: ["elb", "aws", "health-check"]
code: none
template: concept
interview:
  prompt: "Users get 503s from your ALB even though instances look running. In 90 seconds: where do you look first, and how do you design the health check so one outage does not empty the target group?"
  junior: "503 means the server is down, so I will restart the instances and check the load balancer listener. Health check should test the database also, so only fully healthy servers get traffic."
  senior: "503 usually means no healthy targets, so I read each target state and reason first, then verify app port, security groups, and that /health returns 200 on the instance itself. The health check stays shallow, process up and responding, because checking a shared database means one DB outage marks every target unhealthy and the ALB fails open anyway. ALB is layer 7 with host and path routing and TLS termination; NLB is layer 4 for raw TCP, static IPs, and lowest latency, so I pick ALB for web apps by default."
---

## Why it matters

Pointing users directly at a single instance IP means all traffic stops the moment that machine goes down, and configuring a `/health` endpoint that always returns `200` hides broken apps behind a false healthy status. In production, users connect through a single load balancer DNS name while `/health` reports whether the service is genuinely ready. Interviewers ask about target groups, health checks, and healthy/unhealthy thresholds to test how you keep traffic flowing reliably.

## Definition

Start with an analogy: a bank's reception sends each customer to a free counter, and never to a closed one. A load balancer is that reception: the health check says which counter is open, and traffic goes only to healthy targets.

A **load balancer** distributes incoming requests across multiple targets and automatically stops routing traffic to any target that fails health checks. Instead of connecting to a single instance's IP, users hit one DNS endpoint backed by a **target group** where your instances are registered.

In the sample target group below, `Name` is the placeholder `demo-orders-tg`, `Protocol` is `HTTP` on `Port` `80`, and the health check expects HTTP `200` on `/health`. `HealthyThresholdCount` (`2`) and `UnhealthyThresholdCount` (`2`) are lesson defaults rather than fleet benchmarks, and account-specific values like the balancer ARN and subnet IDs are omitted.

## How it works

### One front door

Routing users straight to one EC2 IP creates a single point of failure, so the load balancer sits in front as a single DNS entry point. For `/health` checks to succeed, your application must actually serve that path. Because instance IDs (`i-...`) are created in your own account when machines boot, you register targets after creating the group. Check the full configuration fields in the [Elastic Load Balancing guide](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html).

This sample uses HTTP on port `80` to keep the JSON minimal; in production you add an HTTPS listener with an ACM certificate (whose ARN embeds an account ID) and replace `demo-orders-tg` with your own service name.

### 200 means up

The balancer periodically polls `/health` and treats HTTP `200` (`Matcher`) as healthy. With both thresholds set to `2`, a target enters service after two consecutive `200` responses and is pulled out of rotation after two consecutive failures—bounds you can tune for your own latency and recovery needs.

The whole point of a health check is to stop sending users to a broken backend. If `/health` blindly returns `200` even when the app is wedged, the check lies. Decide intentionally whether `/health` only verifies that the app process is alive or also checks critical dependencies like the database.

### Why the ARN and subnets are omitted

Both a load balancer ARN and subnet IDs are bound to a specific AWS account and VPC, so this sample stops at the portable target-group definition. Remember the provisioning order: first create the VPC, then the subnets, and then the load balancer.

Features like sticky sessions (pinning a user to one target) and custom idle timeouts are left at their defaults here; keep your service stateless if possible, and only enable stickiness or raise the idle timeout when your workload genuinely requires long-lived or stateful connections.

| | Instance IP | Load balancer |
| --- | --- | --- |
| What it is | The user talks to one machine | The user talks to one DNS name |
| Syntax | A private or public IP | A target group, a health path, a matcher |
| When to use | One demo machine, not users | When one machine going down should not stop traffic |
| Speed or memory | One target, no health check | Check time, and it removes the unhealthy |
| Common pitfall | When that IP is down, everything stops | `/health` always 200, a false healthy |

Give users the balancer, not one instance IP, because traffic to an unhealthy target should stop.

### The app contract

A load balancer is only as reliable as its `/health` endpoint. Always test `/health` locally before creating the target group—a mismatched path or port makes every target fail health checks and cuts off all traffic. When adapting this template, update `Name`, adjust `HealthCheckPath` if your app uses a different route, and add HTTPS with an ACM certificate once your domain is ready.

### ALB versus NLB, and what health really means

An **Application Load Balancer (ALB)** works at layer 7, HTTP and HTTPS. It can route by path and host, so `/api/*` goes to one target group and `/images/*` to another, and it terminates TLS with an ACM certificate. A **Network Load Balancer (NLB)** works at layer 4, TCP and UDP: it forwards connections with very low latency, supports static IPs per AZ, and passes TLS through untouched, but it cannot see paths. Pick ALB for normal web apps and APIs; pick NLB when you need static IPs, non-HTTP protocols, or extreme connection rates.

Health checks decide who gets traffic, so design `/health` honestly. A shallow check that only proves the process is up keeps a target in rotation during a database outage, which may be right — if every target fails health because the shared database is down, the balancer has nobody to send traffic to and users get errors either way. A deep check that tests the database makes that failure explicit but can empty the whole target group at once. Most teams keep `/health` shallow and alert on dependency checks separately. Note the failure mode when **all** targets are unhealthy: an ALB fails open and sends traffic to all of them anyway, which surprises people during incidents.

Cost trap: a balancer bills by the hour whether traffic comes or not. Assume an ALB at $0.0225 per hour plus capacity units (check current pricing): an idle ALB left from practice is 0.0225 × 730 ≈ $16.43 a month for nothing. Delete practice balancers, and remember targets in private subnets still work — the balancer sits in public subnets and forwards inward.

**Where you'll see this in a real job:** you will debug 502 and 503 errors by checking target health first, and route new API versions by path instead of changing DNS.

## Example

The target group below expects HTTP `200` from `/health`, with two consecutive successes to enter service and two failures to leave it. Those counts are lesson choices you tune to your app.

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

Create the group in your VPC, register targets, then read target health. IDs containing `demo` and the account ID `123456789012` are clearly-sample placeholders.

```sh
aws elbv2 create-target-group --cli-input-json file://target-group.json \
  --vpc-id vpc-0demo1234567890a \
  --query 'TargetGroups[].{Name:TargetGroupName,Port:Port,Health:HealthCheckPath}'
aws elbv2 describe-target-health \
  --target-group-arn arn:aws:elasticloadbalancing:ap-south-1:123456789012:targetgroup/demo-orders-tg/0demo1234567890a
```

First guess the result, then read the sample output. The output below is a sample of the target-health response shape.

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

One target is `healthy` and receives traffic. The other is `unhealthy` with `Target.ResponseCodeMismatch`: its `/health` answered, but not with `200`. That reason string is the first thing to read in an incident — it separates a wrong status code from a timeout or a refused connection.

Try it yourself: all three targets turn unhealthy during a database outage because `/health` checks the database. What does the ALB do?

:::answer
It fails open: with no healthy target, the ALB sends traffic to all targets anyway, so requests reach apps that then fail on the database. A shallow `/health` would have kept targets in rotation and produced the same user errors with clearer signals. Either way, fix the database; the balancer cannot route around a shared dependency.
:::

## Common mistakes

- Making `/health` always return `200`. A broken app then looks healthy and keeps receiving traffic.
- Making `/health` depend on every downstream system. One shared outage empties the target group and the ALB fails open.
- Giving users an instance IP instead of the balancer DNS name. That machine becomes a single point of failure.
- Leaving a practice ALB running. At an assumed $0.0225/hour it is about $16.43 a month even with zero traffic.
- Choosing NLB for a normal HTTP API and then missing path routing and TLS termination. ALB is the default for web traffic.
- Forgetting the target security group must allow the balancer's group on the app port. Health checks then fail with timeouts.

## Summary

- **Front door.** Users reach one DNS name; the balancer forwards only to healthy targets.
- **ALB vs NLB.** ALB is layer 7 with path routing and TLS termination; NLB is layer 4 with static IPs and raw TCP/UDP.
- **Health.** `/health` must tell the truth, and shallow checks avoid emptying the group during a shared outage.
- **Fail open.** When every target is unhealthy, an ALB still sends traffic to all of them.
- **Cost.** The balancer bills hourly even when idle, so delete practice balancers.

Next chapter, Auto Scaling: you will keep the right number of healthy targets behind this balancer automatically.

## Practice

1. Your API needs `/v1/*` on the old service and `/v2/*` on the new one, both behind one HTTPS domain. ALB or NLB, and how is it set up?

:::answer
ALB. One HTTPS listener with the ACM certificate, two target groups, and listener rules matching the path prefix: `/v2/*` to the new group, default or `/v1/*` to the old. An NLB cannot see HTTP paths, so it cannot do this routing.
:::

2. Health checks pass from your laptop with curl, but targets show unhealthy with timeouts. Name two likely causes.

:::answer
First, the target security group does not allow the balancer's security group on the app port, so health-check traffic never arrives. Second, the app listens on a different port or only on localhost, while the target group checks the registered port. The reason string in target health separates timeout from response-code mismatch.
:::

## Interview Q&A

:::qa
ALB versus NLB?
---
An ALB is layer 7: it routes HTTP by path and host and terminates TLS with ACM certificates. An NLB is layer 4: raw TCP and UDP, static IPs per AZ, and very low latency, but no path awareness. Web apps default to ALB; NLB fits non-HTTP protocols and static-IP needs.
:::

:::qa
What should a health check actually check?
---
That this target can serve traffic, usually a shallow check that the process is up and responding. Checking every shared dependency risks emptying the whole target group during one outage, and then the ALB fails open anyway.
:::

:::qa
Users get 503 errors. Where do you look first?
---
Target health. If no target is healthy, the balancer has nowhere to send requests, so I read each target's state and reason, then check the app port, security groups, and the /health response on the instance itself.
:::


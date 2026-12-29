---
title: "Lambda"
slug: lambda
section: aws
description: "Lambda runs a function on an event. Timeout 10 and memory 256 are lesson choices. The role ARN is a sample placeholder."
tags: ["lambda", "aws", "serverless"]
code: none
template: concept
interview:
  prompt: "An image-processing Lambda times out on big files, cold starts hurt p99, and one noisy function starves the others. In 90 seconds: what limits and settings do you use?"
  junior: "Lambda scales automatically and we pay per request, so I will increase memory and timeout. For cold starts we can ping the function every few minutes to keep it warm."
  senior: "Timeout caps at 15 minutes, so long jobs move to a queue plus workers, with SQS visibility timeout above the function timeout or messages reappear mid-work. Memory 128 MB to 10 GB also scales CPU, so raising memory can cut duration and sometimes total cost. Provisioned concurrency pre-warms environments for p99 but bills around the clock, while reserved concurrency caps one function and guarantees its share of the shared regional quota, protecting neighbours. Events can arrive twice, so the handler must be idempotent, Secrets come from the execution role, never hardcoded."
---

## Why it matters

Running an EC2 instance around the clock for occasional background hooks wastes money when no events arrive, while setting a Lambda timeout too low cuts off legitimate work mid-flight. In production, a Lambda function executes in response to an event with an execution role scoped down to logs and only the specific APIs it needs. Interviewers ask about the handler, timeout, memory-to-CPU scaling, and IAM roles to test your serverless fundamentals.

## Definition

Start with an analogy: Lambda is not buying a car and parking it, it is calling a taxi — the call comes, the taxi arrives, and when the trip ends it leaves. The event is that call, and you pay for the trip, not for a parked car.

**AWS Lambda** is an event-driven, serverless compute service that runs your code without requiring you to provision or patch servers. AWS manages the underlying runtime environment, and you supply the **handler**—the entry-point function invoked whenever an event arrives.

In the sample configuration below, `FunctionName` is `demo-order-hook`, `Runtime` is `nodejs20.x`, and `Handler` is `index.handler` (meaning the `handler` export inside `index.js`). `Timeout` (`10` seconds) and `MemorySize` (`256` MB) are conservative lesson defaults, and the `Role` ARN is omitted because it depends on your AWS account ID.

## How it works

### An event arrives, the handler runs

Lambda invokes your handler whenever a trigger fires—such as an API Gateway HTTP request, an SQS queue message, or an S3 event. Keeping the event payload separate from the function configuration lets the same deployment handle different triggers. As long as your exported file and function name match `Handler` (`index.handler`), AWS knows where execution starts. See the [Lambda developer guide](https://docs.aws.amazon.com/lambda/latest/dg/welcome.html) for supported runtimes and fields.

Unlike EC2, you never SSH into a Lambda execution environment, and AWS periodically deprecates older runtimes like `nodejs20.x`, so you should check lifecycle dates in the docs. When a new execution environment spins up for the first time, the request experiences a **cold start**; keeping your deployment package small helps reduce that initialization delay.

### Timeout, memory, and idempotency

`Timeout: 10` caps each invocation at 10 seconds, while `MemorySize: 256` allocates 256 MB of RAM—and on AWS Lambda, vCPU power scales proportionally with memory. These sample numbers are starting bounds rather than production benchmarks; once you deploy your own function, CloudWatch Logs will report the actual billed duration.

Because asynchronous triggers and queues can deliver the same event more than once after a transient error or retry, your handler should be **idempotent**—processing the same `orderId` twice should never charge a customer twice.

### The role field and secrets

Every Lambda function requires an execution **IAM role** to write CloudWatch Logs or call other AWS services. Because role ARNs embed your 12-digit account ID, this sample omits `Role`; in your own account, start with basic log-writing permissions and add S3 or database access only when needed.

Non-sensitive config such as `stage=demo` can live in environment variables, while API tokens and database passwords belong in Secrets Manager or SSM Parameter Store. Avoid logging entire raw event payloads if they may contain personal customer data.

| | Lambda | EC2 |
| --- | --- | --- |
| What it is | A function on an event, you do not manage the server | A virtual machine you start |
| Syntax | Runtime, handler, timeout, memory | AMI, instance type, count |
| When to use | A small call that arrives on an event | When a long process needs a machine |
| Speed or memory | Memory size changes with CPU | The type size stays fixed until you change it |
| Common pitfall | Sticking an account id into a role ARN | Forgetting a running instance and the bill |

Choose Lambda for a small event call, because you do not patch a server, and you keep the role's permission small.

### Five fields, three missing

The sample config includes `FunctionName`, `Runtime`, `Handler`, `Timeout`, and `MemorySize`, while leaving out `Role`, VPC config, and `Environment` so you can focus on the core event-and-limits model. When building for real, start with a minimal handler that logs an order ID, attach a logs-only execution role, wire up your trigger, and add VPC networking only when the function needs access to a private database.

### Cold starts, concurrency, and the 15-minute wall

When an event arrives and no warm environment is free, Lambda creates one: it downloads your package, starts the runtime, and runs init code outside the handler. That extra latency is the **cold start**. Small packages, fewer dependencies, and lazy loading keep it short; **provisioned concurrency** keeps a set number of environments pre-warmed, at a steady hourly cost whether events come or not.

Concurrency is how many environments run at once, and it is shared. Your account has a regional concurrency quota — often 1,000 by default, but check yours, because new accounts can start lower. One runaway function can eat the whole quota and throttle every other function in the account. **Reserved concurrency** caps a single function and guarantees it that share; set it on noisy or recursive functions so they cannot starve the rest. Provisioned concurrency is different: it pre-warms, reserved only limits and guarantees.

Limits shape design. Timeout maxes out at **15 minutes** (900 seconds), so long jobs belong in a queue-plus-worker design or a container task, not one invocation. Memory from 128 MB to 10 GB also scales CPU proportionally, so a CPU-bound function often gets faster and cheaper per run at higher memory — measure, do not guess. When SQS triggers Lambda, set the queue's **visibility timeout** to at least six times the function timeout, so a message does not reappear and get processed twice while the first attempt is still running; and keep the handler idempotent, because retries still happen.

Cost, with assumed rates of $0.20 per million requests and $0.0000166667 per GB-second (check current pricing): one million runs at 256 MB for 200 ms each use 1,000,000 × 0.25 × 0.2 = 50,000 GB-seconds, costing about $0.83 plus $0.20 in requests — roughly $1.03 total. The trap is not Lambda itself; it is CloudWatch Logs ingestion at an assumed $0.50 per GB, where logging every event in full can cost more than the compute.

**Where you'll see this in a real job:** you will wire API Gateway, S3, and SQS triggers to functions, watch throttles and duration in CloudWatch, and keep logs useful without logging whole events.

## Example

The config below defines `demo-order-hook` on `nodejs20.x` with a 10-second timeout and 256 MB of memory. Those numbers are starting bounds, not measured production values.

```json lambda.json
{
  "FunctionName": "demo-order-hook",
  "Runtime": "nodejs20.x",
  "Handler": "index.handler",
  "Timeout": 10,
  "MemorySize": 256
}
```

Create the function with an execution role, then invoke it with a demo event. The account ID `123456789012` in the role ARN is a clearly-sample placeholder.

```sh
aws lambda create-function --cli-input-json file://lambda.json \
  --role arn:aws:iam::123456789012:role/demo-order-hook-role \
  --zip-file fileb://function.zip
aws lambda invoke --function-name demo-order-hook \
  --payload '{"orderId":"demo-1001"}' response.json
cat response.json
```

First guess the result, then read the sample output. The output below is a sample of the invoke response shape.

```output
{"StatusCode": 200, "ExecutedVersion": "$LATEST"}
{"ok": true, "orderId": "demo-1001"}
```

`StatusCode: 200` means the invoke call itself succeeded; the second line is what the handler returned. A handler error still returns HTTP 200 from the invoke API with a `FunctionError` field, so check for that field instead of trusting the status code alone.

Try it yourself: an SQS-triggered function has a 30-second timeout and the queue visibility timeout is 30 seconds. What goes wrong?

:::answer
A slow run is still processing when the message becomes visible again, so another invocation picks up the same message and the work happens twice. Set visibility timeout to at least six times the function timeout — 180 seconds here — and keep the handler idempotent for the retries that still occur.
:::

## Common mistakes

- Designing a 30-minute job as one Lambda invocation. Timeout caps at 15 minutes; split the work or use a container task.
- No reserved concurrency on a recursive or noisy function. It can consume the account quota and throttle everything else.
- SQS visibility timeout equal to the function timeout. Messages reappear mid-processing and get handled twice; use at least six times.
- Logging the whole event, including personal data, on every run. Log IDs and outcomes; log ingestion can out-cost the compute.
- Assuming more memory is always more expensive. CPU scales with memory, so a faster run can cost less per invocation — measure both.
- Putting tokens in environment variables or giving the role `*:*`. Use Secrets Manager and a least-privilege role.

## Summary

- **Event-driven.** Code runs when an event arrives; AWS manages the servers, you write the handler.
- **Cold start.** A fresh environment adds latency; small packages help, provisioned concurrency pre-warms at a cost.
- **Concurrency.** The account quota is shared; reserved concurrency caps and guarantees one function's share.
- **Limits.** Timeout maxes at 15 minutes, and memory also scales CPU, so tune memory by measuring duration.
- **Retries.** Queues redeliver, so handlers must be idempotent and SQS visibility timeout should be at least six times the function timeout.

Next course, Agile, Scrum and Jira: you will follow how a team plans work and moves tickets.

## Practice

1. A function runs 2 million times a month at 512 MB, averaging 100 ms. Assume $0.20 per million requests and $0.0000166667 per GB-second. Estimate the monthly Lambda cost.

:::answer
GB-seconds: 2,000,000 × 0.5 × 0.1 = 100,000, costing 100,000 × 0.0000166667 ≈ $1.67. Requests: 2 × $0.20 = $0.40. Total roughly $2.07 a month before logs — which is why log volume, not compute, is usually the surprise.
:::

2. One function's bug makes it invoke itself in a loop and other functions start throttling. Name the immediate cap and the design fix.

:::answer
Immediately set reserved concurrency low on the looping function, or to zero to stop it, so the account quota is protected. Then fix the recursion itself and add an alarm on throttles and concurrent executions so the next loop pages you before users notice.
:::

## Interview Q&A

:::qa
What is a cold start, and how do you reduce it?
---
When no warm environment is free, Lambda creates one — downloading the package and running init code — and that adds latency to the first request. Smaller packages and fewer dependencies help, and provisioned concurrency keeps environments pre-warmed at a steady cost.
:::

:::qa
Reserved versus provisioned concurrency?
---
Reserved concurrency caps one function and guarantees it that share of the account quota, protecting other functions from it. Provisioned concurrency pre-warms a set number of environments to avoid cold starts, and you pay for them whether events arrive or not.
:::

:::qa
What limits shape Lambda design?
---
Timeout caps at 15 minutes, memory runs 128 MB to 10 GB with CPU scaling alongside, and account concurrency is a shared regional quota. Long jobs move to queues and workers, and SQS visibility timeout should be at least six times the function timeout.
:::


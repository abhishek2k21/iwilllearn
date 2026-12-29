---
title: "IAM"
slug: iam
section: aws
description: "IAM decides which action is allowed. The sample allows only s3:ListAllMyBuckets."
tags: ["iam", "aws", "policy"]
code: none
template: concept
interview:
  prompt: "A developer asks for administrator access just to read one S3 bucket, and last month a leaked key was used from another country. In 90 seconds, explain how you would grant access safely in AWS."
  junior: "I will create an IAM user, give S3 full access policy, and share the access key with the developer. Later we can reduce permissions if there is any problem in production."
  senior: "IAM decides by principal, action, and resource: anything not explicitly allowed is denied, and an explicit Deny wins over Allow. So I grant only the needed actions, like s3:GetObject on one bucket prefix, never a wildcard resource for data access, and prefer short-lived role credentials over long-lived user keys because a leaked key works until revoked. Root stays locked away with MFA, and I add a guard such as a permission boundary plus CloudTrail alerts so one bad policy cannot widen access silently."
---

## Why it matters

Granting both `"Action": "*"` and `"Resource": "*"` opens up data deletion and full account takeover, and committing an access key to Git exposes it permanently. In real-world IAM policies, you grant only the exact permissions a workload needs. Interviewers frequently ask about least privilege, IAM users versus roles, and why long-lived keys are risky.

## Definition

Start with an analogy: in an office, the ID card says who you are, and the permission list says which rooms open for you. A room not on the list stays locked, and a `Deny` is an explicit no on that room. IAM does exactly this.

**IAM (Identity and Access Management)** is the AWS service that controls who (principal) can call which API action on which resource. An explicit `Allow` permits a call (unless overridden by an explicit `Deny`), while anything not explicitly allowed is denied by default.

In the sample identity policy below, `Action` allows only `s3:ListAllMyBuckets` on `Resource` `*`. Listing all buckets is an account-wide call, so object reads (`s3:GetObject`) are still denied, and no account ID or user ARN appears in the JSON.

## How it works

### Three questions: who, what, on which resource

Every IAM policy statement connects a principal, an action, and a resource. Here `Effect` is `Allow` and `Action` contains a single string; replacing it with `*` would open up every S3 API call. Because this is an **identity policy** attached directly to a user or role, the `Principal` field is omitted—whereas a **resource policy** (such as an S3 bucket policy) specifies `Principal` inside the statement. See the [IAM introduction](https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html) for policy types.

**Least privilege** means granting only the actions required for the task: `s3:ListAllMyBuckets` lets a caller list buckets without reading or deleting objects. Never attach `*:*` admin policies during learning or development, because a leaked credential would expose your entire AWS account and bill.

### Why Resource `*` is not full S3 admin here

`s3:ListAllMyBuckets` requires `Resource: "*"` because it lists every bucket in the account rather than targeting a single bucket. Even with `*` as the resource, the `Action` array contains only `s3:ListAllMyBuckets`, so `s3:GetObject`, `s3:PutObject`, and `s3:DeleteBucket` remain blocked. Naming the `Sid` `ListBucketsOnly` keeps the policy's intent obvious to anyone reviewing it, and you can test real evaluations in the [IAM access policies guide](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html) using the IAM Policy Simulator in your own account.

### User ARNs and temporary credentials

A user or role ARN requires your 12-digit AWS account ID, so this sample omits it. When you create an IAM user in your own account, attach the policy there and never commit access keys to Git—an access key secret is shown only once at creation and belongs in a password manager.

Human operators use IAM users (or SSO/federated roles) for console and CLI access, while compute services like EC2 and Lambda should always use an **IAM role**. Roles issue short-lived temporary credentials automatically instead of baking long-lived access keys onto servers. For teams, attach policies to IAM groups rather than copying inline policies onto individual users.

### Keep root away from daily work

The AWS **root user** has unrestricted access to the entire account, including billing and account closure. Enable MFA on the root account, lock its credentials away, and use a scoped IAM user or role for all daily deployments and CLI work.

| | IAM user | IAM role |
| --- | --- | --- |
| What it is | A person's identity | An identity for a machine or a service |
| Syntax | Attach the policy to the user | Attach the same policy to the role |
| When to use | When a person runs the console or the CLI | When EC2 or Lambda makes the call |
| Speed or memory | A long-lived access key, which you must rotate | Temporary credentials, no stuck key |
| Common pitfall | Committing the key to git | Giving the role action star |

Choose a role for a machine, because temporary credentials leak less than a long-lived access key.

### What you add later

To allow reading objects later, add `s3:GetObject` in a separate statement scoped to that specific bucket's ARN (`arn:aws:s3:::your-bucket/*`) rather than loosening the list statement. `Version` `2012-10-17` specifies the IAM policy language version, and sensitive fields like account IDs and real bucket names stay out of the template.

### How a request is actually decided

Every call goes through policy evaluation, and the order matters. An **explicit `Deny`** anywhere wins over every `Allow`, so a deny statement is the strongest tool you have. If no statement allows the action, the result is an **implicit deny** — silence means no. Only an explicit `Allow` with no explicit `Deny` against it lets the call through.

Two policy families meet here. An **identity policy** is attached to a user, group, or role and says what that identity may do. A **resource policy** sits on the resource itself, like an S3 bucket policy, and names the `Principal` it allows or denies. In the same account, an allow from either side can be enough; across accounts, both sides must allow. Two more layers only cap permissions and never grant them: a **permission boundary** limits what a user or role can ever get, and an **SCP** (service control policy) in AWS Organizations caps a whole account. Even an admin policy cannot go past those caps.

This is why least privilege is a habit, not a slogan. Start with the smallest action list that works, scope `Resource` to one bucket or table where the API allows it, and widen only when a real call fails. Use the IAM Policy Simulator or `simulate-principal-policy` to test a policy before you attach it to anyone.

**Where you'll see this in a real job:** you will debug `AccessDenied` errors by reading the policy, checking for an explicit deny, and asking whether the allow is on the identity, the resource, or neither.

## Example

The identity policy below allows only listing buckets. It has no `Principal`, because it attaches to an identity.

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

Create the policy, then simulate two actions against a demo user. The account ID `123456789012` in the ARN is a clearly-sample placeholder, not a real account.

```sh
aws iam create-policy --policy-name ListBucketsOnly \
  --policy-document file://list-buckets.json
aws iam simulate-principal-policy \
  --policy-source-arn arn:aws:iam::123456789012:user/demo-reader \
  --action-names s3:ListAllMyBuckets s3:GetObject
```

First guess the result, then read the sample output. The output below is a sample of the simulator response shape.

```output
{
  "EvaluationResults": [
    {"EvalActionName": "s3:ListAllMyBuckets", "EvalDecision": "allowed"},
    {"EvalActionName": "s3:GetObject", "EvalDecision": "implicitDeny"}
  ]
}
```

Read it line by line: `s3:ListAllMyBuckets` is `allowed` because the policy names it. `s3:GetObject` is `implicitDeny` because no statement allows it — nobody wrote a deny, and it still fails. That silence-means-no rule is the whole lesson.

Try it yourself: you add a second statement with `Effect: Deny` and `Action: s3:ListAllMyBuckets`. What does the simulator say now?

:::answer
Both actions fail. `s3:ListAllMyBuckets` becomes `explicitDeny`, because an explicit deny beats the allow in the first statement. `s3:GetObject` stays `implicitDeny`. Order of statements in the file does not change this.
:::

## Common mistakes

- Attaching `"Action": "*"` with `"Resource": "*"` for learning. That is full admin, and a leaked key then owns the account.
- Expecting an `Allow` to beat an explicit `Deny`. It never does; deny always wins.
- Putting a `Principal` inside an identity policy, or leaving it out of a bucket policy. Each family has its own shape.
- Baking a long-lived access key into an EC2 server or Lambda function. Give the machine a role with temporary credentials instead.
- Committing an access key to Git. The secret is shown once; store it in a password manager and rotate it if it leaks.
- Using the root user for daily deploys. Put MFA on root, lock it away, and work as a scoped user or role.

## Summary

- **Evaluation.** Explicit deny wins, silence is an implicit deny, and only a clean allow lets a call through.
- **Two families.** Identity policies attach to users and roles; resource policies sit on the resource and name a principal.
- **Caps.** Permission boundaries and SCPs only limit the maximum; they never grant anything by themselves.
- **Least privilege.** Start with the smallest action list, scope the resource, and widen only on a real failure.
- **Roles for machines.** EC2 and Lambda get roles with temporary credentials, never a copied access key.

Next chapter, VPC: you will build the private network those identities run inside.

## Practice

1. A role allows `s3:GetObject` on `arn:aws:s3:::demo-orders/*`, but the bucket policy denies `s3:GetObject` for everyone outside the office IP range. A request comes from home. Allowed or denied, and why?

:::answer
Denied. The bucket policy is an explicit deny, and an explicit deny beats the identity policy's allow. The fix is to come from an allowed network or change the bucket policy deliberately — not to add more allows to the role.
:::

2. A new Lambda function only needs to write logs and read one DynamoDB table named `orders`. Write the action list you would start with.

:::answer
Start with `logs:CreateLogStream` and `logs:PutLogEvents` on the function's log group, plus `dynamodb:GetItem` and `dynamodb:Query` scoped to the `orders` table ARN. No `dynamodb:*`, no `Resource: "*"` where the API accepts a table ARN. Add actions only when a real call returns AccessDenied.
:::

## Interview Q&A

:::qa
How does IAM decide if a call is allowed?
---
An explicit deny anywhere wins over every allow. If nothing allows the action, it is an implicit deny, so silence means no. Only an explicit allow with no deny against it lets the call through.
:::

:::qa
Identity policy versus resource policy — what is the difference?
---
An identity policy attaches to a user, group, or role and says what that identity may do. A resource policy sits on the resource, like a bucket, and names the principal it allows or denies. Across accounts, both sides must allow the call.
:::

:::qa
Why do machines get roles instead of access keys?
---
A role issues short-lived temporary credentials that rotate automatically, so there is no long-lived secret sitting on the server. If a key leaks from Git or a disk image, it works until someone notices; a role credential expires on its own.
:::

:::qa
What do permission boundaries and SCPs do?
---
They cap the maximum permissions an identity or a whole account can ever receive, and they grant nothing by themselves. Even an admin policy cannot go past the cap, which is how platform teams stop account owners from doing certain things.
:::


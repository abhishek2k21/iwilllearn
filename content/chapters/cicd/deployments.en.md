---
title: "Deployments"
slug: deployments
section: cicd
description: "Deploy sends a tested artifact only from main, after input. The token value is not in the file."
tags: ["jenkins", "deploy", "credentials"]
code: none
template: concept
interview:
  prompt: "A deploy must go out Friday evening with a one-click way back. In 90 seconds: how do you deploy only a tested artifact from main, gate it, and roll back safely?"
  junior: "Deploy should happen from main branch after tests pass, with manual approval. If something breaks, we deploy previous version again. Secrets we keep in secret store, not in code file."
  senior: "Only the tested artifact built from main deploys, behind a manual approval for production, with secrets injected from the store at runtime, never committed. Rollback redeploys the previous artifact version, and I check error rate for 15 minutes post-deploy; if the schema migrated incompatibly, rollback needs the expand-contract pattern, not just old code."
---

## Why it matters

Deploying is like handing the sealed, tasted parcel to the customer only after the manager nods. You do not cook a new dish at the counter, and you never write the safe combination on the parcel.

If deploy compiles again or runs from a feature branch, users see a file the tests never saw, and if the token value is in the file, git history keeps it. Where you'll see this in a real job: the deploy stage sends that same artifact from main, after a person says yes. An interviewer often asks about `input`, the branch, and a credential id. This chapter teaches those three rules, and this page does not deploy anything.

## Definition

Deploy is the step that places a tested artifact where a user can reach it. In this file, that step runs only on the `main` branch, and `input` asks a person to say yes. The artifact must already exist, because the deploy stage does not compile again.

A small example binds `DEMO_TOKEN` with `credentials('demo-token-id')`. `demo-token-id` is a placeholder id, not a real secret, and the value stays in the store. The `echo` step prints a deploy message rather than doing a real ship, and this page did not pause on input.

## How it works

### The same file the tests already saw

The deploy command should pick up the file from the earlier stage, not build again. The sample echo stops after saying that the artifact from the earlier stage will be deployed. There is no real download step here, because Jenkins does not start. The rule is still the same. A new compile on the deploy machine means the bytes the tests saw are not the bytes you ship. On a demo order service one app file must serve both the test and the ship. A second file hides a different release.

The artifact chapter covered archiving; here you use that archived file. Do not add a new `sh` build in this stage. Echo is a placeholder—later, replace it with the command that carries the archived file to a demo environment, and let the command take the token from the environment rather than from the file.

### Only main

`when { branch 'main' }` keeps the deploy stage off a feature branch, but only in a Multibranch Pipeline job, where `BRANCH_NAME` exists. In a plain pipeline job the condition never matches and deploy silently never runs. This is a pipeline rule. Git branch protection is still required, or someone can push straight to main if the repo allows it. Name both layers. A wrong branch string means the stage is always skipped, and it looks as if deploy is broken. Match the name first. The sample assumes `main`. If the default branch differs, change the string, not a secret.

Do not put input on a pull request. That wait blocks authors, and work like deploy should not happen on a pull request at all. Input sits only in the deploy stage on main. A feature branch never reaches that stage in this file, because `when` skips it first.

### input asks a person to say yes

`input message` holds the pipeline until a person proceeds. This is the Continuous Delivery click: the artifact is ready, but the deploy is not automatic. The sample message refers to a demo environment, not a live production site. This page did not wait, and the example output shows the input as an example line, whereas on live Jenkins the pipeline shows paused.

Without a timeout that wait can last a long time. Worse, in this sample `input` sits inside `steps` under a top-level `agent any`, so the run holds an executor and its workspace for the whole wait, blocking other builds. The production shape is `agent none` at the top, the approval as its own stage with no agent, and a per-stage agent only for the stage that does the work; wrap the wait in a `timeout` and name a `submitter` so only the deploy role can approve. Aborting the input marks the run ABORTED, not failed. Keep the message clear at the start. First learn who says yes and which file moves. Then choose a timeout number, which is your decision, not a live metric. Whoever gives the input should appear in the log. The sample does not set a submitter. Give permission only to a deploy role on your team, not to every login. That is Jenkins security. One line in the file does not finish it.

### The token is an id, not a value

`credentials('demo-token-id')` looks up the secret in the store and binds it to `DEMO_TOKEN`. Bound in top-level `environment`, the value is present in every stage; scoping it to the one stage that needs it, or using `withCredentials` around the single command, shrinks the exposure. A username/password credential bound this way creates `DEMO_TOKEN_USR` and `DEMO_TOKEN_PSW` instead of one value. The file contains only the id. Write a real token in place of the id and it lands in git history. When you replace the placeholder, still do not write the value. Write a new id. Do not echo `DEMO_TOKEN`. The log is visible to the team. Masking sometimes misses. Let the command use the env var, and do not print it. The sample echo never touches the token.

`demo-token-id` is not a real id from an account; it is a name for learning, and the id you create in your own Jenkins will be different. If you run the file as-is, you may see credential not found because that id is not in your store, which is expected. Create the id in the store first, then write that same id in the file, and never send the value in chat.

| | `input` click | Automatic deploy |
| --- | --- | --- |
| What it is | A person says yes, then the file moves | The pipeline ships on its own |
| Syntax | `input message:` inside the stage steps | A deploy step with no input |
| When to use | When rollback is not clear yet | When you can put the old file back quickly |
| Speed or memory | Wait time, until a person decides | Users get it fast, risk of a bad release |
| Common pitfall | Putting input on a pull request | An automatic ship with no rollback |

Choose the deploy with `input` first, because the tested artifact is ready and a person still chooses the moment.

### Read the file from the top

Read the file: `agent any`, `environment` with credentials, then the Deploy stage, `when` on branch main, the input message, then echo. Echo is the deploy placeholder, and `input` sits inside `steps`, not inside `when`, because those are different blocks. The example output shows the input line and the deploy line, then `Finished: SUCCESS`. This is a reading sample showing what happens after approval on the main branch; this page did not show a button or inject a token.

Remove `when` and input, and make the deploy automatic, only when rollback is clear. Rollback means putting the old tested file back. It is not a new compile. This file has no account id and no real token value.

## Example

The file below binds a credential id, limits Deploy to main, and asks for yes through input. Environment and input are under [pipeline syntax](https://www.jenkins.io/doc/book/pipeline/syntax/). GitHub Actions is the next chapter.

```groovy Jenkinsfile
pipeline {
    agent any
    environment {
        DEMO_TOKEN = credentials('demo-token-id')
    }
    stages {
        stage('Deploy') {
            when {
                branch 'main'
            }
            steps {
                input message: 'Deploy the tested artifact to the demo environment?'
                echo 'deploy the artifact from the earlier stage'
            }
        }
    }
}
```

Guess whether the yes message comes before the echo.

```output
Deploy the tested artifact to the demo environment?
deploy the artifact from the earlier stage
Finished: SUCCESS
```

The first line is the input message. The second line is the placeholder deploy. `Finished: SUCCESS` is the end of the sample. A live run shows a pause until someone proceeds. This page did not inject a token. `demo-token-id` has to be created in the store first.

Try it yourself. Why is the token value absent from the file, with only an id present?

:::answer
The file goes into git. A value can remain in history, a fork, and the log. `credentials('demo-token-id')` is only a placeholder id. The store injects the value. Do not echo `DEMO_TOKEN`. The id is created in the store first, then written in the file.
:::

## Common mistakes

- Compiling again in the deploy stage. The ship is not the bytes the tests saw.
- Letting deploy run on a feature branch. `when branch main` skips that phase.
- Putting `input` on a pull request. Authors get stuck waiting.
- Writing a real token in place of `demo-token-id`. Git history keeps the secret.
- Echoing `DEMO_TOKEN` into the log. Masking is not enough every time.

## Summary

- **File.** Deploy sends the artifact that was already tested and archived.
- **main.** `when { branch 'main' }` keeps a feature branch out of this stage, in a Multibranch job where `BRANCH_NAME` is set.
- **input.** The pipeline waits until a person says yes.
- **Id.** The file contains `demo-token-id`. The value stays in the credential store.
- **Rollback.** An automatic deploy comes when the old tested file can be put back.

In the next chapter, GitHub Actions, you will read a workflow, a job, a runner, and steps.

## Practice

1. Why does the deploy stage not build again?

:::answer
Users need the file the tests saw. A new compile can produce different bytes. The sample echo talks about the artifact from the earlier stage. There is no real download here, but the rule is the same. The archived file moves forward. Do not add an `sh` build on the deploy machine.
:::

2. Why is `demo-token-id` not a real secret?

:::answer
It is a placeholder id, so the shape of the file is visible. That id is not in the store, so a copy you run at once can show credential not found, and that is expected. Create your own id in the store first, then write that same name in the file. Never write the value in the file, in chat, or in an echo.
:::

## Interview Q&A

:::qa
How would you keep a deploy stage safe?
---
I would send the artifact that the tests and the archive already saw, with no second compile. The stage would run only on main, because of when branch main. input would ask a person to say yes, until rollback is clear. The token value would not be in the file. credentials binds only a placeholder id such as demo-token-id, and the store injects the value.
:::

:::qa
Why are input and an automatic deploy different?
---
input holds the pipeline until a person proceeds. That is the delivery click. An automatic deploy gives that click to the pipeline. An automatic ship without rollback leaves a bad release with users. Rollback means putting the old tested file back, not compiling again. Do not put input on a pull request, or authors get stuck.
:::

:::qa
Why do a credential id and a value stay apart?
---
The Jenkinsfile is committed to git. Write a real token in it and history, a fork, and logs can keep it. The file holds only an id, such as demo-token-id, which is a placeholder. The store binds the value into DEMO_TOKEN at run time. Do not echo that variable. Create the id in the store first, then write that same id in the file.
:::

:::qa
Why is when branch main not branch protection?
---
when only says when the deploy stage runs in this pipeline. Who may push straight to main is what git branch protection does: review, and no direct push. You need both layers. Writing when alone does not lock the repo. A wrong branch string leaves the stage skipped every time, so match the default branch name first.
:::

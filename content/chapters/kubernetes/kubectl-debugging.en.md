---
title: "kubectl Debugging"
slug: kubectl-debugging
section: kubernetes
description: "Start with context and status, then events, logs, previous logs, and can-i on Forbidden. Do not print a Secret value."
tags: ["kubernetes", "kubectl", "debug"]
code: none
template: concept
interview:
  prompt: "A pod is in CrashLoopBackOff in prod and a teammate suggests deleting it and checking logs after. In 90 seconds: what is your debug order, and why does that suggestion lose evidence?"
  junior: "I will run kubectl logs on the pod, and if it shows nothing, delete the pod so a fresh one starts. Mostly restart fixes CrashLoop problems."
  senior: "First confirm current-context and namespace, because debugging the wrong cluster wastes the incident, then read the status word from get pods and the first Warning event in describe. In CrashLoop, plain logs is the new container and often empty; logs --previous holds the dead instance where the crash line lives, and deleting the pod destroys that. I use exec only on a Running container, port-forward to test the app directly, and auth can-i when Forbidden appears, never printing a Secret value into the terminal or ticket."
---

## Why it matters

If a pod is stuck in `Pending` and you jump straight to `kubectl exec`, the command fails because the container does not even exist yet. Effective debugging follows a short, fixed order: context, `get`, `describe`, `logs`, and then `logs --previous`. Skipping that order often leaves you staring at an empty current log while missing the crash line from the previous container instance. Interviewers ask about `describe` events, `--previous`, and RBAC. Where you'll see this in a real job: `Forbidden` points to a missing permission rather than just the wrong cluster, and you never paste Secret YAML into chat.

## Definition

Start with an analogy: when the power goes, an electrician checks the meter first, then the fuse box, then the wire — opening the appliance is never the first step. `kubectl` debugging is the same: context and status first, then events and logs, `exec` last.

**`kubectl` debugging** is a step-by-step workflow for finding out why a pod is not serving traffic. First verify `current-context` and the namespace, then check the status in `get pods`, inspect events in `describe`, and read `logs` (or `logs --previous` for a crash loop). Only use `exec` when the pod is `Running`, use `port-forward` as a temporary local tunnel, and run `auth can-i` whenever the API returns `Forbidden`.

As a small example, the first warning in `kubectl describe pod demo-web` events usually reveals the root cause.

## How it works

### Context, then the status word

`kubectl config current-context` prints your active cluster in one line—on the wrong cluster, you might think a pod was deleted when it is simply elsewhere. Running `kubectl config set-context --current --namespace=default` sets your active namespace so you do not have to pass `-n` on every command (you can list namespaces with `get ns`, and this chapter uses `default`).

`kubectl get pods` gives you the status word that decides your next step: `Pending` points to scheduling or resource room, `ContainerCreating` means image pull or startup is in progress, `ImagePullBackOff` means the image could not be fetched, and `CrashLoopBackOff` means the process starts and exits repeatedly. Seeing `Running` with `READY 0/1` points to a readiness probe failure, while `1/1` with a failing client points to the Service or Ingress. Pick your next command based on the status instead of running `exec` on everything.

### Events, logs, and previous

`kubectl describe` lists events at the bottom (`FailedScheduling`, `Failed`, `Pulled`, `Started`) in chronological order, and the first warning is often the real root cause rather than the last line. For example, `insufficient cpu` means the pod's request did not fit on any node, while under `ImagePullBackOff` you will see the exact registry or tag error that `get pods` hides.

`kubectl logs deploy/demo-web` prints the current container's stdout (targeting the Deployment picks one of its pods). During a `CrashLoopBackOff`, the current log is often empty or tiny because the new container just started while the crashed one already died—use `kubectl logs POD --previous` to read stdout from the last dead instance where the crash message lives. Always check the `RESTARTS` column first, because `--previous` fails when restarts are `0`.

`kubectl exec -it POD -- sh` only works while the container is `Running` and fails during a crash loop. If the image has no `sh`, run a single specific command instead—a full interactive shell is not required, and never print Secret environment variables via `exec`.

### port-forward and RBAC

`kubectl port-forward svc/demo-web 8080:80` forwards your laptop's port `8080` to the Service's port `80`. This is a temporary local tunnel rather than an Ingress—as soon as you stop it, the URL disappears, and production clients never use this path. It is mainly useful when cluster DNS is unreachable from your laptop and you want to test `/ready`.

When the API returns `Forbidden`, run `kubectl auth can-i get pods` first to see `yes` or `no` (`no` means your role lacks that verb, though you should still verify `current-context` first). Here, the `pod-reader` Role allows only `get` and `list` on `pods` and `pods/log`, so `delete` is not permitted.

Never run `kubectl get secret -o yaml` while debugging: unlike `describe`, `get -o yaml` prints the raw base64 values, which you should never hunt for in logs or paste into chat.

### RBAC: Role, ClusterRole, and ServiceAccount

Permission is built from three pieces. A **Role** grants verbs inside one namespace, such as `get` and `list` on `pods`. A **ClusterRole** works across the whole cluster, and cluster-level things like nodes need exactly that. A **RoleBinding** gives that Role to a user, group, or ServiceAccount; without a binding, a Role alone does nothing. A pod uses a **ServiceAccount** as its identity, so if a pod must call the API, give it only the access its job needs. That is least privilege: never hand out `cluster-admin` for daily work, because it can do everything in every namespace, including reading Secrets.

To check someone else's permission, run `kubectl auth can-i get pods --as=system:serviceaccount:default:demo-web`. It answers without logging in as that identity. And remember: `list` on secrets means reading every Secret, so grant that verb with the most care.

### First command by status

- `Pending`: the events in `describe`. `insufficient cpu` means the request fit nowhere; a taint name can also appear with `FailedScheduling`.
- `ImagePullBackOff`: the registry error in the `describe` events. Check the tag, the name, or the image pull secret.
- `CrashLoopBackOff`: `logs --previous`, plus `Last State` in `describe`. If you find `OOMKilled` with exit code `137` there, it is a memory limit problem, not app code.
- `Running` but `READY 0/1`: the readiness probe is failing. Read the probe message in the events.
- `Running 1/1` but the client fails: check Service endpoints, the selector, and the Ingress backend. Pod logs will not answer this one.

Two more commands earn their keep. `kubectl top pods` shows real CPU and memory use when metrics-server exists; use above the request means both the HPA and the limit need thought. `kubectl get events --sort-by=.lastTimestamp` lists namespace events in time order, which helps when many pods fall together. If the image has no shell at all, `kubectl debug` can attach an ephemeral debug container without restarting the pod; that is the last resort, not the first step.

| | logs | logs --previous |
| --- | --- | --- |
| What it is | Stdout of the running container | Stdout of the last dead instance |
| Syntax | `kubectl logs POD` | `kubectl logs POD --previous` |
| When to use | The pod is up and you want today's lines | CrashLoop, and the current log is empty |
| Speed or memory | Only what the process wrote | The same, from the previous instance |
| Common pitfall | Treating an empty current log as the whole story | `--previous` when RESTARTS is `0` |

On CrashLoop, read `--previous` first, because the current container's line hides the cause from before the crash and the old instance still has that reason.

## Example

The order starts with context, then status, then events. The Role below only allows reading pods, in the `default` namespace. Both outputs below are a sample, not a live cluster.

```yaml pod-reader.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: default
rules:
  - apiGroups:
      - ""
    resources:
      - pods
      - pods/log
    verbs:
      - get
      - list
```

A Role alone does nothing; this RoleBinding gives it to the `demo-web` ServiceAccount. That identity can now read pods, but cannot delete them.

```yaml pod-reader-binding.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: pod-reader-binding
  namespace: default
subjects:
  - kind: ServiceAccount
    name: demo-web
    namespace: default
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io
```

Guess what the first event says for a Pending pod before you read the output.

```output
Events:
  Warning  FailedScheduling  0/1 nodes are available: insufficient cpu
```

`insufficient cpu` means the request fit on no node. The image pull is not in this event, because scheduling never happened.

After a crash, the previous log is different.

```output
current: 
previous: process exited on startup
```

`current` is empty and `previous` shows the reason. With this Role, `auth can-i get pods` answers `yes` and `delete` answers `no`, because that verb is not in the list.

Try it yourself. The pod is Running `1/1` and the client still fails. What do you check before logs?

:::answer
If the pod is Ready, the process is answering. Look next at Service endpoints, the selector, and the Ingress backend. `port-forward svc/demo-web 8080:80` is a local tunnel, not the production path. Read logs when the process is crashing or you need an error line. Logs alone do not find a Service bug on a Ready pod.
:::

## Common mistakes

- Running `get` in the wrong context or namespace and deciding the pod was deleted. Read `current-context` first.
- Reading only current logs on CrashLoop. `--previous` shows the crash from the old instance.
- Running `exec` on a Pending pod. The container does not exist yet. Read events first.
- Treating `port-forward` as an Ingress. The URL dies when the tunnel stops.
- Printing `get secret -o yaml` during debug. You get the base64 value. Do not paste it into chat.

- Taking `cluster-admin` for daily work. It can read Secrets in every namespace; keep only the access the job needs.
## Summary

- **Order.** Context and namespace first. Then the status word from `get`. Then events from `describe`.
- **Events.** The first warning is often the reason. `get` only says Pending, and the event says cpu or image.
- **Logs.** Current stdout is today's line. `--previous` is the last dead instance. There is no previous when RESTARTS is `0`.
- **Tunnel.** `port-forward` joins the laptop to the Service. It is not the production path.
- **RBAC.** On Forbidden, run `auth can-i`. A Role works in one namespace, a ClusterRole across the cluster. Do not print Secret YAML.

The next course is the CI/CD course, where a pipeline runs these same kubectl checks on a release.

## Practice

1. A pod is in `CrashLoopBackOff`, `RESTARTS` is 6, and current logs are empty. `Last State` in `describe` shows `OOMKilled` and exit code `137`. What is the cause, and what is the first fix?

:::answer
This is a memory limit problem: the process crossed the limit, the kernel killed it, and the exit code is `137`. Current logs are empty because the new container just started; the old reason lives in `logs --previous`. Before fixing, measure real memory use: fix a leak if there is one, otherwise raise both the memory request and the limit.
:::

2. A pod must read pods only in its own namespace. Role or ClusterRole, and what else is needed?

:::answer
A Role, because the job stays inside one namespace. A RoleBinding is also needed to give that Role to the pod's ServiceAccount; without a binding, a Role alone does nothing. A ClusterRole grants access across the whole cluster, which is more than this job needs. That is least privilege.
:::

## Interview Q&A

:::qa
What is the debug order?
---
First `current-context` and the namespace, then the status word from `get pods`, then the first warning in the `describe` events. After that, `logs`, and on CrashLoop, `logs --previous`. Run `exec` only on a Running container, and check `auth can-i` on `Forbidden`.
:::

:::qa
What is the difference between `logs` and `logs --previous`?
---
`logs` is the stdout of the running container. In CrashLoop it is empty or short because the new container just came up, while `--previous` is the stdout of the last dead instance, where the crash line lives. With `RESTARTS` at 0, there is no previous at all.
:::

:::qa
What is the difference between a Role and a ClusterRole?
---
A Role grants verbs inside one namespace, and a ClusterRole works across the whole cluster. Both need a binding to reach a user or a ServiceAccount. Give the smallest access for daily work; `cluster-admin` can even read Secrets in every namespace.
:::

:::qa
How do you tell `Pending` from `CrashLoopBackOff`?
---
In `Pending` the pod was never scheduled, so the `describe` events hold a reason like `insufficient cpu` and there are no logs at all. In `CrashLoopBackOff` the process starts and dies, so the reason lives in `logs --previous` and `Last State`. The status word itself tells you the first command.
:::

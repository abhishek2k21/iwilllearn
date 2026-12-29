---
title: "Deployments"
slug: deployments
section: kubernetes
description: "A Deployment keeps a fixed count alive from one pod template. If a pod dies, the controller creates a new one."
tags: ["kubernetes", "deployment", "replica"]
code: none
template: concept
interview:
  prompt: "You deploy a new version of a service running 3 replicas and users see errors for two minutes, then it recovers. Explain in 90 seconds how a Deployment rolls out, self-heals, and how you would prevent that error window."
  junior: "Deployment creates 3 pods and if one dies Kubernetes makes a new one. For update, it replaces pods one by one, so there should be no downtime if replicas are more than one."
  senior: "The Deployment controller drives actual state toward replicas through a ReplicaSet, replacing dead pods to hold the count. A rolling update bounds surge and unavailability, say maxUnavailable 0 with maxSurge 1, so capacity never drops below 3, at the cost of one extra pod during rollout. That only helps if readiness probes gate traffic, because a running but unready pod still takes requests; I also set a progress deadline and keep kubectl rollout undo ready if the new ReplicaSet stalls."
---

## Why it matters

Managing three separate Pod files falls apart as soon as a single deletion drops your running count. A Deployment keeps one pod template and one target number, and it maintains that count automatically so you do not have to recreate pods by hand after every crash. Interviewers frequently ask about replicas, how selectors work, and the role of the ReplicaSet. Where you'll see this in a real job is a single replica count in your manifest, a cluster that keeps that count alive, and generated pod names that you never write yourself.

## Definition

Start with an analogy: a manager says keep three counters open at all times, and when one closes, the manager opens a new one. A Deployment is that manager: the template is the counter setup, and `replicas: 3` is the three counters that must stay open.

A Deployment (the English term is **Deployment**) is the Kubernetes object that keeps a fixed number of pods alive from a single pod template. Setting `replicas: 3` gives you three pods from one template with the same image and labels, instead of maintaining three separate Pod files. Whenever one pod dies, the controller creates a replacement to restore the count—this is self-healing for availability, though it does not fix a bug inside your container image.

As a small example, a Deployment named `demo-web` with `replicas: 3`, label `app: demo-web`, and image `nginx:1.27` lets the cluster generate pod names like `demo-web-7d9f8b6c4-aaaaa`.

## How it works

### Template and count

While you name a bare pod yourself, a Deployment generates names for its pods automatically so you never write individual pod names in the manifest. The template's labels are applied to every replica, which allows a Service (covered in the next chapter) to select all of them together. Always keep the image tag pinned, because `latest` can resolve to a different digest tomorrow.

`replicas: 1` is enough while learning, whereas this chapter uses `3` so two pods remain available if one dies. The controller continuously compares the desired count against the running pods, creating pods when the count is short and removing extras when the count is too high, without you writing any loop.

Inside `spec.template`, you define the same container fields as in a bare pod: `name`, `image`, and `ports`. You also set CPU and memory requests (how much room the scheduler reserves) and limits (the ceiling: CPU throttles there, memory OOMKills there, as the last chapter showed). In the file below, each pod requests `100m` CPU and `128Mi` memory.

### The selector must match

`selector.matchLabels` tells the controller which pods it owns, so it must match `template.metadata.labels`. If they differ, the API server rejects the object with an error saying the selector does not match the template labels—this guard prevents a Deployment from accidentally counting another app's pods.

In `apps/v1`, the selector is immutable, meaning you cannot patch `app: demo-web` into `app: other` later. Changing a selector requires creating a new Deployment, and deleting the old one first can cause a brief gap in availability, so set your labels carefully on day one.

Keep labels specific: `app: demo-web` is safe, whereas a generic `app: web` is risky when multiple web apps share a namespace and could get picked up by the wrong selector. Selectors are scoped to a single namespace, so two namespaces can reuse the same label without colliding; if `kubectl get` looks empty, double-check both your active context and your namespace.

### ReplicaSet and self-heal

A Deployment does not manage pods directly: it creates a ReplicaSet, and that ReplicaSet creates and manages the pods. You never create a ReplicaSet by hand. Running `kubectl get rs` shows `DESIRED` and `CURRENT` counts, with a name built from the Deployment name plus a hash of the pod template. That hash acts as a fingerprint—changing the template creates a new ReplicaSet with a new hash and scales the old one down, which is the foundation for rolling updates in a later chapter.

If you run `kubectl delete pod demo-web-7d9f8b6c4-aaaaa`, one replica is removed and a new pod soon appears with a new name and IP, keeping `replicas` at `3`. This self-healing restores the desired count, not the application code: if the pod is stuck in `CrashLoopBackOff`, the replacement pod will crash from the same broken image. Deleting pods in a loop will not fix it—read the logs, fix the image, and update the template.

Never delete the ReplicaSet manually, because the Deployment will either recreate it or you risk orphaning the pods. Rollbacks work by scaling an older ReplicaSet back up (covered in the rolling updates chapter). For now, remember the hierarchy: one Deployment owns one active ReplicaSet, which owns N pods.

### The file is the source of truth

Running `kubectl scale deployment demo-web --replicas=4` changes the live count in the cluster without touching your YAML file. If the file still says `replicas: 3`, the next `kubectl apply` will bring the count right back down to `3`. Treat your YAML file in git as the source of truth, and update it whenever you scale so the cluster and your repository never drift apart.

`kubectl get deploy` shows the `READY` column, such as `3/3`; seeing `2/3` means one pod is not ready yet, and `kubectl describe` events will tell you whether it is an image pull, a crash, or insufficient node capacity.

### Count the booking, and Deployment vs StatefulSet

Before raising replicas, do the request math. Each pod requests `100m` CPU and `128Mi` memory, so `replicas: 3` books `300m` CPU and `384Mi` memory in total. If the nodes have no room for that booking, the extra pods stay `Pending` and `READY` sticks at `2/3`, even with a perfect image. So think about count and request together: a bigger count with a bigger request is a bigger booking.

Deployment pods are identical and replaceable: names and IPs change, and no single pod is special. Some apps need the opposite, like a database, where each pod needs its own identity, its own disk, and a stable DNS name, and pods start and stop in order. That is a **StatefulSet**, which has no separate chapter in this course; for now remember Deployment for a stateless app and StatefulSet for an app with identity. The cost of the wrong choice is direct: put a database in a Deployment and a replaced pod loses both its disk and its name.

### When the count never fills

- `READY 2/3` with one pod `Pending`: usually no node has room for the requests. Read `insufficient cpu` or `insufficient memory` in `describe`, then lower the request or add capacity.
- `READY 2/3` with a pod in `CrashLoopBackOff`: the image or command is wrong. The controller keeps creating pods, but the bug is in the template, so fix the image and change the template.
- A selector error on apply: `matchLabels` and the template labels differ. Write the same label in both places; to change an old selector, create a new Deployment.
- The count quietly goes back: someone ran `kubectl scale` and then the old file was applied. Keep the file as the truth, or give the count exactly one owner.

One more name will help later: a **PodDisruptionBudget** limits how many pods may go down together during a node shutdown or an update. Its detail is outside this course, but you may hear the name in an interview.

| | Deployment | ReplicaSet |
| --- | --- | --- |
| What it is | Owner of the template and the desired count | The pod count for one template hash |
| Syntax | `kind: Deployment`, `apps/v1` | `kind: ReplicaSet`, `apps/v1` |
| When to use | The daily app file | Not by hand, the Deployment creates it |
| Speed or memory | A template change starts a new set | Scales only the current pods |
| Common pitfall | Selector and template labels differ | Deleting the ReplicaSet yourself |

Write a Deployment for daily work and do not create the ReplicaSet by hand, because the Deployment keeps the count, the selector, and the template together.

## Example

This Deployment asks for three pods. The selector and the template label match, the image is pinned, and each pod requests `100m` CPU. Both outputs below are a sample, not a live cluster.

```yaml deploy.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: demo-web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: demo-web
  template:
    metadata:
      labels:
        app: demo-web
    spec:
      containers:
        - name: web
          image: nginx:1.27
          ports:
            - containerPort: 80
          resources:
            requests:
              cpu: "100m"
              memory: "128Mi"
            limits:
              cpu: "500m"
              memory: "256Mi"
```

Guess why the READY column shows three of three before you read the output.

```output
NAME       READY   UP-TO-DATE   AVAILABLE   AGE
demo-web   3/3     3            3           20s
```

`3/3` means three replicas are ready. UP-TO-DATE `3` means three pods use the current template. AVAILABLE `3` means three pods are ready to take traffic. There is no probe here, so a started pod can count as available.

You did not write the pod names in the file.

```output
NAME                        READY   STATUS    RESTARTS   AGE
demo-web-7d9f8b6c4-aaaaa    1/1     Running   0          18s
demo-web-7d9f8b6c4-bbbbb    1/1     Running   0          18s
demo-web-7d9f8b6c4-ccccc    1/1     Running   0          18s
```

`7d9f8b6c4` is the template hash and the last part is the pod id. Do not bookmark these names: after a delete, a new id appears and the count stays `3`.

Try it yourself. Why does create fail when the selector is `app: other` and the template label is `app: demo-web`?

:::answer
The controller must know which pods it owns. If the selector and the template labels differ, it could count another app's pods, so the API rejects the object. Put `app: demo-web` in both places. Changing the selector later is hard, because it is immutable.
:::

## Common mistakes

- Writing selector `app: other` and template `app: demo-web`. The API rejects the create, and the cluster never starts the pods.
- Trying to change the selector later. In apps/v1 the selector is immutable. A new label is a new Deployment.
- Applying the old file after `kubectl scale`. The old count in the file comes back.
- Deleting the ReplicaSet by hand. The Deployment owns it. You break the link to the pods.
- Deleting pods in a loop during CrashLoop. The new pod crashes from the same image. Fix the image.

- Running `replicas: 1` in production. When that one pod dies the app is down, and during an update no second pod takes traffic.
## Summary

- **Count.** `replicas` is how many pods you want. The controller creates when short and removes when high.
- **Template.** Image, labels, and ports live in the template. The cluster names the pods, not you.
- **Selector.** `matchLabels` must match the template labels. The selector stays immutable later.
- **ReplicaSet.** The Deployment creates the ReplicaSet, and the ReplicaSet creates pods. Do not delete the RS by hand.
- **Self-heal.** A deleted pod is replaced. A bad image is not fixed by that replacement.

The next chapter, Services, gives these labeled pods one stable name.

## Practice

1. `replicas: 5` and each pod requests `200m` CPU. What is the total booking? If the nodes have only `800m` of room, what does `READY` show?

:::answer
The total booking is 5 times 200m, which is `1000m` CPU. The nodes have only `800m` of room, so 4 pods fit and the fifth stays `Pending`. The `READY` column shows `4/5`. The fix is a smaller request or more node capacity; changing the image creates no room.
:::

2. A database runs in a Deployment. After a pod restart the data is gone and the name changed too. What is the mistake?

:::answer
Deployment pods are replaceable: a new pod gets a new name, a new IP, and no old disk. A database needs each pod to keep its identity, its own disk, and a stable DNS name. That is what a StatefulSet is for. A Deployment fits a stateless API, not an app with identity.
:::

## Interview Q&A

:::qa
What is the difference between a Deployment and a bare Pod?
---
You name a bare Pod yourself, and after delete it does not come back. A Deployment keeps one template and a `replicas` count, and the controller creates a new pod whenever the count is short. That is why a daily app runs as a Deployment, not a naked Pod.
:::

:::qa
Why must the selector match the template labels?
---
The selector says which pods belong to this Deployment, and the template labels land on new pods. If the two differ, the controller could count the wrong pods, so the API rejects the object. The selector also cannot change later; a new label means a new Deployment.
:::

:::qa
Why do you not create a ReplicaSet by hand?
---
The Deployment creates the ReplicaSet and the ReplicaSet creates the pods, so you only apply the Deployment. A template change creates a new ReplicaSet, which is the base of a rolling update. Deleting the ReplicaSet by hand can break the pods' owner.
:::

:::qa
Why does self-heal not fix a bad image?
---
Self-heal only restores the count; it does not change the code. The new pod comes from the same template, so a bad image goes back into CrashLoop. The real fix is to read the logs, fix the image, and update the template.
:::

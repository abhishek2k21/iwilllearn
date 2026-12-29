---
title: "Pods"
slug: pods
section: kubernetes
description: "A pod is the smallest unit Kubernetes runs. A node is the machine where the scheduler places that pod."
tags: ["kubernetes", "pod", "node"]
code: none
template: concept
interview:
  prompt: "Your Spring Boot pod keeps getting OOMKilled (Exit 137) and restarted during rolling deploys. In 90 seconds: how do you configure memory limits, JVM flags, and probes?"
  junior: "We increase the Kubernetes memory limit and add a liveness probe on /actuator/health so Kubernetes restarts unhealthy pods."
  senior: "Set memory requests == limits (e.g., 512Mi) with -XX:MaxRAMPercentage=75.0 so the JVM respects cgroup limits and leaves ~25% for metaspace/threads/off-heap. Separate /actuator/health/liveness from /readiness (with initialDelaySeconds/startupProbe for slow Spring boot) so a DB blip marks the pod unready instead of triggering a CrashLoopBackOff."
---

## Why it matters

You cannot start an application process on a Kubernetes cluster without a pod. A node is the machine that runs your workloads, and a pod is the smallest unit the scheduler places onto that machine. If you miss this distinction and SSH into a node to start a container directly, Kubernetes will not track or restore it on the next restart. In interviews, you will often be asked about the shared IP inside a pod, how labels work, and how `kubectl apply` behaves. Where you'll see this in a real job: you write a short manifest, let the scheduler pick a node, and never hardcode a pod IP into client configuration.

## Definition

Start with an analogy: there is one thali, and the bowls on it are served together and go to one table. A pod is that thali: the containers are the bowls, they share one IP, and the scheduler lifts the whole thali onto a node.

A pod (the English term is **Pod**) is the smallest deployable unit that Kubernetes runs. One pod wraps one or more containers that share a single network namespace—meaning they share one IP address—and can also share the same storage volumes. A pod is not just another name for a Docker container: the container is the running process, while the pod is the scheduling unit around it. Even though most pods hold only a single container, Kubernetes still manages the pod as the boundary.

As a small example, a manifest with `kind: Pod`, `name: demo-web`, and `image: nginx:1.27` defines one web container. Setting `containerPort: 80` is only informational and does not publish traffic by itself.

## How it works

### One IP and a shared port table

Two containers inside the same pod can talk to each other over `localhost` because they share one network namespace, whereas separate Docker containers cannot reach each other via `localhost`. Because they also share a single port table, two processes in the same pod cannot bind to the same port—the YAML can be completely valid and the second container will still crash at startup. You should only add a second container to a pod when it genuinely needs the same IP address and shared files; for everyday apps, stick to one container per pod.

A pod is ephemeral: when it dies, its replacement gets a brand-new IP address, and after a node reboot the pod can land on a different machine altogether. While the manifest stays the same as your desired state in a file, the actual state lives in the cluster, and `kubectl apply` reconciles the two. If you hardcode a pod IP into client configuration, the next crash will break the client. Giving clients a stable network name is the job of a Service, which you will learn in a later chapter, because an IP belongs only to the lifetime of a single pod.

### The manifest

The `apiVersion` field defines the API schema, and because `Pod` belongs to the core group, its value is `v1`. `kind` specifies the object type (`Pod`), and `metadata.name` must be unique within its namespace (the default namespace is `default`). Pod names must follow lowercase DNS subdomain rules without spaces or underscores, so `demo-web` is valid while `Demo_Web` will be rejected.

Inside `spec.containers`, each entry is a container definition where `name` identifies the container itself rather than the pod. Always pin a specific image tag such as `nginx:1.27` instead of using `latest`, because a registry can serve a different image digest tomorrow. `containerPort` acts like Docker's `EXPOSE`: it documents which port the app listens on, without opening a firewall port or creating a Service.

Labels such as `app: demo-web` are key-value pairs used to select and group objects, while annotations hold non-queryable metadata like a build ID. A name gives a pod its unique identity, whereas a label lets multiple pods belong to the same group. You can filter by label with `kubectl get pods -l app=demo-web`, and a mistyped label simply returns an empty list rather than an error. Keep your YAML indentation at two spaces without tabs or anchors, because a syntax error stops the parser before the file ever reaches the cluster.

### apply, get, and describe

Running `kubectl apply -f pod.yaml` sends your desired state to the cluster and updates the existing object on subsequent runs, whereas `kubectl create` returns an `AlreadyExists` error the second time you run it. Use `apply` for your daily workflow.

`kubectl get pods` displays the `READY` and `STATUS` columns, where `1/1` means the single requested container is ready. `Pending` means no node has been assigned yet or the image is still downloading, `ImagePullBackOff` means the image could not be fetched, and `CrashLoopBackOff` means the process started and exited repeatedly. Because the status word alone rarely tells the full story, check the first warning in `kubectl describe` to find the actual cause.

Adding `-o wide` prints the pod's IP address, which you should inspect for debugging rather than bookmarking. Running `-o yaml` outputs the full live object including cluster-populated status fields—do not commit that output back into git, because pasting status fields into your manifest can cause conflicts on the next `apply`. Keep your source file focused on the short desired state.

`kubectl delete -f pod.yaml` removes the pod permanently, and because no controller manages a bare pod, Kubernetes will not recreate it to restore the count. Maintaining a target pod count is the job of a Deployment, covered in the next chapter. A standalone pod is still great for learning because there are no extra controller objects to distract you.

### The node and the context

`kubectl get nodes` lists the worker machines in the cluster rather than your apps. A `Ready` status means the node can accept new pods, while `NotReady` points to a problem with the kubelet or node networking. In daily Kubernetes work, you deploy via manifests instead of SSHing into nodes.

Setting `spec.nodeName` bypasses the scheduler, so avoid it unless you truly need to pin a pod to one specific machine. Normally you simply request a pod and let the cluster pick an available node; if no node is `Ready`, the pod remains `Pending`. Always check `kubectl config current-context` before applying manifests so you do not accidentally create objects in the wrong cluster, and do your experiments in a local cluster or your own dedicated namespace rather than a shared company cluster.

### Requests, limits, and QoS

Each container can carry two numbers. `resources.requests` is what the scheduler books on a node, such as `cpu: "100m"` (0.1 CPU) and `memory: "128Mi"`. `resources.limits` is the ceiling the container cannot cross, such as `cpu: "500m"` and `memory: "256Mi"`. The scheduler adds up requests: a node with 1000m of bookable CPU fits ten pods that each request 100m, even if they actually use less.

CPU and memory limits behave differently, and this is a fixed interview question. Crossing the CPU limit does not kill the container; the kernel slows it down, which is called **throttling**, and the app answers slowly. Crossing the memory limit makes the kernel kill the process, which is called an **OOMKill**. In `kubectl describe` you see reason `OOMKilled` and exit code `137` (128 + signal 9). So set the memory limit with care: too low means repeated restarts, and no limit at all lets one pod eat the whole node's memory.

These numbers also decide the pod's **QoS class**. If every container has requests equal to limits, the class is **Guaranteed**. If some request is set but the limit is higher or missing, it is **Burstable**. If nothing is set, it is **BestEffort**. When a node runs low on memory, the kubelet evicts BestEffort pods first, then Burstable ones; Guaranteed goes last. For a daily app, always set requests, set a memory limit, and set a CPU limit when one pod must not eat the others' share.

### When a pod does not run

- `Pending` with `insufficient cpu` or `insufficient memory` in the events: the requests fit on no node. Lower the request or add capacity; changing the image will not help.
- `ImagePullBackOff`: the image name, tag, or private-registry secret is wrong. Read the registry's real error in the `describe` events.
- `CrashLoopBackOff`: the process starts and dies. The reason is in the logs, which you will read with `logs --previous` in the last chapter.
- `OOMKilled` with exit code `137`: the memory limit is too low, or the app leaks memory. Before raising the limit, confirm the app really needs that much.

A pod can also hold an **init container**, which runs and finishes before the main container starts, for example to prepare a config file. The pod's `restartPolicy` (default `Always`) says whether the kubelet restarts a dead container. Every pod lives in a **namespace**, a boundary for names and access; this chapter uses the `default` namespace. The identity a pod uses to call the API is a ServiceAccount, which comes in the last chapter.

| | Pod | Node |
| --- | --- | --- |
| What it is | A group of containers, one IP, the scheduling unit | The worker machine that runs pods |
| Syntax | `kind: Pod` and `spec.containers` | `kubectl get nodes` |
| When to use | Run an app process from a manifest | See whether a machine is Ready |
| Speed or memory | Requests and limits sit on the container | The node's CPU and memory capacity |
| Common pitfall | Writing the pod IP into client config | Setting `nodeName` and skipping the scheduler |

Write a Pod for the app and let the scheduler pick the node, because the IP changes when the pod dies and a reboot can place the pod on another machine.

## Example

This is a single Pod: the image tag is pinned, requests and limits are set, and `containerPort` does not publish traffic. Both outputs below are a sample, not a live cluster.

```yaml pod.yaml
apiVersion: v1
kind: Pod
metadata:
  name: demo-web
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

Guess the READY column before you read the output.

```output
NAME       READY   STATUS    RESTARTS   AGE
demo-web   1/1     Running   0          12s
```

`1/1` means the one requested container is ready.

`describe` shows the reason past the status word.

```output
Name:         demo-web
Node:         worker-1
Status:       Running
IP:           10.244.0.8
Events:
  Normal  Scheduled  pod assigned to worker-1
  Normal  Pulled     nginx:1.27
  Normal  Started    container web
```

Read the events in order: schedule, then pull, then start. The pod IP is for debugging only, never for client config.

Try it yourself. Why does `containerPort` not create a Service, and why does a bare pod stay gone after delete?

:::answer
`containerPort` is only a note. It does not install a kube-proxy rule and it does not open a port to the outside. `kubectl delete -f pod.yaml` removes the object. With no Deployment, no new pod appears. Restoring the count is the next chapter's Deployment.
:::

## Common mistakes

- Treating a pod as another name for a container, then putting two containers on the same port. The port table is one, so the second process crashes.
- Writing `nginx:latest`. Tomorrow the registry can serve a different image. Pin a tag, such as `nginx:1.27`.
- Putting the pod IP in client config. The IP changes when the pod dies, and the client keeps the old address.
- Running `kubectl create` every day, then hitting AlreadyExists the second time. `apply` updates the object to the file.
- Committing the long `-o yaml` dump, or setting `nodeName`. Keep a short desired file and let the scheduler pick the node.
- Setting the memory limit too low, then reading `OOMKilled` with exit code `137` as an app bug. Read the reason in `describe` first, then fix the limit or the leak.

## Summary

- **Unit.** A pod is the scheduling unit. Its containers share one IP, and a container is the process inside it.
- **File.** `apiVersion`, `kind`, `metadata`, and `spec` are the desired state. `kubectl apply` matches the cluster to that file.
- **Label.** A label is for selection. An annotation is a note. The name is identity, not a group.
- **Status.** `get` shows the status word. `describe` shows events. Pending and ImagePullBackOff are different reasons.
- **Resources.** The scheduler books the request. A CPU limit throttles; a memory limit OOMKills with exit code `137`.

The next chapter, Deployments, keeps this pod template alive at a count you choose.

## Practice

1. A node has 2000m of bookable CPU. Each pod requests `cpu: "250m"`. How many pods fit, and if each pod actually uses only 50m, will the scheduler place more?

:::answer
Divide 2000 by 250: 8 pods fit. The scheduler adds up requests, not actual use. So even at 50m of real use, a ninth pod stays `Pending` because the booking is already full. Keep requests near real need, or a node looks full while sitting idle.
:::

2. A container keeps restarting. `describe` shows `OOMKilled` and exit code `137`, but CPU use is only 40 percent. What is the cause, and what is the first fix?

:::answer
This is a memory problem, not CPU. The process crossed its memory limit, the kernel killed it, and the exit code is `137`. First check how much memory the app really takes; fix a leak if there is one, otherwise raise both the memory limit and the request. Raising the CPU limit changes nothing.
:::

## Interview Q&A

:::qa
What is the difference between a pod and a container?
---
A pod is the scheduling unit, and a container is the process running inside it. Containers in one pod share a network namespace, so they have one IP and `localhost` works between them. Keep one container per pod unless the second one needs that same IP and the same files.
:::

:::qa
What is the difference between requests and limits?
---
A request is what the scheduler books on a node, and a limit is the ceiling the container cannot cross. Crossing the CPU limit causes throttling, not death. Crossing the memory limit causes an OOMKill with exit code `137`.
:::

:::qa
What is a QoS class?
---
The QoS class comes from requests and limits: equal values mean Guaranteed, some request means Burstable, and nothing set means BestEffort. When a node runs low on memory, the kubelet evicts BestEffort pods first. That is why a production pod always carries a request.
:::

:::qa
What is the difference between ImagePullBackOff and CrashLoopBackOff?
---
ImagePullBackOff means the image was never fetched, so the process never started; check the tag, the name, or the registry secret. CrashLoopBackOff means the process started, died, and the kubelet keeps retrying it. Events in `describe` explain the first case, and logs explain the second.
:::

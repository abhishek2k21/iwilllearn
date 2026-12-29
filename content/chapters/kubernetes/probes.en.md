---
title: "Probes"
slug: probes
section: kubernetes
description: "Liveness restarts the container. Readiness removes the pod from the Service. A startup probe gives a slow boot time."
tags: ["kubernetes", "probe", "readiness"]
code: none
template: concept
interview:
  prompt: "Every deploy, your slow-booting app gets restarted by liveness, and when the database blips all pods restart together. In 90 seconds: how do you fix the three probes?"
  junior: "I will increase initialDelaySeconds on the liveness probe and point it at /health which checks the database, so Kubernetes restarts the pod whenever anything is unhealthy."
  senior: "Liveness only asks if this process is stuck; pointing it at the database means one DB outage restarts every pod and makes recovery worse. I keep liveness shallow, put dependency state in readiness so failing pods leave Service endpoints but keep running, and add a startup probe whose budget, failureThreshold times periodSeconds like 30 times 2 equals 60 seconds, covers slow boot while liveness and readiness wait. The tell is READY 0/1 with RESTARTS 0 for readiness, versus rising restarts for liveness."
---

## Why it matters

Without health checks, a crashed or deadlocked process keeps receiving traffic, while a healthy but slow-starting app gets killed too early. A probe is a periodic check run by the kubelet: a failed liveness check restarts the container, whereas a failed readiness check removes the pod from the Service without restarting it. Interviewers ask about all three probes and how each one behaves. Where you'll see this in a real job: your liveness path checks only the process itself—never the database—so a single dependency outage does not restart every pod at once.

## Definition

Start with an analogy: a guard asks two questions every minute — "are you alive?" and "can I send customers?" No answer to the first means the person is replaced; no to the second only holds the customers back. Liveness and readiness are exactly those two questions.

A **probe** is a repeated health check that the kubelet runs against a container. Each of the three probe types leads to a different action: a failed **liveness** probe means the process is stuck, so the kubelet restarts the container; a failed **readiness** probe means the pod should not take traffic yet, so it is removed from Service endpoints while the process stays running; and a **startup** probe gives a slow-booting container time to initialize by holding off liveness and readiness until startup succeeds.

As a small example, an `httpGet` probe on path `/health` and port `8080` treats HTTP `200` as success and `500` or a timeout as failure.

## How it works

### Liveness is only for a stuck process

Use a liveness probe to catch a process that is deadlocked and will not exit on its own. An HTTP `200` counts as success, while `500` or a timeout counts as failure. Several timers control how the kubelet runs it: `initialDelaySeconds` waits after container start before the first check, `periodSeconds` sets the interval between checks, `timeoutSeconds` limits how long each check can wait, and `failureThreshold` sets how many consecutive failures trigger a restart. Treat these numbers as kubelet timers rather than company SLOs.

Never check an external dependency inside your liveness probe. If the database goes down, restarting your app container will not fix the database—and restarting every pod together will only make the outage worse. Keep `/health` focused strictly on whether the process itself can respond, and use readiness for dependencies. A misconfigured liveness probe can trigger `CrashLoopBackOff` even when the app is fine, so run without liveness first and add it carefully.

### Readiness is the gate for traffic

When a readiness probe fails, the kubelet does not restart the container; instead, it removes the pod from the Service's endpoints. In `kubectl get pods`, `READY` shows `0/1` while `STATUS` stays `Running` and `RESTARTS` does not increase. This signals that the process is healthy but not ready for requests—perhaps a cache is still warming up or a dependency is temporarily down—and once the check passes again, the pod rejoins the endpoints.

Never use liveness for a "not ready yet" condition, because that creates an endless restart loop. With `periodSeconds: 5` and `failureThreshold: 3`, the pod is removed from traffic after roughly fifteen seconds of failures (until then, the endpoint can still receive requests). Smaller numbers risk flapping, while larger numbers keep an unready pod in rotation longer.

### Startup, HTTP, TCP, and a command

A startup probe protects slow-booting apps by pausing liveness and readiness checks until startup succeeds. For instance, `failureThreshold: 30` with `periodSeconds: 2` gives the container about one minute to boot. Without a startup probe, a slow app gets killed by its first liveness check before `/health` even starts listening.

`httpGet` checks an HTTP path on the container port (such as `8080` here, not the Service port `80`). `tcpSocket` only verifies that a TCP port is open, so it cannot catch an HTTP `500` error, while `exec` runs a command inside the container and treats exit code `0` as success. Using HTTP lets `/health` and `/ready` answer two separate questions cleanly.

`successThreshold` defines how many consecutive successes are needed to pass: readiness sometimes uses more than `1` so a single lucky `200` does not immediately open traffic, while liveness always stays at `1`. Also keep `timeoutSeconds` shorter than `periodSeconds` so checks never overlap, and remember that pointing a probe at the wrong port produces a timeout rather than an HTTP `500`.

### Detection time and shutdown time

A probe does not catch a failure instantly; do the math. Readiness with `periodSeconds: 5` and `failureThreshold: 3` removes the pod from endpoints in roughly 10 to 15 seconds, depending on when the first failure lands. Liveness with `periodSeconds: 10` and `failureThreshold: 3` restarts a stuck process in roughly 20 to 30 seconds. Numbers that are too small make a pod bounce in and out on one slow answer, which is called flapping. Numbers that are too large keep a broken pod taking traffic. So choose period and threshold together, not one alone.

There is a fourth kind too: a `grpc` probe, which calls a gRPC app's health service. For an HTTP app, `httpGet` is enough. And when a pod shuts down, the kubelet sends `SIGTERM` first and waits up to `terminationGracePeriodSeconds` (default 30); the app should finish in-flight requests and exit inside that window. A `preStop` hook can run one small job before shutdown, such as waiting for the load balancer to drop the name.

### When the probe itself is the problem

- A restart loop with clean app logs: the liveness path is wrong, the port is wrong, or the threshold is too small. Remove liveness first and see whether the pod stabilizes, then add it back with the right path.
- Every pod is NotReady at once: readiness is checking a dependency that fell. Take the dependency out of readiness, or keep readiness to the pod's own state.
- The pod is Ready but requests fail: readiness returns `200` while the real work fails. `/ready` should check exactly what taking traffic truly needs, no more and no less.
- A new pod takes long to become Ready: `initialDelaySeconds` is too large, or the startup budget is too small. Measure the boot time, then keep `failureThreshold` times `periodSeconds` above it.

| | Liveness | Readiness | Startup |
| --- | --- | --- | --- |
| What it is | Whether the process is stuck | Whether it can take traffic | Whether boot has finished |
| Syntax | `livenessProbe` | `readinessProbe` | `startupProbe` |
| When to use | Deadlock, the process will not exit | Not ready yet, the process is fine | A slow-booting app |
| Speed or memory | A restart is a new container | No restart, only off the endpoints | Other probes wait until it passes |
| Common pitfall | Checking the database and restarting everyone | Using liveness here and building a loop | A budget shorter than the boot time |

Choose readiness for "not ready yet," and keep liveness for a stuck process, because readiness does not restart and liveness can kill every pod together.

## Example

This Deployment gives `/ready` to readiness, `/health` to liveness, and the same `/health` to the startup probe. Port `8080` is the container port, and the image is the app that serves both paths itself; `nginx` has no such paths. Both outputs below are a sample, not a live cluster.

```yaml probes.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: demo-web
spec:
  replicas: 2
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
          image: registry.example.com/demo-web:1.4.2
          ports:
            - containerPort: 8080
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
            periodSeconds: 5
            failureThreshold: 3
          startupProbe:
            httpGet:
              path: /health
              port: 8080
            periodSeconds: 2
            failureThreshold: 30
          livenessProbe:
            httpGet:
              path: /health
              port: 8080
            periodSeconds: 10
            failureThreshold: 3
```

Guess whether RESTARTS rises on a readiness failure before you read the output.

```output
NAME                        READY   STATUS    RESTARTS   AGE
demo-web-7d9f8b6c4-aaaaa    0/1     Running   0          20s
```

READY is `0/1` and RESTARTS is `0`. The process is running. `/ready` did not pass, so the Service will not choose this pod. This is not CrashLoop.

A liveness failure increases restarts.

```output
NAME                        READY   STATUS             RESTARTS   AGE
demo-web-7d9f8b6c4-bbbbb    0/1     CrashLoopBackOff   4          3m
```

`4` restarts means the kubelet killed the container again and again. If `/health` is stuck on a dependency, this is the loop you get. Keep the path on the health of the process only.

Try it yourself. How does a startup probe protect a slow app from the first liveness check?

:::answer
Until startup succeeds, liveness and readiness wait. The slow process gets time to listen on `/health`. The window is `failureThreshold` times `periodSeconds`. Without startup, the first liveness failure restarts the container while the app is still booting.
:::

## Common mistakes

- Putting a database call on `/health`. When the database is down, every pod restarts, and the database stays down.
- Restarting with liveness for "not ready yet." Readiness shows `0/1` and lets the process live.
- Writing the Service port `80` as the probe port. The kubelet checks the container port, `8080` here.
- Checking every dependency in readiness. One dependency falls and every pod leaves the endpoints, so the app looks fully down even if some pods could still serve.
- Setting `failureThreshold: 1` and a tiny `periodSeconds`. One slow answer becomes CrashLoop.
- Expecting a TCP probe to catch HTTP `500`. TCP only sees that the port is open.

## Summary

- **Check.** A probe is a repeated kubelet check. `200` is success. A timeout or `500` is failure.
- **Liveness.** Failure restarts the container. Use it only for a stuck process, not for a dependency.
- **Readiness.** Failure removes the pod from endpoints. RESTARTS do not rise. The process stays up.
- **Startup.** Liveness waits during a slow boot. The window is `failureThreshold` times the period.
- **Path.** `/health` and `/ready` are different questions. The port is the container port, not the Service port.

The next chapter, Horizontal Pod Autoscaler, changes the replica count from the CPU request.

## Practice

1. An app takes 90 seconds to boot. Its startup probe has `periodSeconds: 3`. What is the smallest safe `failureThreshold`, and why is a little more better?

:::answer
The budget is `failureThreshold` times `periodSeconds`. Dividing 90 by 3 gives 30, so the threshold must be at least 30. Keep a little more, such as 40, so a slow day with a 100-second boot still does not kill the container. When the budget runs out, the kubelet restarts the container even if the app was about to be ready.
:::

2. Readiness has `periodSeconds: 4` and `failureThreshold: 2`. How soon after going bad does the pod leave the endpoints, and what is the risk of this setting?

:::answer
Two failures in a row are needed, so the pod leaves in roughly 4 to 8 seconds. The risk is flapping: one slow answer pushes the pod out, the next good answer pulls it back in. Traffic keeps bouncing around. A threshold of 3 with a period of 5 is steadier, at the cost of a few seconds of delay.
:::

## Interview Q&A

:::qa
What is the difference between liveness and readiness?
---
Liveness asks whether the process is stuck; on failure the kubelet restarts the container. Readiness asks whether sending traffic is safe; on failure the pod leaves the endpoints while the process keeps running. `READY 0/1` with `RESTARTS 0` is the sign of a readiness failure.
:::

:::qa
Why should liveness not check the database?
---
If the database is down, a restart will not fix it, and every pod restarting together makes the outage worse. `/health` should only say that this process can answer. Keep dependency state in readiness, and even there with care, so all pods do not leave at once.
:::

:::qa
How does a startup probe protect a slow app?
---
Until startup passes, liveness and readiness wait. The budget is `failureThreshold` times `periodSeconds`, such as 30 times 2 equals 60 seconds. Without a startup probe, the first liveness check restarts the container in the middle of boot.
:::

:::qa
What is the difference between `httpGet`, TCP, and exec probes?
---
`httpGet` reads the HTTP status on a path and port: `200` is success, `500` is failure. `tcpSocket` only checks that the port is open, so it misses a `500`. `exec` runs a command inside the container and treats exit code `0` as success.
:::

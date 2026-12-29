---
title: "Horizontal Pod Autoscaler"
slug: hpa
section: kubernetes
description: "The HPA changes replica count from a metric. The CPU percent is against the request, not the limit."
tags: ["kubernetes", "hpa", "autoscaling"]
code: none
template: concept
interview:
  prompt: "Traffic spikes 5x at lunch and your pods saturate, then the replica count keeps flapping up and down. In 90 seconds: how do you configure the HPA and stop the flapping?"
  junior: "I will set HPA target CPU to 70 percent of the limit and min 1 max 10. Kubernetes will add pods when CPU is high and remove them when traffic falls."
  senior: "The percent is of the CPU request, not the limit: request 100m at target 70 means scaling around 70m average use, and with no request set the HPA cannot compute at all and shows unknown. I set requests from measured use, max replicas from node capacity and cost, and rely on the 300 second scale-down stabilization window, which takes the highest recommendation of the last 5 minutes, while scale-up has window 0 so it reacts fast. If TARGETS shows unknown, I check metrics-server first, not the app."
---

## Why it matters

A fixed `replicas` count can be too small during evening traffic peaks and leave pods sitting idle overnight. The Horizontal Pod Autoscaler adjusts your replica count automatically based on a metric. Without a CPU request defined, there is no baseline for calculating CPU percentage, so the HPA cannot compute it. Interviewers frequently ask about CPU request versus limit. Where you'll see this in a real job: you will see `<unknown>` under `TARGETS` when `metrics-server` is missing, and you treat `minReplicas` and `maxReplicas` as guardrails in the file.

## Definition

Start with an analogy: when the crowd grows, a shop manager opens extra counters, and when it thins, closes them — but never beyond a set limit. The HPA is that manager, and `minReplicas` and `maxReplicas` are the limit.

The **Horizontal Pod Autoscaler** (**HPA**) automatically scales a Deployment's replica count up or down based on an observed metric. CPU utilization is measured as the percentage of a pod's CPU **request** that it is currently using—never its limit, and if the request is missing, the percentage cannot be calculated. `minReplicas` and `maxReplicas` set the lower and upper bounds for how far the HPA can scale.

As a small example, a CPU request of `100m` (`0.1` CPU) with `averageUtilization: 70` sets a target of roughly `70m` per pod, bounded by `minReplicas: 2` and `maxReplicas: 6`.

## How it works

### The percent is built from the request

Define `resources.requests.cpu: 100m` on your pod template so the HPA has a baseline to compare against average CPU usage. When average usage sits near `70m`, the desired replica count stays steady; when usage climbs to `140m`, the HPA increases replicas so the average drops back toward the target. Even if you set `limits.cpu: 500m`, the percentage is still calculated against the request—a classic interview point to state clearly: CPU percent is based on the request, not the limit.

Without a CPU request, the HPA skips the CPU metric altogether, even though a Deployment can run fine without requests on its own. Keep your request realistic: an overly large request can leave new pods `Pending` on smaller nodes, while a tiny request makes normal usage look artificially close to `100` percent.

### min, max, and metrics-server

`minReplicas: 2` and `maxReplicas: 6` act as hard bounds that the HPA will not cross. Only set `minReplicas: 0` when using a custom or event-driven metric that still fires at zero pods, because CPU metrics require at least one running pod to measure. This chapter keeps a minimum of `2` so one pod remains available if another dies.

A metrics provider such as `metrics-server` must supply usage numbers to the HPA. Without it, the HPA reports that it failed to get CPU utilization and `kubectl get hpa` shows `<unknown>` under `TARGETS`—which means no metric arrived, not that the pods are healthy. Check `metrics-server` first, then verify your pod's CPU request.

`scaleTargetRef` points the HPA to the target Deployment (`apiVersion: apps/v1`, `kind: Deployment`, `name: demo-web`). A typo in the name leaves the count unchanged because the HPA cannot find the target. Remember that the HPA never creates pods directly—it updates `replicas` on the Deployment, and the Deployment controller creates or removes the pods.

### Up quickly, down slowly

By default, the HPA scales up quickly so new pods handle traffic spikes, and scales down slowly so the replica count does not flap up and down. You can tune those delays with a `behavior` block, though this chapter keeps the cluster defaults. For interviews, remember the core idea: scale up fast, scale down slow to prevent flapping.

If your Deployment YAML specifies `replicas: 2` while the HPA has scaled it to `4`, running `kubectl apply` on that file again can reset the count back to `2`. When autoscaling is enabled, keep ownership clear so your YAML file does not fight the HPA.

The HPA averages metrics across all pods in the Deployment over a short window rather than reacting to a one-second spike. If one pod sits at `100` percent and another at `40`, the average stays near `70` percent, so a single noisy pod will not double the Deployment unless the overall average stays above target. (Rolling out a new image version is covered in the next chapter; this chapter focuses purely on scaling the count.)

### The formula and stabilization

The HPA math is one line: desired replicas equals current replicas times current metric, divided by target metric, rounded up (ceil). Say 4 pods are running, average CPU is 140 percent against a target of 70 percent. The math is 4 times 140 divided by 70, which is 8 pods. But `maxReplicas: 6` is a wall, so the count stops at 6 and CPU stays above target. That is why max needs thought: a low max means no help at the peak either.

Check the reverse too: 6 pods at an average of 35 percent with a target of 70 gives 6 times 35 divided by 70, which is 3 pods. But the HPA does not jump to 3 at once. The default **stabilization window** for scale-down is 300 seconds: it takes the highest recommendation from the last 5 minutes, so the count does not flap up and down. For scale-up the default window is 0, so growing is immediate. There is one small allowance too: if the metric is within 10 percent of the target, the HPA does nothing, which is called tolerance. All three can be changed in the `behavior` block.

Autoscaling on memory is not as direct as CPU. Memory often does not fall back, because apps hold on to caches, so a memory metric rarely scales down. There is also a relative: the **Vertical Pod Autoscaler** (VPA) changes a pod's request, not the count. Do not run both on the same metric, or they will fight each other.

### When the HPA does not work

- `TARGETS` shows `<unknown>`: metrics-server is missing, or the pod has no CPU request. Check the metrics source first, then the request.
- The count is stuck at max and CPU is still high: either `maxReplicas` became the wall, or nodes have no room and new pods sit `Pending`. The two need different fixes.
- The count keeps going up and down: the stabilization window is short, or the target is set too tight. Keep scale-down slow.
- The HPA exists but the count never grows: the name in `scaleTargetRef` is wrong, or the request is so large that real use always looks below target.

| | CPU request | CPU limit |
| --- | --- | --- |
| What it is | The base of the percent, and the scheduler booking | The ceiling for the container |
| Syntax | `resources.requests.cpu` | `resources.limits.cpu` |
| When to use | Always, when HPA uses CPU | When you must cap a noisy pod |
| Speed or memory | `70%` of `100m` is about `70m` | Throttle near the limit, the percent ignores it |
| Common pitfall | No request, so the HPA cannot compute | Reading `70%` as a share of the limit |

For CPU autoscale, set a request and put `averageUtilization` on that request, because the limit is only a ceiling and the percent is not built from it.

## Example

The Deployment requests `100m` CPU per pod with a `500m` limit. The HPA targets `70` percent, with min `2` and max `6`. Both outputs below are a sample, not a live cluster.

```yaml deploy.yaml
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

```yaml hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: demo-web
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: demo-web
  minReplicas: 2
  maxReplicas: 6
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
```

Guess what TARGETS shows when metrics are missing before you read the output.

```output
NAME       REFERENCE             TARGETS         MINPODS   MAXPODS   REPLICAS
demo-web   Deployment/demo-web   <unknown>/70%   2         6         2
```

`<unknown>` means no CPU number arrived. `70%` is the target from the file. REPLICAS sits at the min, `2`.

When the metric arrives and use matches the request target, the line looks like this.

```output
NAME       REFERENCE             TARGETS   MINPODS   MAXPODS   REPLICAS
demo-web   Deployment/demo-web   70%/70%   2         6         2
```

`70%/70%` means the current average equals the target. The count rises when the current percent stays above the target, up to max `6`. The limit `500m` does not change this column.

Try it yourself. Why does `70` percent lose its meaning when the request is not `100m`?

:::answer
The request is the base of the percent. `70` percent of `100m` is about `70m`. With no request there is no base, and the HPA cannot compute the CPU metric. The limit `500m` is not the base. Write the request first, then the target.
:::

## Common mistakes

- Computing the CPU percent from the limit. `70` percent of `500m` is the wrong base. The base is the request.
- Adding an HPA with no request. TARGETS stay unknown, or the CPU metric is skipped.
- Reading unknown, with no metrics-server, as an app bug. Check the metric source first.
- Setting min `0` for CPU alone. You need at least one pod to measure.
- Letting the file's `replicas` wipe the HPA number on the next apply. Do not give both ownership of one count.

- Expecting a memory metric to scale down like CPU. Memory often does not fall back, so the count rarely comes down.
## Summary

- **HPA.** It changes a Deployment replica count from a metric. The Deployment creates pods, not the HPA.
- **Request.** The CPU percent is a share of the request. `70` percent of `100m` is about `70m`.
- **Limit.** The limit is a ceiling. The percent is not calculated from it. Throttle is a separate fact.
- **Bounds.** min and max are walls. The HPA never takes the count past them, whatever the metric says.
- **Metrics.** Without metrics-server, TARGETS stay `<unknown>`. Check the source first, then the request.

The next chapter, Rolling Updates, brings new pods in only when they are Ready.

## Practice

1. The request is `250m`, the limit is `1000m`, and the pod actually uses `200m` CPU. What percent does the HPA see?

:::answer
The percent is built from the request: 200 divided by 250 is 80 percent. The limit `1000m` is not in this division; dividing by it gives 20 percent, which uses the wrong base. With a target of 70 percent, the HPA will think about growing, because 80 is above target.
:::

2. `3` pods are running, average CPU is `105` percent, the target is `70` percent, and max is `10`. What is the desired count?

:::answer
The formula is current times current metric divided by target, rounded up. 3 times 105 divided by 70 is 4.5, and ceil gives 5 pods. Max is `10`, so no wall applies. Until the new pods are Ready, the old 3 still take all the traffic, so scale-up is not instant relief.
:::

## Interview Q&A

:::qa
Which number does the HPA use for the CPU percent?
---
The percent is a share of the CPU request, not the limit. A request of `100m` with a target of `70` means about `70m` of average use. A limit of `500m` is only the ceiling where throttling happens, and with no request the HPA cannot compute the CPU metric at all.
:::

:::qa
What does the stabilization window do?
---
For scale-down the default window is 300 seconds: the HPA takes the highest recommendation from the last 5 minutes, so the count does not flap up and down. For scale-up the default window is 0, so growing is immediate. That is the rule: up fast, down slow.
:::

:::qa
Why does `TARGETS` show `<unknown>`?
---
The HPA never received a CPU number. Without metrics-server, the status says `failed to get cpu utilization` and `TARGETS` stays `<unknown>`. Unknown does not mean zero traffic; check the metrics source first, then the pod's CPU request.
:::

:::qa
Why do the HPA and the file's `replicas` fight?
---
The HPA writes the Deployment's replica field. If the file says `replicas: 2` and the HPA has set the count to `4`, the next `apply` can treat the file as truth and put `2` back. With autoscaling on, give the count exactly one owner, the HPA, which never creates pods itself; the Deployment controller does.
:::

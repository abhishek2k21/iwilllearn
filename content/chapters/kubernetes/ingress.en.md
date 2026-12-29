---
title: "Ingress"
slug: ingress
section: kubernetes
description: "An Ingress sends an HTTP host and path to a Service. Without a controller the object carries no traffic."
tags: ["kubernetes", "ingress", "http"]
code: none
template: concept
interview:
  prompt: "You applied an Ingress for api.example.com but requests never reach your Service and ADDRESS stays empty. In 90 seconds: what is missing, and how do host and path routing work?"
  junior: "Ingress is like a load balancer, so after applying the YAML traffic should come. I will check the pod labels and restart the Ingress if the address is empty."
  senior: "An Ingress object is only a desired rule; without a controller pod reading it and building proxy config, nothing carries traffic and ADDRESS stays empty, and with several controllers ingressClassName picks which one owns it. The controller matches host and path with pathType, then forwards to the Service port, for example 80, not the container targetPort 8080, and the Service selector still finds ready pods. Writing 8080 in the Ingress is the classic silent failure, so I verify endpoints and the Service port first."
---

## Why it matters

Inside the cluster, a Service name is enough, but from outside, a client needs a host and a path such as `shop.example.com/api`. An Ingress is the HTTP routing rule that maps that incoming request to the right Service name. Without it, you would have to expose a separate public port for every app. Interviewers ask about host rules, path matching, and how the ingress controller works. Where you'll see this in a real job: you use one host with multiple paths pointing to different Services, while each Service still selects the underlying pods.

## Definition

Start with an analogy: a building's reception hears a visitor's name and purpose and sends them to the right flat, but the reception is not itself a flat. Ingress is that reception: it reads host and path and sends the request to the right Service, not to pods.

An Ingress (the English term is **Ingress**) is the Kubernetes object that routes external HTTP and HTTPS requests to a Service by host and path. It does not replace the Service: the Service still selects pods by label, while the Ingress simply says which Service port should receive traffic for a given host and path. Without an ingress controller running in the cluster, the Ingress object sits idle and no traffic arrives.

As a small example, a rule for host `shop.example.com` and path `/api` with `pathType: Prefix` forwards traffic to backend Service `demo-web` on port `80`. Here, `example.com` is a standard documentation domain, not a real company site.

## How it works

### Host, path, and pathType

Each rule defines a `host` and a list of `http.paths` (this chapter keeps one host and one path for clarity). With `pathType: Prefix`, `/api` matches `/api` and paths under it, including `/api/orders`, but not `/apiv2`, because matching works on path segments, not raw letters. `Exact` matches only `/api` itself. Because `ImplementationSpecific` delegates matching behavior to whichever controller is installed, this chapter uses `Prefix`. If both `Exact` and `Prefix` rules exist, `Exact` is typically checked first, though the exact precedence depends on the controller.

If you leave `host` empty, many controllers accept any `Host` header, so it is better to specify the host explicitly in demos. One Ingress can hold multiple rules—for instance, sending `/api` to an API Service and `/` to a frontend Service—though this chapter uses one rule so the mapping stays clear.

Notice that `backend.service.name` is the Service name rather than a pod name, and `backend.service.port.number` is the Service `port` rather than the container `targetPort`. If the Service listens on `80` and forwards to `8080`, write `80` in the Ingress; writing `8080` sends the proxy to the wrong port.

### No controller means no traffic

An Ingress YAML file only declares the desired routing rule; an **ingress controller** (running as a pod, such as nginx or a cloud controller) is the program that reads that object and builds the actual proxy configuration. Without a controller, `kubectl get ingress` will still list the object, but `ADDRESS` stays empty because no proxy is applying the rule.

When multiple controllers are installed in a cluster, `ingressClassName` specifies which one should handle the object. If you omit it, a default controller may pick it up depending on cluster setup, so check the class before a demo—the wrong class will cause the rule to be ignored silently. Remember that the external IP comes from the controller's Service or LoadBalancer, not from the Ingress object itself.

TLS certificates are stored in a Secret (covered in the next chapter). We omit the TLS block here so you can focus purely on the HTTP routing shape first.

### The Service is still in the middle

When a client opens `shop.example.com/api`, the controller forwards the request to Service `demo-web` on port `80`, and the Service routes it to ready pods on `targetPort`. Because the Ingress never selects pods by label directly, empty Service endpoints can still cause a `502` error even when your Ingress rule is completely valid. Always check the Service and its endpoints first, then check the Ingress rule.

A wrong path usually causes the controller to return `404` before the request ever reaches your app, and a wrong host fails to match the rule. `kubectl describe ingress` shows the backend name, port, and events indicating whether the controller accepted the rule.

Putting multiple apps under one host works well as long as their paths differ, but never assign the same path to two different backends or the controller will only route to one of them. Every new path or host gets its own rule, and you should never put a pod IP directly in an Ingress.

### Gateway API: the successor to Ingress

Ingress is an old, working API, but its feature set has stopped growing: new features do not land in Ingress, which is why it is called **feature-frozen**. It is not deprecated, and it still works correctly in older clusters. Its successor is the **Gateway API**, which splits the job into three objects: `GatewayClass` says which controller it is, `Gateway` says which ports and hosts to listen on, and `HTTPRoute` says which Service a path goes to. With that split, the platform team owns the Gateway and the app team writes only its own route.

One big Ingress weakness is annotations. Settings like rewrite, timeout, or body size are not in the Ingress spec, so each controller invents its own annotation, such as the nginx controller's `nginx.ingress.kubernetes.io/rewrite-target`. That annotation means nothing to another controller. In the Gateway API such settings live inside the spec, so a route moves between clusters more easily. If a new cluster is being built and the controller supports the Gateway API, learn the Gateway API; if an old Ingress is running fine, do not rush to break it.

### When the request never arrives

- `ADDRESS` is empty: no controller is picking up the rule. Check that the controller pod runs and that `ingressClassName` is right.
- You get `404`: the host or path did not match. The `/api` Prefix will not catch `/apiv2`, because matching works on segments.
- You get `502`: the rule matched, but the Service behind it has empty endpoints or a wrong `targetPort`. Fix the Service first, the Ingress later.
- The browser complains about the certificate: the TLS Secret holds a wrong or old certificate, or the host is not in it. Secrets come in the next chapter.

Many paths on one host are cheaper: one load balancer and one certificate can send `/` to the frontend and `/api` to the backend. A separate LoadBalancer Service per app means a separate IP and a separate bill for each.

| | Ingress | Service |
| --- | --- | --- |
| What it is | An HTTP rule for host and path | A stable name and virtual IP for pods |
| Syntax | `networking.k8s.io/v1`, `rules` | `v1`, `selector`, `ports` |
| When to use | One host and many paths from outside | Pod to pod inside the cluster |
| Speed or memory | The controller proxy, one entry | kube-proxy to ready pod IPs |
| Common pitfall | No controller, so no traffic | Expecting a Service to route by host |

Keep both: Ingress in front and Service behind, because the Ingress does not choose pods and the Service does not build an outside URL by host.

## Example

This Ingress sends `/api` to Service `demo-web` on port `80`, with `pathType: Prefix`. There is no class and no TLS here. Both outputs below are a sample, not a live cluster.

```yaml ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: demo-web
spec:
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: demo-web
                port:
                  number: 80
```

Guess why ADDRESS can stay empty before you read the output.

```output
NAME       CLASS    HOSTS               ADDRESS   PORTS   AGE
demo-web   <none>   shop.example.com    <none>    80      10s
```

CLASS `<none>` means this file sets no class. ADDRESS `<none>` means no controller has given an address. The object exists. Traffic arrives when a controller reads the rule.

The backend port is the Service port `80`, not the container port `8080`.

```output
Host: shop.example.com
Path: /api
Backend: demo-web:80
```

`demo-web:80` is the Service port. The controller proxies to that. The Service then goes to ready pods on `8080`. The pod IP is not in this output.

Try it yourself. Why does the browser still fail after the YAML is valid, when no controller is running?

:::answer
An Ingress object only stores the rule. A controller turns that rule into proxy config. With no controller pod, ADDRESS stays empty and no request reaches the Service. Check the controller first, then the Service endpoints, then the path.
:::

## Common mistakes

- Applying an Ingress with no controller. The object shows up, ADDRESS stays empty, and no traffic flows.
- Writing the container port `8080` as the backend port. The Ingress needs the Service `port`, here `80`.
- Setting `pathType: Exact` when `/api/orders` should match too. Exact takes only `/api`. Prefix also takes the longer path.
- Treating the Ingress as a pod selector. Labels live on the Service. The Ingress only stores the Service name.
- Replacing `shop.example.com` with a real host but no DNS. The documentation domain is for learning; a real host also needs a DNS record.
- Assuming one controller's annotation works on another. Annotations belong to each controller; switch controllers and that setting can silently disappear.

## Summary

- **Rule.** Host and path say which HTTP request goes to which Service.
- **pathType.** Prefix takes paths that start with `/api`. Exact takes only that path.
- **Backend.** `service.name` and `port.number` belong to the Service, not to the container port.
- **Controller.** Without a controller the object sits idle. ADDRESS appears when a controller applies the rule.
- **Gateway API.** Ingress is feature-frozen, not deprecated. In a new cluster, the Gateway API is its successor.

The next chapter, ConfigMaps and Secrets, keeps config and tokens outside the image.

## Practice

1. A rule has path `/api` with `pathType: Prefix`. Which of `/api/orders`, `/api`, and `/apiv2` match?

:::answer
`/api` and `/api/orders` match; `/apiv2` does not. Prefix matching works on path segments, not just the starting letters. So `/apiv2` is a different segment and the rule will not catch it. If you need `/apiv2` too, write a separate path rule for it.
:::

2. The Ingress looks right and `ADDRESS` is set, but the browser gets `502`. What do you check first, and why?

:::answer
Check the Service behind it first: empty endpoints or a wrong `targetPort`. A `502` means the request reached the controller but found no ready pod beyond it. Changing the Ingress rule will not fill endpoints. Look at the selector, Ready status, and the container's listen port.
:::

## Interview Q&A

:::qa
What is the difference between an Ingress and a Service?
---
A Service gives pods a stable name and a virtual IP, through a selector. An Ingress sends an outside HTTP host and path to that Service. The Ingress never reads pod labels, so the two run together: Ingress in front, Service behind.
:::

:::qa
Why does an Ingress do nothing without a controller?
---
The YAML is only the desired rule; a controller pod reads the object and builds the real proxy config. With no controller, the object shows up but `ADDRESS` stays empty and no request reaches the Service. When several controllers exist, `ingressClassName` says which one takes the rule.
:::

:::qa
Should the backend port be the Service port or the container port?
---
`port.number` is the Service `port`, here `80`. The container listens on `8080`, and that number is the Service's `targetPort`. Write `8080` in the Ingress and the proxy hits the wrong port, so the request fails.
:::

:::qa
How is the Gateway API different from Ingress?
---
Ingress is feature-frozen: it is not deprecated, but new features no longer land in it. The Gateway API is its successor, splitting the job across `GatewayClass`, `Gateway`, and `HTTPRoute`. Controller-specific Ingress annotations move inside the spec there, so a route is easier to carry to another cluster.
:::

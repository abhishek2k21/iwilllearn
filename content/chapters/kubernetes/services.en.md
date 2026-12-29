---
title: "Services"
slug: services
section: kubernetes
description: "A Service gives pods one stable name and a virtual IP. The selector chooses ready pods by label."
tags: ["kubernetes", "service", "clusterip"]
code: none
template: concept
interview:
  prompt: "Pods keep getting new IPs after every restart, yet other services still reach your app by one name, and sometimes that name resolves but requests hang. Explain in 90 seconds how a Service routes traffic and how you would debug the hang."
  junior: "Service gives a stable IP and load balances between pods. If it is not working, I will check the port number and restart the pods, then it should start working again."
  senior: "A Service is a stable ClusterIP and DNS name; its selector matches pod labels, and only ready pods become endpoints, so clients use the Service port while traffic forwards to targetPort even as pod IPs churn. ClusterIP stays internal, NodePort opens a node port in the 30000 range, and LoadBalancer pays for a cloud load balancer. If the name resolves but hangs, I check endpoints first: an empty list means a selector typo or failing readiness, not a DNS problem."
---

## Why it matters

Because a pod IP changes with every new pod lifecycle, a client cannot rely on that address. A Service provides one stable name and one virtual IP, and it routes traffic to ready pods selected by label. Without a Service, you would have to update client config with every new pod IP. Interviewers commonly ask about `port`, `targetPort`, and `ClusterIP`. Where you'll see this in a real job: you call another app by a short Service name inside the same namespace, and nobody bookmarks a pod IP.

## Definition

Start with an analogy: a shop's phone number stays the same while the staff behind it keep changing, and the call goes only to whoever is on duty. A Service is that number: the name and ClusterIP stay stable while ready pods change behind it.

A Service (the English term is **Service**) is a stable network name and virtual IP placed in front of a set of pods. A selector such as `app: demo-web` matches pods carrying that label, and only ready pods are added to the Service's endpoints. Clients connect to the Service `port`, and traffic is forwarded to the container's `targetPort`—so even as pod IPs churn, the Service name and ClusterIP remain constant.

As a small example, a Service named `demo-web` with `port: 80`, `targetPort: 8080`, and selector `app: demo-web` lets clients call `http://demo-web` instead of putting pod IPs in config.

## How it works

### Port and targetPort

Suppose your app container listens on `8080`, while the Service exposes `80` so clients do not need to know the internal container port. Both numbers can be the same, but keeping them separate lets you change the container port without breaking the client URL. Here, `port` belongs to the Service and `targetPort` belongs to the container (which can be a port number or a named port; this chapter uses a number).

If `targetPort` is wrong, clients still find the Service, but nothing on the pod is listening there and the connection is refused. Check the Service endpoints first, then verify the port the app actually listens on. Remember that `containerPort` on a Pod is still just documentation—the real routing comes from the Service ports, where `kube-proxy` (or its replacement dataplane) installs node rules so the virtual IP reaches ready pod IPs.

### Endpoints and DNS

`kubectl get endpoints demo-web` lists the ready pod IPs and their ports (newer clusters also use `EndpointSlice` for the same list of ready addresses). Whenever a pod becomes `NotReady`, it is removed from the list so traffic stops going to it—in a later chapter, you will see how readiness probes control this list. If only one pod is ready, all traffic goes there; if zero pods are ready, connections fail, because `replicas: 3` does not produce three endpoints until all three pods are ready.

Inside the same namespace, the short name `demo-web` is enough, while the full DNS name is `demo-web.default.svc.cluster.local`. From a different namespace, the short name will not find this Service, so you must use `demo-web.default` or the full name. Keep in mind that cluster DNS only works inside the cluster—your laptop cannot resolve it, and `kubectl port-forward` is a local debug tunnel rather than a production path (covered in the debugging chapter).

Setting `publishNotReadyAddresses: true` keeps `NotReady` pods in the endpoints list, though this chapter omits it because everyday HTTP apps should only receive traffic when ready. If your selector has a typo, the Service object still exists, but its endpoints remain empty because `app: demo-web` must match the Deployment's pod template labels.

### ClusterIP, NodePort, and LoadBalancer

If you omit `type`, Kubernetes defaults to `ClusterIP`, which is a virtual IP reachable only inside the cluster for pod-to-pod communication. This chapter uses `ClusterIP`, and the address in `kubectl get svc` is cluster-assigned, not a public IP.

`NodePort` opens a high port on every node—usually in the `30000`–`32767` range—with a `ClusterIP` still sitting behind it. You can pin a specific port like `nodePort: 30080` or omit it to let the cluster choose one. This is handy in a lab when you want to reach an app via a node IP and port in a browser, but opening an extra port on every node is usually undesirable in production for private services.

`LoadBalancer` requests an external address from a cloud provider, so on a laptop with no cloud controller, `EXTERNAL-IP` stays `Pending`—that is expected rather than an error. A headless Service sets `clusterIP: None` so there is no virtual IP and DNS returns pod IPs directly, which some stateful apps need. `demo-web` uses `ClusterIP` because it needs a single stable address.

### Headless Services and pods with identity

A headless Service sets `clusterIP: None`. No virtual IP is created, and a DNS lookup returns the ready pod IPs directly. This is not for a daily HTTP app, because the client must pick a pod itself. It is for apps where each pod has its own identity. The StatefulSet from the last chapter uses exactly this: its pods get stable names like `db-0` and `db-1`, and the headless Service gives each pod its own DNS name, such as `db-0.db.default.svc.cluster.local`. After a restart the name stays the same, even if the IP changes.

One more setting appears sometimes: `sessionAffinity: ClientIP` sends the same client to the same pod again and again. It helps old session-based apps, but load no longer spreads evenly, so keep the default (no affinity) unless you have a clear reason. To bring an outside name inside the cluster, the `ExternalName` type makes DNS return a CNAME; that is also not the daily case.

### When a Service does not answer

- Endpoints are empty: the selector and pod labels do not match, or no pod is Ready. Check `kubectl get endpoints` and the pod labels first, the port later.
- The name does not resolve: the client is in another namespace and uses the short name. Write the full name, `demo-web.default.svc.cluster.local`.
- Connection refused: the Service was found, but no process listens on `targetPort`. Check the port the app really listens on.
- `EXTERNAL-IP` stays Pending: the type is LoadBalancer and there is no cloud controller. In a lab that is normal, not an app bug.

The endpoint count always equals the ready pod count. With `replicas: 4` and one pod NotReady, endpoints hold 3 addresses and all traffic goes to those 3.

| | ClusterIP | NodePort | LoadBalancer | Headless |
| --- | --- | --- | --- | --- |
| What it is | A virtual IP inside the cluster | A high port on every node, plus a ClusterIP | A cloud external address, plus NodePort and ClusterIP | No virtual IP; DNS returns pod IPs |
| Syntax | Omit `type`, or set `ClusterIP` | `type: NodePort` | `type: LoadBalancer` | `clusterIP: None` |
| When to use | Pod to pod, the daily app | A lab that must open a node port | Taking outside traffic on a cloud | Pods with identity, like a StatefulSet |
| Speed or memory | kube-proxy rules, no extra public IP | A port in `30000`–`32767` on every node | The cost and IP of a cloud load balancer | The client picks the pod itself |
| Common pitfall | Laptop DNS does not know the cluster name | Opening a private app to the outside | Reading Pending in a lab as a bug | Putting it on a daily app |

Choose ClusterIP for daily app-to-app calls, because the name stays stable inside the cluster and you do not open an extra port on every node. Outside traffic comes through Ingress, the next chapter; a LoadBalancer per app is a separate cost.

## Example

This Service sends port `80` to the container port `8080`. The selector is `app: demo-web`, and type is omitted, so the Service is ClusterIP. Both outputs below are a sample, not a live cluster.

```yaml service.yaml
apiVersion: v1
kind: Service
metadata:
  name: demo-web
spec:
  selector:
    app: demo-web
  ports:
    - name: http
      port: 80
      targetPort: 8080
```

Guess why the CLUSTER-IP column is not empty before you read the output.

```output
NAME       TYPE        CLUSTER-IP    EXTERNAL-IP   PORT(S)   AGE
demo-web   ClusterIP   10.96.12.20   <none>        80/TCP    15s
```

Your cluster can assign a different `CLUSTER-IP`. EXTERNAL-IP is `<none>` because the type is ClusterIP, and that address is not public.

Endpoints fill in when ready pods match the label.

```output
NAME       ENDPOINTS
demo-web   10.244.0.8:8080,10.244.0.9:8080
```

Port `8080` is the targetPort, not the Service port `80`. Two addresses mean two ready pods. A third pod that is not ready yet stays off the list.

Try it yourself. The Service shows up in `get`, but endpoints are empty. What do you check first?

:::answer
Compare the selector with the pod labels. `app: demo-web` must be on both, in the same namespace. Then see whether the pods are Ready. A NotReady pod is not on the list. Check `targetPort` only after endpoints exist and the client gets connection refused.
:::

## Common mistakes

- Swapping `port` and `targetPort`. The client uses the Service port. The container listens on `targetPort`.
- A typo in the selector, such as `app: demo` when pods are `app: demo-web`. The Service exists and the endpoints stay empty.
- Giving the client a pod IP. The address changes on the next pod life, and the Service goes unused.
- Setting `type: NodePort` on a private app. A high port opens on every node.
- Expecting laptop DNS to resolve the cluster name, or reading a Pending LoadBalancer as a public IP.
- Putting a headless Service on a daily app. There is no virtual IP there; DNS returns pod IPs directly, which is extra work for a normal client.

## Summary

- **Name.** The Service name and ClusterIP stay. The pod IP can change every life.
- **Selector.** Ready pods with the matching label join endpoints. A wrong label leaves an empty list.
- **Ports.** `port` is the client port. `targetPort` is the container port. They can differ.
- **ClusterIP.** The default type stays inside the cluster. The short DNS name works in the same namespace.
- **Types.** ClusterIP is for inside, NodePort for a lab, LoadBalancer for a cloud, and headless for pods with identity.

The next chapter, Ingress, sends an HTTP host and path to this Service.

## Practice

1. A Service has `port: 443` and `targetPort: 8443`. Of `replicas: 4`, one pod is NotReady. Which port does the client connect to, and how many addresses are in endpoints?

:::answer
The client connects to the Service port `443`, and traffic goes to the container port `8443`. Only ready pods join endpoints, so there are 3 addresses out of 4. When the NotReady pod recovers, the fourth address joins. The client never gets `8443` or a pod IP.
:::

2. Other pods must call one specific StatefulSet pod, `db-1`, not just any pod. Which Service type fits, and why?

:::answer
A headless Service fits, with `clusterIP: None`. No virtual IP is created, so each pod gets its own stable DNS name, such as `db-1.db.default.svc.cluster.local`. A ClusterIP would send traffic to any ready pod, which is wrong here. For a daily stateless app it is the reverse: ClusterIP is the right choice.
:::

## Interview Q&A

:::qa
What is the difference between ClusterIP, NodePort, and LoadBalancer?
---
ClusterIP is a virtual IP inside the cluster only, and it is the daily default. NodePort opens a high port in the `30000`–`32767` range on every node, which suits a lab but exposes a private app. LoadBalancer asks a cloud for an external address, and without a cloud controller `EXTERNAL-IP` stays Pending.
:::

:::qa
Why are `port` and `targetPort` different?
---
`port` is the number the client uses on the Service, and `targetPort` is where the container listens. Keeping them apart lets the container port change without breaking the client URL. A wrong `targetPort` still finds the Service, then returns connection refused.
:::

:::qa
What do you check first when endpoints are empty?
---
First match the selector to the pod labels, in the same namespace. Then check whether the pods are Ready, because a NotReady pod never joins endpoints. Only when both are right do you check `targetPort`; checking the port with empty endpoints is the wrong order.
:::

:::qa
When do you use a headless Service?
---
When each pod has its own identity, like a StatefulSet's `db-0` and `db-1`, a headless Service gives every pod a stable DNS name. It sets `clusterIP: None`, so there is no virtual IP and DNS returns pod IPs directly. For a daily stateless app, keep ClusterIP.
:::

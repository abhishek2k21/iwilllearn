---
title: "ConfigMaps and Secrets"
slug: configmaps-secrets
section: kubernetes
description: "A ConfigMap holds plain config. A Secret holds sensitive bytes. Base64 is encoding, not encryption."
tags: ["kubernetes", "configmap", "secret"]
code: none
template: concept
interview:
  prompt: "You rotated a database token in a Secret and changed LOG_LEVEL in a ConfigMap, but running pods still use the old values. In 90 seconds: why, and how do you protect the token for real?"
  junior: "I will edit the Secret and ConfigMap and Kubernetes will update the pods. The token is safe because Secret data is base64 encoded, so nobody can read it directly."
  senior: "Env vars are frozen at container start, so a ConfigMap or Secret edit never reaches a running process; I roll the Deployment, or mount as a volume file which kubelet syncs within about a minute, avoiding subPath which never updates. Base64 is only encoding, anyone with get on secrets decodes it in one command, so real protection is RBAC denying get/list, etcd encryption at rest, and keeping the plain value out of git. A missing key fails fast with CreateContainerConfigError, so I avoid optional true hiding a blank token."
---

## Why it matters

If you bake log levels and API tokens directly into a container image, every small config change forces you to rebuild and push a new image. A ConfigMap keeps plain configuration outside the image, while a Secret holds sensitive bytes. Missing this split leads to leaving plain-text tokens in git or mistakenly treating base64 as encryption. Interviewers regularly ask about environment variables, volume mounts, and base64 encoding. Where you'll see this in a real job: you replace or roll out pods after changing a ConfigMap because environment variables are frozen when a container starts.

## Definition

Start with an analogy: a ConfigMap is a notice board, where ordinary things like timings can be read by everyone. A Secret is a sealed envelope — but an envelope has no lock, so whoever opens it can read it. Base64 is exactly that: sealed, not hidden.

A **ConfigMap** holds plain configuration keys outside the container image, and a **Secret** holds sensitive bytes such as tokens or passwords. Pods read both as environment variables or as mounted files so you never hardcode values into the image itself. Remember that a Secret stores its `data` in base64—which is encoding, not encryption—so anyone with permission to `get` the Secret can easily decode it.

As a small example, a ConfigMap can hold key `LOG_LEVEL` with value `info`, and a Secret can hold key `TOKEN` with value `demo` (whose base64 representation is `ZGVtbw==`).

## How it works

### How keys reach the pod

The ConfigMap is named `app-config` with plain keys under `data`. A pod using `envFrom` with `configMapRef` turns every key in that ConfigMap into an environment variable, while `valueFrom` with `configMapKeyRef` pulls in a single specific key. The names must match exactly—if a referenced key is missing, the pod fails to start with `CreateContainerConfigError`, and `kubectl describe` reports that the key was not found.

Setting `optional: true` allows the container to start even when the key is missing, which can leave your app running with an empty value and surface as a bug much later. This chapter omits `optional` because required configuration should fail loudly. Secrets follow the exact same pattern using `secretKeyRef`, and a missing `TOKEN` triggers the same `CreateContainerConfigError`.

### Env is frozen, a file can change later

Environment variables are injected once when the container starts, so editing a ConfigMap afterward will not update the running process's environment. The process only sees the new values when a new container starts, which is why config updates usually require a pod restart or a rollout.

When you mount a ConfigMap or Secret as a volume, each key appears as a file inside the pod, and the kubelet updates those files on subsequent syncs. However, your application still has to re-read the file—an app that only reads config at startup still needs a new pod, whereas an app that watches the file can pick up changes live. This chapter uses environment variables to make this startup freeze clear.

### Base64 does not hide the value

In a Secret manifest, you can write plain text like `TOKEN: demo` under `stringData`, and the API server converts it to base64 under `data` when storing it. Running `kubectl get secret app-token -o yaml` hides `stringData` and shows `data.TOKEN: ZGVtbw==`, which is by design—decoding `ZGVtbw==` gives `demo` right back, so never treat base64 as a password.

Encryption at rest in `etcd` is a cluster-level feature that is not enabled everywhere, so never treat a Secret as a locked vault on its own. The real protection is RBAC: users without permission to `get` secrets cannot read the value. While `kubectl describe` hides Secret contents, `get -o yaml` prints them, so never paste that output into logs or chat.

Never commit real `data` or `stringData` values to git; this chapter uses `demo` purely to show the YAML structure, while production secrets belong in a dedicated secret store. When mounting keys as a volume (for example at `/etc/config`), each key becomes a file name—simple keys work well, and hyphenated names that might be rejected as env vars work fine as files. Use volumes for large config files and env vars for small flags, and keep Secret volume file permissions tight rather than relying on the default `0644` mode.

### Three small things that bite in production

First: a volume-mounted file does update, but a single file mounted with `subPath` never updates. The kubelet swaps the whole directory to a new version, and `subPath` sits outside that swap. So mount the config file as a directory, not with `subPath`, if you want live updates.

Second: when the two env paths collide, the value written in `env` wins, not the one from `envFrom`. And editing a ConfigMap does not roll out a Deployment by itself, because the pod template did not change. The usual cure is a checksum annotation on the template: config changes, checksum changes, template changes, and a new rollout starts. You will see this pattern again in the Helm chapter.

Third: `immutable: true` on a ConfigMap or Secret makes it unchangeable; a new version gets a new name. That stops accidental config edits and saves the kubelet from watching it forever. The cost is a new object and a new rollout for every small change.

### What really protects a Secret

Permission protects a Secret, not base64. Anyone with `get` or `list` on secrets in a namespace can read every Secret there, because `list` returns them all at once. So grant that permission only to those who truly need it, and give a pod's ServiceAccount only the access its job needs. That is the least-privilege rule, and the last chapter shows its full shape with Role and ClusterRole. Encryption at rest in etcd is on in some clusters, not all, so never assume it.

### When config never reaches the pod

- `CreateContainerConfigError`: the ConfigMap, Secret, or key name is wrong, or the object lives in another namespace. Read the exact name in the `describe` event.
- The pod is Running but the value is old: env is frozen, or the file is mounted with `subPath`. Roll out new pods.
- The value is empty with no error: `optional: true` is set somewhere. Remove it from required keys so the mistake fails loudly.
- A Secret reached git history: treat it as leaked and rotate the token. Deleting the file does not clean the history.

| | ConfigMap | Secret |
| --- | --- | --- |
| What it is | Plain config keys, outside the image | Sensitive bytes, outside the image |
| Syntax | Plain text under `data` | Plain `stringData`, stored as base64 `data` |
| When to use | Log level, mode, a non-secret URL | A token or a password |
| Speed or memory | Env freezes at start, a file can update later | Same mount, base64 does not save CPU |
| Common pitfall | Expecting env to change in place | Treating base64 as encryption |

Keep plain config in a ConfigMap and a token in a Secret, because base64 does not hide the value and RBAC is what blocks `get`.

## Example

The ConfigMap holds two plain keys and the Secret holds the word `demo` in `stringData`. Never write a real token like this. Both outputs below are a sample, not a live cluster.

```yaml app-config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  LOG_LEVEL: info
  APP_MODE: demo
```

```yaml app-token.yaml
apiVersion: v1
kind: Secret
metadata:
  name: app-token
type: Opaque
stringData:
  TOKEN: demo
```

Now the Deployment that reads both: every ConfigMap key through `envFrom`, one Secret key through `secretKeyRef`, and the same ConfigMap mounted as a volume at `/etc/config`.

```yaml app-deploy.yaml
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
          envFrom:
            - configMapRef:
                name: app-config
          env:
            - name: TOKEN
              valueFrom:
                secretKeyRef:
                  name: app-token
                  key: TOKEN
          volumeMounts:
            - name: config
              mountPath: /etc/config
              readOnly: true
      volumes:
        - name: config
          configMap:
            name: app-config
```

The pod reads these objects as env. Guess that a missing key stops the start before you read the output.

```output
Warning  Failed  CreateContainerConfigError  secret "app-token" not found
```

If the Secret object is missing, the container does not start. A wrong key says the key was not found. `optional: true` hides this warning, so it is not set here.

`get -o yaml` does not show the plain word `demo`.

```output
data:
  TOKEN: ZGVtbw==
```

`ZGVtbw==` is the base64 of the word `demo`. Anyone who can read this YAML can read the token. Do not send it to chat.

Try it yourself. Why does the old pod still show the old `LOG_LEVEL` after you edit the ConfigMap?

:::answer
Env is set when the container starts. A ConfigMap edit does not change the env of the running process. A new pod or a new rollout gives the new env. A volume file can update from the kubelet, but only if the app reads it again. Env is used here, so you need a new pod.
:::

## Common mistakes

- Putting a token in a ConfigMap. A ConfigMap is plain text. A sensitive value belongs in a Secret.
- Treating `ZGVtbw==` as encrypted. It is base64. Anyone who can `get` it can decode it.
- Committing a real token in git under `stringData`. Here the value is only the word `demo`.
- Mounting a volume with `subPath` and expecting updates. The kubelet never updates a `subPath` file; mount the whole directory or start a new pod.
- Expecting env to change without a new pod. The old process keeps the old value.
- Hiding a missing key with `optional: true`. The app starts with an empty value.

## Summary

- **Outside.** Config does not live in the image. A ConfigMap holds plain keys. A Secret holds sensitive bytes.
- **Env.** `envFrom` gives every key. One key comes from `valueFrom`. A missing key stops the start.
- **Freeze.** Env is set at start. After a config change you need a new container.
- **File.** A volume can update later. The app gets the new value only if it reads again.
- **Base64.** Secret storage is encoding, not encryption. RBAC blocks `get`, base64 does not.

The next chapter, Probes, says when a container restarts and when it leaves the Service.

## Practice

1. `LOG_LEVEL` was changed from `info` to `debug`. The pod reads it from env and has been running for 2 hours. Why are logs still at `info`, and what is the fix?

:::answer
Env freezes at container start, so the running process still sees the old value. Editing the ConfigMap is not enough; a new rollout is needed so new containers pick up the new value. If the same config were a volume file and the app re-read it, the new value could arrive without a restart, but never through a `subPath` mount.
:::

2. The Secret's `stringData` held `hello`. `get -o yaml` shows `aGVsbG8=`. Is that safe?

:::answer
No. `aGVsbG8=` is the base64 of the word `hello`, not encryption. Anyone with `get` or `list` permission on secrets in the namespace can decode it and read the real value. The real protection is RBAC: grant the permission only where needed, and never keep a real token in git.
:::

## Interview Q&A

:::qa
What is the difference between a ConfigMap and a Secret?
---
Both hold data outside the image, and a pod reads them as env or as files. A ConfigMap is for plain keys like a log level, and a Secret is for sensitive bytes like a token. Secret `data` is stored as base64, which is not encryption.
:::

:::qa
Why does env not update by itself?
---
The kubelet sets env when the container starts, so a later ConfigMap edit never reaches the running process. A new value needs a new container, from a rollout or a pod replace. A volume file can change on a kubelet sync, but a `subPath` file never updates.
:::

:::qa
Why does base64 not make a Secret safe?
---
Base64 is only encoding so bytes can sit in YAML; decoding brings the real value straight back. Etcd encryption is not on in every cluster. The real block is RBAC: without `get` or `list` on secrets, the value cannot be read at all.
:::

:::qa
Why does a config change not roll out by itself?
---
A Deployment watches its pod template, not the ConfigMap, so a config edit changes no template and starts no rollout. The usual cure is a checksum annotation on the template: config changes, checksum changes, and a new rollout runs. Without it, old pods keep running on the old value.
:::

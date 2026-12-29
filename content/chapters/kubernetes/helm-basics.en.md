---
title: "Helm Basics"
slug: helm-basics
section: kubernetes
description: "A Helm chart is a package of templates and default values. A release is one installed name of that chart."
tags: ["kubernetes", "helm", "values"]
code: none
template: concept
interview:
  prompt: "The same app must run in dev, staging, and prod with different image tags and replica counts. In 90 seconds: how does Helm help, and how do you avoid deploying a broken render?"
  junior: "I will copy the YAML files for each environment and change the values. Helm is like a package installer, so helm install will deploy it and rollback if something goes wrong."
  senior: "One chart holds templates plus default values.yaml; each environment is a separate release with its own values file overriding image tag and replicas, so the template changes once instead of in 3 copies. Before touching the cluster I run helm template and read the rendered YAML, because a bad indent or quoting trap renders fine-looking but wrong manifests. Upgrade uses upgrade --install, and if the new revision fails I helm rollback to the previous revision, noting chart version and appVersion are different numbers."
---

## Why it matters

Copying the same Deployment and Service manifests across three environments forces you to edit image tags and replica counts in every file by hand. Helm keeps your templates in a single chart and fills in environment-specific values automatically. Without understanding this split, it is easy to confuse a release name with a chart version. Interviewers ask about charts, releases, and `helm upgrade`. Where you'll see this in a real job: you run `helm template` locally without touching a cluster first so you can inspect the rendered YAML before applying anything.

## Definition

Start with an analogy: a chart is a blank form with empty fields, values are the details you fill in, and a release is one filled form. Many filled forms can come from one blank form — many releases come from one chart the same way.

**Helm** is a package manager that generates Kubernetes manifests from reusable templates. A **chart** is the bundle of templates and default values, while a **release** is one installed instance of that chart (such as `demo`), allowing multiple releases of the same chart to run with different configurations. Helm does not replace Kubernetes—it simply builds YAML so the cluster can run standard Deployments and Services.

As a small example, running `helm install demo ./demo-web` creates a release named `demo` with `replicaCount: 2` read from its values file.

## How it works

### The parts of a chart

A chart directory contains `Chart.yaml` (storing the chart name and `version`), `values.yaml` (holding default values), and a `templates/` folder containing parameterized Deployment and Service files. Notice that `appVersion` in `Chart.yaml` is only metadata about the application version—Helm will not change the container image from it unless a template explicitly reads it. Because raw templates with `{{ }}` placeholders are not always valid YAML before rendering, this chapter shows `values.yaml` directly so the parser stays happy.

Running `helm template ./demo-web` renders the manifests locally without needing a cluster, outputting plain text where you can verify names, image tags, replica counts, and Service ports—catching indentation errors before you ever touch a cluster. `helm install` creates the release the first time, whereas running `install` a second time with the same release name errors out because that release already exists.

### Release and values

Helm typically includes the release name in generated object names so two installs never overwrite each other. For example, `demo` and `demo-test` can be two separate releases of the same chart running with `replicaCount: 2` and `1` respectively, even in different namespaces (this chapter uses `default`).

Passing `-f values-dev.yaml` overrides the chart's default values—any key present in that file wins, while omitted keys fall back to `values.yaml`. You can also pass `--set image.tag=1.27` on the command line for quick one-off overrides, though keeping changes in `-f` files is better because git tracks the diff. Never commit real secrets in a values file.

### Upgrade, rollback, and public charts

`helm upgrade demo ./demo-web` updates an existing release with new values or template changes, while `helm upgrade --install demo ./demo-web` installs the release if it is missing or upgrades it if it already exists—making it the best daily command so your first and second runs use the exact same workflow. Unlike `helm template`, `upgrade` modifies live objects in the cluster.

If a change breaks, `helm rollback demo 1` reverts the release to revision `1`. Helm maintains its own revision history separate from a Deployment's rollout history, and rolling back reapplies the older rendered YAML—so always inspect the history first to avoid reintroducing an old bug.

Never install a public chart without reviewing its templates, default values, and `helm template` output first, because a chart runs with your cluster permissions and could create unexpected cluster-wide resources. Remember the three layers of values precedence: the chart's `values.yaml` is the base, `-f` overrides it, and `--set` overrides both. Commands like `helm status demo` and `helm list` talk directly to the cluster.

### Common templating traps

The first trap is types. In `--set image.tag=1.27`, Helm can read `1.27` as a number, and a tag like `01.20` loses its leading zero. Always keep a tag a string: `tag: "1.27"` with quotes in the values file, or `--set-string` on the command line. A value with a comma becomes a list under `--set`, so pass such values from a file.

The second trap is a missing key. If a template reads `{{ .Values.ingress.host }}` and values has no `ingress` at all, rendering stops with a `nil pointer` error. There are two cures: give an empty value a fallback with `default`, or fail with a clear message using `required` so the mistake shows at once. Quote string values in templates with `{{ .Values.image.tag | quote }}`, or a value like `on`, `yes`, or a number takes a different meaning in YAML.

The third point is how values merge. Maps from a `-f` file merge deeply: changing `image.tag` keeps the old `image.repository`. But lists are replaced whole: a new list removes the old list instead of joining it. So write the full list when you override one.

Changing config does not restart pods by itself, exactly as in the ConfigMap chapter. The usual cure in a chart is a checksum annotation on the template, so a values change changes the pod template and starts a rollout. And remember: Helm stores release history in the cluster like a Secret, so a token placed in values can be read back with `helm get values`. Putting a token in values is wrong in the first place.

### Before install, and when it fails

- `helm lint ./demo-web` catches common chart mistakes, and `helm template` shows the render. Neither touches the cluster, so run both on every change first.
- `helm upgrade --install demo ./demo-web --atomic --wait` rolls the release back to its old state if the upgrade fails. Without `--atomic`, a half-finished upgrade can stay stuck.
- A release stuck in `pending-upgrade`: the last command stopped in the middle. Read `helm history demo`, then `helm rollback` to a good revision; force-deleting can orphan the objects.
- The render is right but pods run old config: there is no checksum annotation, so the template never changed. Changing values alone is not enough.

| | Chart | Release |
| --- | --- | --- |
| What it is | A package of templates and default values | One installed name of that chart |
| Syntax | `Chart.yaml`, `values.yaml`, `templates/` | `helm install demo ./demo-web` |
| When to use | Repeat one app in many places | Each environment gets its own name |
| Speed or memory | Render is local text | Upgrade changes live objects |
| Common pitfall | A template is not valid YAML before render | A second install of the same release name errors |

Keep one chart and many releases, because you write the template once and values change the count and the tag in each place.

## Example

`Chart.yaml` holds the name and version, and `values.yaml` holds the count, image, and port. Both are plain YAML; a template's `{{ }}` line is text before render, not YAML. Both outputs below are a sample, not a live cluster.

```yaml Chart.yaml
apiVersion: v2
name: demo-web
description: Chart for one web Deployment
type: application
version: 0.1.0
appVersion: "1.27"
```

```yaml values.yaml
replicaCount: 2
image:
  repository: nginx
  tag: "1.27"
service:
  port: 80
```

A template writes the count like this. This fence is not valid YAML until render.

```text
replicas: {{ .Values.replicaCount }}
```

After render, the number comes from values.

```output
replicas: 2
image: nginx:1.27
servicePort: 80
```

`2`, `nginx:1.27`, and `80` come from the values keys. A release list looks like this.

```output
NAME  NAMESPACE  REVISION  STATUS    CHART
demo  default    1         deployed  demo-web-0.1.0
```

`demo` is the release. `demo-web-0.1.0` is the chart name and the chart version. REVISION `1` is the first install.

Try it yourself. Why can `helm install demo` error the second time, while `upgrade --install` does not?

:::answer
Install asks for a new release. If the name `demo` already exists, the command fails. `helm upgrade --install` installs when the release is missing and upgrades when it exists. Keep that as the daily command. Use two release names for two environments, and do not install one name twice.
:::

## Common mistakes

- Passing a `{{ }}` template straight to `kubectl apply`. It is not always valid YAML before render.
- Running `install` a second time with the same release name. That errors. Upgrade uses that same name.
- Treating the chart version and the app image tag as one thing. `version` belongs to the chart. `appVersion` is a note unless a template reads it.
- Committing a real token in `values.yaml`. Here the values hold only the image and the count.
- Writing `--set image.tag=1.27` and turning the tag into a number. `--set` guesses types; use `--set-string` for a tag, or quotes in the values file.
- Installing a public chart without reading `helm template`. The output can contain extra objects.

## Summary

- **Chart.** A package of templates and default values. `Chart.yaml` holds the name and the version.
- **Values.** `values.yaml` and `-f` override defaults. `--set` is a small change.
- **Release.** One installed name, such as `demo`. A second release of the same chart uses another name.
- **Render.** `helm template` shows text with no cluster. Read the output before apply.
- **Upgrade.** `upgrade --install` creates a missing release and updates one that exists. Rollback returns to an older revision.

The next chapter, kubectl Debugging, finds the pod's reason with events, previous logs, port-forward, and RBAC.

## Practice

1. Values hold `image.repository: nginx` and `image.tag: "1.27"`. A `-f` file gives only `image.tag: "1.28"`. What is the repository in the render, and what would change if the override were a list?

:::answer
The repository stays `nginx`, because maps merge deeply: only `tag` changed, and the other keys came from the old values. A list behaves the opposite way: the new list replaces the old one whole instead of joining it. That is why overriding a list means writing the full list.
:::

2. You ran `--set image.tag=01.20` and the pod went into `ImagePullBackOff`. What is the likely cause?

:::answer
`--set` guesses types, so `01.20` became a number and lost its leading zero. The rendered tag was something else, and that image does not exist in the registry. The fix is `--set-string image.tag=01.20`, or `tag: "01.20"` with quotes in the values file. Read the render with `helm template` first, then upgrade.
:::

## Interview Q&A

:::qa
What is the difference between a chart and a release?
---
A chart is the package of templates and default values: `Chart.yaml`, `values.yaml`, and `templates/` are its parts. A release is one installed copy of that chart, such as `demo`, with its own values. Helm does not replace Kubernetes; it generates YAML, and the cluster still runs the Deployment and the Service.
:::

:::qa
What is the difference between `helm template` and `helm upgrade`?
---
`helm template` shows local text and does not touch the cluster, so a bad indent and a bad image are caught there. `helm upgrade` changes the release's live objects. Keep `upgrade --install` as the daily command, but only after reading the render.
:::

:::qa
Why are `version` and `appVersion` not the same?
---
`version` is the chart version, such as `0.1.0`, and `appVersion` is only a note about the app, such as `1.27`. Helm changes the image only when a template reads `appVersion` or the `image.tag` value. Changing `appVersion` alone does not change the container; pin the tag in values.
:::

:::qa
Why keep a Secret out of values?
---
The values file goes into git, and `helm template` shows the value in plain output. On top of that, Helm stores release history in the cluster, so the token can be read back with `helm get values`. Bring a real token from a secret store, never from values.
:::

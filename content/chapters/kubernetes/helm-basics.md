---
title: "Helm Basics"
slug: helm-basics
section: kubernetes
description: "Helm chart templates aur default values ka package hai. Release us chart ka ek installed naam hai."
tags: ["kubernetes", "helm", "values"]
code: none
template: concept
interview:
  prompt: "The same app must run in dev, staging, and prod with different image tags and replica counts. In 90 seconds: how does Helm help, and how do you avoid deploying a broken render?"
  junior: "I will copy the YAML files for each environment and change the values. Helm is like a package installer, so helm install will deploy it and rollback if something goes wrong."
  senior: "One chart holds templates plus default values.yaml; each environment is a separate release with its own values file overriding image tag and replicas, so the template changes once instead of in 3 copies. Before touching the cluster I run helm template and read the rendered YAML, because a bad indent or quoting trap renders fine-looking but wrong manifests. Upgrade uses upgrade --install, and if the new revision fails I helm rollback to the previous revision, noting chart version and appVersion are different numbers."
---

## Why it matters

Agar aap wahi Deployment aur Service teen environments mein copy karoge, to har file mein image tag aur replica count alag se edit karna padega. Helm templates ko ek chart mein rakhta hai aur values file se unhe bhar deta hai. Is farq ko na samajhne par aap release ka naam aur chart ka version aapas mein mix kar doge. Interviewer aksar chart, release, aur `helm upgrade` ke baare mein poochta hai. Asli job mein aap pehle bina cluster ke `helm template` chala kar local text dekhte ho aur rendered YAML padhne ke baad hi apply karte ho.

## Definition

Ek analogy se shuru karte hain: chart ek blank form hai jisme khaali jagahen hain, values woh details hain jo aap bharte ho, aur release ek bhara hua form hai. Ek hi blank form se kai bhare form ban sakte hain — ek hi chart se kai releases bhi aise hi banti hain.

**Helm** ek package manager hai jo reusable templates se Kubernetes manifests generate karta hai. **Chart** un templates aur default values ka bundle hai, jabki **release** us chart ka ek installed instance hai (jaise `demo`), jisse ek hi chart ki do releases alag-alag values ke saath chal sakti hain. Helm Kubernetes ki jagah nahi leta—woh sirf YAML banata hai, aur cluster ab bhi normal Deployment aur Service hi chalata hai.

Ek chhota example dekho: `helm install demo ./demo-web` chalane par `demo` naam ki release banti hai jisme `replicaCount: 2` values file se aata hai.

## How it works

### Chart ke hisse

Ek chart folder mein `Chart.yaml` (jisme chart ka naam aur `version` hota hai), `values.yaml` (default values), aur `templates/` folder (placeholders ke saath Deployment aur Service) hote hain. `Chart.yaml` mein `appVersion` sirf app version ki ek jankari hai—Helm isse container image nahi badalta jab tak koi template ise explicitly na padhe. Render hone se pehle `{{ }}` placeholders wale templates valid YAML nahi hote, isliye yahan seedha `values.yaml` dikhaya gaya hai.

`helm template ./demo-web` bina kisi cluster ke locally YAML render karke text dikhata hai, jahan aap naam, image tag, replica count, aur Service port check karke galat indentation apply se pehle hi pakad sakte ho. `helm install` pehli baar objects banata hai, lekin doosri baar wahi release naam dene par error aata hai kyunki release pehle se maujood hoti hai.

### Release aur values

Helm aksar generated objects ke naam mein release ka naam jod deta hai taaki do installs ek-doosre ko overwrite na karein. Is tarah `demo` aur `demo-test` ek hi chart ki do alag releases ho sakti hain—ek mein `replicaCount: 2` aur doosri mein `1`, aur chaho to alag namespaces mein bhi (yahan `default` hai).

`-f values-dev.yaml` dene par default values override ho jaati hain: jo key is file mein hai woh jeetti hai, aur jo missing hai usme `values.yaml` ka default rehta hai. Chhote badlav ke liye command line pe `--set image.tag=1.27` bhi chal jaata hai, lekin permanent changes `-f` files mein rakho taaki git mein diff dikhe. Values file mein kabhi asli tokens commit mat karo.

### Upgrade, rollback, aur public charts

`helm upgrade demo ./demo-web` maujooda release ko nayi values ya template changes se update karta hai, jabki `helm upgrade --install demo ./demo-web` release na hone par install aur hone par upgrade dono kar deta hai—roz ke kaam mein yahi command sabse sahi hai. `helm template` sirf text dikhata hai, jabki `upgrade` cluster mein live objects badalta hai.

Kuch tootne par `helm rollback demo 1` release ko revision `1` par wapas le jaata hai. Helm ki revision list Deployment ke rollout history se alag hoti hai aur yeh purane rendered YAML ko wapas apply karti hai, isliye rollback se pehle history zaroor padho taaki koi purana bug wapas na aa jaaye.

Kisi bhi public chart ko bina review kiye install mat karo—pehle uske templates, default values, aur `helm template` output padho kyunki chart aapki cluster permissions ke saath cluster-wide objects bhi bana sakta hai. Values mein teen layers hoti hain: sabse neeche chart ki `values.yaml`, uske upar `-f`, aur sabse upar `--set` jeetta hai. `helm status demo` aur `helm list` cluster se baat karte hain.

### Templating ki aam gadbadiyan

Pehli gadbad type ki hai. `--set image.tag=1.27` mein Helm `1.27` ko number samajh sakta hai, aur `01.20` jaisa tag apna pehla zero kho deta hai. Tag hamesha string rakho: values file mein `tag: "1.27"` quotes ke saath, ya command pe `--set-string`. Comma wali value `--set` mein list ban jaati hai, isliye aisi value file se do.

Doosri gadbad missing key ki hai. Template `{{ .Values.ingress.host }}` padhe aur values mein `ingress` hi na ho, to render `nil pointer` error ke saath ruk jaata hai. Ilaaj do hain: `default` se khaali value pe ek default do, ya `required` se saaf message ke saath fail karo taaki galti turant dikhe. String value ko template mein `{{ .Values.image.tag | quote }}` se quote karo, warna `on`, `yes`, ya number jaisi value YAML mein doosra matlab le legi.

Teesri baat values ke milne ki hai. `-f` file ke maps gehre milte hain: `image.tag` badalne se `image.repository` purana hi rehta hai. Lekin lists poori badal jaati hain: nayi list purani list ko hata deti hai, usme judti nahi. Isliye list override karte time poori list likho.

Config badalne par pod apne aap restart nahi hota, bilkul ConfigMap wale chapter ki tarah. Chart mein aam ilaaj template pe checksum annotation hai, taaki values badle to pod template badle aur rollout chale. Aur yaad rakho: Helm release ki history cluster mein Secret ki tarah store hoti hai, isliye values mein dala gaya token `helm get values` se wapas padha ja sakta hai. Token values mein dalna hi galat hai.

### Install se pehle aur fail hone par

- `helm lint ./demo-web` chart ki aam galtiyan pakadta hai, aur `helm template` render dikhata hai. Dono cluster ko nahi chhoote, isliye har badlav pe pehle yahi chalao.
- `helm upgrade --install demo ./demo-web --atomic --wait` fail hone par release ko purani haalat pe wapas le jaata hai. Bina `--atomic` ke aadha upgrade atka reh sakta hai.
- Release `pending-upgrade` mein atki hai: pichhla command beech mein ruka tha. `helm history demo` dekho, phir `helm rollback` se sahi revision pe jao; zabardasti delete karne se objects anath ho sakte hain.
- Render sahi hai lekin pod purani config pe hai: checksum annotation nahi hai, isliye template nahi badla. Values badalna hi kaafi nahi hota.

| | Chart | Release |
| --- | --- | --- |
| Kya hai | Templates aur default values ka package | Us chart ka ek installed naam |
| Syntax | `Chart.yaml`, `values.yaml`, `templates/` | `helm install demo ./demo-web` |
| Kab use karo | Ek app ko kai jagah repeat karna | Har environment ka apna naam |
| Speed ya memory | Render local text hai | Upgrade live objects badalta hai |
| Common pitfall | Template render se pehle valid YAML nahi | Same release naam doosri install pe error |

Ek chart rakho aur kai releases, kyunki template ek baar likhte ho aur values har jagah ka count aur tag badalti hain.

## Example

`Chart.yaml` naam aur version rakhta hai, aur `values.yaml` count, image, aur port rakhta hai. Dono seedhe YAML hain; template ki `{{ }}` line render se pehle text hai, YAML nahi. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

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

Template mein count aise likha hota hai. Yeh fence render se pehle valid YAML nahi hai.

```text
replicas: {{ .Values.replicaCount }}
```

Render ke baad number values se aata hai.

```output
replicas: 2
image: nginx:1.27
servicePort: 80
```

`2`, `nginx:1.27`, aur `80` values ki keys hain. Release list aisi dikhti hai.

```output
NAME  NAMESPACE  REVISION  STATUS    CHART
demo  default    1         deployed  demo-web-0.1.0
```

`demo` release hai. `demo-web-0.1.0` chart naam aur chart version hai. REVISION `1` pehli install hai.

Khud try karo. `helm install demo` doosri baar error kyun de sakta hai, aur `upgrade --install` kyun nahi?

:::answer
Install naya release maangta hai. Naam `demo` pehle se ho to command fail karti hai. `helm upgrade --install` release na ho to install karta hai aur ho to upgrade. Roz yahi command rakho. Do environments ke liye do release naam rakho, ek naam do baar install mat karo.
:::

## Common mistakes

- `{{ }}` template ko seedha `kubectl apply` kar dena. Render se pehle woh hamesha valid YAML nahi hota.
- Same release naam doosri baar `install` karna. Error aata hai. Upgrade usi naam pe hota hai.
- Chart version aur app image tag ko ek samajhna. `version` chart ki hai. `appVersion` note hai, jab tak template use na kare.
- Asli token `values.yaml` mein commit kar dena. Yahan values mein sirf image aur count hain.
- `--set image.tag=1.27` likh kar tag ko number bana dena. `--set` type guess karta hai; tag ke liye `--set-string` ya values file mein quotes use karo.
- Public chart bina `helm template` padhe install karna. Output mein extra objects ho sakte hain.

## Summary

- **Chart.** Templates aur default values ka package hai. `Chart.yaml` naam aur version rakhta hai.
- **Values.** `values.yaml` aur `-f` defaults ko override karte hain. `--set` chhoti change hai.
- **Release.** Ek installed naam hai, jaise `demo`. Same chart ki doosri release alag naam se hoti hai.
- **Render.** `helm template` cluster ke bina text dikhata hai. Apply se pehle output padho.
- **Upgrade.** `upgrade --install` na ho to banata hai, ho to update karta hai. Rollback purani revision pe jaata hai.

Agle chapter mein kubectl Debugging events, previous logs, port-forward, aur RBAC se pod ka reason dhundhega.

## Practice

1. Values mein `image.repository: nginx` aur `image.tag: "1.27"` hai. `-f` file sirf `image.tag: "1.28"` deti hai. Render mein repository kya hoga, aur agar override ek list hoti to kya badalta?

:::answer
Repository `nginx` hi rahega, kyunki maps gehre milte hain: sirf `tag` badla, baaki keys purani values se aayi. List ke saath ulta hai: nayi list purani ko poori hata deti hai, usme judti nahi. Isliye list override karte time poori list likhni padti hai.
:::

2. `--set image.tag=01.20` chalaya aur pod `ImagePullBackOff` mein gaya. Wajah kya ho sakti hai?

:::answer
`--set` type guess karta hai, isliye `01.20` number ban gaya aur pehla zero gayab ho gaya. Render mein tag kuch aur bana, aur woh image registry mein mili nahi. Fix hai `--set-string image.tag=01.20` ya values file mein quotes ke saath `tag: "01.20"`. Render pehle `helm template` se dekho, phir upgrade karo.
:::

## Interview Q&A

:::qa
Chart aur release mein kya farq hai?
---
Chart templates aur default values ka package hai: `Chart.yaml`, `values.yaml`, aur `templates/` uske hisse hain. Release us chart ki ek installed copy hai, jaise `demo`, apni values ke saath. Helm Kubernetes ko nahi badalta; woh YAML banata hai aur cluster wahi Deployment aur Service chalata hai.
:::

:::qa
`helm template` aur `helm upgrade` mein kya farq hai?
---
`helm template` local text dikhata hai aur cluster ko nahi chhoota, isliye galat indent aur galat image wahi pakde jaate hain. `helm upgrade` release ke live objects badalta hai. Roz ka command `upgrade --install` rakho, lekin render padhne ke baad hi.
:::

:::qa
`version` aur `appVersion` ek kyun nahi hain?
---
`version` chart ka version hai, jaise `0.1.0`, aur `appVersion` app ki sirf ek jankari hai, jaise `1.27`. Helm image tabhi badalta hai jab template `appVersion` ya values ka `image.tag` padhe. Sirf `appVersion` badalne se container nahi badalta; tag values mein pin karo.
:::

:::qa
Secret values mein kyun nahi rakhna chahiye?
---
Values file git mein jaati hai aur `helm template` output mein value plain dikhti hai. Upar se Helm release history cluster mein store hoti hai, isliye token `helm get values` se wapas padha ja sakta hai. Asli token secret store se lao, values mein kabhi mat dalo.
:::

---
title: "ConfigMaps and Secrets"
slug: configmaps-secrets
section: kubernetes
description: "ConfigMap plain config hai. Secret sensitive bytes hai. Base64 encryption nahi hai, sirf encoding hai."
tags: ["kubernetes", "configmap", "secret"]
code: none
template: concept
interview:
  prompt: "You rotated a database token in a Secret and changed LOG_LEVEL in a ConfigMap, but running pods still use the old values. In 90 seconds: why, and how do you protect the token for real?"
  junior: "I will edit the Secret and ConfigMap and Kubernetes will update the pods. The token is safe because Secret data is base64 encoded, so nobody can read it directly."
  senior: "Env vars are frozen at container start, so a ConfigMap or Secret edit never reaches a running process; I roll the Deployment, or mount as a volume file which kubelet syncs within about a minute, avoiding subPath which never updates. Base64 is only encoding, anyone with get on secrets decodes it in one command, so real protection is RBAC denying get/list, etcd encryption at rest, and keeping the plain value out of git. A missing key fails fast with CreateContainerConfigError, so I avoid optional true hiding a blank token."
---

## Why it matters

Agar aap log level aur token ko container image ke andar hi bake kar doge, to har chhote change ke liye naya image build karna padega. ConfigMap plain config ko image ke bahar rakhta hai, jabki Secret sensitive bytes ko sambhalta hai. Is farq ko na samajhne par aap token ko git mein plain text chhod doge ya base64 ko chhupa hua password maan loge. Interviewer aksar env, volume mount, aur base64 ke baare mein poochta hai. Asli job mein config badalne ke baad naya pod chahiye hota hai kyunki env start hote waqt hi set ho chuka hota hai.

## Definition

Ek analogy se shuru karte hain: ConfigMap notice board hai, jahan timing jaisi aam baatein sab padh sakte hain. Secret band lifafa hai — lekin lifafe par taala nahi hota, jo khole woh padh lega. Base64 bhi bilkul waisa hi hai: band hai, chhupa nahi.

**ConfigMap** image ke bahar plain configuration keys rakhne ke liye hai, aur **Secret** sensitive bytes (jaise tokens ya passwords) ke liye. Pod inhe env variables ya files ke roop mein padhta hai taaki aapko values image mein na daalni padein. Dhyan rakho ki Secret ka `data` field base64 mein hota hai—jo sirf encoding hai, encryption nahi—isliye jo bhi user Secret ko `get` kar sakta hai, woh use aasani se decode bhi kar sakta hai.

Ek chhota example dekho: ConfigMap mein `LOG_LEVEL` ki value `info` hai, aur Secret mein `TOKEN` ki value `demo` hai (jiska base64 `ZGVtbw==` hota hai).

## How it works

### Keys pod tak kaise jaati hain

ConfigMap ka naam `app-config` hai aur plain keys `data` ke neeche rakhi hain. Pod `envFrom` aur `configMapRef` se saari keys ko env vars bana leta hai, jabki ek akeli key ke liye `valueFrom` aur `configMapKeyRef` use hota hai. Naam bilkul exact hona chahiye—agar koi key missing ho to pod start hi nahi hota aur `CreateContainerConfigError` ke saath `kubectl describe` mein key not found dikhta hai.

`optional: true` lagane par key missing hone par bhi container start ho jaata hai, jisse app ko khaali value mil sakti hai aur bug baad mein pakad mein aata hai. Isliye yahan `optional` nahi rakha hai kyunki zaroori config loudly fail honi chahiye. Secret ke liye bhi `secretKeyRef` ke saath yahi pattern chalta hai, aur `TOKEN` missing hone par wahi `CreateContainerConfigError` aata hai.

### Env freeze, file baad mein badal sakti hai

Env variable container start hote waqt set hota hai, isliye baad mein ConfigMap edit karne par chal rahe process ka env apne aap nahi badalta. Process ko nayi value tabhi milti hai jab naya container start ho, isliye config change ke baad aksar pod restart ya rollout karna padta hai.

Volume mount mein har key ek file ki tarah dikhti hai, aur kubelet baad ke sync mein us file ko update kar sakta hai. Lekin app ko bhi woh file dubara padhni padti hai—jo app sirf start pe file padhti hai use naya pod chahiye, jabki jo app file ko watch karti hai woh bina restart ke nayi value le leti hai. Yahan env use ho raha hai taaki yeh freeze saaf dikhe.

### Base64 value ko chhupata nahi

`stringData` mein aap plain `TOKEN: demo` likhte ho, aur API server use store karte waqt base64 mein badal kar `data` mein rakhta hai. `kubectl get secret app-token -o yaml` chalane par `stringData` nahi dikhta balki `data.TOKEN: ZGVtbw==` dikhta hai—yeh design hai, aur ise decode karne par wapas `demo` mil jaata hai, isliye base64 ko kabhi password mat samjho.

etcd mein encryption at rest ek cluster feature hai jo har cluster pe on nahi hota, isliye Secret ko locked box mat maano. Asli security RBAC se aati hai: jiske paas secrets `get` karne ki permission nahi hai, woh value nahi padh sakta. `kubectl describe` data chhupa deta hai lekin `get -o yaml` sab dikha deta hai, isliye us YAML ko kabhi logs ya chat mein mat daalo.

Asli `data` ya `stringData` values kabhi git mein commit mat karo; yahan `demo` sirf format dikhane ke liye hai, jabki production secrets ek alag secret store se aani chahiye. Volume mount (jaise `/etc/config`) mein har key ek file naam ban jaati hai—hyphen wale naam env mein reject ho sakte hain par file mount mein chal jaate hain. Badi config files volume pe rakho, chhote flags env mein, aur Secret files ka permission mode tight rakho (default `0644` pe mat chhodo).

### Teen chhoti baatein jo production mein kaat-ti hain

Pehli: volume mount ki file update hoti hai, lekin `subPath` se mount ki gayi ek akeli file update nahi hoti. Kubelet poori directory ko naye version se badalta hai, aur `subPath` us badlav se bahar reh jaata hai. Isliye config file ko directory mein mount karo, `subPath` mein nahi, agar live update chahiye.

Doosri: env ke do raaste takrayein to `env` mein likhi value jeet-ti hai, `envFrom` wali nahi. Aur ConfigMap badalne se Deployment apne aap rollout nahi karta, kyunki pod template nahi badla. Aam ilaaj hai template pe ek checksum annotation lagana: config badli, checksum badla, template badla, aur naya rollout shuru. Helm chapter mein yeh pattern phir dikhega.

Teesri: ConfigMap ya Secret pe `immutable: true` lagane se woh badla nahi ja sakta; naya version naye naam se banta hai. Isse galti se config badalna rukta hai aur kubelet ko baar-baar watch bhi nahi karna padta. Keemat yeh hai ki har chhote badlav pe naya object aur naya rollout chahiye.

### Secret ki asal hifazat

Secret ki hifazat base64 nahi, permission hai. Jise namespace mein secrets pe `get` ya `list` mila hai, woh saare Secret padh sakta hai, kyunki `list` ek saath sab de deta hai. Isliye yeh permission sirf unhi ko do jinhe sach mein chahiye, aur pod ke ServiceAccount ko bhi utna hi access do jitna kaam hai. Yeh least privilege ka usool hai, aur aakhri chapter mein Role aur ClusterRole ke saath iska poora roop aayega. Etcd mein encryption at rest kuch clusters pe on hota hai, sab pe nahi, isliye use maan kar mat chalo.

### Jab config pod tak nahi pahunchti

- `CreateContainerConfigError`: ConfigMap, Secret, ya key ka naam galat hai, ya object doosre namespace mein hai. `describe` event mein exact naam padho.
- Pod Running hai lekin purani value hai: env freeze ho chuka hai, ya file `subPath` se mount hai. Naya rollout karo.
- Value khaali hai aur koi error nahi: kahin `optional: true` laga hai. Zaroori key pe optional hatao taaki galti loudly dikhe.
- Secret git history mein chala gaya: use leaked maano aur token rotate karo. Sirf file delete karne se history saaf nahi hoti.

| | ConfigMap | Secret |
| --- | --- | --- |
| Kya hai | Plain config keys, image ke bahar | Sensitive bytes, image ke bahar |
| Syntax | `data` mein plain text | `stringData` plain, store `data` base64 |
| Kab use karo | Log level, mode, non-secret URL | Token ya password |
| Speed ya memory | Env start pe freeze, file baad mein update ho sakti hai | Wahi mount, base64 extra CPU nahi bachata |
| Common pitfall | Env badlega, yeh expect karna | Base64 ko encryption samajhna |

Plain config ConfigMap mein rakho aur token Secret mein, kyunki base64 value chhupata nahi aur RBAC hi `get` rokta hai.

## Example

ConfigMap mein do plain keys hain aur Secret ke `stringData` mein shabd `demo` hai. Asli token kabhi aise mat likhna. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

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

Ab woh Deployment jo dono ko padhta hai: `envFrom` se ConfigMap ki saari keys, `secretKeyRef` se ek Secret key, aur wahi ConfigMap ek volume ki tarah `/etc/config` pe bhi mount hai.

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

Pod in objects ko env se padhta hai. Missing key pe start rukega, yeh pehle guess karo.

```output
Warning  Failed  CreateContainerConfigError  secret "app-token" not found
```

Secret object hi na ho to container start nahi hota. Key galat ho to message key not found hota hai. `optional: true` yeh warning chhupa deta hai, isliye yahan woh nahi hai.

`get -o yaml` plain `demo` nahi dikhata.

```output
data:
  TOKEN: ZGVtbw==
```

`ZGVtbw==` shabd `demo` ka base64 hai. Jo yeh yaml padh sake, woh token padh sakta hai. Ise chat mein mat bhejna.

Khud try karo. ConfigMap edit ke baad purana pod purana `LOG_LEVEL` kyun dikhata hai?

:::answer
Env container start pe set hota hai. ConfigMap badalne se chal rahe process ka env nahi badalta. Naya pod ya naya rollout naya env deta hai. Volume file kubelet se update ho sakti hai, lekin app use dubara padhe tabhi. Yahan env hai, isliye naya pod chahiye.
:::

## Common mistakes

- Token ConfigMap mein daal dena. ConfigMap plain text hai. Sensitive value Secret mein honi chahiye.
- `ZGVtbw==` ko encrypted samajhna. Yeh base64 hai. `get` karne wala decode kar leta hai.
- Asli token git ki `stringData` mein commit kar dena. Yahan sirf shabd `demo` hai.
- Volume ko `subPath` se mount karke update ki ummeed rakhna. `subPath` wali file kubelet update nahi karta; poori directory mount karo ya naya pod banao.
- Env badalne ki ummeed rakhna bina naye pod ke. Purana process purani value pe rehta hai.
- `optional: true` se missing key chhupa dena. App khali value ke saath start ho jaati hai.

## Summary

- **Bahar.** Config image mein nahi hoti. ConfigMap plain keys hain. Secret sensitive bytes hain.
- **Env.** `envFrom` saari keys deta hai. Ek key `valueFrom` se aati hai. Missing key start rok deti hai.
- **Freeze.** Env start pe set hota hai. Config badlo to naya container chahiye.
- **File.** Volume baad mein update ho sakta hai. App dubara padhe tabhi nayi value milti hai.
- **Base64.** Secret store encoding hai, encryption nahi. RBAC `get` rokta hai, base64 nahi.

Agle chapter mein Probes batayenge kab container restart hoga aur kab Service se hatega.

## Practice

1. `LOG_LEVEL` ko `info` se `debug` kiya gaya. Pod env se padhta hai aur 2 ghante se chal raha hai. Log abhi bhi `info` pe kyun hain, aur fix kya hai?

:::answer
Env container start pe freeze ho jaata hai, isliye chal raha process purani value hi dekhta hai. ConfigMap badalna kaafi nahi hai; naya rollout chahiye taaki naye containers nayi value lein. Agar wahi config volume file mein hoti aur app file dobara padhti, to bina restart ke bhi nayi value mil sakti thi, lekin `subPath` mount pe woh bhi nahi hota.
:::

2. Secret ke `stringData` mein `hello` likha tha. `get -o yaml` mein `aGVsbG8=` dikha. Kya yeh surakshit hai?

:::answer
Nahi. `aGVsbG8=` shabd `hello` ka base64 hai, encryption nahi. Jise bhi namespace mein secrets pe `get` ya `list` permission hai, woh ise decode karke asli value padh sakta hai. Asli hifazat RBAC hai: permission sirf zaroorat walo ko do, aur asli token git mein kabhi mat rakho.
:::

## Interview Q&A

:::qa
ConfigMap aur Secret mein kya farq hai?
---
Dono image ke bahar data rakhte hain, aur pod unhe env ya file ki tarah padhta hai. ConfigMap plain keys ke liye hai, jaise log level, aur Secret sensitive bytes ke liye, jaise token. Secret ka `data` base64 mein store hota hai, jo encryption nahi hai.
:::

:::qa
Env apne aap update kyun nahi hota?
---
Kubelet env container start pe set karta hai, isliye baad ka ConfigMap badlav chal rahe process ko nahi milta. Nayi value ke liye naya container chahiye, rollout se ya pod replace se. Volume file kubelet sync pe badal sakti hai, lekin `subPath` wali file kabhi update nahi hoti.
:::

:::qa
Base64 Secret ko surakshit kyun nahi banata?
---
Base64 sirf encoding hai taaki bytes YAML mein baith sakein; decode karte hi asli value wapas aa jaati hai. Etcd encryption har cluster pe on nahi hota. Asli rok RBAC hai: secrets pe `get` ya `list` na ho, to value padhi hi nahi ja sakti.
:::

:::qa
Config badalne par rollout apne aap kyun nahi hota?
---
Deployment pod template ko dekhta hai, ConfigMap ko nahi, isliye config badlav se template nahi badalta aur rollout shuru nahi hota. Aam ilaaj template pe checksum annotation hai: config badli to checksum badla aur naya rollout chala. Bina iske purane pods purani value pe chalte rahenge.
:::

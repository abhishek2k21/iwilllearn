---
title: "Deployments"
slug: deployments
section: kubernetes
description: "Deployment ek pod template se fixed count zinda rakhta hai. Ek pod mare to controller naya pod bana deta hai."
tags: ["kubernetes", "deployment", "replica"]
code: none
template: concept
interview:
  prompt: "You deploy a new version of a service running 3 replicas and users see errors for two minutes, then it recovers. Explain in 90 seconds how a Deployment rolls out, self-heals, and how you would prevent that error window."
  junior: "Deployment creates 3 pods and if one dies Kubernetes makes a new one. For update, it replaces pods one by one, so there should be no downtime if replicas are more than one."
  senior: "The Deployment controller drives actual state toward replicas through a ReplicaSet, replacing dead pods to hold the count. A rolling update bounds surge and unavailability, say maxUnavailable 0 with maxSurge 1, so capacity never drops below 3, at the cost of one extra pod during rollout. That only helps if readiness probes gate traffic, because a running but unready pod still takes requests; I also set a progress deadline and keep kubectl rollout undo ready if the new ReplicaSet stalls."
---

## Why it matters

Agar aapko teen pods chahiye hon to teen alag Pod files banana jaldi toot jaata hai, kyunki ek pod delete hote hi count gir jaata hai. Deployment ek template aur ek target number rakhta hai, aur us count ko khud poora rakhta hai. Bina is object ke aap har crash ke baad pods haath se banate rahoge. Interviewer aksar replicas, selector, aur ReplicaSet ke baare mein poochta hai. Asli job mein aap file mein count likhte ho, cluster us count ko zinda rakhta hai, aur generated pod names aap manifest mein kabhi nahi likhte.

## Definition

Ek analogy se shuru karte hain: manager kehta hai ki teen counter hamesha khule rakho, aur ek band ho jaaye to woh khud naya khol deta hai. Deployment wahi manager hai: template counter ka setup hai, aur `replicas: 3` woh teen counter hain jo hamesha khule rehne chahiye.

Deployment (English mein **Deployment**) woh Kubernetes object hai jo ek hi pod template se fixed number of pods zinda rakhta hai. `replicas: 3` likhne ka matlab hai ki ek hi template—same image aur same labels—se teen pods chalenge, teen alag Pod files nahi banani padengi. Agar ek pod mar jaaye to controller turant naya pod bana deta hai; yeh count ka self-heal hai, image ke andar ka bug theek nahi karta.

Ek chhota example dekho: naam `demo-web`, `replicas: 3`, label `app: demo-web`, aur image `nginx:1.27`. Isme pod ka naam cluster khud banata hai, jaise `demo-web-7d9f8b6c4-aaaaa`.

## How it works

### Template aur count

Bare pod ka naam aap khud likhte ho, jabki Deployment apne pods ke naam khud banata hai—aap unhe manifest mein nahi likhte. Template ke labels har replica pe lagte hain, taaki baad mein ek Service (agla chapter) un teeno pods ko ek saath select kar sake. Image ka tag hamesha pin karke rakho, kyunki `latest` kal koi alag digest de sakti hai.

Seekhne ke liye `replicas: 1` kaafi hai; yahan `3` isliye rakha hai taaki ek pod ke marne par bhi do chalte rahein. Controller lagatar desired count aur chal rahe pods ko compare karta hai—kam hon to naya banata hai, zyada hon to extra hata deta hai, bina aapko koi loop likhe.

Pod template ke andar wahi container fields hoti hain jo bare pod mein thin: `name`, `image`, aur `ports`. CPU request scheduler ko batati hai ki pod ko kitni jagah chahiye. Limit woh ceiling hai: CPU limit pe container throttle hota hai, aur memory limit pe OOMKill hota hai, jaisa pichhle chapter mein dekha. Neeche wali file mein har pod `100m` CPU aur `128Mi` memory request karta hai.

### Selector match

`selector.matchLabels` controller ko batata hai ki kaun se pods uske hain, isliye yeh `template.metadata.labels` se bilkul match hona chahiye. Agar dono alag hon to API server object ko reject kar deta hai, taaki galti se kisi doosre app ke pods na gine jayein.

`apps/v1` mein selector immutable hota hai, yani aap baad mein `app: demo-web` ko patch karke `app: other` nahi kar sakte. Naya label lagane ke liye naya Deployment banana padta hai aur purane ko delete karne par beech mein downtime aa sakta hai, isliye pehle din se hi sahi label aur stable naam rakho.

Label hamesha specific rakho: `app: demo-web` sahi hai, jabki sirf `app: web` likhna risky hai agar ek hi namespace mein kai web apps chal rahi hon. Selector ek namespace ke andar kaam karta hai, isliye do alag namespaces bina clash ke same label rakh sakte hain; agar `kubectl get` empty dikhe to context aur namespace dono check karo.

### ReplicaSet aur self-heal

Deployment seedha pods ka malik nahi banta: woh ek ReplicaSet banata hai, aur ReplicaSet pods banata hai. Aap roz ke kaam mein ReplicaSet haath se nahi banate. `kubectl get rs` `DESIRED` aur `CURRENT` count dikhata hai, aur iske naam mein Deployment ke naam ke baad template ka hash juda hota hai. Yeh hash template ka fingerprint hai—template badalne par naya ReplicaSet banta hai aur purana scale down hota hai, jise hum rolling updates chapter mein detail se dekhenge.

`kubectl delete pod demo-web-7d9f8b6c4-aaaaa` chalane par ek replica hat jaata hai aur thodi der mein naya pod naye naam aur naye IP ke saath aa jaata hai, jisse `replicas` `3` hi rehta hai. Yeh self-heal sirf count restore karta hai, bug fix nahi karta—agar pod `CrashLoopBackOff` mein hai to naya pod bhi usi image se crash karega. Baar-baar pod delete karne ke bajay logs padho, image theek karo, aur phir template update karo.

ReplicaSet ko khud delete mat karo, warna Deployment naya bana dega ya pods ka malik toot jayega. Rollback purane ReplicaSet ko wapas scale up karke hota hai (rolling chapter mein). Abhi bas yeh rishta yaad rakho: ek Deployment, ek current ReplicaSet, aur N pods.

### File source of truth

`kubectl scale deployment demo-web --replicas=4` file ko chhue bina cluster mein count badal deta hai. Lekin agar file mein abhi bhi `replicas: 3` likha hai, to agli `kubectl apply` chalate hi count wapas `3` ho jayega. Apni git file ko hi source of truth rakho aur scale karne ke baad file ko bhi update karo, warna git aur cluster alag hone par agli apply aapko surprise kar degi.

`kubectl get deploy` mein `READY` column `3/3` dikhata hai; `2/3` ka matlab hai ki ek pod abhi ready nahi hai, jiska reason (`ImagePullBackOff`, crash, ya node pe jagah ki kami) aap `kubectl describe` events se dekh sakte ho.

### Count ka hisaab aur StatefulSet se farq

Replicas badhane se pehle requests ka hisaab lagao. Har pod `100m` CPU aur `128Mi` memory request karta hai, to `replicas: 3` ka matlab hai kul `300m` CPU aur `384Mi` memory ki booking. Agar cluster ke nodes pe itni jagah nahi hai, to extra pods `Pending` rahenge aur `READY` column `2/3` pe atka rahega, chahe image bilkul sahi ho. Isliye count aur request dono saath socho: count zyada aur request bada, matlab booking badi.

Deployment ke pods ek jaise aur badle ja sakne wale hote hain: naam aur IP badalte rehte hain, aur koi pod khaas nahi hota. Kuch apps ko iske ulta chahiye hota hai, jaise database, jahan har pod ki apni pehchan, apna disk, aur stable DNS naam chahiye, aur pods ek order mein start aur stop hon. Uske liye **StatefulSet** hota hai, jo is course mein alag chapter nahi hai; abhi sirf itna yaad rakho ki stateless app ke liye Deployment aur pehchan wale app ke liye StatefulSet. Galat choice ka nuksan seedha hai: database ko Deployment mein daloge to pod badalte hi uska disk aur naam dono badal jayenge.

### Jab Deployment count poora nahi karta

- `READY 2/3` aur ek pod `Pending`: aksar node pe requests ke liye jagah nahi hai. `describe` mein `insufficient cpu` ya `insufficient memory` padho, phir request kam karo ya capacity badhao.
- `READY 2/3` aur pod `CrashLoopBackOff`: image ya command galat hai. Controller naya pod banata rahega, lekin bug template mein hai, isliye image theek karke template badlo.
- Apply pe selector error: `matchLabels` aur template labels alag hain. Dono jagah ek hi label likho; purana selector badalna ho to naya Deployment banao.
- Count apne aap purana ho jata hai: kisi ne `kubectl scale` kiya tha aur phir purani file apply ho gayi. File ko hi sach rakho, ya count ka malik ek hi rakho.

Ek aur cheez aage kaam aayegi: node band hone ya update ke time kitne pods ek saath ja sakte hain, yeh **PodDisruptionBudget** rokta hai. Uska detail is course se bahar hai, lekin naam interview mein sun sakte ho.

| | Deployment | ReplicaSet |
| --- | --- | --- |
| Kya hai | Template aur desired count ka malik | Ek template hash ke pods ka count |
| Syntax | `kind: Deployment`, `apps/v1` | `kind: ReplicaSet`, `apps/v1` |
| Kab use karo | Roz ki app file | Haath se nahi, Deployment banati hai |
| Speed ya memory | Template badalne pe naya set | Sirf current pods scale |
| Common pitfall | Selector aur template labels alag | RS ko delete kar dena |

Roz Deployment likho, ReplicaSet haath se mat banao, kyunki Deployment count, selector, aur template ek saath rakhta hai.

## Example

Yeh Deployment teen pods maangta hai. Selector aur template label same hain, image pin hai, aur har pod `100m` CPU request karta hai. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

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

READY column teen ke teen kyun dikhegi, yeh pehle guess karo.

```output
NAME       READY   UP-TO-DATE   AVAILABLE   AGE
demo-web   3/3     3            3           20s
```

`3/3` ka matlab teen replicas ready hain. UP-TO-DATE `3` ka matlab teen pods current template pe hain. AVAILABLE `3` ka matlab hai ki teen pods traffic lene ke liye ready hain. Yahan probe nahi hai, isliye start hote hi pod available gin sakta hai.

Pod naam aapne file mein nahi likhe.

```output
NAME                        READY   STATUS    RESTARTS   AGE
demo-web-7d9f8b6c4-aaaaa    1/1     Running   0          18s
demo-web-7d9f8b6c4-bbbbb    1/1     Running   0          18s
demo-web-7d9f8b6c4-ccccc    1/1     Running   0          18s
```

`7d9f8b6c4` template ka hash hai aur aakhri hissa pod ka id hai. In naamon ko bookmark mat banao: delete ke baad naya id aata hai, count `3` rehta hai.

Khud try karo. Selector `app: other` aur template label `app: demo-web` ho to create kyun fail hota hai?

:::answer
Controller ko pata hona chahiye kaun se pods uske hain. Selector aur template labels alag hon to woh doosre app ke pods gin sakta hai, isliye API object reject karti hai. Dono jagah `app: demo-web` rakho. Selector baad mein badalna mushkil hai, kyunki woh immutable hai.
:::

## Common mistakes

- Selector `app: other` aur template `app: demo-web` likh dena. API create reject karti hai, cluster pods start hi nahi karta.
- Baad mein selector badalne ki koshish. apps/v1 mein selector immutable hai. Naya label naya Deployment hai.
- `kubectl scale` ke baad purani file apply kar dena. File ka purana count wapas aa jaata hai.
- ReplicaSet ko haath se delete karna. Deployment uska malik hai. Aap pods ka rishta tod dete ho.
- CrashLoop pe sirf pod delete karte rehna. Naya pod wahi image se crash karta hai. Image theek karo.

- Production mein `replicas: 1` rakhna. Woh ek pod mare to app band, aur update ke time bhi koi doosra pod traffic nahi leta.
## Summary

- **Count.** `replicas` kitne pods chahiye yeh kehta hai. Controller kam ho to banata hai, zyada ho to hatata hai.
- **Template.** Image, labels, aur ports template mein hain. Pod naam cluster banata hai, aap nahi.
- **Selector.** `matchLabels` template labels se match karna chahiye. Selector baad mein immutable rehta hai.
- **ReplicaSet.** Deployment ReplicaSet banati hai, ReplicaSet pods banata hai. RS ko haath se mat hatao.
- **Self-heal.** Ek pod delete hone pe naya pod aata hai. Galat image ka crash is se theek nahi hota.

Agle chapter mein Service inhi labels wale pods ko ek stable naam degi.

## Practice

1. `replicas: 5` hai aur har pod `200m` CPU request karta hai. Kul booking kitni hai? Agar nodes pe sirf `800m` jagah hai, to `READY` kya dikhayega?

:::answer
Kul booking 5 guna 200m, yani `1000m` CPU hai. Nodes pe sirf `800m` jagah hai, isliye 4 pods fit honge aur paanchvaan `Pending` rahega. `READY` column `4/5` dikhayega. Fix ya to request kam karna hai ya node capacity badhana hai; image badalne se jagah nahi banegi.
:::

2. Ek database ko Deployment mein chalaya gaya. Pod restart ke baad data gayab hai aur naam bhi badal gaya. Galti kya hai?

:::answer
Deployment ke pods badle ja sakne wale hote hain: naya pod naya naam, naya IP, aur bina purane disk ke aata hai. Database ko har pod ki pehchan, apna disk, aur stable DNS naam chahiye. Uske liye StatefulSet hota hai. Stateless API ke liye Deployment sahi hai, pehchan wale app ke liye nahi.
:::

## Interview Q&A

:::qa
Deployment aur bare Pod mein kya farq hai?
---
Bare Pod ka naam aap dete ho aur delete ke baad woh wapas nahi aata. Deployment ek template aur `replicas` count rakhta hai, aur controller count kam hone par naya pod bana deta hai. Isliye roz ka app Deployment se chalta hai, nange Pod se nahi.
:::

:::qa
Selector ko template labels se match kyun hona chahiye?
---
Selector batata hai ki kaun se pods is Deployment ke hain, aur template labels naye pods pe lagte hain. Dono alag hon to controller galat pods gin sakta hai, isliye API object ko reject kar deti hai. Selector baad mein badla bhi nahi ja sakta; naya label matlab naya Deployment.
:::

:::qa
ReplicaSet haath se kyun nahi banate?
---
Deployment ReplicaSet banata hai aur ReplicaSet pods banata hai, isliye aap sirf Deployment apply karte ho. Template badalne par naya ReplicaSet banta hai, aur yahi rolling update ki neev hai. ReplicaSet ko haath se delete karne se pods ka malik toot sakta hai.
:::

:::qa
Self-heal kharab image ko kyun theek nahi karta?
---
Self-heal sirf count wapas lata hai, code nahi badalta. Naya pod usi template se banta hai, isliye kharab image phir CrashLoop mein jayegi. Sahi fix hai logs padhna, image theek karna, aur template update karna.
:::

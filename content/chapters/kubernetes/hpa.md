---
title: "Horizontal Pod Autoscaler"
slug: hpa
section: kubernetes
description: "HPA replica count metric se badalta hai. CPU percent request ke against hota hai, limit ke against nahi."
tags: ["kubernetes", "hpa", "autoscaling"]
code: none
template: concept
interview:
  prompt: "Traffic spikes 5x at lunch and your pods saturate, then the replica count keeps flapping up and down. In 90 seconds: how do you configure the HPA and stop the flapping?"
  junior: "I will set HPA target CPU to 70 percent of the limit and min 1 max 10. Kubernetes will add pods when CPU is high and remove them when traffic falls."
  senior: "The percent is of the CPU request, not the limit: request 100m at target 70 means scaling around 70m average use, and with no request set the HPA cannot compute at all and shows unknown. I set requests from measured use, max replicas from node capacity and cost, and rely on the 300 second scale-down stabilization window, which takes the highest recommendation of the last 5 minutes, while scale-up has window 0 so it reacts fast. If TARGETS shows unknown, I check metrics-server first, not the app."
---

## Why it matters

Fixed `replicas` shaam ke traffic peak pe kam pad sakta hai aur raat ko pods khaali chhod sakta hai. Horizontal Pod Autoscaler kisi metric ke hisaab se replica count khud badalta hai. Bina CPU request ke CPU percent ka base hi nahi banta, isliye HPA use compute nahi kar paata. Interviewer aksar request aur limit ka farq poochta hai. Asli job mein `metrics-server` na hone par `TARGETS` `<unknown>` dikhta hai, aur `minReplicas` aur `maxReplicas` file ke guardrails hain.

## Definition

Ek analogy se shuru karte hain: dukaan par bheed badhe to manager extra counter khol deta hai, bheed kam ho to band kar deta hai, lekin counter ek had se zyada kabhi nahi khulte. HPA wahi manager hai, aur `minReplicas` aur `maxReplicas` woh had hain.

**Horizontal Pod Autoscaler** (**HPA**) Deployment ke replica count ko kisi metric ke hisaab se upar ya neeche karta hai. CPU utilization ka matlab hai ki pod apni CPU **request** ka kitna percent use kar raha hai—limit is percent ka base nahi hoti, aur agar request missing ho to percent calculate nahi hota. `minReplicas` aur `maxReplicas` neeche aur upar ki limits set karte hain.

Ek chhota example dekho: `100m` (`0.1` CPU) ki request aur `averageUtilization: 70` ka matlab hai lagbhag `70m` target per pod, jisme `minReplicas: 2` aur `maxReplicas: 6` bounds hain.

## How it works

### Percent request se banta hai

Pod template mein `resources.requests.cpu: 100m` likho taaki HPA average CPU usage ko usse compare kar sake. Jab average usage `70m` ke aas-paas hota hai to replica count steady rehta hai, aur jab usage `140m` tak jaata hai to HPA replicas badhata hai taaki average wapas target ke paas aa sake. Bhale hi aapne `limits.cpu: 500m` rakha ho, percent hamesha request se hi nikalta hai—interview mein yeh baat saaf bolo ki CPU percent request ka hota hai, limit ka nahi.

Bina CPU request ke HPA CPU metric ko skip kar deta hai, bhale hi aapka Deployment pehle bina request ke chal raha ho. Request realistic rakho: bahut badi request chhote nodes pe pods ko `Pending` chhod sakti hai, jabki bahut chhoti request thode se usage ko bhi `100` percent ke paas dikha deti hai.

### min, max, aur metrics-server

`minReplicas: 2` aur `maxReplicas: 6` aise bounds hain jinke bahar HPA nahi jaata. `minReplicas: 0` sirf tab rakhte hain jab koi aisa metric ho jo zero pods pe bhi signal de sake, kyunki CPU measure karne ke liye kam se kam ek pod chalna zaroori hai. Yahan min `2` rakha hai taaki ek pod marne par doosra available rahe.

Metrics dene ke liye cluster mein `metrics-server` (ya koi metrics source) hona zaroori hai. Bina uske status mein `failed to get cpu utilization` aata hai aur `kubectl get hpa` mein `TARGETS` `<unknown>` dikhta hai—iska matlab hai metric nahi mila, yeh nahi ki pods bilkul theek hain. Pehle `metrics-server` check karo, phir pod ki CPU request.

`scaleTargetRef` batata hai ki kaun sa Deployment scale hoga (`apiVersion: apps/v1`, `kind: Deployment`, `name: demo-web`). Naam galat hone par HPA object dhundh nahi paata aur count nahi badalta. Yaad rakho ki HPA khud pods nahi banata—woh sirf Deployment ka `replicas` field badalta hai, aur Deployment controller pods banata ya hatata hai.

### Upar jaldi, neeche dheere

Default roop se HPA scale up jaldi karta hai taaki load badhne par naye pods turant jud jayein, aur scale down dheere karta hai taaki count baar-baar upar-neeche flap na kare. Aap `behavior` block se yeh delays badal sakte ho, par yahan cluster defaults chhode gaye hain. Interview ke liye itna yaad rakho: up fast, down slow, taaki flapping na ho.

Agar aapki YAML file mein `replicas: 2` likha hai aur HPA ne use `4` kar diya hai, to agli baar `kubectl apply` chalane par file wapas `2` set kar sakti hai. Isliye autoscale on hone par ownership saaf rakho taaki aapki file HPA se na lade.

HPA ek second ke spike ke bajay thodi der ke window mein sabhi pods ka average leta hai. Agar ek pod `100` percent pe ho aur doosra `40` pe, to average `70` ke aas-paas rehta hai—isliye ek akela noisy pod tab tak poora Deployment double nahi karta jab tak overall average target se upar na rahe. (Nayi image rollout karna agle chapter mein aayega; yahan hum sirf count scale kar rahe hain.)

### Formula aur stabilization

HPA ka hisaab ek line ka hai: desired replicas barabar hai current replicas guna current metric, baanta target metric, aur phir upar ki taraf round (ceil). Maan lo 4 pods chal rahe hain, average CPU target ke muqable 140 percent hai, aur target 70 percent hai. Hisaab hai 4 guna 140 baanta 70, yani 8 pods. Lekin `maxReplicas: 6` deewar hai, isliye count 6 pe rukega aur CPU phir bhi target se upar rahega. Isi liye max soch kar rakho: max kam rakha to peak pe bhi madad nahi milegi.

Ulta hisaab bhi dekho: 6 pods pe average 35 percent hai, target 70 hai, to desired hai 6 guna 35 baanta 70, yani 3 pods. Lekin HPA turant 3 pe nahi jata. Default **stabilization window** scale down ke liye 300 second hai: pichhle 5 minute ki sabse badi recommendation li jaati hai, taaki count baar-baar upar-neeche na ho. Scale up ke liye default window 0 hai, isliye badhna turant hota hai. Ek chhoti chhoot aur hai: metric target ke 10 percent ke andar ho to HPA kuch nahi karta, jise tolerance kehte hain. Yeh teeno cheezein `behavior` block se badli ja sakti hain.

Memory pe HPA lagana CPU jaisa seedha nahi hai. Memory aksar wapas nahi girti, kyunki app cache pakad kar baithti hai, isliye memory metric pe scale down kam hota hai. Aur ek rishtedaar bhi hai: **Vertical Pod Autoscaler** (VPA) pod ki request badalta hai, count nahi. Dono ko ek hi metric pe saath mat chalao, warna woh ek doosre se ladenge.

### Jab HPA kaam nahi karta

- `TARGETS` mein `<unknown>` hai: metrics-server nahi hai, ya pod pe CPU request nahi hai. Pehle metrics source, phir request check karo.
- Count max pe atka hai aur CPU phir bhi zyada hai: `maxReplicas` deewar ban gaya hai, ya nodes pe naye pods ke liye jagah nahi hai aur woh `Pending` hain. Dono alag ilaaj maangte hain.
- Count baar-baar upar-neeche hota hai: stabilization window chhota hai ya target bahut kas ke rakha hai. Scale down ko dheere rakho.
- HPA hai lekin count kabhi badhta nahi: `scaleTargetRef` ka naam galat hai, ya request itna bada hai ki asal use hamesha target se neeche dikhta hai.

| | CPU request | CPU limit |
| --- | --- | --- |
| Kya hai | Percent ka base, scheduler ki booking | Container ki ceiling |
| Syntax | `resources.requests.cpu` | `resources.limits.cpu` |
| Kab use karo | HPA CPU use kare to hamesha | Noisy pod ko cap karna ho |
| Speed ya memory | `100m` ka `70%` lagbhag `70m` | Limit ke paas throttle, percent is se nahi |
| Common pitfall | Request na ho to HPA compute nahi karta | `70%` ko limit ka hissa samajhna |

CPU autoscale pe request set karo aur `averageUtilization` usi request pe rakho, kyunki limit sirf ceiling hai aur percent us se nahi banta.

## Example

Deployment har pod pe `100m` CPU request aur `500m` limit rakhta hai. HPA ka target `70` percent hai, min `2` aur max `6` ke saath. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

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

Metrics na hon to TARGETS kya dikhayega, yeh pehle guess karo.

```output
NAME       REFERENCE             TARGETS         MINPODS   MAXPODS   REPLICAS
demo-web   Deployment/demo-web   <unknown>/70%   2         6         2
```

`<unknown>` ka matlab CPU number nahi mila. `70%` target file ka hai. REPLICAS `2` min pe pada hai.

Jab metric mile aur use request ke barabar ho, line aisi dikhti hai.

```output
NAME       REFERENCE             TARGETS   MINPODS   MAXPODS   REPLICAS
demo-web   Deployment/demo-web   70%/70%   2         6         2
```

`70%/70%` ka matlab current average target ke barabar hai. Count badhega jab current percent target se upar rahe, max `6` tak. Limit `500m` is column ko nahi badalti.

Khud try karo. Request `100m` na ho to `70` percent ka matlab kyun toot jaata hai?

:::answer
Percent ka base request hai. `100m` ka `70` percent lagbhag `70m` hai. Request missing ho to base nahi banta aur HPA CPU metric compute nahi karta. Limit `500m` base nahi hai. Pehle request likho, phir target.
:::

## Common mistakes

- CPU percent ko limit se nikalna. `500m` ki `70` percent galat base hai. Base request hai.
- Request likhe bina HPA laga dena. TARGETS unknown rehte hain, ya CPU metric skip ho jaata hai.
- metrics-server ke bina unknown ko app ki galti samajhna. Metric source pehle check karo.
- min `0` sirf CPU pe rakh dena. Measure karne ke liye kam se kam ek pod chahiye.
- File ka `replicas` HPA ke number ko agli apply pe mita dena. Dono ko ek count ka malik mat banao.

- Memory metric pe CPU jaisa scale down expect karna. Memory aksar wapas nahi girti, isliye count neeche kam hi aata hai.
## Summary

- **HPA.** Yeh Deployment ka replica count metric se badalta hai. Pods Deployment banata hai, HPA nahi.
- **Request.** CPU percent request ka hissa hai. `100m` ka `70` percent lagbhag `70m` hai.
- **Limit.** Limit ceiling hai. Percent is se calculate nahi hota. Throttle alag baat hai.
- **Bounds.** min aur max deewar hain. HPA unke bahar count nahi le jaata, chahe metric kuch bhi kahe.
- **Metrics.** Bina metrics-server ke TARGETS `<unknown>` rehte hain. Pehle source, phir request.

Agle chapter mein Rolling Updates naye pods tab laayega jab woh Ready hon.

## Practice

1. Request `250m` hai, limit `1000m` hai, aur pod asal mein `200m` CPU use kar raha hai. HPA kitna percent dekhega?

:::answer
Percent request se banta hai: 200 baanta 250, yani 80 percent. Limit `1000m` is hisaab mein nahi aati; usse baantne par 20 percent aayega, jo galat base hai. Target 70 percent ho to HPA count badhane ki sochega, kyunki 80 target se upar hai.
:::

2. `3` pods chal rahe hain, average CPU `105` percent hai, target `70` percent hai, aur max `10` hai. Desired count kitna hoga?

:::answer
Formula hai current guna current metric baanta target, upar round karke. 3 guna 105 baanta 70 barabar 4.5, aur ceil karne par 5 pods. Max `10` hai, isliye deewar nahi lagegi. Naye pods Ready hone tak purane 3 hi traffic lenge, isliye scale up turant rahat nahi deta.
:::

## Interview Q&A

:::qa
HPA CPU percent kis number se banata hai?
---
Percent CPU request ka hissa hai, limit ka nahi. Request `100m` aur target `70` ka matlab hai lagbhag `70m` average use. Limit `500m` sirf ceiling hai jahan throttling hoti hai, aur request hi na ho to HPA CPU metric compute nahi kar sakta.
:::

:::qa
Stabilization window kya karta hai?
---
Scale down ke liye default window 300 second hai: HPA pichhle 5 minute ki sabse badi recommendation leta hai, taaki count baar-baar upar-neeche na ho. Scale up ka default window 0 hai, isliye badhna turant hota hai. Isi liye kehte hain: up fast, down slow.
:::

:::qa
`TARGETS` mein `<unknown>` kyun dikhta hai?
---
HPA ko CPU number hi nahi mila. Metrics-server na ho to status mein `failed to get cpu utilization` aata hai aur `TARGETS` `<unknown>` rehta hai. Unknown ka matlab zero traffic nahi hai; pehle metrics source, phir pod ki CPU request check karo.
:::

:::qa
HPA aur file ka `replicas` kyun ladte hain?
---
HPA Deployment ke replica field ko likhta hai. File mein `replicas: 2` ho aur HPA ne count `4` kar diya ho, to agli `apply` file ko sach maan kar count wapas `2` kar sakti hai. Autoscale on ho to count ka malik sirf HPA rakho, jo khud pods nahi banata; Deployment controller banata hai.
:::

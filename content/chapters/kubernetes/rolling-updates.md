---
title: "Rolling Updates"
slug: rolling-updates
section: kubernetes
description: "Rolling update naye pods Ready hone ke baad purane hataata hai. Readiness fail ho to rollout atak jaata hai."
tags: ["kubernetes", "rollout", "readiness"]
code: none
template: concept
interview:
  prompt: "You ship a bad image to a 4-replica service and must guarantee capacity never drops during the rollout. In 90 seconds: which settings, and what saves you when readiness fails?"
  junior: "Rolling update replaces pods one by one, so users see no downtime. If the new version is bad, I will deploy the old image again quickly."
  senior: "I set maxUnavailable 0 and maxSurge 1, so a new pod must be Ready before an old one leaves and capacity stays at 4, at the cost of 1 extra pod during rollout; as percents surge rounds up and unavailable rounds down, and both at 0 freezes the rollout. If readiness fails, the controller stops advancing and old pods keep serving, so a bad image cannot take the app down. Recovery is rollout undo, which is itself a bounded rollout back to the previous ReplicaSet, not an instant paste of old pods."
---

## Why it matters

Agar aap image tag badalte hi saare purane pods ek saath band kar doge, to beech mein aapke paas zero pods bachenge. Rolling update naye pods dheere-dheere laata hai aur purane pods tabhi hatata hai jab naye pods `Ready` ho jayein. Bina in bounds ke aap ya to downtime jhelte ho, ya itne extra pods bana dete ho ki nodes pe jagah kam pad jaaye aur pods `Pending` reh jayein. Interviewer aksar `maxSurge`, `maxUnavailable`, aur `rollout undo` ke baare mein poochta hai. Asli job mein aap dekhoge ki readiness fail hone par rollout safely ruk jaata hai aur purane pods traffic sambhalte rehte hain.

## Definition

Ek analogy se shuru karte hain: pul (bridge) ke hisse ek-ek karke badle jaate hain taaki traffic chalta rahe — naya hissa ready ho tabhi purana hat-ta hai. Rolling update bhi aisa hi hai: naya pod `Ready` ho tabhi purana pod jaata hai.

**Rolling update** (strategy `RollingUpdate`) purane template ke pods ko dheere-dheere naye template ke pods se replace karta hai. `maxSurge` batata hai ki desired `replicas` count se upar kitne extra pods ban sakte hain, jabki `maxUnavailable` batata hai ki ek saath kitne pods unavailable reh sakte hain. Controller tabhi aage badhta hai jab naya pod `Ready` ho jaaye—agar readiness fail ho to rollout ruk jaata hai aur purane pods traffic chalate rehte hain.

Ek chhota example dekho: `replicas: 3`, `maxUnavailable: 1`, aur `maxSurge: 1` hone par update ke dauran total pods `4` tak ja sakte hain, aur available pods `2` tak gir sakte hain.

## How it works

### Surge aur unavailable

`replicas: 3` ke saath `maxSurge: 1` ek extra naya pod start karne deta hai (jisse total `4` ho jaata hai), aur jaise hi woh pod `Ready` hota hai, ek purana pod hata diya jaata hai aur total wapas `3` ho jaata hai. Isi tarah `maxUnavailable: 1` pehle ek purane pod ko jaane deta hai (total `2`) aur phir naya pod aata hai. Dono ko ek saath `0` kabhi mat rakho, warna na naya pod ban payega na purana hat payega, aur rollout wahin atak jayega.

Aap numbers ki jagah percentage (jaise `25%`) bhi likh sakte ho, lekin yahan hisaab seedha rakhne ke liye integers use kiye hain. Dhyan rakho ki chhote cluster mein agar node pe jagah na ho, to surge pod `Pending` reh jaata hai aur `kubectl describe` CPU ya memory kam hone ka event dikhata hai, jisse rollout ruk jaata hai.

### Readiness gate

Controller tabhi aage badhta hai jab naya pod `Ready` report kare. Agar readiness probe baar-baar fail hoti rahe, to rollout ruk jaata hai aur purane pods Service endpoints mein rehkar traffic lete rehte hain—yahi safety net galat image ko poori app down karne se bachata hai. `kubectl rollout status deployment demo-web` tab tak wait karta hai jab tak saare replicas update aur available na ho jayein.

`progressDeadlineSeconds` ek time limit hai jiske andar progress na hone par Deployment ko failed mark kar diya jaata hai (yahan yeh cluster default par chhoda gaya hai). `READY 2/3` dekh kar yeh mat maano ki release poori ho gayi; `kubectl get rs` aapko do ReplicaSets dikhayega—purana aur naya (alag template hash ke saath).

### History aur undo

`kubectl rollout history deployment demo-web` revision numbers dikhata hai, jahan har pod template change ek naya revision banata hai. Agar koi dikkat aaye, to `kubectl rollout undo deployment demo-web` pichhle revision par wapas le jaata hai. Yaad rakho ki `undo` khud bhi ek naya rolling update hai: yeh purane pods ko jaadu se wapas nahi laata, balki purane ReplicaSet ko scale up aur naye ko scale down karta hai, wahi `maxSurge` aur `maxUnavailable` bounds ke andar.

`undo` chalane se pehle hamesha history check karo, kyunki galat revision par wapas jaane se koi purana bug bhi wapas aa sakta hai.

### Recreate

`strategy.type: Recreate` pehle saare purane pods ko hata deta hai aur uske baad naye pods start karta hai, jisse beech mein zero pods rehne par downtime aata hai. `Recreate` sirf tab chuno jab aapki app ke do versions bilkul ek saath nahi chal sakte; rozmarra ke stateless APIs ke liye hamesha `RollingUpdate` hi rakho.

Agar naya pod `Pending` mein atka hai, to woh surge slot pakad kar rakhta hai jabki purane `Ready` pods tab tak chalte rehte hain jab tak `maxUnavailable` ek ko jaane na de. Rollout ke beech mein haath se pods delete mat karo, warna available count bound se neeche gir sakta hai—`rollout status` ko poora hone do ya `undo` chalao.


### Percent ka rounding: surge upar, unavailable neeche

Dono bounds percent mein bhi likhe ja sakte hain, aur default dono `25%` hain. Rounding ka niyam yaad rakho: `maxSurge` ka percent upar round hota hai (ceil), aur `maxUnavailable` ka percent neeche round hota hai (floor). `replicas: 10` pe `25%` ka matlab hai surge 3 (2.5 ka ceil) aur unavailable 2 (2.5 ka floor), yani total pods 13 tak ja sakte hain aur available 8 se neeche nahi girenge. `replicas: 3` pe default `25%` se surge 1 banta hai lekin unavailable 0, isliye pehle naya pod aayega, purana baad mein jayega, aur available kabhi 3 se neeche nahi hoga. Yahi wajah hai ki chhote count pe percent soch kar rakho: `replicas: 2` pe `maxUnavailable: 50%` matlab ek pod ja sakta hai, yani aadhi capacity gayab.

Do setting aur kaam ki hain. `minReadySeconds` kehta hai ki naya pod Ready hone ke baad utne second stable rahe tabhi available gina jaye; isse woh pod jo Ready hote hi gir jaata hai, rollout ko aage nahi badhata. `revisionHistoryLimit` batata hai ki kitne purane ReplicaSet rakhe jayein; default 10 hai, aur bahut kam rakha to purane revision pe undo ka raasta band ho sakta hai.

Canary aur blue-green deployment Kubernetes ke andar bane-banaaye nahi hain. Rolling update saare pods ko ek hi raftaar se badalta hai; pehle 5 percent traffic naye version ko dena ho to do Deployment aur traffic baantne wala tool chahiye. Interview mein yeh farq saaf bolo: rolling update Deployment ki strategy hai, canary ek alag release tareeka hai.

### Jab rollout atak jaaye

- Naya pod `Pending` hai: surge ke liye node pe jagah nahi hai. Request kam karo, capacity badhao, ya `maxUnavailable` ko jagah do taaki purana pod pehle jaye.
- Naya pod Running hai lekin Ready nahi: readiness fail ho raha hai, rollout ruka hai, purane pods traffic le rahe hain. Yeh suraksha hai, bug nahi; image ya probe theek karo, ya `undo` karo.
- `progressDeadlineSeconds` ke baad Deployment failed mark hai: rollout ne time pe progress nahi kiya. Events mein wajah padho; sirf deadline badhane se kharab image theek nahi hogi.
- Undo ke baad bhi dikkat hai: galat revision pe wapas gaye ho. `rollout history` mein revision aur uska change padh kar sahi number chuno, jaise `kubectl rollout undo deployment demo-web --to-revision=2`.

| | RollingUpdate | Recreate |
| --- | --- | --- |
| Kya hai | Bounds mein pods replace | Pehle saare purane, phir naye |
| Syntax | `type: RollingUpdate` | `type: Recreate` |
| Kab use karo | Stateless API, default | Do versions saath nahi chal sakte |
| Speed ya memory | Extra pods `maxSurge` tak | Beech mein zero pods |
| Common pitfall | Readiness fail, rollout atka | Har release pe downtime |

Roz RollingUpdate choose karo, kyunki naye pods Ready hone tak purane traffic lete rehte hain aur Recreate beech mein gap chhodta hai.

## Example

Yeh Deployment `maxUnavailable: 1` aur `maxSurge: 1` rakhta hai. Readiness `/ready` hai, port `8080` par, aur image woh app hai jo yeh path khud deti hai. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

```yaml rollout.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: demo-web
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 1
      maxSurge: 1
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
```

Naya pod Ready na ho to status line kya kahegi, yeh pehle guess karo.

```output
Waiting for deployment "demo-web" rollout to finish: 1 out of 3 new replicas have been updated...
```

Ek naya replica update hua, teen nahi. Rollout finished nahi likha. Purane pods ab bhi hain. Readiness pass hone pe agli line success ho sakti hai.

Undo pichhli revision maangta hai.

```output
deployment.apps/demo-web rolled back
```

Yeh message rollback shuru hone ka hai. Naya rollout phir `rollout status` se dekho.

Khud try karo. `maxSurge: 0` aur `maxUnavailable: 0` progress kyun rokte hain?

:::answer
Surge `0` extra pod nahi banne deta. Unavailable `0` purana pod nahi hatne deta. Dono ek saath hon to controller na naya la sakta hai na purana hata sakta hai. Kam se kam ek bound `1` ya koi percent hona chahiye. Yahan dono `1` hain.
:::

## Common mistakes

- Dono bounds `0` kar dena. Rollout aage nahi badhta, kyunki na surge hai na unavailable.
- Readiness fail ko success samajhna. Status waiting rehta hai aur purane pods traffic lete rehte hain.
- `rollout undo` ko turant purani pods ka wapas chipakna samajhna. Undo khud ek rollout hai.
- Chhote node pe `maxSurge` itna rakhna ki naye pods Pending reh jayein. Jagah na ho to progress rukti hai.
- Stateless API pe Recreate laga dena. Beech mein zero pods aur downtime hota hai.

- Chhote count pe bada percent rakhna. `replicas: 2` pe `maxUnavailable: 50%` matlab aadhi capacity ek saath gayab.
## Summary

- **Bounds.** `maxSurge` extra pods ki chadar hai. `maxUnavailable` ek saath gayab pods ki chadar hai. Dono `0` progress rokte hain.
- **Ready.** Naya pod Ready ho tabhi aage badho. Readiness fail pe purane pods traffic rakhte hain.
- **Status.** `rollout status` tab tak wait karta hai jab tak update poora na ho. `2/3` khatam nahi hai.
- **Undo.** History revision dikhati hai. Undo purana template wapas rollout karta hai.
- **Recreate.** Saare purane pehle hatte hain. Downtime hota hai. Do versions saath na chal sakein tab use karo.

Agle chapter mein Helm Basics chart, release, aur values se yahi objects repeat karega.

## Practice

1. `replicas: 10` hai aur dono bounds default `25%` hain. Update ke dauran total pods zyada se zyada kitne honge, aur available kam se kam kitne rahenge?

:::answer
Surge ka percent upar round hota hai: 10 ka 25 percent hai 2.5, ceil karke 3, isliye total pods 13 tak ja sakte hain. Unavailable ka percent neeche round hota hai: 2.5 ka floor 2 hai, isliye available pods 8 se neeche nahi girenge. Dono bounds ek saath kaam karte hain, isliye hisaab dono taraf lagana padta hai.
:::

2. `replicas: 3` pe default strategy hai. Kya update ke dauran available pods 2 ho sakte hain? Kyun?

:::answer
Nahi. Default `maxUnavailable: 25%` hai, aur 3 ka 25 percent hai 0.75, jiska floor 0 hai. Isliye koi purana pod tab tak nahi jayega jab tak naya Ready na ho jaye, aur available 3 hi rahega. Surge 1 hai, kyunki 0.75 ka ceil 1 hota hai, isliye total pods kuch der 4 dikhenge.
:::

## Interview Q&A

:::qa
`maxSurge` aur `maxUnavailable` kya batate hain?
---
`maxSurge` batata hai ki desired count se kitne extra pods ban sakte hain, aur `maxUnavailable` batata hai ki kitne pods ek saath unavailable ho sakte hain. Percent mein surge upar round hota hai aur unavailable neeche. Dono `0` rakhne se rollout aage hi nahi badhta.
:::

:::qa
Readiness fail hone par rollout surakshit kyun rehta hai?
---
Controller tabhi aage badhta hai jab naya pod Ready ho. Readiness fail ho to rollout ruk jaata hai aur purane pods endpoints mein rehkar traffic lete rehte hain. Isliye kharab image poori app ko nahi gira sakti; `rollout status` waiting dikhata hai, success nahi.
:::

:::qa
`rollout undo` kya karta hai?
---
Undo pichhle revision ka template wapas lata hai, lekin purane pods ko ek pal mein chipka nahi deta. Yeh khud ek naya rollout hai: purana ReplicaSet upar, naya neeche, wahi surge aur unavailable bounds ke andar. Galat revision chunne se purana bug bhi wapas aa sakta hai, isliye pehle history padho.
:::

:::qa
RollingUpdate aur Recreate mein se kab kya chuno?
---
RollingUpdate default hai: naye pods Ready hone tak purane traffic lete rehte hain, isliye downtime nahi hota. Recreate pehle saare purane pods hatata hai, phir naye start karta hai, isliye beech mein zero pods rehte hain. Recreate sirf tab lo jab do versions ek saath chal hi nahi sakte.
:::

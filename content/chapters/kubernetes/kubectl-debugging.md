---
title: "kubectl Debugging"
slug: kubectl-debugging
section: kubernetes
description: "Pehle context aur status, phir events, logs, previous logs, aur Forbidden pe can-i. Secret ki value mat chapo."
tags: ["kubernetes", "kubectl", "debug"]
code: none
template: concept
interview:
  prompt: "A pod is in CrashLoopBackOff in prod and a teammate suggests deleting it and checking logs after. In 90 seconds: what is your debug order, and why does that suggestion lose evidence?"
  junior: "I will run kubectl logs on the pod, and if it shows nothing, delete the pod so a fresh one starts. Mostly restart fixes CrashLoop problems."
  senior: "First confirm current-context and namespace, because debugging the wrong cluster wastes the incident, then read the status word from get pods and the first Warning event in describe. In CrashLoop, plain logs is the new container and often empty; logs --previous holds the dead instance where the crash line lives, and deleting the pod destroys that. I use exec only on a Running container, port-forward to test the app directly, and auth can-i when Forbidden appears, never printing a Secret value into the terminal or ticket."
---

## Why it matters

Agar pod `Pending` mein ho aur aap seedha `kubectl exec` chala do, to command fail ho jaati hai kyunki container abhi bana hi nahi hota. Debugging ka ek chhota aur fixed order hota hai: context, `get`, `describe`, `logs`, aur phir `logs --previous`. Is order ko chhodne par aap khaali current log padhte rehte ho aur pichhle crash ki asli line miss kar dete ho. Interviewer aksar events, `--previous`, aur RBAC ke baare mein poochta hai. Asli job mein `Forbidden` ka matlab aksar missing permission hota hai (sirf galat cluster nahi), aur Secret ka YAML kabhi chat mein nahi bheja jaata.

## Definition

Ek analogy se shuru karte hain: bijli jaaye to mistri pehle meter, phir fuse box, phir wire check karta hai — seedha appliance kholna uska pehla step nahi hota. `kubectl` debugging bhi aisi hi hai: pehle context aur status, phir events aur logs, `exec` sabse baad mein.

**`kubectl` debugging** ek step-by-step tareeka hai jisse pata chalta hai ki pod traffic serve kyun nahi kar raha. Sabse pehle `current-context` aur namespace check karo, phir `get pods` ka status dekho, phir `describe` ke events padho, aur phir `logs` (ya CrashLoop hone par `logs --previous`) dekho. `exec` sirf tab chalao jab pod `Running` ho, `port-forward` ko ek local tunnel ki tarah use karo, aur API `Forbidden` bole to `auth can-i` chalao.

Ek chhota example dekho: `kubectl describe pod demo-web` ke events mein pehli warning aksar asli wajah hoti hai.

## How it works

### Context, phir status word

`kubectl config current-context` ek line mein aapka active cluster dikhata hai—galat cluster par hone par aapko lag sakta hai ki pod delete ho gaya hai, jabki woh kahin aur chal raha hota hai. `kubectl config set-context --current --namespace=default` chalane se default namespace set ho jaata hai taaki har command mein `-n` na likhna pade (`get ns` se namespaces ki list dikhti hai, aur yahan `default` use kiya hai).

`kubectl get pods` jo status word dikhata hai, usse agla command decide hota hai: `Pending` ka matlab hai scheduling ya resource ki kami, `ContainerCreating` ka matlab image pull ya start chal raha hai, `ImagePullBackOff` ka matlab image nahi mili, aur `CrashLoopBackOff` ka matlab process start hoke baar-baar mar raha hai. Agar `Running` ke saath `READY 0/1` dikhe to readiness probe fail ho rahi hai, aur `1/1` ke baad bhi client fail ho to Service ya Ingress check karo—har case mein `exec` mat chalao.

### Events, logs, aur previous

`kubectl describe` neeche time ke order mein events dikhata hai (`FailedScheduling`, `Failed`, `Pulled`, `Started`), aur aksar aakhri line ke bajay pehli warning hi asli wajah hoti hai. Jaise `insufficient cpu` ka matlab hai ki pod ki request kisi node pe fit nahi hui, aur `ImagePullBackOff` ke neeche registry ya tag ki asli galti dikhti hai jo `get pods` mein nahi aati.

`kubectl logs deploy/demo-web` chal rahe container ka stdout dikhata hai (Deployment naam dene se uska ek pod select ho jaata hai). CrashLoop mein current log aksar khaali ya chhota hota hai kyunki naya container abhi start hua hai jabki purana mar chuka hai—aisi haalat mein `kubectl logs POD --previous` pichhle mare hue container ka stdout aur crash line dikhata hai. Pehle `RESTARTS` column zaroor dekho, kyunki restarts `0` hone par `--previous` fail hota hai.

`kubectl exec -it POD -- sh` tabhi chalta hai jab container `Running` ho, aur CrashLoop mein fail ho jaata hai. Agar image mein `sh` na ho to seedha ek specific command chalao—poora shell zaroori nahi hai, aur `exec` se kabhi Secret env vars print mat karo.

### port-forward aur RBAC

`kubectl port-forward svc/demo-web 8080:80` aapke laptop ke port `8080` ko Service ke port `80` se jodta hai. Yeh Ingress nahi balki ek temporary local tunnel hai—band karte hi yeh local URL kaam karna band kar deta hai, aur production traffic is raste se nahi aata. Yeh tab kaam aata hai jab cluster DNS laptop par na ho aur aap `/ready` test karna chaaho.

Jab API `Forbidden` kahe, to sabse pehle `kubectl auth can-i get pods` chala kar `yes` ya `no` dekho (`no` ka matlab hai ki aapke role mein woh permission nahi hai, halanki pehle `current-context` bhi verify kar lena chahiye). Yahan `pod-reader` Role sirf `pods` aur `pods/log` par `get` aur `list` allow karta hai, `delete` nahi.

Debugging ke dauran kabhi `kubectl get secret -o yaml` mat chalao, kyunki `describe` jahan data chhupa deta hai wahin `get -o yaml` base64 value dikha deta hai—na to logs mein token dhundho aur na hi use chat mein bhejo.

### RBAC: Role, ClusterRole, aur ServiceAccount

Permission teen hisson mein banti hai. **Role** ek namespace ke andar verbs deta hai, jaise `pods` pe `get` aur `list`. **ClusterRole** poore cluster mein kaam karta hai, aur nodes jaise cluster-level cheezon ke liye wahi chahiye. **RoleBinding** kisi user, group, ya ServiceAccount ko woh Role deta hai; bina binding ke Role akela kuch nahi karta. Pod apni pehchan ke liye **ServiceAccount** use karta hai, isliye pod ko API call karni ho to use utna hi access do jitna kaam hai. Yahi least privilege hai: roz ke kaam ke liye `cluster-admin` mat do, kyunki woh har namespace mein sab kuch kar sakta hai, Secret padhna bhi.

Kisi aur ki permission check karni ho to `kubectl auth can-i get pods --as=system:serviceaccount:default:demo-web` chalao. Yeh bina us pehchan se login kiye jawab deta hai. Aur yaad rakho: secrets pe `list` milna matlab saare Secret padh sakna, isliye woh verb sabse soch kar do.

### Status dekh kar pehla command

- `Pending`: `describe` ke events. `insufficient cpu` matlab request fit nahi hui; `FailedScheduling` ke saath taint ka naam bhi aa sakta hai.
- `ImagePullBackOff`: `describe` ke events mein registry ka error. Tag, naam, ya image pull secret check karo.
- `CrashLoopBackOff`: `logs --previous`, aur `describe` mein `Last State` dekho. Wahan `OOMKilled` aur exit code `137` mile to memory limit ki dikkat hai, app ke code ki nahi.
- `Running` lekin `READY 0/1`: readiness probe fail ho raha hai. Events mein probe ka message padho.
- `Running 1/1` lekin client fail: Service endpoints, selector, aur Ingress backend dekho. Pod ke logs yahan jawab nahi denge.

Do command aur kaam ke hain. `kubectl top pods` asal CPU aur memory use dikhata hai, jab metrics-server ho; request se zyada use dikhe to HPA aur limit dono sochne padte hain. `kubectl get events --sort-by=.lastTimestamp` namespace ke events time ke order mein deta hai, jo kai pods ek saath girne par kaam aata hai. Image mein shell hi na ho to `kubectl debug` ek ephemeral debug container jod sakta hai, bina pod ko restart kiye; yeh aakhri raasta hai, pehla nahi.

| | logs | logs --previous |
| --- | --- | --- |
| Kya hai | Chal rahe container ka stdout | Pichhli mri hui instance ka stdout |
| Syntax | `kubectl logs POD` | `kubectl logs POD --previous` |
| Kab use karo | Pod up hai, aaj ki lines chahiye | CrashLoop, current log khali hai |
| Speed ya memory | Jo process ne likha, utna | Wahi, purani instance se |
| Common pitfall | Khali current log ko poori kahani samajhna | `--previous` jab RESTARTS `0` ho |

CrashLoop pe pehle `--previous` padho, kyunki current container ki line crash se pehle ki wajah chhupa deti hai aur purani instance woh reason rakhti hai.

## Example

Order context se shuru hota hai, phir status, phir events. Neeche ka Role sirf pods padhne deta hai, namespace `default` mein. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

```yaml pod-reader.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: default
rules:
  - apiGroups:
      - ""
    resources:
      - pods
      - pods/log
    verbs:
      - get
      - list
```

Role akela kuch nahi karta; yeh RoleBinding use `demo-web` ServiceAccount ko deti hai. Ab woh pehchan pods padh sakti hai, delete nahi kar sakti.

```yaml pod-reader-binding.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: pod-reader-binding
  namespace: default
subjects:
  - kind: ServiceAccount
    name: demo-web
    namespace: default
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io
```

Pending pod ka pehla event kya kahega, yeh pehle guess karo.

```output
Events:
  Warning  FailedScheduling  0/1 nodes are available: insufficient cpu
```

`insufficient cpu` ka matlab hai ki request kisi node pe fit nahi hui. Image pull is event mein hai hi nahi, kyunki schedule hi nahi hua.

Crash ke baad previous log alag hota hai.

```output
current: 
previous: process exited on startup
```

`current` khaali hai aur `previous` wajah dikhata hai. Is Role ke saath `auth can-i get pods` ka jawab `yes` hoga aur `delete` ka `no`, kyunki woh verb list mein nahi hai.

Khud try karo. Running `1/1` aur client fail ho to logs se pehle kya dekho ge?

:::answer
Pod Ready hai to process jawab de raha hai. Aage Service endpoints, selector, aur Ingress backend dekho. `port-forward svc/demo-web 8080:80` local tunnel hai, production path nahi. Logs tab padho jab process crash kar raha ho ya error line chahiye. Ready pod pe seedha sirf logs se Service ka bug nahi milta.
:::

## Common mistakes

- Galat context ya namespace pe `get` karke sochna pod delete ho gaya. Pehle `current-context` dekho.
- CrashLoop pe sirf current logs padhna. `--previous` purani instance ka crash dikhata hai.
- Pending pod pe `exec` chalana. Container abhi hai hi nahi. Pehle events padho.
- `port-forward` ko Ingress samajhna. Tunnel band hote hi URL mar jaata hai.
- `get secret -o yaml` debug ke dauran chap dena. Base64 value mil jaati hai. Use chat mein mat daalo.

- Roz ke kaam ke liye `cluster-admin` le lena. Woh har namespace mein Secret bhi padh sakta hai; utna hi access rakho jitna kaam hai.
## Summary

- **Order.** Context aur namespace pehle. Phir `get` ka status word. Phir `describe` ke events.
- **Events.** Pehli warning aksar reason hoti hai. `get` sirf Pending kehta hai, event cpu ya image kehta hai.
- **Logs.** Current stdout aaj ki line hai. `--previous` pichhli dead instance hai. RESTARTS `0` pe previous nahi milta.
- **Tunnel.** `port-forward` laptop ko Service se jodta hai. Yeh production path nahi hai.
- **RBAC.** Forbidden pe `auth can-i` chalao. Role ek namespace mein, ClusterRole poore cluster mein kaam karta hai. Secret YAML mat chhaapo.

Agle course CI/CD mein pipeline yahi kubectl checks release pe chalati hai.

## Practice

1. Pod `CrashLoopBackOff` mein hai, `RESTARTS` 6 hai, aur current logs khaali hain. `describe` ke `Last State` mein `OOMKilled` aur exit code `137` hai. Wajah kya hai, aur pehla fix kya hoga?

:::answer
Yeh memory limit ki dikkat hai: process ne limit cross ki, kernel ne use maar diya, aur exit code `137` aaya. Current logs khaali hain kyunki naya container abhi start hua hai; purani wajah `logs --previous` mein milegi. Fix se pehle asal memory use naapo: leak hai to woh theek karo, warna memory request aur limit dono badhao.
:::

2. Ek pod ko sirf apne namespace ke pods padhne hain. Role lagega ya ClusterRole, aur saath mein kya chahiye?

:::answer
Role lagega, kyunki kaam ek namespace ke andar hai. Saath mein RoleBinding chahiye jo woh Role pod ke ServiceAccount ko de; bina binding ke Role akela kuch nahi karta. ClusterRole poore cluster mein access deta hai, jo yahan zaroorat se zyada hai. Yahi least privilege hai.
:::

## Interview Q&A

:::qa
Debug ka order kya hai?
---
Pehle `current-context` aur namespace, phir `get pods` ka status word, phir `describe` ke events mein pehli warning. Uske baad `logs`, aur CrashLoop pe `logs --previous`. `exec` sirf Running container pe chalao, aur `Forbidden` pe `auth can-i` dekho.
:::

:::qa
`logs` aur `logs --previous` mein kya farq hai?
---
`logs` chal rahe container ka stdout hai. CrashLoop mein woh khaali ya chhota hota hai kyunki naya container abhi aaya hai, jabki `--previous` pichhle mare hue instance ka stdout hai, jahan crash ki line hoti hai. `RESTARTS` 0 ho to previous hota hi nahi.
:::

:::qa
Role aur ClusterRole mein kya farq hai?
---
Role ek namespace ke andar verbs deta hai, aur ClusterRole poore cluster mein kaam karta hai. Dono ko kisi user ya ServiceAccount se jodne ke liye binding chahiye. Roz ke kaam mein sabse chhota access do; `cluster-admin` har namespace mein Secret bhi padh sakta hai.
:::

:::qa
`Pending` aur `CrashLoopBackOff` ko alag kaise pehchanoge?
---
`Pending` mein pod schedule hi nahi hua, isliye `describe` events mein `insufficient cpu` jaisi wajah milegi aur logs honge hi nahi. `CrashLoopBackOff` mein process start hoke marta hai, isliye wajah `logs --previous` aur `Last State` mein milegi. Status word hi batata hai ki pehla command kaun sa ho.
:::

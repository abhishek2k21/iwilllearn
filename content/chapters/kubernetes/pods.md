---
title: "Pods"
slug: pods
section: kubernetes
description: "Pod sabse chhoti unit hai jo Kubernetes chalata hai. Node woh machine hai jispe scheduler pod rakhta hai."
tags: ["kubernetes", "pod", "node"]
code: none
template: concept
interview:
  prompt: "Your Spring Boot pod keeps getting OOMKilled (Exit 137) and restarted during rolling deploys. In 90 seconds: how do you configure memory limits, JVM flags, and probes?"
  junior: "We increase the Kubernetes memory limit and add a liveness probe on /actuator/health so Kubernetes restarts unhealthy pods."
  senior: "Set memory requests == limits (e.g., 512Mi) with -XX:MaxRAMPercentage=75.0 so the JVM respects cgroup limits and leaves ~25% for metaspace/threads/off-heap. Separate /actuator/health/liveness from /readiness (with initialDelaySeconds/startupProbe for slow Spring boot) so a DB blip marks the pod unready instead of triggering a CrashLoopBackOff."
---

## Why it matters

Pod ke bina aap Kubernetes cluster pe apni app process start nahi kar sakte. Node woh machine hai jo pods chalati hai, aur pod woh unit hai jise scheduler us machine pe rakhta hai. Agar aap is farq ko samjhe bina node pe SSH karke seedha container chala doge, to agle restart pe Kubernetes use wapas nahi layega. Interviewer aksar shared IP, labels, aur `kubectl apply` ke baare mein poochta hai. Asli job mein aap ek chhota manifest dete ho, scheduler khud node chunta hai, aur aap pod ka IP kabhi client config mein nahi likhte.

## Definition

Ek analogy se shuru karte hain: thali ek hoti hai, usmein rakhi katoriyan ek saath serve hoti hain aur ek hi table par jaati hain. Pod wahi thali hai: containers katoriyan hain, woh ek hi IP share karte hain, aur scheduler poori thali uthakar node par rakhta hai.

Pod (English mein **Pod**) sabse chhoti unit hai jo Kubernetes chalata hai. Ek pod ke andar ek ya zyada containers hote hain jo ek hi network namespace share karte hain—yani unka ek hi IP hota hai—aur woh same storage volumes bhi share kar sakte hain. Pod Docker container ka doosra naam nahi hai: container andar chalne wala process hai, jabki pod uske upar schedule hone wali unit hai. Aksar ek pod mein ek hi container hota hai, lekin Kubernetes boundary pod ko hi maanta hai.

Ek chhota example dekho: `kind: Pod`, naam `demo-web`, aur `image: nginx:1.27`. Isme `containerPort: 80` sirf ek jankari hai, yeh khud se traffic publish nahi karta.

## How it works

### Ek IP aur shared ports

Ek hi pod ke andar do containers `localhost` pe baat kar sakte hain kyunki unka network namespace ek hota hai, jabki alag Docker containers mein `localhost` doosre container tak nahi jaata. Kyunki port table bhi ek hi hai, isliye do processes same port pe bind nahi ho sakte—YAML bilkul valid hogi, phir bhi start pe container crash ho jayega. Doosra container tabhi add karo jab use sach mein same IP aur same files chahiye hon; rozmarra ke apps mein ek pod mein ek hi container rakho.

Pod ephemeral hota hai: jab woh marta hai to naya pod naya IP leta hai, aur node reboot ke baad pod kisi doosri machine pe bhi ja sakta hai. Aapki desired state file (manifest) wahi rehti hai, actual state cluster mein hoti hai, aur `kubectl apply` dono ko milata hai. Agar aap pod IP ko client config mein hardcode karoge, to agle crash pe client toot jayega. Clients ko ek stable naam dena Service ka kaam hai jo aap aage ke chapter mein seekhoge, kyunki IP sirf ek pod ki life tak rehta hai.

### Manifest

`apiVersion` API schema batata hai, aur kyunki Pod core group mein hai, iski value `v1` hoti hai. `kind` yahan `Pod` hai, aur `metadata.name` apne namespace ke andar unique hona chahiye (default namespace ka naam `default` hai). Pod ka naam lowercase DNS subdomain rules follow karta hai, isliye space ya underscore mat lagao—`demo-web` sahi hai, jabki `Demo_Web` reject ho sakta hai.

`spec.containers` ek list hai jisme `name` container ka hota hai, pod ka nahi. Image ka tag hamesha pin karo, jaise `nginx:1.27`; `latest` mat likho kyunki kal registry alag digest de sakti hai. `containerPort` Docker ke `EXPOSE` jaisa sirf ek note hai—yeh koi port nahi kholta aur na hi Service banata hai.

Label (`app: demo-web`) objects ko select aur group karne ke liye hota hai, jabki annotation sirf ek note hai (jaise build ID) jo query mein kaam nahi aata. Naam pod ki pehchan (identity) hai, jabki label ek group ko dikhata hai, aur kai pods pe same label ho sakta hai. `kubectl get pods -l app=demo-web` ek filter hai jisme galat label error nahi balki empty list deta hai. YAML mein indentation do spaces pe rakho aur tab ya anchor mat use karo, kyunki galat indent pe parser ruk jaata hai aur file cluster tak nahi jaati.

### apply, get, aur describe

`kubectl apply -f pod.yaml` aapki desired state cluster ko bhejta hai aur doosri baar chalane par maujood object ko file ke hisaab se update karta hai, jabki `kubectl create` doosri baar mein `AlreadyExists` error de sakta hai. Roz ke kaam mein `apply` use karo,.

`kubectl get pods` mein `READY` aur `STATUS` columns dikhte hain, jahan `1/1` ka matlab hai ki manga gaya ek container ready hai. `Pending` ka matlab hai node abhi assign nahi hua ya image pull chal raha hai, `ImagePullBackOff` ka matlab hai image nahi mili, aur `CrashLoopBackOff` ka matlab hai process start hoke baar-baar mar raha hai. Sirf status word se asli wajah nahi dikhti, isliye `kubectl describe` ke events mein pehla warning padho.

`-o wide` pod ka IP dikhata hai jise sirf debugging ke liye dekho, bookmark mat banao. `-o yaml` poora live object dikhata hai jisme cluster ki bhari hui status fields bhi hoti hain—ise wapas git mein commit mat karo, warna status fields `spec` ke saath agli `apply` mein conflict kar sakti hain. Apni file ko chhoti desired state tak hi rakho.

`kubectl delete -f pod.yaml` pod ko hata deta hai, aur kyunki bare pod ke peeche koi controller nahi hota, woh khud wapas nahi aata. Count ko wapas lana Deployment ka kaam hai jo agle chapter mein aayega. Seekhne ke liye ek akela Pod isliye achha hai kyunki usme extra objects nahi hote.

### Node aur context

`kubectl get nodes` apps nahi balki cluster ki worker machines dikhata hai. `Ready` ka matlab hai ki node naye pods le sakta hai, jabki `NotReady` kubelet ya network mein dikkat batata hai. Roz ke deploy SSH se nahi balki manifest se hote hain.

`spec.nodeName` scheduler ko bypass kar deta hai, isliye jab tak pod ko ek hi machine pe pin karna zaroori na ho, ise mat likho. Aap bas pod maangte ho aur scheduler CPU, memory, taints, aur affinity dekh kar node chunta hai; agar koi node `Ready` na ho to pod `Pending` rehta hai. `kubectl config current-context` se hamesha check karo ki aap kis cluster se baat kar rahe ho, aur experiments company cluster pe nahi balki local cluster ya apne namespace mein karo.

### Requests, limits, aur QoS

Har container pe do number lag sakte hain. `resources.requests` woh hissa hai jo scheduler node pe book karta hai, jaise `cpu: "100m"` (0.1 CPU) aur `memory: "128Mi"`. `resources.limits` woh ceiling hai jiske upar container nahi ja sakta, jaise `cpu: "500m"` aur `memory: "256Mi"`. Scheduler requests jod kar dekhta hai: agar ek node pe 1000m CPU book karne ki jagah hai, to 100m request wale 10 pods wahan fit honge, chahe woh asal mein kam CPU use karein.

CPU aur memory ka limit alag behave karta hai, aur yeh interview ka pakka sawal hai. CPU limit cross karne pe container kill nahi hota; kernel use slow kar deta hai, jise **throttling** kehte hain, aur app dheere jawab deti hai. Memory limit cross karne pe kernel process ko maar deta hai, jise **OOMKill** kehte hain. `kubectl describe` mein reason `OOMKilled` aur exit code `137` dikhta hai (128 + signal 9). Isliye memory limit hamesha soch kar rakho: bahut kam limit matlab baar-baar restart, aur limit hi na ho to ek pod poori node ki memory kha sakta hai.

Inhi numbers se pod ki **QoS class** banti hai. Agar har container ke requests aur limits barabar hain, to class **Guaranteed** hai. Agar kuch request hai lekin limit zyada hai ya nahi hai, to **Burstable** hai. Agar kuch bhi set nahi hai, to **BestEffort** hai. Node pe memory kam padne par kubelet sabse pehle BestEffort pods ko evict karta hai, phir Burstable ko; Guaranteed sabse aakhir mein jaata hai. Roz ke app ke liye request hamesha rakho, memory limit rakho, aur CPU limit tab rakho jab ek pod ko doosron ka hissa khane se rokna ho.

### Jab pod nahi chalta

- `Pending` aur event mein `insufficient cpu` ya `insufficient memory`: requests kisi node pe fit nahi ho rahe. Request kam karo ya node badhao; image badalne se kuch nahi hoga.
- `ImagePullBackOff`: image ka naam, tag, ya private registry ka secret galat hai. `describe` ke event mein registry ka asli error padho.
- `CrashLoopBackOff`: process start hoke mar raha hai. Wajah logs mein hai, jo aap aakhri chapter mein `logs --previous` se padhna seekhoge.
- `OOMKilled` aur exit code `137`: memory limit kam hai ya app mein memory leak hai. Limit badhane se pehle yeh pakka karo ki app sach mein utni memory maangti hai.

Ek pod mein kabhi-kabhi **init container** bhi hota hai, jo main container se pehle chalta hai aur khatm hota hai, jaise config file taiyaar karna. Pod ka `restartPolicy` (default `Always`) batata hai ki container marne par kubelet use dobara start kare ya nahi. Har pod ek **namespace** mein rehta hai, jo naam aur access ki boundary hai; is chapter mein hum `default` namespace use kar rahe hain. Pod kis pehchan se API ko call karta hai, woh ServiceAccount hai, jo aakhri chapter mein aayega.

| | Pod | Node |
| --- | --- | --- |
| Kya hai | Containers ka group, ek IP, schedule ki unit | Worker machine jo pods chalati hai |
| Syntax | `kind: Pod` aur `spec.containers` | `kubectl get nodes` |
| Kab use karo | App process ko manifest se chalana | Machine Ready hai ya nahi dekhna |
| Speed ya memory | Request aur limit container pe lagte hain | Node ki CPU aur memory capacity |
| Common pitfall | Pod IP ko client config mein likh dena | `nodeName` se scheduler ko hata dena |

App ke liye Pod likho aur node scheduler ko chunne do, kyunki pod marne pe IP badalta hai aur reboot pe pod doosri machine pe ja sakta hai.

## Example

Yeh akela Pod hai: image tag pin hai, requests aur limits lage hain, aur `containerPort` traffic publish nahi karta. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

```yaml pod.yaml
apiVersion: v1
kind: Pod
metadata:
  name: demo-web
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

File apply hone ke baad READY column kya dikhayegi, yeh pehle guess karo.

```output
NAME       READY   STATUS    RESTARTS   AGE
demo-web   1/1     Running   0          12s
```

`1/1` ka matlab hai ki manga hua ek container ready hai.

`describe` status word se aage reason dikhata hai.

```output
Name:         demo-web
Node:         worker-1
Status:       Running
IP:           10.244.0.8
Events:
  Normal  Scheduled  pod assigned to worker-1
  Normal  Pulled     nginx:1.27
  Normal  Started    container web
```

Events order mein padho: pehle schedule, phir pull, phir start. Pod ka IP sirf debugging ke liye hai, client config ke liye nahi.

Khud try karo. `containerPort` Service kyun nahi banata, aur bare pod delete ke baad wapas kyun nahi aata?

:::answer
`containerPort` sirf document hai. Yeh kube-proxy rule nahi lagata aur bahar se port nahi kholta. `kubectl delete -f pod.yaml` object hata deta hai. Koi Deployment na ho to naya pod nahi banta. Count wapas lane ka kaam agle chapter ka Deployment karega.
:::

## Common mistakes

- Pod ko container ka doosra naam samajhna, aur do containers ko same port pe rakh dena. Port table ek hai, isliye doosra process crash karta hai.
- `nginx:latest` likhna. Kal registry dusri image de sakti hai. Tag pin karo, jaise `nginx:1.27`.
- Pod IP ko client config mein likh dena. Pod marte hi IP badal jaata hai aur client purane address pe atak jaata hai.
- `kubectl create` ko roz chalana, phir doosri baar AlreadyExists khaana. `apply` file ko desired state maan kar update karta hai.
- `-o yaml` ki lambi file wapas commit kar dena, ya `nodeName` laga dena. Chhoti desired file rakho aur scheduler ko node chunne do.
- Memory limit bahut kam rakhna, phir `OOMKilled` aur exit code `137` ko app bug samajhna. Pehle `describe` mein reason padho, phir limit ya leak theek karo.

## Summary

- **Unit.** Pod schedule ki unit hai. Containers ek IP share karte hain, aur container uske andar ka process hai.
- **File.** `apiVersion`, `kind`, `metadata`, aur `spec` desired state hain. `kubectl apply` us file ko cluster se milata hai.
- **Label.** Label select ke liye hota hai. Annotation note ke liye hota hai. Naam identity hai, group nahi.
- **Status.** `get` status word deta hai. `describe` events deta hai. Pending aur ImagePullBackOff alag reason hain.
- **Resources.** Request scheduler book karta hai. CPU limit pe throttling hoti hai, memory limit pe OOMKill aur exit code `137` aata hai.

Agle chapter mein Deployment isi pod template ko ek count ke saath zinda rakhega.

## Practice

1. Ek node pe 2000m CPU book ho sakta hai. Har pod `cpu: "250m"` request karta hai. Kitne pods fit honge, aur agar har pod asal mein sirf 50m use kare to kya scheduler aur pods bitha dega?

:::answer
2000 ko 250 se baanto: 8 pods fit honge. Scheduler requests jodta hai, asal use nahi dekhta. Isliye asal use 50m hone par bhi nauvaan pod `Pending` rahega, kyunki booking pehle hi poori hai. Request asal zaroorat ke paas rakho, warna node khaali hote hue bhi bhara dikhega.
:::

2. Ek container baar-baar restart ho raha hai. `describe` mein `OOMKilled` aur exit code `137` hai, lekin CPU use sirf 40 percent hai. Wajah kya hai, aur pehla fix kya hoga?

:::answer
Yeh memory ki dikkat hai, CPU ki nahi. Process ne memory limit cross ki, kernel ne use maar diya, aur exit code `137` aaya. Pehle dekho ki app sach mein kitni memory leti hai; leak hai to woh theek karo, warna memory limit aur request dono badhao. CPU limit badhane se kuch nahi hoga.
:::

## Interview Q&A

:::qa
Pod aur container mein kya farq hai?
---
Pod schedule ki unit hai, aur container uske andar chalne wala process hai. Ek pod ke containers ek network namespace share karte hain, isliye unka ek IP hota hai aur `localhost` unke beech chalta hai. Roz ke app mein ek pod mein ek hi container rakho; doosra tabhi add karo jab use wahi IP aur wahi files chahiye hon.
:::

:::qa
Requests aur limits mein kya farq hai?
---
Request woh hissa hai jo scheduler node pe book karta hai, aur limit woh ceiling hai jiske upar container nahi ja sakta. CPU limit cross karne pe throttling hoti hai, container marta nahi. Memory limit cross karne pe OOMKill hota hai aur exit code `137` aata hai.
:::

:::qa
QoS class kya hoti hai?
---
QoS class requests aur limits se banti hai: dono barabar hon to Guaranteed, kuch request ho to Burstable, aur kuch set na ho to BestEffort. Node pe memory kam padne par kubelet pehle BestEffort pods ko evict karta hai. Isliye production pod pe request hamesha rakho.
:::

:::qa
ImagePullBackOff aur CrashLoopBackOff mein kya farq hai?
---
ImagePullBackOff ka matlab hai ki image mili hi nahi, isliye process start hi nahi hua; tag, naam, ya registry secret check karo. CrashLoopBackOff ka matlab hai ki process start hua aur mar gaya, aur kubelet use baar-baar try kar raha hai. Pehle case mein `describe` ke events, doosre mein logs asli wajah batate hain.
:::

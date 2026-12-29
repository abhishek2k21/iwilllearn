---
title: "Services"
slug: services
section: kubernetes
description: "Service pods ko ek stable naam aur virtual IP deti hai. Selector labels se ready pods chunta hai."
tags: ["kubernetes", "service", "clusterip"]
code: none
template: concept
interview:
  prompt: "Pods keep getting new IPs after every restart, yet other services still reach your app by one name, and sometimes that name resolves but requests hang. Explain in 90 seconds how a Service routes traffic and how you would debug the hang."
  junior: "Service gives a stable IP and load balances between pods. If it is not working, I will check the port number and restart the pods, then it should start working again."
  senior: "A Service is a stable ClusterIP and DNS name; its selector matches pod labels, and only ready pods become endpoints, so clients use the Service port while traffic forwards to targetPort even as pod IPs churn. ClusterIP stays internal, NodePort opens a node port in the 30000 range, and LoadBalancer pays for a cloud load balancer. If the name resolves but hangs, I check endpoints first: an empty list means a selector typo or failing readiness, not a DNS problem."
---

## Why it matters

Pod ka IP har naye pod ke saath badal jaata hai, isliye client us address par bharosa nahi kar sakta. Service pods ko ek stable naam aur ek virtual IP deti hai, aur labels ke hisaab se ready pods chunti hai. Bina Service ke aapko har naye pod ka IP baar-baar config mein update karna padega. Interviewer aksar `port`, `targetPort`, aur `ClusterIP` ke baare mein poochta hai. Asli job mein same namespace ke andar Service ka short naam hi kaafi hota hai, aur koi bhi pod IP bookmark nahi karta.

## Definition

Ek analogy se shuru karte hain: dukaan ka phone number hamesha wahi rehta hai, peeche staff badalte rehte hain, aur call sirf usi ko jaati hai jo duty par hai. Service wahi number hai: naam aur ClusterIP stable rehte hain, peeche ready pods badalte rehte hain.

Service (English mein **Service**) pods ke aage lagne wala ek stable naam aur virtual IP hai. `app: demo-web` jaisa selector un pods ko chunta hai jinpe woh label laga ho, aur sirf ready pods hi endpoints mein shaamil hote hain. Client Service ke `port` pe request bhejta hai aur traffic container ke `targetPort` pe jaata hai—is tarah pod IP badalte rehne par bhi Service ka naam aur ClusterIP wahi rehte hain.

Ek chhota example dekho: naam `demo-web`, `port: 80`, `targetPort: 8080`, aur selector `app: demo-web` hone par client `http://demo-web` use karta hai aur pod IP config mein nahi likhta.

## How it works

### Port aur targetPort

Maan lo app container `8080` pe listen karta hai, aur Service `80` expose karti hai taaki client ko container ka internal port yaad na rakhna pade. Dono numbers same bhi ho sakte hain, lekin alag rakhne ka fayda yeh hai ki container port badalne par bhi client ka URL nahi badalta. Yahan `port` Service ka port hai aur `targetPort` container ka port hai (yeh number ya named port ho sakta hai; yahan number hai).

Agar `targetPort` galat ho to client ko Service to mil jaati hai, lekin pod pe koi us port pe sun nahi raha hota aur connection refused milta hai. Aise mein pehle endpoints dekho, phir app ka listen port check karo. `containerPort` ab bhi sirf ek note hai—asli routing Service ports se hoti hai, jahan `kube-proxy` (ya uski jagah ka dataplane) node pe rules lagata hai taaki virtual IP ready pod IPs tak pahunche.

### Endpoints aur DNS

`kubectl get endpoints demo-web` ready pod IPs aur unke ports dikhata hai (naye clusters mein yahi list `EndpointSlice` mein bhi hoti hai). Jaise hi koi pod `NotReady` hota hai, woh list se hat jaata hai taaki uspe traffic na jaaye—aage ke chapter mein readiness probe is list ko control karegi. Agar sirf ek pod ready hai to saara traffic usi pe jaata hai, aur agar zero ready hain to connection fail hota hai; `replicas: 3` ka matlab tab tak teen endpoints nahi hota jab tak teeno pods ready na ho jayein.

Same namespace mein sirf short naam `demo-web` kaafi hai, jabki poora DNS naam `demo-web.default.svc.cluster.local` hota hai. Doosre namespace se short naam nahi milta, isliye wahan `demo-web.default` ya poora naam likhna padta hai. Dhyan rakho ki yeh DNS sirf cluster ke andar chalta hai—aapka laptop is naam ko resolve nahi kar sakta, aur `kubectl port-forward` production path nahi balki ek local debug tunnel hai (jise hum debug chapter mein dekhenge).

`publishNotReadyAddresses: true` set karne par `NotReady` pods bhi list mein rehte hain, lekin yahan yeh nahi hai kyunki aam HTTP apps ko sirf ready pods pe traffic chahiye. Agar selector mein typo ho to Service object to ban jaata hai, par endpoints khaali rehte hain kyunki `app: demo-web` Deployment ke template labels se match hona zaroori hai.

### ClusterIP, NodePort, aur LoadBalancer

Agar aap `type` na likho to default `ClusterIP` banta hai, jo sirf cluster ke andar pod-to-pod baat karne ke liye virtual IP deta hai. Yahi type yahan use ho raha hai, aur `kubectl get svc` mein dikhne wala `CLUSTER-IP` cluster ka diya hua address hai, public IP nahi.

`NodePort` har node pe ek high port (aksar `30000` se `32767` ke beech) kholta hai, aur uske peeche ek `ClusterIP` bhi rehta hai. Aap `nodePort: 30080` se port pin kar sakte ho ya field chhod kar cluster ko chunne de sakte ho. Yeh lab mein browser se node IP aur port kholne ke liye kaam aata hai, lekin production mein private services pe har node pe extra port kholna galat hota hai.

`LoadBalancer` cloud provider se cluster ke bahar ka address maangta hai, isliye bina cloud controller wale laptop pe `EXTERNAL-IP` `Pending` rehta hai—ise error mat samjho. Headless Service mein `clusterIP: None` likha jaata hai jisse virtual IP nahi banta aur DNS seedha pod IPs deta hai, jiski zaroorat kuch stateful apps ko hoti hai. `demo-web` ko ek stable address chahiye, isliye yahan `ClusterIP` hai.

### Headless Service aur pehchan wale pods

Headless Service mein `clusterIP: None` likhte hain. Koi virtual IP nahi banta, aur DNS naam poochhne par seedha ready pods ke IP milte hain. Yeh roz ke HTTP app ke liye nahi hai, kyunki client ko khud ek pod chunna padta hai. Yeh un apps ke liye hai jahan har pod ki apni pehchan hai. Pichhle chapter ka StatefulSet yahi use karta hai: uske pods ko `db-0`, `db-1` jaise stable naam milte hain, aur headless Service se har pod ka apna DNS naam banta hai, jaise `db-0.db.default.svc.cluster.local`. Pod restart ho jaye to bhi naam wahi rehta hai, IP badal sakta hai.

Ek aur setting kabhi-kabhi dikhti hai: `sessionAffinity: ClientIP` ek hi client ko baar-baar usi pod pe bhejti hai. Yeh purane session wale apps mein kaam aati hai, lekin load barabar nahi bantta, isliye default (koi affinity nahi) hi rakho jab tak khaas wajah na ho. Bahar ke naam ko cluster ke andar laana ho to `ExternalName` type DNS ko ek CNAME bana deta hai; yeh bhi roz ka case nahi hai.

### Jab Service jawab nahi deti

- Endpoints khaali hain: selector aur pod labels match nahi kar rahe, ya koi pod Ready nahi hai. Pehle `kubectl get endpoints` aur pod labels dekho, port baad mein.
- Naam resolve nahi hota: client doosre namespace mein hai aur chhota naam use kar raha hai. Poora naam `demo-web.default.svc.cluster.local` likho.
- Connection refused aata hai: Service mil gayi, lekin `targetPort` pe koi process nahi sun raha. App ka asal listen port check karo.
- `EXTERNAL-IP` Pending hai: type LoadBalancer hai aur cloud controller nahi hai. Yeh lab mein normal hai, app ki galti nahi.

Endpoints ki ginti hamesha ready pods ke barabar hoti hai. `replicas: 4` mein ek pod NotReady ho, to endpoints mein 3 address honge aur saara traffic unhi 3 pe jayega.

| | ClusterIP | NodePort | LoadBalancer | Headless |
| --- | --- | --- | --- | --- |
| Kya hai | Cluster ke andar ka virtual IP | Har node pe high port, saath mein ClusterIP | Cloud ka external address, saath mein NodePort aur ClusterIP | Koi virtual IP nahi, DNS se pod IPs |
| Syntax | `type` chhodo, ya `ClusterIP` | `type: NodePort` | `type: LoadBalancer` | `clusterIP: None` |
| Kab use karo | Pod se pod, roz ka app | Lab jahan node port kholna ho | Cloud pe bahar se traffic lena ho | StatefulSet jaise pehchan wale pods |
| Speed ya memory | kube-proxy rules, extra public IP nahi | Har node pe `30000`–`32767` ka port | Cloud load balancer ka kharcha aur IP | Client khud pod chunta hai |
| Common pitfall | Laptop DNS cluster naam nahi jaanta | Private app ko bahar khol dena | Lab mein Pending ko bug samajhna | Roz ke app pe lagana |

Roz ke app-to-app call ke liye ClusterIP choose karo, kyunki naam cluster ke andar stable rehta hai aur aap har node pe extra port nahi kholte. Bahar ka traffic Ingress se aayega, jo agla chapter hai; LoadBalancer har app ke liye alag kharcha hai.

## Example

Yeh Service port `80` ko container ke `8080` pe bhejti hai. Selector `app: demo-web` hai, aur type nahi likha, isliye ClusterIP banta hai. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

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

CLUSTER-IP column khali kyun nahi rahegi, yeh pehle guess karo.

```output
NAME       TYPE        CLUSTER-IP    EXTERNAL-IP   PORT(S)   AGE
demo-web   ClusterIP   10.96.12.20   <none>        80/TCP    15s
```

Aapka cluster `CLUSTER-IP` mein dusra address de sakta hai. EXTERNAL-IP `<none>` hai, kyunki type ClusterIP hai, aur yeh address public nahi hai.

Endpoints tab bharte hain jab ready pods ka label match kare.

```output
NAME       ENDPOINTS
demo-web   10.244.0.8:8080,10.244.0.9:8080
```

Port `8080` targetPort hai, Service ka `80` nahi. Do addresses ka matlab do ready pods hain. Teesra pod abhi ready na ho to list mein nahi aata.

Khud try karo. Endpoints empty hon aur Service `get` mein dikhe, to pehle kya check karoge?

:::answer
Selector aur pod labels compare karo. `app: demo-web` dono pe hona chahiye, aur namespace same hona chahiye. Phir dekho pods Ready hain ya nahi. NotReady pod list mein nahi aata. `targetPort` tab dekho jab endpoints hon aur client ko connection refused mile.
:::

## Common mistakes

- `port` aur `targetPort` ulta likh dena. Client Service port use karta hai. Container `targetPort` sunta hai.
- Selector mein typo, jaise `app: demo` jab pods `app: demo-web` hain. Service banti hai, endpoints khaali rehte hain.
- Client ko pod IP de dena. Agli pod life pe address badal jaata hai aur Service bekaar ho jaati hai.
- Private app pe `type: NodePort` laga dena. Har node pe high port khul jaata hai.
- Laptop pe cluster DNS naam expect karna, ya Pending LoadBalancer ko public IP samajhna.
- Headless Service ko roz ke app pe lagana. Wahan virtual IP nahi hota, DNS seedha pod IPs deta hai, jo aam client ke liye ulta bojh hai.

## Summary

- **Naam.** Service ka naam aur ClusterIP rehte hain. Pod IP har life pe badal sakta hai.
- **Selector.** Label match karne wale ready pods endpoints mein aate hain. Galat label khaali list deta hai.
- **Ports.** `port` client ka port hai. `targetPort` container ka port hai. Dono alag ho sakte hain.
- **ClusterIP.** Default type cluster ke andar hai. Short DNS naam same namespace mein chalta hai.
- **Types.** ClusterIP andar ke liye, NodePort lab ke liye, LoadBalancer cloud ke liye, aur headless pehchan wale pods ke liye hai.

Agle chapter mein Ingress isi Service tak HTTP host aur path le jayega.

## Practice

1. Service ka `port: 443` aur `targetPort: 8443` hai. `replicas: 4` mein ek pod NotReady hai. Client kis port pe connect karega, aur endpoints mein kitne address honge?

:::answer
Client Service ke port `443` pe connect karega, aur traffic container ke `8443` pe jayega. Endpoints mein sirf ready pods aate hain, isliye 4 mein se 3 address honge. NotReady pod theek hote hi chautha address jud jayega. Client ko `8443` ya pod IP kabhi nahi dena hai.
:::

2. Ek StatefulSet ke pod `db-1` ko doosre pods ko seedha call karna hai, kisi bhi pod ko nahi. Kaunsi Service type lagegi, aur kyun?

:::answer
Headless Service lagegi, jisme `clusterIP: None` hota hai. Wahan virtual IP nahi banta, isliye har pod ka apna stable DNS naam milta hai, jaise `db-1.db.default.svc.cluster.local`. ClusterIP traffic kisi bhi ready pod pe bhej deta, jo yahan galat hai. Roz ke stateless app ke liye ulta hai: wahan ClusterIP hi sahi hai.
:::

## Interview Q&A

:::qa
ClusterIP, NodePort, aur LoadBalancer mein kya farq hai?
---
ClusterIP sirf cluster ke andar ka virtual IP hai, aur yahi roz ka default hai. NodePort har node pe `30000`–`32767` range ka ek high port kholta hai, jo lab ke liye theek hai lekin private app ko bahar khol deta hai. LoadBalancer cloud se external address maangta hai, aur bina cloud controller ke `EXTERNAL-IP` Pending rehta hai.
:::

:::qa
`port` aur `targetPort` alag kyun hote hain?
---
`port` woh number hai jo client Service pe use karta hai, aur `targetPort` woh hai jahan container sunta hai. Dono alag rakhne se container ka port badalne par client ka URL nahi badalta. `targetPort` galat ho to Service milti hai, phir connection refused aata hai.
:::

:::qa
Endpoints khaali hon to pehle kya check karoge?
---
Pehle selector ko pod labels se milao, ek hi namespace mein. Phir dekho ki pods Ready hain ya nahi, kyunki NotReady pod endpoints mein nahi aata. Dono sahi hon tab `targetPort` dekho; khaali endpoints ke saath port check karna ulta order hai.
:::

:::qa
Headless Service kab use hoti hai?
---
Jab har pod ki apni pehchan ho, jaise StatefulSet ke `db-0` aur `db-1`, tab headless Service har pod ko stable DNS naam deti hai. Isme `clusterIP: None` hota hai, isliye koi virtual IP nahi banta aur DNS seedha pod IPs deta hai. Roz ke stateless app ke liye ClusterIP hi rakho.
:::

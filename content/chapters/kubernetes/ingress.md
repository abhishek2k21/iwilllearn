---
title: "Ingress"
slug: ingress
section: kubernetes
description: "Ingress HTTP host aur path ko Service tak le jaata hai. Bina controller ke object traffic nahi chalata."
tags: ["kubernetes", "ingress", "http"]
code: none
template: concept
interview:
  prompt: "You applied an Ingress for api.example.com but requests never reach your Service and ADDRESS stays empty. In 90 seconds: what is missing, and how do host and path routing work?"
  junior: "Ingress is like a load balancer, so after applying the YAML traffic should come. I will check the pod labels and restart the Ingress if the address is empty."
  senior: "An Ingress object is only a desired rule; without a controller pod reading it and building proxy config, nothing carries traffic and ADDRESS stays empty, and with several controllers ingressClassName picks which one owns it. The controller matches host and path with pathType, then forwards to the Service port, for example 80, not the container targetPort 8080, and the Service selector still finds ready pods. Writing 8080 in the Ingress is the classic silent failure, so I verify endpoints and the Service port first."
---

## Why it matters

Cluster ke andar Service ka naam kaafi hota hai, lekin bahar se client ko ek host aur path chahiye hota hai, jaise `shop.example.com/api`. Ingress wahi HTTP rule hai jo us request ko sahi Service tak pahunchata hai. Bina Ingress ke aapko har app ke liye alag public port kholna padega. Interviewer aksar host, path, aur controller ke baare mein poochta hai. Asli job mein ek hi host ke kai paths alag-alag Services pe jaate hain, jabki pods ko select karne ka kaam ab bhi Service hi karti hai.

## Definition

Ek analogy se shuru karte hain: building ki reception bahar wale ko naam aur kaam sunkar sahi flat ki taraf bhejti hai, lekin reception khud koi flat nahi hoti. Ingress wahi reception hai: host aur path dekhkar request sahi Service tak bhejta hai, pods tak nahi.

Ingress (English mein **Ingress**) woh Kubernetes object hai jo bahar se aane wale HTTP aur HTTPS traffic ko host aur path ke hisaab se ek Service tak bhejta hai. Yeh Service ki jagah nahi leta: Service ab bhi labels se pods chunti hai, aur Ingress bas yeh batata hai ki kis host aur path ki request kis Service port pe jaani chahiye. Agar cluster mein koi ingress controller nahi chal raha, to Ingress object bas pada rehta hai aur koi traffic nahi aata.

Ek chhota example dekho: host `shop.example.com` aur path `/api` (`pathType: Prefix`) ke saath request backend Service `demo-web` ke port `80` pe bheji jaati hai. Yahan `example.com` sirf ek documentation domain hai, kisi company ki site nahi.

## How it works

### Host, path, aur pathType

Har rule mein ek `host` aur `http.paths` ki list hoti hai (yahan ek host aur ek path rakha hai). `/api` pe `Prefix` lagane se `/api` aur uske neeche ke paths match hote hain, jaise `/api/orders`, lekin `/apiv2` match nahi hota, kyunki matching path ke hisso (segments) pe hoti hai, sirf aksharon pe nahi. `Exact` sirf `/api` ko hi match karta hai. Kyunki `ImplementationSpecific` matching controller pe chhod deta hai, yahan `Prefix` use kiya hai; agar `Exact` aur `Prefix` dono hon to aam taur par `Exact` pehle check hota hai, par final order controller pe depend karta hai.

Agar aap `host` khaali chhod do to kai controllers kisi bhi `Host` header ko accept kar lete hain, isliye demo mein host likhna behtar rehta hai. Ek hi Ingress mein kai rules ho sakte hain—jaise `/api` ko API Service pe aur `/` ko frontend Service pe bhejna—par humne ek hi rule rakha hai taaki mapping saaf rahe.

Dhyan rakho ki `backend.service.name` Service ka naam hai, pod ka nahi, aur `backend.service.port.number` Service ka `port` hai, container ka `targetPort` nahi. Agar Service `80` pe listen karti hai aur container `8080` pe, to Ingress mein `80` likho; `8080` likhne par proxy galat port pe chali jayegi.

### Controller warna koi traffic nahi

Ingress YAML sirf aapka desired rule hai; ek **ingress controller** (jo khud ek pod ke roop mein chalta hai, jaise nginx ya cloud controller) us object ko padh kar proxy config banata hai. Bina controller ke `kubectl get ingress` object to dikha dega, lekin `ADDRESS` khaali rahega kyunki koi proxy rule ko apply nahi kar rahi.

Jab ek cluster mein kai controllers hon, to `ingressClassName` batata hai ki kaun sa controller is object ko handle karega. Agar class na likho to cluster ki setting ke hisaab se default controller ise le sakta hai, par galat class hone par rule chupchap ignore ho jaata hai. Bahar ka public IP bhi controller ki Service ya LoadBalancer se aata hai, Ingress khud koi public IP nahi banata.

TLS certificates Secret mein rakhe jaate hain (jo agle chapter ka topic hai). Is file mein TLS block nahi rakha hai taaki pehle HTTP routing ka structure saaf samajh aaye.

### Service ab bhi beech mein hai

Jab client `shop.example.com/api` kholta hai, to controller request ko Service `demo-web` ke port `80` pe bhejta hai, aur Service use ready pods ke `targetPort` tak pahunchati hai. Kyunki Ingress pods ko label se select nahi karta, agar Service ke endpoints khaali hon to Ingress rule bilkul sahi hone par bhi `502` error aa sakta hai. Isliye pehle Service aur endpoints check karo, phir Ingress rule dekho.

Galat path hone par controller `404` de deta hai aur request app tak pahunchti hi nahi, aur galat host rule se match nahi hota. `kubectl describe ingress` backend ka naam, port, aur controller ke events dikhata hai.

Ek hi host pe kai apps chalana bilkul theek hai jab tak unke paths alag hon, lekin kabhi bhi ek hi path do alag backends ko mat do warna controller kisi ek ko hi chunega. Har naye path ya host ke liye naya rule likho, aur Ingress mein kabhi pod IP mat dalo.

### Gateway API: Ingress ka agla roop

Ingress purana aur chalta hua API hai, lekin uski khaasiyat yahi ruk gayi hai: naye features Ingress mein nahi judte, isliye use **feature-frozen** kehte hain. Woh deprecated nahi hai, aur purane clusters mein aaj bhi sahi kaam karta hai. Uska successor **Gateway API** hai, jisme kaam teen hisson mein bantta hai: `GatewayClass` batata hai ki kaun sa controller hai, `Gateway` batata hai ki kaun se port aur host pe sunna hai, aur `HTTPRoute` batata hai ki path kis Service ko jayega. Is bantware se platform team Gateway sambhalti hai aur app team sirf apna route likhti hai.

Ingress ki ek badi kamzori annotations hain. Rewrite, timeout, ya body size jaisi setting Ingress ke spec mein nahi hai, isliye har controller apni annotation deta hai, jaise nginx controller ki `nginx.ingress.kubernetes.io/rewrite-target`. Yeh annotation doosre controller pe koi matlab nahi rakhti. Gateway API mein aisi cheezein spec ke andar hain, isliye route ek cluster se doosre cluster mein le jaana aasan hai. Naya cluster ban raha ho aur controller Gateway API support karta ho, to Gateway API seekho; purana Ingress chal raha ho, to use todne ki jaldi mat karo.

### Jab request nahi pahunchti

- `ADDRESS` khaali hai: koi controller rule nahi utha raha. Controller pod chal raha hai ya nahi, aur `ingressClassName` sahi hai ya nahi, yeh dekho.
- `404` aata hai: host ya path match nahi hua. `/apiv2` ko `/api` wala Prefix nahi pakdega, kyunki matching segment pe hoti hai.
- `502` aata hai: rule match hua, lekin peeche Service ke endpoints khaali hain ya `targetPort` galat hai. Pehle Service theek karo, Ingress baad mein.
- Browser certificate ki shikayat karta hai: TLS Secret mein galat ya purana certificate hai, ya host us certificate mein nahi hai. Secret agle chapter mein aayega.

Ek host pe kai path rakhna sasta padta hai: ek hi load balancer aur ek hi certificate se `/` frontend ko aur `/api` backend ko ja sakta hai. Har app ke liye alag LoadBalancer Service lene se har ek ka alag IP aur alag kharcha hota hai.

| | Ingress | Service |
| --- | --- | --- |
| Kya hai | HTTP host aur path ka rule | Pods ka stable naam aur virtual IP |
| Syntax | `networking.k8s.io/v1`, `rules` | `v1`, `selector`, `ports` |
| Kab use karo | Bahar se ek host, kai paths | Cluster ke andar pod se pod |
| Speed ya memory | Controller ka proxy, ek entry | kube-proxy ready pod IPs tak |
| Common pitfall | Controller na ho to traffic nahi | Host routing Service se expect karna |

Dono rakho: Ingress aage, Service peeche, kyunki Ingress pods nahi chunti aur Service bina host rule ke bahar ka URL nahi banati.

## Example

Yeh Ingress `/api` ko Service `demo-web` ke port `80` pe bhejti hai, `pathType: Prefix` ke saath. Class aur TLS yahan nahi hain. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

```yaml ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: demo-web
spec:
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: demo-web
                port:
                  number: 80
```

ADDRESS khaali kyun reh sakti hai, yeh pehle guess karo.

```output
NAME       CLASS    HOSTS               ADDRESS   PORTS   AGE
demo-web   <none>   shop.example.com    <none>    80      10s
```

CLASS `<none>` ka matlab is file mein class nahi hai. ADDRESS `<none>` ka matlab kisi controller ne address nahi diya. Object maujood hai. Traffic tab aayega jab controller rule padhe.

Backend Service ka port `80` hai, container ka `8080` nahi.

```output
Host: shop.example.com
Path: /api
Backend: demo-web:80
```

`demo-web:80` Service port hai. Controller isi pe proxy karta hai. Service phir ready pods ke `8080` pe jaati hai. Pod IP is output mein nahi hai.

Khud try karo. Controller na ho to YAML valid hone ke baad bhi browser kyun fail hota hai?

:::answer
Ingress object sirf rule store karta hai. Controller us rule ko proxy config mein badalta hai. Controller pod na ho to ADDRESS khaali rehta hai aur koi request Service tak nahi jaati. Pehle controller check karo, phir Service endpoints, phir path.
:::

## Common mistakes

- Controller ke bina Ingress apply kar dena. Object dikhta hai, ADDRESS khaali rehta hai, traffic nahi chalta.
- Backend port mein container ka `8080` likh dena. Ingress ko Service ka `port` chahiye, yahan `80`.
- `pathType: Exact` laga dena jab `/api/orders` bhi chahiye. Exact sirf `/api` leta hai. Prefix aage ka path bhi leta hai.
- Ingress ko pod selector samajhna. Labels Service pe hain. Ingress sirf Service ka naam leti hai.
- `shop.example.com` ki jagah bina DNS ke asli host likh dena. Documentation domain seekhne ke liye hai; asli host ke liye DNS record bhi chahiye.
- Ek controller ki annotation doosre controller pe kaam karegi, yeh maan lena. Annotations har controller ki apni hoti hain; controller badla to woh setting chup-chaap gayab ho sakti hai.

## Summary

- **Rule.** Host aur path batate hain kaun si HTTP request kis Service pe jayegi.
- **pathType.** Prefix `/api` se shuru hone wale paths leta hai. Exact sirf wahi path leta hai.
- **Backend.** `service.name` aur `port.number` Service ke hain, container port ke nahi.
- **Controller.** Bina controller ke object pada rehta hai. ADDRESS tab banta hai jab controller rule apply kare.
- **Gateway API.** Ingress feature-frozen hai, deprecated nahi. Naye cluster mein Gateway API uska successor hai.

Agle chapter mein ConfigMaps aur Secrets image ke bahar ki config aur token rakhenge.

## Practice

1. Rule mein path `/api` aur `pathType: Prefix` hai. `/api/orders`, `/api`, aur `/apiv2` mein se kaun se match honge?

:::answer
`/api` aur `/api/orders` match honge, `/apiv2` nahi hoga. Prefix matching path ke segments pe hoti hai, sirf shuru ke aksharon pe nahi. Isliye `/apiv2` ek alag segment hai aur rule use nahi pakdega. Agar `/apiv2` bhi chahiye, to uske liye alag path rule likho.
:::

2. Ingress sahi hai, `ADDRESS` bhi hai, lekin browser ko `502` milta hai. Pehle kya check karoge, aur kyun?

:::answer
Pehle peeche wali Service check karo: endpoints khaali hain ya `targetPort` galat hai. `502` ka matlab hai ki controller tak request pahunchi, lekin aage koi ready pod nahi mila. Ingress rule badalne se endpoints nahi bharenge. Selector, Ready status, aur container ka listen port dekho.
:::

## Interview Q&A

:::qa
Ingress aur Service mein kya farq hai?
---
Service pods ko ek stable naam aur virtual IP deti hai, selector ke through. Ingress bahar ke HTTP host aur path ko us Service tak bhejti hai. Ingress pod labels nahi padhti, isliye dono saath chalte hain: aage Ingress, peeche Service.
:::

:::qa
Controller ke bina Ingress kuch kyun nahi karti?
---
YAML sirf desired rule hai; controller pod us object ko padh kar asli proxy config banata hai. Controller na ho to object dikhta hai, lekin `ADDRESS` khaali rehta hai aur koi request Service tak nahi jaati. Kai controllers hon to `ingressClassName` batata hai ki rule kaun lega.
:::

:::qa
Backend port Service ka port hoga ya container ka?
---
`port.number` Service ka `port` hai, yahan `80`. Container `8080` pe sunta hai, aur woh number Service ka `targetPort` hai. Ingress mein `8080` likhoge to proxy galat port pe jayega aur request fail hogi.
:::

:::qa
Gateway API Ingress se kaise alag hai?
---
Ingress feature-frozen hai: woh deprecated nahi hai, lekin naye features usme nahi judte. Gateway API uska successor hai, jisme `GatewayClass`, `Gateway`, aur `HTTPRoute` kaam ko baant dete hain. Ingress ki controller-specific annotations Gateway API mein spec ke andar aa gayi hain, isliye route doosre cluster mein le jaana aasan hai.
:::

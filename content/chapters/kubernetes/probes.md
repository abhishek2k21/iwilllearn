---
title: "Probes"
slug: probes
section: kubernetes
description: "Liveness container restart karti hai. Readiness pod ko Service se hatati hai. Startup dheere boot ko time deti hai."
tags: ["kubernetes", "probe", "readiness"]
code: none
template: concept
interview:
  prompt: "Every deploy, your slow-booting app gets restarted by liveness, and when the database blips all pods restart together. In 90 seconds: how do you fix the three probes?"
  junior: "I will increase initialDelaySeconds on the liveness probe and point it at /health which checks the database, so Kubernetes restarts the pod whenever anything is unhealthy."
  senior: "Liveness only asks if this process is stuck; pointing it at the database means one DB outage restarts every pod and makes recovery worse. I keep liveness shallow, put dependency state in readiness so failing pods leave Service endpoints but keep running, and add a startup probe whose budget, failureThreshold times periodSeconds like 30 times 2 equals 60 seconds, covers slow boot while liveness and readiness wait. The tell is READY 0/1 with RESTARTS 0 for readiness, versus rising restarts for liveness."
---

## Why it matters

Bina health check ke crash ya hang hua process traffic leta rehta hai, ya phir slow start hone wali theek app jaldi maar di jaati hai. Probe kubelet ka ek repeated check hai: liveness fail hone par container restart hota hai, jabki readiness fail hone par pod Service se hat jaata hai bina restart hue. Interviewer teeno probes aur unke asar ke baare mein poochta hai. Asli job mein aapka liveness path sirf apni process ko check karta hai, database ko nahi, taaki ek dependency down hone par saare pods ek saath restart na ho jayein.

## Definition

Ek analogy se shuru karte hain: guard har minute do sawal poochta hai — "zinda ho?" aur "customer bhej sakta hoon?" Pehle ka jawab na mile to aadmi badla jaata hai, doosre ka na mile to sirf customer roka jaata hai. Liveness aur readiness bilkul yahi do sawal hain.

**Probe** ek health check hai jo kubelet container ke upar baar-baar chalata hai. Teeno probes ke alag kaam hain: **liveness** fail hone ka matlab hai process atak gayi hai, isliye kubelet container restart karta hai; **readiness** fail hone ka matlab hai abhi traffic mat bhejo, isliye pod Service endpoints se hat jaata hai aur process chalta rehta hai; aur **startup** probe slow boot hone wali app ko time deta hai aur tab tak liveness aur readiness ko rok kar rakhta hai.

Ek chhota example dekho: `httpGet` path `/health` aur port `8080` pe `200` ko success aur `500` ya timeout ko fail maanta hai.

## How it works

### Liveness sirf atki process ke liye

Liveness probe tab use hota hai jab process deadlock mein phans jaaye aur khud exit na kare. HTTP `200` success hai aur `500` ya timeout fail hai. Ise kubelet ke timers control karte hain: `initialDelaySeconds` start ke baad pehle check ka wait hai, `periodSeconds` do checks ke beech ka gap hai, `timeoutSeconds` ek check ka time limit hai, aur `failureThreshold` batata hai ki lagatar kitne fails ke baad restart hoga. Inhe company ka SLO mat samjho, yeh sirf kubelet timers hain.

Liveness probe mein kabhi database jaisi external dependency check mat karo. Agar database down ho to app container restart karne se database theek nahi hoga, ulta saare pods ek saath restart hoke outage aur bada kar denge. `/health` sirf yeh bataye ki yeh process khud response de sakti hai, aur dependencies ke liye readiness use karo. Galat liveness check `CrashLoopBackOff` bana deta hai bhale hi app theek ho, isliye pehle bina liveness ke chalao aur phir dhyan se add karo.

### Readiness traffic ka gate hai

Readiness fail hone par kubelet container ko restart nahi karta, balki pod ko Service ke endpoints se hata deta hai. `kubectl get pods` mein `READY` `0/1` dikhta hai jabki `STATUS` `Running` rehta hai aur `RESTARTS` nahi badhte. Iska matlab process theek hai par abhi requests lene ke liye ready nahi hai—jaise cache load ho raha ho ya koi dependency down ho—aur check pass hote hi pod wapas endpoints mein aa jaata hai.

"Abhi ready nahi" wali condition ke liye kabhi liveness mat lagao, warna restart loop ban jayega. `periodSeconds: 5` aur `failureThreshold: 3` ka matlab hai ki lagbhag pandrah second fail hone ke baad pod traffic se hat jaata hai (tab tak purane endpoint pe traffic aa sakta hai). Bahut chhote numbers se pod flap karega aur bade numbers se kharab pod der tak list mein rahega.

### Startup, HTTP, TCP, aur command

Startup probe slow boot hone wali app ko bachata hai aur jab tak yeh pass na ho, liveness aur readiness start nahi hote. `failureThreshold: 30` aur `periodSeconds: 2` lagbhag ek minute ka boot time dete hain. Startup probe ke bina slow app pehle hi liveness check pe mar jaati hai kyunki `/health` tab tak listen nahi kar raha hota.

`httpGet` container ke port (yahan `8080`, Service ke `80` par nahi) pe path check karta hai. `tcpSocket` sirf yeh dekhta hai ki port open hai ya nahi, isliye HTTP `500` nahi pakad paata, jabki `exec` container ke andar command chalata hai aur exit code `0` ko success maanta hai. HTTP isliye achha hai kyunki `/health` aur `/ready` do alag sawal pooch sakte hain.

`successThreshold` batata hai ki lagatar kitni baar pass hone par probe success maani jaaye: readiness mein kabhi-kabhi `1` se zyada rakhte hain taaki ek lucky `200` turant traffic na khol de, jabki liveness mein yeh `1` rehta hai. `timeoutSeconds` ko hamesha `periodSeconds` se chhota rakho taaki checks overlap na hon, aur yaad rakho ki galat port dene par `500` nahi balki timeout aata hai.

### Detection ka time aur band hone ka time

Probe turant nahi pakadta; uska hisaab lagao. Readiness mein `periodSeconds: 5` aur `failureThreshold: 3` hai, to pod endpoints se lagbhag 10 se 15 second ke beech bahar hoga: pehli fail kab aayi, ispe nirbhar hai. Liveness mein `periodSeconds: 10` aur `failureThreshold: 3` hai, to atka hua process lagbhag 20 se 30 second mein restart hoga. Number bahut chhote rakhe to ek slow jawab pe pod bahar aur andar hota rahega, jise flapping kehte hain. Number bahut bade rakhe to kharab pod der tak traffic leta rahega. Isliye period aur threshold dono soch kar rakho, sirf ek nahi.

Ek chautha tareeka bhi hai: `grpc` probe, jo gRPC app ke health service ko call karta hai. HTTP app ke liye `httpGet` hi kaafi hai. Aur pod band hote time kubelet pehle `SIGTERM` bhejta hai aur `terminationGracePeriodSeconds` (default 30) tak intezaar karta hai; app ko usi time mein chal rahe requests khatm karke band hona chahiye. `preStop` hook is band hone se pehle ek chhota kaam chala sakta hai, jaise load balancer se naam hatne ka intezaar.

### Jab probe hi dikkat ban jaaye

- Restart loop hai lekin app ke logs saaf hain: liveness path galat hai, port galat hai, ya threshold bahut chhota hai. Pehle liveness hata kar dekho ki pod stable hota hai ya nahi, phir sahi path ke saath wapas lagao.
- Saare pods ek saath NotReady hain: readiness kisi giri hui dependency ko check kar raha hai. Dependency ko readiness se hatao ya use sirf apni haalat tak rakho.
- Pod Ready hai lekin request fail hoti hai: readiness `200` de raha hai jabki asal kaam fail ho raha hai. `/ready` ko wohi check karna chahiye jo traffic lene ke liye sach mein zaroori hai, usse zyada nahi, usse kam bhi nahi.
- Naya pod der se Ready hota hai: `initialDelaySeconds` zyada hai ya startup probe ka budget chhota hai. Boot time naapo, phir `failureThreshold` guna `periodSeconds` usse bada rakho.

| | Liveness | Readiness | Startup |
| --- | --- | --- | --- |
| Kya hai | Process atka hai ya nahi | Traffic le sakta hai ya nahi | Boot poora hua ya nahi |
| Syntax | `livenessProbe` | `readinessProbe` | `startupProbe` |
| Kab use karo | Deadlock, process khud nahi marta | Abhi ready nahi, process theek hai | Slow boot wali app |
| Speed ya memory | Restart matlab naya container | Restart nahi, sirf endpoints se bahar | Pass hone tak baaki probes ruke |
| Common pitfall | Database check karke sabko restart karna | Yahan liveness lagakar loop banana | Budget boot time se chhota rakhna |

"Abhi ready nahi" pe readiness choose karo, aur liveness sirf atki process pe rakho, kyunki readiness restart nahi karti aur liveness poore pods ko ek saath maar sakti hai.

## Example

Yeh Deployment `/ready` ko readiness, `/health` ko liveness, aur wahi `/health` startup probe ko deta hai. Port `8080` container ka hai, aur image woh app hai jo yeh dono path khud deti hai; `nginx` mein yeh path nahi hote. Neeche ke dono outputs sample hain, kisi live cluster ke nahi.

```yaml probes.yaml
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
          image: registry.example.com/demo-web:1.4.2
          ports:
            - containerPort: 8080
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
            periodSeconds: 5
            failureThreshold: 3
          startupProbe:
            httpGet:
              path: /health
              port: 8080
            periodSeconds: 2
            failureThreshold: 30
          livenessProbe:
            httpGet:
              path: /health
              port: 8080
            periodSeconds: 10
            failureThreshold: 3
```

Readiness fail pe RESTARTS badhega ya nahi, yeh pehle guess karo.

```output
NAME                        READY   STATUS    RESTARTS   AGE
demo-web-7d9f8b6c4-aaaaa    0/1     Running   0          20s
```

READY `0/1` hai aur RESTARTS `0` hai. Process chal raha hai. `/ready` pass nahi hua, isliye Service is pod ko nahi chunegi. Yeh CrashLoop nahi hai.

Liveness fail pe restart badhta hai.

```output
NAME                        READY   STATUS             RESTARTS   AGE
demo-web-7d9f8b6c4-bbbbb    0/1     CrashLoopBackOff   4          3m
```

`4` restarts ka matlab kubelet ne container baar baar maara. `/health` dependency pe atka hua ho to yahi loop banta hai. Path ko sirf process ki sehat pe rakho.

Khud try karo. Startup probe slow app ko pehli liveness se kaise bachati hai?

:::answer
Jab tak startup success na ho, liveness aur readiness wait karti hain. Slow process ko `/health` listen karne ka time milta hai. `failureThreshold` aur `periodSeconds` ka product wahi window hai. Startup ke bina pehli liveness fail restart kar deti hai, jabki app abhi boot kar rahi hoti hai.
:::

## Common mistakes

- `/health` mein database call rakh dena. Database down pe saare pods restart ho jaate hain, database theek nahi hota.
- "Abhi ready nahi" ko liveness se restart karna. Readiness `0/1` dikhati hai aur process ko jeene deti hai.
- Probe port Service ka `80` likh dena. Kubelet container ke port pe check karta hai, yahan `8080`.
- Readiness mein har dependency check karna. Ek dependency giri to saare pods endpoints se bahar, aur app poori band dikhegi, chahe kuch pods kaam kar sakte the.
- `failureThreshold: 1` aur chhota `periodSeconds`. Ek slow jawab CrashLoop bana deta hai.
- TCP probe se HTTP `500` pakadne ki ummeed. TCP sirf port open dekhta hai.

## Summary

- **Check.** Probe kubelet ka repeated check hai. `200` success hai. Timeout ya `500` fail hai.
- **Liveness.** Fail pe container restart hota hai. Ise sirf atki process pe rakho, dependency pe nahi.
- **Readiness.** Fail pe pod endpoints se hat ta hai. RESTARTS nahi badhte. Process zinda rehta hai.
- **Startup.** Slow boot ke dauran liveness wait karti hai. Window `failureThreshold` aur period se banti hai.
- **Path.** `/health` aur `/ready` alag sawal hain. Port container ka hota hai, Service ka nahi.

Agle chapter mein Horizontal Pod Autoscaler CPU request ke hisaab se replica count badlega.

## Practice

1. Ek app boot mein 90 second leti hai. Startup probe mein `periodSeconds: 3` hai. `failureThreshold` kam se kam kitna rakho, aur kyun thoda zyada rakhna behtar hai?

:::answer
Budget `failureThreshold` guna `periodSeconds` hota hai. 90 ko 3 se baanto to 30 aata hai, isliye threshold kam se kam 30 chahiye. Thoda zyada, jaise 40, rakho taaki slow din pe boot 100 second le le to bhi container na mare. Budget khatm hote hi kubelet container restart kar deta hai, chahe app bas taiyaar hone wali ho.
:::

2. Readiness mein `periodSeconds: 4` aur `failureThreshold: 2` hai. Pod kharab hone ke kitni der mein endpoints se bahar hoga, aur is setting ka khatra kya hai?

:::answer
Do lagatar fail chahiye, isliye pod lagbhag 4 se 8 second mein bahar hoga. Khatra flapping hai: ek slow jawab aur pod bahar, agla sahi jawab aur pod andar. Traffic baar-baar idhar-udhar hoga. Threshold 3 aur period 5 jaisi setting zyada stable rehti hai, keemat sirf kuch second ki der hai.
:::

## Interview Q&A

:::qa
Liveness aur readiness mein kya farq hai?
---
Liveness poochta hai ki process atka hai ya nahi; fail hone par kubelet container restart karta hai. Readiness poochta hai ki traffic bhejna theek hai ya nahi; fail hone par pod endpoints se bahar hota hai, process chalta rehta hai. `READY 0/1` aur `RESTARTS 0` readiness ki pehchan hai.
:::

:::qa
Liveness mein database kyun check nahi karna chahiye?
---
Database gira ho to restart use theek nahi karega, aur saare pods ek saath restart hone se dikkat aur badhegi. `/health` sirf yeh bataye ki yeh process jawab de sakta hai. Dependency ki haalat readiness mein rakho, woh bhi soch kar, taaki saare pods ek saath bahar na ho jayein.
:::

:::qa
Startup probe slow app ko kaise bachata hai?
---
Jab tak startup pass nahi hota, liveness aur readiness ruke rehte hain. Budget `failureThreshold` guna `periodSeconds` hai, jaise 30 guna 2 barabar 60 second. Bina startup ke pehla liveness check boot ke beech mein hi container restart kar deta hai.
:::

:::qa
`httpGet`, TCP, aur exec probe mein kya farq hai?
---
`httpGet` path aur port pe HTTP status padhta hai: `200` success, `500` fail. `tcpSocket` sirf port open dekhta hai, isliye `500` pakad nahi paata. `exec` container ke andar command chalata hai aur exit code `0` ko success maanta hai.
:::

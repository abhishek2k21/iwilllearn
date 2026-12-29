---
title: "Stateless services aur autoscaling"
slug: stateless-and-autoscale
section: system-design
description: "Session ko shared store mein rakho taaki koi bhi replica kisi bhi user ko serve kare, phir CPU, RPS ya queue depth par draining aur cooldown ke saath autoscale karo."
tags: ["stateless","session","autoscale"]
code: java
interview:
  prompt: "Pods crash and log users out, and a traffic spike queues requests. In 90 seconds: where does session state live, what signal scales the fleet, and what breaks next?"
  junior: "Turn on sticky sessions so users stay on their pod, then autoscale on CPU. More pods will fix both the logouts and the spike."
  senior: "Externalise sessions to a shared store or signed token so any pod serves any user; 2 million sessions at about 1 KB is roughly 2 GB in Redis, so keep values small with TTLs. At 500 RPS per pod, 3,000 RPS needs 6 pods plus headroom, scaled on RPS or queue age rather than CPU for I/O-bound work, with cooldowns against flapping and draining before scale-in kills a pod. Cap replicas by downstream limits: 10 new pods opening 50 database connections each add 500 against a 400-connection database, so count pods times pool size and use a pooler."
---

## Why it matters

Guest ki file ek hi clerk ki drawer mein ho, toh sirf wahi clerk use serve kar sakta hai. Ek server ki memory mein rakha login session bhi aisa hi hota hai.

File shared register mein rakho, toh koi bhi clerk guest ko serve kar sakta hai. Yahi stateless service hai; replicas bina logout kiye jode ya hataye ja sakte hain. Asli job mein yeh login sessions aur sale ya match par scale-out hone wali services mein dikhta hai.

## Definition

State matlab woh data jo server requests ke beech yaad rakhta hai, jaise "user 42 logged in hai." Session ek user ka state hota hai, jo browser ke cookie mein bheje session id se milta hai.

Stateless service apni memory mein per-user state nahi rakhti. State bahar rehta hai: Redis jaise shared store mein, ya client ke signed token mein. Phir koi bhi replica koi bhi request serve kar sakti hai.

Autoscaling matlab controller demand badhne par replicas jodta hai (scale-out) aur ghatne par hatata hai (scale-in), naape gaye signal par, set kiye minimum-maximum ke beech.

Chhota example: user pod-1 par login karta hai, agli request pod-2 par girti hai, aur pod-2 Redis se session padhkar normal jawab deta hai.

### Session kahan rahe: teen options

| Row | Local memory + sticky sessions | Shared store (Redis) | Signed token (JWT) |
| --- | --- | --- | --- |
| Kaise kaam karta hai | Session ek pod ki RAM mein; load balancer user ko usi pod se baandhta hai. | Cookie mein sirf opaque session id; har pod session Redis se padhti hai. | Token signed claims rakhta hai; har pod signature verify karti hai. |
| Kab use karein | Chhoti single-server apps, ya legacy apps jo abhi badli nahi ja sakti. | Zyadatar web apps, khaas taur par jab logout ya ban turant kaam karna chahiye. | Services ya regions ke beech APIs, jahan shared store ka hop mehenga padta hai. |
| Keemat ya risk | Load uneven rehta hai; naye pods ko purane users nahi milte; deploy ya crash par users logout ho jaate hain. | Har request par ek extra network hop; Redis critical dependency ban jaata hai. | Expiry se pehle revoke karna mushkil hai; chori hua token expiry tak chalta hai. |
| Failure par kya hota hai | Pod mare, toh uske sessions bhi mar jaate hain. | Redis down ho toh har authenticated request ruk sakti hai, jab tak replication aur failover na ho. | Fail hone wala store nahi hai, lekin signing key leak ho toh koi bhi user forge ho sakta hai. |

Kaunsa chunein? Shared store se shuru karo: session delete karte hi user turant logout ho jaata hai. Signed token tab chuno jab lookup bachana instant revocation se zyada important ho; expiry chhoti rakho.

### How it works

#### Session ko bahar rakhna

Login par pod-1 random session id banata hai, Redis mein `sess:<id>` 30 minute TTL ke saath rakhta hai, aur id `HttpOnly; Secure` cookie mein lautata hai. Cookie mein sirf id hoti hai. Agli request jis pod par gire, woh Redis padhkar jawab deti hai. Keemat har request par ek extra network hop hai, aam taur par kuch milliseconds se kam; apne setup mein naapo. Session chhota rakho: ids aur roles, poora cart nahi.

#### Sticky sessions ka jaal

Sticky sessions fix lagte hain, lekin jaal capacity ka hai: purane users purane pods se chipke rehte hain, isliye nayi pods sirf naye users ko serve karti hain aur purani overloaded rehti hain. Scale-in, deploy ya crash chipke sessions ko ab bhi maar deta hai. Stickiness legacy apps ke liye pul hai, scaling strategy nahi.

#### Autoscaling signals: CPU, RPS, queue depth

Har service ke liye ek hi signal sahi nahi hota. Woh signal chuno jo asli bottleneck ke sabse paas ho.

- **CPU utilization** compute-heavy kaam ke liye sahi hai, lekin I/O-bound services mein gumrah karta hai, jahan CPU low rehta hai aur requests jama hoti hain.
- **RPS ya per-pod in-flight requests** demand seedha naapta hai. Load-test se ek pod ki surakshit rate pata ho toh yeh CPU saturate hone se pehle react karta hai. Requests ki keemat bahut alag ho toh gumrah karta hai.
- **Queue depth ya sabse purane message ki umar** workers ke liye sahi hai. Sirf depth gumrah kar sakti hai: 1,000 chhote aur 1,000 dheeme jobs alag baat hai.
- **Latency (p95)** users mehsoos karte hain, lekin noisy aur der se aata hai, aur wajah dheemi downstream service ho sakti hai jise zyada pods aur zor se maarengi.

Ek aam formula target tracking hai: `desired = ceil(current × metric ÷ target)`. 60% target par 84% CPU wali chaar pods deti hain `ceil(4 × 84 ÷ 60) = ceil(5.6) = 6` pods. Scale-out tez karo, scale-in dheere, aur cooldown ya stabilization window rakho taaki fleet har metric ke hilne par upar-neeche na hoti rahe.

#### Cold start aur scale-in draining

Nayi pod turant capacity nahi hoti: start, JIT aur cache warm-up, aur connection pools ke baad hi woh poori speed par serve karti hai; yahi cold start hai. Ilaaj: minimum replicas aur spare headroom rakho, jaane-pehchane events se pehle capacity schedule karo, aur pod ko warm-up ke baad hi ready maano.

Scale-in drain kare, maare nahi. Load balancer pod ko rotation se hatata hai, phir pod ko termination signal aur sabse lambi request se bada grace period milta hai; chal raha kaam khatm karke woh band hoti hai. WebSockets ko shanti se band karo aur clients ko backoff se reconnect karne do, warna sab ek saath reconnect karenge.

### Failure modes aur unke ilaaj

Redis down ho toh healthy pods bhi authenticated requests fail karti hain. Ilaaj: zones ke beech replication, automatic failover, chhote timeouts; pehle tay karo fail closed ya degrade. Store error ko "logged in" mat maano.

Scale-out par thundering herd aa sakta hai: nayi pods thande caches ke saath ek saath database ya Redis par toot padti hain. Ilaaj: starts stagger karo, retries mein jitter jodo, pool cap rakho.

Autoscaling bottleneck hila sakta hai: dus nayi pods × 50 connections = 500, aur database 400 allow kare toh haal bigadta hai. Ilaaj: connections pods × pool size se gino, database ke saamne pooler rakho, maximum replicas downstream limit se tay karo.

Flapping paisa barbaad karta hai. Ilaaj: scale-out/scale-in thresholds alag rakho, scale-in par stabilization window rakho.

Hot ya bahut bada session ek Redis node ko overload kar sakta hai. Ilaaj: values chhoti rakho, har session par TTL rakho, users badhne par store shard ya cluster karo (consistent-hashing chapter mein seekhoge).

## Example

### Estimation: pods, queue aur session memory

Load test mein ek pod 500 RPS surakshit serve kare aur peak 3,000 RPS ho, toh `3,000 ÷ 500 = 6` pods chahiye, headroom ke saath.

Workers: 12,000 jobs, har worker 30 jobs/second, 100 seconds mein drain, toh `12,000 ÷ (30 × 100) = 4` workers. Naye jobs aate rahein toh arrival rate ki capacity bhi jodo.

Session memory: 2 million sessions × lagbhag 1 KB = lagbhag 2 GB Redis. Har session 5 KB ho toh lagbhag 10 GB; size session size tay karta hai.

### Code mein session routing

Yeh program teen pods ka model hai. Local session sirf pod-1 par hai; shared session ek map mein hai jise har pod padh sakti hai. Pehle guess karo: kaunsi requests 200 dengi?

```java SessionRoutingDemo.java run
import java.util.HashMap;
import java.util.Map;

// Local session serves on 1 pod; shared session serves on any pod.
public class SessionRoutingDemo {
    static Map<String, String> localPod1 = new HashMap<>();
    static Map<String, String> sharedStore = new HashMap<>();

    static int request(String pod, Map<String, String> store, String sid) {
        String user = store.get(sid);
        int status = user == null ? 401 : 200;
        System.out.println(pod + " -> " + status + (user == null ? "" : " user=" + user));
        return status;
    }

    public static void main(String[] args) {
        localPod1.put("sid-1", "42");   // login stored in pod-1 RAM
        sharedStore.put("sid-2", "42"); // login stored in Redis
        System.out.println("login on pod-1 done");
        request("pod-2 local", new HashMap<>(), "sid-1");
        request("pod-2 shared", sharedStore, "sid-2");
        System.out.println("pod-1 dies");
        request("pod-3 shared", sharedStore, "sid-2");
    }
}
```

**Expected output**

```output
login on pod-1 done
pod-2 local -> 401
pod-2 shared -> 200 user=42
pod-1 dies
pod-3 shared -> 200 user=42
```

Doosra program target-tracking formula aur estimation ka hisaab lagata hai. Output padhne se pehle har line guess karo.

```java AutoscaleDemo.java run
// Target tracking: desired = ceil(current x metric / target).
public class AutoscaleDemo {
    static int desired(int current, int metric, int target) {
        return (current * metric + target - 1) / target;
    }

    public static void main(String[] args) {
        System.out.println("4 pods cpu 84 target 60 -> " + desired(4, 84, 60));
        System.out.println("6 pods cpu 45 target 60 -> " + desired(6, 45, 60));
        int workers = (12000 + 30 * 100 - 1) / (30 * 100);
        System.out.println("backlog 12000 drain 100s -> " + workers + " workers");
        int pods = (3000 + 500 - 1) / 500;
        System.out.println("peak 3000 rps, 500 per pod -> " + pods + " pods");
    }
}
```

**Expected output**

```output
4 pods cpu 84 target 60 -> 6
6 pods cpu 45 target 60 -> 5
backlog 12000 drain 100s -> 4 workers
peak 3000 rps, 500 per pod -> 6 pods
```

## Dry run

`sid-1` sirf pod-1 ke local map mein hai, isliye pod-2 par 401. `sid-2` shared map mein hai, isliye pod-2 user 42 ke saath 200 deta hai; pod-1 marne ke baad bhi pod-3 200 deta hai.

Doosre program mein `desired(4, 84, 60) = ceil(5.6) = 6`, isliye do pods judti hain. `desired(6, 45, 60) = ceil(4.5) = 5`, lekin controller scale-in se pehle stabilization window ka wait karta hai. Queue line 12,000 ÷ 3,000 = 4 workers aur aakhri line 3,000 ÷ 500 = 6 pods deti hai, headroom se pehle.

## Common mistakes

- Sessions ko local memory mein rakhna aur sticky sessions ko scaling plan kehna.
- I/O-bound service ko sirf CPU par scale karna, jabki requests low CPU par jama hoti rehti hain.
- Cooldown ya stabilization window na rakhna, jisse fleet flap karti hai aur pods baar-baar cold-start hoti hain.
- Scale-in par bina drain kiye pods maar dena, jisse chal rahi requests aur logins gir jaate hain.
- Downstream limits, jaise database connections, check kiye bina maximum replicas set karna.
- Session mein bade objects rakhna, jisse shared store badhta hai aur har request unhe laane ki keemat deti hai.

## Summary

- **State pod ke bahar rakho.** Local memory wala session 1 pod par chalta hai; shared store ya signed token mein ho, toh koi bhi pod use serve kar sakti hai.
- **Sticky jaal hai, plan nahi.** Chipke users nayi pods par nahi ja sakte, aur deploys ya crashes unhe ab bhi logout kar dete hain.
- **Signal bottleneck ke paas chuno.** Compute ke liye CPU, demand ke liye RPS, workers ke liye queue depth ya sabse purane message ki umar.
- **Nayi pods turant nahi hoti, purani pods ko drain karna padta hai.** Cold start capacity ko der karta hai; scale-in pod ko rotation se hatakar chal raha kaam khatm karke hi band karta hai.
- **Bottleneck hil jaata hai.** Shared store aur database critical dependencies ban jaate hain; connections pods × pool size se gino aur replicas usi hisaab se cap karo.

Aage multi-region chapter poochta hai ki ek pod nahi, poora ek region chala jaaye toh kya hota hai.

## Practice

1. Ek service 60% target par 90% CPU ke saath 5 pods chala rahi hai. Target tracking kitni pods chahta hai? Baad mein wahi service usi target par 30% CPU ke saath 8 pods chala rahi hai. Formula kya deta hai, aur controller wait kyun kar sakta hai?

:::answer
`ceil(5 × 90 ÷ 60) = ceil(7.5) = 8` pods. Baad mein `ceil(8 × 30 ÷ 60) = ceil(4) = 4` pods, lekin scale-in aam taur par stabilization window ka wait karta hai, taaki thodi der ki girawat un pods ko na hataye jo ek minute baad phir chahiye hongi.
:::

2. Ek pod 400 RPS surakshit serve karti hai aur peak traffic 2,600 RPS hai. Headroom se pehle kitni pods chahiye? Har pod 40 database connections ka pool khole, toh kul kitne connections honge?

:::answer
`ceil(2,600 ÷ 400) = ceil(6.5) = 7` pods. Connections: `7 × 40 = 280`. Maximum replicas badhane se pehle yeh number database limit se milao.
:::

3. Ek worker queue mein 9,000 jobs hain. Har worker 15 jobs per second khatm karta hai, aur aap backlog ko 60 seconds mein drain karna chahte ho, bina naye arrivals ke. Kitne workers chahiye?

:::answer
Ek worker window mein `15 × 60 = 900` jobs khatm karta hai, isliye `9,000 ÷ 900 = 10` workers. Naye jobs aate rahein, toh arrival rate ke liye extra workers bhi chahiye.
:::

4. Aapki app ko banned user ko turant logout karna hai, aur traffic moderate hai. Shared store ya signed token, aur kyun?

:::answer
Shared store. Redis mein session delete karte hi agli request har pod par authentication fail karti hai. Signed token expiry tak valid rehta hai, jab tak aap denylist na jodo, jo store lookup wapas le aata hai.
:::

## Interview Q&A

:::qa
Service ko stateless kya banata hai, aur scaling ke liye yeh kyun important hai?
---
Say: "Stateless service apni memory mein per-user state nahi rakhti; sessions shared store ya signed token mein rehte hain. Phir koi bhi replica koi bhi request serve kar sakti hai, isliye replicas azaadi se jode ya hataye ja sakte hain. Yahi badli ja sakne wali khaasiyat autoscaling aur rolling deploys ko safe banati hai."
:::

:::qa
Sticky sessions jaal kyun hain?
---
Say: "Sticky sessions har user ko ek pod se baandh deti hain, isliye spike mein jodi gayi nayi pods purane users ko overloaded pods se nahi hata sakti. Load uneven ho jaata hai, aur deploy, crash ya scale-in chipke users ko ab bhi logout kar deta hai. Main stickiness ko sirf legacy apps ke liye temporary pul ki tarah use karta hoon."
:::

:::qa
Kaunsa autoscaling signal chunoge: CPU, RPS, ya queue depth?
---
Say: "Main woh signal chunta hoon jo bottleneck ke sabse paas ho: compute-heavy kaam ke liye CPU, jab ek pod ki surakshit rate pata ho toh RPS ya in-flight requests, aur workers ke liye queue depth ya sabse purane message ki umar. I/O-bound services mein akela CPU gumrah karta hai, jahan CPU low rehta hai aur requests jama hoti hain."
:::

:::qa
Scale-in ke time step by step kya hota hai?
---
Say: "Pehle load balancer pod ko rotation se hatata hai, taaki nayi requests na aayein. Phir pod ko termination signal aur chal rahi requests khatm karne ka grace period milta hai. Draining ke baad hi process band hota hai, isliye users ko dropped requests ya logouts nahi dikhte."
:::

:::qa
Sessions ko bahar rakhne se kaunsi nayi failure aati hai?
---
Say: "Shared store critical dependency ban jaata hai: Redis down ho, toh healthy pods bhi kisi ko authenticate nahi kar sakti. Main use zones ke beech failover ke saath replicate karta hoon, sessions ko TTL ke saath chhota rakhta hoon, aur pehle se tay karta hoon ki requests fail closed hongi ya degrade hongi."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [AWS EC2 Auto Scaling Policies](https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scale-based-on-demand.html)
2. [AWS ALB Target Connection Draining](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-target-groups.html#deregistration-delay)
3. [Redis Session Management](https://redis.io/docs/latest/develop/use-cases/session-store/)
4. [HTTP Cookies (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)
5. [Kubernetes Horizontal Pod Autoscaling](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)
6. [AWS Auto Scaling lifecycle hooks](https://docs.aws.amazon.com/autoscaling/ec2/userguide/lifecycle-hooks.html)
7. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
8. [PostgreSQL connection settings](https://www.postgresql.org/docs/current/runtime-config-connection.html)

---
title: Service discovery
slug: service-discovery
section: system-design
description: "Services ke liye reception board: stable naam se woh addresses jo abhi zinda hain — registry, heartbeat, health check aur purani cache ke jaal ke saath."
tags: [discovery, health, registry]
code: java
interview:
  prompt: "Instances deploy and die constantly, but callers keep hitting dead addresses. In 90 seconds: how do registration, health checks and caching decide how stale routing can be?"
  junior: "Put services behind DNS with a long TTL and update records on deploy. If an instance dies, clients will notice and pick another address quickly."
  senior: "Instances register and heartbeat; with 10-second beats, eviction after 3 misses and a 15-second client refresh, worst-case stale routing is about 45 seconds, so state that window honestly. Client-side discovery avoids an extra hop but every caller caches the list, while a server-side front keeps callers simple at the cost of that hop. Keep readiness checks shallow so a shared dependency outage does not empty the list, serve the last known list if the registry is unreachable, retry a different address on connection failure, and alarm if Eureka-style self-preservation masks real deaths."
---

## Why it matters

Reception board ki picture rakho: naam se poochho, board aaj ka room bata deta hai. Kal room badle, board badal jaata hai, aap naam se hi poochte ho. Services ko bhi aisa board chahiye, kyunki instances start, stop aur crash hote rehte hain — kal ka copy IP aaj band machine ki taraf ishara kar sakta hai.

Caller stable naam maangta hai, jaise `payments`; discovery abhi call lene wale addresses deti hai. Asli job mein yeh Kubernetes Services, Consul, Eureka aur load balancer target groups mein dikhta hai.

## Definition

**Service discovery** stable service naam ko un healthy instance addresses mein badalti hai jo abhi traffic le sakte hain. **Registry** yeh mapping rakhti hai. Instance start par register hota hai, chalte hue zinda hone ka saboot deta hai, aur rukne ya check fail karne par list se nikal jaata hai. Chhota example: `payments` ke chhe instances registered hain, do heartbeat band kar dein, toh agli tazi lookup bache hue chaar deti hai.

Discovery aur load balancing ek kaam nahi hai: discovery healthy list banati hai, load balancing usmein se ek address chunti hai. Interview ka asal sawaal yahi hai — list kiske paas hai, aur kitni tazi hai?

### How it works

### Register, heartbeat, expire

Start par instance apna address service naam ke neeche register karta hai, ya platform agent uske liye kar deta hai. Chalte hue woh lagataar **heartbeats** bhej kar apni lease renew karta hai; heartbeats time-to-live (TTL) se zyada ruk jaayein toh entry expire ho jaati hai. Saaf shutdown par woh turant deregister karta hai, achha ho toh pehle drain karke; crash par kuch nahi jaata, isliye expiry ya failed health check hi use hatata hai.

Timing ka hisaab lag sakta hai. Heartbeat har 10 second, eviction 3 missed beats par — heartbeat ke turant baad marne wala lagbhag 30 second mein pakda jaata hai. Caller ka 15-second refresh 15 aur jod sakta hai: sabse bura stale routing lagbhag 30 + 15 = 45 second, aam taur par kam. Chhote heartbeat jaldi pakadte hain, par registry load badhta hai aur blip ya lambe garbage-collection pause mein healthy instance bhi nikal sakta hai.

### Health check: zinda hona aur ready hona alag hai

Heartbeat sirf kehta hai process message bhej sakta hai. **Health check** parakhta hai ki woh kaam bhi kar sakta hai ya nahi. Do sawaal alag rakho: liveness ("process restart karun?") aur readiness ("abhi traffic bhejun?"). Warm-up karta ya drain hota instance readiness fail karke list se nikal jaaye, bina restart hue — yahi sahi hai.

Readiness check halka rakho. Har check shared database ko bhi parakhe, toh ek database outage har instance ko unready karke poori list khaali kar dega — aadhi failure poori ban jaayegi. Instance ko khud parakho; dependency ko caller ki failure handling par chhodo.

### Client-side aur server-side discovery

**Client-side discovery** mein caller registry se list leta hai, cache karta hai, aur instance khud chunta hai. Extra hop nahi hota aur smart picking ho sakti hai, par har caller ko discovery library, refresh loop aur sahi cache handling chahiye; do callers ke paas ek hi naam ki alag umar wali lists ho sakti hain.

**Server-side discovery** mein caller ek stable front ko bulata hai, jaise load balancer ya gateway, jo registry padh kar aage bhejta hai. Caller seedha rehta hai, par front ek extra hop hai jo khud fail ho sakta hai ya purani list rakh sakta hai. Live set dono mein ek hai; farq bas itna hai ki list kiske haath mein hai.

### Registry jo milengi: Eureka, Consul, etcd

**Eureka** (Netflix stack, Spring ke saath aam) availability ke liye bani hai: heartbeat se lease renew, client cache, peer replication. Uska **self-preservation** mode renewal rate dekhta hai; renewals bahut gir jaayein toh woh mass death ki jagah partition maan kar eviction rok deti hai. Registry khaali hone se bachti hai, par sach mein mare instances bhi list mein bane rehte hain.

**Consul** catalog aur agent-run health checks jodti hai, DNS aur HTTP discovery deti hai; servers Raft use karte hain, isliye writes ko quorum chahiye aur minority partition naye registrations aam taur par nahi le sakta. **etcd** Raft-backed store hai: instance TTL lease renew karta hai, lease expire hote hi key gayab aur watchers ko khabar. Seekh consistency ka chunav hai — availability-first registry partition mein purani ho sakti list deti hai; consensus-backed list ki sachchai bachati hai aur minority par writes rok sakti hai.

### DNS: woh cache jo aapke haath mein nahi

Plain DNS naam ko addresses se seedha aur har jagah jodta hai. Uski kamzori TTL cache hai — resolvers, operating systems aur kuch client libraries jawab cache karte hain, aur kuch stacks TTL se zyada der bhi rakh lete hain. 60-second TTL wala jawab instance ke marne se 5 second pehle cache hua ho, toh woh mara address lagbhag 55 second aur milta reh sakta hai. Chhota TTL yeh khidki ghatata hai par query load badhata hai, aur plain DNS mein health ka koi matlab nahi hota; Consul jaisi health-aware DNS woh upar se jodti hai.

### Jab registry ya network fail ho

Partition mein chunav hai: aakhri cached list chalao aur mare instances ka khatra lo, ya fail closed karke ho sakne wali calls bhi roko. Zyadaatar systems purani list, timeouts aur doosre address par retry chunte hain. Khaali list asal outage bhi ho sakti hai, toota health check bhi. Registry khud seed address ya platform configuration se milti hai; use usi ke andar dhoondhna gol chakkar hoga.

### Trade-offs

| Row | Client-side | Server-side (front) | DNS-based |
| --- | --- | --- | --- |
| List kiske paas | Har caller cache karta hai | Front rakhta hai | Resolvers aur clients jawab cache karte hain |
| Extra hop | Koi nahi | Ek, front se hokar | Resolution ke baad koi nahi |
| Caller ki mushkil | Discovery library aur refresh loop | Ek stable address par call | Bas naam resolve karo |
| Freshness par control | Aapka: refresh, watch, cache rules | Front ka refresh aur health handling | TTL, kuch had tak aapke haath se bahar |
| Aam galti | Purani per-caller caches aapas mein alag | Front fail ho ya uski list purani pad jaaye | Lamba TTL mare addresses ko zinda rakhta hai |

Kaunsa chunein? Client-side jab callers aapke hon aur latency ya smart picking maayne rakhe; server-side jab callers bahut ya alag-alag tarah ke hon; DNS jab saadgi jeete aur TTL wali puranapan chal sake, achha ho health-aware jawabon ke saath.

### Failure modes aur unke ilaaj

**Eviction ke baad purani cache.** Registry ne mara instance hata diya, caller phir bhi use bulata hai. Ilaaj: cache ki umar par seema, refresh ya watch updates, connection fail par doosra address try karo.

**Registry tak pahuncha na jaaye.** Ilaaj: aakhri list timeouts ke saath chalao, cache umar par alarm lagao, registry alag failure zones mein replicate karo.

**Self-preservation asal maut chhupa de.** Ilaaj: mode par alarm, threshold tune karo, partition wali baat galat nikle toh band karo.

**Gehra health check cascade.** Shared dependency ka outage list khaali kar deta hai. Ilaaj: halke readiness checks; liveness aur readiness alag rakho.

**Flapping instances.** Baari-baari pass-fail har list ko hilata rehta hai. Ilaaj: eviction ke liye lagataar failures aur wapas aane ke liye lagataar successes maango.

**DNS TTL puranapan.** Mare addresses resolver caches mein bache rehte hain. Ilaaj: munasib TTL, health-aware DNS, ek jawab par bharosa karne ki jagah doosra address retry karo.

## Example

### Estimation: detection aur refresh mil kar stale khidki hai

Registry wala rasta sabse bura lagbhag 45 second. DNS: 60-second TTL marne se 5 second pehle cache ho toh lagbhag 55 second purane jawab. Registry yahan isliye tez hai kyunki uske numbers chhote hain; 10-second DNS TTL tulna ulta kar dega, zyada queries ki keemat par.

Pehla program heartbeat expiry dikhata hai. Chhe instances ke aakhri heartbeat alag samay par aaye; samay 60 par 30-second TTL ke saath, output dekhne se pehle andaza lagao kitne zinda bache.

```java RegistryHeartbeatDemo.java run
// An instance stays listed while its last heartbeat is within the TTL.
public class RegistryHeartbeatDemo {
    public static void main(String[] args) {
        String[] names = {"pay-1", "pay-2", "pay-3", "pay-4", "pay-5", "pay-6"};
        int[] lastBeat = {50, 50, 20, 50, 0, 50};
        int now = 60;
        int ttlSeconds = 30;
        int live = 0;
        StringBuilder lookup = new StringBuilder();
        for (int i = 0; i < names.length; i++) {
            int age = now - lastBeat[i];
            boolean alive = age <= ttlSeconds;
            System.out.println(names[i] + ": heartbeat age=" + age
                + "s, listed=" + alive);
            if (alive) {
                live++;
                if (lookup.length() > 0) {
                    lookup.append(", ");
                }
                lookup.append(names[i]);
            }
        }
        System.out.println("live=" + live + " of " + names.length);
        System.out.println("lookup payments -> [" + lookup + "]");
    }
}
```

**Expected output** (haath se trace kiya; build is program ko chalata hai)

```output
pay-1: heartbeat age=10s, listed=true
pay-2: heartbeat age=10s, listed=true
pay-3: heartbeat age=40s, listed=false
pay-4: heartbeat age=10s, listed=true
pay-5: heartbeat age=60s, listed=false
pay-6: heartbeat age=10s, listed=true
live=4 of 6
lookup payments -> [pay-1, pay-2, pay-4, pay-6]
```

Doosra program estimation wali stale-khidki tulna ginata hai. Output se pehle andaza lagao kis raste ki khidki lambi hai.

```java StaleWindowDemo.java run
// Worst-case stale routing: detection time plus cache time.
public class StaleWindowDemo {
    public static void main(String[] args) {
        int heartbeatSeconds = 10;
        int missedBeatsToEvict = 3;
        int clientRefreshSeconds = 15;
        int detection = heartbeatSeconds * missedBeatsToEvict;
        int registryWorst = detection + clientRefreshSeconds;

        int dnsTtlSeconds = 60;
        int cachedAgeAtDeath = 5;
        int dnsStale = dnsTtlSeconds - cachedAgeAtDeath;

        System.out.println("registry detection=" + detection + "s");
        System.out.println("registry worst stale window=" + registryWorst + "s");
        System.out.println("dns stale window=" + dnsStale + "s");
        System.out.println("dns window longer by=" + (dnsStale - registryWorst) + "s");
    }
}
```

**Expected output** (haath se trace kiya; build is program ko chalata hai)

```output
registry detection=30s
registry worst stale window=45s
dns stale window=55s
dns window longer by=10s
```

## Dry run

Pehla program: samay 60 par umar 10, 10, 40, 10, 60, 10 hain. 30-second TTL ke saamne pay-3 aur pay-5 expire hote hain; 6 mein se 4 rehte hain. Umar TTL ke barabar ho toh bhi listed hai, kyunki test `age <= ttlSeconds` hai.

Doosra: detection 10 × 3 = 30, upar 15 refresh, kul 45; DNS 60 − 5 = 55, dus second lamba. Dono assumptions ke sabse bure haal hain, guarantee nahi.

## Common mistakes

- Instance ka IP hardcode kar dena kyunki testing mein chala tha, phir pehle redeploy par tootna.
- Lambe DNS TTL ko health check samajhna; TTL ka khatam hona samay ki baat hai, instance ke jawab dene ki nahi.
- Readiness check mein shared dependencies parakhna, jisse ek outage poori list khaali kar de.
- Registry list bina umar-seema ke cache karna, jisse eviction us caller tak kabhi pahunche hi nahi.
- Self-preservation ka matlab instances healthy hain samajhna; matlab hai renewals gadbad lag rahe hain aur eviction ruki hai.
- Khaali ya na milne wali registry par fail closed karna, jab purani list aur timeouts zyadaatar calls chala dete.

## Summary

- **Naam se zinda addresses.** Discovery stable naam ko abhi healthy instances mein badalti hai; load balancing phir ek chunti hai.
- **Heartbeat aur TTL detection ka samay tay karte hain.** 10-second beats ke 3 miss par eviction lagbhag 30 second mein pakadti hai, client refresh apni der aur jodta hai.
- **Client-side ya server-side matlab list kiske paas.** Extra hop nahi aur smart picking, ya seedhe callers aur ek achhe se chalaya front.
- **Registry partition ka bartav chunti hai.** Eureka jaisi availability self-preservation ke saath, ya Consul aur etcd mein Raft-backed sahi list.
- **Puranapan keemat hai, use baandho.** Cache umar ki seema, munasib DNS TTL, halke readiness checks, aur doosre address par retry.

Aage CAP chapter batata hai ki partition wala chunav — purani list ya roki gayi writes — taal nahi sakte, sirf chun sakte ho.

## Practice

1. Heartbeat har 5 second aata hai, eviction ke liye 4 missed beats chahiye, aur clients har 10 second refresh karte hain. Is model mein sabse buri stale khidki kitni hai, aur registry load pehle se zyada ho toh kaunsa hissa pehle ghataoge?

:::answer
Detection 5 × 4 = 20 second, upar 10 second tak client refresh, matlab lagbhag 30 second sabse bura. Registry load zyada ho toh pehle client refresh wala hissa ghatao, ya watch/push updates lao, kyunki heartbeat chhota karna har instance ka load badhata hai.
:::

2. 100 instances ke fleet ko har instance minute mein do baar renew karna chahiye, aur self-preservation expected renewals ke 85% se neeche chalu hoti hai. Ek minute mein sirf 150 renewals aaye. Kya self-preservation on hai, aur do mumkin wajahen kya hain?

:::answer
Expected renewals: 100 × 2 = 200 per minute; 85% matlab 170. Asal 150 usse neeche hai, isliye self-preservation on hai aur eviction ruki hai. Ya partition renewals rok raha hai, ya bahut instances sach mein mare — sirf renewals se farq pata nahi chalta.
:::

3. DNS jawab ka TTL 120 second hai aur woh instance ke marne se 90 second pehle cache hua tha. Woh cached jawab callers ko mare address par kitni der aur bhej sakta hai, aur TTL badle bina ek ilaaj batao.

:::answer
Lagbhag 120 − 90 = 30 second aur, agar caches TTL maanein toh. Ilaaj: connection fail par doosra address retry karo, health-aware DNS jawab rakho, ya callers ko umar-seema wali registry discovery par le jao.
:::

4. Partition mein ek caller 10 minute purani cached list chalata rehta hai aur doosra registry na milne par saari calls rok deta hai. Read-heavy internal service ke liye aam taur par kaunsa bartav surakshit hai, aur uske saath kaunsi chaukasi zaroori hai?

:::answer
Purani list chalana aam taur par surakshit hai; zyadaatar instances shayad zinda hain. Saath mein timeouts, doosre address par retry, aur cache umar par alarm zaroori hai.
:::

## Interview Q&A

:::qa
Client-side aur server-side service discovery mein farq kya hai?
---
Bolo: "Client-side mein caller registry se list le kar cache karta hai aur instance khud chunta hai — extra hop nahi, par har caller ko library aur tazi cache chahiye. Server-side mein caller stable front ko bulata hai jo registry padh kar aage bhejta hai. Live set ek hai; farq hai list kiske paas hai."
:::

:::qa
Mara instance list se kitni jaldi nikalta hai?
---
Bolo: "Heartbeat, TTL aur refresh se hisaab lagao: 10-second beats, 3 miss par eviction, 15-second refresh matlab lagbhag 30 second mein pakad aur 45 second sabse bura stale routing. Jaldi pakadne ki keemat registry load hai aur blip mein healthy instance nikalne ka khatra."
:::

:::qa
Eureka self-preservation kya hai aur kyun hai?
---
Bolo: "Eureka renewal rate dekhti hai. Renewals bahut gir jaayein toh woh mass death ki jagah partition maan kar eviction rok deti hai. Registry kaam karti rehti hai, par mare instances bhi list mein reh sakte hain — mode par alarm aur tuning dono chahiye."
:::

:::qa
Plain DNS service discovery ke liye kaafi kyun nahi?
---
Bolo: "DNS jawab TTL tak cache mein rehte hain, kabhi zyada bhi, aur plain DNS mein health ka matlab nahi hota. Marne se turant pehle cache hua 60-second TTL mara address lagbhag ek minute deta reh sakta hai. Chhota TTL query load badhata hai, isliye health-aware DNS ya asal registry jodte hain."
:::

:::qa
Registry na mile toh callers ko kya karna chahiye?
---
Bolo: "Aam taur par aakhri cached list se chalao, timeouts aur doosre address par retry ke saath, aur cache ki umar par alarm lagao. Fail closed karna registry ki dikkat ko poora outage bana deta hai. Apvaad tab hai jab purane instance ko bulana na bulane se bura ho — woh socha-samjha chunav hona chahiye."
:::

## Problems

Is course ke peeche ke official docs:

1. [Consul service discovery](https://developer.hashicorp.com/consul/docs/concepts/service-discovery)
2. [etcd leases](https://etcd.io/docs/latest/learning/api/#lease-api)
3. [Kubernetes Services](https://kubernetes.io/docs/concepts/services-networking/service/)
4. [Eureka wiki: self-preservation](https://github.com/Netflix/eureka/wiki/Server-Self-Preservation-Mode)
5. [DNS TTL (Cloudflare)](https://www.cloudflare.com/learning/dns/dns-records/dns-ttl/)
6. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
7. [ALB target group health checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html)
8. [Route 53 latency routing](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-latency.html)
9. [DNS (RFC 1035)](https://www.rfc-editor.org/rfc/rfc1035.html)
10. [HTTP semantics (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)

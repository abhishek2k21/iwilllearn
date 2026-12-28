---
title: "Load balancers"
slug: load-balancers
section: system-design
description: "L4 vs L7 routing, round-robin, least-connections aur consistent hashing, health-check damping, sticky sessions, draining, aur balancer ko khud redundant banana."
tags: ["load-balancer","round-robin","health-check"]
code: java
interview:
  prompt: "Your API runs on 20 stateless servers behind one address. In 90 seconds, choose L4 or L7, the routing algorithm, and what happens when a server dies mid-deploy."
  junior: "We will put a load balancer in front and use round-robin so all servers get equal requests. If one server goes down, the balancer will send traffic to the remaining servers."
  senior: "For an HTTP API I pick L7, because path and header routing enables canary releases, accepting parsing cost and TLS termination there. I use least-connections since request times vary, health checks with damping so a flapping server does not rejoin instantly, and connection draining on deploy. The balancer itself runs as a redundant pair, so it is not a single point of failure."
---

## Why it matters

Ek reception desk hai jiske paas khaali rooms ki list hai: har guest desk se poochta hai, aur desk har guest ko us room mein bhejta hai jo sach mein khaali hai. Load balancer servers ke liye wahi desk hai, aur servers woh rooms hain.

Balancer na ho toh clients ek server ka address hardcode kar lete hain; naye servers ka fayda kisi ko nahi milta, ek server marte hi sab toot jaata hai. Balancer ho toh clients ke paas ek stable address rehta hai, peeche servers judte, hat-te aur fail hote rehte hain. Interviewer routing ka chunav, health ki kahani, aur balancer ke khud marne par kya hoga, yahi chahta hai. Asli job mein yeh har stateless app tier ke saamne aur cluster ke andar services ke beech dikhta hai.

## Definition

Load balancer ek front door hai jo ek address par requests leta hai aur har request ko pool ke kisi healthy server ko bhejta hai, ek routing algorithm ke hisaab se.

Health checks tay karte hain pool mein kaun hai: balancer har server ko probe karta hai aur jo lagataar fail ho, use traffic bhejna band kar deta hai. Chhota example: 3 healthy servers par round-robin se 10 requests 4, 3, 3 mein bant-ti hain, kyunki pehle server ko ek extra milti hai.

### L4 vs L7: balancer kya dekh sakta hai

Layer 4 (L4) routing connection dekhti hai: source aur destination IP address aur port, TCP ya UDP par. Yeh andar ki HTTP request nahi padhti, isliye `/api` aur `/images` ko alag-alag nahi bhej sakti; lekin parsing ka kaam bhi kam karti hai aur TLS ko bina chhue server tak pass kar sakti hai.

Layer 7 (L7) routing HTTP request padhti hai: host, path, headers aur cookies. Isse path routing, canary release aur cookie stickiness mumkin hoti hai; keemat hai parsing ka kaam, aur aksar TLS wahi khatm hota hai. Koi bhi har setup mein seedha "tez" nahi hai; L7 zyada kaam karta hai, lekin backend connections pool karke kuch keemat wapas le aata hai.

### Server kaise chunein: teen algorithms, ek table

| Row | Round-robin | Least connections | Consistent hashing |
| --- | --- | --- | --- |
| Kaise chunta hai | Baari-baari agla healthy server; weighted mein bade ko zyada baari. | Sabse kam open connections wala healthy server; tie par pehla. | Key ko ring par hash karo; ring na badle toh wahi key wahi server par. |
| Kya balance karta hai | Request count, load nahi; mehngi requests phir bhi overload kar sakti hain. | Chal raha kaam; dheema server kam nayi requests paata hai. | Key ki ownership, load nahi; hot key phir bhi overload karti hai. |
| Kab use karein | Servers aur requests lagbhag barabar hon; simple default. | Request ki keemat ya server ki speed alag-alag ho, ya connections lambe chalte hon. | Locality zaroori ho: server par cache, ya key se bandha state. |
| Keemat ya pitfall | Sangharsh karte server ko health check hatane tak andha rehta hai. | Connection count keemat nahi hai: ek bhaari request dus halki par bhaari pad sakti hai, aur balancer replicas par counts purane ho sakte hain. | Server jodne par sirf lagbhag 1/(N+1) keys hilti hain, lekin skew ke liye virtual nodes chahiye (consistent-hashing chapter). |

Kaunsa chunein? Round-robin se shuru karo (servers alag hon toh weighted), request ki keemat badalti ho toh least connections par jao, aur consistent hashing tabhi jab wahi key wahi server par jaani hi chahiye.

### Health checks, flapping aur damping

Active health check har server ko schedule par probe karta hai, jaise har 5 second mein `GET /healthz`, 2 second timeout ke saath. Ek failure kuch saabit nahi karta — garbage-collection pause ya gira packet bhi wajah ho sakta hai — isliye lagataar results chahiye: 2 failed checks par bahar, 2 passed par wapas andar. Checks har 5 second mein shuru hon, timeout 2 second, threshold 2 ho, toh mara server lagbhag 7 se 12 second mein pakda jaata hai. Jaldi pakadne ka matlab hai zyada probe traffic aur jhoothe alarm; yeh trade-off aapko tay karna hai.

Flapping matlab server pass-fail karke pool mein baar-baar aaye-jaaye. Har flip load hilata hai, connections todta hai, aur bache servers ko overload kar sakta hai, jinke checks phir fail hone lagte hain. Ilaaj damping hai: lagataar-result thresholds (hysteresis), har state mein kam-se-kam samay, aur slow start, jismein lautne wale server ka hissa dheere-dheere badhta hai. Passive checks bhi madad karte hain: asli request errors probes ke beech server ko bahar kar sakte hain.

### Sticky sessions aur connection draining

Sticky sessions client ko ek server par pin kar dete hain, cookie se ya source IP hash karke. Yeh tab kaam aata hai jab session state sirf us server ki memory mein ho. Keemat asli hai: load barabar nahi rehta, source-IP stickiness ek NAT ke peeche sabko ek server par daal deti hai, aur us server ko hatana pinned sessions tod deta hai. Aam ilaaj hai zaroorat hi khatm karna: sessions shared store ya signed token mein rakho, stickiness sirf kuch samay ki baisakhi rakho.

Connection draining server ke sharaafat se jaane ka tareeka hai: balancer nayi requests band karta hai, chal rahi khatm hone deta hai, tab band karta hai — timeout ke baad bache connections kaat diye jaate hain. Draining chhoda toh har deploy par live requests girti hain. Lambe connections (WebSockets) ke liye lamba drain timeout aur khud reconnect karte clients chahiye.

### Failure modes aur unke ilaaj

Balancer akela ho toh woh khud single point of failure hai. Ilaaj: jodi chalao — active-passive, jismein standby virtual IP sambhal leta hai jab active heartbeat ka jawab band kar de; ya active-active, jismein DNS ya anycast clients ko kai balancers par faila deta hai. Failover muft ya turant nahi hota: chal rahe connections aam taur par girte hain aur reconnect karna padta hai, DNS jawab clients cache kar lete hain, aur galat tune ki jodi split-brain kar sakti hai, dono khud ko active samajhne lagte hain.

Saare backends unhealthy hona policy ka chunav hai, crash nahi: fail closed karke 503 do, ya fail open karke traffic bhej do, kahin checks hi galat na hon. Retries failure badha dete hain: balancer aur client dono retry karein toh ek dheema server baakiyon par load guna kar sakta hai; cap rakho, sirf idempotent requests retry karo, backoff jodo. Lautta server poora hissa aur thande caches jhelkar dab sakta hai; slow start yahi theek karta hai. Servers ko availability zones mein failao, taaki ek zone girne se pool sirf chhota ho, khaali na ho.

## Example

### Estimation: ek failure ki gunjaish

Traffic 9,000 requests per second hai, har server surakshit 4,000 sambhalta hai. Teen servers par 3,000-3,000, safe capacity ka 75%. Ek mar jaaye toh bache do par 4,500-4,500 — safe 4,000 se upar, queues tabhi badhengi jab sabse kam chal sakti hain. Chaar servers par 2,250-2,250, ek marne ke baad teen par 3,000-3,000, wapas 75%. Woh extra server N+1 rule hai: ek server khona bhi fit ho. Little's law se concurrency: 9,000 × 0.2 second latency = lagbhag 1,800 chal rahi requests; least connections yahi gin raha hai.

### Code mein round-robin aur least connections

Yeh program A, B, C servers par 10 requests bhejta hai, phir open counts 5, 2, 2 par least connections poochta hai. Output padhne se pehle counts aur pick guess karo.

```java LoadBalancerDemo.java run
import java.util.Arrays;

// Round-robin cycles evenly; least connections picks the quietest server.
public class LoadBalancerDemo {
    public static void main(String[] args) {
        String[] servers = {"A", "B", "C"};
        int[] counts = new int[3];
        StringBuilder sequence = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            int pick = i % servers.length; // round-robin
            counts[pick]++;
            sequence.append(servers[pick]).append(' ');
        }
        System.out.println("round robin: " + sequence.toString().trim());
        System.out.println("counts A B C: " + counts[0] + " " + counts[1] + " " + counts[2]);

        int[] open = {5, 2, 2}; // in-flight requests per server
        int quietest = 0;
        for (int i = 1; i < open.length; i++) {
            if (open[i] < open[quietest]) quietest = i; // ties keep the first
        }
        System.out.println("least connections open " + Arrays.toString(open)
                + " -> " + servers[quietest]);
    }
}
```

**Expected output**

```output
round robin: A B C A B C A B C A
counts A B C: 4 3 3
least connections open [5, 2, 2] -> B
```

Doosra program damping aur draining dikhata hai. Server B ko 8 baar probe kiya jaata hai; woh 2 lagataar failures ke baad hi bahar hota hai aur 2 lagataar passes ke baad hi laut-ta hai. Phir server C drain hota hai: nayi requests zero, chal rahi khatm hoti hain.

```java HealthDampingDemo.java run
// Damping: 2 consecutive fails to leave, 2 consecutive passes to return.
public class HealthDampingDemo {
    public static void main(String[] args) {
        boolean[] pass = {false, true, false, false, true, true, false, false};
        boolean inPool = true;
        int fails = 0, passes = 0;
        for (int i = 0; i < pass.length; i++) {
            if (pass[i]) { passes++; fails = 0; }
            else { fails++; passes = 0; }
            if (inPool && fails >= 2) inPool = false;
            if (!inPool && passes >= 2) inPool = true;
            System.out.println("check " + (i + 1) + (pass[i] ? " PASS" : " FAIL")
                    + " -> " + (inPool ? "IN" : "OUT"));
        }
        int inFlight = 3; // server C is draining
        for (int tick = 1; inFlight > 0; tick++) {
            inFlight--; // one request finishes; none arrive
            System.out.println("drain tick " + tick + ": new=0 left=" + inFlight);
        }
    }
}
```

**Expected output**

```output
check 1 FAIL -> IN
check 2 PASS -> IN
check 3 FAIL -> IN
check 4 FAIL -> OUT
check 5 PASS -> OUT
check 6 PASS -> IN
check 7 FAIL -> IN
check 8 FAIL -> OUT
drain tick 1: new=0 left=2
drain tick 2: new=0 left=1
drain tick 3: new=0 left=0
```

## Dry run

Pehle program mein request `i` server `i % 3` par jaati hai, isliye sequence A B C dohraati hai aur dasvi request phir A par aati hai. Counts 4, 3, 3 par rukte hain: 10 requests aur 3 servers mein ek ko remainder lena hi hai, aur round-robin woh pehle ko deta hai. Least connections phir open counts 5, 2, 2 scan karta hai: B aur C 2 par tie hain, aur scan pick ko sirf sakhti se chhote count par badalta hai, isliye tie ka pehla, B, jeet-ta hai.

Doosre program mein B fail, pass, fail hota hai — do failures lagataar nahi, isliye check 3 tak IN rehta hai; damping ek-ek jhatka sokh leti hai. Checks 3 aur 4 lagataar fail hain, B check 4 par OUT hota hai. Check 5 ka ek pass kaafi nahi; check 6 ka doosra pass use IN laata hai. Checks 7 aur 8 lagataar fail, woh phir bahar. Draining mein C nayi requests zero leta hai, 3 chal rahi har tick ek khatm hoti hain, tick 3 par 0.

## Common mistakes

- Ek balancer, koi standby nahi: pool redundant hai, front door nahi.
- Health check itna halka endpoint ki database connection mare hone par bhi 200 de — ya itna gehra ki ek dheemi dependency saare servers ek saath bahar kar de.
- Ek failed check par server hatana, taaki ek pause use flap karke bahar kare aur uska load baakiyon ko kuchal de.
- Memory wale state ko chhupane ke liye sticky sessions, phir us server ko drain ya deploy na kar paana.
- Pool ko aam din ke hisaab se size karna, bina gunjaish ke, taaki ek maut bache servers ko overload kar de.
- Balancer aur client dono par bina cap ke retry, outage mein load guna karna.

## Summary

- **Ek address, kai servers.** Clients ke paas ek front door rehta hai; peeche ka pool aaram se badalta hai.
- **L4 connections dekhta hai, L7 requests.** L4 IP aur port par route karta hai aur TLS pass kar sakta hai; L7 host, path, headers aur cookies par route karta hai, har request par zyada kaam karke.
- **Jo balance karna hai, usi se chuno.** Round-robin count balance karta hai (3 par 10 matlab 4, 3, 3), least connections chal raha kaam (open 5, 2, 2 par B), consistent hashing key ki ownership.
- **Health ko damping chahiye.** Lagataar thresholds, slow start aur draining flapping aur giri requests rokte hain; pakadne mein seconds lagte hain, zero samay nahi.
- **Balancer SPOF nahi hona chahiye.** Active-passive jodi ya active-active DNS/anycast, N+1 capacity aur capped retries ek failure ko har failure banne se rokte hain.

Agla chapter edge-and-gateway hai, jo us front door par routing, auth aur limits rakhta hai.

## Practice

1. Round-robin 4 healthy servers par 14 requests bhejta hai, pehle server se shuru karke. Counts kya honge, aur extra requests kin servers ko milengi?

:::answer
14 = 4 × 3 + 2, isliye do servers ko ek-ek extra milta hai: counts 4, 4, 3, 3 hain. Extras cycle ke pehle do servers ko milte hain, kyunki requests 13 aur 14 unhi par aati hain.
:::

2. Least connections ko open counts A=7, B=7, C=3, D=3 dikhte hain. Kaunsa server chuna jaayega, aur D kyun nahi?

:::answer
C chuna jaayega: 3 sabse chhota count hai, aur C use rakhne wala pehla server hai. D bhi 3 par tie hai, lekin tie par pehle wala rehta hai; C ka count badhne par D ko baad ki request milegi.
:::

3. Traffic 12,000 requests per second hai aur har server surakshit roop se 3,000 sambhalta hai. Ek server khone ke baad bhi pool fit ho, iske liye kitne servers chahiye?

:::answer
Ek maut ke baad bache servers ko 12,000 sambhalna hai, 3,000-3,000 par, isliye 4 bache servers chahiye, matlab kul 5 servers. Aam taur par har ek par 12,000 / 5 = 2,400 aayega; ek marne ke baad har bache par 3,000, bilkul safe limit par.
:::

4. Ek server ke checks PASS, FAIL, PASS, FAIL, FAIL aate hain, thresholds bahar ke liye 2 aur lautne ke liye 2 hain. Woh pool kab chhodta hai?

:::answer
Paanchve check par. Badalte results 2 lagataar failures tak tabhi pahunchte hain jab checks 4 aur 5 peeche-peeche fail hote hain; damping use pehle ke jhatkon mein andar rakhti hai.
:::

## Interview Q&A

:::qa
L4 ya L7 load balancer: kaunsa chunoge?
---
Say: "L4 IP aur port par route karta hai, isliye simple hai, parsing kam karta hai aur TLS pass kar sakta hai, lekin HTTP path nahi dekh sakta. L7 host, path, headers aur cookies padhta hai, isliye path routing aur canary kar sakta hai, har request par zyada keemat par. HTTP APIs ko woh routing chahiye toh main L7 chunta hoon, aur raw TCP ya backend ko khud TLS khatm karna ho toh L4."
:::

:::qa
Round-robin ya least connections?
---
Say: "Round-robin request count balance karta hai, jo servers aur requests ek jaise hon toh theek hai, aur weighted round-robin alag-alag servers sambhal leta hai. Least connections chal raha kaam balance karta hai, isliye request ki keemat badle ya server dheema ho toh woh react karta hai. Uski kamzori hai ki connection count keemat nahi hai, aur balancer replicas par counts purane ho sakte hain."
:::

:::qa
Health checks flapping kaise rokte hain?
---
Say: "Main lagataar results maangta hoon: do failed checks par bahar, do passes par wapas, taaki ek pause ya gira packet kuch na badle. Lautne wale server ko slow start bhi milta hai, caches garam hote hue uska hissa badhta hai. Pakadne mein kuch seconds lagte hain, aur main woh number bolta hoon, turant hone ka dikhawa nahi karta."
:::

:::qa
Sticky sessions trade-off kyun hain?
---
Say: "Stickiness client ko us server par rakhti hai jiske paas uska memory wala session hai, lekin load bigaadti hai aur us server ko drain ya deploy karna mushkil karti hai. Source-IP stickiness aur buri hai, kyunki ek NAT ke peeche sab ek server par aa jaate hain. Main shared session store ya signed tokens pasand karta hoon, taaki koi bhi server koi bhi request le sake."
:::

:::qa
Kya load balancer khud single point of failure nahi hai?
---
Say: "Akela hai, isliye main jodi chalata hoon: active-passive virtual IP ke saath jise standby sambhal le, ya DNS ya anycast ke peeche active-active. Failover par chal rahe connections phir bhi girte hain aur DNS jawab cache hote hain, isliye clients ko reconnect karna padta hai. Main pool ko N+1 bhi size karta hoon, taaki backend khona bache servers ko overload na kare."
:::

## Problems

Is course ke peeche ke official docs:

1. [Elastic Load Balancing](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
2. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
3. [HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
4. [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [Redis client-side caching](https://redis.io/docs/latest/develop/use/client-side-caching/)

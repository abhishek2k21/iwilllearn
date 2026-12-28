---
title: "Leader election"
slug: leader-election
section: system-design
description: "Majority vote aur lease se ek writer chuna jaata hai, aur monotonic fencing token purane leader ko likhne se rokta hai."
tags: ["lease", "election", "split-brain", "fencing"]
code: java
interview:
  prompt: "Only one node may run the billing job, but the leader froze in a long GC pause. In 90 seconds: how do you elect a replacement without two leaders writing?"
  junior: "Nodes can heartbeat the leader and elect a new one if it stops responding. The old leader will notice it lost leadership when it wakes up and stop running the job."
  senior: "Majority voting elects at most one leader per term, 2 of 3 or 3 of 5 nodes, and a lease bounds how long it may lead without renewal, renewed well inside expiry such as every 3 seconds for a 10-second lease. The GC-pause trap is that the old leader wakes believing it still leads, so every write carries a monotonic fencing token: storage that has seen token 42 rejects the stale leader's token 41. The price is availability, since a minority partition gets no leader by design."
---

## Why it matters

Ek microphone aur teen speakers samjho. Bolna sirf usi ko chahiye jiske haath mein mic hai; do log mic utha lein toh do speech ek saath sunegi. Tasveer sahi hai: kai machines reads de sakti hain, par ek kaam — primary copy likhna, raat ki billing — sirf ek ko karna chahiye.

Election na ho toh primary crash par writer nahi bachega; cron job do jagah chale toh do writer banenge. Interviewer poochta hai leader kaise chunte ho *aur* purane ko likhne se kaise rokte ho. Asli job: database primary, job scheduler, etcd/ZooKeeper metadata service.

## Definition

**Leader election** matlab ek node, **leader**, ko woh kaam dena jo baaki ek saath nahi kar sakte. Baaki nodes **followers** hain. **Lease** matlab expiry ke saath leadership: renew karo, warna leadership kisi aur ko ja sakti hai. **Fencing token** har naye leader ke saath badhta hai; storage sabse bada accept kiya token yaad rakh kar chhote reject karta hai.

Is chapter ka golden rule yaad rakho: **timeout sirf shak kar sakta hai ki leader mar gaya, par purane leader ko likhne se sirf storage par laga fencing rokta hai.**

Chhota example: A token 41 se leader hai, freeze ho jaata hai, lease expire hoti hai, B token 42 se elect hokar likhta hai. A jaag kar 41 se likhta hai; storage 42 dekh chuka hai, write reject.

### How it works

### Election ko majority chahiye

`consensus-quorum` chapter ki voting math yahan tay karti hai ki leader kaun ban sakta hai. 3-node cluster mein majority `3/2 + 1 = 2` hai (integer division); 5-node mein 3. Candidate ko majority ke vote chahiye, isliye ek term mein do candidate nahi jeet sakte: do majority kam se kam ek node par overlap karti hain, aur woh node ek term mein ek hi vote deta hai.

Partition mein sirf majority side elect kar sakta hai; minority ko leadership chhodni padegi — ek hi leader ki keemat, `cap` wala CP choice. Even size bekaar hai: 4 nodes ko 3 vote chahiye, fault tolerance 3 nodes jitni (ek failure), isliye cluster odd size ke hote hain.

### Heartbeat, timeout, lease — teen alag cheezein

**Heartbeat** sirf ping hai: "maine jawab diya." **Timeout** andaaza hai: "X second se jawab nahi, shayad mar gaya." Khamoshi se crash aur slow mein farak nahi pata — garbage-collection (GC) pause, atki disk, delayed network, sab crash jaise dikhte hain. Isliye timeout akela safety ke liye kaafi nahi.

**Lease** is andaaze ko deadline wala contract bana deta hai: expiry se pehle renew karo, warna lease khatam hone par followers naya leader elect kar sakte hain. Chhoti lease tez failover deti hai par chhota GC pause bhi bekaar election kara deta hai; lambi stable hai par crash par leader der se milta hai. 10-second lease har 3 second mein renew ho toh crash lagbhag 3 se 10 second mein pakda jaata hai, election ka time uske upar.

### GC-pause wala jaal aur fencing token

Yahi failure seedhi lease ko todta hai. A ke paas second 10 tak lease hai. Second 8 par A GC pause mein freeze hota hai. Lease expire hoti hai, B bade token se elect hokar likhta hai. Second 14 par A jaagta hai, use lagta hai time guzra hi nahi, aur khud ko leader samajh kar likh deta hai. Do leaders ne likh diya: **split brain**.

Likhne se pehle "kya main ab bhi leader hoon?" check bhi nahi bachaata, kyunki pause check aur write ke beech aa sakta hai. Ilaj fencing token hai, jo har write par storage khud check karta hai:

```text
A leader, token 41 ---- GC pause ---- lease expire
B elect, token 42 -> write(42) accepted, storage 42 yaad rakhta hai
A jaaga, khud ko leader samjha -> write(41) REJECTED (41 < 42)
```

Token **monotonic** hona chahiye: har naye leader ko sabse bada token mile. Raft term, etcd revision, ya ZooKeeper sequential suffix — teeno chalenge, consensus inhe order karta hai. Ek leader ek token se kai baar likhta hai, isliye storage barabar token accept aur chhota reject karta hai.

Ek limit: fencing purana write tabhi rokta hai jab storage naya token dekh chuka ho; A ka write B ke pehle write se pehle pahunche toh storage ko pata hi nahi ki A purana hai. Jahan itna bhi nahi chalega, wahan write ko consensus se guzarna padega, jaise Raft log replication mein.

### etcd aur ZooKeeper kaise karte hain

Dono consensus par hain, isliye "leader kaun hai?" ka jawab bhi majority se tay hota hai.

**ZooKeeper** mein har candidate **ephemeral sequential node** banata hai — ephemeral matlab session khatam hote hi ZooKeeper use delete kar deta hai, sequential matlab naam ke peeche badhta number judta hai. Sabse chhota number leader hai. Har follower sirf apne se pehle wale node ko watch karta hai, isliye leader ka node gayab ho toh poori bheed nahi, ek follower jaagta hai. Node session *timeout* par gayab hota hai, crash hote hi nahi.

**etcd** mein leader key TTL (time to live) wali **lease** se judi hoti hai aur keepalive se renew hoti hai. Renewals rukein toh expiry key delete kar deti hai, watchers race karte hain. Key ki creation revision badhti rehti hai, isliye woh fencing token bhi ban sakti hai.

| Sawaal | Sirf timeout | Sirf lease | Lease + fencing token |
| --- | --- | --- | --- |
| Kya hai | Ping ruke toh elect karo | Renew na ho toh leadership expire | Lease, aur storage badhta token check karta hai |
| Purana leader likhega? | Haan, agar woh sirf slow tha | Haan, lambe pause ke baad | Nahi, jab storage naya token dekh chuka ho |
| Failover speed | Tez, aksar zyada jaldi | Lease ki lambai tak bandha | Lease ki lambai tak bandha |
| Common pitfall | Slow bilkul dead jaisa dikhta hai | GC pause lease se lamba nikal jaata hai | Token diya, par storage check hi nahi karta |

Correctness ke liye — paisa, primary write — lease + fencing, ya poora consensus chuno. Seedha timeout sirf bekaar duplicates ke liye theek hai, jaise do nodes ka ek reminder email bhejna.

### Failure modes

- **Split brain.** Partition ya pause se do nodes khud ko leader samajh lete hain. Majority voting ek term mein do *elected* leader rokta hai; fencing purane ke write ko storage tak pahunchne se rokta hai.
- **Lease expiry se lamba GC pause.** Upar wala purana-leader write. Ilaj: storage par fencing token check, aur leader ka monotonic clock se expiry se pehle khud ruk jaana — madad karta hai, par akela kabhi kaafi nahi.
- **Clock skew.** Wall clocks par expiry alag dikhegi. Expiry coordination service ke paas rakho; duration monotonic clock se naapo.
- **Flapping.** Chhoti lease har hiccup par naya leader elect karati hai. Lease ke andar renew karo (10-second par har 3 second), asal pause dekh kar margin rakho.
- **Minority partition mein leader nahi.** Yeh design hai, bug nahi: doosra raasta do leader hai. Kaam dono side chalna hi chahiye toh aage wala `crdts` chapter dekho.
- **Downstream par fencing check hi nahi.** Jo token koi check na kare, woh kuch nahi bachaata. Wahan idempotency key use karo (`idempotency` chapter), taaki duplicate action be-nuksaan ho.

## Example

Pehle fencing check. Andaaza lagao kaun se write lagenge: A token 41 se, B 42 se, phir purana A 41 se, phir B 42 se.

```java FencingStore.java run
public class FencingStore {
    static long highestToken = 0;
    static String value = "(empty)";

    // Storage accepts a write only if its token is not older than the newest seen.
    static void write(String node, long token, String newValue) {
        if (token < highestToken) {
            System.out.println(node + " token " + token
                    + " REJECTED, store already saw " + highestToken);
            return;
        }
        highestToken = token;
        value = newValue;
        System.out.println(node + " token " + token + " accepted, value=" + value);
    }

    public static void main(String[] args) {
        write("A", 41, "balance=900");          // A is leader
        write("B", 42, "balance=850");          // B elected after A's lease expired
        write("A", 41, "balance=900 (stale)");  // A wakes from its pause
        write("B", 42, "balance=800");          // same leader, same token: fine
        System.out.println("final value=" + value);
    }
}
```

**Expected output**

```output
A token 41 accepted, value=balance=900
B token 42 accepted, value=balance=850
A token 41 REJECTED, store already saw 42
B token 42 accepted, value=balance=800
final value=balance=800
```

Line by line: `highestToken` storage ki yaad hai ki sabse naya leader kaun sa dekha. `if` hi poora fence hai — chhota token, write reject. Barabar token chal jaata hai, kyunki ek leader ek term mein kai baar likhta hai. (Output haath se trace kiye gaye hain; logic chhota hai.)

Doosra, partition mein elect kaun kar sakta hai. 3-node cluster `[A]` aur `[B, C]` mein bant jaata hai.

```java QuorumElection.java run
public class QuorumElection {
    static boolean canElect(int reachable, int total) {
        return reachable >= total / 2 + 1; // a majority must be reachable
    }

    public static void main(String[] args) {
        System.out.println("3 nodes, majority=" + (3 / 2 + 1));
        System.out.println("partition [A] can elect: " + canElect(1, 3));
        System.out.println("partition [B,C] can elect: " + canElect(2, 3));
        System.out.println("5 nodes, majority=" + (5 / 2 + 1));
        System.out.println("partition of 2 can elect: " + canElect(2, 5));
        System.out.println("partition of 3 can elect: " + canElect(3, 5));
    }
}
```

**Expected output**

```output
3 nodes, majority=2
partition [A] can elect: false
partition [B,C] can elect: true
5 nodes, majority=3
partition of 2 can elect: false
partition of 3 can elect: true
```

## Dry run

`FencingStore` mein A ka pehla write `highestToken` ko 41 kar deta hai. B ka write use 42 kar deta hai. A ka purana write ab `41 < 42` check par fail hota hai aur kuch nahi badalta — split brain A ke dimaag mein hua, data tak kabhi pahuncha hi nahi. B ka doosra write 42 ke saath phir pass hota hai, aur final value B ki `balance=800` hai.

`QuorumElection` mein `3 / 2 + 1 = 2` aur `5 / 2 + 1 = 3` hai. Akela A khud ko elect nahi kar sakta, isliye healthy minority leader bhi hatega. Agla leader sirf `[B, C]` bana sakta hai, A se bade token ke saath — yahi fence ko kaam karata hai.

## Common mistakes

- **Sirf missed heartbeat par elect karna.** Slow aur dead ek jaise dikhte hain; do leader ban jaayenge. Majority voting aur lease use karo.
- **Lease ko hi safety samajh lena.** Lease se lamba pause purane leader ko zinda kar deta hai. Fencing token lagao, storage se check karao.
- **Token dena par check koi na kare.** Check usi resource ke andar hona chahiye jiski hifazat hai, write ke saath atomically.
- **Even-size cluster.** 4 nodes bhi ek hi failure jhelte hain jaise 3, par vote 2 ki jagah 3 chahiye. 3 ya 5 rakho.
- **Lease zyada chhoti.** Har GC pause election ban jaata hai. Lease asal pause aur network delay dekh kar margin ke saath rakho.
- **Minority ki unavailability ko bug samajh kar theek karna.** Dono side ko lead karne dena split brain hi hai, bas extra steps ke saath.

## Summary

- Leader election ek node ko woh kaam deta hai jo sirf ek kar sakta hai; followers intezaar karte hain, aur lease bina renewal ke leadership ki hadd bandhti hai.
- Candidate ko majority (`floor(N/2) + 1`) chahiye, isliye partition mein sirf majority side elect kar sakta hai, aur even-size cluster ek node bekaar karta hai.
- Timeout sirf maut ka shak karta hai — slow aur dead mein farak pata nahi chalta — isliye timeout akela ek writer ki guarantee kabhi nahi de sakta.
- Lease se lamba GC pause purana leader bana deta hai; monotonic fencing token, jo storage har write par check karta hai, uske write reject kar deta hai.
- ZooKeeper ephemeral sequential node use karta hai (sabse chhota leader, apne se pehle wale ko watch karo); etcd leader key ko lease se jodta hai jo expiry par use delete kar deti hai.

Agla `bloom-filters`: "likh kaun sakta hai?" se "kya yeh item set mein pakka nahi hai?"

## Practice

1. 5-node cluster 2 aur 3 ke side mein bant jaata hai, aur purana leader 2 wale side par hai. Leader kaun elect kar sakta hai, aur purane leader ko kya karna hoga?

:::answer
5 ki majority `5 / 2 + 1 = 3` hai, isliye sirf 3 wala side elect kar sakta hai. Purana leader majority se renew nahi kar sakta; lease expire hote hi use hatna hoga, chahe healthy ho. Uska token naye leader se purana hai, isliye storage uske write reject karega.
:::

2. Lease 15 second ki hai aur leader har 5 second mein renew karta hai. Leader crash ho jaata hai. Followers lagbhag kitni der mein elect kar sakenge, best aur worst case mein?

:::answer
Worst case: renew ke turant baad crash hua, toh poore 15 second bache hain. Best case: renew due hone se just pehle crash hua, aakhri renew ke lagbhag 10 second baad, toh lagbhag 5 second bache hain. Election ka time is intezaar ke upar alag lagega.
:::

3. Storage token 17 aur phir 19 wale write accept kar chuka hai. Ab token 18, 19, aur 20 wale write isi order mein aate hain. Kaun se accept honge?

:::answer
Token 18 reject hoga, kyunki storage 19 dekh chuka hai aur `18 < 19` hai. Token 19 accept hoga — wahi leader dobara likh raha hai. Token 20 accept hokar naya sabse bada ban jaayega, isliye uske baad 19 ya usse chhota token wala har write reject hoga.
:::

4. Leader ki lease 10 second ki hai. Woh GC pause mein 25 second freeze hota hai, phir jaag kar likhne se pehle coordination service se check karta hai: "kya main ab bhi leader hoon?" Kya yeh check kaafi hai? Kyun, ya kyun nahi?

:::answer
Yahan check madad karega — use pata chal jaayega ki lease gayi — par aam taur par yeh kaafi nahi hai. Pause check aur write ke beech mein bhi aa sakta hai, toh jawab istemal hote-hote purana ho jaata hai. Safety ke liye write ke time storage se fencing token check hona chahiye.
:::

## Interview Q&A

:::qa
Leader ko dead kehne ke liye timeout kaafi kyun nahi hai?
---
Say: "Khamoshi se crash aur slow mein farak nahi pata chalta — GC pause ya delayed network bilkul crash jaisa dikhta hai. Timeout sirf shak paida karta hai, isliye sirf missed heartbeat par elect karne se do leader ban sakte hain. Main election ke liye majority voting aur lease, aur safety ke liye fencing token jodta hoon."
:::

:::qa
Split brain kya hai, aur use rokte kaise ho?
---
Say: "Split brain matlab do nodes dono khud ko leader samajh kar dono likh dein, aam taur par partition ya lambe pause ke baad. Majority voting se ek term mein sirf ek side leader elect kar sakta hai. Phir fencing token purane leader ke write ko storage par lagne se rok deta hai."
:::

:::qa
Fencing token kya hai aur woh check kahan hota hai?
---
Say: "Yeh har naye leader ko diya jaane wala strictly badhta number hai, jaise Raft term ya etcd revision. Har write use saath le jaata hai, aur storage sabse bada accept kiya token yaad rakh kar usse chhote reject kar deta hai. Check storage ke andar hi, write ke saath atomically hona chahiye — jo token koi check hi na kare, woh kuch nahi bachaata."
:::

:::qa
ZooKeeper aur etcd leader kaise elect karte hain?
---
Say: "ZooKeeper mein candidate ephemeral sequential node banate hain, sabse chhota number leader hota hai, har follower sirf apne se pehle wale ko watch karta hai; session timeout par leader ka node gayab hota hai aur ek follower jaagta hai. etcd mein leader key lease se judi hoti hai; expiry use delete kar deti hai taaki watchers race karein. Dono consensus par hain, natija majority se tay hota hai."
:::

:::qa
Lease ki duration kaise chunte ho?
---
Say: "Yeh failover speed aur stability ka trade-off hai: chhoti lease tez failover deti hai par har GC pause par naya leader elect kara deti hai. 10-second lease har 3 second mein renew ho toh crash 3 se 10 second mein pakda jaata hai. Main use asal pause dekh kar margin se rakhta hoon, safety ke liye fencing par bharosa karke."
:::

## Problems

Official docs, aur primary etcd/ZooKeeper docs:

1. [Redis distributed locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
2. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
3. [Redis cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
4. [Redis EXPIRE](https://redis.io/docs/latest/commands/expire/)
5. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
6. [PostgreSQL warm standby](https://www.postgresql.org/docs/current/warm-standby.html)
7. [etcd API: lease aur keepalive](https://etcd.io/docs/v3.5/learning/api/)
8. [ZooKeeper recipes: lock aur leader election](https://github.com/apache/zookeeper/blob/master/zookeeper-website/app/pages/_docs/docs/_mdx/developer/recipes.mdx)

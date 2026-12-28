---
title: "Consensus and quorum"
slug: consensus-quorum
section: system-design
description: "Majority quorums, R + W > N aur uski shartein, Raft leader election aur log replication, Paxos ki shape, aur odd cluster sizing."
tags: ["consensus", "quorum"]
code: java
interview:
  prompt: "A 5-node metadata cluster splits 2 and 3 during a network partition. In 90 seconds, explain which side can write, quorum math, and why not use 4 nodes."
  junior: "We will use Raft consensus with leader election so all nodes agree. If leader fails, a new leader is elected and the system continues working without data loss in most cases."
  senior: "Majority of 5 is 3, and any two majorities share at least one node, so only the 3-node side can elect a leader and commit; the 2-node side must refuse writes, which prevents split-brain. With R plus W greater than N, reads overlap writes. Four nodes still need 3 for quorum and tolerate only 1 failure, same as 3 nodes, so odd sizes like 3 or 5 are the sensible choice."
---

## Why it matters

Paanch committee members sign karein tabhi decision count hota hai, aur wahi paanch log do kamron mein do majorities bana hi nahi sakte. Isi se nodes ek leader aur writes ke ek order par raazi hote hain, crash ya network split ke bawajood. Yeh na ho toh dono sides leader bankar takraane wali writes accept kar sakti hain: split-brain. Asli job mein: metadata stores, lock services, aur primary decide karne wala control plane.

## Definition

Consensus matlab nodes ka ek value, leader ya log order par raazi hona, crashes aur partitions ke bawajood. Quorum decision count hone ke liye chahiye kam se kam nodes hain; majority quorum floor(N/2) + 1 hai.

Chhota example: 5 nodes mein majority 3 hai, aur koi bhi do groups of 3 kam se kam ek node share karte hain, isliye do takraane wale decisions dono majority jama kar hi nahi sakte.

Yahan nodes crash hote hain ya chup ho jaate hain, jhooth nahi bolte; jhooth bolne wale nodes ke khilaf agreement is chapter ke scope se bahar hai.

### Quorum math: N, R aur W

N copies hain, W woh copies jinhe write acknowledge karna hai, aur R woh jinse read poochhkar sabse nayi version lautata hai. R + W > N ho toh read aur write sets kam se kam R + W - N nodes mein overlap karte hain, isliye read ko write wali ek copy milti hai. N = 5, W = 3, R = 3 mein overlap kam se kam 1 hai; W = 2, R = 2 ka jod 4 hai, 5 se bada nahi, isliye read write miss kar sakta hai.

W > N/2 ho toh har do writes overlap karti hain; R > N/2 ho toh har do reads. Writes N - W failures jhelti hain, reads N - R, isliye N = 5, W = 4, R = 2 ek write failure par teen read failures jhelta hai: available reads, nazuk writes dekar.

N = 2f + 1 nodes f failures jhelte hain: 3 ek, 5 do, 7 teen. Chaar nodes quorum 3 ke saath sirf 1 jhelte hain aur 2-versus-2 par rukte hain, isliye clusters aam taur par 3 ya 5 ke hote hain.

### R + W > N ke baad bhi stale data kab milta hai

Overlap rule sharton wala hai, jaadu nahi: write acknowledgement se pehle asal mein W copies tak pahuncha ho, read usi set ki R copies se poochhe, aur sabse nayi version bharosemand comparison se chune.

Sloppy quorum ise todta hai: sochi copies unreachable hon toh kuch stores set ke bahar ke substitute node par write count kar lete hain, baad mein handoff ke hint ke saath. Availability badhti hai, par handoff tak read write miss kar sakta hai.

Concurrent writes bhi kahani todti hain: do writes alag order mein W copies tak pahunch sakti hain aur read ko koi bhi pehle mil sakti hai. Overlap unhe order nahi karta, timestamps clock skew mein kamzor hain; consensus ek agreed order ke liye hi hai. Read repair nayi version stale copies tak dhakelta hai, par us read ko theek nahi karta.

### Raft aur Paxos, unki shape

Raft consensus ko leader election aur log replication mein baantta hai. Nodes follower, candidate ya leader hote hain; time badhte number wale terms mein banta hai. Heartbeat na sunne wala follower randomized timeout ke baad candidate bankar term badhaata aur votes maangta hai; majority votes aur voters jitna up-to-date log wala candidate us term ka leader banta hai. Randomized timeouts split vote kam karte hain.

Leader commands log mein jodkar replicate karta hai. Entry tab commit hoti hai jab majority, leader samet, use store kar le; tabhi woh apply aur acknowledge hoti hai. Woh kho nahi sakti: har agle leader ko majority chahiye jo committing majority se overlap karti hai, aur voters committed entries na rakhne wale candidate ko mana kar dete hain. Minority par uncommitted entry overwrite ho sakti hai, isliye bina jawab wala client idempotent retry kare (idempotency chapter).

Paxos mein proposers, acceptors aur learners hote hain: acceptors ki majority numbered proposal accept karti hai, bade number chhoton ko override karte hain. Multi-Paxos kai values ke liye stable leader jodta hai. Raft ke roles saaf hain isliye woh pehle padhaya jaata hai; safety core dono mein saajha hai.

| Row | Raft | Paxos | Quorum read/write (bina leader) |
| --- | --- | --- | --- |
| Yeh hai kya | Leader election aur replicated log | Majority dwara accept kiye gaye numbered proposals | Har operation seedha R ya W copies se poochta hai |
| Order guarantee | Saare commands ke liye ek agreed log order | Har slot ke liye ek agreed value; Multi-Paxos kai order karta hai | Koi total order nahi; concurrent writes takra sakti hain |
| Partition ke dauran | Majority side leader chunti hai aur commit karti hai; minority refuse karti hai | Majority side ab bhi proposals accept kar sakti hai | R aur W par nirbhar; sloppy quorum accept karke diverge ho sakta hai |
| Kab use karein | Metadata, locks, configuration, primary election | Wahi agreement problems, jahan uski shape fit baithe | High-throughput data jahan conflicts merge ho sakte hain |
| Keemat | Har commit par majority round trip aur disk sync | Waisi hi majority keemat, implement karne ko zyada hisse | Har operation sasta, par merging aapki problem hai |
| Aam galti | Uncommitted entries ko durable samajhna | Single-decree Paxos implement karke use log bol dena | Maan lena ki R + W > N concurrent writes ko order karta hai |

Kaunsi chunni chahiye? Jahan agreed order correctness bachaaye, jaise leader ya configuration, wahan consensus; jahan throughput matter kare aur conflicts merge hon, wahan plain quorum.

### Failure modes aur unke ilaaj

Split vote: votes bat jaate hain, koi majority nahi paata. Ilaaj: randomized timeouts, phir naya term.

Write ke beech leader crash: minority tak pahunchi entry commit nahi hui, gayab ho sakti hai. Ilaaj: majority commit ke baad hi acknowledge karo, retries idempotent rakho.

Minority partition: chhoti side leader chun nahi sakti, writes refuse karti hai. Ilaaj: yahi refusal safety hai; clients ko majority side bhejo, retryable error do.

Stale leader: lambe pause ke baad purana leader purane term se likh deta hai. Ilaaj: har message aur storage write term le jaaye; bada term dekhne wala step down kare ya reject ho. Yahi fencing token hai (leader leases leader-election chapter mein).

Slow majority: commit sabse slow majority node ka wait karta hai, disk sync samet, isliye cross-region placement har write par tax laga deta hai. Ilaaj: paas ke zones, 3 ya 5 nodes, aur bulk data log ke bahar.

Even cluster size: 4 nodes 3 se zyada nahi jhelte aur 2-versus-2 split par ruk jaate hain. Ilaaj: odd sizes; 5 ke saath maintenance aur ek crash ke baad bhi majority bachi rehti hai.

## Example

### Estimation: sizing aur commit latency

5-node cluster 2 failures jhelta hai: maintenance aur ek crash ke baad bhi majority bachi. 3-node usi hafte quorum kho deta hai. Saat 3 jhelta hai par 4 acknowledgements wait karta hai.

Maan lo follower round trip 8 ms, disk sync 2 ms. Leader doosre sabse fast follower ka wait karta hai, isliye commit lagbhag 8 + 2 = 10 ms leta hai: agreed order ki keemat, isiliye consensus metadata ki raksha karta hai, bulk data ki nahi.

:::diagram
title: Majority par Raft commit
caption: Leader ek log entry replicate karta hai; paanch mein se majority use store kar le toh entry commit ho jaati hai aur kho nahi sakti.
lane: Client write | Leader entry jodta hai | Do followers store karte hain | 3 of 5: committed
lane: Minority side | Candidate votes maangta hai | Sirf 2 of 5 votes | Koi leader nahi, writes refused
:::

### Code mein quorum math

Pehle guess karo: neeche ki teen read/write settings mein se kaunsi overlap ki guarantee deti hain?

```java QuorumMathDemo.java run
// Majority sizes and the R + W > N overlap rule.
public class QuorumMathDemo {
    static void cluster(int n) {
        int quorum = n / 2 + 1;
        System.out.println("N=" + n + " quorum=" + quorum
                + " tolerates=" + (n - quorum));
    }

    static void check(int n, int w, int r) {
        boolean overlap = r + w > n;
        System.out.println("N=" + n + " W=" + w + " R=" + r
                + " overlap=" + overlap
                + " minShared=" + Math.max(0, r + w - n));
    }

    public static void main(String[] args) {
        cluster(3);
        cluster(4);
        cluster(5);
        cluster(7);
        check(5, 3, 3);
        check(5, 2, 2);
        check(5, 4, 2);
    }
}
```

**Expected output**

```output
N=3 quorum=2 tolerates=1
N=4 quorum=3 tolerates=1
N=5 quorum=3 tolerates=2
N=7 quorum=4 tolerates=3
N=5 W=3 R=3 overlap=true minShared=1
N=5 W=2 R=2 overlap=false minShared=0
N=5 W=4 R=2 overlap=true minShared=1
```

Doosra program 5-node cluster mein term 7 par ek Raft commit aur ek failed minority election model karta hai.

```java RaftCommitDemo.java run
// Commit needs a majority; a minority cannot elect a leader.
public class RaftCommitDemo {
    public static void main(String[] args) {
        int n = 5, quorum = n / 2 + 1, stored = 1; // leader itself
        System.out.println("term 7 leader stored entry 42, count=" + stored);
        for (int follower = 1; follower <= 2; follower++) {
            stored++;
            System.out.println("follower " + follower + " stored, count=" + stored);
        }
        System.out.println("committed=" + (stored >= quorum));
        int minorityVotes = 2;
        System.out.println("minority votes=" + minorityVotes
                + " leader=" + (minorityVotes >= quorum));
    }
}
```

**Expected output**

```output
term 7 leader stored entry 42, count=1
follower 1 stored, count=2
follower 2 stored, count=3
committed=true
minority votes=2 leader=false
```

## Dry run

Pehle program mein quorum seedha nikalta hai: 3/2 + 1 = 2, 4/2 + 1 = 3, 5/2 + 1 = 3, 7/2 + 1 = 4; failures 1, 1, 2, 3 print hote hain, aur 4 nodes 3 se zyada nahi jhelte. W = 3, R = 3 aur W = 4, R = 2 dono ka jod 6 hai, overlap true, kam se kam 1 shared; W = 2, R = 2 ka jod 4 hai, false. Doosre program mein `stored` leader samet 1 se shuru hota hai; do followers use 3 tak le jaate hain, quorum poora, `committed` true, baaki followers ka wait nahi. Minority ke 2 votes quorum se kam hain, `leader` false, writes refuse hongi.

## Common mistakes

- Consensus cluster ko even sankhya ke nodes se size karna, 4 ki keemat dekar wahi 1 failure jhelna jo 3 jhelta hai.
- Maan lena ki R + W > N bina shart chalta hai, jabki sloppy quorum, hinted handoff, ya jaldi acknowledge hui write chupchaap overlap tod deti hai.
- Uncommitted log entry ko durable samajhna, jabki naya leader use overwrite kar sakta hai.
- Stale leader ko bina term check ke likhne dena, isliye paused purana leader nayi committed state ko overwrite kar deta hai.
- Bulk, high-throughput data ko consensus se guzaarna, jabki har commit majority round trip aur disk sync deta hai.
- Consensus nodes ko door-door ke regions mein rakhna, phir sochna ki har write slow kyun hai.

## Summary

- **Majority intersection.** Koi bhi do majorities ek node share karti hain, isliye takraane wale decisions dono majority jama kar hi nahi sakte.
- **Odd sizes.** 2f + 1 nodes f failures jhelte hain; 3 aur 5 aam choices hain, aur 4, 3 ke upar kuch nahi khareedta.
- **Quorum shartein.** R + W > N read/write overlap deta hai, W > N/2 write/write overlap deta hai, aur dono sirf apni boli gayi sharton par chalte hain.
- **Raft ki shape.** Randomized-timeout se majority election, leader log replication, majority ke store karte hi commit.
- **Committed matlab rakha hua.** Majority-committed entry leader crashes ke baad bhi bachi rehti hai; uncommitted overwrite ho sakti hai, isliye clients ko idempotent retries chahiye.

Agla chapter, queues, order par raazi hone se aage badhkar producers aur consumers ke beech kaam saunpne par jaata hai.

## Practice

1. N = 7, W = 4, R = 4 ke saath kya overlap guaranteed hai, kam se kam shared count kitna hai, aur reads aur writes har ek kitne failures jhelti hain?

:::answer
R + W = 8 > 7 hai, isliye overlap guaranteed hai aur kam se kam 8 - 7 = 1 shared node hai. Writes N - W = 3 failures jhelti hain aur reads N - R = 3 failures.
:::

2. Ek 6-node cluster isliye prastaavit hai ki "zyada nodes matlab zyada suraksha". Uske quorum aur fault tolerance ki tulna 5 nodes se karo.

:::answer
Chhah nodes ko quorum 4 chahiye, woh 2 failures jhelte hain: wahi tolerance jo 5 nodes ki hai. Extra node keemat aur badi majority jodta hai; 3-versus-3 split mein kisi ko quorum nahi milta.
:::

3. Ek store N = 3, W = 2, R = 2 use karta hai, par failure ke dauran replica set ke bahar ke substitute node par write count kar leta hai. Phir ek read purani value lautata hai. Kya R + W > N fail ho gaya?

:::answer
Arithmetic nahi, uski shartein fail hui: sloppy quorum ne substitute gina, isliye handoff tak read write miss kar sakta tha. Guarantee tabhi wapas aati hai jab write sochhe set tak pahunche.
:::

4. Ek Raft leader 5-node cluster mein entry ko khud par aur ek follower par store karta hai, phir client ko jawab dene se pehle crash ho jaata hai. Kya entry committed hai, aur client ko kya karna chahiye?

:::answer
Nahi: 2 copies majority 3 se kam hain, entry uncommitted hai, naya leader use overwrite kar sakta hai. Client idempotency key se retry kare, bina maane ki write hua ya nahi.
:::

## Interview Q&A

:::qa
Majority quorum split-brain ko kyun rokta hai?
---
Bolo: "Ek hi cluster ki koi bhi do majorities kam se kam ek node share karti hain, isliye partition ki dono sides majority jama kar hi nahi sakti. Minority side leader chun nahi sakti, commit nahi kar sakti, aur use refuse karna padta hai. Yahi jaanboojh kar kiya gaya refusal ek agreed history rakhta hai."
:::

:::qa
R + W > N kya guarantee karta hai, aur woh kab tootta hai?
---
Bolo: "Yeh guarantee karta hai ki read set aur write set overlap karein, isliye read ko write rakhne wali copy mile, basharte write acknowledgement se pehle W copies tak pahuncha ho aur read sabse nayi version chune. Hinted handoff wala sloppy quorum substitute node ginkar overlap tod deta hai. Concurrent writes ko ab bhi ordering rule chahiye."
:::

:::qa
Raft write ko commit kaise karta hai?
---
Bolo: "Ek term ke liye majority vote se chuna gaya leader command ko apne log mein jodta hai aur followers ko replicate karta hai. Jaise hi majority, leader samet, entry store kar le, woh commit ho jaati hai aur acknowledge ki ja sakti hai. Har bhavishya ke leader ko us majority se overlap karna padega, isliye committed entry kho nahi sakti."
:::

:::qa
Raft ya Paxos: practical farq kya hai?
---
Bolo: "Dono majority intersection aur badhte hue term ya proposal numbers par tike hain. Paxos proposers aur acceptors se har slot ke liye ek value par raazi hota hai, aur Multi-Paxos ek stable leader jodta hai. Raft leader, election aur log ko saaf dikhata hai, jo zyadaatar teams ko implement aur samajhne mein aasan lagta hai."
:::

:::qa
Consensus clusters aam taur par 3 ya 5 nodes ke kyun hote hain?
---
Bolo: "Odd sizes har node par sabse zyada tolerance dete hain: 3 nodes 1 failure jhelte hain aur 5 nodes 2, jabki 4 sirf 1 jhelta hai aur 2-versus-2 split par ruk jaata hai. Paanch maintenance aur ek crash ke baad bhi bacha rehta hai. Bade clusters badi majorities ka wait karte hain, isliye commits slow ho jaate hain."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [PostgreSQL high availability](https://www.postgresql.org/docs/current/high-availability.html)
2. [Redis cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
3. [Redis distributed locks](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/)
4. [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
5. [DynamoDB partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
6. [DynamoDB global tables](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html)

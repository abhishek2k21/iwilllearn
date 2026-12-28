---
title: Interview framework
slug: interview-framework
section: system-design
description: "45 minute ka design jawab is order mein: clarify, estimate, picture, deep dive, trade-off, time boxes aur scoring ke saath."
tags: [interview, estimates, trade-off]
template: concept
code: java
interview:
  prompt: "You get 45 minutes to design a system you have never seen. In 90 seconds: how do you structure the answer so the interviewer sees senior-level thinking?"
  junior: "I will start drawing boxes for the client, load balancer, services, cache, and database, then add Kafka and sharding for scale. That covers the main components quickly."
  senior: "I time-box it: 5 minutes clarifying scope and non-goals, 5 estimating QPS, storage, and read-write ratio with units, 10 on API, data model, and the box diagram, 15 deep-diving the one hard part, then 5 on bottlenecks and trade-offs, keeping a 5-minute buffer. Estimates drive choices instead of decoration, and I name what breaks first and what I gave up. If a hint changes scale, I revisit the estimate rather than defending the first diagram."
---

## Why it matters

Achha doctor dawai ka naam lene se pehle symptoms poochta hai aur vitals check karta hai. System design interview bhi waisa hi hai: pehle problem, phir measurements, sabse aakhir mein ilaaj.

Order na ho toh candidate das minute tak product ke naam ginata hai aur problem kabhi bolta hi nahi, isliye interviewer kisi decision ko score hi nahi kar paata. Order ho toh simple design bhi saaf soch dikhata hai, aur interviewer ka hint kisi jaane hue step mein girta hai, aapko bhatkata nahi. Asli job mein yeh design review aur RFC mein dikhta hai — wahan bhi pehle problem, phir numbers, phir proposal, phir risks aate hain.

## Definition

Interview framework matlab design bolne ka ek fixed order: pehle requirements clarify karo, phir units ke saath scale ka estimate lagao, phir API aur data model ke saath high-level picture banao, phir ek hisse mein deep dive karo, aur aakhir mein bottlenecks aur trade-offs bolkar band karo.

Chhota example: URL shortener maanga jaaye toh pehle poochho link kaun banata hai aur click kaun karta hai, phir clicks per second ka estimate lagao, phir client, service aur store ki picture banao, phir unique code banane mein deep dive karo, aur aakhir mein batao traffic badhne par sabse pehle kya tootega. Database product ka naam sabse aakhiri step hai, pehla nahi.

## How it works

### Paanch steps, time-box ke saath

Bahut se design rounds lagbhag 45 minute ke hote hain, haalaanki 35 aur 60 bhi hote hain; boxes ko scale kar lo, order wahi rakho. Yeh chapter 45 minute leta hai.

| Step | Minutes | Kya chhodkar jaana hai | Skip kiya toh kya bigdega |
| --- | --- | --- | --- |
| 1. Requirements clarify | 5 | Functional scope, non-functional targets, saaf out-of-scope list | Galat system banta hai, saaf-suthra |
| 2. Scale ka estimate | 5 | QPS, storage, read/write ratio, har ek units ke saath | Uske baad ka har choice guess hai |
| 3. High-level design | 10 | API, data model, ek box-and-arrow picture | Boxes hain lekin unke beech contract nahi |
| 4. Deep dive | 15 | Ek mushkil hissa detail mein solved | Har jagah breadth, kahin depth nahi |
| 5. Bottlenecks aur trade-offs | 5 | Sabse pehle kya tootega, kya chhoda, agla step | Design bina cost ka lagta hai, jo kabhi sach nahi hota |
| Buffer aur sawaal | 5 | Hints aur follow-ups ki jagah | Ek surprise sawaal close ko kha jaata hai |

Boxes ka yog 45 minute hai: 5 + 5 + 10 + 15 + 5 + 5. Deep dive ko sabse bada box milta hai kyunki depth par hi levels alag hote hain. Buffer asli hai: interviewer beech mein tokta hai, aur bina slack wala plan pehle hint par bikhar jaata hai.

Clarify karna matlab requirements ko do hisson mein baantna. Functional requirements batati hain system karta kya hai: short link banana, click ko redirect karna. Non-functional batati hain kitni achhi tarah: redirect latency ka target, availability ka target, link kitne saal zinda rahe, deleted link ka turant band hona zaroori hai ya nahi. Phir out-of-scope list zor se bol do — analytics, custom aliases, abuse detection — taaki chuppi ko bhoolna na samjha jaaye.

### Interviewer score kya karta hai

Rubrics company aur level ke hisaab se badalte hain, isliye ise aam signals samjho, kisi ek company ka form nahi.

| Signal | Woh kya dekhte hain | Kamzor nishaani |
| --- | --- | --- |
| Problem framing | Boxes se pehle sawaal; scope bola aur defend kiya | Turant drawing; scope chupchaap badhta gaya |
| Quantitative reasoning | Units ke saath numbers, assumptions zor se boli | Bina hisaab ke "millions of users" |
| Architecture | API aur data model requirements se milte hain | Bina contract ke product ke naam |
| Depth | Ek hissa failure cases aur fixes tak gaya | Har hissa slogan ki level par |
| Trade-offs | Har choice apni cost aur flip ki shart bolta hai | Ek option ko bas sabse best bataya |
| Communication | Zor se sochna; hint ko dikhte hue apnana | Lambi chuppi; hint se behes |

Dhyaan do, koi row nahi kehti "sabse zyada product ke naam liye". Tool apni jagah tabhi kamaata hai jab upar ke kisi step ne woh kaam banaya ho jo woh karta hai.

### Jin trade-offs par aapko ghaseeta jaayega

| Choice | Kya milta hai | Kya dena padta hai | Kab chunein |
| --- | --- | --- | --- |
| Hot read ko cache karo | Latency aur database load kam | Expiry ya delete tak stale value | Reads zyada hain aur thodi stale chalegi |
| Write ko queue karo | Spike sambhal jaata hai; jawab tez | Result turant dikhta nahi | Kaam kuch seconds baad khatm ho sakta hai |
| Replicas jodo | Read scale aur ek node girne par bachaav | Replication lag; chalana zyada padta hai | Reads zyada hain aur lag chalega |
| Data ko shard karo | Writes aur storage ek machine se aage badhte hain | Cross-shard queries mushkil ho jaati hain | Ek machine sach mein load nahi utha sakti |

Cost ko gain ke saath ek hi saans mein bolo. "Main redirects cache karta hoon; deleted link entry expire hone tak kaam kar sakta hai, yahan yeh chalega lekin seat inventory ke liye nahi chalega" — yeh poora jawab hai. "Main cache jodta hoon" aadha hai.

### Failure modes aur unke ilaaj

- **Technology par koodna.** Aap product ke naam se shuru karte ho, isliye requirements aati hi nahi. Ilaaj: step 1 ko zabardasti pehle rakho; scope wahan likho jahan dono dekh sakein.
- **Chupchaap design karna.** Aap paanch minute sochte ho aur interviewer khaali page score karta hai. Ilaaj: current step aur agla decision zor se bolo, chahe pakka na ho.
- **Over-scoping.** Aap analytics, billing aur abuse system design kar dete ho jo kisi ne maange nahi, aur time khatm ho jaata hai. Ilaaj: step 1 ki out-of-scope list, aur bhatakne par use dobara dekho.
- **Bina units ke numbers.** "Traffic 200 hai" kuch size nahi karta. Ilaaj: har number ke saath per-second, per-day ya bytes, aur uski assumption.
- **Khatm na hone wala deep dive.** Ek hissa 25 minute kha jaata hai aur close hota hi nahi. Ilaaj: box par nazar rakho; extra detail ko "time bacha toh wapas aaunga" kehkar park kar do.
- **Hint ko nazarandaaz karna.** Interviewer daraar ki taraf ishaara karta hai aur aap explore karne ki jagah defend karte ho. Ilaaj: hint ko rubric ki muft jaankari samjho; use dikhte hue follow karo.

## Example

Prompt: "URL shortener design karo." Framework bhara hua yeh raha, lesson assumptions boli hui taaki aap dobara hisaab kar sako.

**Clarify (5 min).** Functional: long URL ke liye short code banana; click ko long URL par redirect karna. Non-functional: redirect turant mehsoos ho, links saalon zinda rahein, deleted link ka thodi der se band hona chalega. Out of scope: click analytics, custom aliases, accounts.

**Estimate (5 min).** Maan lo roz 10 million redirects aur roz 100,000 naye links, matlab 100-to-1 read/write ratio. Redirects ka average hai 10,000,000 / 86,400 ≈ 116 per second; peak factor 3 par lagbhag 350 per second. Writes ka average hai 100,000 / 86,400 ≈ 1.2 per second. Ek stored link lagbhag 500 bytes ka ho toh storage roz 100,000 × 500 = 50 MB badhta hai, saal mein lagbhag 18 GB (50 × 365 = 18,250 MB). Zor se bola gaya nateeja: reads zyada hain, storage chhota hai, isliye mushkil hissa tez aur sahi redirect hai — capacity nahi.

**High-level design (10 min).** API: `POST /links` long URL lekar code deta hai; `GET /{code}` redirect deta hai. Data model: har link ki ek row — code, long URL, created-at, expiry. Picture:

:::diagram
title: URL shortener, high level
caption: Creator long URL bhejkar code paata hai. Clicker code maangta hai, service ek row padhti hai, aur long URL par redirect ka jawab deti hai.
lane: creator aur clicker | link service | link store
:::

**Deep dive (15 min).** Code generation chuno, woh hissa jahan correctness ka jaal hai: do creators ko ek hi code kabhi nahi milna chahiye. Options: counter ko base62 mein encode karna (simple, sequential, guess ho sakta hai), random codes uniqueness check aur retry ke saath (guess mushkil, check zaroori), ya URL ko hash karna (ek URL, ek code — requirements ke hisaab se feature ya bug). Apna pick aur uski cost bolo; phir hot redirect path sambhaalo, jahan store ke saamne cache repeat clicks ko soak leta hai.

**Bottlenecks aur trade-offs (5 min).** Pehla bottleneck: clicks 100 guna badhein toh store ka read load, jiska jawab cache aur read replicas hain. Bola gaya trade-off: cached redirect deleted link ko expiry tak serve kar sakta hai. Zyada time mile toh agla step: creation par abuse aur rate limiting.

Do chhote programs plan ko check karne layak banate hain. Pehla time boxes ko timeline ki tarah print karta hai. Output dekhne se pehle total guess karo.

```java InterviewPlanDemo.java run
// Time boxes for a 45-minute design round, printed as a timeline.
public class InterviewPlanDemo {
    public static void main(String[] args) {
        String[] steps = {"clarify", "estimate", "high-level design",
                "deep dive", "trade-offs", "buffer"};
        int[] minutes = {5, 5, 10, 15, 5, 5};
        int clock = 0;
        for (int i = 0; i < steps.length; i++) {
            System.out.println(clock + "-" + (clock + minutes[i]) + " " + steps[i]);
            clock += minutes[i];
        }
        System.out.println("total: " + clock + " minutes");
    }
}
```

**Expected output**

```output
0-5 clarify
5-10 estimate
10-20 high-level design
20-35 deep dive
35-40 trade-offs
40-45 buffer
total: 45 minutes
```

Dusra program ek mock jawab ko illustrative rubric par score karta hai. Weights is lesson ke hain, kisi company ke nahi; baat yeh hai ki har signal ka weight hai, isliye step skip karne se points dikhte hue katte hain. Scores har signal par 5 mein se hain.

```java RubricDemo.java run
// Illustrative rubric: skipping a step costs visible points.
public class RubricDemo {
    public static void main(String[] args) {
        String[] signals = {"framing", "numbers", "architecture",
                "depth", "trade-offs", "communication"};
        int[] weights = {20, 15, 25, 20, 10, 10}; // sum to 100
        int[] scores = {4, 3, 4, 3, 2, 5};        // each out of 5
        int total = 0;
        for (int i = 0; i < signals.length; i++) {
            int points = weights[i] * scores[i] / 5;
            total += points;
            System.out.println(signals[i] + ": " + points + "/" + weights[i]);
        }
        System.out.println("total: " + total + "/100");
    }
}
```

**Expected output**

```output
framing: 16/20
numbers: 9/15
architecture: 20/25
depth: 12/20
trade-offs: 4/10
communication: 10/10
total: 71/100
```

Hand-trace: clock 0 se shuru hota hai aur har step apna box jodta hai, isliye boundaries 5, 10, 20, 35, 40, 45 par aati hain — deep dive 20–35 chalta hai, sabse bada akela box. Rubric mein framing ko 20 × 4 / 5 = 16 milte hain aur trade-offs ko sirf 10 × 2 / 5 = 4; chhe hisse judkar 16 + 9 + 20 + 12 + 4 + 10 = 71 bante hain. Is candidate ne design achha kiya lekin costs kam bole, aur score dikhata hai bilkul kahan.

Khud try karo: round 45 ki jagah 60 minute ka hai. Kaun se boxes badhenge, aur kaun se wahi rahenge?

:::answer
Clarify aur estimate ko 5-5 minute ke aas-paas rakho; woh sawaalon se bandhe hain, ghadi se nahi. Extra 15 minute zyadatar depth aur breadth ko do: high-level design 10 → 15, deep dive 15 → 25, aur trade-offs 5 aur buffer 5 wahi rakho. Yeh hua 5 + 5 + 15 + 25 + 5 + 5 = 60. Har box ko ek-tihaai badhana bhi hisaab se chalta hai, lekin lamba clarify karna aam taur par bhatakta scope hai, behtar scope nahi.
:::

## Common mistakes

- Requirements ke hone se pehle product ke naam se shuru karna.
- Bina units ya assumptions ke numbers dena, jinhe koi check hi na kar sake.
- Bina API aur bina data model ke boxes banana.
- Har cheez mein thoda-thoda deep jaana, aur kisi mein poora nahi.
- Har choice ko muft batana, bina cost ke aur bina us shart ke jo use flip kar de.
- Buffer ko pehle hi kharch kar dena, phir follow-up aane par close ka time na bachna.

## Summary

- **Order, inventory se bada hai.** Clarify, estimate, picture, deep dive, trade-offs: sequence score hoti hai, product ke naamon ki ginti nahi.
- **Jawab ko time-box karo.** 45 minute mein: 5 clarify, 5 estimate, 10 high-level, 15 deep dive, 5 trade-offs, 5 buffer.
- **Numbers units aur assumptions lete hain.** Roz 10 million redirects matlab lagbhag 116 per second, peak factor 3 par lagbhag 350.
- **Ek deep dive, poora.** Woh hissa chuno jahan correctness ka jaal hai ya hot path hai, aur use failure cases tak le jaao.
- **Har gain apni cost bolta hai.** Cache, queue, replicas aur shards har ek kuch khareedte hain aur kuch charge karte hain; dono bolo.

Aage ride-hailing case isi framework ko ek mushkil prompt par chalata hai.

## Practice

1. 45 minute ke round mein aapne clarify aur estimate milakar 18 minute laga diye. Deep dive ko 15, trade-offs ko 5 aur buffer ko 5 chahiye. High-level design ke liye kitna bacha, aur aap kya karoge?

:::answer
45 − 18 − 15 − 5 − 5 = 2 minute, jo API aur data model ke saath picture banane ke liye kaafi nahi hai. Aap chupchaap tez daudkar nahi, chhota karke bachte ho: API aur data model ek-ek saans mein bolo, sirf main path ke boxes banao, aur zor se kaho ki aap deep dive aur close ko bacha rahe ho. Seekh upar ki taraf hai — clarify aur estimate ka box 10 minute ka hai, aur overrun minute 10 par dikh jaata hai, minute 18 par nahi.
:::

2. Naya prompt: "File-upload service design karo." Apne pehle teen clarifying sawaal, ek non-functional target jo aap propose karoge, aur out-of-scope list ke do items likho.

:::answer
Ek achha set: file kitni badi ho sakti hai, aur kaun se types allowed hain? Download kaun karega, sirf uploader ya link wala koi bhi? Connection toot jaaye toh upload bacha rehkar resume hona chahiye kya? Propose kiya gaya non-functional target: aam connection par 100 MB file bina restart ke khatm ho, aur poora hua upload kabhi khoye nahi. Is round ke liye out of scope: virus scanning aur thumbnail banana — zor se bole gaye, is note ke saath ki dono upload ke baad background jobs bankar wapas aayenge.
:::

## Interview Q&A

:::qa
System design ka jawab aap kaise structure karte hain?
---
Bolo: "Main pehle requirements clarify karta hoon, functional aur non-functional, saaf out-of-scope list ke saath. Phir units ke saath scale ka estimate lagata hoon, API aur data model ke saath high-level design banata hoon, aur ek mushkil hisse mein deep dive karta hoon. Aakhir mein bottlenecks aur trade-offs bolta hoon, follow-ups ke liye kuch minute buffer rakhkar."
:::

:::qa
Interviewer asal mein score kya karta hai?
---
Bolo: "Aam signals hain problem framing, quantitative reasoning, requirements se milti architecture, ek hisse mein depth, costs ke saath trade-offs, aur saaf communication. Rubrics company aur level se badalte hain, isliye main inhe signals maanta hoon, fixed form nahi. Product ke naam tab tak kuch nahi kamaate jab tak requirement woh kaam na banaye."
:::

:::qa
Interviewer hint de ki aapke design mein khaami hai. Aap kya karoge?
---
Bolo: "Main hint ko is jaankari ki tarah leta hoon ki score kya ho raha hai, hamle ki tarah nahi jisse defend karna hai. Main khaami ko apne shabdon mein dobara bolta hoon, numbers se uska size dekhta hoon, aur design ko dikhte hue badalta hoon. Achhi tarah recover karna aam taur par kabhi push na hone se zyada score karta hai."
:::

:::qa
Ek deep dive ko poora round khaane se kaise rokte hain?
---
Bolo: "Main shuru karne se pehle time-box karta hoon: 45 minute mein deep dive ko lagbhag 15 milte hain, aur main step boundaries par ghadi dekhta hoon. Extra detail zor se park ho jaati hai — time bacha toh wapas aa sakta hoon. Trade-off close ko bachana ek aur detail se zyada zaroori hai."
:::

:::qa
Product ke naam aapke jawab mein kab aate hain?
---
Bolo: "Kisi step ke aakhir mein, jab kaam tay ho jaaye: estimate kehta hai reads zyada hain, isliye cache fit baithta hai, aur main uski cost ek hi saans mein bolta hoon. Requirements se pehle ka naam chhupata hai ki main problem samjha bhi ya nahi. Tool design ki seva karta hai, ulta nahi."
:::

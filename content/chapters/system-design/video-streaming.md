---
title: "Video streaming"
slug: video-streaming
section: system-design
description: "Transcoding ladder ka kharcha, 4-second segments, 2,500 kbps par ABR rung ka chunav, CDN hit ratio, aur live banaam VOD latency, estimation ke hisaab ke saath."
tags: ["hls", "bitrate", "segment"]
code: java
interview:
  prompt: "Users upload long videos and 100,000 viewers watch at once, some live. In 90 seconds: what does the transcode ladder cost, how do segments and ABR work, and where does the CDN help?"
  junior: "Store the original, transcode every quality upfront and serve it from a CDN. Players can pick the highest quality their connection allows."
  senior: "Transcode a ladder but publish popular rungs first: four rungs total 84.75 MB per minute, about 1.9 times the top rung alone, so a one-hour video stores about 5.1 GB and costs about $2.40 to transcode. Serve 4-second segments, shorter only when live latency data demands it, and let ABR step down on buffer with a safety factor before stepping up. At 100,000 viewers averaging 1,500 kbps, egress is 150 Gbps; a 95% CDN hit ratio leaves 7.5 Gbps on origin versus 15 Gbps at 90%. Publish the manifest after segments exist, in one atomic flip, and collapse origin requests against a viral miss storm."
---

## Why it matters

Ek hi notes chhote, medium aur bade print mein photocopy karke page-page kaat do. Kamzor aankh wala bada print lega, jaldi wala chhota, aur koi pehle page ke liye poori book ka wait nahi karega. Video streaming yahi karta hai: video kai quality sizes mein copy hokar chhote tukdo mein kat jaata hai, player network par fit size chunta hai.

Ek badi MP4 bhejo toh dheeme mobile data wala viewer atkega, tez fiber wale ko bhi wahi file milegi. Interviewer poori pipeline (upload, transcode, segment, CDN, player) aur har chunav ka hisaab chahta hai. Asli job mein yeh course videos, reels aur live classes par dikhta hai.

## Definition

Video streaming matlab player video ko chhote segments (aam taur par 4 second) mein download karta hai aur har boundary par quality badal sakta hai. Quality copies ka set bitrate ladder hai; yahan 800, 1,500, 3,000 aur 6,000 kbps. Manifest (HLS `.m3u8` ya DASH `.mpd`) rungs aur segment URLs ki list rakhta hai. Adaptive bitrate (ABR) woh player logic hai jo speed aur buffer naapkar agla segment fit rung se maangti hai.

Chhota example: 2,500 kbps bandwidth naapne par player 3,000 kbps rung nahi maangta. Safety factor ke saath woh 1,500 kbps maangta hai, jaisa pehla demo dikhata hai.

### Pehle requirements

Functional: creator upload kare; system bina roke transcode kare; viewer jaldi play kare, seek kare, aur network dheema hone par bhi video chale. Live mein event seconds mein dikhe, minutes mein nahi.

Non-functional: tez start, kam stalls, aur kam serving kharcha, kyunki video ke bytes bahut bade hote hain. Upload ek baar hota hai aur reads bahut hote hain, isliye mehnat ek baar transcode ke samay karo taaki har baad wala read sasta pade.

### Pipeline kaise kaam karti hai

Raw upload pehle object storage mein jaata hai. Phir asynchronous transcode job (aksar DAG: baanto, parallel encode, package) har rung ko 4-second segments mein kaatata hai. Boundaries sab rungs mein ek jagah hon aur har segment keyframe se shuru ho, warna rung badalne par gadbad dikhegi. Segments ke baad hi manifest publish hota hai; pehle publish karne se player 404 wale URLs par jaayega.

Segments immutable hain, isliye CDN unhe viewers ke paas edge par cache karta hai. Origin sirf cache miss par jawab deta hai: region ka pehla viewer, ya cold long-tail video. Manifest chhota hai aur live mein badalta hai, isliye uska cache time kam ya bilkul nahi; segments kabhi nahi badalte, isliye lambe cache hote hain.

ABR logic player mein chalti hai, server par nahi. Har segment se pehle player throughput ka andaaza lagakar safety factor lagata hai (yahan 0.8, matlab naapi speed ka 80% bharosa) aur sabse bada fit rung chunta hai. Buffer doosra signal hai: kuch hi seconds buffered hon toh neeche utar jao, warna ek dheema segment playback rok dega. Upar chadhna neeche utarne se dheema rakha jaata hai; har segment par uchhalna (oscillation) ek rung neeche rehne se bura lagta hai.

Live aur VOD mein bada farq latency ka hai. VOD mein poora video pehle se hai, player kai segments aage buffer kar sakta hai. Live segment record aur package hone se pehle download nahi ho sakta, aur player 2 se 3 segments buffered rakhta hai, isliye 4-second segments matlab lagbhag 8 se 12 second ya zyada deri. Chhote ya partial segments deri kam karte hain, badle mein zyada requests aur kamzor compression.

### Trade-offs

| Chunav | Fayda | Kharcha | Kab chunein |
| --- | --- | --- | --- |
| Zyada ladder rungs | Quality ke bareek steps, kam stalls | Har video par zyada transcode samay aur storage | Audience ke networks bahut alag-alag hon |
| Lambe segments (10s) | Kam requests, behtar compression, behtar CDN caching | Dheema ABR reaction, zyada live latency | VOD catalog, kharcha kam rakhna ho |
| Chhote segments (2s) | Tez quality switch, kam live latency | 4s ke mukable dugni requests, bade manifests | Live events jahan deri matter karti hai |
| CDN pre-warm karna | Pehle viewers edge se milte hain, origin se nahi | Un videos ko push karne ka kharcha jo shayad koi na dekhe | Tay launch ya viral push ho |
| Sab kuch pehle transcode karna | Publish par har rung taiyaar | Un videos ka poora kharcha jo koi nahi dekhta | Chhota catalog, views ka andaaza pakka ho |

Kaunsa chunein? 4-second segments aur chhoti ladder se shuru karo; rungs ya chhote segments tabhi jodo jab data kahe.

### Failure modes aur bachaav

Segments banne se pehle publish hua manifest players ko 404 errors deta hai. Bachaav: pehle segments likho, manifest sabse aakhir mein publish karo, aur publish ko ek atomic pointer flip rakho.

Kharab video (corrupt ya ajeeb codec) workers ko baar-baar crash kar sakta hai. Bachaav: limit ke saath retry, phir file alag rakho aur creator ko bata do.

Transcode backlog publish mein deri karta hai. Bachaav: lambe videos ko keyframes par baantkar parallel encode karo; pehle ek neeche wala rung publish kar do taaki video dekhne layak ho jaaye jabki upar wale rungs baad mein manifest mein judte rahein.

Viral video miss storm laata hai: kai edge ek saath miss karke origin par toot padte hain. Bachaav: request collapsing, origin shielding, aur expected spike ke liye pre-warming.

ABR oscillation se quality har kuch seconds mein uchhalti hai. Bachaav: safety factor, buffer dekhkar neeche utarna, aur upar chadhne se pehle lagataar headroom maangna.

Live ingest fail ho jaaye toh stream jam jaati hai. Bachaav: backup ingest endpoint, player mein saaf "reconnecting" state, aur ab tak record hue segments VOD ki tarah chalte rahein.

## Example

### Estimation: ladder ka kharcha, storage, CDN

Har rung par ek minute ka video: size = bitrate × 60 / 8. Isse 800 kbps par 6 MB, 1,500 par 11.25 MB, 3,000 par 22.5 MB aur 6,000 par 45 MB banta hai. Chaaro rungs milkar 84.75 MB per minute hote hain, sirf sabse upar wale rung se lagbhag 1.9 guna (84.75 / 45). Ek ghante ka video isliye rungs milakar lagbhag 5.1 GB store karta hai (84.75 × 60 = 5,085 MB).

Transcoding kharcha rungs aur minutes se badhta hai. Estimate ke liye maano $0.01 per minute per rung: chaar rungs $0.04 per minute, 60-minute video $2.40. Roz 1,000 uploaded hours par 60,000 × $0.04 = $2,400 per day aur nayi storage lagbhag 5.1 TB per day. Isiliye popular rungs pehle transcode hote hain; ladder muft nahi hai.

Dekhne wali taraf: 100,000 concurrent viewers agar average 1,500 kbps par dekhein toh 150 Gbps egress chahiye. 95% CDN hit ratio par origin 5% deta hai, matlab 7.5 Gbps; 90% hits par origin traffic dugna hokar 15 Gbps ho jaata hai. Segment requests: har viewer har 4 second mein ek segment maangta hai, isliye 25,000 requests per second.

Segment size ki jaanch: 1,500 kbps par 4-second segment 1,500 × 4 / 8 = 750 KB hota hai. 60-second video mein har rung par 60 / 4 = 15 segments hote hain, 4 rungs milakar 60 segment files. 61-second video mein har rung par 16 segments honge, kyunki aakhri 1 second ko bhi apna segment chahiye.

Master manifest rungs ki list rakhta hai; har rung ki apni segment playlist hoti hai. Yeh text playlist hai, YAML nahi:

```text
#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360
rung_800/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=1500000,RESOLUTION=1280x720
rung_1500/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1920x1080
rung_3000/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=2560x1440
rung_6000/index.m3u8
```

### Code mein ABR rung ka chunav

Yeh program upar wala ABR rule hai: naapi gayi bandwidth ka 80% bharosa karo, sabse bada fit rung chuno, aur buffer 4 second se kam ho toh ek rung neeche utar jao. Output padhne se pehle andaaza lagao ki 2,500 kbps par kaunsa rung aayega.

```java AbrDemo.java run
// ABR: pick a rung from measured bandwidth and buffer level.
public class AbrDemo {
    static int pick(int bandwidthKbps, int bufferSec) {
        int[] ladder = {800, 1500, 3000, 6000};
        int usable = (int) (bandwidthKbps * 0.8); // safety factor
        int index = 0; // lowest rung is the fallback
        for (int i = 0; i < ladder.length; i++) {
            if (ladder[i] <= usable) index = i;
        }
        if (bufferSec < 4 && index > 0) index--; // protect the buffer
        return ladder[index];
    }

    public static void main(String[] args) {
        System.out.println("bw 2500 buffer 12 -> " + pick(2500, 12));
        System.out.println("bw 4000 buffer 12 -> " + pick(4000, 12));
        System.out.println("bw 1000 buffer 12 -> " + pick(1000, 12));
        System.out.println("bw 700 buffer 12 -> " + pick(700, 12));
        System.out.println("bw 6000 buffer 2 -> " + pick(6000, 2));
    }
}
```

**Expected output**

```output
bw 2500 buffer 12 -> 1500
bw 4000 buffer 12 -> 3000
bw 1000 buffer 12 -> 800
bw 700 buffer 12 -> 800
bw 6000 buffer 2 -> 1500
```

### Code mein segment aur CDN ka hisaab

Doosra program estimation ke numbers dobara nikaalta hai, taaki formulas imaandaar rahein.

```java SegmentMathDemo.java run
// Segment counts, ladder storage, and CDN origin traffic.
public class SegmentMathDemo {
    public static void main(String[] args) {
        int[] ladder = {800, 1500, 3000, 6000};
        int durationSec = 60;
        int segmentSec = 4;
        int perRung = (durationSec + segmentSec - 1) / segmentSec;
        System.out.println("segments per rung: " + perRung);
        System.out.println("total segment files: " + perRung * ladder.length);
        double totalMb = 0;
        for (int kbps : ladder) {
            double mb = kbps * 60.0 / 8 / 1000; // one minute, in MB
            totalMb += mb;
            System.out.printf("rung %d kbps: %.2f MB per minute%n", kbps, mb);
        }
        System.out.printf("all rungs: %.2f MB per minute%n", totalMb);
        double egressGbps = 100000 * 1500.0 / 1000000;
        System.out.printf("egress at 100k viewers: %.0f Gbps%n", egressGbps);
        System.out.printf("origin at 95%% hit: %.1f Gbps%n", egressGbps * 0.05);
        System.out.printf("origin at 90%% hit: %.1f Gbps%n", egressGbps * 0.10);
    }
}
```

**Expected output**

```output
segments per rung: 15
total segment files: 60
rung 800 kbps: 6.00 MB per minute
rung 1500 kbps: 11.25 MB per minute
rung 3000 kbps: 22.50 MB per minute
rung 6000 kbps: 45.00 MB per minute
all rungs: 84.75 MB per minute
egress at 100k viewers: 150 Gbps
origin at 95% hit: 7.5 Gbps
origin at 90% hit: 15.0 Gbps
```

## Dry run

AbrDemo mein 2,500 kbps par 0.8 factor se 2,000 usable banta hai, sabse bada fit rung 1,500 hai, aur 12-second buffer kuch nahi badalta. 4,000 par usable 3,200, player 3,000 chunta hai. 1,000 par usable theek 800, sabse neeche wala rung fit hai. 700 par usable 560, koi rung fit nahi, fallback 800 chuna jaata hai aur player phir bhi atak sakta hai; ABR bandwidth paida nahi kar sakta. 6,000 par 2 second buffer ho toh usable 4,800 aur pehla chunav 3,000 hai, lekin kam buffer use 1,500 par utaar deta hai.

SegmentMathDemo mein har rung par 15 segments, 4 rungs milakar 60 files. Per-minute size bitrate × 60 / 8 hai; chaaro rungs 84.75 MB per minute. Egress 150 Gbps; origin ko 95% hits par 5% (7.5 Gbps), 90% par 10% (15.0 Gbps).

## Common mistakes

- Saare segments upload hone se pehle manifest publish kar dena, jisse players ko 404 errors milte hain.
- Bina safety factor ke naapi gayi bandwidth ke barabar rung chunna; aam jitter par playback atak jaata hai.
- Segment boundaries ka sab rungs mein ek jagah na hona, ya segment ka keyframe se shuru na hona, jisse beech video ke switches toot jaate hain.
- Live manifest ko lambe samay tak cache karna, jisse players ko naye segments kabhi dikhte hi nahi.
- Har upload ke har rung ko transcode karna, un videos ke bhi jinhe koi nahi dekhta, aur ladder ka kharcha bekaar dena.
- Origin ka hisaab kiye bina CDN hit ratio bolna: 95% se 90% chhota lagta hai lekin origin traffic dugna kar deta hai.

## Summary

- **Segments aur ladder.** 60-second video ko 4-second segments mein kaatne se har rung par 15 segments bante hain; player rung sirf segment boundaries par badalta hai.
- **ABR do signals use karta hai.** Naapi gayi bandwidth ka 80% bharosa karo (2,500 kbps par 1,500 rung chunta hai) aur buffer kam hone par neeche utar jao.
- **Ladder ka kharcha padta hai.** Saare rungs 84.75 MB per minute store karte hain, sirf sabse upar wale rung ke 45 MB ke mukable, isliye popular rungs pehle transcode karo.
- **CDN hit ratio origin ko bachaata hai.** 1,500 kbps par 100,000 viewers ko 150 Gbps chahiye; origin ko 95% hits par 7.5 Gbps aur 90% par 15 Gbps milta hai.
- **Live mein latency ka sauda hota hai.** 4-second segments aur 2 se 3 buffered segments ke saath live deri lagbhag 8 se 12 second ya zyada hoti hai; VOD ko isse farq nahi padta.

Agla chapter search-crawler hai, jahan video bytes chhodkar web pages crawl karenge.

## Practice

1. Bandwidth 5,200 kbps hai aur buffer 12 second par theek hai. AbrDemo wala rule kaunsa rung chunega, aur 6,000 kyun nahi?

:::answer
Usable bandwidth 5,200 × 0.8 = 4,160 kbps hai. 4,160 ya usse neeche ka sabse bada rung 3,000 kbps hai. 6,000 rung ko 6,000 usable chahiye, matlab is safety factor ke saath lagbhag 7,500 kbps naapi gayi bandwidth.
:::

2. Ek 90-second video 6-second segments aur 5 rungs use karta hai. Kul kitni segment files hongi?

:::answer
Har rung par: 90 / 6 = 15 segments. 5 rungs milakar: 15 × 5 = 75 segment files, manifests alag se.
:::

3. 50,000 viewers average 3,000 kbps par dekhte hain aur CDN hit ratio 92% hai. Origin tak kitna traffic pahunchega?

:::answer
Kul egress 50,000 × 3,000 kbps = 150 Gbps hai. Origin 8% misses deta hai: 150 × 0.08 = 12 Gbps.
:::

4. Is chapter ki ladder se 30-minute video ke saare rungs kitni storage lenge?

:::answer
Saare rungs milkar 84.75 MB per minute hain. 30 minutes ke liye: 84.75 × 30 = 2,542.5 MB, lagbhag 2.54 GB.
:::

## Interview Q&A

:::qa
Ek MP4 stream karne ke bajaye video ko segments mein kyun baantte hain?
---
Bolo: "Segments se playback ek chhote download ke baad shuru ho jaata hai, poori file ke baad nahi. Inse player har kuch seconds mein quality badal sakta hai aur CDN sirf wahi hisse cache karta hai jo log sach mein dekhte hain. Ek MP4 in teeno mein se kuch nahi deta."
:::

:::qa
ABR agla rung kaise tay karta hai?
---
Bolo: "Player haal ke segment downloads se throughput ka andaaza lagata hai aur uska sirf ek hissa, jaise 80 percent, bharosa karta hai. Woh sabse bada fit rung chunta hai, aur buffer kam ho toh jaldi neeche utar jaata hai. Upar chadhna dheema rakha jaata hai taaki quality uchhale nahi."
:::

:::qa
Transcoding ladder ka aapko kya kharcha padta hai?
---
Bolo: "Har rung transcode samay aur storage khaata hai; mere example mein saare rungs 84.75 MB per minute store karte hain, sirf sabse upar wale rung ke 45 MB ke mukable. Isliye main popular rungs pehle transcode karta hoon aur baaki maang par jodta hoon. Ladder kharche ka faisla hai, sirf quality ka nahi."
:::

:::qa
Viral spike ke samay origin ko kaise bachaate hain?
---
Bolo: "Segments immutable hote hain, isliye CDN lagbhag sab kuch deta hai aur origin ko sirf misses milte hain. 95 percent hits par origin traffic egress ka 5 percent hota hai. Main request collapsing aur origin shielding jodta hoon taaki miss storm ek origin fetch ban jaaye, hazaaro nahi."
:::

:::qa
Live streaming mein deri kyun hoti hai, aur use kam kaise karte hain?
---
Bolo: "Live segment ko download hone se pehle record aur package hona padta hai, aur player do ya teen segments buffer rakhta hai, isliye 4-second segments ka matlab lagbhag 8 se 12 second ki deri hota hai. Chhote ya partial segments deri kam karte hain, lekin zyada requests aur compression ka kharcha lete hain. VOD mein yeh dikkat nahi hai kyunki poora video pehle se maujood hota hai."
:::

:::qa
Transcode hue video ko kis order mein publish karte hain?
---
Bolo: "Pehle segments, sabse aakhir mein manifest. Agar manifest segments se pehle aa jaaye toh player un files ko maangta hai jo hain hi nahi aur 404 errors milte hain. Pehle ek neeche wala rung publish karna theek hai, bas list mein diya har segment pehle se maujood ho."
:::

## Problems

Is chapter ke peeche ke official docs:

1. [Amazon CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
2. [AWS Elemental MediaConvert](https://docs.aws.amazon.com/mediaconvert/latest/ug/what-is.html)
3. [Amazon S3 performance guidelines](https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html)
4. [HTTP caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)
5. [HTTP range requests (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html#name-range-requests)
6. [Media Source Extensions (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Media_Source_Extensions_API)

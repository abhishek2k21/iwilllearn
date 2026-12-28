---
title: News feed
slug: news-feed
section: system-design
description: "Roz 10M posts ko 200 followers tak fan out karna lagbhag 23,000 timeline writes/s hai; 10,000-follower cutoff se bade authors read par pull hote hain."
tags: [fanout, timeline, ranking]
code: java
interview:
  prompt: "You have 100M daily users, 10M posts a day and one author with 10M followers. In 90 seconds: do you fan out on write or on read, and how do you stop the celebrity post?"
  junior: "Fan out every post on write into follower timelines and cache them. Reads stay one lookup, and the celebrity post is just a bigger batch for the workers."
  senior: "Use a hybrid: push small authors into ids-only timelines, pull authors past a measured cutoff such as 10,000 followers at read time and merge. Normal fan-out is already about 23,000 timeline writes/s, 116,000 at peak; pure push turns one celebrity post into 10M writes. Deduplicate by post id during merge and cutoff changeover, filter deleted posts at read time, and paginate by cursor so new posts do not shift pages."
---

## Why it matters

News feed ko har user ko follow kiye hue logon ki taaza posts tez dikhani hain, har baar jab woh app khole. Asli tension: kaam publish par karein ya feed khulte waqt? Celebrity post pehla tareeka todti hai, zyada follow karne wala dusra. Asli job mein: home timeline, work tool ki activity feed, ya "for you" page jo followed accounts ko recommendations ke saath milata hai.

## Definition

School ka notice board aur personal diary socho. Fan-out on write matlab teacher har diary mein notice chipkaye: padhna turant, chipkana slow. Fan-out on read matlab ek notice board par: post sasta, padhne wale ko jama karna padta hai. News feed dono milata hai: chhote authors followers ki timelines mein chipkaye jate hain, aur bahut bade authors read time par jama hote hain. Timeline post ids rakhti hai, poori posts nahi; post ka content feed dikhte waqt load hota hai.

### Pehle requirements

Functional: post publish karo; followed accounts ki posts feed mein dikhao, nayi ya best pehle; follow aur unfollow support karo; deleted ya hidden posts dikhna band hon; scroll karne par posts repeat ya skip na hon.

Non-functional: feed tez khule, ek second se kaafi kam mein; nayi post followers ki feed mein seconds mein aaye, minutes mein nahi; ek viral author baaki sab ki posts na roke. Kuch seconds ki der aam taur par chalti hai.

### Estimation, math ke saath

Maan lo 100 million daily active users hain. Har user average 200 accounts follow karta hai, roz 5 baar feed kholta hai, aur roz 10 million posts publish hoti hain.

| Item | Math | Result |
| --- | --- | --- |
| Posts per second | 10M / 86,400 s | lagbhag 116 posts/s, 5× peak par 580 |
| Feed reads | 100M × 5 / 86,400 s | lagbhag 5,800 reads/s, peak par 29,000 |
| Fan-out writes | 10M posts × 200 followers | roz 2 billion timeline writes |
| Fan-out write rate | 2B / 86,400 s | lagbhag 23,000 writes/s, peak par 116,000 |
| Ek celebrity post | 10M followers, fan-out on write | ek post ke 10M timeline writes |
| Timeline cache | 500 post ids × 16 bytes | per user lagbhag 8 KB |
| Hot timeline cache | 20M haal ke active users × 8 KB | lagbhag 160 GB |

Fan-out har post ko 200 writes banata hai; wahi baadh design ko sambhalni hai. Saare 100M users cache karna lagbhag 800 GB hoga, isliye sirf haal ke active users cache karo.

### Fan-out on write vs fan-out on read

Fan-out on write (push): author post kare to worker post id har follower ki timeline list mein likh deta hai. Feed padhna phir ek list lookup hai. Lekin 200 followers matlab 200 writes, aur 10M followers matlab 10M writes, jo queue ko jaam karke ek celebrity ke peeche aam posts rok sakte hain.

Fan-out on read (pull): post ek baar save hoti hai, author ki apni list mein. User feed khole to service har followed account ki taaza posts padhkar merge karti hai. Likhna sasta hai, lekin 200 accounts follow karne wale ki har feed open 200 lists merge karti hai, aur 5,800 reads/s par yeh kaam jama ho jata hai.

Hybrid: 10,000-follower cutoff se chhote authors push, bade pull. Cutoff tuning knob hai, magic number nahi. Ek post ek hi raaste se jaye; merge post id se deduplicate bhi karta hai.

### Ranking vs chronological

Chronological order simple aur predictable hai: nayi post pehle, samjhane mein aasaan, page karne mein aasaan. Uski kamzori volume hai: 200 active accounts follow karne wala user achhi purani posts nayi posts ki baadh ke neeche kho deta hai.

Ranking recency, affinity aur engagement se score karke best pehle dikhati hai. Samjhane mein mushkil hai aur pehle kuch sau candidates jama karke top 20 chunne padte hain. Yeh timeline lists ke upar baithti hai, fan-out ki jagah nahi leti.

Pagination cursor se hoti hai, page number se nahi: client last dekhi post id aur timestamp bhejta hai, server uske baad ki posts deta hai. Scroll ke beech nayi posts aane se page shift nahi hota aur repeat nahi hota.

### Feed cache aur invalidation

Pushed timelines cache mein post ids ki sorted lists hain, nayi 500 tak trim. Yeh copy purani pad sakti hai; invalidation mushkil hissa hai:

- Post deleted ya private hui: use laakhon timelines se hatana mehnga hai. Post ko deleted mark karo, feed read hote waqt use filter kar do, aur timeline entries background mein saaf karo. Read-time filter hi deletion ko turant mehsoos karata hai.
- Author block ya unfollow hua: wahi tareeka. Us author ki posts read time par filter karo; har timeline dobara mat likho.
- Post edit hui: timelines sirf id rakhti hain, content read time par taaza load hota hai, isliye edit bina timeline chhue dikhta hai.
- Inactive followers: jo timelines koi padhta hi nahi, unmein push karna writes barbaad hai. Lambe samay se inactive users ka fan-out chhodo; wapas aane par unki timeline dobara banao.

Imaandar summary: timeline cache eventually consistent hai. Deletion aur blocking read time par lagu hote hain, har cached copy ko dhoondhkar nahi.

### Production trade-offs

| Point | Fan-out on write | Fan-out on read | Hybrid |
| --- | --- | --- | --- |
| Post cost | Har follower ke liye ek write | Kul ek write | Chhote push, bade pull |
| Feed read cost | Ek list lookup | Saari followed lists merge | Ek list aur kuch pulls |
| Celebrity post | 10M writes, queue spike | Ek write | Ek write |
| Freshness | Fan-out ke baad seconds mein | Agle read par turant | Mila-jula, dono seconds mein |
| Asli risk | Write ki baadh, purani cache copies | Zyada follow karne walon ke slow reads | Do raaste consistent rakhna |

Yahan sahi pick: measured cutoff ke saath hybrid, sirf ids wali timelines, deletion read time par filter, aur cursor pagination.

### Failure modes

- Peak par celebrity post: 10M writes queue jaam karte hain. Cutoff use pull par bhejta hai; workers alag rakho taaki ek author baakiyon ko na roke.
- Fan-out worker peeche reh gaya: feed thodi purani posts dikhati hai. Jo tayyar hai woh dikhao aur catch up karo; posting ko fan-out ke khatm hone par mat roko.
- Author cutoff paar kar gaya: sirf nayi posts pull par jayein. Deduplication duplicate rokta hai; alag promote-demote thresholds flip-flop rokte hain.
- Cache kho gaya: timelines post store aur follow graph se dobara banti hain. Rebuild ke samay reads slow hote hain, lekin posts nahi khoti, kyunki cache kabhi source of truth thi hi nahi.
- Deleted post cached timelines mein ab bhi hai: read-time filter use turant chhupa deta hai; background cleanup entries baad mein hatata hai.

## Example

Chhote author ki post id 200 timelines mein push hoti hai; celebrity post ek baar save hoti hai. Feed khulne par timeline aur pulled posts merge, deduplicate aur rank hote hain.

:::diagram
title: Chhote authors push karte hain, celebrity read par pull hote hain
caption: Chhote author ki post har follower timeline mein likhi jati hai. Celebrity post ek baar save hoti hai aur follower ke feed kholne par merge hoti hai.
lane: author | fan-out worker | follower timelines
lane: celebrity | post store | feed reader
:::

```json
{
  "userId": "u88",
  "items": [
    { "postId": "p902", "authorId": "celeb1", "source": "pull" },
    { "postId": "p899", "authorId": "friend4", "source": "timeline" }
  ],
  "nextCursor": "p899"
}
```

Yeh program hybrid rule lagata hai: cutoff par ya usse chhote authors fan out on write karte hain, usse bade ek baar store hote hain, aur merge post id se deduplicate karta hai.

```java HybridFanout.java run
import java.util.ArrayList;
import java.util.HashSet;

public class HybridFanout {
    static final int CUTOFF = 10000;

    public static void main(String[] args) {
        String[] authors = {"friend4", "celeb1"};
        int[] followers = {200, 50000};
        int totalWrites = 0;

        for (int i = 0; i < authors.length; i++) {
            if (followers[i] <= CUTOFF) {
                totalWrites += followers[i];
                System.out.println(authors[i] + ": push, " + followers[i] + " timeline writes");
            } else {
                totalWrites += 1;
                System.out.println(authors[i] + ": pull, 1 write, merged at read time");
            }
        }
        System.out.println("total writes: " + totalWrites);

        // Merge pushed timeline with pulled posts; p899 arrives twice, keep one
        String[] timeline = {"p899", "p870"};
        String[] pulled = {"p902", "p899"};
        ArrayList<String> feed = new ArrayList<>();
        HashSet<String> seen = new HashSet<>();
        for (String id : pulled) {
            if (seen.add(id)) feed.add(id);
        }
        for (String id : timeline) {
            if (seen.add(id)) feed.add(id);
        }
        System.out.println("merged feed: " + feed);
    }
}
```

**Expected output**

```output
friend4: push, 200 timeline writes
celeb1: pull, 1 write, merged at read time
total writes: 201
merged feed: [p902, p899, p870]
```

Dusra program teen candidate posts ko score karta hai aur ranked order ko chronological order se compare karta hai. Score affinity aur likes ko inaam deta hai, aur likes ko age se divide karta hai taaki purani posts pheeki padein.

```java FeedRanker.java run
import java.util.Arrays;

// Rank score: affinity dominates, likes decay with age.
public class FeedRanker {
    static int score(int affinity, int likes, int ageHours) {
        return affinity * 20 + likes / (ageHours + 1);
    }

    public static void main(String[] args) {
        String[] posts = {"p1", "p2", "p3"};
        int[] affinity = {3, 1, 2};
        int[] likes = {90, 10, 400};
        int[] ageHours = {2, 1, 5};

        Integer[] ranked = {0, 1, 2};
        Arrays.sort(ranked, (a, b) ->
            score(affinity[b], likes[b], ageHours[b])
            - score(affinity[a], likes[a], ageHours[a]));

        for (int i : ranked) {
            System.out.println(posts[i] + " score " + score(affinity[i], likes[i], ageHours[i]));
        }
        System.out.println("chronological first: p2 (age 1h)");
        System.out.println("ranked first: " + posts[ranked[0]]);
    }
}
```

**Expected output**

```output
p3 score 106
p1 score 90
p2 score 25
chronological first: p2 (age 1h)
ranked first: p3
```

Ranking purani, zyada pasand ki gayi p3 ko pehle rakhti hai; chronological order sabse nayi p2 se shuru hota.

## Dry run

Pehle program mein friend4 ke 200 followers hain, 10,000 cutoff par ya usse neeche, isliye post ki keemat 200 timeline writes hai. celeb1 ke 50,000 followers hain, cutoff se upar, isliye post ki keemat 1 write hai aur woh read time par pull hoti hai; kul writes 201 hain. Merge pehle pulled posts padhta hai, p902 phir p899, phir timeline, jahan p899 pehle se dekha hua hai aur chhod diya jata hai, phir p870, isliye bina duplicate ke [p902, p899, p870] milta hai. Dusre program mein p1 ka score 3×20 + 90/3 = 90, p2 ka 1×20 + 10/2 = 25, aur p3 ka 2×20 + 400/6 = 40 + 66 = 106 hai, isliye ranked order p3, p1, p2 hai, jabki chronological order sabse nayi p2 se shuru hota hai.

## Common mistakes

- Har author ke liye fan-out on write. Ek 10M-follower post 10M timeline writes ban jati hai aur sabke liye queue rok deti hai.
- Har author ke liye fan-out on read. 200 accounts follow karne wale ki har feed open 200 lists merge karti hai, lagbhag 5,800 reads/s par.
- Bina deduplication ke ek hi post par dono raaste chalana, isliye followers use do baar dekhte hain.
- Timelines mein poori post copies rakhna. Edit aur deletion ko phir laakhon jagah updates chahiye; post ids rakho aur content read time par load karo.
- Post ko har cached timeline se hatane ke baad hi chhupane ki koshish. Use deleted mark karke read time par filter karo; cache background mein saaf karo.
- Live feed par page-number pagination. Nayi posts pages shift karke repeat karati hain; cursor use karo.

## Summary

- Roz 10M posts aur har ek ke 200 followers par pure fan-out on write average lagbhag 23,000 timeline writes/s aur peak par lagbhag 116,000 hai.
- Hybrid fan-out chhote authors ko follower timelines mein push karta hai aur cutoff, yahan 10,000 followers, se bade authors ko read time par pull karta hai.
- Timelines sirf post ids rakhti hain, isliye edits bina cache update ke dikhte hain aur deletions read-time filter se chhupti hain.
- Ranking candidates ko affinity, likes aur age jaise signals se score karti hai; chronological order simple aur predictable hai. Soch kar chuno.
- Cursor pagination aur merge-time deduplication scroll ko repeat se bachate hain jab beech mein nayi posts aayein.

Agla chapter 2PC aur saga hai, jo batata hai ki multi-step writes services ke beech consistent kaise rakhein.

## Practice

1. Ek feed app mein roz 5M posts hain, aur authors ke average 300 followers hain. Pure fan-out on write par roz ke aur per second fan-out writes ka estimate lagao. Ek author ke 2M followers hain; unki ek post ki keemat dono raaston par kya hai?

:::answer
Fan-out writes: 5M × 300 = roz 1.5 billion, jo 1.5B / 86,400 s hai, average lagbhag 17,400 writes/s. 2M-follower author ki post write raaste par 2M timeline writes hai, aur pull raaste par 1 write aur read-time merge, isliye aise authors cutoff ke upar rehte hain.
:::

2. Is chapter ke scoring rule se affinity 4, likes 120 aur age 3 hours wali post ka score nikalo, aur affinity 2, likes 30 aur age 0 hours wali ka bhi. Kaun si pehle rank karegi, aur chronological mein kaun si pehle hai?

:::answer
Pehli post: 4×20 + 120/4 = 80 + 30 = 110. Dusri post: 2×20 + 30/1 = 40 + 30 = 70. Purani post 110 ke saath pehle rank karti hai, jabki chronological order age-0 wali post ko pehle rakhta hai.
:::

3. Ek user us author ko unfollow karta hai jiski posts uski cached timeline ka aadha hissa bharti hain. Kya tum timeline turant dobara likhoge? Uske bajaye kya karoge, aur user ko kya dikhega?

:::answer
Nahi. Har unfollow par timelines dobara likhna mehnga aur slow hai. Us author ki posts read time par filter kar do, isliye user ko woh turant dikhna band ho jayengi, aur cached entries purani padti rahengi ya background mein saaf hongi. Wahi read-time filter blocks aur deleted posts ko bhi sambhalta hai.
:::

## Interview Q&A

:::qa
Fan-out on write ya fan-out on read: kaun sa chunoge?
---
Dono, author ke size se baant kar. Cutoff se chhote authors fan out on write karte hain, isliye feed reads ek list lookup hain. Usse bade authors, jaise 10M followers wala celebrity, ek baar save hokar read time par pull hote hain, isliye ek post 10M writes nahi bana sakti.
:::

:::qa
News feed ka load kaise estimate karte ho?
---
100M daily users roz 5 baar feed kholein to reads lagbhag 5,800 per second hain. Roz 10M posts 200 followers tak fan out hon to timeline writes average lagbhag 23,000 per second hain. Post rate nahi, write ki baadh design chalati hai.
:::

:::qa
Ranked feed ya chronological feed?
---
Chronological simple, predictable aur page karne mein aasaan hai. Ranking candidates ko recency, affinity aur engagement se score karti hai, isliye achhi purani posts dabti nahi, keemat explainability ki hai. Main default ranked rakhunga aur chronological option bhi dunga.
:::

:::qa
Post delete ho jaye to cached timelines se kaise gayab hoti hai?
---
Post post store mein deleted mark hoti hai aur feed read hote waqt filter ho jati hai, isliye turant gayab ho jati hai. Cached timeline entries baad mein background mein saaf hoti hain. Timelines sirf post ids rakhti hain, isliye edits bhi bina cache chhue dikhte hain.
:::

:::qa
Scroll karte waqt duplicates aur repeats kaise rokte ho?
---
Ek post ek hi fan-out raaste se jati hai, merge post id se deduplicate karta hai, aur pagination page numbers ke bajaye last dekhi post ka cursor use karti hai, isliye beech mein aayi nayi posts page shift nahi karti.
:::

:::qa
Author celebrity cutoff paar kar jaye to kya hota hai?
---
Sirf nayi posts pull raaste par jati hain; purani pushed entries apne aap purani pad jati hain. Merge mein post id se deduplication badlav ko sambhalta hai, aur promote-demote ke alag thresholds author ko dono raaston ke beech flip-flop karne se rokte hain.
:::

## Problems

Sorted sets, queues aur caching ke official references jo is design ke peeche hain:

1. [Redis sorted sets](https://redis.io/docs/latest/develop/data-types/sorted-sets/)
2. [Amazon SQS fan-out workers](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
3. [DynamoDB modeling patterns](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-modeling-nosql.html)
4. [PostgreSQL limit and cursor-style queries](https://www.postgresql.org/docs/current/queries-limit.html)
5. [HTTP caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)
6. [MDN HTTP caching guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)

---
title: News feed
slug: news-feed
section: system-design
description: "10M posts a day fanned out to 200 followers each is about 23,000 timeline writes/s; authors past a 10,000-follower cutoff are pulled on read instead."
tags: [fanout, timeline, ranking]
code: java
interview:
  prompt: "You have 100M daily users, 10M posts a day and one author with 10M followers. In 90 seconds: do you fan out on write or on read, and how do you stop the celebrity post?"
  junior: "Fan out every post on write into follower timelines and cache them. Reads stay one lookup, and the celebrity post is just a bigger batch for the workers."
  senior: "Use a hybrid: push small authors into ids-only timelines, pull authors past a measured cutoff such as 10,000 followers at read time and merge. Normal fan-out is already about 23,000 timeline writes/s, 116,000 at peak; pure push turns one celebrity post into 10M writes. Deduplicate by post id during merge and cutoff changeover, filter deleted posts at read time, and paginate by cursor so new posts do not shift pages."
---

## Why it matters

A news feed must show each user fresh posts from people they follow, fast, every time they open the app. The core tension is when to do the work: copy a post into every follower's timeline when it is published, or gather posts when the feed is opened. Where you'll see this in a real job: a home timeline, an activity feed in a work tool, or a "for you" page that mixes followed accounts with recommendations.

## Definition

Think of a school notice board and a personal diary. Fan-out on write is like a teacher pasting a notice into every student's diary: reading your diary is instant, but pasting into 10,000 diaries takes long. Fan-out on read is like one notice on the board: posting is one paste, but every student must walk to the board and collect notices when they want to read. A news feed combines both: small authors are pasted into followers' timelines, and very large authors are collected at read time. The timeline stores post ids, not full posts; the post content is loaded when the feed is shown.

### Requirements first

Functional: publish a post; show a feed of posts from followed accounts, newest or best first; support follow and unfollow; deleted or hidden posts must stop showing; scrolling must not repeat or skip posts.

Non-functional: feed opens fast, in well under a second; a new post appears in followers' feeds within seconds, not minutes; one viral author must not stall everyone else's posts. A few seconds of delay is normally acceptable.

### Estimation, with the math shown

Assume 100 million daily active users. Each follows 200 accounts on average, opens the feed 5 times a day, and 10 million posts are published a day.

| Item | Math | Result |
| --- | --- | --- |
| Posts per second | 10M / 86,400 s | about 116 posts/s, about 580 at 5× peak |
| Feed reads | 100M × 5 / 86,400 s | about 5,800 reads/s, about 29,000 at peak |
| Fan-out writes | 10M posts × 200 followers | 2 billion timeline writes/day |
| Fan-out write rate | 2B / 86,400 s | about 23,000 writes/s, about 116,000 at peak |
| One celebrity post | 10M followers, fan-out on write | 10M timeline writes for one post |
| Timeline cache | 500 post ids × 16 bytes | about 8 KB per user |
| Hot timeline cache | 20M recently active users × 8 KB | about 160 GB |

Reads outnumber posts about 50 to 1, but fan-out turns each post into 200 small writes. That write flood, and the celebrity spike inside it, is what the design must control. Caching a timeline for all 100M users would be about 800 GB, so cache only recently active users and rebuild the rest on return.

### Fan-out on write vs fan-out on read

Fan-out on write (push): when an author posts, a worker writes the post id into each follower's timeline list. Reading a feed is then one list lookup. But 200 followers means 200 writes, and 10M followers means 10M writes, which can clog the queue behind one celebrity.

Fan-out on read (pull): the post is saved once, in the author's own list. When a user opens the feed, the service reads recent posts from every followed account and merges them. Writing is cheap, but following 200 accounts makes every feed open merge 200 lists, and at 5,800 reads/s that adds up.

The hybrid answer: authors below a follower cutoff, say 10,000 followers, use fan-out on write. Authors above it are pulled at read time, so their post is one write and each reader merges in a few celebrity lists. The cutoff is a tuning knob based on measured cost, not a magic number. One post must travel one path only; if it is both pushed and pulled, followers see it twice, so the merge also deduplicates by post id as a safety net.

### Ranking vs chronological

Chronological order is simple and predictable: newest first, easy to explain, easy to page through. Its weakness is volume: a user following 200 active accounts misses good older posts under a flood of new ones.

Ranking scores candidate posts, for example by recency, the reader's past interaction with the author (affinity), and engagement like likes and comments, then shows the best first. It can surface better posts, but it is harder to explain, can feel unpredictable, and needs candidate generation first: gather a few hundred recent candidates, score them, show the top 20. Ranking sits on top of the same timeline lists; it does not replace fan-out. "Ranked, with a chronological option" is a fair production answer.

Pagination uses a cursor, not page numbers: the client sends the last seen post id and timestamp, and the server returns posts after that point. New posts arriving while scrolling then do not shift the page and cause repeats.

### Feed cache and invalidation

Pushed timelines usually live in a cache as sorted lists of post ids, trimmed to the newest 500 or so. That cache is a copy, so it can go stale, and invalidation is the hard part:

- Post deleted or made private: removing it from millions of timelines is expensive. Mark the post deleted, filter it out at read time, and clean timeline entries in the background. The read-time filter makes deletion feel instant.
- Author blocked or unfollowed: same approach. Filter that author's posts at read time; do not rewrite every timeline.
- Post edited: timelines hold only the post id, and content is loaded fresh at read time, so edits show up without touching timelines. This is a strong reason to store ids, not copies of the post.
- Inactive followers: pushing into timelines nobody reads wastes writes. Skip fan-out for long-inactive users; rebuild their timeline when they return.

The honest summary: the timeline cache is eventually consistent. Deletion and blocking are enforced at read time, not by hunting down every cached copy.

### Trade-offs in production

| Point | Fan-out on write | Fan-out on read | Hybrid |
| --- | --- | --- | --- |
| Post cost | One write per follower | One write total | Small authors push, large pull |
| Feed read cost | One list lookup | Merge all followed lists | One list plus a few pulls |
| Celebrity post | 10M writes, queue spike | One write | One write |
| Freshness | Seconds, after fan-out | Immediate on next read | Mixed, both within seconds |
| Main risk | Write flood, stale cache copies | Slow reads for heavy followers | Two paths to keep consistent |

Fair pick here: hybrid with a measured cutoff, ids-only timelines, deletion filtered at read time, and cursor pagination.

### Failure modes

- Celebrity posts during peak: with pure fan-out on write, 10M timeline writes clog workers and delay everyone. The cutoff routes that author to pull, and fan-out workers are separated so one author cannot starve others.
- Fan-out worker falls behind: feeds show slightly old posts. Show what is ready and catch up; do not block posting on fan-out.
- Author crosses the cutoff: switch the path only for new posts, and deduplicate by post id during merge so the changeover cannot double-show a post. A small gap between the promote and demote thresholds stops flip-flopping.
- Cache loss: timelines rebuild from the post store and follow graph. Reads slow during rebuild, but posts survive: the cache was never the source of truth.
- Deleted post still in cached timelines: the read-time filter hides it immediately; background cleanup removes the entries later.

## Example

A small author posts and the post id is pushed into 200 follower timelines. A celebrity posts and the post is saved once. When a follower opens the feed, the service reads the pushed timeline, pulls recent celebrity posts, deduplicates, ranks or sorts, and loads the post content for the top items.

:::diagram
title: Small authors push, celebrities are pulled at read time
caption: A post from a small author is written into each follower timeline. A celebrity post is saved once and merged in when a follower opens the feed.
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

This program applies the hybrid rule: authors at or below the cutoff fan out on write, authors above it are stored once, and the merge deduplicates by post id.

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

The second program scores three candidate posts and compares ranked order with chronological order. The score rewards affinity and likes, and divides likes by age so old posts fade.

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

Ranking puts the older, well-liked p3 first; chronological order would start with the newest, p2.

## Dry run

In the first program, friend4 has 200 followers, at or below the 10,000 cutoff, so the post costs 200 timeline writes. celeb1 has 50,000 followers, above the cutoff, so the post costs 1 write and is pulled at read time; total writes are 201. The merge reads pulled posts first, p902 then p899, then the timeline, where p899 is already seen and skipped, then p870, giving [p902, p899, p870] with no duplicate. In the second program, p1 scores 3×20 + 90/3 = 90, p2 scores 1×20 + 10/2 = 25, and p3 scores 2×20 + 400/6 = 40 + 66 = 106, so ranked order is p3, p1, p2, while chronological order starts with p2, the newest.

## Common mistakes

- Fan-out on write for every author. One 10M-follower post becomes 10M timeline writes and stalls the queue for everyone.
- Fan-out on read for every author. A user following 200 accounts makes every feed open merge 200 lists, at about 5,800 reads/s.
- Running both paths for the same post without deduplication, so followers see it twice.
- Storing full post copies in timelines. Edits and deletions then need updates in millions of places; store post ids and load content at read time.
- Trying to delete a post from every cached timeline before hiding it. Mark it deleted and filter at read time; clean the cache in the background.
- Page-number pagination on a live feed. New posts shift pages and cause repeats; use a cursor.

## Summary

- At 10M posts a day and 200 followers each, pure fan-out on write is about 23,000 timeline writes/s on average and about 116,000 at peak.
- Hybrid fan-out pushes small authors into follower timelines and pulls authors above a cutoff, here 10,000 followers, at read time.
- Timelines store post ids only, so edits appear without cache updates and deletions are hidden by a read-time filter.
- Ranking scores candidates by signals like affinity, likes, and age; chronological order is simpler and predictable. Pick deliberately.
- Cursor pagination and merge-time deduplication keep scrolling free of repeats when new posts arrive mid-scroll.

Next chapter is 2PC and saga, about keeping multi-step writes consistent across services.

## Practice

1. A feed app has 5M posts a day, and authors average 300 followers. Estimate fan-out writes per day and per second under pure fan-out on write. One author has 2M followers; what does one of their posts cost on each path?

:::answer
Fan-out writes: 5M × 300 = 1.5 billion per day, which is 1.5B / 86,400 s, about 17,400 writes/s on average. The 2M-follower author costs 2M timeline writes per post on the write path, and 1 write plus read-time merge on the pull path, which is why authors like that sit above the cutoff.
:::

2. Using this chapter's scoring rule, score a post with affinity 4, likes 120, and age 3 hours, and a post with affinity 2, likes 30, and age 0 hours. Which ranks first, and which is first chronologically?

:::answer
First post: 4×20 + 120/4 = 80 + 30 = 110. Second post: 2×20 + 30/1 = 40 + 30 = 70. The older post ranks first with 110, while chronological order puts the age-0 post first.
:::

3. A user unfollows an author whose posts fill half their cached timeline. Do you rewrite the timeline at once? What do you do instead, and what does the user see?

:::answer
No. Rewriting timelines on every unfollow is expensive and slow. Filter that author's posts out at read time, so the user stops seeing them immediately, and let the cached entries age out or be cleaned in the background. The same read-time filter handles blocks and deleted posts.
:::

## Interview Q&A

:::qa
Fan-out on write or fan-out on read: which do you pick?
---
Both, split by author size. Authors below a follower cutoff fan out on write, so feed reads are one list lookup. Authors above it, like a celebrity with 10M followers, are saved once and pulled at read time, so one post cannot create 10M writes.
:::

:::qa
How do you estimate the load of a news feed?
---
With 100M daily users opening the feed 5 times, reads are about 5,800 per second. With 10M posts a day fanned out to 200 followers each, timeline writes are about 23,000 per second on average. The write flood, not the post rate, drives the design.
:::

:::qa
Ranked feed or chronological feed?
---
Chronological is simple, predictable, and easy to page. Ranking scores candidates by recency, affinity, and engagement, so good older posts are not buried, at the cost of explainability. I would rank by default and keep a chronological option.
:::

:::qa
A post is deleted. How does it disappear from cached timelines?
---
The post is marked deleted in the post store and filtered out when the feed is read, so it vanishes immediately. Cached timeline entries are cleaned later in the background. Timelines store only post ids, so edits also appear without touching the cache.
:::

:::qa
How do you stop duplicates and repeats while scrolling?
---
One post travels one fan-out path, the merge deduplicates by post id, and pagination uses a cursor of last seen post instead of page numbers, so new posts arriving mid-scroll do not shift the page.
:::

:::qa
What happens when an author crosses the celebrity cutoff?
---
Only new posts switch to the pull path; older pushed entries age out naturally. Deduplication by post id during merge covers the changeover, and separate promote and demote thresholds stop the author flip-flopping between paths.
:::

## Problems

Official references on sorted sets, queues, and caching behind this design:

1. [Redis sorted sets](https://redis.io/docs/latest/develop/data-types/sorted-sets/)
2. [Amazon SQS fan-out workers](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html)
3. [DynamoDB modeling patterns](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-modeling-nosql.html)
4. [PostgreSQL limit and cursor-style queries](https://www.postgresql.org/docs/current/queries-limit.html)
5. [HTTP caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)
6. [MDN HTTP caching guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)

---
title: "Video streaming"
slug: video-streaming
section: system-design
description: "Transcoding ladder cost, 4-second segments, ABR rung choice at 2,500 kbps, CDN hit ratio, and live versus VOD latency, with estimation math."
tags: ["hls", "bitrate", "segment"]
code: java
interview:
  prompt: "Users upload long videos and 100,000 viewers watch at once, some live. In 90 seconds: what does the transcode ladder cost, how do segments and ABR work, and where does the CDN help?"
  junior: "Store the original, transcode every quality upfront and serve it from a CDN. Players can pick the highest quality their connection allows."
  senior: "Transcode a ladder but publish popular rungs first: four rungs total 84.75 MB per minute, about 1.9 times the top rung alone, so a one-hour video stores about 5.1 GB and costs about $2.40 to transcode. Serve 4-second segments, shorter only when live latency data demands it, and let ABR step down on buffer with a safety factor before stepping up. At 100,000 viewers averaging 1,500 kbps, egress is 150 Gbps; a 95% CDN hit ratio leaves 7.5 Gbps on origin versus 15 Gbps at 90%. Publish the manifest after segments exist, in one atomic flip, and collapse origin requests against a viral miss storm."
---

## Why it matters

Think of the same notes photocopied in small, medium, and large print, then cut page by page. A reader with weak eyes picks large print; a reader in a hurry picks small print; nobody waits for the whole book before page one. Video streaming does exactly this: one video is copied into several quality sizes and cut into short pieces, and the player picks the size that fits the network right now.

Serve one big MP4 instead, and a viewer on slow mobile data stalls, while a viewer on fast fiber gets the same file as everyone else. The interviewer wants the pipeline (upload, transcode, segment, CDN, player) and the math behind each choice. Where you'll see this in a real job: course videos, reels, live classes, and any "watch" button.

## Definition

Video streaming means the player downloads a video in short segments, usually 4 seconds each, and can switch quality at every segment boundary. The set of quality copies is the bitrate ladder; in this chapter it is 800, 1,500, 3,000, and 6,000 kbps. A manifest (HLS `.m3u8` or DASH `.mpd`) lists the rungs and their segment URLs. Adaptive bitrate (ABR) is the player logic that measures download speed and buffer level, then requests the next segment from a rung that fits.

Tiny example: at 2,500 kbps measured bandwidth, the player does not ask for the 3,000 kbps rung. With a safety factor it asks for 1,500 kbps, as the first demo shows.

### Requirements first

Functional: a creator uploads a video; the system transcodes it without blocking the upload; a viewer starts playing quickly, seeks, and keeps playing when the network slows. Live streaming adds one more need: viewers should see events seconds after they happen, not minutes.

Non-functional: fast start, rare stalls, and low serving cost, because video bytes are huge. Uploads are write-once and read-many, so spend effort once at transcode time to make every later read cheap.

### How the pipeline works

The raw upload lands in object storage first. Then an asynchronous transcode job (often a DAG: split, encode in parallel, package) produces every rung and cuts each rung into 4-second segments. Segment boundaries must align across rungs, and each segment should start with a keyframe, otherwise switching rungs mid-video shows garbage or a gap. Only after the segments exist does the packager publish the manifest; publishing early sends players to segment URLs that return 404.

Segments are immutable files with predictable names, so a CDN caches them at edge locations near viewers. The origin (object storage) only serves cache misses: the first viewer in a region, or a cold long-tail video nobody watched recently. The manifest is tiny and changes for live streams, so it gets a very short cache time or none; segments never change, so they cache for long.

ABR logic runs in the player, not the server. Before each segment, the player estimates throughput from recent downloads, applies a safety factor (this chapter uses 0.8, so only 80% of measured speed is trusted), and picks the highest rung that fits. Buffer level is the second signal: if only a few seconds are buffered, step down even if throughput looks fine, because one slow segment would stall playback. Switching up is deliberately slower than switching down; jumping up and down every segment (oscillation) looks worse than staying one rung lower.

Live and VOD differ mainly in latency. For VOD, the whole video exists, so the player can buffer many segments ahead and latency does not matter. For live, a segment cannot be downloaded before it is recorded and packaged, and players usually keep 2 to 3 segments buffered, so 4-second segments typically mean roughly 8 to 12 seconds or more of delay. Shorter segments or low-latency partial segments cut that delay, at the cost of more requests and weaker compression.

### Trade-offs

| Choice | Gain | Cost | Pick when |
| --- | --- | --- | --- |
| More ladder rungs | Finer quality steps, fewer stalls | More transcode time and storage per video | Audience networks vary a lot |
| Longer segments (10s) | Fewer requests, better compression, better CDN caching | Slower ABR reaction, higher live latency | VOD catalog, cost-sensitive |
| Shorter segments (2s) | Faster quality switch, lower live latency | Twice the requests of 4s, larger manifests | Live events where delay matters |
| Pre-warming CDN | First viewers hit the edge, not origin | You pay to push videos nobody may watch | A known launch or viral push |
| Transcode everything upfront | Every rung ready at publish | Pays full cost for videos nobody watches | Small catalog, predictable views |

Which one should you pick? Start with 4-second segments and a small ladder, transcode the popular rungs first, and add rungs or shorter segments only when stall or latency data says so.

### Failure modes and mitigations

A manifest published before its segments exist gives players 404 errors. Mitigation: write segments first, publish the manifest last, and make publish one atomic pointer flip.

A poison video (corrupt or unusual codec) can crash transcode workers again and again. Mitigation: retry with a limit, quarantine the file after repeated failures, and tell the creator instead of looping forever.

A transcode backlog delays publishing. Mitigation: split long videos at keyframes and encode in parallel; publish a low rung first so the video is watchable while higher rungs finish and join the manifest later.

A viral video causes a CDN miss storm: many edge locations miss at once and hammer the origin. Mitigation: request collapsing at the edge (one origin fetch shared by waiting viewers), origin shielding, and pre-warming for expected spikes.

ABR oscillation makes quality bounce every few seconds. Mitigation: safety factor, buffer-based step-down, and requiring sustained headroom before stepping up.

A live ingest failure freezes the stream. Mitigation: backup ingest endpoint, a clear "reconnecting" player state, and recorded segments stay playable as VOD.

## Example

### Estimation: ladder cost, storage, CDN

One minute of video at each rung: size = bitrate × 60 / 8. That gives 6 MB at 800 kbps, 11.25 MB at 1,500, 22.5 MB at 3,000, and 45 MB at 6,000. All four rungs together are 84.75 MB per minute, about 1.9 times the top rung alone (84.75 / 45). A one-hour video therefore stores about 5.1 GB across rungs (84.75 × 60 = 5,085 MB).

Transcoding cost scales with rungs and minutes. Assume, only for this estimate, $0.01 per minute per rung. Four rungs cost $0.04 per minute, so a 60-minute video costs $2.40 to transcode. At 1,000 uploaded hours per day, that is 60,000 minutes × $0.04 = $2,400 per day, and new storage of about 5.1 TB per day. This is why big platforms transcode popular rungs first and may skip rarely watched rungs for cold videos: the ladder is not free.

Viewing side: 100,000 concurrent viewers at an average 1,500 kbps need 150 Gbps of egress. At a 95% CDN hit ratio, origin serves 5%, which is 7.5 Gbps; at 90% hits, origin traffic doubles to 15 Gbps. Segment requests: one per viewer every 4 seconds, so 25,000 requests per second.

Segment size check: a 4-second segment at 1,500 kbps is 1,500 × 4 / 8 = 750 KB. A 60-second video has 60 / 4 = 15 segments per rung, 60 segment files across 4 rungs. A 61-second video has 16 segments per rung, because the last 1 second still needs its own segment.

The master manifest lists rungs; each rung has its own playlist of segments. This is a text playlist, not YAML:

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

### ABR rung choice in code

This program is the ABR rule from above: trust 80% of measured bandwidth, pick the highest rung that fits, step down one rung if the buffer is under 4 seconds. Guess the rung for 2,500 kbps before reading the output.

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

### Segment and CDN math in code

The second program recomputes the estimation numbers, so the formulas stay honest.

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

In AbrDemo, 2,500 kbps with the 0.8 safety factor gives 2,000 kbps usable, so the highest fitting rung is 1,500 and the healthy 12-second buffer changes nothing. At 4,000 kbps, usable is 3,200, so the player picks 3,000. At 1,000 kbps, usable is exactly 800, so the lowest rung fits. At 700 kbps, usable is 560 and no rung fits, so the fallback lowest rung 800 is chosen and the player may still stall; ABR cannot invent bandwidth. At 6,000 kbps with only 2 seconds buffered, usable is 4,800 and the first pick is 3,000, but the low buffer steps it down to 1,500 so the next segment arrives sooner.

In SegmentMathDemo, 60 seconds with 4-second segments gives 15 segments per rung and 60 files across 4 rungs. Each rung's per-minute size is bitrate × 60 / 8, converted to MB, and the four rungs add to 84.75 MB per minute. Egress is 100,000 viewers × 1,500 kbps = 150 Gbps; origin sees 5% of that at a 95% hit ratio (7.5 Gbps) and 10% at 90% (15.0 Gbps).

## Common mistakes

- Publishing the manifest before all segments are uploaded, so players get 404 errors.
- Picking a rung equal to measured bandwidth with no safety factor; normal jitter then stalls playback.
- Segment boundaries that do not align across rungs, or segments without a starting keyframe, breaking mid-video switches.
- Caching the live manifest for long, so players never see new segments.
- Transcoding every rung for every upload, including videos nobody watches, and paying ladder cost for nothing.
- Quoting CDN hit ratio without origin math: 95% to 90% sounds small but doubles origin traffic.

## Summary

- **Segments plus ladder.** A 60-second video cut into 4-second segments gives 15 segments per rung; the player switches rungs only at segment boundaries.
- **ABR uses two signals.** Trust 80% of measured bandwidth (2,500 kbps picks the 1,500 rung) and step down when the buffer runs low.
- **The ladder costs money.** All rungs store 84.75 MB per minute versus 45 MB for the top rung alone, so transcode popular rungs first.
- **CDN hit ratio protects origin.** 100,000 viewers at 1,500 kbps need 150 Gbps; origin sees 7.5 Gbps at 95% hits and 15 Gbps at 90%.
- **Live trades latency for simplicity.** With 4-second segments and 2 to 3 buffered, live delay is roughly 8 to 12 seconds or more; VOD does not care.

Next, the search-crawler chapter leaves video bytes behind and crawls web pages instead.

## Practice

1. Bandwidth is 5,200 kbps and the buffer is healthy at 12 seconds. Which rung does the AbrDemo rule pick, and why not 6,000?

:::answer
Usable bandwidth is 5,200 × 0.8 = 4,160 kbps. The highest rung at or below 4,160 is 3,000 kbps. The 6,000 rung needs 6,000 usable, which means about 7,500 kbps measured with this safety factor.
:::

2. A 90-second video uses 6-second segments and 5 rungs. How many segment files exist in total?

:::answer
Per rung: 90 / 6 = 15 segments. Across 5 rungs: 15 × 5 = 75 segment files, plus the manifests.
:::

3. 50,000 viewers watch at an average 3,000 kbps with a 92% CDN hit ratio. How much traffic reaches origin?

:::answer
Total egress is 50,000 × 3,000 kbps = 150 Gbps. Origin serves the 8% misses: 150 × 0.08 = 12 Gbps.
:::

4. Using this chapter's ladder, how much storage do all rungs of a 30-minute video take?

:::answer
All rungs together are 84.75 MB per minute. For 30 minutes: 84.75 × 30 = 2,542.5 MB, about 2.54 GB.
:::

## Interview Q&A

:::qa
Why split a video into segments instead of streaming one MP4?
---
Say: "Segments let playback start after one small download instead of the whole file. They also let the player switch quality every few seconds and let the CDN cache only the parts people actually watch. One MP4 gives none of those three things."
:::

:::qa
How does ABR decide the next rung?
---
Say: "The player estimates throughput from recent segment downloads and trusts only a fraction of it, like 80 percent. It picks the highest rung that fits, and steps down early if the buffer is low. Stepping up is slower, to avoid quality bouncing."
:::

:::qa
What does the transcoding ladder cost you?
---
Say: "Every rung costs transcode time and storage; in my example all rungs store 84.75 MB per minute against 45 MB for the top rung alone. So I transcode popular rungs first and add the rest on demand. The ladder is a cost decision, not just a quality decision."
:::

:::qa
How do you protect the origin during a viral spike?
---
Say: "Segments are immutable, so the CDN serves almost everything and origin only sees misses. At 95 percent hits, origin traffic is 5 percent of egress. I add request collapsing and origin shielding so a miss storm becomes one origin fetch, not thousands."
:::

:::qa
Why is live streaming delayed, and how do you cut the delay?
---
Say: "A live segment must be recorded and packaged before anyone can download it, and players buffer two or three segments, so 4-second segments mean roughly 8 to 12 seconds of delay. Shorter or partial segments cut it, but cost more requests and compression. VOD has no such problem because the whole video already exists."
:::

:::qa
In what order do you publish a transcoded video?
---
Say: "Segments first, manifest last. If the manifest appears before the segments, players request files that do not exist and get 404 errors. Publishing a low rung first is fine, as long as every listed segment already exists."
:::

## Problems

Official docs behind this chapter:

1. [Amazon CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)
2. [AWS Elemental MediaConvert](https://docs.aws.amazon.com/mediaconvert/latest/ug/what-is.html)
3. [Amazon S3 performance guidelines](https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html)
4. [HTTP caching (RFC 9111)](https://www.rfc-editor.org/rfc/rfc9111.html)
5. [HTTP range requests (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html#name-range-requests)
6. [Media Source Extensions (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Media_Source_Extensions_API)

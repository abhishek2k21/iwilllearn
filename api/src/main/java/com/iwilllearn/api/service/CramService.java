package com.iwilllearn.api.service;

import com.iwilllearn.api.domain.ProgressStatus;
import com.iwilllearn.api.domain.QuizAttempt;
import com.iwilllearn.api.domain.UserProgress;
import com.iwilllearn.api.repository.QuizAttemptRepository;
import com.iwilllearn.api.repository.UserProgressRepository;
import com.iwilllearn.api.web.dto.CramItemResponse;
import com.iwilllearn.api.web.dto.CramPlanResponse;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Builds a ~30-minute interview cram plan from a user's quiz mistakes and
 * stale/incomplete chapters, falling back to high-yield backend topics when
 * no history exists yet.
 */
@Service
public class CramService {

    static final int TARGET_MINUTES = 30;
    private static final int STALE_DAYS = 7;

    private static final List<StarterTopic> STARTER_TOPICS = List.of(
            new StarterTopic("system-design", "caching", "Caching & Stampede Prevention", 6),
            new StarterTopic("system-design", "consistent-hashing", "Consistent Hashing", 6),
            new StarterTopic("spring", "h2-and-postgres", "HikariCP & Postgres Migrations", 6),
            new StarterTopic("spring", "transactions", "Spring @Transactional Boundaries", 6),
            new StarterTopic("system-design", "circuit-breaker", "Circuit Breakers & HALF_OPEN", 6)
    );

    private final QuizAttemptRepository quizAttemptRepository;
    private final UserProgressRepository userProgressRepository;
    private final Clock clock;

    public CramService(QuizAttemptRepository quizAttemptRepository,
                       UserProgressRepository userProgressRepository,
                       Clock clock) {
        this.quizAttemptRepository = quizAttemptRepository;
        this.userProgressRepository = userProgressRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public CramPlanResponse generatePlan(UUID userId) {
        List<QuizAttempt> attempts = quizAttemptRepository
                .findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 200))
                .getContent();
        List<UserProgress> progress = userProgressRepository
                .findByUserId(userId, PageRequest.of(0, 500))
                .getContent();

        Map<String, Candidate> candidates = new LinkedHashMap<>();
        Instant now = clock.instant();

        // Latest attempt per chapter determines quiz weakness.
        for (QuizAttempt attempt : attempts) {
            String key = key(attempt.getCourseSlug(), attempt.getChapterSlug());
            candidates.computeIfAbsent(key, k -> {
                int wrong = Math.max(0, attempt.getTotal() - attempt.getScore());
                if (wrong == 0) {
                    return new Candidate(attempt.getCourseSlug(), attempt.getChapterSlug(), 0, 5, null);
                }
                int wrongPct = (int) Math.round((wrong * 100.0) / Math.max(1, attempt.getTotal()));
                int score = 60 + Math.min(40, wrongPct / 2);
                int mins = wrongPct >= 50 ? 8 : 6;
                String reason = String.format("Quiz weak spot (%d/%d correct)", attempt.getScore(), attempt.getTotal());
                return new Candidate(attempt.getCourseSlug(), attempt.getChapterSlug(), score, mins, reason);
            });
        }

        for (UserProgress row : progress) {
            String key = key(row.getCourseSlug(), row.getChapterSlug());
            Candidate existing = candidates.get(key);
            long ageDays = row.getUpdatedAt() == null ? 0 : Duration.between(row.getUpdatedAt(), now).toDays();

            if (row.getStatus() == ProgressStatus.IN_PROGRESS) {
                int boost = ageDays >= STALE_DAYS ? 45 : 35;
                String reason = ageDays >= STALE_DAYS
                        ? String.format("In-progress and stale (%d days ago)", ageDays)
                        : "In-progress chapter";
                candidates.merge(key,
                        new Candidate(row.getCourseSlug(), row.getChapterSlug(), boost, 6, reason),
                        CramService::mergeCandidate);
            } else if (row.getStatus() == ProgressStatus.NOT_STARTED) {
                candidates.merge(key,
                        new Candidate(row.getCourseSlug(), row.getChapterSlug(), 25, 6, "Not started yet"),
                        CramService::mergeCandidate);
            } else if (row.getStatus() == ProgressStatus.DONE && ageDays >= STALE_DAYS) {
                // Only revisit DONE chapters if they are stale (>7 days).
                String reason = String.format("Completed %d days ago (refresh)", ageDays);
                candidates.merge(key,
                        new Candidate(row.getCourseSlug(), row.getChapterSlug(), 15, 5, reason),
                        CramService::mergeCandidate);
            } else if (existing != null && existing.score == 0) {
                // DONE + recent + 100% quiz -> keep score 0 so it's excluded.
                candidates.put(key, existing);
            }
        }

        List<CramItemResponse> ranked = candidates.values().stream()
                .filter(c -> c.score > 0)
                .sorted(Comparator.comparingInt((Candidate c) -> c.score).reversed()
                        .thenComparing(c -> c.chapterSlug))
                .map(c -> new CramItemResponse(
                        c.courseSlug,
                        c.chapterSlug,
                        humanizeSlug(c.chapterSlug),
                        c.estimatedMinutes,
                        c.score,
                        c.reason))
                .toList();

        List<CramItemResponse> selected = new ArrayList<>();
        int totalMinutes = 0;

        for (CramItemResponse item : ranked) {
            if (totalMinutes + item.estimatedMinutes() <= TARGET_MINUTES) {
                selected.add(item);
                totalMinutes += item.estimatedMinutes();
            }
            if (totalMinutes == TARGET_MINUTES) {
                break;
            }
        }

        if (selected.isEmpty()) {
            for (StarterTopic topic : STARTER_TOPICS) {
                if (totalMinutes + topic.minutes <= TARGET_MINUTES) {
                    selected.add(new CramItemResponse(
                            topic.courseSlug,
                            topic.chapterSlug,
                            topic.title,
                            topic.minutes,
                            10,
                            "High-yield core topic (no weak spots recorded yet)"));
                    totalMinutes += topic.minutes;
                }
            }
        }

        return new CramPlanResponse("api", TARGET_MINUTES, totalMinutes, selected);
    }

    private static Candidate mergeCandidate(Candidate a, Candidate b) {
        int combined = Math.min(100, a.score + b.score);
        String reason = a.reason != null && b.reason != null
                ? a.reason + " + " + b.reason
                : (a.reason != null ? a.reason : b.reason);
        int mins = Math.max(a.estimatedMinutes, b.estimatedMinutes);
        return new Candidate(a.courseSlug, a.chapterSlug, combined, mins, reason);
    }

    private static String key(String courseSlug, String chapterSlug) {
        return courseSlug + ":" + chapterSlug;
    }

    static String humanizeSlug(String slug) {
        if (slug == null || slug.isBlank()) return "";
        String[] parts = slug.split("-");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (p.isEmpty()) continue;
            if (!sb.isEmpty()) sb.append(' ');
            sb.append(Character.toUpperCase(p.charAt(0))).append(p.substring(1));
        }
        return sb.toString();
    }

    private record Candidate(
            String courseSlug,
            String chapterSlug,
            int score,
            int estimatedMinutes,
            String reason
    ) {}

    private record StarterTopic(String courseSlug, String chapterSlug, String title, int minutes) {}
}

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
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Builds an exact 30-minute interview cram plan ranked by:
 * weak spot -> review due -> incomplete first, then fills any remaining
 * minutes with the next unstarted chapters in syllabus order.
 */
@Service
public class CramService {

    static final int TARGET_MINUTES = 30;
    private static final int STALE_DAYS = 7;

    private static final List<CatalogChapter> UNSTARTED_CATALOG = List.of(
            new CatalogChapter("java-core", "what-is-java", "What Java Is"),
            new CatalogChapter("java-core", "setup-hello-world", "Setup and Hello World"),
            new CatalogChapter("java-core", "jdk-jre-jvm", "JDK, JRE, and the JVM"),
            new CatalogChapter("java-core", "program-anatomy", "The Shape of a Program"),
            new CatalogChapter("java-core", "variables", "Variables and Types"),
            new CatalogChapter("java-core", "operators", "Operators"),
            new CatalogChapter("java-core", "reading-input", "Reading Input"),
            new CatalogChapter("java-core", "conditionals", "Conditionals"),
            new CatalogChapter("java-core", "loops", "Loops"),
            new CatalogChapter("java-core", "arrays", "Arrays"),
            new CatalogChapter("java-core", "strings", "Strings"),
            new CatalogChapter("java-core", "methods", "Methods"),
            new CatalogChapter("java-core", "classes-and-objects", "Classes and Objects"),
            new CatalogChapter("java-core", "lists", "Lists"),
            new CatalogChapter("java-core", "maps", "Maps"),
            new CatalogChapter("java-core", "streams", "Streams"),
            new CatalogChapter("dsa", "arrays", "Arrays & Prefix Sums"),
            new CatalogChapter("dsa", "two-pointers", "Two Pointers"),
            new CatalogChapter("sql", "joins", "SQL Joins"),
            new CatalogChapter("spring", "ioc-and-di", "IoC and Dependency Injection"),
            new CatalogChapter("spring", "h2-and-postgres", "HikariCP & Postgres Migrations"),
            new CatalogChapter("spring", "transactions", "Spring @Transactional Boundaries"),
            new CatalogChapter("spring", "security-jwt", "Spring Security & JWT Rotation"),
            new CatalogChapter("system-design", "caching", "Caching & Stampede Prevention"),
            new CatalogChapter("system-design", "consistent-hashing", "Consistent Hashing"),
            new CatalogChapter("system-design", "circuit-breaker", "Circuit Breakers & HALF_OPEN")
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
        Set<String> touchedKeys = new HashSet<>();
        Instant now = clock.instant();

        // 1) Weak spots: latest quiz attempt per chapter determines quiz weakness (score 60..100).
        for (QuizAttempt attempt : attempts) {
            String key = key(attempt.getCourseSlug(), attempt.getChapterSlug());
            touchedKeys.add(key);
            candidates.computeIfAbsent(key, k -> {
                int wrong = Math.max(0, attempt.getTotal() - attempt.getScore());
                if (wrong == 0) {
                    return new Candidate(attempt.getCourseSlug(), attempt.getChapterSlug(), 0, 5, null, null);
                }
                int wrongPct = (int) Math.round((wrong * 100.0) / Math.max(1, attempt.getTotal()));
                int score = 60 + Math.min(40, wrongPct / 2);
                int mins = wrongPct >= 50 ? 8 : 6;
                String reasonEn = String.format("Weak spot (%d/%d in quiz)", attempt.getScore(), attempt.getTotal());
                String reasonHi = String.format("Weak spot (quiz me %d/%d)", attempt.getScore(), attempt.getTotal());
                return new Candidate(attempt.getCourseSlug(), attempt.getChapterSlug(), score, mins, reasonEn, reasonHi);
            });
        }

        // 2) Review due (score 50) -> 3) Incomplete (score 35..40) -> explicit NOT_STARTED (score 20).
        for (UserProgress row : progress) {
            String key = key(row.getCourseSlug(), row.getChapterSlug());
            Candidate existing = candidates.get(key);
            long ageDays = row.getUpdatedAt() == null ? 0 : Duration.between(row.getUpdatedAt(), now).toDays();

            if (row.getStatus() == ProgressStatus.DONE) {
                touchedKeys.add(key);
                if (ageDays >= STALE_DAYS) {
                    candidates.merge(key,
                            new Candidate(row.getCourseSlug(), row.getChapterSlug(),
                                    50, 5, "Review due", "Revision baaki hai"),
                            CramService::mergeCandidate);
                } else if (existing != null && existing.score == 0) {
                    candidates.put(key, existing);
                }
            } else if (row.getStatus() == ProgressStatus.IN_PROGRESS) {
                touchedKeys.add(key);
                int boost = ageDays >= STALE_DAYS ? 40 : 35;
                candidates.merge(key,
                        new Candidate(row.getCourseSlug(), row.getChapterSlug(),
                                boost, 6, "Incomplete chapter", "Adhura chapter"),
                        CramService::mergeCandidate);
            } else if (row.getStatus() == ProgressStatus.NOT_STARTED) {
                candidates.merge(key,
                        new Candidate(row.getCourseSlug(), row.getChapterSlug(),
                                20, 6, "Next unstarted chapter", "Agla naya chapter"),
                        CramService::mergeCandidate);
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
                        c.reasonEn,
                        c.reasonHi))
                .toList();

        List<CramItemResponse> selected = new ArrayList<>();
        Set<String> selectedKeys = new HashSet<>();
        int totalMinutes = 0;

        for (CramItemResponse item : ranked) {
            if (totalMinutes + item.estimatedMinutes() <= TARGET_MINUTES) {
                selected.add(item);
                selectedKeys.add(key(item.courseSlug(), item.chapterSlug()));
                totalMinutes += item.estimatedMinutes();
            }
            if (totalMinutes == TARGET_MINUTES) {
                break;
            }
        }

        // 4) Fill remaining minutes up to 30/30 with the next unstarted chapters.
        for (CatalogChapter topic : UNSTARTED_CATALOG) {
            if (totalMinutes >= TARGET_MINUTES) {
                break;
            }
            String key = key(topic.courseSlug, topic.chapterSlug);
            if (selectedKeys.contains(key) || touchedKeys.contains(key)) {
                continue;
            }
            int mins = nextFillerMinutes(TARGET_MINUTES - totalMinutes);
            selected.add(new CramItemResponse(
                    topic.courseSlug,
                    topic.chapterSlug,
                    topic.title,
                    mins,
                    10,
                    "Next unstarted chapter",
                    "Agla naya chapter"));
            selectedKeys.add(key);
            totalMinutes += mins;
        }

        return new CramPlanResponse("api", TARGET_MINUTES, totalMinutes, selected);
    }

    static int nextFillerMinutes(int remaining) {
        if (remaining <= 6) {
            return remaining;
        }
        if (remaining - 6 < 3) {
            return remaining - 3;
        }
        return 6;
    }

    private static Candidate mergeCandidate(Candidate a, Candidate b) {
        int combined = Math.min(100, a.score + b.score);
        String reasonEn = joinReason(a.reasonEn, b.reasonEn);
        String reasonHi = joinReason(a.reasonHi, b.reasonHi);
        int mins = Math.max(a.estimatedMinutes, b.estimatedMinutes);
        return new Candidate(a.courseSlug, a.chapterSlug, combined, mins, reasonEn, reasonHi);
    }

    private static String joinReason(String first, String second) {
        if (first != null && second != null) {
            return first.equals(second) ? first : first + " · " + second;
        }
        return first != null ? first : second;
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
            String reasonEn,
            String reasonHi
    ) {}

    private record CatalogChapter(String courseSlug, String chapterSlug, String title) {}
}

package com.iwilllearn.api.service;

import com.iwilllearn.api.domain.ProgressStatus;
import com.iwilllearn.api.domain.QuizAttempt;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.domain.UserProgress;
import com.iwilllearn.api.repository.QuizAttemptRepository;
import com.iwilllearn.api.repository.UserProgressRepository;
import com.iwilllearn.api.web.dto.CramPlanResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CramServiceTest {

    @Mock
    private QuizAttemptRepository quizAttemptRepository;

    @Mock
    private UserProgressRepository userProgressRepository;

    private final Instant now = Instant.parse("2026-12-28T12:00:00Z");
    private final Clock fixedClock = Clock.fixed(now, ZoneOffset.UTC);

    @Test
    void ranksQuizMistakesAboveIncompleteAndExcludesMasteredChapters() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = new User("abhishek@example.com", "Abhishek", null);
        ReflectionTestUtils.setField(user, "id", userId);

        QuizAttempt weakQuiz = new QuizAttempt(user, "system-design", "caching", 1, 5, "{}");
        QuizAttempt perfectQuiz = new QuizAttempt(user, "java-core", "arrays", 5, 5, "{}");

        UserProgress inProgress = new UserProgress(user, "spring", "transactions");
        inProgress.setStatus(ProgressStatus.IN_PROGRESS);
        ReflectionTestUtils.setField(inProgress, "updatedAt", now.minus(10, ChronoUnit.DAYS));

        UserProgress mastered = new UserProgress(user, "java-core", "arrays");
        mastered.setStatus(ProgressStatus.DONE);
        ReflectionTestUtils.setField(mastered, "updatedAt", now.minus(1, ChronoUnit.DAYS));

        when(quizAttemptRepository.findByUserIdOrderByCreatedAtDesc(eq(userId), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(weakQuiz, perfectQuiz)));
        when(userProgressRepository.findByUserId(eq(userId), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(inProgress, mastered)));

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.source()).isEqualTo("api");
        assertThat(plan.totalMinutes()).isLessThanOrEqualTo(30);
        assertThat(plan.items()).hasSize(2);
        assertThat(plan.items().get(0).chapterSlug()).isEqualTo("caching");
        assertThat(plan.items().get(1).chapterSlug()).isEqualTo("transactions");
        assertThat(plan.items()).noneMatch(i -> i.chapterSlug().equals("arrays"));
    }

    @Test
    void returnsStarterPlanSummedTo30MinutesWhenNoHistoryExists() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();

        when(quizAttemptRepository.findByUserIdOrderByCreatedAtDesc(eq(userId), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));
        when(userProgressRepository.findByUserId(eq(userId), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.totalMinutes()).isEqualTo(30);
        assertThat(plan.items()).hasSize(5);
    }

    // ---- Edge cases added in the coverage expansion ----

    private User testUser(UUID userId) {
        User user = new User("abhishek@example.com", "Abhishek", null);
        ReflectionTestUtils.setField(user, "id", userId);
        return user;
    }

    private UserProgress progress(User user, String course, String chapter,
                                  ProgressStatus status, long updatedDaysAgo) {
        UserProgress row = new UserProgress(user, course, chapter);
        row.setStatus(status);
        ReflectionTestUtils.setField(row, "updatedAt", now.minus(updatedDaysAgo, ChronoUnit.DAYS));
        return row;
    }

    private void stub(UUID userId, List<QuizAttempt> attempts, List<UserProgress> progress) {
        when(quizAttemptRepository.findByUserIdOrderByCreatedAtDesc(eq(userId), any(Pageable.class)))
                .thenReturn(new PageImpl<>(attempts));
        when(userProgressRepository.findByUserId(eq(userId), any(Pageable.class)))
                .thenReturn(new PageImpl<>(progress));
    }

    @Test
    void rankingOrderFollowsPriorityScores() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        // 1/2 correct: wrongPct 50 -> score 85, 8 min.
        QuizAttempt halfWrong = new QuizAttempt(user, "spring", "transactions", 1, 2, "{}");
        // 4/5 correct: wrongPct 20 -> score 70, 6 min.
        QuizAttempt mostlyRight = new QuizAttempt(user, "sql", "joins", 4, 5, "{}");

        stub(userId,
                List.of(halfWrong, mostlyRight),
                List.of(
                        progress(user, "docker", "images", ProgressStatus.IN_PROGRESS, 10),
                        progress(user, "aws", "ec2", ProgressStatus.NOT_STARTED, 0)));

        CramPlanResponse plan = service.generatePlan(userId);

        // Stale in-progress = 45, not-started = 25; order must follow score.
        assertThat(plan.items()).extracting(i -> i.chapterSlug())
                .containsExactly("transactions", "joins", "images", "ec2");
        assertThat(plan.items()).extracting(i -> i.priorityScore())
                .containsExactly(85, 70, 45, 25);
        assertThat(plan.totalMinutes()).isEqualTo(8 + 6 + 6 + 6);
    }

    @Test
    void planNeverExceedsThirtyMinutesAndSkipsOversizedItems() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        // Four all-wrong quizzes: score 100, 8 min each. Only three fit
        // (24 min); the fourth (32 total) must be skipped, and the smaller
        // 6-minute in-progress chapter then fills the plan to exactly 30.
        List<QuizAttempt> attempts = List.of(
                new QuizAttempt(user, "java-core", "a-streams", 0, 5, "{}"),
                new QuizAttempt(user, "java-core", "b-generics", 0, 5, "{}"),
                new QuizAttempt(user, "java-core", "c-threads", 0, 5, "{}"),
                new QuizAttempt(user, "java-core", "d-exceptions", 0, 5, "{}"));

        stub(userId, attempts,
                List.of(progress(user, "spring", "security-jwt",
                        ProgressStatus.IN_PROGRESS, 0)));

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.totalMinutes()).isEqualTo(30);
        assertThat(plan.items()).hasSize(4);
        assertThat(plan.items()).extracting(i -> i.chapterSlug())
                .containsExactly("a-streams", "b-generics", "c-threads", "security-jwt");
        assertThat(plan.items()).noneMatch(i -> i.chapterSlug().equals("d-exceptions"));
    }

    @Test
    void latestAttemptWinsSoRecoveredChapterDropsOut() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        // Repository returns newest first: perfect retry, then the old weak
        // attempt for the same chapter. Weakness must follow the latest.
        stub(userId,
                List.of(
                        new QuizAttempt(user, "dsa", "graphs", 5, 5, "{}"),
                        new QuizAttempt(user, "dsa", "graphs", 0, 5, "{}")),
                List.of());

        CramPlanResponse plan = service.generatePlan(userId);

        // No weak spots left -> starter plan, and graphs is not in it.
        assertThat(plan.items()).noneMatch(i -> i.chapterSlug().equals("graphs"));
        assertThat(plan.totalMinutes()).isEqualTo(30);
        assertThat(plan.items()).allMatch(i -> i.priorityScore() == 10);
    }

    @Test
    void quizWeaknessPlusInProgressMergesAndCapsAt100() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        // All-wrong quiz (100) + stale in-progress (45) would be 145 uncapped.
        stub(userId,
                List.of(new QuizAttempt(user, "system-design", "sharding", 0, 4, "{}")),
                List.of(progress(user, "system-design", "sharding",
                        ProgressStatus.IN_PROGRESS, 9)));

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.items()).hasSize(1);
        assertThat(plan.items().get(0).priorityScore()).isEqualTo(100);
        assertThat(plan.items().get(0).reason())
                .contains("Quiz weak spot").contains("stale");
        assertThat(plan.items().get(0).estimatedMinutes()).isEqualTo(8);
    }

    @Test
    void staleDoneChapterReturnsAsRefreshButRecentDoneDoesNot() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        stub(userId, List.of(), List.of(
                progress(user, "sql", "indexes", ProgressStatus.DONE, 30),
                progress(user, "sql", "joins", ProgressStatus.DONE, 1)));

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.items()).extracting(i -> i.chapterSlug())
                .containsExactly("indexes");
        assertThat(plan.items().get(0).priorityScore()).isEqualTo(15);
        assertThat(plan.items().get(0).reason()).contains("refresh");
    }
}

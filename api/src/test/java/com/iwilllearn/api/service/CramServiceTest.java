package com.iwilllearn.api.service;

import com.iwilllearn.api.domain.ProgressStatus;
import com.iwilllearn.api.domain.QuizAttempt;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.domain.UserProgress;
import com.iwilllearn.api.repository.QuizAttemptRepository;
import com.iwilllearn.api.repository.UserProgressRepository;
import com.iwilllearn.api.web.dto.CramItemResponse;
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
    void ordersWeakSpotThenReviewDueThenIncompleteThenFillsUnstartedToExact30() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        QuizAttempt weakQuiz = new QuizAttempt(user, "system-design", "caching", 1, 5, "{}");
        QuizAttempt perfectQuiz = new QuizAttempt(user, "java-core", "what-is-java", 5, 5, "{}");

        UserProgress reviewDue = progress(user, "sql", "indexes", ProgressStatus.DONE, 14);
        UserProgress incomplete = progress(user, "spring", "transactions", ProgressStatus.IN_PROGRESS, 2);
        UserProgress mastered = progress(user, "java-core", "what-is-java", ProgressStatus.DONE, 1);

        stub(userId, List.of(weakQuiz, perfectQuiz), List.of(reviewDue, incomplete, mastered));

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.source()).isEqualTo("api");
        assertThat(plan.targetMinutes()).isEqualTo(30);
        assertThat(plan.totalMinutes()).isEqualTo(30);
        assertThat(plan.items().stream().mapToInt(CramItemResponse::estimatedMinutes).sum()).isEqualTo(30);

        // Priority order: weak spot (caching) -> review due (indexes) -> incomplete (transactions) -> unstarted fillers
        assertThat(plan.items().get(0).chapterSlug()).isEqualTo("caching");
        assertThat(plan.items().get(0).reason()).isEqualTo("Weak spot (1/5 in quiz)");
        assertThat(plan.items().get(0).reasonHi()).isEqualTo("Weak spot (quiz me 1/5)");

        assertThat(plan.items().get(1).chapterSlug()).isEqualTo("indexes");
        assertThat(plan.items().get(1).reason()).isEqualTo("Review due");
        assertThat(plan.items().get(1).reasonHi()).isEqualTo("Revision baaki hai");

        assertThat(plan.items().get(2).chapterSlug()).isEqualTo("transactions");
        assertThat(plan.items().get(2).reason()).isEqualTo("Incomplete chapter");
        assertThat(plan.items().get(2).reasonHi()).isEqualTo("Adhura chapter");

        // Mastered what-is-java is skipped; next unstarted chapter is setup-hello-world
        assertThat(plan.items()).noneMatch(i -> i.chapterSlug().equals("what-is-java"));
        assertThat(plan.items().get(3).chapterSlug()).isEqualTo("setup-hello-world");
        assertThat(plan.items().get(3).reason()).isEqualTo("Next unstarted chapter");
        assertThat(plan.items().get(3).reasonHi()).isEqualTo("Agla naya chapter");
    }

    @Test
    void returnsUnstartedPlanSummedToExact30MinutesWhenNoHistoryExists() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();

        stub(userId, List.of(), List.of());

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.totalMinutes()).isEqualTo(30);
        assertThat(plan.items()).hasSize(5);
        assertThat(plan.items().get(0).chapterSlug()).isEqualTo("what-is-java");
        assertThat(plan.items()).allMatch(i -> i.reason().equals("Next unstarted chapter")
                && i.reasonHi().equals("Agla naya chapter"));
    }

    @Test
    void rankingOrderFollowsPriorityScoresAndFillsRemainderToExact30() {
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
                        progress(user, "sql", "indexes", ProgressStatus.DONE, 10),
                        progress(user, "docker", "images", ProgressStatus.IN_PROGRESS, 10),
                        progress(user, "aws", "ec2", ProgressStatus.NOT_STARTED, 0)));

        CramPlanResponse plan = service.generatePlan(userId);

        // 8 + 6 + 5 + 6 = 25m from ranked items (ec2's 6m would be 31 > 30 so skipped),
        // then 5m unstarted filler brings total to exact 30!
        assertThat(plan.totalMinutes()).isEqualTo(30);
        assertThat(plan.items()).extracting(CramItemResponse::chapterSlug)
                .startsWith("transactions", "joins", "indexes", "images");
        assertThat(plan.items()).extracting(CramItemResponse::priorityScore)
                .startsWith(85, 70, 50, 40, 10);
    }

    @Test
    void planNeverExceedsThirtyMinutesAndSkipsOversizedItems() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        // Four all-wrong quizzes: score 100, 8 min each. Only three fit (24 min);
        // fourth (32 total) skipped, and 6-minute in-progress chapter fills to exact 30.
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
        assertThat(plan.items()).extracting(CramItemResponse::chapterSlug)
                .containsExactly("a-streams", "b-generics", "c-threads", "security-jwt");
        assertThat(plan.items()).noneMatch(i -> i.chapterSlug().equals("d-exceptions"));
    }

    @Test
    void latestAttemptWinsSoRecoveredChapterDropsOutAndPlanStillFills30() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        stub(userId,
                List.of(
                        new QuizAttempt(user, "dsa", "graphs", 5, 5, "{}"),
                        new QuizAttempt(user, "dsa", "graphs", 0, 5, "{}")),
                List.of());

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.items()).noneMatch(i -> i.chapterSlug().equals("graphs"));
        assertThat(plan.totalMinutes()).isEqualTo(30);
        assertThat(plan.items()).allMatch(i -> i.priorityScore() == 10);
    }

    @Test
    void quizWeaknessPlusInProgressMergesCapsAt100AndFillsRemainderToExact30() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        stub(userId,
                List.of(new QuizAttempt(user, "system-design", "sharding", 0, 4, "{}")),
                List.of(progress(user, "system-design", "sharding",
                        ProgressStatus.IN_PROGRESS, 9)));

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.totalMinutes()).isEqualTo(30);
        assertThat(plan.items().get(0).chapterSlug()).isEqualTo("sharding");
        assertThat(plan.items().get(0).priorityScore()).isEqualTo(100);
        assertThat(plan.items().get(0).reason()).contains("Weak spot").contains("Incomplete chapter");
        assertThat(plan.items().get(0).reasonHi()).contains("Weak spot").contains("Adhura chapter");
        assertThat(plan.items().get(0).estimatedMinutes()).isEqualTo(8);
    }

    @Test
    void staleDoneChapterReturnsAsReviewDueAndPlanFillsToExact30() {
        CramService service = new CramService(quizAttemptRepository, userProgressRepository, fixedClock);
        UUID userId = UUID.randomUUID();
        User user = testUser(userId);

        stub(userId, List.of(), List.of(
                progress(user, "sql", "indexes", ProgressStatus.DONE, 30),
                progress(user, "sql", "joins", ProgressStatus.DONE, 1)));

        CramPlanResponse plan = service.generatePlan(userId);

        assertThat(plan.totalMinutes()).isEqualTo(30);
        assertThat(plan.items().get(0).chapterSlug()).isEqualTo("indexes");
        assertThat(plan.items().get(0).priorityScore()).isEqualTo(50);
        assertThat(plan.items().get(0).reason()).isEqualTo("Review due");
        assertThat(plan.items().get(0).reasonHi()).isEqualTo("Revision baaki hai");
        assertThat(plan.items()).noneMatch(i -> i.chapterSlug().equals("joins"));
    }
}

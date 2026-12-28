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
}

package com.iwilllearn.api.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.iwilllearn.api.domain.TournamentMatch;
import com.iwilllearn.api.repository.TournamentMatchRepository;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class TournamentServiceTest {

    @Test
    void startReturnsQuestionsWithoutCorrectAnswerAndFinishScoresServerSide() {
        TournamentMatchRepository repo = mock(TournamentMatchRepository.class);
        when(repo.save(any(TournamentMatch.class))).thenAnswer(inv -> inv.getArgument(0));
        when(repo.findTopLeaderboard(any(Pageable.class))).thenReturn(List.of());

        TournamentService service = new TournamentService(repo, new ObjectMapper());
        TournamentService.StartResponse started = service.startMatch("MEDIUM");

        assertThat(started.botLevel()).isEqualTo("MEDIUM");
        assertThat(started.questions()).isNotEmpty();
        assertThat(started.questions().size()).isLessThanOrEqualTo(10);

        List<TournamentService.SubmittedAnswer> answers = started.questions().stream()
                .map(q -> new TournamentService.SubmittedAnswer(q.id(), 0, 3_500))
                .toList();
        TournamentService.FinishResponse finished = service.finishMatch(
                UUID.randomUUID(), new TournamentService.FinishRequest("MEDIUM", answers));

        assertThat(finished.totalQuestions()).isEqualTo(started.questions().size());
        assertThat(finished.userScore()).isBetween(0, finished.totalQuestions());
        assertThat(finished.botScore()).isBetween(0, finished.totalQuestions());
        assertThat(finished.result()).isIn("WIN", "LOSS", "DRAW");
        assertThat(finished.review()).hasSize(started.questions().size());
    }
}

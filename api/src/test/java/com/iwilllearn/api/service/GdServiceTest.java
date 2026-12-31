package com.iwilllearn.api.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.iwilllearn.api.domain.GdSession;
import com.iwilllearn.api.repository.GdSessionRepository;
import com.iwilllearn.api.web.ConflictException;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GdServiceTest {

    @Test
    void startReplyFinishFlowProducesFeedbackAndEnforcesDailyLimit() {
        GdSessionRepository repo = mock(GdSessionRepository.class);
        ObjectMapper mapper = new ObjectMapper();
        GdService service = new GdService(repo, mapper);

        UUID userId = UUID.randomUUID();
        when(repo.countByClientKeyAndCreatedAtAfter(eq("user:" + userId), any(Instant.class)))
                .thenReturn(0L, 1L);
        when(repo.save(any(GdSession.class))).thenAnswer(inv -> inv.getArgument(0));

        GdService.StartResponse started = service.start(
                userId, "127.0.0.1", new GdService.StartRequest("wfh-vs-wfo", "Work from Home vs Office", 5));
        assertThat(started.turns()).hasSize(2);
        assertThat(started.durationMinutes()).isEqualTo(5);

        // Second start on the same day hits daily limit
        assertThatThrownBy(() -> service.start(userId, "127.0.0.1", null))
                .isInstanceOf(ConflictException.class);

        UUID sid = UUID.randomUUID();
        GdSession stored = new GdSession(userId, "user:" + userId, "wfh-vs-wfo",
                "Work from Home vs Office", 5, "[]");
        when(repo.findById(sid)).thenReturn(Optional.of(stored));

        GdService.ReplyResponse reply = service.reply(new GdService.ReplyRequest(
                sid, "For example, hybrid work saves commute time and keeps team mentoring active."));
        assertThat(reply.newTurns()).hasSize(2);

        GdService.FeedbackReport report = service.finish(new GdService.FinishRequest(sid));
        assertThat(report.pointsScore()).isBetween(1, 10);
        assertThat(report.clarityScore()).isBetween(1, 10);
        assertThat(report.englishScore()).isBetween(1, 10);
        assertThat(report.modelAnswer()).contains("Work from Home vs Office");
    }
}

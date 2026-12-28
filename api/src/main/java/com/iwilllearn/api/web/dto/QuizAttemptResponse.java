package com.iwilllearn.api.web.dto;

import com.iwilllearn.api.domain.QuizAttempt;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record QuizAttemptResponse(
        UUID id,
        String courseSlug,
        String chapterSlug,
        int score,
        int total,
        Map<String, String> answers,
        Instant createdAt) {

    /**
     * The entity stores answers as a raw JSON string (jsonb column, see V3);
     * the service parses it back to a map before calling this.
     */
    public static QuizAttemptResponse from(QuizAttempt attempt, Map<String, String> answers) {
        return new QuizAttemptResponse(
                attempt.getId(),
                attempt.getCourseSlug(),
                attempt.getChapterSlug(),
                attempt.getScore(),
                attempt.getTotal(),
                answers,
                attempt.getCreatedAt());
    }
}

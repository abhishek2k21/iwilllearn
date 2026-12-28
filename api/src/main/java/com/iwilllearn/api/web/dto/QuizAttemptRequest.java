package com.iwilllearn.api.web.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.Map;

/**
 * One submitted quiz attempt. {@code answers} maps question id -> chosen answer.
 * The server stores it as submitted; scoring is the client's job in Phase 2
 * (score/total are sanity-checked here, not recomputed - revisit if quizzes
 * ever carry marks that matter).
 */
public record QuizAttemptRequest(
        @NotBlank(message = "courseSlug is required")
        @Size(max = 100, message = "courseSlug must be at most 100 characters")
        @Pattern(regexp = "^[a-z0-9]+(?:-[a-z0-9]+)*$", message = "courseSlug must be a lowercase slug")
        String courseSlug,

        @NotBlank(message = "chapterSlug is required")
        @Size(max = 200, message = "chapterSlug must be at most 200 characters")
        @Pattern(regexp = "^[a-z0-9]+(?:-[a-z0-9]+)*$", message = "chapterSlug must be a lowercase slug")
        String chapterSlug,

        @Min(value = 0, message = "score must not be negative")
        @Max(value = 10_000, message = "score is unreasonably large")
        int score,

        @Min(value = 1, message = "total must be at least 1")
        @Max(value = 10_000, message = "total is unreasonably large")
        int total,

        @NotNull(message = "answers is required")
        @Size(max = 200, message = "answers must contain at most 200 entries")
        Map<String, String> answers) {

    @AssertTrue(message = "score must not exceed total")
    public boolean isScoreWithinTotal() {
        return score <= total;
    }
}

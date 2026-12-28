package com.iwilllearn.api.web.dto;

import com.iwilllearn.api.domain.ProgressStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Upsert payload for one chapter's progress.
 * NOTE: no userId field on purpose - ownership always comes from the JWT principal.
 */
public record ProgressUpsertRequest(
        @NotBlank(message = "courseSlug is required")
        @Size(max = 100, message = "courseSlug must be at most 100 characters")
        @Pattern(regexp = "^[a-z0-9]+(?:-[a-z0-9]+)*$", message = "courseSlug must be a lowercase slug")
        String courseSlug,

        @NotBlank(message = "chapterSlug is required")
        @Size(max = 200, message = "chapterSlug must be at most 200 characters")
        @Pattern(regexp = "^[a-z0-9]+(?:-[a-z0-9]+)*$", message = "chapterSlug must be a lowercase slug")
        String chapterSlug,

        @NotNull(message = "status is required")
        ProgressStatus status) {
}

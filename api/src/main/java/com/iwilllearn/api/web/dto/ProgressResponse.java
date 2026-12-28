package com.iwilllearn.api.web.dto;

import com.iwilllearn.api.domain.ProgressStatus;
import com.iwilllearn.api.domain.UserProgress;

import java.time.Instant;
import java.util.UUID;

public record ProgressResponse(
        UUID id,
        String courseSlug,
        String chapterSlug,
        ProgressStatus status,
        Instant completedAt,
        Instant updatedAt) {

    public static ProgressResponse from(UserProgress progress) {
        return new ProgressResponse(
                progress.getId(),
                progress.getCourseSlug(),
                progress.getChapterSlug(),
                progress.getStatus(),
                progress.getCompletedAt(),
                progress.getUpdatedAt());
    }
}

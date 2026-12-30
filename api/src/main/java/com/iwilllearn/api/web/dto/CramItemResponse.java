package com.iwilllearn.api.web.dto;

public record CramItemResponse(
        String courseSlug,
        String chapterSlug,
        String title,
        int estimatedMinutes,
        int priorityScore,
        String reason,
        String reasonHi
) {
    public CramItemResponse(
            String courseSlug,
            String chapterSlug,
            String title,
            int estimatedMinutes,
            int priorityScore,
            String reason
    ) {
        this(courseSlug, chapterSlug, title, estimatedMinutes, priorityScore, reason, reason);
    }
}

package com.iwilllearn.api.web.dto;

import com.iwilllearn.api.domain.Bookmark;

import java.time.Instant;
import java.util.UUID;

public record BookmarkResponse(
        UUID id,
        String courseSlug,
        String chapterSlug,
        String note,
        Instant createdAt) {

    public static BookmarkResponse from(Bookmark bookmark) {
        return new BookmarkResponse(
                bookmark.getId(),
                bookmark.getCourseSlug(),
                bookmark.getChapterSlug(),
                bookmark.getNote(),
                bookmark.getCreatedAt());
    }
}

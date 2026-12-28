package com.iwilllearn.api.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record BookmarkRequest(
        @NotBlank(message = "courseSlug is required")
        @Size(max = 100, message = "courseSlug must be at most 100 characters")
        @Pattern(regexp = "^[a-z0-9]+(?:-[a-z0-9]+)*$", message = "courseSlug must be a lowercase slug")
        String courseSlug,

        @NotBlank(message = "chapterSlug is required")
        @Size(max = 200, message = "chapterSlug must be at most 200 characters")
        @Pattern(regexp = "^[a-z0-9]+(?:-[a-z0-9]+)*$", message = "chapterSlug must be a lowercase slug")
        String chapterSlug,

        @Size(max = 2000, message = "note must be at most 2000 characters")
        String note) {
}

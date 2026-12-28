package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.Bookmark;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BookmarkRepository extends JpaRepository<Bookmark, UUID> {

    Page<Bookmark> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    List<Bookmark> findByUserIdAndCourseSlug(UUID userId, String courseSlug);

    Optional<Bookmark> findByUserIdAndCourseSlugAndChapterSlug(
            UUID userId, String courseSlug, String chapterSlug);

    boolean existsByUserIdAndCourseSlugAndChapterSlug(
            UUID userId, String courseSlug, String chapterSlug);

    /** Derived delete — call inside a @Transactional service method. */
    long deleteByUserIdAndCourseSlugAndChapterSlug(
            UUID userId, String courseSlug, String chapterSlug);
}

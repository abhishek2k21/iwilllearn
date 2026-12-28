package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.ProgressStatus;
import com.iwilllearn.api.domain.UserProgress;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserProgressRepository extends JpaRepository<UserProgress, UUID> {

    Optional<UserProgress> findByUserIdAndCourseSlugAndChapterSlug(
            UUID userId, String courseSlug, String chapterSlug);

    /** All chapter progress for one course (course page / progress bar). */
    List<UserProgress> findByUserIdAndCourseSlug(UUID userId, String courseSlug);

    Page<UserProgress> findByUserId(UUID userId, Pageable pageable);

    Page<UserProgress> findByUserIdAndStatus(UUID userId, ProgressStatus status, Pageable pageable);

    long countByUserIdAndCourseSlugAndStatus(
            UUID userId, String courseSlug, ProgressStatus status);

    /** Paged variant for GET /api/v1/progress?course= (added by REST layer). */
    Page<UserProgress> findByUserIdAndCourseSlug(UUID userId, String courseSlug, Pageable pageable);
}

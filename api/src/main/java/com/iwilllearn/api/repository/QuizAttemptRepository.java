package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.QuizAttempt;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, UUID> {

    Page<QuizAttempt> findByUserIdAndCourseSlugAndChapterSlugOrderByCreatedAtDesc(
            UUID userId, String courseSlug, String chapterSlug, Pageable pageable);

    Optional<QuizAttempt> findFirstByUserIdAndCourseSlugAndChapterSlugOrderByCreatedAtDesc(
            UUID userId, String courseSlug, String chapterSlug);

    Page<QuizAttempt> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    long countByUserIdAndCourseSlugAndChapterSlug(
            UUID userId, String courseSlug, String chapterSlug);

    /** Paged course history for GET /api/v1/quiz-attempts?course= (added by REST layer). */
    Page<QuizAttempt> findByUserIdAndCourseSlugOrderByCreatedAtDesc(
            UUID userId, String courseSlug, Pageable pageable);
}

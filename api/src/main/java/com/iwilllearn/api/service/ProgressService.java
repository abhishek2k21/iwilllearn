package com.iwilllearn.api.service;

import com.iwilllearn.api.domain.ProgressStatus;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.domain.UserProgress;
import com.iwilllearn.api.repository.UserProgressRepository;
import com.iwilllearn.api.repository.UserRepository;
import com.iwilllearn.api.web.dto.PageResponse;
import com.iwilllearn.api.web.dto.ProgressResponse;
import com.iwilllearn.api.web.dto.ProgressUpsertRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Every query is scoped by the principal's userId. The client never sends a
 * userId, so there is nothing to forge.
 */
@Service
public class ProgressService {

    private final UserProgressRepository progressRepository;
    private final UserRepository userRepository;

    public ProgressService(UserProgressRepository progressRepository,
                           UserRepository userRepository) {
        this.progressRepository = progressRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProgressResponse> list(UUID userId, String course, Pageable pageable) {
        Pageable page = Paging.normalize(pageable, Sort.by(Sort.Direction.DESC, "updatedAt"));
        Page<UserProgress> result = (course == null || course.isBlank())
                ? progressRepository.findByUserId(userId, page)
                : progressRepository.findByUserIdAndCourseSlug(userId, course, page);
        return PageResponse.from(result, ProgressResponse::from);
    }

    /**
     * Create-or-update one chapter row (unique on user+course+chapter).
     * DONE stamps completedAt (first completion time wins, via markDone);
     * moving away from DONE clears it (DB check constraint requires that).
     */
    @Transactional
    public ProgressResponse upsert(UUID userId, ProgressUpsertRequest request) {
        UserProgress progress = progressRepository
                .findByUserIdAndCourseSlugAndChapterSlug(
                        userId, request.courseSlug(), request.chapterSlug())
                .orElseGet(() -> {
                    // getReferenceById: lazy proxy, no SELECT; FK still enforced on insert.
                    User user = userRepository.getReferenceById(userId);
                    return new UserProgress(user, request.courseSlug(), request.chapterSlug());
                });

        if (request.status() == ProgressStatus.DONE) {
            progress.markDone();
        } else {
            progress.setStatus(request.status());
            progress.setCompletedAt(null);
        }
        return ProgressResponse.from(progressRepository.save(progress));
    }
}

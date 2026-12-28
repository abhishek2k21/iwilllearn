package com.iwilllearn.api.domain;

/**
 * Learning progress for one chapter, stored as text in
 * {@code user_progress.status} (check constraint in V3).
 */
public enum ProgressStatus {
    NOT_STARTED,
    IN_PROGRESS,
    DONE
}

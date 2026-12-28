-- V3__learning.sql
-- Phase-2 backend: per-user learning state keyed by course/chapter slugs.
-- Slugs reference course content owned by the static site, not DB rows,
-- so there is deliberately no FK to a courses table.
-- Depends on V1 (users, set_updated_at()).

CREATE TABLE user_progress
(
    id           uuid         NOT NULL DEFAULT gen_random_uuid(),
    user_id      uuid         NOT NULL,
    course_slug  varchar(100) NOT NULL,
    chapter_slug varchar(200) NOT NULL,
    status       varchar(32)  NOT NULL DEFAULT 'NOT_STARTED',
    completed_at timestamptz,
    created_at   timestamptz  NOT NULL DEFAULT now(),
    updated_at   timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_user_progress PRIMARY KEY (id),
    CONSTRAINT fk_user_progress_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_user_progress_status
        CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'DONE')),
    CONSTRAINT ck_user_progress_course_slug_format
        CHECK (course_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_user_progress_chapter_slug_format
        CHECK (chapter_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    -- A completion time only makes sense for a finished chapter.
    -- (DONE without completed_at is allowed; the service should still set it.)
    CONSTRAINT ck_user_progress_completed_at_only_when_done
        CHECK (completed_at IS NULL OR status = 'DONE'),
    CONSTRAINT uq_user_progress_user_course_chapter
        UNIQUE (user_id, course_slug, chapter_slug),
    CONSTRAINT ck_user_progress_updated_not_before_created CHECK (updated_at >= created_at)
);

CREATE INDEX idx_user_progress_user_course ON user_progress (user_id, course_slug);
CREATE INDEX idx_user_progress_user_status ON user_progress (user_id, status);

CREATE TRIGGER trg_user_progress_set_updated_at
    BEFORE UPDATE ON user_progress
    FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE user_progress IS 'One row per user/course/chapter; status is domain.ProgressStatus.';
COMMENT ON COLUMN user_progress.completed_at IS 'Set when status becomes DONE; cleared if the chapter is reopened.';

CREATE TABLE quiz_attempts
(
    id           uuid         NOT NULL DEFAULT gen_random_uuid(),
    user_id      uuid         NOT NULL,
    course_slug  varchar(100) NOT NULL,
    chapter_slug varchar(200) NOT NULL,
    score        integer      NOT NULL,
    total        integer      NOT NULL,
    -- Raw submitted answers as JSON (object map or array), kept for review.
    answers      jsonb        NOT NULL DEFAULT '{}'::jsonb,
    created_at   timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_quiz_attempts PRIMARY KEY (id),
    CONSTRAINT fk_quiz_attempts_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_quiz_attempts_course_slug_format
        CHECK (course_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_quiz_attempts_chapter_slug_format
        CHECK (chapter_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_quiz_attempts_score_non_negative CHECK (score >= 0),
    CONSTRAINT ck_quiz_attempts_total_positive CHECK (total > 0),
    CONSTRAINT ck_quiz_attempts_score_not_above_total CHECK (score <= total),
    CONSTRAINT ck_quiz_attempts_answers_is_object_or_array
        CHECK (jsonb_typeof(answers) IN ('object', 'array'))
);

CREATE INDEX idx_quiz_attempts_user_chapter_created
    ON quiz_attempts (user_id, course_slug, chapter_slug, created_at DESC);
CREATE INDEX idx_quiz_attempts_user_created
    ON quiz_attempts (user_id, created_at DESC);

COMMENT ON TABLE quiz_attempts IS 'Immutable quiz submissions; score is out of total.';
COMMENT ON COLUMN quiz_attempts.answers IS 'Submitted answers as jsonb object/array; mapped as raw JSON String in JPA.';

CREATE TABLE bookmarks
(
    id           uuid         NOT NULL DEFAULT gen_random_uuid(),
    user_id      uuid         NOT NULL,
    course_slug  varchar(100) NOT NULL,
    chapter_slug varchar(200) NOT NULL,
    note         text,
    created_at   timestamptz  NOT NULL DEFAULT now(),
    updated_at   timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_bookmarks PRIMARY KEY (id),
    CONSTRAINT fk_bookmarks_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_bookmarks_course_slug_format
        CHECK (course_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_bookmarks_chapter_slug_format
        CHECK (chapter_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT uq_bookmarks_user_course_chapter
        UNIQUE (user_id, course_slug, chapter_slug),
    CONSTRAINT ck_bookmarks_updated_not_before_created CHECK (updated_at >= created_at)
);

-- Unique (user_id, course_slug, chapter_slug) covers user+course lookups.
CREATE INDEX idx_bookmarks_user_created ON bookmarks (user_id, created_at DESC);

CREATE TRIGGER trg_bookmarks_set_updated_at
    BEFORE UPDATE ON bookmarks
    FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE bookmarks IS 'Saved chapters per user, with an optional free-text note.';

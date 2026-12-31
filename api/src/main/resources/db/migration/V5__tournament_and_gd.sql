-- V5__tournament_and_gd.sql
-- Bot-backed 1-to-1 Tournament matches and AI Group Discussion (GD) sessions.
-- user_id is nullable so anonymous visitors can play immediately; logged-in
-- users get persisted history, streaks, and leaderboard entries.

CREATE TABLE tournament_matches
(
    id              uuid        NOT NULL DEFAULT gen_random_uuid(),
    user_id         uuid,
    bot_level       varchar(16) NOT NULL,
    bot_name        varchar(64) NOT NULL,
    user_score      integer     NOT NULL,
    bot_score       integer     NOT NULL,
    total_questions integer     NOT NULL DEFAULT 10,
    user_time_ms    integer     NOT NULL DEFAULT 0,
    bot_time_ms     integer     NOT NULL DEFAULT 0,
    result          varchar(16) NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_tournament_matches PRIMARY KEY (id),
    CONSTRAINT fk_tournament_matches_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_tournament_bot_level CHECK (bot_level IN ('EASY', 'MEDIUM', 'HARD')),
    CONSTRAINT ck_tournament_result CHECK (result IN ('WIN', 'LOSS', 'DRAW')),
    CONSTRAINT ck_tournament_user_score CHECK (user_score >= 0 AND user_score <= total_questions),
    CONSTRAINT ck_tournament_bot_score CHECK (bot_score >= 0 AND bot_score <= total_questions),
    CONSTRAINT ck_tournament_total_positive CHECK (total_questions > 0)
);

CREATE INDEX idx_tournament_matches_user_created
    ON tournament_matches (user_id, created_at DESC)
    WHERE user_id IS NOT NULL;
CREATE INDEX idx_tournament_matches_score
    ON tournament_matches (user_score DESC, user_time_ms ASC, created_at DESC);

CREATE TABLE gd_sessions
(
    id               uuid         NOT NULL DEFAULT gen_random_uuid(),
    user_id          uuid,
    client_key       varchar(120) NOT NULL,
    topic_slug       varchar(120) NOT NULL,
    topic_title      varchar(300) NOT NULL,
    duration_minutes integer      NOT NULL DEFAULT 5,
    transcript       jsonb        NOT NULL DEFAULT '[]'::jsonb,
    score_json       jsonb,
    status           varchar(24)  NOT NULL DEFAULT 'ACTIVE',
    created_at       timestamptz  NOT NULL DEFAULT now(),
    finished_at      timestamptz,
    CONSTRAINT pk_gd_sessions PRIMARY KEY (id),
    CONSTRAINT fk_gd_sessions_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_gd_duration CHECK (duration_minutes IN (5, 10)),
    CONSTRAINT ck_gd_status CHECK (status IN ('ACTIVE', 'FINISHED')),
    CONSTRAINT ck_gd_transcript_array CHECK (jsonb_typeof(transcript) = 'array')
);

CREATE INDEX idx_gd_sessions_user_created
    ON gd_sessions (user_id, created_at DESC)
    WHERE user_id IS NOT NULL;
CREATE INDEX idx_gd_sessions_client_created
    ON gd_sessions (client_key, created_at DESC);

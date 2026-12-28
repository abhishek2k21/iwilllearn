-- V4__auth_and_audit.sql
-- Phase-2 backend: rotating refresh tokens and an append-only audit log.
-- Depends on V1 (users, set_updated_at()).

CREATE TABLE refresh_tokens
(
    id             uuid        NOT NULL DEFAULT gen_random_uuid(),
    user_id        uuid        NOT NULL,
    -- SHA-256 of the opaque refresh token, lowercase hex (64 chars).
    -- The raw token is NEVER stored; a DB leak must not yield usable tokens.
    token_hash     varchar(64) NOT NULL,
    -- All tokens descended from one login share a family_id. If a revoked
    -- token is replayed, revoke the whole family (theft detection).
    family_id      uuid        NOT NULL,
    expires_at     timestamptz NOT NULL,
    revoked_at     timestamptz,
    -- Rotation chain: the token that replaced this one, if any.
    replaced_by_id uuid,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_refresh_tokens PRIMARY KEY (id),
    CONSTRAINT fk_refresh_tokens_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_refresh_tokens_replaced_by
        FOREIGN KEY (replaced_by_id) REFERENCES refresh_tokens (id) ON DELETE SET NULL,
    CONSTRAINT uq_refresh_tokens_token_hash UNIQUE (token_hash),
    CONSTRAINT ck_refresh_tokens_token_hash_is_sha256_hex
        CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT ck_refresh_tokens_expires_after_created CHECK (expires_at > created_at),
    CONSTRAINT ck_refresh_tokens_revoked_not_before_created
        CHECK (revoked_at IS NULL OR revoked_at >= created_at),
    CONSTRAINT ck_refresh_tokens_not_replaced_by_self
        CHECK (replaced_by_id IS NULL OR replaced_by_id <> id),
    CONSTRAINT ck_refresh_tokens_updated_not_before_created CHECK (updated_at >= created_at)
);

CREATE INDEX idx_refresh_tokens_user_family ON refresh_tokens (user_id, family_id);
CREATE INDEX idx_refresh_tokens_family_id ON refresh_tokens (family_id);
-- Supports the periodic cleanup of expired, still-unrevoked tokens.
CREATE INDEX idx_refresh_tokens_expires_at
    ON refresh_tokens (expires_at)
    WHERE revoked_at IS NULL;

CREATE TRIGGER trg_refresh_tokens_set_updated_at
    BEFORE UPDATE ON refresh_tokens
    FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE refresh_tokens IS 'Rotating refresh tokens; only the SHA-256 hash (lowercase hex) is stored.';
COMMENT ON COLUMN refresh_tokens.family_id IS 'Login-session family; revoke the whole family on token-replay detection.';
COMMENT ON COLUMN refresh_tokens.replaced_by_id IS 'Successor token after rotation; NULL for the current token.';

CREATE TABLE audit_logs
(
    id            uuid         NOT NULL DEFAULT gen_random_uuid(),
    -- NULL for system/anonymous actions. SET NULL keeps the log row when a
    -- user is deleted; the log itself is append-only.
    actor_user_id uuid,
    action        varchar(100) NOT NULL,
    entity_type   varchar(100) NOT NULL,
    -- Text so it can hold UUIDs, slugs, or provider ids.
    entity_id     varchar(255),
    metadata      jsonb        NOT NULL DEFAULT '{}'::jsonb,
    ip_address    inet,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_audit_logs PRIMARY KEY (id),
    CONSTRAINT fk_audit_logs_actor
        FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_audit_logs_action_not_blank CHECK (btrim(action) <> ''),
    CONSTRAINT ck_audit_logs_entity_type_not_blank CHECK (btrim(entity_type) <> ''),
    CONSTRAINT ck_audit_logs_metadata_is_object CHECK (jsonb_typeof(metadata) = 'object')
);

CREATE INDEX idx_audit_logs_actor_created
    ON audit_logs (actor_user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action_created
    ON audit_logs (action, created_at DESC);
CREATE INDEX idx_audit_logs_entity_created
    ON audit_logs (entity_type, entity_id, created_at DESC);

COMMENT ON TABLE audit_logs IS 'Append-only audit trail; never UPDATE or DELETE rows from the app.';
COMMENT ON COLUMN audit_logs.metadata IS 'Free-form context as a jsonb object; mapped as Map<String,Object> in JPA. No secrets.';

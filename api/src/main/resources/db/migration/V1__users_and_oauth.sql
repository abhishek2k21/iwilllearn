-- V1__users_and_oauth.sql
-- Phase-2 backend: application users and linked OAuth identities.
-- Target: PostgreSQL 16, Flyway. All timestamps are timestamptz (UTC in the app).

-- gen_random_uuid() is built into PostgreSQL 13+, but pgcrypto is requested
-- explicitly so the dependency is visible. Creating an extension needs a
-- privileged role; if the app role cannot do this, pre-create it as superuser
-- (the IF NOT EXISTS makes this statement a no-op in that case).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared trigger: keep updated_at honest even for raw SQL updates.
-- JPA entities also set updated_at via @PreUpdate; the trigger wins on UPDATE.
CREATE OR REPLACE FUNCTION set_updated_at()
    RETURNS trigger
    LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE TABLE users
(
    id            uuid         NOT NULL DEFAULT gen_random_uuid(),
    email         varchar(320) NOT NULL,
    display_name  varchar(120) NOT NULL,
    avatar_url    varchar(2048),
    -- NULL for OAuth-only accounts (GitHub/Google sign-in, no local password).
    -- Stores a password hash (e.g. BCrypt/Argon2), never a plain password.
    password_hash varchar(255),
    role          varchar(32)  NOT NULL DEFAULT 'USER',
    enabled       boolean      NOT NULL DEFAULT true,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    updated_at    timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT ck_users_role CHECK (role IN ('USER', 'ADMIN', 'ORG_ADMIN')),
    CONSTRAINT ck_users_email_format CHECK (
        email = btrim(email)
            AND position('@' IN email) > 1
            AND position('@' IN email) < length(email)
        ),
    CONSTRAINT ck_users_display_name_not_blank CHECK (btrim(display_name) <> ''),
    CONSTRAINT ck_users_updated_not_before_created CHECK (updated_at >= created_at)
);

-- Case-insensitive email uniqueness without the citext extension:
-- 'Abhi@Example.com' and 'abhi@example.com' are the same account.
CREATE UNIQUE INDEX uq_users_email_lower ON users (lower(email));

CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_created_at ON users (created_at DESC);

CREATE TRIGGER trg_users_set_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE users IS 'Application users. password_hash is NULL for OAuth-only accounts.';
COMMENT ON COLUMN users.email IS 'Login email; unique case-insensitively via uq_users_email_lower.';
COMMENT ON COLUMN users.password_hash IS 'BCrypt/Argon2 hash only, never plain text. NULL = OAuth-only account.';
COMMENT ON COLUMN users.role IS 'One of USER, ADMIN, ORG_ADMIN (see com.iwilllearn.api.domain.Role).';

CREATE TABLE oauth_accounts
(
    id               uuid         NOT NULL DEFAULT gen_random_uuid(),
    user_id          uuid         NOT NULL,
    provider         varchar(32)  NOT NULL,
    provider_user_id varchar(255) NOT NULL,
    -- Email reported by the provider; may differ from users.email, may be NULL
    -- if the provider does not share it.
    email            varchar(320),
    created_at       timestamptz  NOT NULL DEFAULT now(),
    updated_at       timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_oauth_accounts PRIMARY KEY (id),
    CONSTRAINT fk_oauth_accounts_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_oauth_accounts_provider CHECK (provider IN ('GITHUB', 'GOOGLE')),
    CONSTRAINT ck_oauth_accounts_provider_user_id_not_blank
        CHECK (btrim(provider_user_id) <> ''),
    CONSTRAINT uq_oauth_accounts_provider_user UNIQUE (provider, provider_user_id),
    CONSTRAINT ck_oauth_accounts_updated_not_before_created CHECK (updated_at >= created_at)
);

CREATE INDEX idx_oauth_accounts_user_id ON oauth_accounts (user_id);
CREATE INDEX idx_oauth_accounts_email_lower
    ON oauth_accounts (lower(email))
    WHERE email IS NOT NULL;

CREATE TRIGGER trg_oauth_accounts_set_updated_at
    BEFORE UPDATE ON oauth_accounts
    FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE oauth_accounts IS 'External OAuth identities (GitHub/Google) linked to a user.';
COMMENT ON COLUMN oauth_accounts.provider_user_id IS 'Stable subject id from the provider (sub claim / GitHub numeric id as text).';

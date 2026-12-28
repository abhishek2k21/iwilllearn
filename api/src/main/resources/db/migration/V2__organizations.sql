-- V2__organizations.sql
-- Phase-2 backend: organizations (teams/classes) and their members.
-- Depends on V1 (users, set_updated_at()).

CREATE TABLE organizations
(
    id         uuid         NOT NULL DEFAULT gen_random_uuid(),
    name       varchar(200) NOT NULL,
    slug       varchar(100) NOT NULL,
    created_by uuid         NOT NULL,
    created_at timestamptz  NOT NULL DEFAULT now(),
    updated_at timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_organizations PRIMARY KEY (id),
    -- RESTRICT: an org creator cannot be hard-deleted while the org exists.
    -- Account deletion must transfer/delete owned orgs first (or soft-delete).
    CONSTRAINT fk_organizations_created_by
        FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT uq_organizations_slug UNIQUE (slug),
    CONSTRAINT ck_organizations_name_not_blank CHECK (btrim(name) <> ''),
    -- Lowercase kebab-case slug, e.g. 'java-batch-2026'.
    CONSTRAINT ck_organizations_slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_organizations_updated_not_before_created CHECK (updated_at >= created_at)
);

CREATE INDEX idx_organizations_created_by ON organizations (created_by);

CREATE TRIGGER trg_organizations_set_updated_at
    BEFORE UPDATE ON organizations
    FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE organizations IS 'Organizations (teams/classes). slug is the URL-safe unique key.';
COMMENT ON COLUMN organizations.created_by IS 'Creator user; ON DELETE RESTRICT, transfer ownership before deleting that user.';

CREATE TABLE organization_members
(
    org_id     uuid        NOT NULL,
    user_id    uuid        NOT NULL,
    role       varchar(32) NOT NULL DEFAULT 'MEMBER',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_organization_members PRIMARY KEY (org_id, user_id),
    CONSTRAINT fk_organization_members_org
        FOREIGN KEY (org_id) REFERENCES organizations (id) ON DELETE CASCADE,
    CONSTRAINT fk_organization_members_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_organization_members_role CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER')),
    CONSTRAINT ck_organization_members_updated_not_before_created CHECK (updated_at >= created_at)
);

-- PK (org_id, user_id) already serves lookups by org_id; index the reverse.
CREATE INDEX idx_organization_members_user_id ON organization_members (user_id);
CREATE INDEX idx_organization_members_org_role ON organization_members (org_id, role);

CREATE TRIGGER trg_organization_members_set_updated_at
    BEFORE UPDATE ON organization_members
    FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE organization_members IS 'Membership join table; role is one of OWNER, ADMIN, MEMBER (domain.OrgRole).';

package com.iwilllearn.api.domain;

/**
 * Role of a user inside one organization, stored as text in
 * {@code organization_members.role} (check constraint in V2).
 */
public enum OrgRole {
    OWNER,
    ADMIN,
    MEMBER
}

package com.iwilllearn.api.domain;

/**
 * Application-wide role, stored as text in {@code users.role}
 * (check constraint in V1). Persisted with {@code EnumType.STRING} —
 * never rename a constant without a matching Flyway migration.
 */
public enum Role {
    USER,
    ADMIN,
    ORG_ADMIN
}

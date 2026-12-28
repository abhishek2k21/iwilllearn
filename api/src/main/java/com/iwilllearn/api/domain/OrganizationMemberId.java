package com.iwilllearn.api.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

/**
 * Composite primary key of {@link OrganizationMember}:
 * (org_id, user_id). Field names matter — {@code @MapsId} in the entity
 * refers to {@code organizationId} and {@code userId}.
 */
@Embeddable
public class OrganizationMemberId implements Serializable {

    @Column(name = "org_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    protected OrganizationMemberId() {
        // JPA
    }

    public OrganizationMemberId(UUID organizationId, UUID userId) {
        this.organizationId = organizationId;
        this.userId = userId;
    }

    public UUID getOrganizationId() {
        return organizationId;
    }

    public UUID getUserId() {
        return userId;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (o == null || getClass() != o.getClass()) {
            return false;
        }
        OrganizationMemberId other = (OrganizationMemberId) o;
        return Objects.equals(organizationId, other.organizationId)
                && Objects.equals(userId, other.userId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(organizationId, userId);
    }

    @Override
    public String toString() {
        return "OrganizationMemberId{organizationId=" + organizationId
                + ", userId=" + userId + '}';
    }
}

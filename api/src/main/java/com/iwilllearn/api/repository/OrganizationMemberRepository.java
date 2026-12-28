package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.OrgRole;
import com.iwilllearn.api.domain.OrganizationMember;
import com.iwilllearn.api.domain.OrganizationMemberId;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

/**
 * Derived finders traverse the embedded id, e.g.
 * {@code findByIdOrganizationId} = {@code id.organizationId}.
 * Use {@code findById(new OrganizationMemberId(orgId, userId))} for one member.
 */
public interface OrganizationMemberRepository
        extends JpaRepository<OrganizationMember, OrganizationMemberId> {

    Page<OrganizationMember> findByIdOrganizationId(UUID organizationId, Pageable pageable);

    Page<OrganizationMember> findByIdUserId(UUID userId, Pageable pageable);

    Page<OrganizationMember> findByIdOrganizationIdAndRole(
            UUID organizationId, OrgRole role, Pageable pageable);

    boolean existsByIdOrganizationIdAndIdUserId(UUID organizationId, UUID userId);

    long countByIdOrganizationId(UUID organizationId);

    long countByIdOrganizationIdAndRole(UUID organizationId, OrgRole role);
}

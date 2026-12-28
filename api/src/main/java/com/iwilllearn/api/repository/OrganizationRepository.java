package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.Organization;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface OrganizationRepository extends JpaRepository<Organization, UUID> {

    Optional<Organization> findBySlug(String slug);

    boolean existsBySlug(String slug);

    Page<Organization> findByCreatedById(UUID createdById, Pageable pageable);

    /** Organizations the user is a member of (any OrgRole). */
    @Query("""
            select o from Organization o
            join OrganizationMember m on m.organization = o
            where m.user.id = :userId
            """)
    Page<Organization> findAllByMemberUserId(@Param("userId") UUID userId, Pageable pageable);
}

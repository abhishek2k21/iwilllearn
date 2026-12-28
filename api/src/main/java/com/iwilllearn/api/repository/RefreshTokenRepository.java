package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.RefreshToken;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

    /** Lookup by SHA-256 hex hash of the presented token (never the raw token). */
    Optional<RefreshToken> findByTokenHash(String tokenHash);

    List<RefreshToken> findByUserIdAndFamilyId(UUID userId, UUID familyId);

    List<RefreshToken> findByFamilyId(UUID familyId);

    Page<RefreshToken> findByUserIdAndRevokedAtIsNull(UUID userId, Pageable pageable);

    /**
     * Revoke every still-active token in a family (logout / replay detection).
     * Bulk update: bypasses @PreUpdate, so updatedAt is set explicitly.
     * Call inside a @Transactional service method.
     *
     * @return number of tokens revoked
     */
    @Modifying
    @Query("""
            update RefreshToken t
            set t.revokedAt = :now, t.updatedAt = :now
            where t.familyId = :familyId and t.revokedAt is null
            """)
    int revokeFamily(@Param("familyId") UUID familyId, @Param("now") Instant now);

    /**
     * Revoke all of a user's active tokens (logout everywhere / password change).
     *
     * @return number of tokens revoked
     */
    @Modifying
    @Query("""
            update RefreshToken t
            set t.revokedAt = :now, t.updatedAt = :now
            where t.user.id = :userId and t.revokedAt is null
            """)
    int revokeAllForUser(@Param("userId") UUID userId, @Param("now") Instant now);

    /**
     * Cleanup job: delete tokens expired before {@code cutoff}.
     * Note replaced_by_id is ON DELETE SET NULL, so deleting an old successor
     * only nulls the link on its predecessor.
     *
     * @return number of tokens deleted
     */
    @Modifying
    @Query("delete from RefreshToken t where t.expiresAt < :cutoff")
    int deleteExpiredBefore(@Param("cutoff") Instant cutoff);
}

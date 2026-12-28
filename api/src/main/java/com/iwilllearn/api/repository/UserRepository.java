package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.Role;
import com.iwilllearn.api.domain.User;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    /** Matches the case-insensitive unique index on lower(email). */
    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    Page<User> findByRole(Role role, Pageable pageable);

    Page<User> findByEnabledTrue(Pageable pageable);

    /** Simple admin search over name/email. */
    Page<User> findByDisplayNameContainingIgnoreCaseOrEmailContainingIgnoreCase(
            String displayName, String email, Pageable pageable);
}

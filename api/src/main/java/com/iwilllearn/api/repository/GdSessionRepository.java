package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.GdSession;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface GdSessionRepository extends JpaRepository<GdSession, UUID> {

    long countByClientKeyAndCreatedAtAfter(String clientKey, Instant since);

    List<GdSession> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    List<GdSession> findByClientKeyOrderByCreatedAtDesc(String clientKey, Pageable pageable);
}

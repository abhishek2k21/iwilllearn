package com.iwilllearn.api.repository;

import com.iwilllearn.api.domain.TournamentMatch;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface TournamentMatchRepository extends JpaRepository<TournamentMatch, UUID> {

    List<TournamentMatch> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    @Query("SELECT m FROM TournamentMatch m ORDER BY m.userScore DESC, m.userTimeMs ASC, m.createdAt DESC")
    List<TournamentMatch> findTopLeaderboard(Pageable pageable);
}

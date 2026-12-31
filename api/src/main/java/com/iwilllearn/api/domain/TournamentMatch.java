package com.iwilllearn.api.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tournament_matches")
public class TournamentMatch {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "bot_level", nullable = false, length = 16)
    private String botLevel;

    @Column(name = "bot_name", nullable = false, length = 64)
    private String botName;

    @Column(name = "user_score", nullable = false)
    private int userScore;

    @Column(name = "bot_score", nullable = false)
    private int botScore;

    @Column(name = "total_questions", nullable = false)
    private int totalQuestions = 10;

    @Column(name = "user_time_ms", nullable = false)
    private int userTimeMs;

    @Column(name = "bot_time_ms", nullable = false)
    private int botTimeMs;

    @Column(name = "result", nullable = false, length = 16)
    private String result;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected TournamentMatch() {
    }

    public TournamentMatch(UUID userId, String botLevel, String botName,
                           int userScore, int botScore, int totalQuestions,
                           int userTimeMs, int botTimeMs, String result) {
        this.userId = userId;
        this.botLevel = botLevel;
        this.botName = botName;
        this.userScore = userScore;
        this.botScore = botScore;
        this.totalQuestions = totalQuestions;
        this.userTimeMs = userTimeMs;
        this.botTimeMs = botTimeMs;
        this.result = result;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getBotLevel() {
        return botLevel;
    }

    public String getBotName() {
        return botName;
    }

    public int getUserScore() {
        return userScore;
    }

    public int getBotScore() {
        return botScore;
    }

    public int getTotalQuestions() {
        return totalQuestions;
    }

    public int getUserTimeMs() {
        return userTimeMs;
    }

    public int getBotTimeMs() {
        return botTimeMs;
    }

    public String getResult() {
        return result;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

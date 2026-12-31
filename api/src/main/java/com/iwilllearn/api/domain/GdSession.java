package com.iwilllearn.api.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "gd_sessions")
public class GdSession {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "client_key", nullable = false, length = 120)
    private String clientKey;

    @Column(name = "topic_slug", nullable = false, length = 120)
    private String topicSlug;

    @Column(name = "topic_title", nullable = false, length = 300)
    private String topicTitle;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes = 5;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "transcript", nullable = false, columnDefinition = "jsonb")
    private String transcript = "[]";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "score_json", columnDefinition = "jsonb")
    private String scoreJson;

    @Column(name = "status", nullable = false, length = 24)
    private String status = "ACTIVE";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    protected GdSession() {
    }

    public GdSession(UUID userId, String clientKey, String topicSlug, String topicTitle,
                     int durationMinutes, String transcript) {
        this.userId = userId;
        this.clientKey = clientKey;
        this.topicSlug = topicSlug;
        this.topicTitle = topicTitle;
        this.durationMinutes = durationMinutes;
        this.transcript = transcript;
        this.status = "ACTIVE";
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

    public String getClientKey() {
        return clientKey;
    }

    public String getTopicSlug() {
        return topicSlug;
    }

    public String getTopicTitle() {
        return topicTitle;
    }

    public int getDurationMinutes() {
        return durationMinutes;
    }

    public String getTranscript() {
        return transcript;
    }

    public void setTranscript(String transcript) {
        this.transcript = transcript;
    }

    public String getScoreJson() {
        return scoreJson;
    }

    public void setScoreJson(String scoreJson) {
        this.scoreJson = scoreJson;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getFinishedAt() {
        return finishedAt;
    }

    public void setFinishedAt(Instant finishedAt) {
        this.finishedAt = finishedAt;
    }
}

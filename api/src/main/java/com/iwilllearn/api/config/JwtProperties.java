package com.iwilllearn.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * {@code app.jwt.*} settings (bound via {@code @ConfigurationPropertiesScan}
 * on the application class).
 *
 * <p>Component names match the shipped application.yml keys
 * ({@code access-token-ttl} / {@code refresh-token-ttl}); relaxed binding
 * would NOT map those onto {@code accessTtl}, so the longer names are the
 * canonical ones. {@link #accessTtl()} / {@link #refreshTtl()} are aliases.
 *
 * <p>{@code secret} comes from the {@code JWT_SECRET} env var. Accepted
 * forms (see JwtService): base64 (preferred, e.g. {@code openssl rand
 * -base64 48}), an explicit {@code base64:} prefix, or a plain string.
 * Either way the decoded/UTF-8 key material must be &gt;= 32 bytes (HS256).
 */
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(
        String secret,
        String issuer,
        Duration accessTokenTtl,
        Duration refreshTokenTtl) {

    public JwtProperties {
        if (issuer == null || issuer.isBlank()) {
            issuer = "iwilllearn-api";
        }
        if (accessTokenTtl == null || accessTokenTtl.isNegative() || accessTokenTtl.isZero()) {
            accessTokenTtl = Duration.ofMinutes(15);
        }
        if (refreshTokenTtl == null || refreshTokenTtl.isNegative() || refreshTokenTtl.isZero()) {
            // Matches application.yml default JWT_REFRESH_TTL=P7D.
            refreshTokenTtl = Duration.ofDays(7);
        }
        // secret is validated (fail-fast) in JwtService, where the decoded
        // length is known; a blank secret must never silently get a default.
    }

    /** Alias for {@link #accessTokenTtl()}. */
    public Duration accessTtl() {
        return accessTokenTtl;
    }

    /** Alias for {@link #refreshTokenTtl()}. */
    public Duration refreshTtl() {
        return refreshTokenTtl;
    }
}

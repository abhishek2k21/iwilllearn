package com.iwilllearn.api.security;

import com.iwilllearn.api.config.JwtProperties;
import com.iwilllearn.api.domain.RefreshToken;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.repository.RefreshTokenRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

/**
 * Opaque, rotating refresh tokens.
 *
 * <p>Token = 32 SecureRandom bytes, base64url (43 chars). Only its SHA-256
 * hash (lowercase hex, matching the V4 check constraint) is stored, so a
 * DB leak yields no usable tokens. The raw token is returned to the caller
 * exactly once, to be put in an HttpOnly cookie (see RefreshTokenCookies).
 *
 * <p>Rotation + reuse detection: every login starts a token <i>family</i>.
 * {@link #rotate} revokes the presented token and issues its successor in
 * the same family ({@code replacedBy} links them). Presenting an already
 * revoked token means it was copied — the whole family is revoked and
 * {@link RefreshTokenReuseException} is thrown, forcing a fresh login.
 * (One benign cause: two browser tabs refreshing concurrently with the
 * same cookie. The frontend should serialize refresh calls / use a lock;
 * the short access TTL makes collisions rare.)
 *
 * <p>Concurrency caveat: two simultaneous rotations of the same token can
 * both pass the revoked check before either commits, issuing two
 * successors. Closing that needs a pessimistic lock on the token row
 * (e.g. a {@code @Lock(PESSIMISTIC_WRITE)} finder in
 * RefreshTokenRepository) — recommended follow-up; the window is small
 * and the loser token family is still revocable on next reuse.
 */
@Service
public class RefreshTokenService {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);
    private static final int TOKEN_BYTES = 32;

    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtProperties jwtProperties;
    private final Clock clock;
    private final SecureRandom secureRandom = new SecureRandom();

    public RefreshTokenService(RefreshTokenRepository refreshTokenRepository,
                               JwtProperties jwtProperties, Clock clock) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.jwtProperties = jwtProperties;
        this.clock = clock;
    }

    /** A newly issued refresh token. {@code rawToken} is shown to the client once. */
    public record IssuedRefreshToken(String rawToken, UUID tokenId, UUID familyId,
                                     Instant expiresAt, User user) {
    }

    /** Start a new token family for a fresh login. */
    @Transactional
    public IssuedRefreshToken issue(User user) {
        return issueInFamily(user, UUID.randomUUID());
    }

    /**
     * Validate and rotate a presented refresh token.
     *
     * @throws InvalidRefreshTokenException if unknown or expired
     * @throws RefreshTokenReuseException   if already revoked (family revoked as a result)
     */
    // noRollbackFor: the reuse/disabled paths revoke the family and then
    // throw — that revocation must commit, not roll back with the exception.
    // Callers wrapping this in their own transaction need the same setting.
    @Transactional(noRollbackFor = InvalidRefreshTokenException.class)
    public IssuedRefreshToken rotate(String rawToken) {
        RefreshToken presented = findByRawToken(rawToken);
        Instant now = clock.instant();

        if (presented.getRevokedAt() != null) {
            // Replay of a rotated/revoked token: assume theft, kill the family.
            // noRollbackFor above ensures this revocation commits even though we throw.
            int revoked = refreshTokenRepository.revokeFamily(presented.getFamilyId(), now);
            log.warn("Refresh token reuse detected for user {} family {}; revoked {} token(s)",
                    presented.getUser().getId(), presented.getFamilyId(), revoked);
            throw new RefreshTokenReuseException("Refresh token has already been used");
        }
        if (!presented.getExpiresAt().isAfter(now)) {
            throw new InvalidRefreshTokenException("Refresh token has expired");
        }
        if (!presented.getUser().isEnabled()) {
            refreshTokenRepository.revokeFamily(presented.getFamilyId(), now);
            throw new InvalidRefreshTokenException("Refresh token is no longer valid");
        }

        IssuedRefreshToken successor = issueInFamily(presented.getUser(), presented.getFamilyId());
        presented.revoke(now);
        presented.setReplacedBy(refreshTokenRepository.getReferenceById(successor.tokenId()));
        refreshTokenRepository.save(presented);
        return successor;
    }

    /** Revoke the family of the presented token (logout). Unknown tokens are a no-op. */
    @Transactional
    public void revokeByRawToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        refreshTokenRepository.findByTokenHash(hash(rawToken))
                .ifPresent(token -> refreshTokenRepository.revokeFamily(
                        token.getFamilyId(), clock.instant()));
    }

    /** Revoke every active token of the user (logout everywhere / password change). */
    @Transactional
    public void revokeAll(User user) {
        refreshTokenRepository.revokeAllForUser(user.getId(), clock.instant());
    }

    private IssuedRefreshToken issueInFamily(User user, UUID familyId) {
        byte[] random = new byte[TOKEN_BYTES];
        secureRandom.nextBytes(random);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        Instant expiresAt = clock.instant().plus(jwtProperties.refreshTokenTtl());
        // saveAndFlush so the generated id exists for the replacedBy link / caller.
        RefreshToken saved = refreshTokenRepository.saveAndFlush(
                new RefreshToken(user, hash(rawToken), familyId, expiresAt));
        return new IssuedRefreshToken(rawToken, saved.getId(), familyId, expiresAt, user);
    }

    private RefreshToken findByRawToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new InvalidRefreshTokenException("Refresh token is missing");
        }
        return refreshTokenRepository.findByTokenHash(hash(rawToken.trim()))
                .orElseThrow(() -> new InvalidRefreshTokenException("Refresh token is not recognized"));
    }

    /** SHA-256 lowercase hex (64 chars) — the only form ever stored or queried. */
    static String hash(String rawToken) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is not available", ex);
        }
    }
}

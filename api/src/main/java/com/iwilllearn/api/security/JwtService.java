package com.iwilllearn.api.security;

import com.iwilllearn.api.config.JwtProperties;
import com.iwilllearn.api.domain.Role;
import com.iwilllearn.api.domain.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.UUID;

/**
 * Issues and verifies short-lived HS256 access JWTs (JJWT 0.12 API).
 *
 * <p>Claims: {@code iss} (app.jwt.issuer), {@code sub} = user UUID,
 * {@code email}, {@code role} (Role enum name), {@code jti}, {@code iat},
 * {@code exp} = iat + app.jwt.access-token-ttl (default 15 min).
 * Access tokens are stateless and cannot be revoked individually; the
 * short TTL plus rotating refresh tokens are the revocation story.
 *
 * <p>Secret handling ({@code app.jwt.secret} / {@code JWT_SECRET}):
 * <ul>
 *   <li>{@code base64:<value>} — always base64-decoded.</li>
 *   <li>Canonical base64 (e.g. {@code openssl rand -base64 48}) — decoded.</li>
 *   <li>Anything else — used as plain UTF-8 bytes.</li>
 * </ul>
 * Ambiguity note: a plain passphrase that happens to be canonical base64
 * will be decoded, so prefer generating a real base64 secret. Decoded/plain
 * key material must be &gt;= 32 bytes or startup fails fast.
 */
@Service
public class JwtService {

    private static final int MIN_KEY_BYTES = 32;
    private static final long CLOCK_SKEW_SECONDS = 30;

    private final JwtProperties properties;
    private final SecretKey signingKey;
    private final Clock clock;

    public JwtService(JwtProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
        this.signingKey = Keys.hmacShaKeyFor(decodeSecret(properties.secret()));
    }

    /** Issue an access token for a persisted user (id must be assigned). */
    public String issueAccessToken(User user) {
        return issueAccessToken(user.getId(), user.getEmail(), user.getRole());
    }

    public String issueAccessToken(UUID userId, String email, Role role) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(properties.accessTokenTtl());
        return Jwts.builder()
                .issuer(properties.issuer())
                .subject(userId.toString())
                .claim("email", email)
                .claim("role", role.name())
                .id(UUID.randomUUID().toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(signingKey)
                .compact();
    }

    /**
     * Verify signature, issuer and expiry, then map claims to the principal.
     *
     * @throws InvalidJwtException on any malformed/expired/forged token
     */
    public AuthPrincipal parseAccessToken(String token) {
        Claims claims;
        try {
            claims = Jwts.parser()
                    .verifyWith(signingKey)
                    .requireIssuer(properties.issuer())
                    .clock(() -> Date.from(clock.instant()))
                    .clockSkewSeconds(CLOCK_SKEW_SECONDS)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
        } catch (JwtException | IllegalArgumentException ex) {
            throw new InvalidJwtException("Invalid or expired access token", ex);
        }
        try {
            UUID userId = UUID.fromString(claims.getSubject());
            String email = claims.get("email", String.class);
            Role role = Role.valueOf(claims.get("role", String.class));
            return new AuthPrincipal(userId, email, role);
        } catch (IllegalArgumentException | NullPointerException ex) {
            // Valid signature but claims we would never issue: treat as invalid.
            throw new InvalidJwtException("Invalid or expired access token", ex);
        }
    }

    /** Access-token lifetime, for {@code expires_in} in auth responses. */
    public Duration accessTokenTtl() {
        return properties.accessTokenTtl();
    }

    /**
     * HMAC-SHA256 of {@code data} with the JWT key, base64url without padding.
     * Used to integrity-protect the OAuth2 authorization-request cookie
     * (see CookieOAuth2AuthorizationRequestRepository) so its serialized
     * content is never deserialized unless we signed it.
     */
    public String hmacSha256Base64Url(byte[] data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(signingKey.getEncoded(), "HmacSHA256"));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(mac.doFinal(data));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("HmacSHA256 is not available", ex);
        }
    }

    static byte[] decodeSecret(String secret) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException(
                    "app.jwt.secret (JWT_SECRET) is not set. Generate one with: openssl rand -base64 48");
        }
        String value = secret.trim();
        byte[] keyBytes;
        if (value.startsWith("base64:")) {
            keyBytes = decodeBase64(value.substring("base64:".length()));
        } else if (isCanonicalBase64(value)) {
            keyBytes = decodeBase64(value);
        } else {
            keyBytes = value.getBytes(StandardCharsets.UTF_8);
        }
        if (keyBytes.length < MIN_KEY_BYTES) {
            throw new IllegalStateException(
                    "app.jwt.secret is too short: HS256 needs at least " + MIN_KEY_BYTES
                            + " bytes of key material, got " + keyBytes.length
                            + ". Generate one with: openssl rand -base64 48");
        }
        return keyBytes;
    }

    private static byte[] decodeBase64(String value) {
        try {
            return Base64.getDecoder().decode(value);
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException("app.jwt.secret is not valid base64", ex);
        }
    }

    /**
     * True only for padded, canonical base64 whose re-encoding round-trips
     * and which decodes to at least 32 bytes — so ordinary passphrases
     * (spaces, punctuation, short strings) fall through to plain handling.
     */
    private static boolean isCanonicalBase64(String value) {
        if (value.length() % 4 != 0 || !value.matches("[A-Za-z0-9+/]+={0,2}")) {
            return false;
        }
        try {
            byte[] decoded = Base64.getDecoder().decode(value);
            return decoded.length >= MIN_KEY_BYTES
                    && Base64.getEncoder().encodeToString(decoded).equals(value);
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }
}

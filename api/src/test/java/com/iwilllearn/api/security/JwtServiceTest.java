package com.iwilllearn.api.security;

import com.iwilllearn.api.config.JwtProperties;
import com.iwilllearn.api.domain.Role;
import com.iwilllearn.api.domain.User;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit test with fixed clocks: issue/parse round-trip, expiry (including
 * the 30s clock-skew window), tampering, wrong secret/issuer, malformed
 * input, and fail-fast secret validation. No Spring context needed -
 * JwtService is a plain constructor-injected class.
 */
class JwtServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-28T10:00:00Z");
    // Hyphens keep this out of canonical-base64 detection, so it is used as
    // plain UTF-8 key material (>= 32 bytes, as HS256 requires).
    private static final String SECRET = "test-only-secret-test-only-secret-0123456789";
    private static final UUID USER_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static JwtService serviceAt(Instant instant) {
        return serviceAt(instant, SECRET, "iwilllearn-api-test");
    }

    private static JwtService serviceAt(Instant instant, String secret, String issuer) {
        JwtProperties properties = new JwtProperties(
                secret, issuer, Duration.ofMinutes(15), Duration.ofDays(7));
        return new JwtService(properties, Clock.fixed(instant, ZoneOffset.UTC));
    }

    @Test
    void issuedTokenParsesBackToSamePrincipal() {
        JwtService service = serviceAt(NOW);

        String token = service.issueAccessToken(USER_ID, "abhi@example.com", Role.ADMIN);
        AuthPrincipal principal = service.parseAccessToken(token);

        assertThat(principal.userId()).isEqualTo(USER_ID);
        assertThat(principal.email()).isEqualTo("abhi@example.com");
        assertThat(principal.role()).isEqualTo(Role.ADMIN);
        assertThat(principal.authority()).isEqualTo("ROLE_ADMIN");
        // Compact JWS form: header.payload.signature
        assertThat(token.split("\\.")).hasSize(3);
    }

    @Test
    void issuedTokenForUserEntityUsesIdEmailAndRole() {
        JwtService service = serviceAt(NOW);
        User user = new User("abhi@example.com", "Abhishek", "bcrypt-hash");
        ReflectionTestUtils.setField(user, "id", USER_ID);
        user.setRole(Role.ORG_ADMIN);

        AuthPrincipal principal = service.parseAccessToken(service.issueAccessToken(user));

        assertThat(principal.userId()).isEqualTo(USER_ID);
        assertThat(principal.role()).isEqualTo(Role.ORG_ADMIN);
    }

    @Test
    void tokenExpiredBeyondClockSkewIsRejected() {
        String token = serviceAt(NOW).issueAccessToken(USER_ID, "abhi@example.com", Role.USER);

        // TTL is 15 min and skew allowance is 30s, so +16 min must fail.
        JwtService later = serviceAt(NOW.plus(Duration.ofMinutes(16)));

        assertThatThrownBy(() -> later.parseAccessToken(token))
                .isExactlyInstanceOf(InvalidJwtException.class);
    }

    @Test
    void tokenExpiredWithinClockSkewIsStillAccepted() {
        String token = serviceAt(NOW).issueAccessToken(USER_ID, "abhi@example.com", Role.USER);

        // 10s past exp is inside the 30s skew window (issuer/verifier clocks
        // are never perfectly in sync).
        JwtService slightlyLater = serviceAt(NOW.plus(Duration.ofMinutes(15)).plusSeconds(10));

        assertThat(slightlyLater.parseAccessToken(token).userId()).isEqualTo(USER_ID);
    }

    @Test
    void tamperedSignatureIsRejected() {
        JwtService service = serviceAt(NOW);
        String token = service.issueAccessToken(USER_ID, "abhi@example.com", Role.USER);

        // Flip a character well inside the signature segment (not the last
        // char, whose low bits are padding and might not change the bytes).
        int signatureStart = token.lastIndexOf('.') + 1;
        char original = token.charAt(signatureStart + 5);
        char flipped = original == 'A' ? 'B' : 'A';
        String tampered = token.substring(0, signatureStart + 5) + flipped
                + token.substring(signatureStart + 6);

        assertThatThrownBy(() -> service.parseAccessToken(tampered))
                .isExactlyInstanceOf(InvalidJwtException.class);
    }

    @Test
    void tokenSignedWithDifferentSecretIsRejected() {
        String token = serviceAt(NOW).issueAccessToken(USER_ID, "abhi@example.com", Role.USER);
        JwtService otherSecret = serviceAt(NOW,
                "other-test-secret-other-test-secret-9876543210", "iwilllearn-api-test");

        assertThatThrownBy(() -> otherSecret.parseAccessToken(token))
                .isExactlyInstanceOf(InvalidJwtException.class);
    }

    @Test
    void tokenFromDifferentIssuerIsRejected() {
        String token = serviceAt(NOW, SECRET, "some-other-issuer")
                .issueAccessToken(USER_ID, "abhi@example.com", Role.USER);

        assertThatThrownBy(() -> serviceAt(NOW).parseAccessToken(token))
                .isExactlyInstanceOf(InvalidJwtException.class);
    }

    @Test
    void malformedTokensAreRejected() {
        JwtService service = serviceAt(NOW);

        assertThatThrownBy(() -> service.parseAccessToken("not-a-jwt"))
                .isExactlyInstanceOf(InvalidJwtException.class);
        assertThatThrownBy(() -> service.parseAccessToken(""))
                .isExactlyInstanceOf(InvalidJwtException.class);
        assertThatThrownBy(() -> service.parseAccessToken("aaa.bbb.ccc"))
                .isExactlyInstanceOf(InvalidJwtException.class);
    }

    @Test
    void blankOrShortSecretFailsFastAtConstruction() {
        assertThatThrownBy(() -> serviceAt(NOW, null, "iwilllearn-api-test"))
                .isExactlyInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET");
        assertThatThrownBy(() -> serviceAt(NOW, "   ", "iwilllearn-api-test"))
                .isExactlyInstanceOf(IllegalStateException.class);
        // 16 bytes of key material is below the HS256 minimum of 32.
        assertThatThrownBy(() -> serviceAt(NOW, "0123456789abcdef", "iwilllearn-api-test"))
                .isExactlyInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32");
    }

    @Test
    void hmacIsDeterministicAndInputSensitive() {
        JwtService service = serviceAt(NOW);
        byte[] data = "oauth2-cookie-payload".getBytes(StandardCharsets.UTF_8);

        String first = service.hmacSha256Base64Url(data);
        String second = service.hmacSha256Base64Url(data);
        String different = service.hmacSha256Base64Url(
                "oauth2-cookie-payloae".getBytes(StandardCharsets.UTF_8));

        assertThat(first).isEqualTo(second).isNotEqualTo(different);
        // base64url without padding: no '+', '/' or '='.
        assertThat(first).doesNotContain("+").doesNotContain("/").doesNotContain("=");
    }
}

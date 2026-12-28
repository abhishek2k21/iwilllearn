package com.iwilllearn.api.security;

import com.iwilllearn.api.config.JwtProperties;
import com.iwilllearn.api.domain.RefreshToken;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.repository.RefreshTokenRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit test with mocked repository and a fixed clock: rotation happy path,
 * reuse detection (family revocation), expired and unknown tokens.
 * Transaction behaviour (noRollbackFor committing the family revocation)
 * cannot be seen here - that needs the Docker-gated integration tests.
 */
@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-28T10:00:00Z");
    private static final String RAW_TOKEN = "presented-raw-refresh-token";

    @Mock
    private RefreshTokenRepository repository;

    private RefreshTokenService service;
    private User user;
    private UUID familyId;

    @BeforeEach
    void setUp() {
        JwtProperties properties = new JwtProperties(
                "test-only-secret-test-only-secret-0123456789", "iwilllearn-api-test",
                Duration.ofMinutes(15), Duration.ofDays(7));
        service = new RefreshTokenService(repository, properties,
                Clock.fixed(NOW, ZoneOffset.UTC));
        user = new User("abhi@example.com", "Abhishek", "bcrypt-hash");
        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
        familyId = UUID.randomUUID();
    }

    private RefreshToken storedToken(Instant expiresAt, Instant revokedAt) {
        RefreshToken token = new RefreshToken(user,
                RefreshTokenService.hash(RAW_TOKEN), familyId, expiresAt);
        ReflectionTestUtils.setField(token, "id", UUID.randomUUID());
        token.setRevokedAt(revokedAt);
        return token;
    }

    @Test
    void rotateIssuesSuccessorInSameFamilyAndRevokesPresented() {
        RefreshToken presented = storedToken(NOW.plus(Duration.ofDays(3)), null);
        when(repository.findByTokenHash(RefreshTokenService.hash(RAW_TOKEN)))
                .thenReturn(Optional.of(presented));
        when(repository.saveAndFlush(any(RefreshToken.class))).thenAnswer(invocation -> {
            RefreshToken successor = invocation.getArgument(0);
            ReflectionTestUtils.setField(successor, "id", UUID.randomUUID());
            return successor;
        });
        RefreshToken successorRef = storedToken(NOW.plus(Duration.ofDays(7)), null);
        when(repository.getReferenceById(any(UUID.class))).thenReturn(successorRef);
        when(repository.save(presented)).thenReturn(presented);

        RefreshTokenService.IssuedRefreshToken issued = service.rotate(RAW_TOKEN);

        assertThat(issued.rawToken()).isNotBlank().isNotEqualTo(RAW_TOKEN);
        assertThat(issued.familyId()).isEqualTo(familyId);
        assertThat(issued.expiresAt()).isEqualTo(NOW.plus(Duration.ofDays(7)));
        assertThat(issued.user()).isSameAs(user);
        // Presented token is revoked and linked to its successor.
        assertThat(presented.getRevokedAt()).isEqualTo(NOW);
        assertThat(presented.getReplacedBy()).isSameAs(successorRef);
        // Only the SHA-256 hash of the new raw token is stored, never the raw token.
        ArgumentCaptor<RefreshToken> saved = ArgumentCaptor.forClass(RefreshToken.class);
        verify(repository).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getTokenHash())
                .isEqualTo(RefreshTokenService.hash(issued.rawToken()))
                .isNotEqualTo(issued.rawToken());
        assertThat(saved.getValue().getFamilyId()).isEqualTo(familyId);
    }

    @Test
    void rotateWithRevokedTokenRevokesWholeFamilyAndThrowsReuse() {
        RefreshToken presented = storedToken(NOW.plus(Duration.ofDays(3)),
                NOW.minus(Duration.ofHours(1)));
        when(repository.findByTokenHash(RefreshTokenService.hash(RAW_TOKEN)))
                .thenReturn(Optional.of(presented));
        when(repository.revokeFamily(familyId, NOW)).thenReturn(2);

        assertThatThrownBy(() -> service.rotate(RAW_TOKEN))
                .isExactlyInstanceOf(RefreshTokenReuseException.class);

        verify(repository).revokeFamily(familyId, NOW);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void rotateWithExpiredTokenIsRejectedWithoutRevokingFamily() {
        RefreshToken presented = storedToken(NOW.minusSeconds(1), null);
        when(repository.findByTokenHash(RefreshTokenService.hash(RAW_TOKEN)))
                .thenReturn(Optional.of(presented));

        assertThatThrownBy(() -> service.rotate(RAW_TOKEN))
                .isExactlyInstanceOf(InvalidRefreshTokenException.class)
                .hasMessageContaining("expired");

        verify(repository, never()).revokeFamily(any(), any());
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void rotateWithUnknownTokenIsRejected() {
        when(repository.findByTokenHash(RefreshTokenService.hash(RAW_TOKEN)))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.rotate(RAW_TOKEN))
                .isExactlyInstanceOf(InvalidRefreshTokenException.class);

        verify(repository, never()).saveAndFlush(any());
    }
}

package com.iwilllearn.api.auth;

import com.iwilllearn.api.auth.dto.LoginRequest;
import com.iwilllearn.api.auth.dto.RegisterRequest;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.repository.UserRepository;
import com.iwilllearn.api.security.InvalidRefreshTokenException;
import com.iwilllearn.api.security.JwtService;
import com.iwilllearn.api.security.RefreshTokenService;
import com.iwilllearn.api.web.ConflictException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

/**
 * Local email/password auth + refresh/logout/me. OAuth2 sign-in lives in
 * {@link OAuthUserService} + the security success handler; both paths end
 * at the same place: short-lived access JWT + rotating refresh cookie.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;
    /**
     * Real encoded hash generated at startup with the active PasswordEncoder
     * (Argon2id) so unknown-email / OAuth-only login attempts spend identical
     * CPU/memory work and do not leak account existence via response timing.
     */
    private final String dummyPasswordHash;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       JwtService jwtService, RefreshTokenService refreshTokenService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
        this.dummyPasswordHash = passwordEncoder.encode("timing-guard-do-not-use-iwilllearn");
    }

    /** Tokens for one authenticated session; raw refresh token goes only into the cookie. */
    public record AuthResult(User user, String accessToken,
                             RefreshTokenService.IssuedRefreshToken refreshToken) {
    }

    @Transactional
    public AuthResult register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("An account with this email already exists");
        }
        String displayName = request.displayName() != null && !request.displayName().isBlank()
                ? request.displayName().trim()
                : email.substring(0, email.indexOf('@'));
        User user = new User(email, displayName, passwordEncoder.encode(request.password()));
        try {
            // Flush now so a concurrent-register race on the lower(email)
            // unique index surfaces here as 409, not as a 500 at commit.
            user = userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("An account with this email already exists");
        }
        return startSession(user);
    }

    @Transactional
    public AuthResult login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        String hashToCheck = user != null && user.getPasswordHash() != null
                ? user.getPasswordHash()
                : dummyPasswordHash;
        boolean passwordMatches = passwordEncoder.matches(request.password(), hashToCheck);
        if (user == null || user.getPasswordHash() == null || !passwordMatches || !user.isEnabled()) {
            throw new InvalidCredentialsException();
        }
        if (needsPasswordUpgrade(user.getPasswordHash())) {
            user.setPasswordHash(passwordEncoder.encode(request.password()));
            userRepository.save(user);
        }
        return startSession(user);
    }

    private boolean needsPasswordUpgrade(String encodedPassword) {
        if (encodedPassword == null) {
            return false;
        }
        if (!encodedPassword.startsWith("{argon2id}") && !encodedPassword.startsWith("{argon2}")) {
            return true;
        }
        return passwordEncoder.upgradeEncoding(encodedPassword);
    }

    /**
     * Rotate the refresh token and mint a fresh access token. Role/email
     * are re-read from the DB here, so permission changes and disabling an
     * account take effect at the next refresh at the latest.
     */
    @Transactional(noRollbackFor = InvalidRefreshTokenException.class)
    public AuthResult refresh(String rawRefreshToken) {
        RefreshTokenService.IssuedRefreshToken rotated = refreshTokenService.rotate(rawRefreshToken);
        User user = rotated.user();
        return new AuthResult(user, jwtService.issueAccessToken(user), rotated);
    }

    /** Revoke the presented token's whole family. Idempotent. */
    @Transactional
    public void logout(String rawRefreshToken) {
        refreshTokenService.revokeByRawToken(rawRefreshToken);
    }

    @Transactional(readOnly = true)
    public User me(UUID userId) {
        return userRepository.findById(userId)
                // Token verified but the account is gone: 401, not 404 —
                // the client should drop the token and sign in again.
                .orElseThrow(InvalidCredentialsException::new);
    }

    private AuthResult startSession(User user) {
        RefreshTokenService.IssuedRefreshToken refreshToken = refreshTokenService.issue(user);
        return new AuthResult(user, jwtService.issueAccessToken(user), refreshToken);
    }

    static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}

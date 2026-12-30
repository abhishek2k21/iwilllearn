package com.iwilllearn.api.auth;

import com.iwilllearn.api.auth.dto.LoginRequest;
import com.iwilllearn.api.config.AppProperties;
import com.iwilllearn.api.config.SecurityConfig;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.repository.UserRepository;
import com.iwilllearn.api.security.JwtService;
import com.iwilllearn.api.security.RefreshTokenService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;
import java.util.Properties;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AuthPasswordEncoderTest {

    private final PasswordEncoder encoder =
            SecurityConfig.buildDelegatingPasswordEncoder(new AppProperties.Argon2(null, null, null));

    @Test
    void encodesNewPasswordsWithArgon2idWithin1GbVmMemoryBudget() {
        Runtime rt = Runtime.getRuntime();
        System.gc();
        long memBefore = rt.totalMemory() - rt.freeMemory();
        long t0 = System.nanoTime();

        String hash = encoder.encode("CorrectHorseBatteryStaple!9");
        boolean ok = encoder.matches("CorrectHorseBatteryStaple!9", hash);

        long elapsedMs = (System.nanoTime() - t0) / 1_000_000L;
        long memDeltaMb = Math.max(0L, (rt.totalMemory() - rt.freeMemory() - memBefore)) / (1024 * 1024);

        assertThat(hash)
                .startsWith("{argon2id}$argon2id$v=19$m=19456,t=2,p=1$")
                .hasSizeLessThanOrEqualTo(255);
        assertThat(ok).isTrue();
        assertThat(encoder.matches("WrongPassword!9", hash)).isFalse();
        // Safe on 1 GB VM (952 MiB Oracle E2.1.Micro): 19 MiB Argon2id arena, fast interactive login.
        assertThat(AppProperties.Argon2.DEFAULT_MEMORY_KB).isLessThanOrEqualTo(32_768);
        assertThat(memDeltaMb).isLessThan(128L);
        assertThat(elapsedMs).isLessThan(2_000L);
    }

    @Test
    void verifiesBothLegacyUnprefixedAndPrefixedBcryptHashes() {
        BCryptPasswordEncoder legacyBcrypt = new BCryptPasswordEncoder(12);
        String unprefixed2a = legacyBcrypt.encode("LegacyBcryptPass#42");
        String prefixedBcrypt = "{bcrypt}" + unprefixed2a;
        // Known $2b$12$ format hash check
        String unprefixed2b = unprefixed2a.replaceFirst("^\\$2a\\$", "\\$2b\\$");

        assertThat(unprefixed2a).startsWith("$2a$12$");
        assertThat(encoder.matches("LegacyBcryptPass#42", unprefixed2a)).isTrue();
        assertThat(encoder.matches("WrongPass#42", unprefixed2a)).isFalse();
        assertThat(encoder.matches("LegacyBcryptPass#42", unprefixed2b)).isTrue();
        assertThat(encoder.matches("LegacyBcryptPass#42", prefixedBcrypt)).isTrue();
    }

    @Test
    void loginVerifiesLegacyBcryptAndUpgradesHashToArgon2id() {
        UserRepository userRepo = mock(UserRepository.class);
        JwtService jwtService = mock(JwtService.class);
        RefreshTokenService refreshTokenService = mock(RefreshTokenService.class);
        AuthService authService = new AuthService(userRepo, encoder, jwtService, refreshTokenService);

        String legacyHash = new BCryptPasswordEncoder(10).encode("OldUserPassword!123");
        User user = new User("abhi@example.com", "Abhishek", legacyHash);
        when(userRepo.findByEmailIgnoreCase("abhi@example.com")).thenReturn(Optional.of(user));
        when(userRepo.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        RefreshTokenService.IssuedRefreshToken issued =
                new RefreshTokenService.IssuedRefreshToken(
                        "raw-rt", UUID.randomUUID(), UUID.randomUUID(), Instant.now().plusSeconds(3600), user);
        when(refreshTokenService.issue(user)).thenReturn(issued);
        when(jwtService.issueAccessToken(user)).thenReturn("jwt-access");

        AuthService.AuthResult result =
                authService.login(new LoginRequest("abhi@example.com", "OldUserPassword!123"));

        assertThat(result.accessToken()).isEqualTo("jwt-access");
        assertThat(user.getPasswordHash()).startsWith("{argon2id}$argon2id$v=19$m=19456,t=2,p=1$");
        assertThat(encoder.matches("OldUserPassword!123", user.getPasswordHash())).isTrue();
        verify(userRepo).save(user);
    }

    @Test
    void loginAlreadyOnArgon2idDoesNotRewritePasswordHash() {
        UserRepository userRepo = mock(UserRepository.class);
        JwtService jwtService = mock(JwtService.class);
        RefreshTokenService refreshTokenService = mock(RefreshTokenService.class);
        AuthService authService = new AuthService(userRepo, encoder, jwtService, refreshTokenService);

        String argonHash = encoder.encode("ModernPassword!123");
        User user = new User("abhi@example.com", "Abhishek", argonHash);
        when(userRepo.findByEmailIgnoreCase("abhi@example.com")).thenReturn(Optional.of(user));
        RefreshTokenService.IssuedRefreshToken issued =
                new RefreshTokenService.IssuedRefreshToken(
                        "raw-rt", UUID.randomUUID(), UUID.randomUUID(), Instant.now().plusSeconds(3600), user);
        when(refreshTokenService.issue(user)).thenReturn(issued);
        when(jwtService.issueAccessToken(user)).thenReturn("jwt-access");

        authService.login(new LoginRequest("abhi@example.com", "ModernPassword!123"));

        verify(userRepo, never()).save(any(User.class));
        assertThatThrownBy(() -> authService.login(new LoginRequest("unknown@example.com", "ModernPassword!123")))
                .isInstanceOf(InvalidCredentialsException.class);
    }

    @Test
    void applicationYmlConfiguresApiTimeoutsAndP95HistogramMetrics() {
        YamlPropertiesFactoryBean yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource("application.yml"));
        Properties props = yaml.getObject();

        assertThat(props).isNotNull();
        assertThat(props.getProperty("server.tomcat.connection-timeout")).contains("5s");
        assertThat(props.getProperty("spring.mvc.async.request-timeout")).contains("15s");
        assertThat(props.getProperty("spring.transaction.default-timeout")).contains("10s");
        assertThat(props.getProperty("spring.datasource.hikari.validation-timeout")).isEqualTo("3000");
        assertThat(props.getProperty("spring.data.redis.connect-timeout")).contains("2s");
        assertThat(props.getProperty("management.metrics.distribution.percentiles-histogram.http.server.requests"))
                .isEqualTo("true");
        assertThat(props.getProperty("management.metrics.distribution.percentiles.http.server.requests"))
                .contains("0.95");
    }
}

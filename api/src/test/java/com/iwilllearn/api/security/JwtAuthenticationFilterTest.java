package com.iwilllearn.api.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.iwilllearn.api.config.JwtProperties;
import com.iwilllearn.api.domain.Role;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/**
 * Filter-level tests for the permitAll/token contract that the Spring
 * chapter documents (and that a past review caught being stated wrongly):
 * no Bearer token on a permitAll path continues anonymous (200 downstream),
 * but a present-yet-expired token is an immediate 401 ProblemDetail, never
 * a silent downgrade to anonymous. Credential/health paths are skipped so
 * a stale token cannot block refresh or liveness.
 *
 * <p>This is deliberately not a @WebMvcTest with the full SecurityConfig:
 * that chain pulls in OAuth2 handlers, the rate-limit filter and Redis
 * properties, which would make the slice heavy and brittle. The filter is
 * where the 401-vs-anonymous decision actually lives.
 */
class JwtAuthenticationFilterTest {

    private static final Instant NOW = Instant.parse("2026-12-28T10:00:00Z");
    private static final String SECRET = "test-only-secret-test-only-secret-0123456789";
    private static final UUID USER_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");

    private JwtService jwtService;
    private JwtAuthenticationFilter filter;

    @BeforeEach
    void setUp() {
        jwtService = jwtServiceAt(NOW);
        ProblemDetailWriter writer = new ProblemDetailWriter(
                new ObjectMapper(), Clock.fixed(NOW, ZoneOffset.UTC));
        filter = new JwtAuthenticationFilter(
                jwtService, new ProblemDetailAuthenticationEntryPoint(writer));
    }

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    private static JwtService jwtServiceAt(Instant instant) {
        JwtProperties properties = new JwtProperties(
                SECRET, "iwilllearn-api-test", Duration.ofMinutes(15), Duration.ofDays(7));
        return new JwtService(properties, Clock.fixed(instant, ZoneOffset.UTC));
    }

    private String validToken() {
        return jwtService.issueAccessToken(USER_ID, "abhi@example.com", Role.USER);
    }

    private String expiredToken() {
        // Issued 1 hour ago with a 15-minute TTL: expired well past skew.
        return jwtServiceAt(NOW.minus(Duration.ofHours(1)))
                .issueAccessToken(USER_ID, "abhi@example.com", Role.USER);
    }

    private static MockHttpServletRequest request(String uri, String bearerToken) {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", uri);
        request.setRequestURI(uri);
        if (bearerToken != null) {
            request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken);
        }
        return request;
    }

    @Test
    void noTokenOnPermitAllPathContinuesAnonymous() throws Exception {
        MockHttpServletRequest request = request("/v3/api-docs", null);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void expiredTokenOnPermitAllPathIs401NotAnonymous() throws Exception {
        MockHttpServletRequest request = request("/v3/api-docs", expiredToken());
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain, never()).doFilter(request, response);
        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getHeader(HttpHeaders.WWW_AUTHENTICATE)).isEqualTo("Bearer");
        assertThat(response.getContentType()).contains("application/problem+json");
        assertThat(response.getContentAsString())
                .contains("\"status\":401")
                .contains("\"title\":\"Unauthorized\"")
                .contains("Invalid or expired access token")
                .contains("\"instance\":\"/v3/api-docs\"");
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void expiredTokenOnHealthPathIsSkippedSoLivenessStaysPublic() throws Exception {
        MockHttpServletRequest request = request("/actuator/health", expiredToken());
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        assertThat(response.getStatus()).isEqualTo(200);
    }

    @Test
    void expiredTokenOnRefreshPathIsSkippedSoRefreshStillWorks() throws Exception {
        MockHttpServletRequest request = request("/api/v1/auth/refresh", expiredToken());
        request.setMethod("POST");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        assertThat(response.getStatus()).isEqualTo(200);
    }

    @Test
    void validTokenAuthenticatesPrincipalWithRoleAuthority() throws Exception {
        MockHttpServletRequest request = request("/api/v1/progress", validToken());
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();
        assertThat(authentication).isNotNull();
        assertThat(authentication.getPrincipal()).isInstanceOf(AuthPrincipal.class);
        AuthPrincipal principal = (AuthPrincipal) authentication.getPrincipal();
        assertThat(principal.userId()).isEqualTo(USER_ID);
        assertThat(authentication.getAuthorities())
                .extracting(Object::toString)
                .containsExactly("ROLE_USER");
    }

    @Test
    void malformedTokenOnProtectedPathIs401() throws Exception {
        MockHttpServletRequest request = request("/api/v1/progress", "not-a-jwt");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain, never()).doFilter(request, response);
        assertThat(response.getStatus()).isEqualTo(401);
    }

    @Test
    void nonBearerAuthorizationHeaderIsIgnoredAsAnonymous() throws Exception {
        MockHttpServletRequest request = request("/v3/api-docs", null);
        request.addHeader(HttpHeaders.AUTHORIZATION, "Basic dXNlcjpwYXNz");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }
}

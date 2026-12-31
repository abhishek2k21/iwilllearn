package com.iwilllearn.api.config;

import com.iwilllearn.api.ratelimit.RateLimitFilter;
import com.iwilllearn.api.security.CookieOAuth2AuthorizationRequestRepository;
import com.iwilllearn.api.security.JwtAuthenticationFilter;
import com.iwilllearn.api.security.OAuth2LoginFailureHandler;
import com.iwilllearn.api.security.OAuth2LoginSuccessHandler;
import com.iwilllearn.api.security.ProblemDetailAccessDeniedHandler;
import com.iwilllearn.api.security.ProblemDetailAuthenticationEntryPoint;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.DelegatingPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.time.Clock;
import java.util.List;
import java.util.Map;

/**
 * Stateless bearer-token security for the API.
 *
 * <p>Shape: access JWT (15 min, Authorization header) for API calls,
 * rotating refresh token in an HttpOnly cookie for POST /api/v1/auth/refresh,
 * GitHub/Google OAuth2 login that ends by issuing the same pair
 * (see OAuth2LoginSuccessHandler for the handoff choice).
 *
 * <p>CSRF is disabled: state-changing API calls authenticate with a Bearer
 * header, which cross-site forms cannot set. The one cookie-authenticated
 * endpoint, POST /api/v1/auth/refresh, is protected by SameSite=Lax (the
 * cookie is not sent on cross-site POSTs) plus CORS (a cross-origin fetch
 * with credentials needs an allowlisted origin). If the frontend ever goes
 * truly cross-site and the cookie becomes SameSite=None, re-enable CSRF
 * for /api/v1/auth/** or require a custom header on /refresh.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    /** Injectable clock so token expiry is testable with a fixed clock. */
    @Bean
    @ConditionalOnMissingBean(Clock.class)
    public Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    public PasswordEncoder passwordEncoder(AppProperties appProperties) {
        return buildDelegatingPasswordEncoder(appProperties.auth().argon2());
    }

    /**
     * Delegating Argon2id encoder (OWASP 19 MiB / t=2 / p=1 default — safe on
     * a 1 GB VM while resisting GPU cracking) that still verifies both
     * {@code {bcrypt}$2a$...} and legacy unprefixed {@code $2a$/$2b$} BCrypt hashes.
     */
    public static PasswordEncoder buildDelegatingPasswordEncoder(AppProperties.Argon2 cfg) {
        AppProperties.Argon2 resolved = cfg != null ? cfg : new AppProperties.Argon2(null, null, null);
        Argon2PasswordEncoder argon2 = new Argon2PasswordEncoder(
                16, 32, resolved.parallelism(), resolved.memoryKb(), resolved.iterations());
        BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder(12);
        Map<String, PasswordEncoder> encoders = Map.of(
                "argon2id", argon2,
                "argon2", argon2,
                "bcrypt", bcrypt
        );
        DelegatingPasswordEncoder delegating = new DelegatingPasswordEncoder("argon2id", encoders);
        delegating.setDefaultPasswordEncoderForMatches(bcrypt);
        return delegating;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(CorsProperties corsProperties) {
        List<String> allowedOrigins = corsProperties.allowedOrigins();
        if (allowedOrigins.contains("*")) {
            throw new IllegalStateException(
                    "app.cors.allowed-origins must list exact origins, not '*': "
                            + "credentialed requests (refresh cookie) cannot use a wildcard origin");
        }
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(allowedOrigins);
        configuration.setAllowedMethods(
                List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    /**
     * JwtAuthenticationFilter is a @Component, so Boot would also register
     * it as a plain servlet filter running outside (before) the security
     * chain. Disable that registration; it runs only where the chain puts it.
     * (Same pattern as RateLimitConfig.)
     */
    @Bean
    public FilterRegistrationBean<JwtAuthenticationFilter> jwtAuthenticationFilterRegistration(
            JwtAuthenticationFilter jwtAuthenticationFilter) {
        FilterRegistrationBean<JwtAuthenticationFilter> registration =
                new FilterRegistrationBean<>(jwtAuthenticationFilter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            JwtAuthenticationFilter jwtAuthenticationFilter,
            RateLimitFilter rateLimitFilter,
            CookieOAuth2AuthorizationRequestRepository authorizationRequestRepository,
            OAuth2LoginSuccessHandler oauth2LoginSuccessHandler,
            OAuth2LoginFailureHandler oauth2LoginFailureHandler,
            ProblemDetailAuthenticationEntryPoint authenticationEntryPoint,
            ProblemDetailAccessDeniedHandler accessDeniedHandler) throws Exception {

        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> {
                    // Uses the CorsConfigurationSource bean above.
                })
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(authenticationEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler))
                .authorizeHttpRequests(authorize -> authorize
                        // Liveness/readiness + build info: public.
                        .requestMatchers("/actuator/health", "/actuator/health/**",
                                "/actuator/info").permitAll()
                        // Metrics/prometheus/etc: ADMIN only. (Also keep these
                        // off the public network at the proxy/firewall level.)
                        .requestMatchers("/actuator/**").hasRole("ADMIN")
                        // API docs. application.yml already disables springdoc
                        // in the prod profile; if docs are ever enabled in
                        // prod, restrict these matchers too.
                        .requestMatchers("/v3/api-docs", "/v3/api-docs/**",
                                "/swagger-ui.html", "/swagger-ui/**").permitAll()
                        // OAuth2 handshake (initiation + provider callback).
                        .requestMatchers("/oauth2/**", "/login/oauth2/**").permitAll()
                        // Current-user endpoint needs a valid access token;
                        // must precede the broader auth permitAll below.
                        .requestMatchers(HttpMethod.GET, "/api/v1/auth/me").authenticated()
                        // Register/login/refresh/logout authenticate with
                        // credentials or the refresh cookie, not a Bearer token.
                        .requestMatchers("/api/v1/auth/**").permitAll()
                        // Public sandboxed Java 21 code runner (rate-limited per IP).
                        .requestMatchers(HttpMethod.POST, "/api/v1/run").permitAll()
                        // Bot-backed 1-to-1 Tournament & AI GD (rate-limited, optional auth).
                        .requestMatchers("/api/v1/tournament/**", "/api/v1/gd/**").permitAll()
                        .anyRequest().authenticated())
                .oauth2Login(oauth2 -> oauth2
                        .authorizationEndpoint(endpoint -> endpoint
                                .authorizationRequestRepository(authorizationRequestRepository))
                        .successHandler(oauth2LoginSuccessHandler)
                        .failureHandler(oauth2LoginFailureHandler))
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                // After JWT auth so buckets key by user id when authenticated,
                // by IP otherwise (see RateLimitFilter).
                .addFilterAfter(rateLimitFilter, JwtAuthenticationFilter.class);

        return http.build();
    }
}

package com.iwilllearn.api.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Production fail-fast checks (prod profile only).
 *
 * <p>The dev defaults in application.yml / docker-compose.yml exist so a
 * first smoke boot works with zero setup. In prod they are a security hole:
 * a publicly known JWT signing secret lets anyone forge tokens. So in prod
 * the app refuses to start with the dev JWT secret, and warns loudly about
 * other dev defaults that are sometimes intentional in staging
 * (localhost CORS origins, default database password, placeholder OAuth
 * credentials — OAuth login simply fails at the provider with those).
 *
 * <p>See api/DEPLOY.md for how to generate real values.
 */
@Component
@Profile("prod")
public class ProdConfigValidator {

    private static final Logger log = LoggerFactory.getLogger(ProdConfigValidator.class);

    private final JwtProperties jwtProperties;
    private final CorsProperties corsProperties;
    private final Environment environment;

    public ProdConfigValidator(JwtProperties jwtProperties,
                               CorsProperties corsProperties,
                               Environment environment) {
        this.jwtProperties = jwtProperties;
        this.corsProperties = corsProperties;
        this.environment = environment;
    }

    @PostConstruct
    void validate() {
        String secret = jwtProperties.secret();
        if (secret == null || secret.isBlank()
                || secret.contains("dev-only") || secret.contains("change-me")) {
            throw new IllegalStateException(
                    "JWT_SECRET is unset or still the dev default in prod. "
                            + "Generate a real one: openssl rand -base64 48 "
                            + "(see api/DEPLOY.md). Refusing to start with a "
                            + "publicly known signing secret.");
        }

        String dbPassword = environment.getProperty("spring.datasource.password");
        if ("iwilllearn".equals(dbPassword)) {
            log.warn("PROD WARNING: database password is still the dev default "
                    + "'iwilllearn'. Set POSTGRES_PASSWORD / DB_PASSWORD to a real secret.");
        }

        if (corsProperties.allowedOrigins() != null
                && corsProperties.allowedOrigins().stream()
                        .allMatch(origin -> origin.contains("localhost")
                                || origin.contains("127.0.0.1"))) {
            log.warn("PROD WARNING: CORS_ALLOWED_ORIGINS contains only localhost "
                    + "origins; the deployed frontend will be blocked. "
                    + "Add the real frontend origin.");
        }

        String githubId = environment.getProperty(
                "spring.security.oauth2.client.registration.github.client-id");
        String googleId = environment.getProperty(
                "spring.security.oauth2.client.registration.google.client-id");
        if ("change-me".equals(githubId) || "change-me".equals(googleId)) {
            log.warn("PROD WARNING: GitHub/Google OAuth credentials are still "
                    + "'change-me' placeholders; OAuth login will fail at the "
                    + "provider until real apps are registered (see api/DEPLOY.md).");
        }
    }
}

package com.iwilllearn.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Top-level {@code app.*} settings not owned by a narrower properties class
 * (app.jwt / app.cors / app.rate-limit have their own). Unknown nested keys
 * under {@code app} are ignored by the binder, so this coexists with them.
 *
 * <p>Not yet in application.yml — add:
 * <pre>
 * app:
 *   frontend-url: ${FRONTEND_URL:http://localhost:3000}
 *   auth:
 *     cookie-secure: ${AUTH_COOKIE_SECURE:true}
 *     cookie-same-site: ${AUTH_COOKIE_SAME_SITE:Lax}
 * </pre>
 * Until then the defaults below apply (frontend http://localhost:3000,
 * Secure + SameSite=Lax refresh cookie). For plain-http local dev set
 * {@code APP_AUTH_COOKIE_SECURE=false} (relaxed env binding) or the browser
 * will drop the refresh cookie.
 *
 * <p>SameSite=Lax assumes frontend and API are same-site (e.g. app.example.com
 * + api.example.com, or same origin behind a proxy). If they end up truly
 * cross-site, set cookie-same-site=None (requires Secure) AND add a CSRF
 * defense for POST /api/v1/auth/refresh — see SecurityConfig.
 */
@ConfigurationProperties(prefix = "app")
public record AppProperties(String frontendUrl, Auth auth) {

    public AppProperties {
        if (frontendUrl == null || frontendUrl.isBlank()) {
            frontendUrl = "http://localhost:3000";
        }
        frontendUrl = frontendUrl.trim().replaceAll("/+$", "");
        if (auth == null) {
            auth = new Auth(null, null, null);
        }
    }

    /** {@code app.auth.*} cookie and Argon2id settings. */
    public record Auth(Boolean cookieSecure, String cookieSameSite, Argon2 argon2) {

        public Auth(Boolean cookieSecure, String cookieSameSite) {
            this(cookieSecure, cookieSameSite, null);
        }

        public Auth {
            if (cookieSecure == null) {
                cookieSecure = true;
            }
            if (cookieSameSite == null || cookieSameSite.isBlank()) {
                cookieSameSite = "Lax";
            }
            if (argon2 == null) {
                argon2 = new Argon2(null, null, null);
            }
        }
    }

    /**
     * OWASP-recommended Argon2id baseline tuned for 1 GB VM limits:
     * 19456 KiB (19 MiB), 2 iterations, parallelism 1 (vs Spring's 64 MiB default).
     */
    public record Argon2(Integer memoryKb, Integer iterations, Integer parallelism) {

        public static final int DEFAULT_MEMORY_KB = 19_456;
        public static final int DEFAULT_ITERATIONS = 2;
        public static final int DEFAULT_PARALLELISM = 1;

        public Argon2 {
            if (memoryKb == null || memoryKb < 4_096) {
                memoryKb = DEFAULT_MEMORY_KB;
            }
            if (iterations == null || iterations < 1) {
                iterations = DEFAULT_ITERATIONS;
            }
            if (parallelism == null || parallelism < 1) {
                parallelism = DEFAULT_PARALLELISM;
            }
        }
    }
}

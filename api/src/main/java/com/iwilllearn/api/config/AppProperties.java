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
            auth = new Auth(null, null);
        }
    }

    /** {@code app.auth.*} cookie settings for the refresh-token cookie. */
    public record Auth(Boolean cookieSecure, String cookieSameSite) {

        public Auth {
            if (cookieSecure == null) {
                cookieSecure = true;
            }
            if (cookieSameSite == null || cookieSameSite.isBlank()) {
                cookieSameSite = "Lax";
            }
        }
    }
}

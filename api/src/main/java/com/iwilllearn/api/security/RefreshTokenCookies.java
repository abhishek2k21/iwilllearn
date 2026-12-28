package com.iwilllearn.api.security;

import com.iwilllearn.api.config.AppProperties;
import com.iwilllearn.api.config.JwtProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Optional;

/**
 * The refresh-token cookie: {@code refresh_token}, HttpOnly (JS can never
 * read it, so XSS cannot exfiltrate the long-lived credential), Secure,
 * SameSite=Lax, path-scoped to {@code /api/v1/auth} so it is only sent to
 * the refresh/logout endpoints, max-age = refresh-token TTL.
 *
 * <p>Secure/SameSite are configurable (app.auth.cookie-secure /
 * cookie-same-site) for plain-http local dev and for a future cross-site
 * frontend (SameSite=None + Secure + CSRF defense — see SecurityConfig).
 * The raw refresh token is deliberately never returned in a JSON body.
 */
@Component
public class RefreshTokenCookies {

    public static final String COOKIE_NAME = "refresh_token";
    public static final String COOKIE_PATH = "/api/v1/auth";

    private final AppProperties appProperties;
    private final JwtProperties jwtProperties;

    public RefreshTokenCookies(AppProperties appProperties, JwtProperties jwtProperties) {
        this.appProperties = appProperties;
        this.jwtProperties = jwtProperties;
    }

    public ResponseCookie create(String rawRefreshToken) {
        return base(rawRefreshToken)
                .maxAge(jwtProperties.refreshTokenTtl())
                .build();
    }

    /** Expired cookie with identical attributes, so the browser actually drops it. */
    public ResponseCookie clear() {
        return base("")
                .maxAge(0)
                .build();
    }

    public Optional<String> read(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        return Arrays.stream(cookies)
                .filter(cookie -> COOKIE_NAME.equals(cookie.getName()))
                .map(Cookie::getValue)
                .filter(value -> value != null && !value.isBlank())
                .findFirst();
    }

    private ResponseCookie.ResponseCookieBuilder base(String value) {
        return ResponseCookie.from(COOKIE_NAME, value)
                .httpOnly(true)
                .secure(appProperties.auth().cookieSecure())
                .sameSite(appProperties.auth().cookieSameSite())
                .path(COOKIE_PATH);
    }
}

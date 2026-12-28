package com.iwilllearn.api.auth.dto;

/**
 * Returned by register / login / refresh. The refresh token is NOT in this
 * body on purpose: it travels only in the HttpOnly {@code refresh_token}
 * cookie, so page JavaScript (and any XSS) cannot read the long-lived
 * credential. The frontend keeps {@code accessToken} in memory only
 * (not localStorage) and calls POST /api/v1/auth/refresh on load / on 401.
 */
public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        UserResponse user) {

    public static AuthResponse bearer(String accessToken, long expiresInSeconds, UserResponse user) {
        return new AuthResponse(accessToken, "Bearer", expiresInSeconds, user);
    }
}

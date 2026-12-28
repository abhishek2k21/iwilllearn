package com.iwilllearn.api.auth.dto;

import jakarta.validation.constraints.Size;

/**
 * Optional body for POST /api/v1/auth/refresh and /logout, for non-browser
 * clients that hold the refresh token themselves. Browser clients send
 * nothing and rely on the HttpOnly {@code refresh_token} cookie.
 */
public record RefreshRequest(@Size(max = 512) String refreshToken) {
}

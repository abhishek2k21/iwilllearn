package com.iwilllearn.api.security;

/**
 * Refresh token is unknown, expired, or was replayed after revocation.
 * Maps to 401 ProblemDetail (see AuthExceptionHandler). The message is safe
 * to show the client; it never distinguishes "unknown" from "expired".
 */
public class InvalidRefreshTokenException extends RuntimeException {

    public InvalidRefreshTokenException(String message) {
        super(message);
    }
}

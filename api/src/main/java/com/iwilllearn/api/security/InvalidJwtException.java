package com.iwilllearn.api.security;

import org.springframework.security.core.AuthenticationException;

/**
 * A Bearer token was presented but is malformed, expired, or fails signature
 * verification. Detail stays generic on purpose: telling a caller exactly
 * why a token failed (expired vs bad signature) only helps an attacker.
 */
public class InvalidJwtException extends AuthenticationException {

    public InvalidJwtException(String message) {
        super(message);
    }

    public InvalidJwtException(String message, Throwable cause) {
        super(message, cause);
    }
}

package com.iwilllearn.api.auth;

/**
 * Login failed. One generic message for "no such user", "OAuth-only
 * account" and "wrong password" alike, so the endpoint cannot be used to
 * enumerate registered emails. Maps to 401 ProblemDetail.
 */
public class InvalidCredentialsException extends RuntimeException {

    public InvalidCredentialsException() {
        super("Invalid email or password");
    }
}

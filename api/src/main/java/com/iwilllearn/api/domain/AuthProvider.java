package com.iwilllearn.api.domain;

/**
 * External OAuth identity provider, stored as text in
 * {@code oauth_accounts.provider} (check constraint in V1).
 */
public enum AuthProvider {
    GITHUB,
    GOOGLE
}

package com.iwilllearn.api.security;

/**
 * A refresh token that was already rotated/revoked was presented again.
 * Treated as token theft: the whole token family has been revoked by the
 * time this is thrown, so every session descended from that login must
 * sign in again. Still a 401 to the client (subclass of
 * {@link InvalidRefreshTokenException}); the distinct type exists for
 * logging/alerting and for {@code @Transactional(noRollbackFor = ...)}
 * so the family revocation is committed, not rolled back with the throw.
 */
public class RefreshTokenReuseException extends InvalidRefreshTokenException {

    public RefreshTokenReuseException(String message) {
        super(message);
    }
}

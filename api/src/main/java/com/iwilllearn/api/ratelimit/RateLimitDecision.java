package com.iwilllearn.api.ratelimit;

/**
 * Outcome of one token-bucket check.
 *
 * @param allowed           whether the request may proceed
 * @param remaining         tokens left after this request; -1 when unknown
 *                          (fail-open path, Redis unreachable)
 * @param retryAfterSeconds seconds to wait before retrying; 0 when allowed
 */
public record RateLimitDecision(boolean allowed, long remaining, long retryAfterSeconds) {

    public static RateLimitDecision failOpen() {
        return new RateLimitDecision(true, -1, 0);
    }
}

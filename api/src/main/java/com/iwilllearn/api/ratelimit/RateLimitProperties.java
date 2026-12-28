package com.iwilllearn.api.ratelimit;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * {@code app.rate-limit.*} settings.
 *
 * <p>Canonical keys are {@code capacity} (burst size, tokens) and
 * {@code refill-per-second} (steady-state rate). The shipped
 * application.yml currently sets {@code requests-per-minute} instead, so when
 * capacity/refill are absent they are derived from it:
 * capacity = rpm, refill = rpm / 60. With the yml default (120 rpm) that is
 * a 120-token burst refilling at 2 tokens/second. Setting capacity and
 * refill-per-second explicitly always wins.
 */
@ConfigurationProperties(prefix = "app.rate-limit")
public record RateLimitProperties(
        Boolean enabled,
        Long capacity,
        Double refillPerSecond,
        Long requestsPerMinute,
        String keyPrefix) {

    private static final long DEFAULT_RPM = 120;

    public RateLimitProperties {
        if (enabled == null) {
            enabled = true;
        }
        long rpm = (requestsPerMinute != null && requestsPerMinute > 0)
                ? requestsPerMinute : DEFAULT_RPM;
        if (capacity == null || capacity <= 0) {
            capacity = rpm;
        }
        if (refillPerSecond == null || refillPerSecond <= 0) {
            refillPerSecond = rpm / 60.0;
        }
        if (keyPrefix == null || keyPrefix.isBlank()) {
            keyPrefix = "ratelimit:";
        }
    }
}

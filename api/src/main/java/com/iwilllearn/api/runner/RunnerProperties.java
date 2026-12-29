package com.iwilllearn.api.runner;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.runner")
public record RunnerProperties(
        Duration timeout,
        Integer maxHeapMb,
        Integer maxOutputBytes,
        Integer maxConcurrent,
        Long requestsPerMinute
) {
    public RunnerProperties {
        if (timeout == null || timeout.isNegative() || timeout.isZero()) {
            timeout = Duration.ofSeconds(5);
        }
        if (maxHeapMb == null || maxHeapMb <= 0) {
            maxHeapMb = 64;
        }
        if (maxOutputBytes == null || maxOutputBytes <= 0) {
            maxOutputBytes = 65_536;
        }
        if (maxConcurrent == null || maxConcurrent <= 0) {
            maxConcurrent = 2;
        }
        if (requestsPerMinute == null || requestsPerMinute <= 0) {
            requestsPerMinute = 30L;
        }
    }
}

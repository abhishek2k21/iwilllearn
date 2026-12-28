package com.iwilllearn.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * {@code app.cors.*} settings. {@code allowed-origins} is a comma-separated
 * list of exact origins (scheme + host + port, no trailing slash, no path),
 * e.g. {@code https://iwilllearn.example,http://localhost:3000}.
 *
 * <p>Wildcard {@code *} is rejected in SecurityConfig: the refresh-token
 * cookie requires {@code allowCredentials=true}, and browsers refuse
 * credentialed responses with a wildcard origin anyway.
 */
@ConfigurationProperties(prefix = "app.cors")
public record CorsProperties(List<String> allowedOrigins) {

    public CorsProperties {
        if (allowedOrigins == null || allowedOrigins.isEmpty()) {
            allowedOrigins = List.of("http://localhost:3000");
        } else {
            // Trim and drop blanks / trailing slashes so a stray space in the
            // env var does not silently break origin matching.
            allowedOrigins = allowedOrigins.stream()
                    .filter(origin -> origin != null && !origin.isBlank())
                    .map(origin -> origin.trim().replaceAll("/+$", ""))
                    .toList();
            if (allowedOrigins.isEmpty()) {
                allowedOrigins = List.of("http://localhost:3000");
            }
        }
    }
}

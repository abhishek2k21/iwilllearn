package com.iwilllearn.api.ratelimit;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Exposes {@link RateLimitFilter} as a bean for the security config to insert
 * into its chain, e.g.
 * {@code http.addFilterAfter(rateLimitFilter, JwtAuthenticationFilter.class)}.
 *
 * <p>The registration bean is disabled so Spring Boot does not ALSO register
 * the filter with the servlet container (where it would run before security
 * authentication and key every bucket by IP).
 */
@Configuration
public class RateLimitConfig {

    @Bean
    public RateLimitFilter rateLimitFilter(RateLimiterService rateLimiter,
                                           RateLimitProperties properties) {
        return new RateLimitFilter(rateLimiter, properties);
    }

    @Bean
    public FilterRegistrationBean<RateLimitFilter> rateLimitFilterRegistration(
            RateLimitFilter rateLimitFilter) {
        FilterRegistrationBean<RateLimitFilter> registration =
                new FilterRegistrationBean<>(rateLimitFilter);
        registration.setEnabled(false);
        return registration;
    }
}

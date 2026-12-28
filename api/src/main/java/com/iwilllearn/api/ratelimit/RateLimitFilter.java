package com.iwilllearn.api.ratelimit;

import com.iwilllearn.api.security.AuthPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Applies the token bucket to every request.
 *
 * <p>Bucket key: {@code user:<userId>} when the JWT filter has authenticated
 * the request, else {@code ip:<remoteAddr>}. That ordering is why this filter
 * must be added to the <b>security</b> chain after the JWT authentication
 * filter (see {@link RateLimitConfig}); as a plain servlet filter it would run
 * before authentication and every bucket would be per-IP.
 *
 * <p>Client IP comes from {@code getRemoteAddr()} only - never a raw
 * X-Forwarded-For header, which clients can spoof. Behind a trusted proxy,
 * {@code server.forward-headers-strategy: framework} (already in
 * application.yml) makes getRemoteAddr() return the forwarded client IP.
 *
 * <p>Responses carry {@code X-RateLimit-Limit} / {@code X-RateLimit-Remaining};
 * a rejected request gets 429 ProblemDetail JSON plus {@code Retry-After}.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimiterService rateLimiter;
    private final RateLimitProperties properties;

    public RateLimitFilter(RateLimiterService rateLimiter, RateLimitProperties properties) {
        this.rateLimiter = rateLimiter;
        this.properties = properties;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        // Health probes must never be throttled (load balancers poll them).
        String path = request.getRequestURI();
        return path.equals("/actuator/health") || path.startsWith("/actuator/health/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        if (!properties.enabled()) {
            chain.doFilter(request, response);
            return;
        }

        RateLimitDecision decision = rateLimiter.tryAcquire(bucketKey(request));

        response.setHeader("X-RateLimit-Limit", String.valueOf(rateLimiter.capacity()));
        if (decision.remaining() >= 0) {
            response.setHeader("X-RateLimit-Remaining", String.valueOf(decision.remaining()));
        }

        if (decision.allowed()) {
            chain.doFilter(request, response);
            return;
        }

        long retryAfter = Math.max(1, decision.retryAfterSeconds());
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfter));
        response.setHeader("X-RateLimit-Remaining", "0");
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        // Hand-built JSON: this filter runs before DispatcherServlet, so the
        // @RestControllerAdvice cannot render the ProblemDetail for us.
        // requestURI is not echoed, so no user input lands in the body.
        response.getWriter().write("""
                {"type":"about:blank","title":"Too many requests","status":429,\
                "detail":"Rate limit exceeded. Retry after %d seconds."}""".formatted(retryAfter));
    }

    private String bucketKey(HttpServletRequest request) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.isAuthenticated()
                && authentication.getPrincipal() instanceof AuthPrincipal principal) {
            return "user:" + principal.userId();
        }
        return "ip:" + request.getRemoteAddr();
    }
}

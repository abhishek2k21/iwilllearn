package com.iwilllearn.api.security;

import com.iwilllearn.api.domain.Role;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.security.Principal;
import java.util.Optional;
import java.util.UUID;

/**
 * The authenticated user, as carried in the SecurityContext by
 * {@link JwtAuthenticationFilter}. Built purely from verified JWT claims
 * (sub / email / role) — no DB hit per request, which also means a role
 * change or account disable only takes effect when the access token
 * expires (15 min) or is refreshed.
 *
 * <p>Usage in controllers:
 * <pre>{@code
 * @GetMapping("/me")
 * UserResponse me(@CurrentUser AuthPrincipal principal) { ... }
 * // or equivalently: @AuthenticationPrincipal AuthPrincipal principal
 * }</pre>
 */
public record AuthPrincipal(UUID userId, String email, Role role) implements Principal {

    public AuthPrincipal {
        if (userId == null || email == null || role == null) {
            throw new IllegalArgumentException("userId, email and role are required");
        }
    }

    /** Principal name = email (what logs / auditing usually want). */
    @Override
    public String getName() {
        return email;
    }

    /** Spring Security authority for this principal, e.g. {@code ROLE_ADMIN}. */
    public String authority() {
        return "ROLE_" + role.name();
    }

    /** Current principal from the SecurityContext, if a JWT authenticated this request. */
    public static Optional<AuthPrincipal> current() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.isAuthenticated()
                && authentication.getPrincipal() instanceof AuthPrincipal principal) {
            return Optional.of(principal);
        }
        return Optional.empty();
    }

    /** Current principal, or throw if the request is not JWT-authenticated. */
    public static AuthPrincipal requireCurrent() {
        return current().orElseThrow(() ->
                new IllegalStateException("No authenticated user in the SecurityContext"));
    }
}

package com.iwilllearn.api.security;

import org.springframework.security.core.annotation.AuthenticationPrincipal;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Injects the {@link AuthPrincipal} of the JWT-authenticated request:
 * <pre>{@code
 * @GetMapping("/me")
 * UserResponse me(@CurrentUser AuthPrincipal principal) { ... }
 * }</pre>
 * Meta-annotated with {@link AuthenticationPrincipal}; Spring Security's
 * argument resolver picks it up. On a permitAll endpoint the value is
 * {@code null} when no valid Bearer token was sent, so only use it on
 * authenticated endpoints (or null-check).
 */
@Target({ElementType.PARAMETER, ElementType.FIELD, ElementType.ANNOTATION_TYPE})
@Retention(RetentionPolicy.RUNTIME)
@Documented
@AuthenticationPrincipal
public @interface CurrentUser {
}

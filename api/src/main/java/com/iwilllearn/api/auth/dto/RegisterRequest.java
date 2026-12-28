package com.iwilllearn.api.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Local (email + password) registration. {@code displayName} is optional;
 * when absent it is derived from the email local part.
 * Password max 72: BCrypt only uses the first 72 bytes, so longer
 * passwords would silently truncate — reject instead.
 */
public record RegisterRequest(
        @NotBlank @Email @Size(max = 320) String email,
        @NotBlank @Size(min = 12, max = 72) String password,
        @Size(max = 120) String displayName) {
}

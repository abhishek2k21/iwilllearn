package com.iwilllearn.api.auth.dto;

import com.iwilllearn.api.domain.Role;
import com.iwilllearn.api.domain.User;

import java.time.Instant;
import java.util.UUID;

/** Public view of a user. Never includes passwordHash. */
public record UserResponse(
        UUID id,
        String email,
        String displayName,
        String avatarUrl,
        Role role,
        Instant createdAt) {

    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                user.getAvatarUrl(),
                user.getRole(),
                user.getCreatedAt());
    }
}

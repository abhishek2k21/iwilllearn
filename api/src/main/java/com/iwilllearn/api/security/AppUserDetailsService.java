package com.iwilllearn.api.security;

import com.iwilllearn.api.repository.UserRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

/**
 * Loads users by email for Spring Security's own machinery. The API itself
 * authenticates with JWTs (JwtAuthenticationFilter) and AuthService checks
 * passwords directly for uniform error/timing behaviour; this bean exists
 * so Boot does not auto-create an in-memory user with a generated password,
 * and so any future form/basic/AuthenticationManager use hits the real DB.
 */
@Service
public class AppUserDetailsService implements UserDetailsService {

    /**
     * Stand-in hash for OAuth-only accounts (passwordHash null) so a
     * password check against them always fails instead of NPE-ing.
     */
    private static final String NO_PASSWORD_HASH =
            "$2b$12$ChxRB5SusA/Rv1KBDKn8ouOEQVHWSz9di9jAWnodp1WNDfxpueyMu";

    private final UserRepository userRepository;

    public AppUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        return userRepository.findByEmailIgnoreCase(username.trim().toLowerCase(Locale.ROOT))
                .map(user -> org.springframework.security.core.userdetails.User
                        .withUsername(user.getEmail())
                        .password(user.getPasswordHash() != null ? user.getPasswordHash() : NO_PASSWORD_HASH)
                        .authorities(List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())))
                        .disabled(!user.isEnabled())
                        .build())
                .orElseThrow(() -> new UsernameNotFoundException("No user with email " + username));
    }
}

package com.iwilllearn.api.web;

import com.iwilllearn.api.repository.UserRepository;
import com.iwilllearn.api.web.dto.AdminUserCountResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin stub showing method security. Needs @EnableMethodSecurity in the
 * security config and the JWT filter to map the user's role to a
 * {@code ROLE_ADMIN} authority. URL rules alone are not the only line of
 * defence - this annotation travels with the method.
 */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final UserRepository userRepository;

    public AdminController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/users/count")
    @PreAuthorize("hasRole('ADMIN')")
    public AdminUserCountResponse userCount() {
        return new AdminUserCountResponse(userRepository.count());
    }
}

package com.iwilllearn.api.auth;

import com.iwilllearn.api.auth.dto.AuthResponse;
import com.iwilllearn.api.auth.dto.LoginRequest;
import com.iwilllearn.api.auth.dto.RefreshRequest;
import com.iwilllearn.api.auth.dto.RegisterRequest;
import com.iwilllearn.api.auth.dto.UserResponse;
import com.iwilllearn.api.security.AuthPrincipal;
import com.iwilllearn.api.security.CurrentUser;
import com.iwilllearn.api.security.JwtService;
import com.iwilllearn.api.security.RefreshTokenCookies;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * /api/v1/auth/** — permitAll in SecurityConfig except GET /me.
 *
 * <p>Browser flow: register/login/OAuth set the HttpOnly refresh cookie and
 * return a 15-minute access JWT in JSON (keep it in memory, send as
 * {@code Authorization: Bearer ...}). On load or 401, POST /refresh with
 * no body (cookie rides along) to rotate and get a new access token.
 * Non-browser clients may instead pass {@code {"refreshToken": "..."}}
 * in the refresh/logout body.
 *
 * <p>TODO(rate-limit): register/login/refresh are the brute-force surface.
 * The Redis token-bucket RateLimitFilter already runs in the security
 * chain after JWT auth (per-IP for these anonymous endpoints); if abuse
 * shows up, add a stricter per-IP+email bucket for /login specifically.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;
    private final RefreshTokenCookies refreshTokenCookies;

    public AuthController(AuthService authService, JwtService jwtService,
                          RefreshTokenCookies refreshTokenCookies) {
        this.authService = authService;
        this.jwtService = jwtService;
        this.refreshTokenCookies = refreshTokenCookies;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return authResponse(authService.register(request), HttpStatus.CREATED);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return authResponse(authService.login(request), HttpStatus.OK);
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(
            @Valid @RequestBody(required = false) RefreshRequest request,
            HttpServletRequest httpRequest) {
        String rawToken = presentedRefreshToken(request, httpRequest);
        return authResponse(authService.refresh(rawToken), HttpStatus.OK);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @Valid @RequestBody(required = false) RefreshRequest request,
            HttpServletRequest httpRequest) {
        authService.logout(presentedRefreshToken(request, httpRequest));
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, refreshTokenCookies.clear().toString())
                .build();
    }

    @GetMapping("/me")
    public UserResponse me(@CurrentUser AuthPrincipal principal) {
        return UserResponse.from(authService.me(principal.userId()));
    }

    /** Body token wins when present (non-browser client); otherwise the cookie. */
    private String presentedRefreshToken(RefreshRequest request, HttpServletRequest httpRequest) {
        if (request != null && request.refreshToken() != null && !request.refreshToken().isBlank()) {
            return request.refreshToken();
        }
        return refreshTokenCookies.read(httpRequest).orElse(null);
    }

    private ResponseEntity<AuthResponse> authResponse(AuthService.AuthResult result, HttpStatus status) {
        return ResponseEntity.status(status)
                .header(HttpHeaders.SET_COOKIE,
                        refreshTokenCookies.create(result.refreshToken().rawToken()).toString())
                .body(AuthResponse.bearer(
                        result.accessToken(),
                        jwtService.accessTokenTtl().toSeconds(),
                        UserResponse.from(result.user())));
    }
}

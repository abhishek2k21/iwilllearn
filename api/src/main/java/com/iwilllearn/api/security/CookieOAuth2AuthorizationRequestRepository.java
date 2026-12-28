package com.iwilllearn.api.security;

import com.iwilllearn.api.config.AppProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ResponseCookie;
import org.springframework.security.oauth2.client.web.AuthorizationRequestRepository;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.ObjectInputStream;
import java.io.ObjectOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;
import java.util.Optional;

/**
 * Stores the in-flight OAuth2 authorization request (state + PKCE verifier)
 * in a short-lived HttpOnly cookie instead of the HTTP session, so the API
 * can stay truly stateless ({@code SessionCreationPolicy.STATELESS}) during
 * the GitHub/Google redirect dance.
 *
 * <p>Cookie value = {@code base64url(serializedRequest) + "." + hmac}.
 * The HMAC (keyed with the JWT secret, via JwtService) is verified in
 * constant time BEFORE deserialization, so attacker-supplied bytes are
 * never fed to Java deserialization. Lifetime 5 minutes, path {@code /}
 * (the callback is /login/oauth2/code/*), SameSite=Lax so the cookie
 * survives the provider's top-level redirect back.
 */
@Component
public class CookieOAuth2AuthorizationRequestRepository
        implements AuthorizationRequestRepository<OAuth2AuthorizationRequest> {

    static final String COOKIE_NAME = "oauth2_auth_request";
    private static final Duration COOKIE_TTL = Duration.ofMinutes(5);

    private final JwtService jwtService;
    private final AppProperties appProperties;

    public CookieOAuth2AuthorizationRequestRepository(JwtService jwtService,
                                                      AppProperties appProperties) {
        this.jwtService = jwtService;
        this.appProperties = appProperties;
    }

    @Override
    public OAuth2AuthorizationRequest loadAuthorizationRequest(HttpServletRequest request) {
        return readCookie(request).map(this::deserializeVerified).orElse(null);
    }

    @Override
    public void saveAuthorizationRequest(OAuth2AuthorizationRequest authorizationRequest,
                                         HttpServletRequest request, HttpServletResponse response) {
        if (authorizationRequest == null) {
            removeAuthorizationRequest(request, response);
            return;
        }
        byte[] serialized = serialize(authorizationRequest);
        String payload = Base64.getUrlEncoder().withoutPadding().encodeToString(serialized);
        String value = payload + "." + jwtService.hmacSha256Base64Url(serialized);
        response.addHeader("Set-Cookie", cookie(value).maxAge(COOKIE_TTL).build().toString());
    }

    @Override
    public OAuth2AuthorizationRequest removeAuthorizationRequest(HttpServletRequest request,
                                                                 HttpServletResponse response) {
        OAuth2AuthorizationRequest existing = loadAuthorizationRequest(request);
        response.addHeader("Set-Cookie", cookie("").maxAge(0).build().toString());
        return existing;
    }

    private ResponseCookie.ResponseCookieBuilder cookie(String value) {
        return ResponseCookie.from(COOKIE_NAME, value)
                .httpOnly(true)
                .secure(appProperties.auth().cookieSecure())
                .sameSite("Lax")
                .path("/");
    }

    private Optional<String> readCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        return Arrays.stream(cookies)
                .filter(cookie -> COOKIE_NAME.equals(cookie.getName()))
                .map(Cookie::getValue)
                .filter(value -> value != null && !value.isBlank())
                .findFirst();
    }

    private OAuth2AuthorizationRequest deserializeVerified(String cookieValue) {
        int separator = cookieValue.lastIndexOf('.');
        if (separator <= 0) {
            return null;
        }
        byte[] serialized;
        try {
            serialized = Base64.getUrlDecoder().decode(cookieValue.substring(0, separator));
        } catch (IllegalArgumentException ex) {
            return null;
        }
        String presentedMac = cookieValue.substring(separator + 1);
        String expectedMac = jwtService.hmacSha256Base64Url(serialized);
        boolean authentic = MessageDigest.isEqual(
                presentedMac.getBytes(StandardCharsets.UTF_8),
                expectedMac.getBytes(StandardCharsets.UTF_8));
        if (!authentic) {
            return null;
        }
        try (ObjectInputStream in = new ObjectInputStream(new ByteArrayInputStream(serialized))) {
            Object value = in.readObject();
            return value instanceof OAuth2AuthorizationRequest request ? request : null;
        } catch (IOException | ClassNotFoundException ex) {
            return null;
        }
    }

    private byte[] serialize(OAuth2AuthorizationRequest authorizationRequest) {
        try {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (ObjectOutputStream out = new ObjectOutputStream(bytes)) {
                out.writeObject(authorizationRequest);
            }
            return bytes.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Could not serialize OAuth2 authorization request", ex);
        }
    }
}

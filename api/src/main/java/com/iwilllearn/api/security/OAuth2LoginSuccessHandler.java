package com.iwilllearn.api.security;

import com.iwilllearn.api.auth.OAuthUserService;
import com.iwilllearn.api.config.AppProperties;
import com.iwilllearn.api.domain.User;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * After GitHub/Google sign-in: upsert the local user, start a refresh-token
 * family, and hand the session to the frontend.
 *
 * <p>Token delivery choice (deliberate):
 * <ul>
 *   <li>Refresh token → HttpOnly + Secure + SameSite=Lax cookie scoped to
 *       /api/v1/auth. Page JS can never read it.</li>
 *   <li>Access token (15 min) → URL <i>fragment</i> of the redirect to
 *       {@code {app.frontend-url}/auth/callback#access_token=...}.
 *       Fragments are never sent to servers, so the token stays out of
 *       access logs and Referer headers. The frontend must read it, keep
 *       it in memory only (not localStorage), and immediately scrub the
 *       fragment with {@code history.replaceState}.</li>
 * </ul>
 * Putting the refresh token in the fragment too was rejected: anything in
 * the URL is readable by page JS and browser history, which defeats the
 * HttpOnly cookie. A stricter alternative (one-time code exchanged via
 * POST) is possible later if the fragment handoff ever feels too exposed.
 */
@Component
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {

    private static final Logger log = LoggerFactory.getLogger(OAuth2LoginSuccessHandler.class);

    private final OAuthUserService oauthUserService;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;
    private final RefreshTokenCookies refreshTokenCookies;
    private final AppProperties appProperties;
    private final ProblemDetailWriter problemDetailWriter;

    public OAuth2LoginSuccessHandler(OAuthUserService oauthUserService, JwtService jwtService,
                                     RefreshTokenService refreshTokenService,
                                     RefreshTokenCookies refreshTokenCookies,
                                     AppProperties appProperties,
                                     ProblemDetailWriter problemDetailWriter) {
        this.oauthUserService = oauthUserService;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
        this.refreshTokenCookies = refreshTokenCookies;
        this.appProperties = appProperties;
        this.problemDetailWriter = problemDetailWriter;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
                                        Authentication authentication)
            throws IOException, ServletException {
        if (!(authentication instanceof OAuth2AuthenticationToken oauthToken)
                || !(authentication.getPrincipal() instanceof OAuth2User oauth2User)) {
            problemDetailWriter.write(request, response, HttpStatus.UNAUTHORIZED, "Unauthorized",
                    "OAuth2 sign-in failed. Please try again.");
            return;
        }

        User user;
        try {
            user = oauthUserService.upsert(oauthToken.getAuthorizedClientRegistrationId(), oauth2User);
        } catch (OAuth2AuthenticationException ex) {
            // e.g. provider shared no email, unverified-email link refused,
            // account disabled. Generic detail; specifics stay in the log.
            log.warn("OAuth2 user upsert failed for {}: {}",
                    oauthToken.getAuthorizedClientRegistrationId(), ex.getMessage());
            problemDetailWriter.write(request, response, HttpStatus.UNAUTHORIZED, "Unauthorized",
                    "OAuth2 sign-in failed. Please try again.");
            return;
        }

        RefreshTokenService.IssuedRefreshToken refreshToken = refreshTokenService.issue(user);
        String accessToken = jwtService.issueAccessToken(user);

        response.addHeader(HttpHeaders.SET_COOKIE,
                refreshTokenCookies.create(refreshToken.rawToken()).toString());
        String redirectUrl = appProperties.frontendUrl() + "/auth/callback"
                + "#access_token=" + URLEncoder.encode(accessToken, StandardCharsets.UTF_8)
                + "&token_type=Bearer"
                + "&expires_in=" + jwtService.accessTokenTtl().toSeconds();
        response.sendRedirect(redirectUrl);
    }
}

package com.iwilllearn.api.security;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * OAuth2 login failure (user denied consent, bad code, provider error):
 * 401 ProblemDetail JSON, same shape as every other API error. The detail
 * stays generic — provider error descriptions are logged, not echoed.
 *
 * <p>Note: this is a browser redirect flow, so a JSON body is what the
 * user lands on. If that UX grates, redirect to
 * {@code {frontend-url}/auth/callback#error=oauth_failed} instead; the
 * success handler already redirects there with the access token.
 */
@Component
public class OAuth2LoginFailureHandler implements AuthenticationFailureHandler {

    private static final Logger log = LoggerFactory.getLogger(OAuth2LoginFailureHandler.class);

    private final ProblemDetailWriter problemDetailWriter;

    public OAuth2LoginFailureHandler(ProblemDetailWriter problemDetailWriter) {
        this.problemDetailWriter = problemDetailWriter;
    }

    @Override
    public void onAuthenticationFailure(HttpServletRequest request, HttpServletResponse response,
                                        AuthenticationException exception)
            throws IOException, ServletException {
        log.warn("OAuth2 login failed: {}", exception.getMessage());
        problemDetailWriter.write(request, response, HttpStatus.UNAUTHORIZED, "Unauthorized",
                "OAuth2 sign-in failed. Please try again.");
    }
}

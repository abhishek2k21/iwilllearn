package com.iwilllearn.api.security;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * 401 for unauthenticated requests to protected endpoints, as ProblemDetail
 * JSON (same shape as every other API error) instead of Spring's default
 * empty body / login redirect. This is a bearer-token API: there is no
 * login page to redirect to.
 */
@Component
public class ProblemDetailAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final ProblemDetailWriter problemDetailWriter;

    public ProblemDetailAuthenticationEntryPoint(ProblemDetailWriter problemDetailWriter) {
        this.problemDetailWriter = problemDetailWriter;
    }

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException authException) throws IOException, ServletException {
        response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
        String detail = authException instanceof InvalidJwtException
                ? "Invalid or expired access token"
                : "Authentication is required to access this resource";
        problemDetailWriter.write(request, response, HttpStatus.UNAUTHORIZED, "Unauthorized", detail);
    }
}

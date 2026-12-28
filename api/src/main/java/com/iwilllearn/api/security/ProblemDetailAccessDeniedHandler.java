package com.iwilllearn.api.security;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * 403 for authenticated-but-not-allowed requests (e.g. a USER hitting
 * /actuator/**), as ProblemDetail JSON matching the 401 shape.
 * Method-security (@PreAuthorize) denials happen inside DispatcherServlet
 * and are rendered by GlobalExceptionHandler with the same shape.
 */
@Component
public class ProblemDetailAccessDeniedHandler implements AccessDeniedHandler {

    private final ProblemDetailWriter problemDetailWriter;

    public ProblemDetailAccessDeniedHandler(ProblemDetailWriter problemDetailWriter) {
        this.problemDetailWriter = problemDetailWriter;
    }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response,
                       AccessDeniedException accessDeniedException) throws IOException, ServletException {
        problemDetailWriter.write(request, response, HttpStatus.FORBIDDEN, "Forbidden",
                "You do not have permission to perform this action");
    }
}

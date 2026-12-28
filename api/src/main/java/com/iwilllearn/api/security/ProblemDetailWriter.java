package com.iwilllearn.api.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Writes RFC 9457 {@code application/problem+json} from the security filter
 * chain, where the {@code @RestControllerAdvice} (GlobalExceptionHandler)
 * cannot run. Shape matches GlobalExceptionHandler's ProblemDetail output:
 * type / title / status / detail / instance, plus a {@code timestamp}
 * extension member — so clients parse 401/403 the same way as 400/404/409.
 *
 * <p>A plain map is serialized instead of a ProblemDetail instance because
 * ProblemDetail's flat JSON form depends on a Jackson mixin that MVC
 * registers; the raw ObjectMapper in a filter is not guaranteed to have it.
 */
@Component
public class ProblemDetailWriter {

    private final ObjectMapper objectMapper;
    private final Clock clock;

    public ProblemDetailWriter(ObjectMapper objectMapper, Clock clock) {
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    public void write(HttpServletRequest request, HttpServletResponse response,
                      HttpStatus status, String title, String detail) throws IOException {
        Map<String, Object> problem = new LinkedHashMap<>();
        problem.put("type", "about:blank");
        problem.put("title", title);
        problem.put("status", status.value());
        problem.put("detail", detail);
        problem.put("instance", request.getRequestURI());
        problem.put("timestamp", Instant.now(clock).toString());

        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), problem);
    }
}

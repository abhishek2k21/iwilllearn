package com.iwilllearn.api.web;

import com.iwilllearn.api.ratelimit.RateLimitDecision;
import com.iwilllearn.api.ratelimit.RateLimiterService;
import com.iwilllearn.api.runner.JavaSandboxRunner;
import com.iwilllearn.api.runner.RunnerProperties;
import com.iwilllearn.api.web.dto.CodeRunRequest;
import com.iwilllearn.api.web.dto.CodeRunResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;

@RestController
@RequestMapping("/api/v1/run")
public class CodeRunnerController {

    private final JavaSandboxRunner sandboxRunner;
    private final RateLimiterService rateLimiter;
    private final RunnerProperties runnerProperties;

    public CodeRunnerController(JavaSandboxRunner sandboxRunner,
                                RateLimiterService rateLimiter,
                                RunnerProperties runnerProperties) {
        this.sandboxRunner = sandboxRunner;
        this.rateLimiter = rateLimiter;
        this.runnerProperties = runnerProperties;
    }

    @PostMapping
    public ResponseEntity<?> run(@Valid @RequestBody CodeRunRequest body,
                                 HttpServletRequest request) {
        long rpm = runnerProperties.requestsPerMinute();
        RateLimitDecision decision = rateLimiter.tryAcquire(
                "run:ip:" + request.getRemoteAddr(),
                rpm,
                rpm / 60.0);
        if (!decision.allowed()) {
            long retryAfter = Math.max(1, decision.retryAfterSeconds());
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Code runner rate limit exceeded. Retry after " + retryAfter + " seconds.");
            problem.setTitle("Too many requests");
            problem.setInstance(URI.create(request.getRequestURI()));
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfter))
                    .body(problem);
        }

        CodeRunResponse result = sandboxRunner.run(body.code(), body.stdin());
        return ResponseEntity.ok(result);
    }
}

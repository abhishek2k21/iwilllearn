package com.iwilllearn.api.web;

import com.iwilllearn.api.security.AuthPrincipal;
import com.iwilllearn.api.service.QuizService;
import com.iwilllearn.api.web.dto.PageResponse;
import com.iwilllearn.api.web.dto.QuizAttemptRequest;
import com.iwilllearn.api.web.dto.QuizAttemptResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;

@RestController
@RequestMapping("/api/v1/quiz-attempts")
public class QuizController {

    private final QuizService quizService;

    public QuizController(QuizService quizService) {
        this.quizService = quizService;
    }

    @PostMapping
    public ResponseEntity<QuizAttemptResponse> submit(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody QuizAttemptRequest request) {
        QuizAttemptResponse created = quizService.submit(principal.userId(), request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    /** GET /api/v1/quiz-attempts?course=java-core&page=0&size=20 (newest first). */
    @GetMapping
    public PageResponse<QuizAttemptResponse> list(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestParam(name = "course", required = false) String course,
            @PageableDefault(size = 20) Pageable pageable) {
        return quizService.list(principal.userId(), course, pageable);
    }
}

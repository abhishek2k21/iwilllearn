package com.iwilllearn.api.web;

import com.iwilllearn.api.security.AuthPrincipal;
import com.iwilllearn.api.service.ProgressService;
import com.iwilllearn.api.web.dto.PageResponse;
import com.iwilllearn.api.web.dto.ProgressResponse;
import com.iwilllearn.api.web.dto.ProgressUpsertRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Chapter progress for the authenticated user. Ownership always comes from
 * the JWT principal - there is no userId parameter to tamper with.
 */
@RestController
@RequestMapping("/api/v1/progress")
public class ProgressController {

    private final ProgressService progressService;

    public ProgressController(ProgressService progressService) {
        this.progressService = progressService;
    }

    /** GET /api/v1/progress?course=java-core&page=0&size=20 (course optional). */
    @GetMapping
    public PageResponse<ProgressResponse> list(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestParam(name = "course", required = false) String course,
            @PageableDefault(size = 20) Pageable pageable) {
        return progressService.list(principal.userId(), course, pageable);
    }

    /** PUT /api/v1/progress - create or update one chapter's status (idempotent upsert). */
    @PutMapping
    public ResponseEntity<ProgressResponse> upsert(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody ProgressUpsertRequest request) {
        return ResponseEntity.ok(progressService.upsert(principal.userId(), request));
    }
}

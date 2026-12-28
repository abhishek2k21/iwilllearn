package com.iwilllearn.api.web;

import com.iwilllearn.api.security.AuthPrincipal;
import com.iwilllearn.api.service.CramService;
import com.iwilllearn.api.web.dto.CramPlanResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Generates a personalized ~30-minute interview cram plan from the
 * authenticated user's quiz mistakes and stale/incomplete chapters.
 */
@RestController
@RequestMapping("/api/v1/cram")
public class CramController {

    private final CramService cramService;

    public CramController(CramService cramService) {
        this.cramService = cramService;
    }

    @GetMapping
    public CramPlanResponse getCramPlan(@AuthenticationPrincipal AuthPrincipal principal) {
        return cramService.generatePlan(principal.userId());
    }
}

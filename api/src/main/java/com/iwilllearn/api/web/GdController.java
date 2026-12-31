package com.iwilllearn.api.web;

import com.iwilllearn.api.security.AuthPrincipal;
import com.iwilllearn.api.service.GdService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/gd")
public class GdController {

    private final GdService gdService;

    public GdController(GdService gdService) {
        this.gdService = gdService;
    }

    @PostMapping("/start")
    public GdService.StartResponse start(
            @AuthenticationPrincipal AuthPrincipal principal,
            HttpServletRequest httpRequest,
            @RequestBody(required = false) GdService.StartRequest request) {
        UUID userId = principal != null ? principal.userId() : null;
        return gdService.start(userId, clientIp(httpRequest), request);
    }

    @PostMapping("/reply")
    public GdService.ReplyResponse reply(@RequestBody GdService.ReplyRequest request) {
        return gdService.reply(request);
    }

    @PostMapping("/finish")
    public GdService.FeedbackReport finish(@RequestBody GdService.FinishRequest request) {
        return gdService.finish(request);
    }

    @GetMapping("/history")
    public List<GdService.HistoryItem> history(
            @AuthenticationPrincipal AuthPrincipal principal,
            HttpServletRequest httpRequest) {
        UUID userId = principal != null ? principal.userId() : null;
        return gdService.history(userId, clientIp(httpRequest));
    }

    private static String clientIp(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }
}

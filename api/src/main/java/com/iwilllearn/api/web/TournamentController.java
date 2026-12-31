package com.iwilllearn.api.web;

import com.iwilllearn.api.security.AuthPrincipal;
import com.iwilllearn.api.service.TournamentService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tournament")
public class TournamentController {

    private final TournamentService tournamentService;

    public TournamentController(TournamentService tournamentService) {
        this.tournamentService = tournamentService;
    }

    @PostMapping("/start")
    public TournamentService.StartResponse start(
            @RequestBody(required = false) Map<String, String> body,
            @RequestParam(value = "difficulty", required = false) String difficulty) {
        String level = difficulty != null ? difficulty : (body != null ? body.get("difficulty") : "MEDIUM");
        return tournamentService.startMatch(level);
    }

    @PostMapping("/finish")
    public TournamentService.FinishResponse finish(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody TournamentService.FinishRequest request) {
        UUID userId = principal != null ? principal.userId() : null;
        return tournamentService.finishMatch(userId, request);
    }

    @GetMapping("/leaderboard")
    public TournamentService.LeaderboardResponse leaderboard(
            @AuthenticationPrincipal AuthPrincipal principal) {
        UUID userId = principal != null ? principal.userId() : null;
        return tournamentService.leaderboard(userId);
    }
}

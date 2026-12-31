package com.iwilllearn.api.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.iwilllearn.api.domain.TournamentMatch;
import com.iwilllearn.api.repository.TournamentMatchRepository;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

/**
 * 1-to-1 Tournament engine: serves 10 questions without answers on /start,
 * scores user submissions server-side against a difficulty-calibrated bot on
 * /finish, and persists match results for leaderboards.
 */
@Service
public class TournamentService {

    public record BankQuestion(
            String id,
            String topic,
            String difficulty,
            String chapterLink,
            String chapterTitle,
            String questionHi,
            String questionEn,
            List<String> optionsHi,
            List<String> optionsEn,
            int correctIndex,
            String whyHi,
            String whyEn
    ) {
    }

    public record PublicQuestion(
            String id,
            String topic,
            String difficulty,
            String questionHi,
            String questionEn,
            List<String> optionsHi,
            List<String> optionsEn,
            String chapterLink
    ) {
    }

    public record StartResponse(
            UUID matchId,
            String botLevel,
            String botName,
            int totalQuestions,
            List<PublicQuestion> questions
    ) {
    }

    public record SubmittedAnswer(String questionId, Integer selectedIndex, Integer timeMs) {
    }

    public record FinishRequest(String botLevel, List<SubmittedAnswer> answers) {
    }

    public record QuestionReview(
            String questionId,
            int selectedIndex,
            int correctIndex,
            boolean correct,
            String chapterLink,
            String whyHi,
            String whyEn
    ) {
    }

    public record FinishResponse(
            UUID matchId,
            String botLevel,
            String botName,
            int userScore,
            int botScore,
            int totalQuestions,
            int userTimeMs,
            int botTimeMs,
            String result,
            List<QuestionReview> review
    ) {
    }

    public record LeaderboardEntry(
            String botLevel,
            String botName,
            int userScore,
            int botScore,
            int totalQuestions,
            int userTimeMs,
            String result,
            String createdAt
    ) {
    }

    public record LeaderboardResponse(List<LeaderboardEntry> entries, int bestScore, int totalMatches) {
    }

    private final TournamentMatchRepository matchRepository;
    private final List<BankQuestion> questionBank;
    private final Map<String, BankQuestion> byId;

    public TournamentService(TournamentMatchRepository matchRepository, ObjectMapper objectMapper) {
        this.matchRepository = matchRepository;
        this.questionBank = loadBank(objectMapper);
        this.byId = this.questionBank.stream()
                .collect(Collectors.toMap(BankQuestion::id, q -> q, (a, b) -> a));
    }

    public StartResponse startMatch(String rawLevel) {
        String level = normalizeLevel(rawLevel);
        List<BankQuestion> pool = questionBank.stream()
                .filter(q -> q.difficulty().equalsIgnoreCase(level))
                .collect(Collectors.toCollection(ArrayList::new));
        if (pool.size() < 10) {
            pool = new ArrayList<>(questionBank);
        }
        Collections.shuffle(pool);
        List<PublicQuestion> picked = pool.stream()
                .limit(10)
                .map(q -> new PublicQuestion(
                        q.id(), q.topic(), q.difficulty(),
                        q.questionHi(), q.questionEn(),
                        q.optionsHi(), q.optionsEn(), q.chapterLink()))
                .toList();
        return new StartResponse(UUID.randomUUID(), level, botNameFor(level), picked.size(), picked);
    }

    @Transactional
    public FinishResponse finishMatch(UUID userId, FinishRequest request) {
        String level = normalizeLevel(request != null ? request.botLevel() : "MEDIUM");
        List<SubmittedAnswer> answers = request != null && request.answers() != null
                ? request.answers()
                : List.of();

        int userScore = 0;
        int userTimeMs = 0;
        List<QuestionReview> review = new ArrayList<>();

        for (SubmittedAnswer ans : answers) {
            if (ans == null || ans.questionId() == null) {
                continue;
            }
            BankQuestion q = byId.get(ans.questionId());
            if (q == null) {
                continue;
            }
            int sel = ans.selectedIndex() != null ? ans.selectedIndex() : -1;
            boolean ok = sel == q.correctIndex();
            if (ok) {
                userScore++;
            }
            int t = ans.timeMs() != null ? Math.max(0, Math.min(ans.timeMs(), 30_000)) : 5_000;
            userTimeMs += t;
            review.add(new QuestionReview(
                    q.id(), sel, q.correctIndex(), ok, q.chapterLink(), q.whyHi(), q.whyEn()));
        }

        int total = Math.max(review.size(), 1);
        double botAccuracy = switch (level) {
            case "EASY" -> 0.55;
            case "HARD" -> 0.85;
            default -> 0.72;
        };
        int botAvgMs = switch (level) {
            case "EASY" -> 7_500;
            case "HARD" -> 3_800;
            default -> 5_200;
        };

        int botScore = 0;
        int botTimeMs = 0;
        ThreadLocalRandom rng = ThreadLocalRandom.current();
        for (int i = 0; i < total; i++) {
            if (rng.nextDouble() < botAccuracy) {
                botScore++;
            }
            botTimeMs += Math.max(1_500, botAvgMs + rng.nextInt(-1_200, 1_400));
        }

        String result;
        if (userScore > botScore || (userScore == botScore && userTimeMs < botTimeMs)) {
            result = "WIN";
        } else if (userScore < botScore || (userScore == botScore && userTimeMs > botTimeMs)) {
            result = "LOSS";
        } else {
            result = "DRAW";
        }

        String botName = botNameFor(level);
        TournamentMatch saved = matchRepository.save(new TournamentMatch(
                userId, level, botName, userScore, botScore, total, userTimeMs, botTimeMs, result));

        return new FinishResponse(
                saved.getId(), level, botName, userScore, botScore, total,
                userTimeMs, botTimeMs, result, review);
    }

    @Transactional(readOnly = true)
    public LeaderboardResponse leaderboard(UUID userId) {
        List<LeaderboardEntry> entries = matchRepository.findTopLeaderboard(PageRequest.of(0, 15))
                .stream()
                .map(m -> new LeaderboardEntry(
                        m.getBotLevel(), m.getBotName(), m.getUserScore(), m.getBotScore(),
                        m.getTotalQuestions(), m.getUserTimeMs(), m.getResult(),
                        m.getCreatedAt() != null ? m.getCreatedAt().toString() : ""))
                .toList();
        int best = 0;
        int totalMatches = entries.size();
        if (userId != null) {
            List<TournamentMatch> mine = matchRepository.findByUserIdOrderByCreatedAtDesc(
                    userId, PageRequest.of(0, 50));
            best = mine.stream().mapToInt(TournamentMatch::getUserScore).max().orElse(0);
            totalMatches = mine.size();
        } else if (!entries.isEmpty()) {
            best = entries.getFirst().userScore();
        }
        return new LeaderboardResponse(entries, best, totalMatches);
    }

    static String normalizeLevel(String raw) {
        if (raw == null) {
            return "MEDIUM";
        }
        return switch (raw.trim().toUpperCase(Locale.ROOT)) {
            case "EASY", "HARD" -> raw.trim().toUpperCase(Locale.ROOT);
            default -> "MEDIUM";
        };
    }

    static String botNameFor(String level) {
        return switch (level) {
            case "EASY" -> "ByteBot · Rookie";
            case "HARD" -> "ByteBot · Principal";
            default -> "ByteBot · SDE-1";
        };
    }

    private static List<BankQuestion> loadBank(ObjectMapper objectMapper) {
        try {
            ClassPathResource res = new ClassPathResource("tournament-bank.json");
            if (res.exists()) {
                try (InputStream in = res.getInputStream()) {
                    List<BankQuestion> loaded = objectMapper.readValue(
                            in, new TypeReference<List<BankQuestion>>() {});
                    if (loaded != null && !loaded.isEmpty()) {
                        return List.copyOf(loaded);
                    }
                }
            }
        } catch (Exception ignored) {
            // Fall back to built-in seed questions below.
        }
        return List.of(
                new BankQuestion("q-1", "JAVA", "EASY", "course/java-core/operators/", "Operators",
                        "System.out.println(10 / 4); kya print karega?",
                        "What does System.out.println(10 / 4); print?",
                        List.of("2.5", "2", "3"), List.of("2.5", "2", "3"), 1,
                        "Dono int hain, decimal kat jata hai.", "Both operands are int, so decimal is truncated."),
                new BankQuestion("q-2", "DSA", "MEDIUM", "course/dsa/binary-search/", "Binary Search",
                        "Sorted array of 1024 elements par Binary Search ko max kitne steps lagenge?",
                        "What is the maximum steps Binary Search takes on 1024 sorted elements?",
                        List.of("10", "11", "512"), List.of("10", "11", "512"), 1,
                        "log2(1024) + 1 = 11 worst-case comparisons.", "log2(1024) + 1 = 11 worst-case comparisons."),
                new BankQuestion("q-3", "SQL", "MEDIUM", "course/sql/joins/", "Joins",
                        "LEFT JOIN me right table match na ho toh right columns kya dikhte hain?",
                        "In a LEFT JOIN, what appear in unmatched right-table columns?",
                        List.of("0", "NULL", "Row drop hoti hai"), List.of("0", "NULL", "Row is dropped"), 1,
                        "LEFT JOIN left row rakhta hai aur missing right columns NULL bhar deta hai.",
                        "LEFT JOIN keeps the left row and fills unmatched right columns with NULL.")
        );
    }
}

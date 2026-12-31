package com.iwilllearn.api.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.iwilllearn.api.domain.GdSession;
import com.iwilllearn.api.repository.GdSessionRepository;
import com.iwilllearn.api.web.ConflictException;
import com.iwilllearn.api.web.NotFoundException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * AI Group Discussion (GD) coach: runs multi-persona structured discussions
 * (Moderator, Supporter, Challenger) with a 1-session/day free rate limit
 * and produces concrete English + clarity + point-strength feedback.
 */
@Service
public class GdService {

    public record GdTurn(String speaker, String role, String text, String timestamp) {
    }

    public record StartRequest(String topicSlug, String topicTitle, Integer durationMinutes) {
    }

    public record StartResponse(
            UUID sessionId,
            String topicSlug,
            String topicTitle,
            int durationMinutes,
            List<GdTurn> turns
    ) {
    }

    public record ReplyRequest(UUID sessionId, String message) {
    }

    public record ReplyResponse(UUID sessionId, List<GdTurn> newTurns) {
    }

    public record FinishRequest(UUID sessionId) {
    }

    public record FeedbackReport(
            UUID sessionId,
            String topicTitle,
            int pointsScore,
            int clarityScore,
            int englishScore,
            int overallScore,
            List<String> corrections,
            String nextTimeSay,
            String modelAnswer
    ) {
    }

    public record HistoryItem(
            UUID sessionId,
            String topicSlug,
            String topicTitle,
            int overallScore,
            String status,
            String createdAt
    ) {
    }

    private final GdSessionRepository sessionRepository;
    private final ObjectMapper objectMapper;

    public GdService(GdSessionRepository sessionRepository, ObjectMapper objectMapper) {
        this.sessionRepository = sessionRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public StartResponse start(UUID userId, String clientIp, StartRequest request) {
        String clientKey = userId != null ? "user:" + userId : "ip:" + (clientIp != null ? clientIp : "anon");
        Instant startOfDay = LocalDate.now(ZoneOffset.UTC).atStartOfDay().toInstant(ZoneOffset.UTC);
        long todayCount = sessionRepository.countByClientKeyAndCreatedAtAfter(clientKey, startOfDay);
        if (todayCount >= 1) {
            throw new ConflictException("Daily limit reached: 1 free AI Group Discussion per day. Come back tomorrow!");
        }

        String slug = request != null && request.topicSlug() != null && !request.topicSlug().isBlank()
                ? request.topicSlug().trim()
                : "wfh-vs-wfo";
        String title = request != null && request.topicTitle() != null && !request.topicTitle().isBlank()
                ? request.topicTitle().trim()
                : "Work from Home vs Work from Office for software engineers";
        int duration = request != null && Integer.valueOf(10).equals(request.durationMinutes()) ? 10 : 5;

        List<GdTurn> initial = List.of(
                new GdTurn("Rohan", "Moderator",
                        "Welcome everyone! Today's topic is: \"" + title + "\". Keep your points clear and back them with one real example. Who wants to open?",
                        Instant.now().toString()),
                new GdTurn("Aarav", "Supporter",
                        "I would like to start by supporting the core shift here—when teams focus on measurable outcomes and clear communication, both productivity and quality improve.",
                        Instant.now().toString())
        );

        GdSession session = sessionRepository.save(new GdSession(
                userId, clientKey, slug, title, duration, writeJson(initial)));
        return new StartResponse(session.getId(), slug, title, duration, initial);
    }

    @Transactional
    public ReplyResponse reply(ReplyRequest request) {
        if (request == null || request.sessionId() == null || request.message() == null || request.message().isBlank()) {
            throw new IllegalArgumentException("sessionId and non-empty message are required");
        }
        GdSession session = sessionRepository.findById(request.sessionId())
                .orElseThrow(() -> new NotFoundException("GD session not found"));
        if (!"ACTIVE".equals(session.getStatus())) {
            throw new ConflictException("This GD session is already finished");
        }

        String userMsg = request.message().trim();
        List<GdTurn> transcript = readTranscript(session.getTranscript());
        transcript.add(new GdTurn("You", "Candidate", userMsg, Instant.now().toString()));

        int userTurns = (int) transcript.stream().filter(t -> "Candidate".equals(t.role())).count();
        List<GdTurn> aiReplies = buildPersonaReplies(session.getTopicTitle(), userMsg, userTurns);
        transcript.addAll(aiReplies);

        session.setTranscript(writeJson(transcript));
        sessionRepository.save(session);
        return new ReplyResponse(session.getId(), aiReplies);
    }

    @Transactional
    public FeedbackReport finish(FinishRequest request) {
        if (request == null || request.sessionId() == null) {
            throw new IllegalArgumentException("sessionId is required");
        }
        GdSession session = sessionRepository.findById(request.sessionId())
                .orElseThrow(() -> new NotFoundException("GD session not found"));

        List<GdTurn> transcript = readTranscript(session.getTranscript());
        FeedbackReport report = evaluate(session.getId(), session.getTopicTitle(), transcript);

        session.setStatus("FINISHED");
        session.setFinishedAt(Instant.now());
        session.setScoreJson(writeJson(report));
        sessionRepository.save(session);
        return report;
    }

    @Transactional(readOnly = true)
    public List<HistoryItem> history(UUID userId, String clientIp) {
        List<GdSession> sessions = userId != null
                ? sessionRepository.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 20))
                : sessionRepository.findByClientKeyOrderByCreatedAtDesc(
                        "ip:" + (clientIp != null ? clientIp : "anon"), PageRequest.of(0, 20));
        return sessions.stream().map(s -> {
            int overall = 0;
            if (s.getScoreJson() != null) {
                try {
                    FeedbackReport r = objectMapper.readValue(s.getScoreJson(), FeedbackReport.class);
                    overall = r.overallScore();
                } catch (Exception ignored) {
                    overall = 0;
                }
            }
            return new HistoryItem(
                    s.getId(), s.getTopicSlug(), s.getTopicTitle(), overall, s.getStatus(),
                    s.getCreatedAt() != null ? s.getCreatedAt().toString() : "");
        }).toList();
    }

    public static FeedbackReport evaluate(UUID sessionId, String topicTitle, List<GdTurn> transcript) {
        List<String> userTexts = transcript.stream()
                .filter(t -> "Candidate".equals(t.role()))
                .map(GdTurn::text)
                .toList();
        String joined = String.join(" ", userTexts).trim();
        int wordCount = joined.isEmpty() ? 0 : joined.split("\\s+").length;
        int turns = userTexts.size();

        boolean hasExample = Pattern.compile("\\b(for example|for instance|like|in my|at work|such as|because)\\b", Pattern.CASE_INSENSITIVE)
                .matcher(joined).find();
        boolean hasStructure = Pattern.compile("\\b(firstly|secondly|however|moreover|in conclusion|on the other hand|agree|point)\\b", Pattern.CASE_INSENSITIVE)
                .matcher(joined).find();

        int pointsScore = Math.min(10, Math.max(2, turns * 2 + (hasExample ? 2 : 0) + (wordCount >= 45 ? 2 : 0)));
        int clarityScore = Math.min(10, Math.max(3, (hasStructure ? 4 : 2) + (turns >= 2 ? 3 : 1) + (wordCount >= 30 ? 3 : 1)));

        List<String> corrections = new ArrayList<>();
        String low = joined.toLowerCase(Locale.ROOT);
        if (low.contains("myself ")) {
            corrections.add("Avoid \"myself <Name>\" — say \"I am <Name>\" or \"My name is <Name>\".");
        }
        if (low.contains("revert back")) {
            corrections.add("Use \"reply\" or \"respond\" instead of \"revert back\" (\"revert\" already means return).");
        }
        if (low.contains("do one thing")) {
            corrections.add("Replace \"do one thing\" with \"let us try this approach\" or \"one option is...\".");
        }
        if (low.contains("i am having")) {
            corrections.add("Prefer \"I have\" instead of \"I am having\" for permanent facts or points.");
        }
        if (low.contains("only") && low.matches(".*\\b(today|here|now|me) only\\b.*")) {
            corrections.add("Watch trailing \"... only\" for emphasis; stress the verb or use \"specifically\" instead.");
        }
        if (wordCount < 25) {
            corrections.add("Aim for 2–3 complete sentences per turn (35+ words) with one concrete example.");
        }
        if (!hasExample) {
            corrections.add("Add a concrete example (\"For example, in a backend team...\") to make your point memorable.");
        }
        if (corrections.isEmpty()) {
            corrections.add("Clean phrasing! Next step: add a quantitative trade-off or counter-point acknowledgement.");
        }

        int penalty = Math.min(4, Math.max(0, corrections.size() - 1));
        int englishScore = Math.min(10, Math.max(4, 9 - penalty + (wordCount >= 40 ? 1 : 0)));
        int overall = Math.round((pointsScore + clarityScore + englishScore) / 3.0f);

        String nextTimeSay = "I see Aarav's point; however, in real engineering teams we also need clear trade-offs. For example, "
                + "if we measure output and keep communication structured, both speed and quality improve.";
        String modelAnswer = "On \"" + topicTitle + "\", there is a clear trade-off. On one hand, flexibility and modern tooling boost day-to-day focus and cut wasted overhead. "
                + "On the other hand, without explicit structure, mentoring and cross-team alignment suffer. "
                + "In conclusion, a balanced hybrid model with clear metrics delivers the most reliable long-term results.";

        return new FeedbackReport(
                sessionId, topicTitle, pointsScore, clarityScore, englishScore, overall,
                corrections, nextTimeSay, modelAnswer);
    }

    private static List<GdTurn> buildPersonaReplies(String topicTitle, String userMsg, int turnNumber) {
        String snippet = extractKeyClause(userMsg);
        if (turnNumber % 2 == 1) {
            return List.of(
                    new GdTurn("Meera", "Challenger",
                            "Interesting point about \"" + snippet + "\", though I see a trade-off: what happens when scale, deadline pressure, or less experienced team members are involved?",
                            Instant.now().toString()),
                    new GdTurn("Rohan", "Moderator",
                            "Good challenge, Meera. Can you back your stance on \"" + topicTitle + "\" with a concrete example or respond to Meera's edge case?",
                            Instant.now().toString())
            );
        }
        return List.of(
                new GdTurn("Aarav", "Supporter",
                        "I agree with your reasoning on \"" + snippet + "\" — adding that guard makes the approach far more practical for real teams.",
                        Instant.now().toString()),
                new GdTurn("Meera", "Challenger",
                        "Fair point. If we summarize both sides before closing, what single metric would you use to judge success here?",
                        Instant.now().toString())
        );
    }

    private static String extractKeyClause(String text) {
        String clean = text.replaceAll("\\s+", " ").trim();
        if (clean.length() <= 60) {
            return clean;
        }
        Matcher m = Pattern.compile("^(.{25,60}?)(?:\\s|$)").matcher(clean);
        return m.find() ? m.group(1) + "..." : clean.substring(0, 57) + "...";
    }

    private List<GdTurn> readTranscript(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<List<GdTurn>>() {});
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            throw new IllegalStateException("JSON serialization failed", e);
        }
    }
}

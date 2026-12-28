package com.iwilllearn.api.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.iwilllearn.api.domain.QuizAttempt;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.repository.QuizAttemptRepository;
import com.iwilllearn.api.repository.UserRepository;
import com.iwilllearn.api.web.dto.PageResponse;
import com.iwilllearn.api.web.dto.QuizAttemptRequest;
import com.iwilllearn.api.web.dto.QuizAttemptResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

/**
 * Quiz attempts are append-only. Answers travel as a JSON map in the API and
 * are stored as a raw JSON string in the jsonb column (see V3 migration).
 */
@Service
public class QuizService {

    private static final Logger log = LoggerFactory.getLogger(QuizService.class);
    private static final TypeReference<Map<String, String>> ANSWERS_TYPE = new TypeReference<>() {
    };

    private final QuizAttemptRepository quizAttemptRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public QuizService(QuizAttemptRepository quizAttemptRepository,
                       UserRepository userRepository,
                       ObjectMapper objectMapper) {
        this.quizAttemptRepository = quizAttemptRepository;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public QuizAttemptResponse submit(UUID userId, QuizAttemptRequest request) {
        User user = userRepository.getReferenceById(userId);
        QuizAttempt attempt = new QuizAttempt(user, request.courseSlug(), request.chapterSlug(),
                request.score(), request.total(), toJson(request.answers()));
        QuizAttempt saved = quizAttemptRepository.save(attempt);
        return QuizAttemptResponse.from(saved, request.answers());
    }

    @Transactional(readOnly = true)
    public PageResponse<QuizAttemptResponse> list(UUID userId, String course, Pageable pageable) {
        // Repository methods already order by createdAt DESC; Paging only caps size.
        Pageable page = Paging.normalize(pageable, Sort.unsorted());
        Page<QuizAttempt> result = (course == null || course.isBlank())
                ? quizAttemptRepository.findByUserIdOrderByCreatedAtDesc(userId, page)
                : quizAttemptRepository.findByUserIdAndCourseSlugOrderByCreatedAtDesc(
                        userId, course, page);
        return PageResponse.from(result,
                attempt -> QuizAttemptResponse.from(attempt, fromJson(attempt.getAnswers())));
    }

    private String toJson(Map<String, String> answers) {
        try {
            return objectMapper.writeValueAsString(answers);
        } catch (JsonProcessingException ex) {
            // A Map<String,String> cannot realistically fail to serialize.
            throw new IllegalStateException("Could not serialize quiz answers", ex);
        }
    }

    private Map<String, String> fromJson(String answersJson) {
        if (answersJson == null || answersJson.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(answersJson, ANSWERS_TYPE);
        } catch (JsonProcessingException ex) {
            // Stored data we cannot parse (e.g. legacy array shape): return
            // empty answers instead of failing the whole history page.
            log.warn("Unparseable stored quiz answers, returning empty map: {}", ex.getMessage());
            return Map.of();
        }
    }
}

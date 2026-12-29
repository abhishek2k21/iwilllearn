package com.iwilllearn.api.web;

import com.iwilllearn.api.ratelimit.RateLimitDecision;
import com.iwilllearn.api.ratelimit.RateLimiterService;
import com.iwilllearn.api.runner.JavaSandboxRunner;
import com.iwilllearn.api.runner.RunnerProperties;
import com.iwilllearn.api.security.JwtAuthenticationFilter;
import com.iwilllearn.api.web.dto.CodeRunResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Duration;

import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = CodeRunnerController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class))
@AutoConfigureMockMvc(addFilters = false)
class CodeRunnerControllerTest {

    @TestConfiguration
    static class PropsConfig {
        @Bean
        RunnerProperties runnerProperties() {
            return new RunnerProperties(Duration.ofSeconds(5), 64, 65536, 2, 30L);
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private JavaSandboxRunner sandboxRunner;

    @MockBean
    private RateLimiterService rateLimiter;

    @Test
    void runReturnsStdoutStderrAndExitCodeForAnonymousCaller() throws Exception {
        when(rateLimiter.tryAcquire(eq("run:ip:203.0.113.10"), eq(30L), anyDouble()))
                .thenReturn(new RateLimitDecision(true, 29, 0));
        when(sandboxRunner.run("class Hi { public static void main(String[] a) {} }", ""))
                .thenReturn(new CodeRunResponse("Hi\n", "", 0));

        mockMvc.perform(post("/api/v1/run")
                        .with(req -> {
                            req.setRemoteAddr("203.0.113.10");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"class Hi { public static void main(String[] a) {} }","stdin":""}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stdout").value("Hi\n"))
                .andExpect(jsonPath("$.stderr").value(""))
                .andExpect(jsonPath("$.exitCode").value(0));
    }

    @Test
    void runReturns429WhenPerIpRateLimitExceeded() throws Exception {
        when(rateLimiter.tryAcquire(eq("run:ip:203.0.113.99"), anyLong(), anyDouble()))
                .thenReturn(new RateLimitDecision(false, 0, 4));

        mockMvc.perform(post("/api/v1/run")
                        .with(req -> {
                            req.setRemoteAddr("203.0.113.99");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"class Hi {}","stdin":""}
                                """))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "4"))
                .andExpect(jsonPath("$.status").value(429));

        verifyNoInteractions(sandboxRunner);
    }

    @Test
    void runRejectsBlankCodeWith400() throws Exception {
        mockMvc.perform(post("/api/v1/run")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"   ","stdin":""}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        verifyNoInteractions(sandboxRunner);
    }
}

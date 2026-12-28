package com.iwilllearn.api.web;

import com.iwilllearn.api.domain.ProgressStatus;
import com.iwilllearn.api.domain.Role;
import com.iwilllearn.api.security.AuthPrincipal;
import com.iwilllearn.api.security.JwtAuthenticationFilter;
import com.iwilllearn.api.service.ProgressService;
import com.iwilllearn.api.web.dto.PageResponse;
import com.iwilllearn.api.web.dto.ProgressResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Slice test: only the web layer boots, service is mocked.
 * NOTE: @MockBean is deprecated since Boot 3.4 in favour of @MockitoBean
 * (org.springframework.test.context.bean.override.mockito) - it still works;
 * migrate when convenient. JwtAuthenticationFilter is a @Component Filter,
 * so it is excluded from the slice (its JwtService dependency is not part of
 * the web layer); authentication is supplied by spring-security-test instead.
 */
@WebMvcTest(controllers = ProgressController.class,
        excludeFilters = @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class))
class ProgressControllerTest {

    private static final UUID USER_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final AuthPrincipal PRINCIPAL =
            new AuthPrincipal(USER_ID, "abhi@example.com", Role.USER);

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ProgressService progressService;

    private static UsernamePasswordAuthenticationToken auth() {
        return new UsernamePasswordAuthenticationToken(PRINCIPAL, null,
                List.of(new SimpleGrantedAuthority(PRINCIPAL.authority())));
    }

    @Test
    void listReturnsPagedProgressForPrincipal() throws Exception {
        ProgressResponse item = new ProgressResponse(UUID.randomUUID(), "java-core",
                "variables", ProgressStatus.DONE,
                Instant.parse("2026-12-28T10:00:00Z"), Instant.parse("2026-12-28T10:00:00Z"));
        when(progressService.list(eq(USER_ID), eq("java-core"), any()))
                .thenReturn(new PageResponse<>(List.of(item), 0, 20, 1, 1, true, true));

        mockMvc.perform(get("/api/v1/progress").param("course", "java-core").with(authentication(auth())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].courseSlug").value("java-core"))
                .andExpect(jsonPath("$.content[0].status").value("DONE"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void upsertScopesToPrincipalUserIdNeverClientInput() throws Exception {
        ProgressResponse saved = new ProgressResponse(UUID.randomUUID(), "java-core",
                "variables", ProgressStatus.IN_PROGRESS, null,
                Instant.parse("2026-12-28T10:00:00Z"));
        when(progressService.upsert(eq(USER_ID), any())).thenReturn(saved);

        mockMvc.perform(put("/api/v1/progress")
                        .with(authentication(auth())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"courseSlug":"java-core","chapterSlug":"variables",
                                 "status":"IN_PROGRESS",
                                 "userId":"99999999-9999-9999-9999-999999999999"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        // The forged userId in the body is ignored; principal wins.
        verify(progressService).upsert(eq(USER_ID), any());
    }

    @Test
    void upsertValidationFailureIs400ProblemDetailWithFieldErrors() throws Exception {
        mockMvc.perform(put("/api/v1/progress")
                        .with(authentication(auth())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"courseSlug":"","chapterSlug":"Bad Slug!"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Validation failed"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors.courseSlug").exists())
                .andExpect(jsonPath("$.errors.chapterSlug").exists())
                .andExpect(jsonPath("$.errors.status").exists());
    }

    @Test
    void listWithoutCoursePassesNullFilter() throws Exception {
        when(progressService.list(eq(USER_ID), isNull(), any()))
                .thenReturn(new PageResponse<>(List.of(), 0, 20, 0, 0, true, true));

        mockMvc.perform(get("/api/v1/progress").with(authentication(auth())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
    }
}

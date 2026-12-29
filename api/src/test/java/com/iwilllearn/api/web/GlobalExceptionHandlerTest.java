package com.iwilllearn.api.web;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Path;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.HttpMethod;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.http.converter.HttpMessageNotReadableException;

import java.net.URI;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Direct unit tests of the RFC 9457 shapes: every handler must return the
 * documented status/title/detail/instance, field errors only on 400s, and
 * generic detail (never internal messages) on 409-data-integrity and 500.
 * The validation 400 shape is also covered end-to-end by
 * ProgressControllerTest; here the remaining handlers get pinned down.
 */
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    private static MockHttpServletRequest request(String method, String uri) {
        MockHttpServletRequest request = new MockHttpServletRequest(method, uri);
        request.setRequestURI(uri);
        return request;
    }

    private static void assertProblem(ResponseEntity<ProblemDetail> response,
                                      int status, String title, String detail, String instance) {
        assertThat(response.getStatusCode().value()).isEqualTo(status);
        ProblemDetail problem = response.getBody();
        assertThat(problem).isNotNull();
        assertThat(problem.getStatus()).isEqualTo(status);
        assertThat(problem.getTitle()).isEqualTo(title);
        assertThat(problem.getDetail()).isEqualTo(detail);
        assertThat(problem.getInstance()).isEqualTo(URI.create(instance));
    }

    @Test
    void notFoundIs404WithSafeDetail() {
        ResponseEntity<ProblemDetail> response = handler.handleNotFound(
                new NotFoundException("Bookmark not found"),
                request("DELETE", "/api/v1/bookmarks/abc"));

        assertProblem(response, 404, "Not found", "Bookmark not found",
                "/api/v1/bookmarks/abc");
    }

    @Test
    void conflictIs409WithSafeDetail() {
        ResponseEntity<ProblemDetail> response = handler.handleConflict(
                new ConflictException("Bookmark already exists"),
                request("POST", "/api/v1/bookmarks"));

        assertProblem(response, 409, "Conflict", "Bookmark already exists",
                "/api/v1/bookmarks");
    }

    @Test
    void dataIntegrityViolationIs409WithGenericDetail() {
        DataIntegrityViolationException ex = new DataIntegrityViolationException(
                "could not execute statement",
                new RuntimeException("duplicate key value violates unique constraint \"uq_bookmarks\""));

        ResponseEntity<ProblemDetail> response = handler.handleDataIntegrity(
                ex, request("POST", "/api/v1/bookmarks"));

        assertProblem(response, 409, "Conflict",
                "The request conflicts with existing data", "/api/v1/bookmarks");
        // Constraint/table names must never leak to clients.
        assertThat(response.getBody().getDetail()).doesNotContain("uq_bookmarks");
    }

    @Test
    void accessDeniedIs403ProblemDetail() {
        ResponseEntity<ProblemDetail> response = handler.handleAccessDenied(
                new AccessDeniedException("Access Denied"),
                request("GET", "/api/v1/admin/users/count"));

        assertProblem(response, 403, "Forbidden",
                "You do not have permission to perform this action",
                "/api/v1/admin/users/count");
    }

    @Test
    void unknownResourceIs404Not500() {
        ResponseEntity<ProblemDetail> response = handler.handleNoResource(
                new NoResourceFoundException(HttpMethod.GET, "/no/such/path"),
                request("GET", "/no/such/path"));

        assertProblem(response, 404, "Not found", "Resource not found", "/no/such/path");
    }

    @Test
    void malformedBodyIs400WithGenericDetail() {
        HttpMessageNotReadableException ex = new HttpMessageNotReadableException(
                "JSON parse error: Unexpected character ('x' ... secret payload fragment)",
                mock(HttpInputMessage.class));

        ResponseEntity<ProblemDetail> response = handler.handleUnreadable(
                ex, request("POST", "/api/v1/progress"));

        assertProblem(response, 400, "Malformed request",
                "Request body could not be parsed", "/api/v1/progress");
        assertThat(response.getBody().getDetail()).doesNotContain("secret payload");
    }

    @Test
    void typeMismatchIs400WithFieldError() {
        MethodArgumentTypeMismatchException ex = new MethodArgumentTypeMismatchException(
                "not-a-uuid", java.util.UUID.class, "id",
                mock(MethodParameter.class), new IllegalArgumentException("bad uuid"));

        ResponseEntity<ProblemDetail> response = handler.handleTypeMismatch(
                ex, request("DELETE", "/api/v1/bookmarks/not-a-uuid"));

        assertProblem(response, 400, "Validation failed",
                "Invalid value for parameter 'id'", "/api/v1/bookmarks/not-a-uuid");
        assertThat(response.getBody().getProperties())
                .containsEntry("errors", Map.of("id", "invalid format"));
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void constraintViolationIs400WithErrorsMap() {
        Path path = mock(Path.class);
        when(path.toString()).thenReturn("list.page");
        ConstraintViolation violation = mock(ConstraintViolation.class);
        when(violation.getPropertyPath()).thenReturn(path);
        when(violation.getMessage()).thenReturn("must be greater than or equal to 0");

        ResponseEntity<ProblemDetail> response = handler.handleConstraintViolation(
                new ConstraintViolationException(Set.<ConstraintViolation<?>>of(violation)),
                request("GET", "/api/v1/progress"));

        assertProblem(response, 400, "Validation failed",
                "One or more parameters are invalid", "/api/v1/progress");
        assertThat(response.getBody().getProperties()).containsEntry("errors",
                Map.of("list.page", "must be greater than or equal to 0"));
    }

    @Test
    void beanValidationIs400WithFirstErrorPerField() {
        BeanPropertyBindingResult bindingResult =
                new BeanPropertyBindingResult(new Object(), "progressUpsertRequest");
        bindingResult.addError(new FieldError(
                "progressUpsertRequest", "courseSlug", "must not be blank"));
        bindingResult.addError(new FieldError(
                "progressUpsertRequest", "courseSlug", "second error is dropped"));
        MethodArgumentNotValidException ex = new MethodArgumentNotValidException(
                mock(MethodParameter.class), bindingResult);

        ResponseEntity<ProblemDetail> response = handler.handleValidation(
                ex, request("PUT", "/api/v1/progress"));

        assertProblem(response, 400, "Validation failed",
                "One or more fields are invalid", "/api/v1/progress");
        assertThat(response.getBody().getProperties()).containsEntry("errors",
                Map.of("courseSlug", "must not be blank"));
    }

    @Test
    void unexpectedExceptionIs500WithGenericDetail() {
        ResponseEntity<ProblemDetail> response = handler.handleGeneric(
                new IllegalStateException("db password is hunter2"),
                request("GET", "/api/v1/cram"));

        assertProblem(response, 500, "Internal server error",
                "An unexpected error occurred", "/api/v1/cram");
        assertThat(response.getBody().getDetail()).doesNotContain("hunter2");
    }
}

package com.iwilllearn.api.web;

import com.iwilllearn.api.security.AuthPrincipal;
import com.iwilllearn.api.service.BookmarkService;
import com.iwilllearn.api.web.dto.BookmarkRequest;
import com.iwilllearn.api.web.dto.BookmarkResponse;
import com.iwilllearn.api.web.dto.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/bookmarks")
public class BookmarkController {

    private final BookmarkService bookmarkService;

    public BookmarkController(BookmarkService bookmarkService) {
        this.bookmarkService = bookmarkService;
    }

    @GetMapping
    public PageResponse<BookmarkResponse> list(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PageableDefault(size = 20) Pageable pageable) {
        return bookmarkService.list(principal.userId(), pageable);
    }

    /** 201 on create; 409 ProblemDetail if this chapter is already bookmarked. */
    @PostMapping
    public ResponseEntity<BookmarkResponse> create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody BookmarkRequest request) {
        BookmarkResponse created = bookmarkService.create(principal.userId(), request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    /** 204 on delete; 404 if missing or owned by someone else (no existence leak). */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id) {
        bookmarkService.delete(principal.userId(), id);
        return ResponseEntity.noContent().build();
    }
}

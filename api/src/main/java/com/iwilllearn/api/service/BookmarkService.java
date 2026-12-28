package com.iwilllearn.api.service;

import com.iwilllearn.api.domain.Bookmark;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.repository.BookmarkRepository;
import com.iwilllearn.api.repository.UserRepository;
import com.iwilllearn.api.web.ConflictException;
import com.iwilllearn.api.web.NotFoundException;
import com.iwilllearn.api.web.dto.BookmarkRequest;
import com.iwilllearn.api.web.dto.BookmarkResponse;
import com.iwilllearn.api.web.dto.PageResponse;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class BookmarkService {

    private final BookmarkRepository bookmarkRepository;
    private final UserRepository userRepository;

    public BookmarkService(BookmarkRepository bookmarkRepository,
                           UserRepository userRepository) {
        this.bookmarkRepository = bookmarkRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<BookmarkResponse> list(UUID userId, Pageable pageable) {
        // Repository method already orders by createdAt DESC; Paging only caps size.
        Pageable page = Paging.normalize(pageable, Sort.unsorted());
        return PageResponse.from(
                bookmarkRepository.findByUserIdOrderByCreatedAtDesc(userId, page),
                BookmarkResponse::from);
    }

    @Transactional
    public BookmarkResponse create(UUID userId, BookmarkRequest request) {
        boolean exists = bookmarkRepository.existsByUserIdAndCourseSlugAndChapterSlug(
                userId, request.courseSlug(), request.chapterSlug());
        if (exists) {
            throw new ConflictException("Chapter already bookmarked: "
                    + request.courseSlug() + "/" + request.chapterSlug());
        }
        // Race note: two concurrent creates can both pass this check; the DB
        // unique constraint then fires and GlobalExceptionHandler maps it to
        // the same 409.
        User user = userRepository.getReferenceById(userId);
        Bookmark bookmark = new Bookmark(user, request.courseSlug(),
                request.chapterSlug(), request.note());
        return BookmarkResponse.from(bookmarkRepository.save(bookmark));
    }

    @Transactional
    public void delete(UUID userId, UUID bookmarkId) {
        Bookmark bookmark = bookmarkRepository.findById(bookmarkId)
                // Same 404 for "not yours" and "does not exist": no existence leak.
                .filter(found -> found.getUser().getId().equals(userId))
                .orElseThrow(() -> new NotFoundException("Bookmark not found: " + bookmarkId));
        bookmarkRepository.delete(bookmark);
    }
}

package com.iwilllearn.api.service;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/**
 * Normalizes client pagination: page/size are honoured (size capped at 100),
 * sort is fixed server-side so a bogus {@code ?sort=} property can never
 * reach JPA and blow up as a 500.
 */
final class Paging {

    private static final int MAX_SIZE = 100;

    private Paging() {
    }

    static Pageable normalize(Pageable pageable, Sort sort) {
        int size = Math.min(Math.max(pageable.getPageSize(), 1), MAX_SIZE);
        return PageRequest.of(Math.max(pageable.getPageNumber(), 0), size, sort);
    }
}

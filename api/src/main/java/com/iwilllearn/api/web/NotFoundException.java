package com.iwilllearn.api.web;

/** Thrown when a resource does not exist - or is not owned by the caller (same 404, no existence leak). */
public class NotFoundException extends RuntimeException {
    public NotFoundException(String message) {
        super(message);
    }
}

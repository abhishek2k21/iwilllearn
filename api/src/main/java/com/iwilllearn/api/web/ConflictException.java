package com.iwilllearn.api.web;

/** Thrown when a request conflicts with current state, e.g. duplicate bookmark. Maps to 409. */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}

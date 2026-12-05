package com.briefready.backend.dto;

import java.time.Instant;
import java.util.List;

/**
 * Structured HTTP error response for validation and request-parsing failures.
 */
public record ApiErrorResponse(
    Instant timestamp,
    int status,
    String error,
    String message,
    List<FieldValidationError> fieldErrors
) {
    public record FieldValidationError(String field, String message) {
    }
}

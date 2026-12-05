package com.briefready.backend.exception;

import org.springframework.http.HttpStatus;

/**
 * Safe application exception for AI provider, timeout, and structured-output failures.
 */
public class AiAnalysisException extends RuntimeException {

    private final HttpStatus status;

    public AiAnalysisException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public AiAnalysisException(HttpStatus status, String message, Throwable cause) {
        super(message, cause);
        this.status = status;
    }

    public HttpStatus status() {
        return status;
    }
}

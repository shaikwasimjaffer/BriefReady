package com.briefready.backend.domain;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Preserved original informal client project request submitted for review.
 */
public record ProjectRequest(
    @NotBlank(message = "Original project request text must not be blank.")
    @Size(
        max = MAX_TEXT_LENGTH,
        message = "Original project request text must not exceed " + MAX_TEXT_LENGTH + " characters."
    )
    String rawText
) {
    public static final int MAX_TEXT_LENGTH = 10_000;
}

package com.briefready.backend.domain;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Candidate extracted requirement prior to deterministic backend source verification.
 * Positions follow zero-based UTF-16 code-unit indexing with an exclusive end index.
 */
public record ExtractedRequirement(
    @NotBlank(message = "Requirement description must not be blank.")
    String requirement,

    @NotNull(message = "Requirement classification is required.")
    RequirementClassification classification,

    String sourceQuote,
    Integer sourceStart,
    Integer sourceEnd,
    String reason
) {
}

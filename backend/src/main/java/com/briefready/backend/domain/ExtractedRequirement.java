package com.briefready.backend.domain;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Candidate extracted requirement prior to deterministic backend source verification.
 * Positions follow zero-based UTF-16 code-unit indexing with an exclusive end index
 * (matching both Java String indexing and JavaScript String.prototype indexing).
 */
public record ExtractedRequirement(
    @NotBlank(message = "Requirement description must not be blank.")
    String requirement,

    @NotNull(message = "Requirement classification is required.")
    RequirementClassification classification,

    String sourceQuote,
    Integer sourceStart,
    Integer sourceEnd,
    String reason,
    String sourceContext,
    SemanticCategory semanticCategory
) {
    public ExtractedRequirement(
        String requirement,
        RequirementClassification classification,
        String sourceQuote,
        Integer sourceStart,
        Integer sourceEnd,
        String reason
    ) {
        this(requirement, classification, sourceQuote, sourceStart, sourceEnd, reason, null, null);
    }

    public ExtractedRequirement(
        String requirement,
        RequirementClassification classification,
        String sourceQuote,
        Integer sourceStart,
        Integer sourceEnd,
        String reason,
        String sourceContext
    ) {
        this(requirement, classification, sourceQuote, sourceStart, sourceEnd, reason, sourceContext, null);
    }
}

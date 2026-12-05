package com.briefready.backend.domain;

import java.util.List;

/**
 * Client-facing clarification question ranked by impact across the assessment dimensions.
 */
public record PrioritisedQuestion(
    String id,
    String question,
    QuestionPriority priority,
    String whyItMatters,
    String impactIfUnanswered,
    String relatedRequirement,
    List<ImpactDimension> impactDimensions
) {
}

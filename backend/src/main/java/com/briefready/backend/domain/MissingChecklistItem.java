package com.briefready.backend.domain;

import java.util.List;

/**
 * Context-aware missing project decision identified for the target project type.
 */
public record MissingChecklistItem(
    String id,
    String topic,
    String explanation,
    String whyItMatters,
    String relatedRequirement,
    DecisionCategory decisionCategory,
    String status,
    List<ImpactDimension> relevantDimensions
) {
}

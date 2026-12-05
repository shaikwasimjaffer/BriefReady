package com.briefready.backend.domain;

import java.util.List;

/**
 * Context-aware missing project decision identified for the target project type.
 */
public record MissingChecklistItem(
    String id,
    String topic,
    String reason,
    String status,
    List<ImpactDimension> relevantDimensions
) {
}

package com.briefready.backend.domain;

/**
 * Actionable deliverable item for the interactive deliverables checklist.
 */
public record DeliverableItem(
    String id,
    String title,
    String description,
    String sourceRequirementOrReason,
    String status,
    String relatedClarification,
    boolean completed
) {
}

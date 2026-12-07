package com.briefready.backend.domain;

import java.util.List;

/**
 * Actionable primary deliverable item for the interactive deliverables checklist,
 * optionally listing confirmed functional sub-features scoped beneath that deliverable
 * without conflating functional capabilities or target audiences as separate deliverables.
 */
public record DeliverableItem(
    String id,
    String title,
    String description,
    String sourceRequirementOrReason,
    String status,
    String relatedClarification,
    boolean completed,
    List<String> includedFunctionalFeatures
) {
    public DeliverableItem(
        String id,
        String title,
        String description,
        String sourceRequirementOrReason,
        String status,
        String relatedClarification,
        boolean completed
    ) {
        this(id, title, description, sourceRequirementOrReason, status, relatedClarification, completed, List.of());
    }
}

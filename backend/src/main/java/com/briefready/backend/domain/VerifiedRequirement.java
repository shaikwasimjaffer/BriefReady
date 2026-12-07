package com.briefready.backend.domain;

/**
 * Requirement entry after evaluation by the deterministic Source Integrity Gate.
 */
public record VerifiedRequirement(
    String requirement,
    RequirementClassification classification,
    SourceEvidence sourceEvidence,
    String reason,
    SemanticCategory semanticCategory
) {
    public VerifiedRequirement(
        String requirement,
        RequirementClassification classification,
        SourceEvidence sourceEvidence,
        String reason
    ) {
        this(requirement, classification, sourceEvidence, reason, null);
    }
}

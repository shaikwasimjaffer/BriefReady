package com.briefready.backend.domain;

import java.util.List;

/**
 * Structured, editable 15-section project brief derived from verified requirements,
 * explicit uncertainty, and context-aware missing decisions.
 */
public record EditableBrief(
    String projectOverview,
    String projectObjective,
    String targetUsers,
    List<String> confirmedRequirements,
    List<String> unclearRequirements,
    List<String> missingInformation,
    List<String> functionalRequirements,
    List<String> nonFunctionalRequirements,
    List<String> technicalConstraints,
    List<String> deliverables,
    List<String> dependencies,
    List<String> clarificationQuestions,
    List<String> assumptionsRequiringConfirmation,
    String acceptanceCriteria,
    List<String> openDecisions,
    String timelineAndMilestones
) {
}

package com.briefready.backend.domain;

/**
 * Semantic role of an extracted requirement, complementary to Confirmed/Unclear/Missing
 * evidence classification so project deliverables, functional features, target audiences,
 * design expectations, constraints, timelines, responsibilities, and missing decisions stay separate.
 */
public enum SemanticCategory {
    PRIMARY_PROJECT_DELIVERABLE("Primary Project Deliverable"),
    FUNCTIONAL_REQUIREMENT("Functional Requirement"),
    BUSINESS_CONTEXT("Business Context"),
    TARGET_AUDIENCE("Target Audience"),
    DESIGN_REQUIREMENT("Design Requirement"),
    TECHNICAL_CONSTRAINT("Technical Constraint"),
    TIMELINE_REQUIREMENT("Timeline Requirement"),
    RESPONSIBILITY_DEPENDENCY("Responsibility / Dependency"),
    MISSING_DECISION("Missing Decision");

    private final String displayName;

    SemanticCategory(String displayName) {
        this.displayName = displayName;
    }

    public String displayName() {
        return displayName;
    }
}

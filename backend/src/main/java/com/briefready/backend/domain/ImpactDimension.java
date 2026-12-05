package com.briefready.backend.domain;

/**
 * Five dimensions used to prioritise clarification questions transparently.
 */
public enum ImpactDimension {
    PROJECT_SCOPE("Project scope"),
    TECHNICAL_ARCHITECTURE("Technical architecture"),
    DEVELOPMENT_EFFORT("Development effort & estimation"),
    DELIVERY_TIMELINE("Delivery timeline"),
    ACCEPTANCE_CRITERIA("Acceptance criteria");

    private final String label;

    ImpactDimension(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}

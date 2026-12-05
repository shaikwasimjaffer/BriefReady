package com.briefready.backend.domain;

/**
 * Distinguishes essential missing implementation decisions from conditional
 * and optional scope choices in context-aware checklists.
 */
public enum DecisionCategory {
    IMPORTANT_IMPLEMENTATION_DECISION("Important decision"),
    CONDITIONAL_DECISION("Conditional decision"),
    OPTIONAL_SCOPE_DECISION("Optional scope decision");

    private final String displayName;

    DecisionCategory(String displayName) {
        this.displayName = displayName;
    }

    public String displayName() {
        return displayName;
    }
}

package com.briefready.backend.domain;

/**
 * Supported project categories for context-aware requirement analysis.
 */
public enum ProjectType {
    WEBSITE_WEB_APP("Website / Web Application"),
    MOBILE_APP("Mobile Application"),
    API_BACKEND_SERVICE("API / Backend Service"),
    AUTO_DETECT("Auto-detect");

    private final String displayName;

    ProjectType(String displayName) {
        this.displayName = displayName;
    }

    public String displayName() {
        return displayName;
    }
}

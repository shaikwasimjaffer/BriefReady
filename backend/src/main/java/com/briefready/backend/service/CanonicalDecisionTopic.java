package com.briefready.backend.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Shared canonical classification of project decision topics used to deduplicate
 * missing decisions and clarification questions semantically without merging
 * genuinely separate topics that happen to share surface keywords.
 */
public enum CanonicalDecisionTopic {
    TIMELINE_DELIVERY,
    CORE_FEATURES_PAGES,
    PROJECT_TYPE_SCOPE,
    TARGET_AUDIENCE,
    DESIGN_VISUAL,
    CONTENT_OWNERSHIP,
    DYNAMIC_DATA_STORAGE,
    HOSTING_DEPLOYMENT,
    TECH_STACK,
    AUTH_MECHANISM,
    ROLE_PERMISSIONS,
    PAYMENTS_CHECKOUT,
    NOTIFICATIONS_TRIGGERS,
    EMAIL_PROVIDER,
    ACCEPTANCE_CRITERIA,
    API_CONTRACTS,
    PLATFORM_OS,
    OFFLINE_SUPPORT,
    APP_DISTRIBUTION,
    BUDGET_COMMERCIAL,
    OTHER;

    public static CanonicalDecisionTopic classify(String text) {
        if (text == null || text.isBlank()) {
            return OTHER;
        }
        String lower = text.toLowerCase(Locale.ROOT);

        if (containsAny(lower, "payment gateway", "payment processor", "stripe", "paypal", "razorpay", "checkout", "currency", "currencies")
            && !lower.contains("beyond user registration and payments")) {
            return PAYMENTS_CHECKOUT;
        }
        if (containsAny(lower, "email provider", "smtp", "confirmation email", "transactional email", "sendgrid", "dkim")) {
            return EMAIL_PROVIDER;
        }
        if (containsAny(lower, "notification", "reminder", "alarm", "quiet hours", "trigger timing")) {
            return NOTIFICATIONS_TRIGGERS;
        }
        if (containsAny(lower, "offline", "without internet")) {
            return OFFLINE_SUPPORT;
        }
        if (containsAny(lower, "play store", "app store", "testflight", "installable build", "publishing")) {
            return APP_DISTRIBUTION;
        }
        if (containsAny(lower, "minimum android", "minimum ios", "minimum os", "device form factor", "which mobile platform", "target platform", "target mobile os", "operating system")) {
            return PLATFORM_OS;
        }
        if (containsAny(lower, "budget", "cost range", "pricing")) {
            return BUDGET_COMMERCIAL;
        }
        if (containsAny(lower, "hosting", "domain", "dns", "deployment preference", "deployment requirement", "where will it be hosted", "where will the api be hosted", "hosted")
            && !containsAny(lower, "framework", "tech stack", "technology stack")) {
            return HOSTING_DEPLOYMENT;
        }
        if (containsAny(lower, "tech stack", "technology stack", "programming language", "framework", "libraries", "preferred technologies")) {
            return TECH_STACK;
        }
        if (containsAny(lower, "timeline", "deadline", "launch date", "delivery date", "target date", "timeframe", "quickly", "quick delivery", "quick turnaround", "fast delivery", "fast turnaround", "asap", "urgent", "urgently", "milestone", "by what date", "when should")) {
            return TIMELINE_DELIVERY;
        }
        if (containsAny(lower, "target audience", "target user", "intended audience", "intended user", "who is the intended", "who are the primary users", "user persona")) {
            return TARGET_AUDIENCE;
        }
        if (containsAny(lower, "database", "entity schema", "data model", "data storage", "cloud sync", "local storage", "sqlite", "postgres", "cms", "content management system", "dynamic content")) {
            return DYNAMIC_DATA_STORAGE;
        }
        if (containsAny(lower, "text copy", "website copy", "copy, images", "branding asset", "content ownership", "provide copy", "who will provide", "media asset", "who supplies copy", "content and asset")) {
            return CONTENT_OWNERSHIP;
        }
        if (containsAny(lower, "modern", "visual reference", "design reference", "branding guideline", "clean and simple", "color palette", "typography", "aesthetic", "design standard", "design style", "visual style", "design preferences", "look and feel")) {
            return DESIGN_VISUAL;
        }
        if (containsAny(lower, "acceptance criteria", "ready for approval", "sign-off", "sign off", "completion criteria", "browsers, viewport", "latency sla", "error-handling", "error handling")) {
            return ACCEPTANCE_CRITERIA;
        }
        if (containsAny(lower, "consume this api", "endpoint contract", "endpoint path", "payload schema", "input/output", "specific endpoints")) {
            return API_CONTRACTS;
        }
        if (containsAny(lower, "permission boundar", "role-based permission", "rbac")) {
            return ROLE_PERMISSIONS;
        }
        if (containsAny(lower, "auth", "login", "account", "registration", "restricted access", "private content")
            && !lower.contains("beyond user registration")) {
            return AUTH_MECHANISM;
        }
        if (containsAny(lower, "what specific type of software")) {
            return PROJECT_TYPE_SCOPE;
        }
        if (containsAny(lower, "feature", "functionality", "core page", "pages and routes", "required page", "core screen", "primary workflow", "user workflow", "what should users be able to do", "user actions")) {
            return CORE_FEATURES_PAGES;
        }
        return OTHER;
    }

    /**
     * Detects when a model-generated question fuses two unrelated orthogonal decision topics
     * (e.g., timeline + design, timeline + core features, hosting + tech stack, or design + auth)
     * so each underlying decision can be kept cleanly separated.
     */
    public static List<CanonicalDecisionTopic> detectFusedOrthogonalTopics(String questionText) {
        if (questionText == null || questionText.isBlank()) {
            return List.of();
        }
        String lower = questionText.toLowerCase(Locale.ROOT);
        boolean hasTimeline = containsAny(lower, "delivery date", "launch date", "target date", "deadline", "timeline", "quickly", "milestones");
        boolean hasDesign = containsAny(lower, "visual style", "design preferences", "design style", "modern", "aesthetic", "branding guideline", "visual reference");
        boolean hasFeatures = containsAny(lower, "specific features", "core features", "core pages", "required pages", "functionality", "initial features");
        boolean hasHosting = containsAny(lower, "hosting", "deployment", "domain");
        boolean hasTechStack = containsAny(lower, "programming language", "framework", "tech stack", "technology stack", "preferred technologies");
        boolean hasAuth = containsAny(lower, "authentication", "login", "user accounts", "role-based");

        List<CanonicalDecisionTopic> detected = new ArrayList<>();
        if (hasTimeline && hasDesign) {
            detected.add(TIMELINE_DELIVERY);
            detected.add(DESIGN_VISUAL);
            return detected;
        }
        if (hasTimeline && hasFeatures) {
            detected.add(TIMELINE_DELIVERY);
            detected.add(CORE_FEATURES_PAGES);
            return detected;
        }
        if (hasHosting && hasTechStack) {
            detected.add(HOSTING_DEPLOYMENT);
            detected.add(TECH_STACK);
            return detected;
        }
        if (hasDesign && hasAuth) {
            detected.add(DESIGN_VISUAL);
            detected.add(AUTH_MECHANISM);
            return detected;
        }
        return List.of();
    }

    private static boolean containsAny(String haystack, String... needles) {
        for (String needle : needles) {
            if (haystack.contains(needle)) {
                return true;
            }
        }
        return false;
    }
}

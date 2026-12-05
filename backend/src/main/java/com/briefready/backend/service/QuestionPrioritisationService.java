package com.briefready.backend.service;

import com.briefready.backend.domain.ImpactDimension;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.QuestionPriority;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.AiExtractionResult.AiCandidateQuestion;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Generates, deduplicates, filters, and ranks client clarification questions
 * across scope, architecture, effort, timeline, and acceptance dimensions.
 */
@Service
public class QuestionPrioritisationService {

    private static final int MAX_QUESTIONS = 8;

    private static final Set<String> STOP_WORDS = Set.of(
        "what", "which", "when", "where", "how", "will", "should", "must", "does", "need", "your",
        "with", "that", "this", "from", "into", "have", "specific", "exact", "clearly", "clarify",
        "requirements", "requirement", "regarding", "expectations", "expected", "define", "confirmed",
        "confirm", "client", "project", "website", "application", "service", "system", "users", "user"
    );

    public List<PrioritisedQuestion> prioritise(
        List<VerifiedRequirement> requirements,
        List<MissingChecklistItem> missingChecklist,
        List<AiCandidateQuestion> aiCandidates
    ) {
        Set<String> confirmedNormalized = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.CONFIRMED
                && r.sourceEvidence().verificationStatus() == VerificationStatus.VERIFIED)
            .map(r -> normalize(r.requirement()))
            .collect(Collectors.toSet());

        Map<String, PrioritisedQuestion> uniqueByKey = new LinkedHashMap<>();
        int seq = 1;

        if (aiCandidates != null) {
            for (AiCandidateQuestion candidate : aiCandidates) {
                if (candidate == null || candidate.question() == null || candidate.question().isBlank()) {
                    continue;
                }
                if (isAlreadyConfirmed(candidate.relatedRequirement(), confirmedNormalized)) {
                    continue;
                }
                List<ImpactDimension> dims = normalizeDimensions(candidate.impactDimensions(), candidate.question());
                QuestionPriority priority = computePriority(dims, candidate.question());
                String whyItMatters = nonBlankOrDefault(
                    candidate.whyItMatters(),
                    "Resolves ambiguity before technical design and estimation."
                );
                String impactIfUnanswered = nonBlankOrDefault(
                    candidate.impactIfUnanswered(),
                    defaultImpactIfUnanswered(dims)
                );
                String key = deduplicationKey(candidate.question());
                uniqueByKey.putIfAbsent(key, new PrioritisedQuestion(
                    "q-" + (seq++),
                    candidate.question().trim(),
                    priority,
                    whyItMatters,
                    impactIfUnanswered,
                    nonBlankOrDefault(candidate.relatedRequirement(), "General scope"),
                    dims
                ));
            }
        }

        for (VerifiedRequirement req : requirements) {
            if (req.classification() == RequirementClassification.CONFIRMED
                && req.sourceEvidence().verificationStatus() == VerificationStatus.VERIFIED) {
                continue;
            }
            String questionText = buildQuestionForRequirement(req);
            String key = deduplicationKey(questionText);
            if (uniqueByKey.containsKey(key) || isSimilarQuestionPresent(uniqueByKey, req.requirement())) {
                continue;
            }
            List<ImpactDimension> dims = inferDimensions(req.requirement() + " " + safe(req.reason()));
            QuestionPriority priority = computePriority(dims, questionText);
            uniqueByKey.put(key, new PrioritisedQuestion(
                "q-" + (seq++),
                questionText,
                priority,
                nonBlankOrDefault(req.reason(), "Turns an unclear or unverified item into a measurable requirement."),
                defaultImpactIfUnanswered(dims),
                req.requirement(),
                dims
            ));
        }

        for (MissingChecklistItem missing : missingChecklist) {
            if (isSimilarQuestionPresent(uniqueByKey, missing.topic())) {
                continue;
            }
            String questionText = "Can you clarify your expectations for: " + missing.topic() + "?";
            String key = deduplicationKey(questionText);
            if (!uniqueByKey.containsKey(key)) {
                List<ImpactDimension> dims = normalizeDimensions(missing.relevantDimensions(), missing.topic());
                QuestionPriority priority = computePriority(dims, missing.topic());
                uniqueByKey.put(key, new PrioritisedQuestion(
                    "q-" + (seq++),
                    questionText,
                    priority,
                    missing.reason(),
                    defaultImpactIfUnanswered(dims),
                    missing.topic(),
                    dims
                ));
            }
        }

        return uniqueByKey.values().stream()
            .sorted(Comparator
                .comparingInt((PrioritisedQuestion q) -> priorityRank(q.priority()))
                .thenComparingInt(q -> -q.impactDimensions().size()))
            .limit(MAX_QUESTIONS)
            .toList();
    }

    public QuestionPriority computePriority(List<ImpactDimension> dimensions, String text) {
        String lower = text == null ? "" : text.toLowerCase(Locale.ROOT);
        boolean touchesScopeOrEffort = dimensions.contains(ImpactDimension.PROJECT_SCOPE)
            || dimensions.contains(ImpactDimension.DEVELOPMENT_EFFORT);
        boolean touchesArchOrTimeline = dimensions.contains(ImpactDimension.TECHNICAL_ARCHITECTURE)
            || dimensions.contains(ImpactDimension.DELIVERY_TIMELINE);
        boolean touchesAcceptance = dimensions.contains(ImpactDimension.ACCEPTANCE_CRITERIA);

        if (dimensions.size() >= 2 && (touchesScopeOrEffort || touchesArchOrTimeline)) {
            return QuestionPriority.HIGH;
        }
        if (lower.contains("core") || lower.contains("pages") || lower.contains("features")
            || lower.contains("deadline") || lower.contains("launch date") || lower.contains("authentication")
            || lower.contains("platform") || lower.contains("payment")) {
            return QuestionPriority.HIGH;
        }
        if (touchesAcceptance || touchesArchOrTimeline || touchesScopeOrEffort) {
            return QuestionPriority.MEDIUM;
        }
        return QuestionPriority.LOW;
    }

    private String defaultImpactIfUnanswered(List<ImpactDimension> dims) {
        String joined = dims.stream().map(ImpactDimension::label).collect(Collectors.joining(", "));
        return "Leaves " + joined.toLowerCase(Locale.ROOT) + " open to assumptions and potential rework.";
    }

    private List<ImpactDimension> inferDimensions(String text) {
        String lower = text == null ? "" : text.toLowerCase(Locale.ROOT);
        List<ImpactDimension> dims = new ArrayList<>();
        if (lower.contains("scope") || lower.contains("feature") || lower.contains("page")
            || lower.contains("screen") || lower.contains("endpoint") || lower.contains("workflow")) {
            dims.add(ImpactDimension.PROJECT_SCOPE);
        }
        if (lower.contains("auth") || lower.contains("host") || lower.contains("platform")
            || lower.contains("api") || lower.contains("database") || lower.contains("integration")
            || lower.contains("architecture") || lower.contains("mobile") || lower.contains("browser")
            || lower.contains("payment")) {
            dims.add(ImpactDimension.TECHNICAL_ARCHITECTURE);
        }
        if (lower.contains("effort") || lower.contains("budget") || lower.contains("cost")
            || lower.contains("feature") || lower.contains("pages") || lower.contains("screens")) {
            dims.add(ImpactDimension.DEVELOPMENT_EFFORT);
        }
        if (lower.contains("deadline") || lower.contains("quick") || lower.contains("asap")
            || lower.contains("timeline") || lower.contains("launch") || lower.contains("date")) {
            dims.add(ImpactDimension.DELIVERY_TIMELINE);
        }
        if (lower.contains("acceptance") || lower.contains("sign-off") || lower.contains("modern")
            || lower.contains("quality") || lower.contains("standard") || lower.contains("test")) {
            dims.add(ImpactDimension.ACCEPTANCE_CRITERIA);
        }
        if (dims.isEmpty()) {
            dims.add(ImpactDimension.PROJECT_SCOPE);
        }
        return dims;
    }

    private List<ImpactDimension> normalizeDimensions(List<ImpactDimension> supplied, String fallbackText) {
        if (supplied == null || supplied.isEmpty()) {
            return inferDimensions(fallbackText);
        }
        return supplied.stream().distinct().toList();
    }

    private String buildQuestionForRequirement(VerifiedRequirement req) {
        if (req.classification() == RequirementClassification.UNCLEAR) {
            return "What specific criteria or measurable expectations define \"" + req.requirement() + "\"?";
        }
        if (req.sourceEvidence().verificationStatus() == VerificationStatus.UNVERIFIED) {
            return "Can you confirm whether \"" + req.requirement() + "\" is an agreed requirement?";
        }
        return "What are your requirements regarding " + req.requirement() + "?";
    }

    private boolean isAlreadyConfirmed(String relatedRequirement, Set<String> confirmedNormalized) {
        if (relatedRequirement == null || relatedRequirement.isBlank()) {
            return false;
        }
        String norm = normalize(relatedRequirement);
        return confirmedNormalized.stream().anyMatch(c -> c.equals(norm));
    }

    private boolean isSimilarQuestionPresent(Map<String, PrioritisedQuestion> existing, String topic) {
        Set<String> topicTokens = meaningfulTokens(topic);
        if (topicTokens.isEmpty()) {
            return false;
        }
        return existing.values().stream().anyMatch(q -> {
            Set<String> existingTokens = meaningfulTokens(q.relatedRequirement() + " " + q.question());
            long overlap = topicTokens.stream().filter(existingTokens::contains).count();
            return overlap >= Math.min(2, topicTokens.size());
        });
    }

    private Set<String> meaningfulTokens(String text) {
        String norm = normalize(text);
        if (norm.isEmpty()) {
            return Set.of();
        }
        return java.util.Arrays.stream(norm.split("\\s+"))
            .filter(token -> token.length() >= 4 && !STOP_WORDS.contains(token))
            .collect(Collectors.toSet());
    }

    private int priorityRank(QuestionPriority priority) {
        return switch (priority) {
            case HIGH -> 0;
            case MEDIUM -> 1;
            case LOW -> 2;
        };
    }

    private String deduplicationKey(String question) {
        return normalize(question);
    }

    private String normalize(String text) {
        if (text == null) {
            return "";
        }
        return text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim();
    }

    private String nonBlankOrDefault(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim();
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }
}

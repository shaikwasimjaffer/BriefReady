package com.briefready.backend.service;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.AiExtractionResult.AiDraftBrief;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Assembles the 15-section EditableBrief and granular, traceable DeliverablesChecklist
 * strictly preserving the boundary between verified client facts, unclear expectations,
 * missing decisions, and unapproved assumptions without inventing ungrounded details.
 */
@Service
public class BriefAssemblyService {

    public static final String TO_BE_CONFIRMED = "To be confirmed.";
    public static final String STATUS_CONFIRMED = "Confirmed";
    public static final String STATUS_TO_BE_CONFIRMED = "To be confirmed";

    private static final Pattern EXPLICIT_TIMELINE_PATTERN = Pattern.compile(
        "\\b(?:\\d+\\s*(?:day|days|week|weeks|month|months|year|years|hour|hours)|q[1-4]\\s*202\\d|"
            + "(?:january|february|march|april|may|june|july|august|september|october|november|december)\\s+\\d{1,2}|202[6-9])\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern MEASURABLE_ACCEPTANCE_PATTERN = Pattern.compile(
        "\\b(?:\\d+\\s*(?:ms|sec|seconds|px|rps|%)|wcag\\s*[a-z0-9.]*|p95|p99|99\\.\\d+%|acceptance\\s+criteria)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Set<String> PLATFORM_TERMS = Set.of(
        "android", "ios", "mobile platform", "mobile app", "mobile application",
        "web platform", "web app", "web application", "website", "e-commerce website",
        "ecommerce website", "rest api", "graphql api", "cross-platform", "platform"
    );

    private static final Set<String> FUNCTIONAL_ACTION_TERMS = Set.of(
        "track", "monitor", "record", "log ", "view", "browse", "search", "filter",
        "purchase", "buy", "checkout", "pay", "cart", "order", "manage", "edit",
        "delete", "update", "upload", "download", "send", "receive", "notify",
        "notification", "reminder", "alert", "report", "sync", "authenticate",
        "login", "register", "borrow", "return", "book", "schedule", "dashboard",
        "email", "export", "users can", "users should", "customers can", "customers should",
        "administrators should", "allow users", "allow customers"
    );

    private static final Set<String> VAGUE_UX_TERMS = Set.of(
        "clean and simple", "clean", "simple", "modern", "user-friendly", "user friendly",
        "fast", "quickly", "smoothly", "responsive", "mobile-friendly", "powerful",
        "attractive", "easy to use", "simultaneously"
    );

    private static final Set<String> SPECIFIC_TECH_VENDORS = Set.of(
        "stripe", "paypal", "razorpay", "square", "adyen", "braintree",
        "firebase", "supabase", "aws", "azure", "gcp", "vercel", "netlify",
        "heroku", "render", "koyeb", "postgresql", "postgres", "mysql",
        "mongodb", "redis", "dynamodb", "sendgrid", "twilio", "mailgun",
        "postmark", "play store", "app store", "oauth", "oauth2", "jwt"
    );

    private static final Set<String> AUDIENCE_NOUNS = Set.of(
        "customers", "customer", "patients", "patient", "administrators", "administrator",
        "admins", "admin", "freelance photographer", "photographer", "photographers",
        "students", "student", "teachers", "teacher", "buyers", "sellers",
        "members", "member", "subscribers", "shoppers", "employees", "visitors"
    );

    public EditableBrief assembleBrief(
        String executiveSummary,
        AiDraftBrief aiDraft,
        List<VerifiedRequirement> requirements,
        List<MissingChecklistItem> missingChecklist,
        List<PrioritisedQuestion> questions
    ) {
        String derivedRaw = requirements.stream()
            .filter(r -> r.sourceEvidence() != null && r.sourceEvidence().sourceQuote() != null)
            .map(r -> r.sourceEvidence().sourceQuote())
            .collect(Collectors.joining(" "));
        return assembleBrief(derivedRaw, executiveSummary, aiDraft, requirements, missingChecklist, questions);
    }

    public EditableBrief assembleBrief(
        String rawText,
        String executiveSummary,
        AiDraftBrief aiDraft,
        List<VerifiedRequirement> requirements,
        List<MissingChecklistItem> missingChecklist,
        List<PrioritisedQuestion> questions
    ) {
        String groundingText = buildGroundingText(rawText, requirements);

        List<VerifiedRequirement> verifiedConfirmed = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.CONFIRMED && isTrusted(r))
            .toList();

        List<String> confirmedRequirements = verifiedConfirmed.stream()
            .map(VerifiedRequirement::requirement)
            .toList();

        List<String> unclearRequirements = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.UNCLEAR
                || r.sourceEvidence().verificationStatus() == VerificationStatus.UNVERIFIED)
            .map(r -> r.requirement() + " (" + nonBlankOrDefault(r.reason(), TO_BE_CONFIRMED) + ")")
            .toList();

        List<String> missingInformation = new ArrayList<>();
        requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.MISSING)
            .map(VerifiedRequirement::requirement)
            .forEach(missingInformation::add);
        missingChecklist.stream()
            .map(MissingChecklistItem::topic)
            .filter(topic -> !missingInformation.contains(topic))
            .forEach(missingInformation::add);

        List<String> openDecisions = buildOpenDecisions(requirements, missingChecklist, verifiedConfirmed);
        List<String> technicalConstraints = buildTechnicalConstraints(aiDraft, verifiedConfirmed, groundingText);
        List<String> functionalRequirements = buildFunctionalRequirements(verifiedConfirmed);
        List<String> nonFunctionalRequirements = buildNonFunctionalRequirements(aiDraft, unclearRequirements, groundingText);
        List<String> assumptions = filterConfirmedAndUngroundedAssumptions(
            aiDraft != null ? aiDraft.assumptionsRequiringConfirmation() : null,
            verifiedConfirmed,
            groundingText
        );

        String overview = nonBlankOrDefault(
            aiDraft != null ? aiDraft.projectOverview() : null,
            nonBlankOrDefault(executiveSummary, TO_BE_CONFIRMED)
        );
        String objective = nonBlankOrDefault(
            aiDraft != null ? aiDraft.projectObjective() : null,
            nonBlankOrDefault(executiveSummary, TO_BE_CONFIRMED)
        );
        String targetUsers = groundTargetUsers(
            aiDraft != null ? aiDraft.targetUsers() : null,
            groundingText
        );

        List<DeliverableItem> derivedDeliverables = buildDeliverablesChecklistFromRequirements(
            aiDraft,
            requirements,
            questions
        );
        List<String> deliverableDescriptions = derivedDeliverables.stream()
            .map(d -> d.title() + " (" + d.status() + ")")
            .toList();

        List<String> dependencies = groundDependencies(
            aiDraft != null ? aiDraft.dependencies() : null,
            groundingText
        );
        List<String> questionSummaries = questions == null || questions.isEmpty()
            ? List.of("No open clarification questions.")
            : questions.stream().map(q -> "[" + q.priority() + "] " + q.question()).toList();

        String acceptanceCriteria = groundAcceptanceCriteria(
            aiDraft != null ? aiDraft.acceptanceCriteria() : null,
            groundingText
        );
        String timeline = groundTimeline(
            aiDraft != null ? aiDraft.timelineAndMilestones() : null,
            groundingText
        );

        return new EditableBrief(
            overview,
            objective,
            targetUsers,
            confirmedRequirements.isEmpty() ? List.of(TO_BE_CONFIRMED) : confirmedRequirements,
            unclearRequirements.isEmpty() ? List.of("None identified.") : unclearRequirements,
            missingInformation.isEmpty() ? List.of("None identified.") : missingInformation,
            functionalRequirements,
            nonFunctionalRequirements,
            technicalConstraints,
            deliverableDescriptions.isEmpty() ? List.of(TO_BE_CONFIRMED) : deliverableDescriptions,
            dependencies,
            questionSummaries,
            assumptions,
            acceptanceCriteria,
            openDecisions.isEmpty() ? List.of("None identified.") : openDecisions,
            timeline
        );
    }

    public List<DeliverableItem> buildDeliverablesChecklist(
        EditableBrief brief,
        List<VerifiedRequirement> requirements,
        List<PrioritisedQuestion> questions
    ) {
        return buildDeliverablesChecklistFromRequirements(null, requirements, questions);
    }

    public List<DeliverableItem> buildDeliverablesChecklistFromRequirements(
        AiDraftBrief aiDraft,
        List<VerifiedRequirement> requirements,
        List<PrioritisedQuestion> questions
    ) {
        List<DeliverableItem> items = new ArrayList<>();
        int idx = 1;

        for (VerifiedRequirement req : requirements) {
            if (req.classification() == RequirementClassification.CONFIRMED && isTrusted(req)) {
                String title = deriveDeliverableTitle(req.requirement());
                String quote = req.sourceEvidence().sourceQuote();
                String source = quote != null
                    ? "Confirmed requirement: \"" + quote + "\""
                    : "Confirmed requirement: " + req.requirement();
                String clarification = findMatchingQuestion(req.requirement(), questions);

                items.add(new DeliverableItem(
                    "del-" + (idx++),
                    title,
                    req.requirement(),
                    source,
                    STATUS_CONFIRMED,
                    clarification,
                    false
                ));
            } else if (req.classification() == RequirementClassification.UNCLEAR && isTrusted(req)) {
                String title = deriveDeliverableTitle(req.requirement()) + " (Clarification Needed)";
                String quote = req.sourceEvidence().sourceQuote();
                String source = quote != null
                    ? "Unclear request: \"" + quote + "\" — measurable scope to be confirmed."
                    : "Unclear request requiring client clarification.";
                String clarification = findMatchingQuestion(req.requirement(), questions);

                items.add(new DeliverableItem(
                    "del-" + (idx++),
                    title,
                    req.requirement() + " — " + STATUS_TO_BE_CONFIRMED,
                    source,
                    STATUS_TO_BE_CONFIRMED,
                    clarification,
                    false
                ));
            }
        }

        if (items.isEmpty() && aiDraft != null && aiDraft.deliverables() != null) {
            for (String draft : aiDraft.deliverables()) {
                if (draft != null && !draft.isBlank() && !TO_BE_CONFIRMED.equalsIgnoreCase(draft.trim())
                    && !containsUngroundedVendor(draft, buildGroundingText("", requirements))) {
                    items.add(new DeliverableItem(
                        "del-" + (idx++),
                        draft.trim() + " (Proposed — To be confirmed)",
                        draft.trim(),
                        "Proposed AI draft deliverable requiring client confirmation.",
                        STATUS_TO_BE_CONFIRMED,
                        null,
                        false
                    ));
                }
            }
        }

        if (items.isEmpty()) {
            items.add(new DeliverableItem(
                "del-1",
                "Core Project Deliverables (To be confirmed)",
                TO_BE_CONFIRMED,
                "No concrete deliverables were explicitly verified in the client request.",
                STATUS_TO_BE_CONFIRMED,
                questions != null && !questions.isEmpty() ? questions.get(0).question() : null,
                false
            ));
        }

        return items;
    }

    private List<String> buildTechnicalConstraints(
        AiDraftBrief aiDraft,
        List<VerifiedRequirement> verifiedConfirmed,
        String groundingText
    ) {
        Set<String> constraints = new LinkedHashSet<>();

        for (VerifiedRequirement req : verifiedConfirmed) {
            if (isPlatformConstraint(req)) {
                constraints.add(req.requirement() + " (Confirmed in request)");
            }
        }

        if (aiDraft != null && aiDraft.technicalConstraints() != null) {
            for (String item : aiDraft.technicalConstraints()) {
                if (item == null || item.isBlank() || TO_BE_CONFIRMED.equalsIgnoreCase(item.trim())) {
                    continue;
                }
                String trimmed = item.trim();
                if (containsUngroundedVendor(trimmed, groundingText)) {
                    continue;
                }
                // Keep AI technical constraint only if directly supported by grounding text
                if (!isItemSupportedInGroundingText(trimmed, groundingText)) {
                    continue;
                }
                boolean duplicate = constraints.stream()
                    .anyMatch(c -> tokenOverlapRatio(c, trimmed) >= 0.6);
                if (!duplicate) {
                    constraints.add(trimmed);
                }
            }
        }

        return constraints.isEmpty() ? List.of(TO_BE_CONFIRMED) : new ArrayList<>(constraints);
    }

    private List<String> buildFunctionalRequirements(List<VerifiedRequirement> verifiedConfirmed) {
        Set<String> result = new LinkedHashSet<>();
        for (VerifiedRequirement req : verifiedConfirmed) {
            if (!isPlatformConstraint(req)) {
                result.add(req.requirement());
            }
        }
        return result.isEmpty() ? List.of(TO_BE_CONFIRMED) : new ArrayList<>(result);
    }

    /**
     * Identifies requirements specifying the target platform/container without describing
     * functional user or system actions.
     */
    boolean isPlatformConstraint(VerifiedRequirement req) {
        if (req == null || req.requirement() == null) {
            return false;
        }
        return isPlatformConstraintText(req.requirement());
    }

    private boolean isPlatformConstraintText(String text) {
        if (text == null || text.isBlank()) {
            return false;
        }
        String lower = text.trim().toLowerCase(Locale.ROOT);
        boolean mentionsPlatform = PLATFORM_TERMS.stream().anyMatch(lower::contains);
        if (!mentionsPlatform) {
            return false;
        }
        boolean describesFunctionalAction = FUNCTIONAL_ACTION_TERMS.stream().anyMatch(lower::contains);
        return !describesFunctionalAction;
    }

    private List<String> buildNonFunctionalRequirements(
        AiDraftBrief aiDraft,
        List<String> unclearRequirements,
        String groundingText
    ) {
        List<String> result = new ArrayList<>();
        if (aiDraft != null && aiDraft.nonFunctionalRequirements() != null) {
            for (String item : aiDraft.nonFunctionalRequirements()) {
                if (item == null || item.isBlank() || TO_BE_CONFIRMED.equalsIgnoreCase(item.trim())) {
                    continue;
                }
                String trimmed = item.trim();
                if (containsUngroundedVendor(trimmed, groundingText)) {
                    continue;
                }
                String lower = trimmed.toLowerCase(Locale.ROOT);
                boolean containsSubjective = VAGUE_UX_TERMS.stream().anyMatch(lower::contains);
                boolean hasConcreteMeasure = MEASURABLE_ACCEPTANCE_PATTERN.matcher(lower).find();
                if (containsSubjective && !hasConcreteMeasure && !lower.contains("to be confirmed") && !lower.contains("unclear")) {
                    result.add(trimmed + " (Subjective preference; measurable criteria: To be confirmed.)");
                } else {
                    result.add(trimmed);
                }
            }
        }
        if (result.isEmpty() && !unclearRequirements.isEmpty()) {
            for (String u : unclearRequirements) {
                String lower = u.toLowerCase(Locale.ROOT);
                if (VAGUE_UX_TERMS.stream().anyMatch(lower::contains)) {
                    result.add(u);
                }
            }
        }
        return result.isEmpty() ? List.of(TO_BE_CONFIRMED) : result;
    }

    private List<String> filterConfirmedAndUngroundedAssumptions(
        List<String> draftAssumptions,
        List<VerifiedRequirement> verifiedConfirmed,
        String groundingText
    ) {
        if (draftAssumptions == null || draftAssumptions.isEmpty()) {
            return List.of("None identified beyond unresolved items.");
        }
        boolean hasPlatformSignalInSource = groundingText.contains("website") || groundingText.contains("web app")
            || groundingText.contains("android") || groundingText.contains("ios")
            || groundingText.contains("mobile") || groundingText.contains("api");

        List<String> filtered = new ArrayList<>();
        for (String assumption : draftAssumptions) {
            if (assumption == null || assumption.isBlank() || TO_BE_CONFIRMED.equalsIgnoreCase(assumption.trim())) {
                continue;
            }
            String trimmed = assumption.trim();
            if (containsUngroundedVendor(trimmed, groundingText)) {
                continue;
            }
            String lower = trimmed.toLowerCase(Locale.ROOT);
            if (!hasPlatformSignalInSource && (lower.contains("web-based") || lower.contains("mobile app")
                || lower.contains("android") || lower.contains("ios") || lower.contains("rest api"))) {
                continue;
            }
            boolean restatesConfirmedFact = verifiedConfirmed.stream().anyMatch(conf -> {
                String confLower = conf.requirement().toLowerCase(Locale.ROOT);
                String assumptionLower = trimmed.toLowerCase(Locale.ROOT);
                if (confLower.contains("android") && assumptionLower.contains("android")
                    && (assumptionLower.contains("strictly android") || assumptionLower.contains("platform is android")
                    || assumptionLower.contains("targeted at android") || assumptionLower.contains("targets modern android"))) {
                    return true;
                }
                if (confLower.contains("ios") && assumptionLower.contains("ios")
                    && (assumptionLower.contains("strictly ios") || assumptionLower.contains("platform is ios"))) {
                    return true;
                }
                return tokenOverlapRatio(conf.requirement(), trimmed) >= 0.65;
            });
            if (!restatesConfirmedFact) {
                filtered.add(trimmed);
            }
        }
        return filtered.isEmpty() ? List.of("None identified beyond unresolved items.") : filtered;
    }

    private String groundTargetUsers(String rawTargetUsers, String groundingText) {
        if (rawTargetUsers == null || rawTargetUsers.isBlank()
            || TO_BE_CONFIRMED.equalsIgnoreCase(rawTargetUsers.trim())) {
            return TO_BE_CONFIRMED;
        }
        String trimmed = rawTargetUsers.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        boolean explicitlyMentionedInSource = AUDIENCE_NOUNS.stream()
            .anyMatch(noun -> lower.contains(noun) && groundingText.contains(noun));
        if (!explicitlyMentionedInSource) {
            return TO_BE_CONFIRMED;
        }
        if (!lower.contains("to be confirmed") && !lower.contains("proposed") && !lower.contains("general")) {
            return trimmed + " (Audience specifics to be confirmed.)";
        }
        return trimmed;
    }

    private List<String> groundDependencies(List<String> draftDependencies, String groundingText) {
        if (draftDependencies == null || draftDependencies.isEmpty()) {
            return List.of(TO_BE_CONFIRMED);
        }
        List<String> valid = new ArrayList<>();
        for (String dep : draftDependencies) {
            if (dep == null || dep.isBlank() || TO_BE_CONFIRMED.equalsIgnoreCase(dep.trim())) {
                continue;
            }
            String trimmed = dep.trim();
            if (containsUngroundedVendor(trimmed, groundingText)) {
                continue;
            }
            if (isDependencySupportedInRequest(trimmed.toLowerCase(Locale.ROOT), groundingText)) {
                valid.add(trimmed);
            }
        }
        return valid.isEmpty() ? List.of(TO_BE_CONFIRMED) : valid;
    }

    private boolean isDependencySupportedInRequest(String depLower, String groundingText) {
        if (depLower.contains("payment") && (groundingText.contains("pay") || groundingText.contains("checkout") || groundingText.contains("purchase"))) {
            return true;
        }
        if ((depLower.contains("email") || depLower.contains("notification"))
            && (groundingText.contains("email") || groundingText.contains("reminder") || groundingText.contains("notification") || groundingText.contains("confirmation"))) {
            return true;
        }
        return isItemSupportedInGroundingText(depLower, groundingText);
    }

    private String groundAcceptanceCriteria(String draftCriteria, String groundingText) {
        if (draftCriteria == null || draftCriteria.isBlank() || TO_BE_CONFIRMED.equalsIgnoreCase(draftCriteria.trim())) {
            return TO_BE_CONFIRMED;
        }
        if (!MEASURABLE_ACCEPTANCE_PATTERN.matcher(groundingText).find()) {
            return TO_BE_CONFIRMED;
        }
        return draftCriteria.trim();
    }

    private String groundTimeline(String draftTimeline, String groundingText) {
        if (draftTimeline == null || draftTimeline.isBlank() || TO_BE_CONFIRMED.equalsIgnoreCase(draftTimeline.trim())) {
            return TO_BE_CONFIRMED;
        }
        if (!EXPLICIT_TIMELINE_PATTERN.matcher(groundingText).find()) {
            return TO_BE_CONFIRMED;
        }
        return draftTimeline.trim();
    }

    private boolean containsUngroundedVendor(String candidateText, String groundingText) {
        String lower = candidateText.toLowerCase(Locale.ROOT);
        for (String vendor : SPECIFIC_TECH_VENDORS) {
            if (lower.contains(vendor) && !groundingText.contains(vendor)) {
                return true;
            }
        }
        return false;
    }

    private boolean isItemSupportedInGroundingText(String text, String groundingText) {
        Set<String> tokens = tokenize(text);
        if (tokens.isEmpty() || groundingText.isBlank()) {
            return false;
        }
        long hits = tokens.stream().filter(groundingText::contains).count();
        return hits >= 1;
    }

    private String buildGroundingText(String rawText, List<VerifiedRequirement> requirements) {
        StringBuilder sb = new StringBuilder();
        if (rawText != null) {
            sb.append(rawText.toLowerCase(Locale.ROOT)).append(' ');
        }
        if (requirements != null) {
            for (VerifiedRequirement r : requirements) {
                if (r.classification() != RequirementClassification.MISSING && isTrusted(r)
                    && r.sourceEvidence() != null && r.sourceEvidence().sourceQuote() != null) {
                    sb.append(r.sourceEvidence().sourceQuote().toLowerCase(Locale.ROOT)).append(' ');
                }
            }
        }
        return sb.toString();
    }

    private List<String> buildOpenDecisions(
        List<VerifiedRequirement> requirements,
        List<MissingChecklistItem> missingChecklist,
        List<VerifiedRequirement> verifiedConfirmed
    ) {
        List<String> openDecisions = new ArrayList<>();
        requirements.stream()
            .filter(r -> r.classification() != RequirementClassification.CONFIRMED || !isTrusted(r))
            .map(r -> r.requirement() + " — " + TO_BE_CONFIRMED)
            .forEach(openDecisions::add);

        for (MissingChecklistItem missing : missingChecklist) {
            boolean duplicatesConfirmed = verifiedConfirmed.stream()
                .anyMatch(c -> tokenOverlapRatio(c.requirement(), missing.topic()) >= 0.65);
            String entry = missing.topic() + " — " + TO_BE_CONFIRMED;
            if (!duplicatesConfirmed && !openDecisions.contains(entry)) {
                openDecisions.add(entry);
            }
        }
        return openDecisions;
    }

    private String deriveDeliverableTitle(String requirement) {
        String lower = requirement.trim().toLowerCase(Locale.ROOT);
        if (isPlatformConstraintText(requirement)) {
            if (lower.contains("android") && !lower.contains("ios")) {
                return "Android Application Foundation";
            }
            if (lower.contains("ios") && !lower.contains("android")) {
                return "iOS Application Foundation";
            }
        }
        String cleaned = requirement.trim().replaceAll("\\.$", "");
        cleaned = cleaned.replaceFirst("^(?i)(users? should be able to|customers? should be able to|admins? should be able to|the application should|build an?|create a|provide a)\\s+", "");
        if (cleaned.isEmpty()) {
            return requirement.trim();
        }
        return Character.toUpperCase(cleaned.charAt(0)) + cleaned.substring(1);
    }

    private String findMatchingQuestion(String requirementText, List<PrioritisedQuestion> questions) {
        if (questions == null || questions.isEmpty()) {
            return null;
        }
        String reqLower = requirementText.toLowerCase(Locale.ROOT);
        PrioritisedQuestion best = null;
        double bestScore = 0.34;
        for (PrioritisedQuestion q : questions) {
            double score = tokenOverlapRatio(reqLower, q.question() + " " + safe(q.relatedRequirement()));
            if (score > bestScore) {
                bestScore = score;
                best = q;
            }
        }
        return best != null ? best.question() : null;
    }

    private boolean isTrusted(VerifiedRequirement req) {
        VerificationStatus status = req.sourceEvidence().verificationStatus();
        return status == VerificationStatus.VERIFIED || status == VerificationStatus.POSITION_CORRECTED;
    }

    private double tokenOverlapRatio(String a, String b) {
        Set<String> tokensA = tokenize(a);
        Set<String> tokensB = tokenize(b);
        if (tokensA.isEmpty() || tokensB.isEmpty()) {
            return 0.0;
        }
        long overlap = tokensA.stream().filter(tokensB::contains).count();
        return (double) overlap / Math.min(tokensA.size(), tokensB.size());
    }

    private static final Set<String> GROUNDING_STOP_WORDS = Set.of(
        "and", "the", "for", "with", "that", "this", "from", "into", "are", "was", "will",
        "can", "may", "should", "must", "who", "use", "using", "app", "application",
        "website", "system", "users", "user", "data", "all", "not", "only", "new", "via"
    );

    private Set<String> tokenize(String text) {
        if (text == null) {
            return Set.of();
        }
        return Arrays.stream(text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim().split("\\s+"))
            .filter(t -> t.length() >= 3 && !GROUNDING_STOP_WORDS.contains(t))
            .collect(Collectors.toSet());
    }

    private String nonBlankOrDefault(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim();
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }
}

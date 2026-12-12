package com.briefready.backend.service;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.SemanticCategory;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.AiExtractionResult.AiDraftBrief;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumSet;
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

    private static final Pattern EXPLICIT_OS_OR_STACK_PATTERN = Pattern.compile(
        "\\b(?:android|ios|iphone|ipad|windows|macos|linux|java|spring(?:\\s+boot)?|react(?:\\s+native)?|angular|vue|next\\.?js|node\\.?js|python|django|flask|kotlin|swift|flutter|typescript|\\.net|golang|rust|php|laravel|ruby|rails|tailwind|postgres(?:ql)?|mysql|mongodb|redis|sqlite|dynamodb|firebase|supabase|aws|azure|gcp|vercel|netlify|heroku|render|koyeb|docker|kubernetes|self[- ]hosted|chrome|safari|firefox|edge|wcag|oauth2?|jwt|sso|saml|stripe|paypal|razorpay|square|adyen|braintree|twilio|sendgrid|mailgun|postmark|openapi|swagger|graphql|grpc|websocket)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern PRODUCT_DELIVERABLE_NOUN_PATTERN = Pattern.compile(
        "\\b(?:websites?|web\\s*sites?|web\\s*app(?:lication)?s?|mobile\\s+websites?|mobile\\s+web\\s*sites?|mobile\\s+sites?|e-commerce\\s+(?:web)?sites?|ecommerce\\s+(?:web)?sites?|web\\s+platform|mobile\\s+app(?:lication)?s?|mobile\\s+platform|cross-platform\\s+apps?|rest\\s+apis?|graphql\\s+apis?|backend\\s+(?:service|api)|api\\s+service|landing\\s+pages?|applications?|platforms?)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern TIMELINE_MODIFIER_PATTERN = Pattern.compile(
        "\\b(?:quickly|quick(?:\\s+delivery|\\s+turnaround)?|fast(?:\\s+delivery)?|asap|urgent|urgently|soon|timely|deadline|timeline|timeframe|schedule|milestones?)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern NON_DELIVERABLE_METADATA_PATTERN = Pattern.compile(
        "\\b(?:budget|cost|pricing|target\\s+(?:users|audience)|intended\\s+(?:users|audience)|for\\s+(?:students|customers|patients|employees|admins))\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern AUDIENCE_ONLY_REQUIREMENT_PATTERN = Pattern.compile(
        "^(?:target\\s+(?:audience|users)|intended\\s+(?:audience|users)|audience|users|for)\\b.*",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern RESPONSIBILITY_PATTERN = Pattern.compile(
        "\\b(?:client\\s+will\\s+provide|copy\\s+supplied|assets\\s+provided|content\\s+ownership|dependency|dependencies|third-party\\s+service)\\b",
        Pattern.CASE_INSENSITIVE
    );

    private static final Set<String> FUNCTIONAL_ACTION_TERMS = Set.of(
        "track", "monitor", "record", "log ", "view", "browse", "search", "filter",
        "purchase", "buy", "checkout", "pay", "payment", "cart", "order", "ordering", "manage", "edit",
        "delete", "update", "upload", "download", "send", "receive", "notify",
        "notification", "reminder", "alert", "report", "sync", "authenticate",
        "login", "register", "registration", "borrow", "return", "book", "booking", "schedule",
        "reservation", "reservations", "reserve", "menu", "dashboard", "email", "export",
        "users can", "users should", "customers can", "customers should", "administrators should",
        "allow users", "allow customers"
    );

    private static final Set<String> VAGUE_DESIGN_AND_UX_TERMS = Set.of(
        "clean and simple", "clean", "simple", "modern", "user-friendly", "user friendly",
        "smoothly", "responsive", "responsiveness", "mobile-first", "mobile first", "mobile-friendly",
        "mobile friendly", "mobile optimization", "mobile optimisation",
        "powerful", "attractive", "easy to use", "simultaneously", "aesthetic", "visual", "branding"
    );

    private static final Set<String> BUSINESS_DOMAIN_NOUNS = Set.of(
        "cafe", "cafes", "coffee shop", "coffee house", "bakery", "bakeries",
        "restaurant", "restaurants", "bistro", "diner", "pizzeria", "salon", "spa",
        "gym", "fitness studio", "dental clinic", "clinic", "clinics",
        "photography business", "boutique", "bookstore", "hotel", "pharmacy",
        "agency", "real estate", "business", "company", "brand", "shop", "store"
    );

    private static final Pattern BUSINESS_CONTEXT_PREFIX_PATTERN = Pattern.compile(
        "^(?:business\\s*(?:context|domain|type|industry)?|industry|domain|company|venue|for(?:\\s+a|\\s+the)?)\\s*[:\\-\\s]+(.+)$",
        Pattern.CASE_INSENSITIVE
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
        "members", "member", "subscribers", "shoppers", "employees", "visitors",
        "clients", "vendors", "developers", "doctors", "teams"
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

        List<String> missingInformation = buildDeduplicatedMissingInformation(requirements, missingChecklist);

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
        String objective = buildProjectObjective(
            aiDraft != null ? aiDraft.projectObjective() : null,
            verifiedConfirmed,
            executiveSummary
        );
        String targetUsers = groundTargetUsers(
            aiDraft != null ? aiDraft.targetUsers() : null,
            verifiedConfirmed,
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
            groundingText,
            requirements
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

    public SemanticCategory classifySemanticCategory(VerifiedRequirement req) {
        if (req == null) {
            return SemanticCategory.MISSING_DECISION;
        }
        if (req.classification() == RequirementClassification.MISSING) {
            return SemanticCategory.MISSING_DECISION;
        }
        String text = req.requirement() != null ? req.requirement().trim() : "";
        String lower = text.toLowerCase(Locale.ROOT);
        if (isAudienceOnlyRequirement(text)) {
            return SemanticCategory.TARGET_AUDIENCE;
        }
        if (isBusinessContextRequirement(text, req.semanticCategory())) {
            return SemanticCategory.BUSINESS_CONTEXT;
        }
        if (TIMELINE_MODIFIER_PATTERN.matcher(lower).find() && !hasFunctionalAction(lower)) {
            return SemanticCategory.TIMELINE_REQUIREMENT;
        }
        if (VAGUE_DESIGN_AND_UX_TERMS.stream().anyMatch(lower::contains)
            && !PRODUCT_DELIVERABLE_NOUN_PATTERN.matcher(lower).find()
            && !hasFunctionalAction(lower)) {
            return SemanticCategory.DESIGN_REQUIREMENT;
        }
        if (RESPONSIBILITY_PATTERN.matcher(lower).find()) {
            return SemanticCategory.RESPONSIBILITY_DEPENDENCY;
        }
        if (isPlatformConstraintText(text)) {
            return SemanticCategory.TECHNICAL_CONSTRAINT;
        }
        if (isGenericObjectiveOrDeliverableOnly(text)) {
            return SemanticCategory.PRIMARY_PROJECT_DELIVERABLE;
        }
        if (hasFunctionalAction(lower)) {
            return SemanticCategory.FUNCTIONAL_REQUIREMENT;
        }
        if (req.semanticCategory() != null) {
            return req.semanticCategory();
        }
        return PRODUCT_DELIVERABLE_NOUN_PATTERN.matcher(lower).find()
            ? SemanticCategory.PRIMARY_PROJECT_DELIVERABLE
            : SemanticCategory.FUNCTIONAL_REQUIREMENT;
    }

    public List<DeliverableItem> buildDeliverablesChecklistFromRequirements(
        AiDraftBrief aiDraft,
        List<VerifiedRequirement> requirements,
        List<PrioritisedQuestion> questions
    ) {
        List<VerifiedRequirement> trustedConfirmed = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.CONFIRMED && isTrusted(r))
            .toList();

        List<VerifiedRequirement> primaryDeliverables = new ArrayList<>();
        List<String> confirmedFunctionalCapabilities = new ArrayList<>();

        for (VerifiedRequirement req : trustedConfirmed) {
            SemanticCategory category = classifySemanticCategory(req);
            if (category == SemanticCategory.TARGET_AUDIENCE
                || category == SemanticCategory.BUSINESS_CONTEXT
                || category == SemanticCategory.TIMELINE_REQUIREMENT
                || category == SemanticCategory.DESIGN_REQUIREMENT
                || category == SemanticCategory.RESPONSIBILITY_DEPENDENCY
                || isNonDeliverableExpectationText(req.requirement())) {
                continue;
            }
            if (category == SemanticCategory.PRIMARY_PROJECT_DELIVERABLE || isPlatformApplicationFoundation(req.requirement())) {
                primaryDeliverables.add(req);
            } else if (category == SemanticCategory.FUNCTIONAL_REQUIREMENT) {
                confirmedFunctionalCapabilities.add(req.requirement().trim());
            }
        }

        List<DeliverableItem> items = new ArrayList<>();
        Set<String> seenNormalizedTitles = new LinkedHashSet<>();
        int idx = 1;

        List<VerifiedRequirement> deliverableSources = !primaryDeliverables.isEmpty()
            ? primaryDeliverables
            : trustedConfirmed.stream()
                .filter(r -> classifySemanticCategory(r) == SemanticCategory.FUNCTIONAL_REQUIREMENT)
                .toList();

        for (int i = 0; i < deliverableSources.size(); i++) {
            VerifiedRequirement req = deliverableSources.get(i);
            String title = deriveDeliverableTitle(req.requirement());
            String normTitle = title.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim();
            if (!seenNormalizedTitles.add(normTitle)) {
                continue;
            }
            String quote = req.sourceEvidence().sourceQuote();
            String source = quote != null
                ? "Confirmed primary deliverable: \"" + quote + "\""
                : "Confirmed requirement: " + req.requirement();
            String clarification = findMatchingQuestion(req.requirement(), questions);
            List<String> attachedFeatures = (!primaryDeliverables.isEmpty() && items.isEmpty())
                ? List.copyOf(confirmedFunctionalCapabilities)
                : List.of();

            items.add(new DeliverableItem(
                "del-" + (idx++),
                title,
                req.requirement(),
                source,
                STATUS_CONFIRMED,
                clarification,
                false,
                attachedFeatures
            ));
        }

        if (items.isEmpty() && aiDraft != null && aiDraft.deliverables() != null) {
            String groundingText = buildGroundingText("", requirements);
            for (String draft : aiDraft.deliverables()) {
                if (draft != null && !draft.isBlank() && !TO_BE_CONFIRMED.equalsIgnoreCase(draft.trim())
                    && !containsUngroundedVendor(draft, groundingText)
                    && !isNonDeliverableExpectationText(draft)
                    && !isAudienceOnlyRequirement(draft)
                    && !isBusinessContextRequirement(draft, null)) {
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

    private boolean isPlatformApplicationFoundation(String text) {
        if (text == null || text.isBlank()) {
            return false;
        }
        String lower = text.trim().toLowerCase(Locale.ROOT);
        return (lower.contains("android") || lower.contains("ios"))
            && PRODUCT_DELIVERABLE_NOUN_PATTERN.matcher(lower).find()
            && !hasFunctionalAction(lower);
    }

    private boolean isNonDeliverableExpectationText(String text) {
        if (text == null || text.isBlank()) {
            return true;
        }
        if (isAudienceOnlyRequirement(text)) {
            return true;
        }
        String lower = text.trim().toLowerCase(Locale.ROOT);
        if (NON_DELIVERABLE_METADATA_PATTERN.matcher(lower).find()
            && !PRODUCT_DELIVERABLE_NOUN_PATTERN.matcher(lower).find()) {
            return true;
        }
        if (TIMELINE_MODIFIER_PATTERN.matcher(lower).find()
            && !hasFunctionalAction(lower)) {
            return true;
        }
        boolean hasDesignTerm = VAGUE_DESIGN_AND_UX_TERMS.stream().anyMatch(lower::contains);
        return hasDesignTerm && !PRODUCT_DELIVERABLE_NOUN_PATTERN.matcher(lower).find() && !hasFunctionalAction(lower);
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
                if (isGenericObjectiveOrDeliverableOnly(trimmed) || isNonDeliverableExpectationText(trimmed)) {
                    continue;
                }
                // Keep AI technical constraint only when supported by grounding text AND explicitly technical
                if (!isItemSupportedInGroundingText(trimmed, groundingText)
                    || !EXPLICIT_OS_OR_STACK_PATTERN.matcher(trimmed).find()) {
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
            SemanticCategory category = classifySemanticCategory(req);
            if (category == SemanticCategory.FUNCTIONAL_REQUIREMENT
                && !isPlatformConstraint(req)
                && !isGenericObjectiveOrDeliverableOnly(req.requirement())
                && !isAudienceOnlyRequirement(req.requirement())
                && !isBusinessContextRequirement(req.requirement(), req.semanticCategory())) {
                result.add(req.requirement());
            }
        }
        return result.isEmpty() ? List.of(TO_BE_CONFIRMED) : new ArrayList<>(result);
    }

    private boolean isBusinessContextRequirement(String text, SemanticCategory explicitCategory) {
        if (text == null || text.isBlank()) {
            return false;
        }
        String trimmed = text.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT).replaceAll("\\.$", "").trim();
        if (PRODUCT_DELIVERABLE_NOUN_PATTERN.matcher(lower).find()
            || hasFunctionalAction(lower)
            || EXPLICIT_OS_OR_STACK_PATTERN.matcher(lower).find()) {
            return false;
        }
        if (explicitCategory == SemanticCategory.BUSINESS_CONTEXT) {
            return true;
        }
        if (BUSINESS_DOMAIN_NOUNS.contains(lower)) {
            return true;
        }
        var m = BUSINESS_CONTEXT_PREFIX_PATTERN.matcher(lower);
        if (m.matches()) {
            String remainder = m.group(1).trim();
            if (BUSINESS_DOMAIN_NOUNS.contains(remainder)
                || (!hasFunctionalAction(remainder) && !PRODUCT_DELIVERABLE_NOUN_PATTERN.matcher(remainder).find())) {
                return true;
            }
        }
        return false;
    }

    private boolean isAudienceOnlyRequirement(String text) {
        if (text == null || text.isBlank()) {
            return false;
        }
        String lower = text.trim().toLowerCase(Locale.ROOT).replaceAll("\\.$", "").trim();
        if (AUDIENCE_NOUNS.contains(lower)) {
            return true;
        }
        String strippedPrefix = lower.replaceFirst("^(?:target\\s+(?:audience|users)|intended\\s+(?:audience|users)|audience|users)\\s*[:\\-]\\s*", "");
        if (AUDIENCE_NOUNS.contains(strippedPrefix)) {
            return true;
        }
        return AUDIENCE_ONLY_REQUIREMENT_PATTERN.matcher(lower).find() && !hasFunctionalAction(lower);
    }

    /**
     * Identifies requirements that specify an explicit technical constraint (target OS such as
     * Android/iOS, framework, language, database, or hosting) without describing user-facing
     * functional behaviour. Generic product deliverables like "Build a website" or
     * "Mobile application" are excluded because they express project objectives, not technical constraints.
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
        if (!EXPLICIT_OS_OR_STACK_PATTERN.matcher(lower).find()) {
            return false;
        }
        return !hasFunctionalAction(lower);
    }

    private boolean isGenericObjectiveOrDeliverableOnly(String text) {
        if (text == null || text.isBlank()) {
            return false;
        }
        String lower = text.trim().toLowerCase(Locale.ROOT);
        return PRODUCT_DELIVERABLE_NOUN_PATTERN.matcher(lower).find()
            && !EXPLICIT_OS_OR_STACK_PATTERN.matcher(lower).find()
            && !hasFunctionalAction(lower);
    }

    private boolean hasFunctionalAction(String lower) {
        return FUNCTIONAL_ACTION_TERMS.stream().anyMatch(lower::contains);
    }

    private String buildProjectObjective(
        String draftObjective,
        List<VerifiedRequirement> verifiedConfirmed,
        String executiveSummary
    ) {
        if (draftObjective != null && !draftObjective.isBlank() && !TO_BE_CONFIRMED.equalsIgnoreCase(draftObjective.trim())) {
            String trimmed = draftObjective.trim();
            String cleaned = trimmed.replaceAll("\\s+(?:modern|quickly|fast)\\.?$", ".").trim();
            if (!TIMELINE_MODIFIER_PATTERN.matcher(cleaned).find()
                && !VAGUE_DESIGN_AND_UX_TERMS.stream().anyMatch(cleaned.toLowerCase(Locale.ROOT)::contains)
                && !isBusinessContextRequirement(cleaned, null)) {
                return cleaned;
            }
        }
        for (VerifiedRequirement req : verifiedConfirmed) {
            SemanticCategory cat = classifySemanticCategory(req);
            if (cat == SemanticCategory.PRIMARY_PROJECT_DELIVERABLE
                || isGenericObjectiveOrDeliverableOnly(req.requirement())
                || EXPLICIT_OS_OR_STACK_PATTERN.matcher(req.requirement()).find()) {
                return req.requirement().endsWith(".") ? req.requirement() : req.requirement() + ".";
            }
        }
        for (VerifiedRequirement req : verifiedConfirmed) {
            if (classifySemanticCategory(req) != SemanticCategory.BUSINESS_CONTEXT) {
                return req.requirement().endsWith(".") ? req.requirement() : req.requirement() + ".";
            }
        }
        return nonBlankOrDefault(draftObjective, nonBlankOrDefault(executiveSummary, TO_BE_CONFIRMED));
    }

    private List<String> buildNonFunctionalRequirements(
        AiDraftBrief aiDraft,
        List<String> unclearRequirements,
        String groundingText
    ) {
        Set<String> result = new LinkedHashSet<>();
        boolean hasUnclearDesignExpectation = false;

        if (aiDraft != null && aiDraft.nonFunctionalRequirements() != null) {
            for (String item : aiDraft.nonFunctionalRequirements()) {
                if (item == null || item.isBlank() || TO_BE_CONFIRMED.equalsIgnoreCase(item.trim())) {
                    continue;
                }
                String trimmed = item.trim();
                String lower = trimmed.toLowerCase(Locale.ROOT);
                if (containsUngroundedVendor(trimmed, groundingText) || TIMELINE_MODIFIER_PATTERN.matcher(lower).find()) {
                    continue;
                }
                boolean containsSubjective = VAGUE_DESIGN_AND_UX_TERMS.stream().anyMatch(lower::contains);
                boolean hasConcreteMeasure = MEASURABLE_ACCEPTANCE_PATTERN.matcher(lower).find();
                if (containsSubjective && !hasConcreteMeasure) {
                    hasUnclearDesignExpectation = true;
                    if (lower.contains("modern")) {
                        result.add("Modern design is unclear.");
                    } else if (!lower.contains("to be confirmed") && !lower.contains("unclear")) {
                        result.add(trimmed + " (Unclear — measurable visual/quality criteria: To be confirmed.)");
                    } else {
                        result.add(trimmed);
                    }
                } else {
                    result.add(trimmed);
                }
            }
        }
        if (result.isEmpty() && !unclearRequirements.isEmpty()) {
            for (String u : unclearRequirements) {
                String lower = u.toLowerCase(Locale.ROOT);
                if (!TIMELINE_MODIFIER_PATTERN.matcher(lower).find()
                    && VAGUE_DESIGN_AND_UX_TERMS.stream().anyMatch(lower::contains)) {
                    hasUnclearDesignExpectation = true;
                    if (lower.contains("modern")) {
                        result.add("Modern design is unclear.");
                    } else {
                        result.add(u);
                    }
                }
            }
        }
        if (hasUnclearDesignExpectation) {
            result.add("Specific visual standards and references are To be confirmed.");
        }
        return result.isEmpty() ? List.of(TO_BE_CONFIRMED) : new ArrayList<>(result);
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

    private String groundTargetUsers(
        String rawTargetUsers,
        List<VerifiedRequirement> verifiedConfirmed,
        String groundingText
    ) {
        for (VerifiedRequirement req : verifiedConfirmed) {
            if (classifySemanticCategory(req) == SemanticCategory.TARGET_AUDIENCE
                && !isBusinessContextRequirement(req.requirement(), null)) {
                return req.requirement().trim();
            }
        }
        if (rawTargetUsers == null || rawTargetUsers.isBlank()
            || TO_BE_CONFIRMED.equalsIgnoreCase(rawTargetUsers.trim())) {
            return TO_BE_CONFIRMED;
        }
        String trimmed = rawTargetUsers.trim();
        if (isBusinessContextRequirement(trimmed, null)) {
            return TO_BE_CONFIRMED;
        }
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

    private String groundTimeline(
        String draftTimeline,
        String groundingText,
        List<VerifiedRequirement> requirements
    ) {
        boolean hasExplicitDate = EXPLICIT_TIMELINE_PATTERN.matcher(groundingText).find();
        if (hasExplicitDate && draftTimeline != null && !draftTimeline.isBlank() && !TO_BE_CONFIRMED.equalsIgnoreCase(draftTimeline.trim())) {
            return draftTimeline.trim();
        }
        boolean hasUnclearSpeedExpectation = requirements != null && requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.UNCLEAR)
            .anyMatch(r -> TIMELINE_MODIFIER_PATTERN.matcher(
                (r.requirement() + " " + safe(r.sourceEvidence() != null ? r.sourceEvidence().sourceQuote() : "")).toLowerCase(Locale.ROOT)
            ).find());
        if (hasUnclearSpeedExpectation) {
            boolean mentionsQuick = requirements.stream()
                .filter(r -> r.classification() == RequirementClassification.UNCLEAR)
                .anyMatch(r -> (r.requirement() + " " + safe(r.sourceEvidence() != null ? r.sourceEvidence().sourceQuote() : ""))
                    .toLowerCase(Locale.ROOT).contains("quick"));
            return mentionsQuick
                ? "The client requested quick delivery; actual deadline and delivery milestones are To be confirmed."
                : "The client stated an unmeasured delivery timeframe; actual deadline and delivery milestones are To be confirmed.";
        }
        return TO_BE_CONFIRMED;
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

    private List<String> buildDeduplicatedMissingInformation(
        List<VerifiedRequirement> requirements,
        List<MissingChecklistItem> missingChecklist
    ) {
        List<String> result = new ArrayList<>();
        Set<CanonicalDecisionTopic> coveredTopics = EnumSet.noneOf(CanonicalDecisionTopic.class);

        if (missingChecklist != null) {
            for (MissingChecklistItem item : missingChecklist) {
                CanonicalDecisionTopic topic = CanonicalDecisionTopic.classify(item.topic());
                if (topic != CanonicalDecisionTopic.OTHER) {
                    coveredTopics.add(topic);
                }
                if (!result.contains(item.topic())) {
                    result.add(item.topic());
                }
            }
        }

        if (requirements != null) {
            for (VerifiedRequirement req : requirements) {
                if (req.classification() != RequirementClassification.MISSING) {
                    continue;
                }
                CanonicalDecisionTopic topic = CanonicalDecisionTopic.classify(req.requirement());
                if (topic != CanonicalDecisionTopic.OTHER && !coveredTopics.add(topic)) {
                    continue;
                }
                boolean nearDuplicate = result.stream().anyMatch(existing -> tokenOverlapRatio(existing, req.requirement()) >= 0.75);
                if (!nearDuplicate && !result.contains(req.requirement())) {
                    result.add(req.requirement());
                }
            }
        }
        return result;
    }

    private List<String> buildOpenDecisions(
        List<VerifiedRequirement> requirements,
        List<MissingChecklistItem> missingChecklist,
        List<VerifiedRequirement> verifiedConfirmed
    ) {
        List<String> openDecisions = new ArrayList<>();
        Set<CanonicalDecisionTopic> coveredMissingTopics = EnumSet.noneOf(CanonicalDecisionTopic.class);

        if (requirements != null) {
            requirements.stream()
                .filter(r -> r.classification() == RequirementClassification.UNCLEAR || !isTrusted(r))
                .filter(r -> r.classification() != RequirementClassification.MISSING)
                .map(r -> r.requirement() + " — " + TO_BE_CONFIRMED)
                .filter(entry -> !openDecisions.contains(entry))
                .forEach(openDecisions::add);
        }

        if (missingChecklist != null) {
            for (MissingChecklistItem missing : missingChecklist) {
                boolean duplicatesConfirmed = verifiedConfirmed.stream()
                    .anyMatch(c -> tokenOverlapRatio(c.requirement(), missing.topic()) >= 0.65);
                CanonicalDecisionTopic topic = CanonicalDecisionTopic.classify(missing.topic());
                if (topic != CanonicalDecisionTopic.OTHER) {
                    coveredMissingTopics.add(topic);
                }
                String entry = missing.topic() + " — " + TO_BE_CONFIRMED;
                if (!duplicatesConfirmed && !openDecisions.contains(entry)) {
                    openDecisions.add(entry);
                }
            }
        }

        if (requirements != null) {
            for (VerifiedRequirement req : requirements) {
                if (req.classification() != RequirementClassification.MISSING) {
                    continue;
                }
                CanonicalDecisionTopic topic = CanonicalDecisionTopic.classify(req.requirement());
                if (topic != CanonicalDecisionTopic.OTHER && !coveredMissingTopics.add(topic)) {
                    continue;
                }
                String entry = req.requirement() + " — " + TO_BE_CONFIRMED;
                if (!openDecisions.contains(entry)) {
                    openDecisions.add(entry);
                }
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
        cleaned = cleaned.replaceFirst(
            "^(?i)(users? should be able to|customers? should be able to|admins? should be able to|the application should|develop an?|build an?|create an?|provide an?)\\s+",
            ""
        );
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

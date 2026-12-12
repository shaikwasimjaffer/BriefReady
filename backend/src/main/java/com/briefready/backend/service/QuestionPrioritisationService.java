package com.briefready.backend.service;

import com.briefready.backend.domain.DecisionCategory;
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
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Deterministic, impact-based clarification question prioritisation and semantic
 * deduplication service using CanonicalDecisionTopic. Splits compound AI questions
 * that merge unrelated decisions, consolidates semantically overlapping questions for
 * the same decision, preserves distinct topics, treats basic website authentication as
 * conditional when no private/account context is present, and keeps within the 8-item cap.
 */
@Service
public class QuestionPrioritisationService {

    static final int MAX_QUESTIONS = 8;

    private static final Pattern AUDIENCE_CONFIRMED_PATTERN = Pattern.compile(
        "\\b(?:customers?|patients?|students?|teachers?|employees?|members?|subscribers?|shoppers?|buyers?|sellers?|visitors?|clients?|admins?|administrators?|photographers?|doctors?|developers?)\\b"
    );

    private static final Map<CanonicalDecisionTopic, String> NATURAL_TOPIC_QUESTIONS = Map.ofEntries(
        Map.entry(CanonicalDecisionTopic.CORE_FEATURES_PAGES, "What core pages, features, and primary user actions should be included?"),
        Map.entry(CanonicalDecisionTopic.PROJECT_TYPE_SCOPE, "What specific type of software (web app, mobile app, or backend API) and core scope are required?"),
        Map.entry(CanonicalDecisionTopic.TIMELINE_DELIVERY, "What is your target delivery date, and are there any required delivery milestones?"),
        Map.entry(CanonicalDecisionTopic.TARGET_AUDIENCE, "Who is the intended audience for this product, and what should they be able to accomplish?"),
        Map.entry(CanonicalDecisionTopic.DESIGN_VISUAL, "What visual references, branding guidelines, or measurable standards define a modern design?"),
        Map.entry(CanonicalDecisionTopic.CONTENT_OWNERSHIP, "Who will supply the website copy, images, and branding assets?"),
        Map.entry(CanonicalDecisionTopic.DYNAMIC_DATA_STORAGE, "Will content or records require database storage or a content management system (CMS)?"),
        Map.entry(CanonicalDecisionTopic.HOSTING_DEPLOYMENT, "Do you have any hosting, domain, or deployment requirements?"),
        Map.entry(CanonicalDecisionTopic.TECH_STACK, "Are there any required programming languages, frameworks, or technology constraints?"),
        Map.entry(CanonicalDecisionTopic.AUTH_MECHANISM, "Will users or administrators need accounts, login, or restricted access, or will content remain public?"),
        Map.entry(CanonicalDecisionTopic.ROLE_PERMISSIONS, "What role-based permission boundaries exist between user types and administrators?"),
        Map.entry(CanonicalDecisionTopic.PAYMENTS_CHECKOUT, "Which payment gateway and currencies should online checkout support?"),
        Map.entry(CanonicalDecisionTopic.NOTIFICATIONS_TRIGGERS, "When should notifications or reminders trigger, and how should preferences and permissions work?"),
        Map.entry(CanonicalDecisionTopic.EMAIL_PROVIDER, "Which email provider or SMTP service should deliver confirmation emails, and who manages DNS verification?"),
        Map.entry(CanonicalDecisionTopic.ACCEPTANCE_CRITERIA, "What criteria, target browsers/devices, or approval checks will determine that the project is complete?"),
        Map.entry(CanonicalDecisionTopic.API_CONTRACTS, "Who will consume this API, and what endpoints and input/output payload schemas are expected?"),
        Map.entry(CanonicalDecisionTopic.PLATFORM_OS, "Which minimum Android/iOS OS versions and device form factors (phones vs. tablets) must be supported?"),
        Map.entry(CanonicalDecisionTopic.OFFLINE_SUPPORT, "Is offline access needed when there is no internet connection, or is online usage sufficient?"),
        Map.entry(CanonicalDecisionTopic.APP_DISTRIBUTION, "Do you want Google Play / App Store publishing included, or only the installable build artifact?"),
        Map.entry(CanonicalDecisionTopic.BUDGET_COMMERCIAL, "What target budget range or commercial constraints apply to this release?")
    );

    private static final Set<String> STOP_WORDS = Set.of(
        "what", "which", "when", "where", "how", "will", "should", "must", "does", "need", "your",
        "with", "that", "this", "from", "into", "have", "specific", "exact", "clearly", "clarify",
        "requirements", "requirement", "regarding", "expectations", "expected", "define", "confirmed",
        "confirm", "client", "project", "website", "application", "service", "system", "users", "user",
        "would", "like", "target", "optional", "please", "daily", "core", "main", "primary"
    );

    private static final Map<String, String> NATURAL_CHECKLIST_QUESTIONS = Map.ofEntries(
        Map.entry("web-pages", "Which core pages, features, and primary user actions should be included in the website?"),
        Map.entry("web-audience", "Who is the intended audience for the website, and what should they be able to accomplish?"),
        Map.entry("web-roles-auth", "Will the website be strictly public, or do users and administrators need accounts, private content, or restricted access?"),
        Map.entry("web-payments", "Which payment gateway and currencies should online checkout support?"),
        Map.entry("web-email-integration", "Which email provider or SMTP service should deliver confirmation emails, and who manages domain DNS verification?"),
        Map.entry("web-content-ownership", "Who will supply the website copy, images, and branding assets?"),
        Map.entry("web-dynamic-storage", "Will dynamic content or records require database storage or a content management system (CMS)?"),
        Map.entry("web-responsive", "Which browsers, viewport sizes, and acceptance criteria will determine that the website is ready for approval?"),
        Map.entry("web-hosting", "Are there any hosting, domain ownership, or deployment requirements?"),
        Map.entry("mobile-platforms", "Which minimum Android/iOS OS versions and device form factors (phones vs. tablets) must be supported?"),
        Map.entry("mobile-screens", "Which core screens and primary user workflows should users navigate through?"),
        Map.entry("mobile-audience", "Who is the intended audience for the mobile app, and are there distinct user roles?"),
        Map.entry("mobile-auth-storage", "Do users need personal accounts and cross-device cloud sync, or is single-device local storage sufficient?"),
        Map.entry("mobile-notifications", "When should notifications or reminders trigger, and how should users configure quiet hours and permissions?"),
        Map.entry("mobile-offline", "Is offline access needed when there is no internet connection, or is online usage sufficient?"),
        Map.entry("mobile-store", "Do you want Google Play / App Store publishing included, or only the installable build artifact?"),
        Map.entry("api-contracts", "Who will consume this API, and what endpoint paths and input/output data schemas are expected?"),
        Map.entry("api-auth", "What authentication mechanism (e.g., JWT, OAuth2, API keys) and role rules should protect the endpoints?"),
        Map.entry("api-data-model", "What database engine, entity schema, and retention constraints should back the data model?"),
        Map.entry("api-reliability", "What error-handling standards, logging depth, or latency SLAs apply under concurrent load?"),
        Map.entry("api-deployment", "Where will the API be hosted (cloud, containers, or source handoff only)?"),
        Map.entry("core-platform-scope", "What specific type of software (web app, mobile app, or backend API) and core features are you aiming to build?"),
        Map.entry("core-users-workflows", "Who are the primary users, and what key tasks should they accomplish?"),
        Map.entry("core-timeline-acceptance", "What is your target delivery date, and what criteria define completion?")
    );

    public List<PrioritisedQuestion> prioritise(
        List<VerifiedRequirement> requirements,
        List<MissingChecklistItem> missingChecklist,
        List<AiCandidateQuestion> aiCandidates
    ) {
        List<VerifiedRequirement> confirmedVerified = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.CONFIRMED
                && isEvidenceTrusted(r.sourceEvidence().verificationStatus()))
            .toList();

        Map<String, PrioritisedQuestion> uniqueByKey = new LinkedHashMap<>();
        Set<CanonicalDecisionTopic> coveredTopics = EnumSet.noneOf(CanonicalDecisionTopic.class);
        int seq = 1;

        List<AiCandidateQuestion> expandedCandidates = splitCompoundCandidates(aiCandidates, requirements);
        for (AiCandidateQuestion candidate : expandedCandidates) {
            if (candidate == null || candidate.question() == null || candidate.question().isBlank()) {
                continue;
            }
            CanonicalDecisionTopic topic = CanonicalDecisionTopic.classify(candidate.question() + " " + safe(candidate.relatedRequirement()));
            if (isAlreadyAnsweredInConfirmed(candidate.question(), candidate.relatedRequirement(), topic, confirmedVerified)) {
                continue;
            }
            if (isSemanticDuplicate(uniqueByKey, coveredTopics, topic, candidate.question() + " " + safe(candidate.relatedRequirement()))) {
                continue;
            }
            List<ImpactDimension> dims = normalizeDimensions(candidate.impactDimensions(), candidate.question());
            DecisionCategory inferredCategory = inferCategory(candidate.question() + " " + safe(candidate.relatedRequirement()), dims);
            QuestionPriority priority = determinePriority(
                candidate.question(),
                candidate.relatedRequirement(),
                dims,
                inferredCategory
            );
            String whyItMatters = nonBlankOrDefault(
                candidate.whyItMatters(),
                "Clarifies scope boundaries before implementation and estimation."
            );
            String impactIfUnanswered = nonBlankOrDefault(
                candidate.impactIfUnanswered(),
                defaultImpactIfUnanswered(dims, priority)
            );
            if (topic != CanonicalDecisionTopic.OTHER) {
                coveredTopics.add(topic);
            }
            uniqueByKey.put(deduplicationKey(candidate.question()), new PrioritisedQuestion(
                "q-" + (seq++),
                candidate.question().trim(),
                priority,
                whyItMatters,
                impactIfUnanswered,
                nonBlankOrDefault(candidate.relatedRequirement(), "Project scope"),
                dims
            ));
        }

        // Cover important deterministic project-type checklist decisions before generic UNCLEAR/MISSING fallbacks
        // so missing decisions (core features, target audience, content ownership, acceptance criteria) get natural client questions.
        for (MissingChecklistItem missing : missingChecklist) {
            String questionText = NATURAL_CHECKLIST_QUESTIONS.getOrDefault(
                missing.id(),
                "How should " + missing.topic().toLowerCase(Locale.ROOT) + " be handled for the first release?"
            );
            CanonicalDecisionTopic topic = CanonicalDecisionTopic.classify(questionText + " " + missing.topic());
            if (isAlreadyAnsweredInConfirmed(questionText, missing.topic(), topic, confirmedVerified)
                || isSemanticDuplicate(uniqueByKey, coveredTopics, topic, missing.topic() + " " + questionText)) {
                continue;
            }
            List<ImpactDimension> dims = normalizeDimensions(missing.relevantDimensions(), missing.topic());
            QuestionPriority priority = determinePriority(
                questionText,
                missing.topic(),
                dims,
                missing.decisionCategory()
            );
            if (topic != CanonicalDecisionTopic.OTHER) {
                coveredTopics.add(topic);
            }
            uniqueByKey.put(deduplicationKey(questionText), new PrioritisedQuestion(
                "q-" + (seq++),
                questionText,
                priority,
                missing.whyItMatters(),
                defaultImpactIfUnanswered(dims, priority),
                missing.relatedRequirement() != null ? missing.relatedRequirement() : missing.topic(),
                dims
            ));
        }

        for (VerifiedRequirement req : requirements) {
            if (req.classification() == RequirementClassification.CONFIRMED
                && isEvidenceTrusted(req.sourceEvidence().verificationStatus())) {
                continue;
            }
            CanonicalDecisionTopic topic = CanonicalDecisionTopic.classify(req.requirement() + " " + safe(req.reason()));
            if (isAlreadyAnsweredInConfirmed(req.requirement(), req.requirement(), topic, confirmedVerified)) {
                continue;
            }
            String questionText = buildQuestionForRequirement(req, topic);
            if (isSemanticDuplicate(uniqueByKey, coveredTopics, topic, req.requirement() + " " + questionText)) {
                continue;
            }
            List<ImpactDimension> dims = inferDimensions(req.requirement() + " " + safe(req.reason()), topic);
            DecisionCategory category = inferCategory(req.requirement() + " " + safe(req.reason()), dims);
            QuestionPriority priority = determinePriority(questionText, req.requirement(), dims, category);
            if (topic != CanonicalDecisionTopic.OTHER) {
                coveredTopics.add(topic);
            }
            uniqueByKey.put(deduplicationKey(questionText), new PrioritisedQuestion(
                "q-" + (seq++),
                questionText,
                priority,
                nonBlankOrDefault(req.reason(), "Turns an unclear or missing item into a measurable decision."),
                defaultImpactIfUnanswered(dims, priority),
                req.requirement(),
                dims
            ));
        }

        return selectBalancedTopQuestions(new ArrayList<>(uniqueByKey.values()));
    }

    private List<AiCandidateQuestion> splitCompoundCandidates(
        List<AiCandidateQuestion> aiCandidates,
        List<VerifiedRequirement> requirements
    ) {
        if (aiCandidates == null || aiCandidates.isEmpty()) {
            return List.of();
        }
        boolean mentionsModern = requirements != null && requirements.stream()
            .anyMatch(r -> (r.requirement() + " " + safe(r.sourceEvidence() != null ? r.sourceEvidence().sourceQuote() : ""))
                .toLowerCase(Locale.ROOT).contains("modern"));

        List<AiCandidateQuestion> result = new ArrayList<>();
        for (AiCandidateQuestion candidate : aiCandidates) {
            if (candidate == null || candidate.question() == null || candidate.question().isBlank()) {
                continue;
            }
            List<CanonicalDecisionTopic> fusedTopics = CanonicalDecisionTopic.detectFusedOrthogonalTopics(candidate.question());
            if (fusedTopics.size() <= 1) {
                result.add(candidate);
                continue;
            }
            boolean questionOrRelatedModern = mentionsModern
                || (candidate.question() + " " + safe(candidate.relatedRequirement())).toLowerCase(Locale.ROOT).contains("modern");
            for (CanonicalDecisionTopic splitTopic : fusedTopics) {
                String focusedQuestion = focusedQuestionForSplitTopic(splitTopic, questionOrRelatedModern);
                if (focusedQuestion != null) {
                    result.add(new AiCandidateQuestion(
                        focusedQuestion,
                        candidate.whyItMatters(),
                        candidate.impactIfUnanswered(),
                        splitTopic.name().toLowerCase(Locale.ROOT).replace('_', ' '),
                        inferDimensions(focusedQuestion, splitTopic)
                    ));
                }
            }
        }
        return result;
    }

    private String focusedQuestionForSplitTopic(CanonicalDecisionTopic topic, boolean mentionsModern) {
        if (topic == CanonicalDecisionTopic.DESIGN_VISUAL) {
            return mentionsModern
                ? "What visual references, branding guidelines, or measurable standards define a modern design?"
                : "What visual references, branding guidelines, or measurable standards define the design expectations?";
        }
        return NATURAL_TOPIC_QUESTIONS.get(topic);
    }

    /**
     * Deterministic multi-factor impact prioritisation across decision category, impact dimensions,
     * and architectural/functional/deferrable classification.
     */
    public QuestionPriority determinePriority(
        String questionText,
        String relatedRequirement,
        List<ImpactDimension> dimensions,
        DecisionCategory decisionCategory
    ) {
        String combined = (safe(questionText) + " " + safe(relatedRequirement)).toLowerCase(Locale.ROOT);
        List<ImpactDimension> effectiveDims = dimensions != null ? dimensions : List.of();

        if (decisionCategory == DecisionCategory.CONDITIONAL_DECISION
            && effectiveDims.size() == 1
            && (combined.contains("strictly public") || combined.contains("purely public") || combined.contains("if login"))) {
            return QuestionPriority.MEDIUM;
        }

        if (combined.contains("'modern' look") || (combined.contains("design style") && !combined.contains("architecture"))) {
            return QuestionPriority.MEDIUM;
        }
        // Optional scope, deferrable enhancements, or non-blocking visual preferences -> LOW
        if (decisionCategory == DecisionCategory.OPTIONAL_SCOPE_DECISION
            || isOptionalScopeOrEnhancement(combined)
            || isVisualOrMinorPreference(combined)) {
            return QuestionPriority.LOW;
        }

        // Standalone budget without architectural or core-scope blocker -> LOW
        if (isStandaloneBudgetQuestion(combined)) {
            return QuestionPriority.LOW;
        }

        // Minimum OS versions / form factors alone (when platform itself is already chosen) -> MEDIUM
        if (isMinimumOsVersionDetail(combined)) {
            return QuestionPriority.MEDIUM;
        }

        // Standalone timeline / milestone preference without architectural or broad scope blocker -> MEDIUM
        if (isStandaloneTimelineQuestion(combined) && !isCoreArchitectureOrSecurity(combined)
            && !(decisionCategory == DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION && effectiveDims.contains(ImpactDimension.PROJECT_SCOPE))) {
            return QuestionPriority.MEDIUM;
        }

        int score = 0;

        // Impact-dimension weights
        if (effectiveDims.contains(ImpactDimension.TECHNICAL_ARCHITECTURE)) {
            score += 2;
        }
        if (effectiveDims.contains(ImpactDimension.PROJECT_SCOPE)) {
            score += 2;
        }
        if (effectiveDims.contains(ImpactDimension.DEVELOPMENT_EFFORT)) {
            score += 1;
        }
        if (effectiveDims.contains(ImpactDimension.ACCEPTANCE_CRITERIA)) {
            score += 1;
        }
        if (effectiveDims.contains(ImpactDimension.DELIVERY_TIMELINE)) {
            score += 1;
        }

        // Decision-category weight
        if (decisionCategory == DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION) {
            score += 1;
        }

        // Semantic criticality adjustment (never purely keyword-based; combines with dimension weights)
        if (isCoreArchitectureOrSecurity(combined)) {
            score += 3;
        } else if (isCoreFunctionalScopeOrWorkflow(combined)) {
            score += 2;
        } else if (isBehaviouralOrImplementationDetail(combined)) {
            score += 1;
        }

        if (score >= 5) {
            return QuestionPriority.HIGH;
        }
        if (score >= 3) {
            return QuestionPriority.MEDIUM;
        }
        return QuestionPriority.LOW;
    }

    public QuestionPriority computePriority(List<ImpactDimension> dimensions, String text) {
        List<ImpactDimension> dims = dimensions != null ? dimensions : List.of();
        return determinePriority(text, text, dims, inferCategory(text, dims));
    }

    private List<PrioritisedQuestion> selectBalancedTopQuestions(List<PrioritisedQuestion> all) {
        List<PrioritisedQuestion> sorted = all.stream()
            .sorted(Comparator
                .comparingInt((PrioritisedQuestion q) -> priorityRank(q.priority()))
                .thenComparingInt(q -> -q.impactDimensions().size())
                .thenComparing(PrioritisedQuestion::id))
            .toList();

        if (sorted.size() <= MAX_QUESTIONS) {
            return sorted;
        }

        List<PrioritisedQuestion> highs = sorted.stream().filter(q -> q.priority() == QuestionPriority.HIGH).toList();
        List<PrioritisedQuestion> mediums = sorted.stream().filter(q -> q.priority() == QuestionPriority.MEDIUM).toList();
        List<PrioritisedQuestion> lows = sorted.stream().filter(q -> q.priority() == QuestionPriority.LOW).toList();

        // Never drop HIGH architectural/scope blockers merely to fit lower-priority items.
        List<PrioritisedQuestion> selected = new ArrayList<>();
        highs.stream().limit(MAX_QUESTIONS).forEach(selected::add);

        int remaining = MAX_QUESTIONS - selected.size();
        if (remaining > 0) {
            int reserveLow = (!lows.isEmpty() && remaining >= 2) ? 1 : 0;
            int mediumSlots = Math.min(mediums.size(), remaining - reserveLow);
            mediums.stream().limit(mediumSlots).forEach(selected::add);
        }

        for (PrioritisedQuestion low : lows) {
            if (selected.size() >= MAX_QUESTIONS) {
                break;
            }
            selected.add(low);
        }

        for (PrioritisedQuestion candidate : sorted) {
            if (selected.size() >= MAX_QUESTIONS) {
                break;
            }
            if (!selected.contains(candidate)) {
                selected.add(candidate);
            }
        }

        return selected.stream()
            .limit(MAX_QUESTIONS)
            .sorted(Comparator
                .comparingInt((PrioritisedQuestion q) -> priorityRank(q.priority()))
                .thenComparingInt(q -> -q.impactDimensions().size()))
            .toList();
    }

    private boolean isOptionalScopeOrEnhancement(String lower) {
        return lower.contains("offline")
            || lower.contains("play store")
            || lower.contains("app store")
            || lower.contains("google play")
            || lower.contains("hosting provider")
            || lower.contains("hosting preference")
            || lower.contains("dark mode")
            || lower.contains("animation")
            || lower.contains("favicon")
            || lower.contains("optional");
    }

    private boolean isVisualOrMinorPreference(String lower) {
        return (lower.contains("clean and simple")
            || lower.contains("visual preference")
            || lower.contains("color palette")
            || lower.contains("palette")
            || lower.contains("font")
            || lower.contains("typography")
            || lower.contains("branding style")
            || lower.contains("attractive")
            || lower.contains("easy to use")
            || lower.contains("user-friendly")
            || lower.contains("user friendly"))
            && !lower.contains("architecture")
            && !lower.contains("auth")
            && !lower.contains("payment")
            && !lower.contains("database")
            && !lower.contains("acceptance");
    }

    private boolean isStandaloneBudgetQuestion(String lower) {
        return (lower.contains("budget") || lower.contains("cost range") || lower.contains("pricing"))
            && !lower.contains("auth")
            && !lower.contains("architecture")
            && !lower.contains("core screen");
    }

    private boolean isMinimumOsVersionDetail(String lower) {
        return (lower.contains("minimum android") || lower.contains("minimum ios") || lower.contains("minimum os")
            || lower.contains("device form factor"))
            && !lower.contains("which mobile platform");
    }

    private boolean isStandaloneTimelineQuestion(String lower) {
        return (lower.contains("deadline") || lower.contains("timeline") || lower.contains("timeframe")
            || lower.contains("launch date") || lower.contains("delivery date") || lower.contains("target date")
            || lower.contains("quickly") || lower.contains("quick turnaround") || lower.contains("fast turnaround")
            || lower.contains("fast delivery") || lower.contains("quick delivery") || lower.contains("asap")
            || lower.contains("urgent") || lower.contains("completed") || lower.contains("schedule"))
            && !lower.contains("notification")
            && !lower.contains("reminder");
    }

    private boolean isCoreArchitectureOrSecurity(String lower) {
        return lower.contains("auth")
            || lower.contains("account")
            || lower.contains("login")
            || lower.contains("role")
            || lower.contains("permission boundary")
            || lower.contains("data storage")
            || lower.contains("database engine")
            || lower.contains("entity schema")
            || lower.contains("cloud sync")
            || lower.contains("cross-device")
            || lower.contains("synchronise")
            || lower.contains("synchronize")
            || lower.contains("payment gateway")
            || lower.contains("checkout")
            || lower.contains("api consumer")
            || lower.contains("endpoint contract")
            || lower.contains("what specific type of software");
    }

    private boolean isCoreFunctionalScopeOrWorkflow(String lower) {
        return lower.contains("core screen")
            || lower.contains("core page")
            || lower.contains("core feature")
            || lower.contains("functional feature")
            || lower.contains("user action")
            || lower.contains("primary workflow")
            || lower.contains("user workflow")
            || lower.contains("type of software")
            || lower.contains("core deliverables")
            || lower.contains("key tasks");
    }

    private boolean isBehaviouralOrImplementationDetail(String lower) {
        return lower.contains("notification")
            || lower.contains("reminder")
            || lower.contains("trigger")
            || lower.contains("email provider")
            || lower.contains("smtp")
            || lower.contains("dns")
            || lower.contains("calorie")
            || lower.contains("report")
            || lower.contains("metric")
            || lower.contains("calculation")
            || lower.contains("acceptance")
            || lower.contains("approval")
            || lower.contains("sign-off")
            || lower.contains("responsive")
            || lower.contains("breakpoint")
            || lower.contains("browser")
            || lower.contains("latency")
            || lower.contains("throughput")
            || lower.contains("concurrent")
            || lower.contains("error-handling")
            || lower.contains("error handling")
            || lower.contains("audience")
            || lower.contains("visual reference")
            || lower.contains("modern")
            || lower.contains("content");
    }

    private DecisionCategory inferCategory(String text, List<ImpactDimension> dims) {
        String lower = safe(text).toLowerCase(Locale.ROOT);
        if (isOptionalScopeOrEnhancement(lower) || isVisualOrMinorPreference(lower)) {
            return DecisionCategory.OPTIONAL_SCOPE_DECISION;
        }
        if (isCoreArchitectureOrSecurity(lower) || isCoreFunctionalScopeOrWorkflow(lower)
            || (dims != null && dims.contains(ImpactDimension.TECHNICAL_ARCHITECTURE) && dims.contains(ImpactDimension.PROJECT_SCOPE))) {
            return DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION;
        }
        return DecisionCategory.CONDITIONAL_DECISION;
    }

    private boolean isAlreadyAnsweredInConfirmed(
        String questionText,
        String relatedReq,
        CanonicalDecisionTopic topic,
        List<VerifiedRequirement> confirmedVerified
    ) {
        String qLower = safe(questionText).toLowerCase(Locale.ROOT);
        String relLower = safe(relatedReq).toLowerCase(Locale.ROOT);

        for (VerifiedRequirement confirmed : confirmedVerified) {
            String confNorm = normalize(confirmed.requirement());
            String relNorm = normalize(relatedReq);
            if (!relNorm.isEmpty() && confNorm.equals(relNorm)) {
                return true;
            }
            String confCombined = (confirmed.requirement() + " " + safe(confirmed.sourceEvidence().sourceQuote()))
                .toLowerCase(Locale.ROOT);
            if ((confCombined.contains("android") || confCombined.contains("ios"))
                && (qLower.contains("which mobile platform") || relLower.contains("which mobile platform"))) {
                return true;
            }
            if ((confCombined.contains("stripe") || confCombined.contains("paypal") || confCombined.contains("razorpay"))
                && qLower.contains("which payment gateway")) {
                return true;
            }
            if (topic == CanonicalDecisionTopic.TARGET_AUDIENCE && AUDIENCE_CONFIRMED_PATTERN.matcher(confCombined).find()) {
                return true;
            }
            if (topic == CanonicalDecisionTopic.TECH_STACK
                && (confCombined.contains("postgresql") || confCombined.contains("react") || confCombined.contains("spring boot"))) {
                if (qLower.contains("any required programming languages, frameworks")) {
                    return false;
                }
            }
        }
        return false;
    }

    private boolean isEvidenceTrusted(VerificationStatus status) {
        return status == VerificationStatus.VERIFIED || status == VerificationStatus.POSITION_CORRECTED;
    }

    private String defaultImpactIfUnanswered(List<ImpactDimension> dims, QuestionPriority priority) {
        String joined = dims.stream().map(ImpactDimension::label).collect(Collectors.joining(", "));
        if (priority == QuestionPriority.HIGH) {
            return "Blocks architectural design or core scope alignment (" + joined.toLowerCase(Locale.ROOT) + ").";
        }
        if (priority == QuestionPriority.LOW) {
            return "Can be deferred or refined later without blocking initial implementation (" + joined.toLowerCase(Locale.ROOT) + ").";
        }
        return "May affect feature behaviour or estimation accuracy (" + joined.toLowerCase(Locale.ROOT) + ").";
    }

    private List<ImpactDimension> inferDimensions(String text, CanonicalDecisionTopic topic) {
        if (topic == CanonicalDecisionTopic.TARGET_AUDIENCE) {
            return List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.ACCEPTANCE_CRITERIA);
        }
        if (topic == CanonicalDecisionTopic.TIMELINE_DELIVERY) {
            return List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.DEVELOPMENT_EFFORT);
        }
        if (topic == CanonicalDecisionTopic.DESIGN_VISUAL) {
            return List.of(ImpactDimension.ACCEPTANCE_CRITERIA, ImpactDimension.DEVELOPMENT_EFFORT);
        }
        if (topic == CanonicalDecisionTopic.CONTENT_OWNERSHIP) {
            return List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DELIVERY_TIMELINE);
        }
        if (topic == CanonicalDecisionTopic.DYNAMIC_DATA_STORAGE) {
            return List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.DEVELOPMENT_EFFORT);
        }
        if (topic == CanonicalDecisionTopic.CORE_FEATURES_PAGES) {
            return List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT);
        }
        if (topic == CanonicalDecisionTopic.HOSTING_DEPLOYMENT) {
            return List.of(ImpactDimension.DELIVERY_TIMELINE);
        }
        if (topic == CanonicalDecisionTopic.TECH_STACK) {
            return List.of(ImpactDimension.TECHNICAL_ARCHITECTURE);
        }
        String lower = safe(text).toLowerCase(Locale.ROOT);
        if (isVisualOrMinorPreference(lower)) {
            return List.of(ImpactDimension.ACCEPTANCE_CRITERIA);
        }
        List<ImpactDimension> dims = new ArrayList<>();
        if (lower.contains("scope") || lower.contains("feature") || lower.contains("page")
            || lower.contains("screen") || lower.contains("endpoint") || lower.contains("workflow")
            || lower.contains("functionality") || lower.contains("audience")) {
            dims.add(ImpactDimension.PROJECT_SCOPE);
        }
        if (lower.contains("auth") || lower.contains("account") || lower.contains("sync")
            || lower.contains("storage") || lower.contains("platform") || lower.contains("api")
            || lower.contains("database") || lower.contains("payment") || lower.contains("checkout")
            || lower.contains("stack") || lower.contains("framework")) {
            dims.add(ImpactDimension.TECHNICAL_ARCHITECTURE);
        }
        if (lower.contains("effort") || lower.contains("budget") || lower.contains("cost")
            || lower.contains("calorie") || lower.contains("notification") || lower.contains("offline")) {
            dims.add(ImpactDimension.DEVELOPMENT_EFFORT);
        }
        if (lower.contains("deadline") || lower.contains("quick") || lower.contains("timeline")
            || lower.contains("launch") || lower.contains("store") || lower.contains("completed")) {
            dims.add(ImpactDimension.DELIVERY_TIMELINE);
        }
        if (lower.contains("acceptance") || lower.contains("report") || lower.contains("metric")
            || lower.contains("responsive") || lower.contains("latency") || lower.contains("approval")) {
            dims.add(ImpactDimension.ACCEPTANCE_CRITERIA);
        }
        if (dims.isEmpty()) {
            dims.add(ImpactDimension.DEVELOPMENT_EFFORT);
        }
        return dims;
    }

    private List<ImpactDimension> normalizeDimensions(List<ImpactDimension> supplied, String fallbackText) {
        if (supplied == null || supplied.isEmpty()) {
            return inferDimensions(fallbackText, CanonicalDecisionTopic.classify(fallbackText));
        }
        return supplied.stream().distinct().toList();
    }

    private String buildQuestionForRequirement(VerifiedRequirement req, CanonicalDecisionTopic topic) {
        if (topic != CanonicalDecisionTopic.OTHER && NATURAL_TOPIC_QUESTIONS.containsKey(topic)) {
            return NATURAL_TOPIC_QUESTIONS.get(topic);
        }
        String cleaned = req.requirement()
            .replaceAll("(?i)\\b(?:must be defined|are missing|is missing|is unspecified|must be clarified)\\b", "")
            .replaceAll("\\s+", " ")
            .trim()
            .replaceAll("\\.$", "");
        if (req.classification() == RequirementClassification.UNCLEAR) {
            return "What measurable criteria or specific examples clarify \"" + cleaned + "\"?";
        }
        if (req.sourceEvidence().verificationStatus() == VerificationStatus.UNVERIFIED) {
            return "Can you confirm whether \"" + cleaned + "\" should be included in project scope?";
        }
        return "What expectations should apply to " + cleaned.toLowerCase(Locale.ROOT) + "?";
    }

    private boolean isSemanticDuplicate(
        Map<String, PrioritisedQuestion> existing,
        Set<CanonicalDecisionTopic> coveredTopics,
        CanonicalDecisionTopic topic,
        String rawTopicAndQuestion
    ) {
        if (topic != CanonicalDecisionTopic.OTHER && coveredTopics.contains(topic)) {
            return true;
        }
        Set<String> topicTokens = meaningfulTokens(rawTopicAndQuestion);
        if (topicTokens.isEmpty()) {
            return false;
        }
        for (PrioritisedQuestion q : existing.values()) {
            String existingCombined = (q.relatedRequirement() + " " + q.question()).toLowerCase(Locale.ROOT);
            CanonicalDecisionTopic existingTopic = CanonicalDecisionTopic.classify(existingCombined);
            if (topic != CanonicalDecisionTopic.OTHER && topic == existingTopic) {
                return true;
            }
            // Never collapse two different specific decision topics (e.g., CONTENT_OWNERSHIP vs DYNAMIC_DATA_STORAGE, HOSTING vs TECH_STACK)
            if (topic != CanonicalDecisionTopic.OTHER && existingTopic != CanonicalDecisionTopic.OTHER && topic != existingTopic) {
                continue;
            }
            Set<String> existingTokens = meaningfulTokens(existingCombined);
            long overlap = topicTokens.stream().filter(existingTokens::contains).count();
            if (overlap >= Math.max(3, (topicTokens.size() + 1) / 2)) {
                return true;
            }
        }
        return false;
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

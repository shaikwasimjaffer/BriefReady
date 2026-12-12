package com.briefready.backend.service;

import com.briefready.backend.domain.DecisionCategory;
import com.briefready.backend.domain.ImpactDimension;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Context-aware rule-based missing-information detector that distinguishes complete,
 * partial, and missing project decisions without falsely suppressing multi-part
 * decisions when only a single keyword or vague phrase is present.
 */
@Service
public class MissingInformationChecklistService {

    public static final String UNRESOLVED_STATUS = "To be confirmed.";
    private static final int MAX_CHECKLIST_ITEMS = 7;

    private static final Pattern OS_VERSION_PATTERN = Pattern.compile(
        "\\b(?:android\\s*\\d+(?:\\.\\d+)?\\+?|ios\\s*\\d+(?:\\.\\d+)?\\+?|api\\s*level\\s*\\d+|minsdk\\s*\\d+|minimum\\s+os|os\\s+versions?)\\b"
    );
    private static final Pattern DEVICE_FORM_FACTOR_PATTERN = Pattern.compile(
        "\\b(?:phone|phones|tablet|tablets|wear\\s*os|watch|foldable)\\b"
    );
    private static final Pattern MEASURABLE_VIEWPORT_PATTERN = Pattern.compile(
        "\\b(?:chrome|safari|firefox|edge|wcag\\s*[a-z0-9.]*|breakpoint|\\d{3,4}\\s*px|iphone\\s*se|desktop\\s+and\\s+mobile\\s+breakpoints?)\\b"
    );
    private static final Pattern TIMING_TRIGGER_PATTERN = Pattern.compile(
        "\\b(?:quiet\\s+hours|trigger\\s+time|\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)|once\\s+daily|per\\s+day|notification\\s+channel|fcm|apns|workmanager|exact\\s+alarm)\\b"
    );
    private static final Pattern COMMERCE_SIGNAL_PATTERN = Pattern.compile(
        "\\b(?:shop|shopping|store|stores|ecommerce|e-commerce|purchase|purchasing|buy|buying|pay|payment|payments|checkout|cart|order|orders|ticket|tickets|booking)\\b"
    );
    private static final Pattern NOTIFICATION_SIGNAL_PATTERN = Pattern.compile(
        "\\b(?:notification|notifications|reminder|reminders|alert|alerts|push|email|emails|confirmation|confirmations)\\b"
    );
    private static final Pattern HOSPITALITY_CONTEXT_PATTERN = Pattern.compile(
        "\\b(?:cafe|cafes|coffee\\s+shop|coffee\\s+house|bakery|restaurant|restaurants|bistro|diner|pizzeria)\\b"
    );
    private static final Pattern HOSPITALITY_FEATURE_PATTERN = Pattern.compile(
        "\\b(?:menu|hours|opening\\s+hours|location|address|contact|order|ordering|reservation|reservations|booking|book\\s+a\\s+table)\\b"
    );
    private static final Pattern AUDIENCE_PATTERN = Pattern.compile(
        "\\b(?:customers?|patients?|students?|teachers?|employees?|members?|subscribers?|shoppers?|buyers?|sellers?|visitors?|clients?|admins?|administrators?|photographers?|doctors?|developers?|clinics?)\\b"
    );
    private static final Pattern ACCOUNT_CONTEXT_PATTERN = Pattern.compile(
        "\\b(?:user\\s+registration|register|registration|sign\\s*up|signup|login|account|accounts|admin|administrator|administrators|dashboard|dashboards|profile|profiles|private|restricted|portal|member|members|personalised|personalized|role|roles|permission|permissions|shop|store|ecommerce|e-commerce|checkout|order|orders|booking|appointments)\\b"
    );
    private static final Pattern DYNAMIC_CONTENT_PATTERN = Pattern.compile(
        "\\b(?:blog|articles|catalog|catalogue|product|products|inventory|listings|booking|appointments|cms|database|dashboard|search|filter|records|dynamic|user-generated)\\b"
    );

    private static final Pattern PERFORMANCE_SLA_PATTERN = Pattern.compile(
        "\\b(?:\\d+\\s*(?:ms|s|sec|seconds|rps|req/s|requests\\s+per\\s+second|concurrent\\s+users)|99\\.\\d+%|p95|p99|sla)\\b"
    );

    private static final Set<String> CONCRETE_WEB_PAGES = Set.of(
        "home", "landing", "about", "services", "contact", "pricing", "faq",
        "gallery", "portfolio", "catalog", "product detail", "cart", "checkout",
        "login", "signup", "dashboard", "admin panel", "blog"
    );
    private static final Set<String> HOSTING_PROVIDERS = Set.of(
        "vercel", "netlify", "aws", "gcp", "azure", "cloudflare", "heroku",
        "digitalocean", "render", "koyeb", "self-hosted", "self hosted", "on-premise"
    );
    private static final Set<String> AUTH_MECHANISMS = Set.of(
        "oauth", "oauth2", "jwt", "sso", "rbac", "session auth", "api key", "api keys",
        "email/password", "email and password", "role-based", "role based", "firebase auth"
    );
    private static final Set<String> STORAGE_MECHANISMS = Set.of(
        "sqlite", "room", "local storage", "on-device", "on device", "cloud sync",
        "cloud database", "firebase", "postgres", "postgresql", "mysql", "mongodb", "backend api"
    );
    private static final Set<String> PAYMENT_PROCESSORS = Set.of(
        "stripe", "razorpay", "paypal", "square", "adyen", "braintree"
    );
    private static final Set<String> DB_ENGINES = Set.of(
        "postgres", "postgresql", "mysql", "mongodb", "redis", "dynamodb", "sqlite"
    );
    private static final Set<String> EMAIL_PROVIDERS = Set.of(
        "sendgrid", "mailgun", "postmark", "amazon ses", "ses", "smtp", "resend"
    );

    private enum RuleEvaluationState {
        MISSING,
        PARTIAL,
        COMPLETE
    }

    private record EvaluationOutcome(RuleEvaluationState state, String customExplanation) {
        static EvaluationOutcome missing() {
            return new EvaluationOutcome(RuleEvaluationState.MISSING, null);
        }

        static EvaluationOutcome partial(String explanation) {
            return new EvaluationOutcome(RuleEvaluationState.PARTIAL, explanation);
        }

        static EvaluationOutcome complete() {
            return new EvaluationOutcome(RuleEvaluationState.COMPLETE, null);
        }
    }

    public List<MissingChecklistItem> evaluate(
        String rawText,
        ProjectType resolvedTypeOrNull,
        List<VerifiedRequirement> verifiedRequirements
    ) {
        String normalizedRaw = safe(rawText).toLowerCase(Locale.ROOT);
        List<VerifiedRequirement> trustedQuotedRequirements = verifiedRequirements.stream()
            .filter(r -> (r.classification() == RequirementClassification.CONFIRMED || r.classification() == RequirementClassification.UNCLEAR)
                && (r.sourceEvidence().verificationStatus() == VerificationStatus.VERIFIED
                || r.sourceEvidence().verificationStatus() == VerificationStatus.POSITION_CORRECTED))
            .toList();

        String confirmedText = trustedQuotedRequirements.stream()
            .filter(r -> r.classification() == RequirementClassification.CONFIRMED)
            .map(r -> (r.requirement() + " " + safe(r.sourceEvidence().sourceQuote())).toLowerCase(Locale.ROOT))
            .collect(Collectors.joining(" "));

        // Ground commerce & notification triggers against verified/unclear client requirements when available
        // so ignored prompt-injection payloads (e.g., "invent a Stripe payment integration") do not trigger commerce checks.
        String signalCorpus = trustedQuotedRequirements.isEmpty()
            ? normalizedRaw
            : trustedQuotedRequirements.stream()
                .map(r -> (r.requirement() + " " + safe(r.sourceEvidence().sourceQuote())).toLowerCase(Locale.ROOT))
                .collect(Collectors.joining(" "));

        boolean commerceMentioned = COMMERCE_SIGNAL_PATTERN.matcher(signalCorpus).find();
        boolean notificationsMentioned = NOTIFICATION_SIGNAL_PATTERN.matcher(signalCorpus).find();
        boolean accountContextMentioned = ACCOUNT_CONTEXT_PATTERN.matcher(signalCorpus).find();
        boolean dynamicContentMentioned = commerceMentioned || accountContextMentioned || DYNAMIC_CONTENT_PATTERN.matcher(signalCorpus).find();
        boolean hospitalityContextMentioned = HOSPITALITY_CONTEXT_PATTERN.matcher(normalizedRaw).find()
            && !HOSPITALITY_FEATURE_PATTERN.matcher(confirmedText).find();

        List<MissingChecklistItem> items = new ArrayList<>();
        if (resolvedTypeOrNull == null || resolvedTypeOrNull == ProjectType.AUTO_DETECT) {
            evaluateGenericCoreRules(confirmedText, items);
        } else {
            switch (resolvedTypeOrNull) {
                case WEBSITE_WEB_APP -> evaluateWebRules(
                    confirmedText,
                    commerceMentioned,
                    notificationsMentioned,
                    accountContextMentioned,
                    dynamicContentMentioned,
                    hospitalityContextMentioned,
                    items
                );
                case MOBILE_APP -> evaluateMobileRules(confirmedText, notificationsMentioned, items);
                case API_BACKEND_SERVICE -> evaluateApiRules(confirmedText, items);
                case AUTO_DETECT -> evaluateGenericCoreRules(confirmedText, items);
            }
        }
        return items.size() > MAX_CHECKLIST_ITEMS ? List.copyOf(items.subList(0, MAX_CHECKLIST_ITEMS)) : items;
    }

    private void evaluateWebRules(
        String confirmed,
        boolean commerceMentioned,
        boolean notificationsMentioned,
        boolean accountContextMentioned,
        boolean dynamicContentMentioned,
        boolean hospitalityContextMentioned,
        List<MissingChecklistItem> items
    ) {
        addIfIncomplete(
            items,
            "web-pages",
            "Core pages, routes, and primary workflows",
            "Specific pages, navigation sections, and main user flows are not itemized.",
            "Page count and interactive flows directly define frontend scope and effort.",
            "Core web scope",
            DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT),
            evaluateWebPages(confirmed)
        );

        addIfIncomplete(
            items,
            "web-audience",
            "Target audience and primary user goals",
            "Intended end users and what they need to accomplish on the website are not stated.",
            "Identifies user journeys, copy tone, and functional priorities.",
            "Target audience",
            DecisionCategory.CONDITIONAL_DECISION,
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.ACCEPTANCE_CRITERIA),
            evaluateAudience(confirmed)
        );

        addIfIncomplete(
            items,
            "web-roles-auth",
            "User roles, authentication, and permission boundaries",
            accountContextMentioned
                ? "Access control between public visitors, signed-in users, and admins is unspecified."
                : "No user accounts, private content, personalised workflows, or restricted access were indicated; confirm only if login or admin access is needed.",
            accountContextMentioned
                ? "Authentication and role separation materially affect architecture and security."
                : "Determines conditionally whether the website can stay purely public or requires backend authentication.",
            "Access and security",
            accountContextMentioned
                ? DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION
                : DecisionCategory.CONDITIONAL_DECISION,
            accountContextMentioned
                ? List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE)
                : List.of(ImpactDimension.TECHNICAL_ARCHITECTURE),
            evaluateWebRolesAuth(confirmed, accountContextMentioned)
        );

        if (commerceMentioned) {
            addIfIncomplete(
                items,
                "web-payments",
                "Payment gateway and checkout requirements",
                "Online purchasing was requested without naming a payment processor, currency, or tax rules.",
                "Payment provider choice drives third-party integration, webhooks, and compliance scope.",
                "Online purchasing",
                DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
                List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE),
                evaluateWebPayments(confirmed)
            );
        }

        if (notificationsMentioned && (containsPhrase(confirmed, "email") || containsPhrase(confirmed, "confirmation"))) {
            addIfIncomplete(
                items,
                "web-email-integration",
                "Transactional email provider and confirmation triggers",
                "Confirmation emails or notifications were requested without specifying the email service, domain DNS, or templates.",
                "Email integration and SPF/DKIM deliverability configuration affect backend setup.",
                "Confirmation notifications",
                DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
                List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.DEVELOPMENT_EFFORT),
                evaluateEmailIntegration(confirmed)
            );
        }

        addIfIncomplete(
            items,
            "web-content-ownership",
            "Content ownership, copy, and branding assets",
            "It is not specified who will supply website copy, images, and branding assets.",
            "Prevents delivery delays waiting for finalized copy, imagery, and branding assets.",
            "Content and asset responsibilities",
            DecisionCategory.CONDITIONAL_DECISION,
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DELIVERY_TIMELINE),
            evaluateContentOwnership(confirmed)
        );

        if (dynamicContentMentioned) {
            addIfIncomplete(
                items,
                "web-dynamic-storage",
                "Dynamic content management and data storage",
                "Dynamic features or frequent updates were indicated without confirming database storage or CMS requirements.",
                "Determines whether a backend database or CMS is required beyond static pages.",
                "Dynamic data management",
                DecisionCategory.CONDITIONAL_DECISION,
                List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.DEVELOPMENT_EFFORT),
                evaluateDynamicStorage(confirmed)
            );
        }

        addIfIncomplete(
            items,
            "web-responsive",
            "Target browsers, viewports, and acceptance criteria",
            "Measurable device support, responsive breakpoints, and completion criteria have not been defined.",
            "Establishes objective testing criteria beyond informal terms like modern or mobile-friendly.",
            "Compatibility & acceptance",
            DecisionCategory.CONDITIONAL_DECISION,
            List.of(ImpactDimension.ACCEPTANCE_CRITERIA),
            evaluateWebResponsive(confirmed)
        );

        if (hospitalityContextMentioned) {
            addIfIncomplete(
                items,
                "web-hospitality-optional",
                "Optional cafe/restaurant scope: menu display, hours/location, contact info, reservations & online ordering",
                "Mentioning a hospitality business indicates domain context, not confirmed interactive features. Confirm which informational sections or optional ordering/reservation flows are actually required.",
                "Separates optional commerce or booking systems from a straightforward informational website before estimating cost or backend scope.",
                "Business domain scope",
                DecisionCategory.OPTIONAL_SCOPE_DECISION,
                List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT),
                EvaluationOutcome.missing()
            );
        }

        addIfIncomplete(
            items,
            "web-hosting",
            "Hosting, domain ownership, and deployment preference",
            "Hosting provider and DNS responsibilities are not yet confirmed.",
            "Determines deployment handoff tasks without blocking initial application design.",
            "Deployment & hosting",
            DecisionCategory.OPTIONAL_SCOPE_DECISION,
            List.of(ImpactDimension.DELIVERY_TIMELINE),
            evaluateHosting(confirmed)
        );
    }

    private void evaluateMobileRules(
        String confirmed,
        boolean notificationsMentioned,
        List<MissingChecklistItem> items
    ) {
        addIfIncomplete(
            items,
            "mobile-platforms",
            "Target mobile OS platform and minimum OS versions",
            "The target operating system (Android/iOS) and supported OS versions are unspecified.",
            "Platform scope and minimum OS levels govern framework choice, native APIs, and test coverage.",
            "Target platform & OS versions",
            DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.DEVELOPMENT_EFFORT),
            evaluateMobilePlatforms(confirmed)
        );

        addIfIncomplete(
            items,
            "mobile-screens",
            "Core screens and primary user workflow",
            "Exact app screens, navigation flow, and input/detail views have not been detailed.",
            "Defines the screen inventory, navigation structure, and core user journey.",
            "Core app workflows",
            DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT),
            evaluateMobileScreens(confirmed)
        );

        addIfIncomplete(
            items,
            "mobile-audience",
            "Target audience and user roles",
            "Intended app users and any role distinctions have not been specified.",
            "Guides screen workflows, permissions, and onboarding expectations.",
            "Target audience",
            DecisionCategory.CONDITIONAL_DECISION,
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.ACCEPTANCE_CRITERIA),
            evaluateAudience(confirmed)
        );

        addIfIncomplete(
            items,
            "mobile-auth-storage",
            "User accounts, authentication, and data storage",
            "It is not confirmed whether user profiles require login/cloud sync or local on-device storage.",
            "Decides whether a backend API, authentication, and cloud database are required.",
            "Data persistence & user profiles",
            DecisionCategory.CONDITIONAL_DECISION,
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE),
            evaluateMobileAuthStorage(confirmed)
        );

        if (notificationsMentioned) {
            addIfIncomplete(
                items,
                "mobile-notifications",
                "Notification scheduling, triggers, and device permissions",
                "Reminders or notifications were requested, but trigger timing, quiet hours, and OS permission flows are open.",
                "Directly shapes how notification scheduling, channels, and user preferences behave.",
                "Notification behaviour",
                DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
                List.of(ImpactDimension.ACCEPTANCE_CRITERIA, ImpactDimension.DEVELOPMENT_EFFORT),
                evaluateMobileNotifications(confirmed)
            );
        }

        addIfIncomplete(
            items,
            "mobile-offline",
            "Offline availability and background data caching",
            "Offline behavior is not mentioned and should only be built if usage without connectivity is needed.",
            "Adding offline queueing and conflict resolution increases effort if not actually required.",
            "Offline capability (optional)",
            DecisionCategory.OPTIONAL_SCOPE_DECISION,
            List.of(ImpactDimension.DEVELOPMENT_EFFORT),
            evaluateMobileOffline(confirmed)
        );

        addIfIncomplete(
            items,
            "mobile-store",
            "Google Play / App Store publishing and release ownership",
            "Store submission, privacy policy assets, and developer account ownership are unconfirmed.",
            "Clarifies whether release management is in scope or only APK/AAB/IPA build delivery is expected.",
            "App distribution (optional)",
            DecisionCategory.OPTIONAL_SCOPE_DECISION,
            List.of(ImpactDimension.DELIVERY_TIMELINE),
            evaluateMobileStore(confirmed)
        );
    }

    private void evaluateApiRules(String confirmed, List<MissingChecklistItem> items) {
        addIfIncomplete(
            items,
            "api-contracts",
            "API consumers, endpoints, and request/response contracts",
            "Exact resource paths, payload schemas, and pagination/error formats are not defined.",
            "Defines the external contract required before coding endpoints and client consumers.",
            "API contract & endpoints",
            DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.TECHNICAL_ARCHITECTURE),
            evaluateApiContracts(confirmed)
        );

        addIfIncomplete(
            items,
            "api-auth",
            "Authentication, authorization, and rate-limiting rules",
            "Access-control scheme (JWT, OAuth2, API keys, role permissions) is unspecified.",
            "Security controls govern middleware, token handling, and endpoint access boundaries.",
            "API security & roles",
            DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE),
            evaluateApiAuth(confirmed)
        );

        addIfIncomplete(
            items,
            "api-data-model",
            "Data model, database engine, and persistence rules",
            "Database technology, schema relationships, and retention constraints are unconfirmed.",
            "Determines storage architecture, migrations, and transactional boundaries.",
            "Data storage & schema",
            DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.DEVELOPMENT_EFFORT),
            evaluateApiDataModel(confirmed)
        );

        addIfIncomplete(
            items,
            "api-reliability",
            "Error handling, logging/monitoring, and performance SLAs",
            "Expected throughput, latency targets, and observability requirements are unspecified.",
            "Sets operational readiness criteria without blocking core endpoint modeling.",
            "Operational reliability",
            DecisionCategory.CONDITIONAL_DECISION,
            List.of(ImpactDimension.DEVELOPMENT_EFFORT, ImpactDimension.ACCEPTANCE_CRITERIA),
            evaluateApiReliability(confirmed)
        );

        addIfIncomplete(
            items,
            "api-deployment",
            "Deployment environment and CI/CD handoff preferences",
            "Target runtime (cloud provider, containers, or source delivery only) is not specified.",
            "Clarifies operational handoff expectations after API implementation.",
            "Deployment (optional)",
            DecisionCategory.OPTIONAL_SCOPE_DECISION,
            List.of(ImpactDimension.DELIVERY_TIMELINE),
            evaluateApiDeployment(confirmed)
        );
    }

    /**
     * Evaluates whether a model-proposed MISSING item is genuinely relevant to the resolved
     * project type and client request context (removing cross-platform or already-satisfied noise).
     */
    public boolean isMissingDecisionRelevant(
        ProjectType resolvedTypeOrNull,
        String missingTopic,
        List<VerifiedRequirement> verifiedRequirements
    ) {
        if (missingTopic == null || missingTopic.isBlank()) {
            return false;
        }
        String lower = missingTopic.toLowerCase(Locale.ROOT);
        String corpus = verifiedRequirements == null ? "" : verifiedRequirements.stream()
            .filter(r -> r.classification() != RequirementClassification.MISSING)
            .map(r -> (r.requirement() + " " + safe(r.sourceEvidence() != null ? r.sourceEvidence().sourceQuote() : "")).toLowerCase(Locale.ROOT))
            .collect(Collectors.joining(" "));

        if (resolvedTypeOrNull == ProjectType.WEBSITE_WEB_APP) {
            if (containsAny(lower, "play store", "app store", "apk", "aab", "mobile os", "android version", "ios version")) {
                return false;
            }
            boolean commerce = COMMERCE_SIGNAL_PATTERN.matcher(corpus).find();
            if (!commerce && containsAny(lower, "payment", "checkout", "currency", "shipping")) {
                return false;
            }
        } else if (resolvedTypeOrNull == ProjectType.MOBILE_APP) {
            boolean commerce = COMMERCE_SIGNAL_PATTERN.matcher(corpus).find();
            if (!commerce && containsAny(lower, "payment", "checkout", "currency", "shipping")) {
                return false;
            }
            if (containsAny(lower, "sitemap", "browser compatibility")) {
                return false;
            }
        } else if (resolvedTypeOrNull == ProjectType.API_BACKEND_SERVICE) {
            if (containsAny(lower, "play store", "app store", "mobile os", "browser", "viewport", "branding assets", "visual aesthetic")) {
                return false;
            }
        }
        return true;
    }

    private void evaluateGenericCoreRules(String confirmed, List<MissingChecklistItem> items) {
        addIfIncomplete(
            items,
            "core-platform-scope",
            "Target platform (web, mobile, or API) and core deliverables",
            "The request does not contain clear technical signals to confirm a software platform or scope.",
            "Determining what software is being built is mandatory before architecture or estimation.",
            "Platform & core scope",
            DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.TECHNICAL_ARCHITECTURE),
            containsAny(confirmed, "website", "web app", "mobile", "ios", "android", "rest api", "backend")
                ? EvaluationOutcome.complete()
                : EvaluationOutcome.missing()
        );
        addIfIncomplete(
            items,
            "core-users-workflows",
            "Target users, roles, and primary workflows",
            "End users and concrete tasks they need to complete are unspecified.",
            "Establishes functional requirements instead of guessing from vague adjectives.",
            "Users & workflows",
            DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT),
            containsAny(confirmed, "workflow", "role") && containsAny(confirmed, "customer", "admin", "patient")
                ? EvaluationOutcome.complete()
                : EvaluationOutcome.missing()
        );
        addIfIncomplete(
            items,
            "core-timeline-acceptance",
            "Target delivery timeline, budget, and acceptance criteria",
            "Expected schedule, commercial boundaries, and sign-off criteria are omitted.",
            "Aligns delivery expectations and completion criteria prior to build.",
            "Timeline & acceptance",
            DecisionCategory.CONDITIONAL_DECISION,
            List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.ACCEPTANCE_CRITERIA),
            EvaluationOutcome.missing()
        );
    }

    private EvaluationOutcome evaluateAudience(String confirmed) {
        return AUDIENCE_PATTERN.matcher(confirmed).find()
            ? EvaluationOutcome.complete()
            : EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateMobilePlatforms(String confirmed) {
        boolean mentionsAndroid = containsPhrase(confirmed, "android") || containsPhrase(confirmed, "kotlin");
        boolean mentionsIos = containsPhrase(confirmed, "ios") || containsPhrase(confirmed, "iphone") || containsPhrase(confirmed, "swift");
        boolean mentionsPlatform = mentionsAndroid || mentionsIos || containsAny(confirmed, "flutter", "react native");
        boolean hasOsVersions = OS_VERSION_PATTERN.matcher(confirmed).find();
        boolean hasDeviceTypes = DEVICE_FORM_FACTOR_PATTERN.matcher(confirmed).find();

        if (!mentionsPlatform) {
            return EvaluationOutcome.missing();
        }
        if (hasOsVersions && (hasDeviceTypes || (mentionsAndroid ^ mentionsIos))) {
            return EvaluationOutcome.complete();
        }
        if (hasOsVersions) {
            return EvaluationOutcome.complete();
        }
        if (mentionsAndroid && mentionsIos) {
            return EvaluationOutcome.partial(
                "Target platforms (Android and iOS) are confirmed, but minimum supported OS versions and target device form factors remain unspecified."
            );
        }
        String platformLabel = mentionsAndroid ? "Android" : (mentionsIos ? "iOS" : "Cross-platform mobile");
        return EvaluationOutcome.partial(
            "Target platform (" + platformLabel + ") is confirmed, but minimum supported OS versions and device form factors (phones/tablets) remain unspecified."
        );
    }

    private EvaluationOutcome evaluateMobileScreens(String confirmed) {
        boolean hasScreenKeyword = containsAny(confirmed, "screen", "screens", "view", "tab", "wireframe", "navigation flow");
        if (hasScreenKeyword && countMatches(confirmed, List.of("home", "dashboard", "detail", "profile", "settings", "report", "booking", "checkout", "seat")) >= 2) {
            return EvaluationOutcome.complete();
        }
        if (hasScreenKeyword) {
            return EvaluationOutcome.partial(
                "Some screens or views are referenced, but the full screen inventory and navigation transitions remain unspecified."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateMobileAuthStorage(String confirmed) {
        boolean hasAuth = containsSetAny(confirmed, AUTH_MECHANISMS) || containsAny(confirmed, "login", "sign in", "user account", "no login", "guest");
        boolean hasStorage = containsSetAny(confirmed, STORAGE_MECHANISMS);
        if (hasAuth && hasStorage) {
            return EvaluationOutcome.complete();
        }
        if (hasAuth) {
            return EvaluationOutcome.partial(
                "Authentication expectations are partially stated, but local vs. cloud workout/app data storage and synchronization remain unconfirmed."
            );
        }
        if (hasStorage) {
            return EvaluationOutcome.partial(
                "Data storage preference is indicated, but user accounts, authentication, and permission scope remain unconfirmed."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateMobileNotifications(String confirmed) {
        boolean hasTriggers = TIMING_TRIGGER_PATTERN.matcher(confirmed).find();
        boolean hasPermissionOrOptOut = containsAny(confirmed, "opt-in", "opt in", "permission", "schedule");
        if (hasTriggers && hasPermissionOrOptOut) {
            return EvaluationOutcome.complete();
        }
        if (containsAny(confirmed, "notification", "reminder", "alert", "push")) {
            return EvaluationOutcome.partial(
                "Notifications or reminders are confirmed, but exact trigger times, quiet hours, and OS permission flows remain unspecified."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateMobileOffline(String confirmed) {
        return containsAny(confirmed, "offline", "without internet", "online-only", "online only", "local sync")
            ? EvaluationOutcome.complete()
            : EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateMobileStore(String confirmed) {
        return containsAny(confirmed, "play store", "app store", "testflight", "google play console", "apk only", "aab only")
            ? EvaluationOutcome.complete()
            : EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateWebPages(String confirmed) {
        long namedPagesCount = CONCRETE_WEB_PAGES.stream().filter(confirmed::contains).count();
        boolean hasExplicitPagesSyntax = containsAny(confirmed, "pages", "sitemap", "routes") && namedPagesCount >= 2;
        if (namedPagesCount >= 3 || hasExplicitPagesSyntax) {
            return EvaluationOutcome.complete();
        }
        if (namedPagesCount >= 1) {
            return EvaluationOutcome.partial(
                "Some page capabilities are indicated, but the complete list of pages, routes, and navigation flows has not been itemized."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateWebRolesAuth(String confirmed, boolean accountContextMentioned) {
        boolean hasAuthScheme = containsSetAny(confirmed, AUTH_MECHANISMS) || containsAny(confirmed, "no authentication", "public only", "no login");
        boolean hasRegistration = containsAny(confirmed, "user registration", "registration", "sign up", "signup");
        boolean hasRoles = containsAny(
            confirmed,
            "admin", "admins", "administrator", "administrators",
            "customer", "customers", "member", "members", "moderator", "moderators", "staff"
        );
        if (hasAuthScheme && (hasRoles || containsAny(confirmed, "public only", "no login"))) {
            return EvaluationOutcome.complete();
        }
        if (hasRegistration && !containsAny(confirmed, "admin", "admins", "administrator", "administrators", "moderator", "moderators", "staff")) {
            return EvaluationOutcome.complete();
        }
        if (hasRoles && !hasAuthScheme) {
            return EvaluationOutcome.partial(
                "User or administrator roles are mentioned, but authentication method, login flows, and permission boundaries are unspecified."
            );
        }
        if (hasAuthScheme) {
            return EvaluationOutcome.partial(
                "Authentication scheme is partially specified, but detailed role permissions remain unconfirmed."
            );
        }
        if (!accountContextMentioned) {
            return EvaluationOutcome.partial(
                "No user accounts, private content, personalised workflows, or restricted access were indicated; confirm only if login or admin access is needed."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateWebPayments(String confirmed) {
        boolean hasProcessor = containsSetAny(confirmed, PAYMENT_PROCESSORS);
        if (hasProcessor) {
            return EvaluationOutcome.complete();
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateEmailIntegration(String confirmed) {
        boolean hasProvider = containsSetAny(confirmed, EMAIL_PROVIDERS);
        boolean hasDnsOrTemplates = containsAny(confirmed, "spf", "dkim", "dns", "template", "trigger");
        if (hasProvider && hasDnsOrTemplates) {
            return EvaluationOutcome.complete();
        }
        if (hasProvider) {
            return EvaluationOutcome.partial(
                "An email service is named, but template ownership and domain DNS (SPF/DKIM) verification remain unspecified."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateContentOwnership(String confirmed) {
        boolean hasOwnership = containsAny(confirmed, "client will provide", "copy supplied", "media provided", "images provided", "branding provided");
        return hasOwnership ? EvaluationOutcome.complete() : EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateDynamicStorage(String confirmed) {
        boolean hasStorage = containsSetAny(confirmed, DB_ENGINES) || containsAny(confirmed, "cms", "sanity", "contentful", "shopify", "static only", "no database");
        return hasStorage ? EvaluationOutcome.complete() : EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateWebResponsive(String confirmed) {
        return MEASURABLE_VIEWPORT_PATTERN.matcher(confirmed).find()
            ? EvaluationOutcome.complete()
            : EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateHosting(String confirmed) {
        return containsSetAny(confirmed, HOSTING_PROVIDERS)
            ? EvaluationOutcome.complete()
            : EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateApiContracts(String confirmed) {
        boolean hasSchemaFormat = containsAny(confirmed, "openapi", "swagger", "json schema", "graphql", "protobuf", "pagination");
        boolean hasEndpoints = containsAny(confirmed, "endpoint", "search", "borrow", "return", "crud", "rest", "manage", "managing", "records", "tracking");
        if (hasSchemaFormat && hasEndpoints) {
            return EvaluationOutcome.complete();
        }
        if (hasEndpoints) {
            return EvaluationOutcome.partial(
                "High-level API operations are described, but exact endpoint paths, input/output payload schemas, pagination, and error formats are undefined."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateApiAuth(String confirmed) {
        boolean hasAuth = containsSetAny(confirmed, AUTH_MECHANISMS) || containsAny(confirmed, "public unauthenticated", "no auth");
        boolean hasRateLimit = containsAny(confirmed, "rate limit", "throttl");
        if (hasAuth && hasRateLimit) {
            return EvaluationOutcome.complete();
        }
        if (hasAuth) {
            return EvaluationOutcome.partial(
                "API authentication is indicated, but role-based authorization boundaries and rate-limiting rules remain unspecified."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateApiDataModel(String confirmed) {
        boolean hasDbEngine = containsSetAny(confirmed, DB_ENGINES);
        boolean hasSchemaOrRetention = containsAny(confirmed, "schema", "entity", "table", "collection", "retention", "migration", "audit log");
        if (hasDbEngine && hasSchemaOrRetention) {
            return EvaluationOutcome.complete();
        }
        if (hasDbEngine) {
            return EvaluationOutcome.partial(
                "A database engine is specified, but detailed schema relationships, migrations, and data retention constraints remain unspecified."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateApiReliability(String confirmed) {
        boolean hasSla = PERFORMANCE_SLA_PATTERN.matcher(confirmed).find();
        boolean hasObservability = containsAny(confirmed, "prometheus", "opentelemetry", "structured logging", "health check", "monitoring");
        if (hasSla && hasObservability) {
            return EvaluationOutcome.complete();
        }
        if (hasSla) {
            return EvaluationOutcome.partial(
                "Performance targets are noted, but error-handling format, logging, and monitoring standards remain open."
            );
        }
        return EvaluationOutcome.missing();
    }

    private EvaluationOutcome evaluateApiDeployment(String confirmed) {
        return containsAny(confirmed, "docker", "kubernetes", "aws", "gcp", "azure", "render", "koyeb", "heroku", "source handoff")
            ? EvaluationOutcome.complete()
            : EvaluationOutcome.missing();
    }

    private void addIfIncomplete(
        List<MissingChecklistItem> items,
        String id,
        String topic,
        String defaultExplanation,
        String whyItMatters,
        String relatedRequirement,
        DecisionCategory category,
        List<ImpactDimension> dimensions,
        EvaluationOutcome outcome
    ) {
        if (outcome.state() == RuleEvaluationState.COMPLETE || items.size() >= MAX_CHECKLIST_ITEMS) {
            return;
        }
        String explanation = outcome.customExplanation() != null ? outcome.customExplanation() : defaultExplanation;
        items.add(new MissingChecklistItem(
            id,
            topic,
            explanation,
            whyItMatters,
            relatedRequirement,
            category,
            UNRESOLVED_STATUS,
            dimensions
        ));
    }

    private boolean containsAny(String haystack, String... needles) {
        for (String needle : needles) {
            if (containsPhrase(haystack, needle)) {
                return true;
            }
        }
        return false;
    }

    private boolean containsSetAny(String haystack, Set<String> needles) {
        for (String needle : needles) {
            if (containsPhrase(haystack, needle)) {
                return true;
            }
        }
        return false;
    }

    private boolean containsPhrase(String haystack, String phrase) {
        if (haystack == null || haystack.isEmpty() || phrase == null || phrase.isEmpty()) {
            return false;
        }
        String pattern = "(?<![a-z0-9])" + Pattern.quote(phrase) + "(?![a-z0-9])";
        return Pattern.compile(pattern).matcher(haystack).find();
    }

    private long countMatches(String haystack, List<String> terms) {
        return terms.stream().filter(t -> containsPhrase(haystack, t)).count();
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }
}
